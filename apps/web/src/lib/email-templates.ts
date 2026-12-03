import { escapeHtml } from './auth-session';

export function getPublicBrandBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '');
  return configured || 'https://www.thali.store';
}

interface BrandedEmailShellParams {
  eyebrow?: string;
  headline: string;
  subline?: string;
  heroImageUrl?: string;
  bodyHtml: string;
  ctaLabel?: string;
  ctaHref?: string;
  ctaColor?: string;
  footerNote?: string;
}

export function renderBrandedEmailShell(params: BrandedEmailShellParams): string {
  const baseUrl = getPublicBrandBaseUrl();
  const heroUrl = params.heroImageUrl || `${baseUrl}/brand/email-hero-otp.jpg`;
  const ctaBg = params.ctaColor || '#16A34A';
  const supportEmail = process.env.SUPPORT_EMAIL || 'support@thali.store';

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
</head>
<body style="margin:0;padding:0;background-color:#111114;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Plus Jakarta Sans',Arial,sans-serif;color:#f4f4f5;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#111114;padding:28px 14px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background-color:#18181b;border:1px solid #27272a;border-radius:18px;overflow:hidden;">
          <tr>
            <td style="background-color:#E23744;padding:20px 26px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td align="left" valign="middle">
                    <span style="font-size:26px;font-weight:900;letter-spacing:-0.04em;color:#ffffff;font-family:'Plus Jakarta Sans',Arial,sans-serif;">thali</span>
                  </td>
                  <td align="right" valign="middle">
                    <span style="display:inline-block;padding:5px 11px;border-radius:999px;background-color:rgba(255,255,255,0.16);color:#ffffff;font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;">
                      ${escapeHtml(params.eyebrow || 'MESS & TIFFIN')}
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:0;background-color:#18181b;">
              <img src="${escapeHtml(heroUrl)}" alt="Thali Kitchens & Meal Passes" width="600" style="display:block;width:100%;max-width:600px;height:auto;max-height:220px;object-fit:cover;border:0;" />
            </td>
          </tr>
          <tr>
            <td style="padding:30px 28px 26px;">
              <h1 style="margin:0 0 8px;font-size:22px;line-height:1.3;font-weight:800;color:#ffffff;text-align:center;">
                ${escapeHtml(params.headline)}
              </h1>
              ${
                params.subline
                  ? `<p style="margin:0 0 22px;font-size:14px;line-height:1.55;color:#a1a1aa;text-align:center;">${escapeHtml(params.subline)}</p>`
                  : ''
              }
              ${
                params.ctaLabel && params.ctaHref
                  ? `<div style="text-align:center;margin:20px 0 24px;">
                      <a href="${escapeHtml(params.ctaHref)}" style="display:inline-block;background-color:${escapeHtml(ctaBg)};color:#ffffff;padding:13px 28px;border-radius:10px;text-decoration:none;font-weight:700;font-size:14px;">
                        ${escapeHtml(params.ctaLabel)}
                      </a>
                    </div>`
                  : ''
              }
              <div style="font-size:14px;line-height:1.6;color:#e4e4e7;">
                ${params.bodyHtml}
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:18px 28px;background-color:#141417;border-top:1px solid #27272a;text-align:center;">
              <p style="margin:0 0 6px;font-size:12px;color:#a1a1aa;">
                ${escapeHtml(params.footerNote || 'Sent securely by Thali Platform for verified mess & tiffin accounts.')}
              </p>
              <p style="margin:0;font-size:11.5px;color:#71717a;">
                Need help? Contact <a href="mailto:${escapeHtml(supportEmail)}" style="color:#E23744;text-decoration:none;font-weight:600;">${escapeHtml(supportEmail)}</a>
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`.trim();
}

export function renderOtpEmailHtml(params: {
  otpCode: string;
  purpose?: string;
  recipientEmail?: string;
}): string {
  const purposeLabel =
    params.purpose === 'password_reset'
      ? 'reset your Thali password'
      : params.purpose === 'profile_update'
      ? 'verify your account security update'
      : 'complete your Thali verification';

  const bodyHtml = `
    <p style="margin:0 0 18px;text-align:center;color:#d4d4d8;">
      You can sign in or ${escapeHtml(purposeLabel)} by entering the following 6-digit verification code:
    </p>
    <div style="background-color:#202024;border:1.5px dashed #E23744;border-radius:14px;padding:18px 16px;text-align:center;margin:0 auto 20px;max-width:340px;">
      <div style="font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#fda4af;margin-bottom:8px;">
        One-Time Passcode (OTP)
      </div>
      <div style="font-family:Consolas,'Courier New',monospace;font-size:34px;font-weight:900;letter-spacing:10px;color:#ffffff;">
        ${escapeHtml(params.otpCode)}
      </div>
    </div>
    <p style="margin:0;font-size:12.5px;color:#a1a1aa;text-align:center;">
      Valid for <strong style="color:#ffffff;">10 minutes</strong>. Never share this OTP with anyone.
    </p>
  `;

  return renderBrandedEmailShell({
    eyebrow: 'ACCOUNT SECURITY',
    headline: 'Verify your Thali account',
    subline: 'Fast, secure passwordless verification for your meals & kitchen access.',
    bodyHtml,
    footerNote: 'If you did not request this OTP code, you can safely ignore this email.',
  });
}

export function renderCustomerInvoiceEmailHtml(params: {
  customerName: string;
  providerName: string;
  planName: string;
  invoiceNumber: string;
  orderReference: string;
  amountInr: number;
  discountInr?: number;
  promoCode?: string;
  paymentModeLabel: string;
  paymentStatus: string;
  startsAtLabel: string;
  expiresAtLabel: string;
  packagingLabel: string;
  transactionRef?: string;
  invoiceDownloadUrl?: string;
}): string {
  const discountRow =
    params.discountInr && params.discountInr > 0
      ? `<tr><td style="padding:9px 0;color:#a1a1aa;border-bottom:1px solid #27272a;">Promo Discount${params.promoCode ? ` (${escapeHtml(params.promoCode)})` : ''}</td><td style="padding:9px 0;text-align:right;color:#4ade80;font-weight:700;border-bottom:1px solid #27272a;">-Rs. ${Math.round(params.discountInr)}</td></tr>`
      : '';

  const bodyHtml = `
    <p style="margin:0 0 14px;color:#d4d4d8;text-align:center;">
      Hi <strong style="color:#ffffff;">${escapeHtml(params.customerName || 'Subscriber')}</strong>, your meal subscription invoice from <strong style="color:#ffffff;">${escapeHtml(params.providerName)}</strong> is ready.
    </p>
    <div style="background-color:#27171a;border:1px solid #7f1d1d;border-radius:10px;padding:11px 14px;margin-bottom:18px;font-size:13px;color:#fecaca;font-weight:700;text-align:center;">
      Status: ${escapeHtml(params.paymentStatus)}
    </div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;font-size:13.5px;background-color:#202024;border-radius:12px;overflow:hidden;border:1px solid #27272a;">
      <tr><td style="padding:10px 14px;color:#a1a1aa;border-bottom:1px solid #27272a;">Invoice Number</td><td style="padding:10px 14px;text-align:right;font-weight:700;color:#ffffff;font-family:monospace;border-bottom:1px solid #27272a;">${escapeHtml(params.invoiceNumber)}</td></tr>
      <tr><td style="padding:10px 14px;color:#a1a1aa;border-bottom:1px solid #27272a;">Order Reference</td><td style="padding:10px 14px;text-align:right;font-weight:700;color:#ffffff;font-family:monospace;border-bottom:1px solid #27272a;">${escapeHtml(params.orderReference)}</td></tr>
      <tr><td style="padding:10px 14px;color:#a1a1aa;border-bottom:1px solid #27272a;">Meal Plan</td><td style="padding:10px 14px;text-align:right;font-weight:700;color:#ffffff;border-bottom:1px solid #27272a;">${escapeHtml(params.planName)}</td></tr>
      <tr><td style="padding:10px 14px;color:#a1a1aa;border-bottom:1px solid #27272a;">Validity Period</td><td style="padding:10px 14px;text-align:right;font-weight:600;color:#e4e4e7;border-bottom:1px solid #27272a;">${escapeHtml(params.startsAtLabel)} - ${escapeHtml(params.expiresAtLabel)}</td></tr>
      <tr><td style="padding:10px 14px;color:#a1a1aa;border-bottom:1px solid #27272a;">Tiffin / Packaging</td><td style="padding:10px 14px;text-align:right;font-weight:600;color:#e4e4e7;border-bottom:1px solid #27272a;">${escapeHtml(params.packagingLabel)}</td></tr>
      <tr><td style="padding:10px 14px;color:#a1a1aa;border-bottom:1px solid #27272a;">Payment Method</td><td style="padding:10px 14px;text-align:right;font-weight:600;color:#e4e4e7;border-bottom:1px solid #27272a;">${escapeHtml(params.paymentModeLabel)}</td></tr>
      ${
        params.transactionRef
          ? `<tr><td style="padding:10px 14px;color:#a1a1aa;border-bottom:1px solid #27272a;">Gateway Ref</td><td style="padding:10px 14px;text-align:right;font-weight:600;color:#e4e4e7;font-family:monospace;border-bottom:1px solid #27272a;">${escapeHtml(params.transactionRef)}</td></tr>`
          : ''
      }
      ${discountRow}
      <tr><td style="padding:14px;font-size:15px;font-weight:800;color:#ffffff;">Total Amount</td><td style="padding:14px;text-align:right;font-size:18px;font-weight:900;color:#E23744;">Rs. ${Math.round(params.amountInr)}</td></tr>
    </table>
    <p style="margin:16px 0 0;font-size:12.5px;color:#a1a1aa;text-align:center;">
      A signed PDF copy of your invoice (${escapeHtml(params.invoiceNumber)}.pdf) is attached to this email.
    </p>
  `;

  return renderBrandedEmailShell({
    eyebrow: 'OFFICIAL TAX INVOICE',
    headline: params.providerName,
    subline: `${params.planName} • ${params.invoiceNumber}`,
    ctaLabel: params.invoiceDownloadUrl ? 'Download Official PDF Invoice' : undefined,
    ctaHref: params.invoiceDownloadUrl,
    ctaColor: '#E23744',
    bodyHtml,
  });
}

export function renderPartnerRegistrationEmailHtml(params: {
  ownerName: string;
  providerName: string;
  receiptNumber: string;
  orderReference: string;
  email: string;
  phone: string;
  city: string;
  requiresApproval: boolean;
  loginUrl: string;
}): string {
  const statusHeadline = params.requiresApproval
    ? 'Application Submitted — Verification In Progress'
    : 'Kitchen Registered & Live on Thali';
  const statusCopy = params.requiresApproval
    ? 'Our onboarding team is verifying your kitchen details. Meanwhile, you can sign in to set up weekly menus and meal plans.'
    : 'Your mess profile is active! Sign in to generate your daily counter QR & 6-digit slot code.';

  const bodyHtml = `
    <p style="margin:0 0 14px;color:#d4d4d8;text-align:center;">
      Namaste <strong style="color:#ffffff;">${escapeHtml(params.ownerName)}</strong>, thank you for registering <strong style="color:#ffffff;">${escapeHtml(params.providerName)}</strong> as a Thali Kitchen Partner.
    </p>
    <div style="background-color:#202024;border:1px solid #27272a;border-radius:12px;padding:16px;margin-bottom:18px;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="font-size:13.5px;">
        <tr><td style="padding:6px 0;color:#a1a1aa;">Registration Receipt</td><td style="padding:6px 0;text-align:right;font-family:monospace;color:#ffffff;font-weight:700;">${escapeHtml(params.receiptNumber)}</td></tr>
        <tr><td style="padding:6px 0;color:#a1a1aa;">Kitchen Reference</td><td style="padding:6px 0;text-align:right;font-family:monospace;color:#ffffff;font-weight:700;">${escapeHtml(params.orderReference)}</td></tr>
        <tr><td style="padding:6px 0;color:#a1a1aa;">Status</td><td style="padding:6px 0;text-align:right;color:${params.requiresApproval ? '#fbbf24' : '#4ade80'};font-weight:700;">${params.requiresApproval ? 'Pending Admin Verification' : 'Verified & Active'}</td></tr>
        <tr><td style="padding:6px 0;color:#a1a1aa;">City</td><td style="padding:6px 0;text-align:right;color:#e4e4e7;">${escapeHtml(params.city || 'India')}</td></tr>
        <tr><td style="padding:6px 0;color:#a1a1aa;">Registered Mobile</td><td style="padding:6px 0;text-align:right;color:#e4e4e7;">${escapeHtml(params.phone)}</td></tr>
        <tr><td style="padding:6px 0;color:#a1a1aa;">Partner Email</td><td style="padding:6px 0;text-align:right;color:#e4e4e7;">${escapeHtml(params.email)}</td></tr>
      </table>
    </div>
    <p style="margin:0;font-size:12.5px;color:#a1a1aa;text-align:center;">
      ${escapeHtml(statusCopy)} Your official Registration Receipt PDF is attached.
    </p>
  `;

  return renderBrandedEmailShell({
    eyebrow: 'PARTNER ONBOARDING',
    headline: statusHeadline,
    subline: `Kitchen Partner • ${params.providerName}`,
    ctaLabel: 'Open Partner Workspace',
    ctaHref: params.loginUrl,
    ctaColor: '#E23744',
    bodyHtml,
  });
}

export function renderPartnerApprovalEmailHtml(params: {
  providerName: string;
  email: string;
  phone: string;
  loginUrl: string;
}): string {
  const bodyHtml = `
    <p style="margin:0 0 16px;color:#d4d4d8;text-align:center;">
      Namaste! Your kitchen <strong style="color:#ffffff;">${escapeHtml(params.providerName)}</strong> has been verified and activated on Thali.
    </p>
    <div style="background-color:#202024;border:1px solid #27272a;border-radius:12px;padding:16px;margin-bottom:18px;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="font-size:13.5px;">
        <tr><td style="padding:6px 0;color:#a1a1aa;">Kitchen Status</td><td style="padding:6px 0;text-align:right;color:#4ade80;font-weight:700;">Verified & Live</td></tr>
        <tr><td style="padding:6px 0;color:#a1a1aa;">Partner Email</td><td style="padding:6px 0;text-align:right;color:#ffffff;font-weight:600;">${escapeHtml(params.email)}</td></tr>
        <tr><td style="padding:6px 0;color:#a1a1aa;">Registered Phone</td><td style="padding:6px 0;text-align:right;color:#ffffff;font-weight:600;">${escapeHtml(params.phone)}</td></tr>
      </table>
    </div>
    <p style="margin:0;font-size:12.5px;color:#a1a1aa;text-align:center;">
      Sign in to configure meal plans, launch daily QR & 6-digit counter codes, and approve customer passes.
    </p>
  `;

  return renderBrandedEmailShell({
    eyebrow: 'KITCHEN VERIFIED',
    headline: 'Your kitchen is live on Thali!',
    subline: 'Start accepting meal pass subscribers and serving daily counter check-ins.',
    ctaLabel: 'Launch Partner Workspace',
    ctaHref: params.loginUrl,
    ctaColor: '#16A34A',
    bodyHtml,
  });
}

export function renderSupportTicketEmailHtml(params: {
  ticketCode: string;
  category: string;
  name: string;
  role: string;
  email: string;
  phone: string;
  message: string;
  isCustomerReceipt?: boolean;
}): string {
  const bodyHtml = `
    <p style="margin:0 0 14px;color:#d4d4d8;text-align:center;">
      ${
        params.isCustomerReceipt
          ? `Hi <strong style="color:#ffffff;">${escapeHtml(params.name)}</strong>, we have received your support request. Keep your 6-digit Support Token below to track status anytime.`
          : `New support ticket raised by <strong style="color:#ffffff;">${escapeHtml(params.name)}</strong> (${escapeHtml(params.role.toUpperCase())}).`
      }
    </p>
    <div style="background-color:#202024;border:1.5px dashed #E23744;border-radius:14px;padding:16px;text-align:center;margin:0 auto 18px;max-width:300px;">
      <div style="font-size:11px;font-weight:700;letter-spacing:0.1em;color:#fda4af;text-transform:uppercase;">6-Digit Support Token</div>
      <div style="font-family:Consolas,'Courier New',monospace;font-size:30px;font-weight:900;letter-spacing:8px;color:#ffffff;margin-top:4px;">${escapeHtml(params.ticketCode)}</div>
    </div>
    <div style="background-color:#202024;border:1px solid #27272a;border-radius:12px;padding:14px;font-size:13px;">
      <p style="margin:0 0 6px;"><strong style="color:#a1a1aa;">Category:</strong> <span style="color:#ffffff;">${escapeHtml(params.category)}</span></p>
      <p style="margin:0 0 6px;"><strong style="color:#a1a1aa;">Requester:</strong> <span style="color:#ffffff;">${escapeHtml(params.name)} (${escapeHtml(params.email)}${params.phone ? ` / ${escapeHtml(params.phone)}` : ''})</span></p>
      <p style="margin:10px 0 0;padding-top:10px;border-top:1px solid #27272a;color:#e4e4e7;white-space:pre-wrap;">${escapeHtml(params.message)}</p>
    </div>
  `;

  return renderBrandedEmailShell({
    eyebrow: 'THALI CARE',
    headline: params.isCustomerReceipt ? `Support Token #${params.ticketCode}` : `Ticket #${params.ticketCode} — ${params.category}`,
    subline: 'Real-time ticket tracking inside Thali Help & Admin Support Queue.',
    bodyHtml,
  });
}
