import { NextRequest, NextResponse } from 'next/server';
import { randomInt } from 'crypto';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { createClient as createSsrClient } from '@/lib/supabase/server';
import { getAdminClient } from '@/lib/supabase/admin';
import { logAdminAudit, type AdminSubRole } from '@/lib/admin-rbac';
import { signAdminChallengeToken, verifyAdminChallengeToken } from '@/lib/admin-gate-edge';
import { ADMIN_GATE_COOKIE, clearAllAuthCookies, signAdminGateToken } from '@/lib/admin-session';
import { getClientIp, hashSecretCode, signSessionToken, verifyHashedSecretCode } from '@/lib/auth-session';
import { renderOtpEmailHtml } from '@/lib/email-templates';
import { sendEmailNotification } from '@/lib/notifications';
import { checkRateLimit, rateLimitHeaders } from '@/lib/rate-limiter';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';

function normalizeAdminSubRole(raw: unknown): AdminSubRole {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'operations' || s === 'finance' || s === 'support' || s === 'developer_readonly' || s === 'super_admin') {
    return s;
  }
  return 'super_admin';
}

function maskEmail(email: string): string {
  const [user = '', domain = ''] = email.split('@');
  if (!domain) return '***';
  return `${user.slice(0, 2)}***@${domain}`;
}

async function resolveAdminAccess(
  userId: string
): Promise<{ ok: true; adminRole: AdminSubRole } | { ok: false; reason: string }> {
  const admin = getAdminClient();
  if (!admin) {
    return { ok: false, reason: 'Service temporarily unavailable. Please try again shortly.' };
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
      return { ok: false, reason: 'Access denied. Please contact your administrator.' };
    }
    if (teamPerm?.admin_role) {
      return { ok: true, adminRole: normalizeAdminSubRole(teamPerm.admin_role) };
    }
    if (hasBaseAdminRole) {
      return { ok: true, adminRole: 'super_admin' };
    }
    return { ok: false, reason: 'Invalid credentials or insufficient access.' };
  } catch {
    if (hasBaseAdminRole) {
      return { ok: true, adminRole: 'super_admin' };
    }
    return { ok: false, reason: 'Unable to verify access right now. Please try again shortly.' };
  }
}

async function issueAndDispatchAdmin2faCode(
  admin: NonNullable<ReturnType<typeof getAdminClient>>,
  email: string
): Promise<{ ok: boolean; testOtp?: string; error?: string }> {
  const otpCode = randomInt(100000, 1000000).toString();
  const hashed = hashSecretCode(otpCode, `admin_2fa:${email}`);
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();

  await admin
    .from('auth_otps')
    .delete()
    .eq('identifier', email)
    .eq('purpose', 'admin_2fa');

  const { error: insertErr } = await admin.from('auth_otps').insert({
    identifier: email,
    otp_code: hashed,
    purpose: 'admin_2fa',
    expires_at: expiresAt,
    verified: false,
    attempts: 0,
  });

  if (insertErr) {
    return { ok: false, error: 'Unable to issue verification code right now. Please try again shortly.' };
  }

  const emailRes = await sendEmailNotification({
    to: email,
    subject: `${otpCode} — Thali Admin 2-Step Verification`,
    text: `Your Thali Admin 2-step verification code is ${otpCode}. Valid for 5 minutes.`,
    html: renderOtpEmailHtml({
      otpCode,
      purpose: 'admin_2fa',
      recipientEmail: email,
    }),
  });

  if (!emailRes.success && process.env.NODE_ENV === 'production') {
    return { ok: false, error: 'Unable to send verification code. Please try again shortly.' };
  }

  return {
    ok: true,
    ...(process.env.NODE_ENV === 'test' ? { testOtp: otpCode } : {}),
  };
}

function getStatelessAnonClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return null;
  return createSupabaseClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

export async function POST(req: NextRequest) {
  let body: Record<string, unknown> = {};
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ success: false, error: 'Invalid request.' }, { status: 400 });
  }

  const step = String(body.step || (body.challenge_token ? 'verify_2fa' : 'password')).trim().toLowerCase();
  const ip = getClientIp(req);
  const admin = getAdminClient();

  if (step === 'verify_2fa' || step === 'resend_2fa') {
    const challengeToken = String(body.challenge_token || '').trim();
    const challenge = await verifyAdminChallengeToken(challengeToken);
    if (!challenge) {
      return NextResponse.json(
        { success: false, error: 'Verification session expired. Please sign in again.' },
        { status: 401 }
      );
    }

    if (!admin) {
      return NextResponse.json({ success: false, error: 'Service temporarily unavailable. Please try again shortly.' }, { status: 503 });
    }

    if (step === 'resend_2fa') {
      const resendRl = checkRateLimit(`admin_2fa_resend:${ip}:${challenge.email}`, 4, 10 * 60 * 1000);
      if (!resendRl.isAllowed) {
        return NextResponse.json(
          { success: false, error: 'Too many requests. Please wait before requesting another code.' },
          { status: 429, headers: rateLimitHeaders(resendRl) }
        );
      }
      const dispatch = await issueAndDispatchAdmin2faCode(admin, challenge.email);
      if (!dispatch.ok) {
        return NextResponse.json({ success: false, error: dispatch.error }, { status: 503 });
      }
      return NextResponse.json(
        {
          success: true,
          requires_2fa: true,
          challenge_token: challengeToken,
          masked_email: maskEmail(challenge.email),
          expires_in_seconds: 300,
          ...(dispatch.testOtp ? { test_otp: dispatch.testOtp } : {}),
        },
        { headers: { 'Cache-Control': 'private, no-store' } }
      );
    }

    // Verify Step 2 code
    const verifyRl = checkRateLimit(`admin_2fa_verify:${ip}:${challenge.email}`, 8, 15 * 60 * 1000);
    if (!verifyRl.isAllowed) {
      return NextResponse.json(
        { success: false, error: 'Too many failed verification attempts. Please sign in again later.' },
        { status: 429, headers: rateLimitHeaders(verifyRl) }
      );
    }

    const code = String(body.otp || body.code || '').trim();
    if (!/^\d{6}$/.test(code)) {
      return NextResponse.json({ success: false, error: 'Enter the 6-digit verification code.' }, { status: 400 });
    }

    const { data: otpRows, error: otpErr } = await admin
      .from('auth_otps')
      .select('id, otp_code, expires_at, verified, attempts')
      .eq('identifier', challenge.email)
      .eq('purpose', 'admin_2fa')
      .eq('verified', false)
      .order('created_at', { ascending: false })
      .limit(1);

    if (otpErr || !otpRows || otpRows.length === 0) {
      return NextResponse.json({ success: false, error: 'Verification code not found or expired.' }, { status: 401 });
    }

    const row = otpRows[0];
    if (new Date(row.expires_at).getTime() < Date.now()) {
      return NextResponse.json({ success: false, error: 'Verification code expired. Request a new code.' }, { status: 401 });
    }
    if ((row.attempts ?? 0) >= 5) {
      return NextResponse.json({ success: false, error: 'Too many invalid codes. Request a fresh verification code.' }, { status: 429 });
    }

    if (!verifyHashedSecretCode(code, String(row.otp_code || ''), `admin_2fa:${challenge.email}`)) {
      await admin
        .from('auth_otps')
        .update({ attempts: (row.attempts ?? 0) + 1 })
        .eq('id', row.id);
      return NextResponse.json({ success: false, error: 'Incorrect verification code. Please check and try again.' }, { status: 401 });
    }

    await admin.from('auth_otps').update({ verified: true }).eq('id', row.id);

    const roleCheck = await resolveAdminAccess(challenge.userId);
    if (!roleCheck.ok) {
      const denied = NextResponse.json({ success: false, error: roleCheck.reason }, { status: 403 });
      clearAllAuthCookies(denied, req);
      return denied;
    }

    const ssrSupabase = await createSsrClient();
    const { data: linkData, error: linkErr } = await admin.auth.admin.generateLink({
      type: 'magiclink',
      email: challenge.email,
    });
    const hashedToken = linkData?.properties?.hashed_token;
    if (linkErr || !hashedToken) {
      return NextResponse.json({ success: false, error: 'Unable to complete sign-in. Please try again.' }, { status: 503 });
    }

    const { data: sessionData, error: verifyErr } = await ssrSupabase.auth.verifyOtp({
      token_hash: hashedToken,
      type: 'magiclink',
    });
    if (verifyErr || !sessionData.user) {
      return NextResponse.json({ success: false, error: 'Unable to complete sign-in. Please try again.' }, { status: 503 });
    }

    const authUserId = sessionData.user.id;
    const authEmail = sessionData.user.email || challenge.email;
    const authName = String(sessionData.user.user_metadata?.full_name || authEmail.split('@')[0] || 'Administrator');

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
      action: 'admin.login_2fa',
      subjectType: 'admin_session',
      subjectId: authUserId,
      details: { mode: 'password+email_2fa', role: roleCheck.adminRole },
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

  // Factor 1: Email + Password mandatory before triggering Factor 2 (No passwordless admin bypass)
  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ success: false, error: 'Enter a valid administrator email.' }, { status: 400 });
  }
  if (!password) {
    return NextResponse.json({ success: false, error: 'Enter your administrator password.' }, { status: 400 });
  }

  const rl = checkRateLimit(`admin_login:${ip}:${email}`, 8, 15 * 60 * 1000);
  if (!rl.isAllowed) {
    return NextResponse.json(
      { success: false, error: 'Too many attempts. Please wait 15 minutes and try again.' },
      { status: 429, headers: rateLimitHeaders(rl) }
    );
  }

  if (!admin) {
    return NextResponse.json({ success: false, error: 'Service temporarily unavailable. Please try again shortly.' }, { status: 503 });
  }

  const statelessAuth = getStatelessAnonClient();
  if (!statelessAuth) {
    return NextResponse.json({ success: false, error: 'Service temporarily unavailable. Please try again shortly.' }, { status: 503 });
  }

  const { data: authData, error: authErr } = await statelessAuth.auth.signInWithPassword({ email, password });
  if (authErr || !authData.user) {
    return NextResponse.json({ success: false, error: 'Invalid email or password.' }, { status: 401 });
  }

  const roleCheck = await resolveAdminAccess(authData.user.id);
  if (!roleCheck.ok) {
    const denied = NextResponse.json({ success: false, error: roleCheck.reason }, { status: 403 });
    clearAllAuthCookies(denied, req);
    return denied;
  }

  const dispatch = await issueAndDispatchAdmin2faCode(admin, authData.user.email || email);
  if (!dispatch.ok) {
    return NextResponse.json({ success: false, error: dispatch.error }, { status: 503 });
  }

  const challengeToken = await signAdminChallengeToken({
    userId: authData.user.id,
    email: authData.user.email || email,
    adminRole: roleCheck.adminRole,
    ttlSeconds: 300,
  });

  const challengeRes = NextResponse.json({
    success: true,
    requires_2fa: true,
    challenge_token: challengeToken,
    masked_email: maskEmail(authData.user.email || email),
    expires_in_seconds: 300,
    ...(dispatch.testOtp ? { test_otp: dispatch.testOtp } : {}),
  });
  // Ensure no prior session stays active until Factor 2 passes
  clearAllAuthCookies(challengeRes, req);
  challengeRes.headers.set('Cache-Control', 'private, no-store, max-age=0');
  return challengeRes;
}
