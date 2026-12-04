import { NextRequest, NextResponse } from 'next/server';
import { getAdminClient } from '@/lib/supabase/admin';
import { randomInt } from 'crypto';
import { getClientIp, hashSecretCode } from '@/lib/auth-session';
import { checkRateLimit, rateLimitHeaders } from '@/lib/rate-limiter';
import { renderOtpEmailHtml } from '@/lib/email-templates';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';

function maskIdentifier(val: string): string {
  if (val.includes('@')) {
    const [user, domain] = val.split('@');
    return `${user.slice(0, 2)}***@${domain}`;
  }
  const digits = val.replace(/\D/g, '');
  return `${digits.slice(0, 2)}******${digits.slice(-2)}`;
}

export async function POST(req: NextRequest) {
  let body: any = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ success: false, error: 'Invalid JSON body' }, { status: 400 });
  }

  const raw = String(body.identifier || body.email || body.phone || '').trim();
  const purpose = String(body.purpose || 'profile_update').trim().toLowerCase();

  if (purpose === 'admin_login' || purpose === 'admin_2fa') {
    return NextResponse.json(
      { success: false, error: 'Use the administrator sign-in verification flow.' },
      { status: 403 }
    );
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw)) {
    return NextResponse.json({ success: false, error: 'A valid email address is required. Phone OTP is disabled.' }, { status: 400 });
  }

  const identifier = raw.toLowerCase();
  const rl = checkRateLimit(`otp_send:${getClientIp(req)}:${identifier}`, 5, 15 * 60 * 1000);
  if (!rl.isAllowed) {
    return NextResponse.json(
      { success: false, error: 'Too many verification code requests. Please wait a few minutes.' },
      { status: 429, headers: rateLimitHeaders(rl) }
    );
  }
  const otpCode = randomInt(100000, 1000000).toString();
  const hashedOtpCode = hashSecretCode(otpCode, `otp:${identifier}`);
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

  const admin = getAdminClient();
  if (!admin) {
    return NextResponse.json({ success: false, error: 'Service temporarily unavailable. Please try again shortly.' }, { status: 503 });
  }
  const nowIso = new Date().toISOString();
  const { error: cleanupError } = await admin
    .from('auth_otps')
    .delete()
    .eq('identifier', identifier)
    .or(`verified.eq.true,expires_at.lt.${nowIso}`);
  if (cleanupError) {
    console.warn('Could not clean previous expired OTPs:', cleanupError.message);
  }
  const { error: insertError } = await admin.from('auth_otps').insert({
    identifier,
    otp_code: hashedOtpCode,
    purpose,
    expires_at: expiresAt,
    verified: false,
    attempts: 0,
  });
  if (insertError) {
    console.error('Could not save OTP:', insertError.message);
    return NextResponse.json({ success: false, error: 'Could not send the verification code. Please try again later.' }, { status: 503 });
  }

  // Dispatch the verification code by email.
  let delivered = false;
  let deliveryNote: string | undefined;

  const resendApiKey = process.env.RESEND_API_KEY;
  if (resendApiKey) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: process.env.RESEND_FROM_EMAIL || 'Thali Security <support@thali.store>',
          to: [identifier],
          subject: `${otpCode} is your Thali verification code`,
          text: `Your Thali verification code is ${otpCode}. Valid for 10 minutes. Do not share with anyone.`,
          html: renderOtpEmailHtml({
            otpCode,
            purpose,
            recipientEmail: identifier,
          }),
        }),
      });
      if (res.ok) {
        delivered = true;
      } else {
        const errJson = await res.json().catch(() => null);
        deliveryNote = errJson?.message || `Email provider HTTP ${res.status}`;
      }
    } catch (err: any) {
      deliveryNote = err?.message;
      console.warn('Resend email error:', err?.message);
    }
  } else {
    deliveryNote = 'Email transport unavailable';
  }

  if (!delivered && process.env.NODE_ENV === 'production') {
    console.error('OTP email delivery failed:', deliveryNote || 'No email provider is configured');
    return NextResponse.json(
      { success: false, error: 'Could not send the verification code. Please try again later.' },
      { status: deliveryNote === 'Email transport unavailable' ? 503 : 502 }
    );
  }

  return NextResponse.json(
    {
      success: true,
      delivered,
      identifier: maskIdentifier(identifier),
      message: delivered
        ? `Verification code sent to ${maskIdentifier(identifier)}.`
        : `Verification code generated. Valid for 10 minutes.`,
      test_otp: process.env.NODE_ENV === 'test' ? otpCode : undefined,
    },
    { headers: { 'Cache-Control': 'private, no-store' } }
  );
}
