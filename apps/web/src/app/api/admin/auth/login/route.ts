import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getAdminClient } from '@/lib/supabase/admin';
import { logAdminAudit, type AdminSubRole } from '@/lib/admin-rbac';

function normalizeAdminSubRole(raw: unknown): AdminSubRole {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'operations' || s === 'finance' || s === 'support' || s === 'developer_readonly' || s === 'super_admin') {
    return s;
  }
  return 'super_admin';
}
import { ADMIN_GATE_COOKIE, clearAllAuthCookies, signAdminGateToken } from '@/lib/admin-session';
import { getClientIp, signSessionToken, verifyHashedSecretCode } from '@/lib/auth-session';
import { checkRateLimit, rateLimitHeaders } from '@/lib/rate-limiter';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';

async function resolveAdminAccess(userId: string): Promise<{ ok: true; adminRole: AdminSubRole } | { ok: false; reason: string }> {
  const admin = getAdminClient();
  if (!admin) {
    return { ok: false, reason: 'Admin database client is not configured.' };
  }

  let hasBaseAdminRole = false;
  try {
    const { data: roleRows } = await admin
      .from('user_roles')
      .select('role')
      .eq('user_id', userId)
      .eq('role', 'admin')
      .is('revoked_at', null);
    hasBaseAdminRole = Boolean(roleRows && roleRows.length > 0);
  } catch {
    hasBaseAdminRole = false;
  }

  try {
    const { data: teamPerm } = await admin
      .from('admin_team_permissions')
      .select('admin_role, is_revoked')
      .eq('user_id', userId)
      .maybeSingle();

    if (teamPerm?.is_revoked) {
      return { ok: false, reason: 'This admin operator account has been revoked.' };
    }
    if (teamPerm?.admin_role) {
      return { ok: true, adminRole: normalizeAdminSubRole(teamPerm.admin_role) };
    }
    if (hasBaseAdminRole) {
      return { ok: true, adminRole: 'super_admin' };
    }
    return { ok: false, reason: 'Your account does not hold Admin Console privileges.' };
  } catch {
    if (hasBaseAdminRole) {
      return { ok: true, adminRole: 'super_admin' };
    }
    return { ok: false, reason: 'Could not verify Administrator privileges.' };
  }
}

export async function POST(req: NextRequest) {
  let body: Record<string, unknown> = {};
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ success: false, error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const email = String(body.email || '').trim().toLowerCase();
  const mode = String(body.mode || (body.otp ? 'otp' : 'password')).trim().toLowerCase();
  const password = String(body.password || '');
  const otp = String(body.otp || '').trim();

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ success: false, error: 'Enter a valid administrator email address.' }, { status: 400 });
  }

  const ip = getClientIp(req);
  const rl = checkRateLimit(`admin_login:${ip}:${email}`, 8, 15 * 60 * 1000);
  if (!rl.isAllowed) {
    return NextResponse.json(
      { success: false, error: 'Too many admin sign-in attempts. Please wait 15 minutes and try again.' },
      { status: 429, headers: rateLimitHeaders(rl) }
    );
  }

  const admin = getAdminClient();
  const supabase = await createClient();
  if (!admin) {
    return NextResponse.json({ success: false, error: 'Server authentication service is not configured.' }, { status: 503 });
  }

  let authUserId = '';
  let authEmail = email;
  let authName = 'Administrator';

  if (mode === 'otp') {
    if (!/^\d{6}$/.test(otp)) {
      return NextResponse.json({ success: false, error: 'Enter a valid 6-digit verification code.' }, { status: 400 });
    }

    const { data: otpRows, error: otpErr } = await admin
      .from('auth_otps')
      .select('id, otp_code, expires_at, verified, attempts')
      .eq('identifier', email)
      .eq('purpose', 'admin_login')
      .eq('verified', false)
      .order('created_at', { ascending: false })
      .limit(1);

    if (otpErr || !otpRows || otpRows.length === 0) {
      return NextResponse.json({ success: false, error: 'No active admin OTP found. Request a fresh code.' }, { status: 401 });
    }

    const row = otpRows[0];
    if (new Date(row.expires_at).getTime() < Date.now()) {
      return NextResponse.json({ success: false, error: 'Verification code expired. Please request a new code.' }, { status: 401 });
    }
    if ((row.attempts ?? 0) >= 5) {
      return NextResponse.json({ success: false, error: 'Too many invalid OTP attempts. Request a fresh code.' }, { status: 429 });
    }

    if (!verifyHashedSecretCode(otp, String(row.otp_code || ''), `otp:${email}`)) {
      await admin
        .from('auth_otps')
        .update({ attempts: (row.attempts ?? 0) + 1 })
        .eq('id', row.id);
      return NextResponse.json({ success: false, error: 'Incorrect verification code.' }, { status: 401 });
    }

    await admin.from('auth_otps').update({ verified: true }).eq('id', row.id);

    const { data: linkData, error: linkErr } = await admin.auth.admin.generateLink({
      type: 'magiclink',
      email,
    });

    const hashedToken = linkData?.properties?.hashed_token;
    if (linkErr || !hashedToken) {
      return NextResponse.json({ success: false, error: 'Administrator account not found for this email.' }, { status: 403 });
    }

    const { data: sessionData, error: verifyErr } = await supabase.auth.verifyOtp({
      token_hash: hashedToken,
      type: 'magiclink',
    });

    if (verifyErr || !sessionData.user) {
      return NextResponse.json({ success: false, error: 'Could not establish administrator session.' }, { status: 401 });
    }

    authUserId = sessionData.user.id;
    authEmail = sessionData.user.email || email;
    authName = String(sessionData.user.user_metadata?.full_name || authEmail.split('@')[0] || 'Administrator');
  } else {
    if (!password) {
      return NextResponse.json({ success: false, error: 'Password is required.' }, { status: 400 });
    }

    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error || !data.user) {
      return NextResponse.json(
        { success: false, error: 'Invalid administrator credentials.' },
        { status: 401 }
      );
    }
    authUserId = data.user.id;
    authEmail = data.user.email || email;
    authName = String(data.user.user_metadata?.full_name || authEmail.split('@')[0] || 'Administrator');
  }

  const roleCheck = await resolveAdminAccess(authUserId);
  if (!roleCheck.ok) {
    try {
      await supabase.auth.signOut();
    } catch {}
    const denied = NextResponse.json({ success: false, error: roleCheck.reason }, { status: 403 });
    clearAllAuthCookies(denied, req);
    return denied;
  }

  const gateToken = await signAdminGateToken({
    userId: authUserId,
    email: authEmail,
    adminRole: roleCheck.adminRole,
    ttlSeconds: 4 * 3600,
  });

  const sessionToken = signSessionToken({
    userId: authUserId,
    email: authEmail,
    role: 'admin',
    name: authName,
    ttlSeconds: 4 * 3600,
  });

  await logAdminAudit(admin, {
    actorUserId: authUserId,
    action: 'admin.login',
    subjectType: 'admin_session',
    subjectId: authUserId,
    details: { mode, role: roleCheck.adminRole },
  });

  const res = NextResponse.json({
    success: true,
    admin: {
      id: authUserId,
      email: authEmail,
      name: authName,
      role: roleCheck.adminRole,
    },
  });

  res.cookies.set(ADMIN_GATE_COOKIE, gateToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 4 * 3600,
  });
  res.cookies.set('thali_session_token', sessionToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 4 * 3600,
  });
  res.headers.set('Cache-Control', 'private, no-store, max-age=0');
  return res;
}
