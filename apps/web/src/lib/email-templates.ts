import { escapeHtml } from './auth-session';

export function getPublicBrandBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '');
  return configured || 'https://www.thali.store';
}

interface BrandedEmailShellParams {
  eyebrow?: string;
  headline: string;
  subline?: string;
  bodyHtml: string;
  ctaLabel?: string;
  ctaHref?: string;
  ctaColor?: string;
  footerNote?: string;
  jsonLdScript?: string;
}

export function renderBrandedEmailShell(params: BrandedEmailShellParams): string {
  const supportEmail = process.env.SUPPORT_EMAIL || 'support@thali.store';
  const ctaBg = params.ctaColor || '#E23744';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  ${params.jsonLdScript || ''}
</head>
<body style="margin:0;padding:0;background-color:#F4F4F6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Plus Jakarta Sans',Arial,sans-serif;color:#18181B;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F4F4F6;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background-color:#FFFFFF;border:1px solid #E4E4E7;border-top:4px solid #E23744;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="padding:22px 26px 14px;border-bottom:1px solid #F4F4F5;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td align="left" valign="middle">
                    <span style="font-size:28px;font-weight:900;letter-spacing:-0.05em;color:#18181B;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif;">thali</span>
                  </td>
                  <td align="right" valign="middle">
                    ${
                      params.eyebrow
                        ? `<span style="display:inline-block;padding:4px 10px;border-radius:999px;background-color:#FFF1F2;border:1px solid #FECDD3;color:#BE123C;font-size:10.5px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;">${escapeHtml(params.eyebrow)}</span>`
                        : ''
                    }
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:24px 26px 24px;">
              <h1 style="margin:0 0 6px;font-size:20px;line-height:1.3;font-weight:800;color:#E23744;">
                ${escapeHtml(params.headline)}
              </h1>
              ${
                params.subline
                  ? `<p style="margin:0 0 18px;font-size:13.5px;line-height:1.5;color:#52525B;">${escapeHtml(params.subline)}</p>`
                  : ''
              }
              <div style="font-size:13.5px;line-height:1.55;color:#27272A;">
                ${params.bodyHtml}
              </div>
              ${
                params.ctaLabel && params.ctaHref
                  ? `<div style="text-align:center;margin:22px 0 6px;">
                      <a href="${escapeHtml(params.ctaHref)}" style="display:inline-block;background-color:${escapeHtml(ctaBg)};color:#FFFFFF;padding:12px 24px;border-radius:10px;text-decoration:none;font-weight:700;font-size:13.5px;">
                        ${escapeHtml(params.ctaLabel)}
                      </a>
                    </div>`
                  : ''
              }
            </td>
          </tr>
          <tr>
            <td style="padding:16px 26px;background-color:#FAFAFA;border-top:1px solid #F4F4F5;text-align:center;">
              <p style="margin:0 0 4px;font-size:11px;color:#71717A;line-height:1.45;">
                ${escapeHtml(params.footerNote || 'Thali team will never ask for OTP, PIN, UPI PIN, or bank details. Keep these private.')}
              </p>
              <p style="margin:0;font-size:11px;color:#A1A1AA;">
                © ${new Date().getUTCFullYear()} Thali · <a href="mailto:${escapeHtml(supportEmail)}" style="color:#E23744;text-decoration:none;font-weight:600;">${escapeHtml(supportEmail)}</a>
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
  const headline =
    params.purpose === 'admin_2fa'
      ? 'Admin verification code'
      : params.purpose === 'password_reset'
      ? 'Reset your Thali password'
      : 'Your Thali sign-in code';

  const bodyHtml = `
    <p style="margin:0 0 16px;font-size:14px;color:#3F3F46;">
      Use the 6-digit verification code below to continue safely.
    </p>
    <div style="background-color:#FFF5F6;border:1.5px solid #E23744;border-radius:14px;padding:18px 14px;text-align:center;margin:0 auto 16px;max-width:320px;">
      <div style="font-size:10.5px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;color:#BE123C;margin-bottom:6px;">
        One-Time Passcode
      </div>
      <div style="font-family:Consolas,'Courier New',monospace;font-size:32px;font-weight:900;letter-spacing:9px;color:#18181B;">
        ${escapeHtml(params.otpCode)}
      </div>
    </div>
    <p style="margin:0;font-size:12px;color:#71717A;text-align:center;">
      Valid for <strong style="color:#18181B;">10 minutes</strong>. Do not share this code with anyone.
    </p>
  `;

  return renderBrandedEmailShell({
    eyebrow: params.purpose === 'admin_2fa' ? '2-STEP SECURITY' : 'VERIFICATION',
    headline,
    subline: params.recipientEmail ? `Account: ${params.recipientEmail}` : 'Fast passwordless authentication for Thali.',
    bodyHtml,
    footerNote: 'Did not request this code? You can safely ignore this email.',
  });
}

export function renderCustomerInvoiceEmailHtml(params: {
  customerName: string;
  providerName: string;
  providerAddress?: string;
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
  const isConfirmed = /paid|active|confirmed|delivered/i.test(params.paymentStatus);
  const badgeBg = isConfirmed ? '#DCFCE7' : '#FEF3C7';
  const badgeColor = isConfirmed ? '#15803D' : '#B45309';
  const amountText = `₹${Math.round(params.amountInr)}`;

  // Gmail Structured Order Markup (renders the collapsible "Ordered from / Total cost / Items" inbox card!)
  const schemaJson = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Order',
    merchant: {
      '@type': 'Organization',
      name: params.providerName,
    },
    orderNumber: params.orderReference,
    priceCurrency: 'INR',
    price: Math.round(params.amountInr),
    orderStatus: isConfirmed
      ? 'https://schema.org/OrderDelivered'
      : 'https://schema.org/OrderProcessing',
    acceptedOffer: {
      '@type': 'Offer',
      itemOffered: {
        '@type': 'MenuItem',
        name: params.planName,
      },
      price: Math.round(params.amountInr),
      priceCurrency: 'INR',
      eligibleQuantity: {
        '@type': 'QuantitativeValue',
        value: 1,
      },
    },
    ...(params.invoiceDownloadUrl ? { url: params.invoiceDownloadUrl } : {}),
  }).replace(/</g, '\\u003c');

  const bodyHtml = `
    <p style="margin:0 0 14px;font-size:14px;color:#18181B;">
      Hi <strong>${escapeHtml(params.customerName || 'Subscriber')}</strong>, your order from <strong>${escapeHtml(params.providerName)}</strong> is recorded.
    </p>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-top:1px solid #E4E4E7;border-bottom:1px solid #E4E4E7;padding:10px 0;margin-bottom:14px;">
      <tr>
        <td style="font-size:12px;font-weight:800;color:#18181B;letter-spacing:0.03em;padding:4px 0;">
          ORDER ID: <span style="font-family:monospace;">${escapeHtml(params.orderReference)}</span>
        </td>
        <td align="right" style="padding:4px 0;">
          <span style="display:inline-block;padding:4px 10px;border-radius:999px;background-color:${badgeBg};color:${badgeColor};font-size:11.5px;font-weight:700;">
            ${escapeHtml(params.paymentStatus)}
          </span>
        </td>
      </tr>
    </table>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom:16px;">
      <tr>
        <td width="46" valign="top">
          <div style="width:40px;height:40px;border-radius:10px;background-color:#E23744;color:#FFFFFF;font-size:13px;font-weight:900;line-height:40px;text-align:center;">
            thali
          </div>
        </td>
        <td valign="middle" style="padding-left:10px;">
          <div style="font-size:14.5px;font-weight:800;color:#18181B;">${escapeHtml(params.providerName)}</div>
          <div style="font-size:12px;color:#71717A;">${escapeHtml(params.providerAddress || params.packagingLabel)}</div>
        </td>
      </tr>
    </table>
    <div style="background-color:#FAFAFA;border:1px solid #E4E4E7;border-radius:12px;padding:14px;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="font-size:13px;">
        <tr>
          <td style="padding:5px 0;color:#18181B;font-weight:700;">1 × ${escapeHtml(params.planName)}</td>
          <td align="right" style="padding:5px 0;font-weight:700;color:#18181B;">${amountText}</td>
        </tr>
        <tr>
          <td style="padding:4px 0;color:#71717A;font-size:12px;">Validity</td>
          <td align="right" style="padding:4px 0;color:#52525B;font-size:12px;">${escapeHtml(params.startsAtLabel)} – ${escapeHtml(params.expiresAtLabel)}</td>
        </tr>
        <tr>
          <td style="padding:4px 0;color:#71717A;font-size:12px;">Payment · Packaging</td>
          <td align="right" style="padding:4px 0;color:#52525B;font-size:12px;">${escapeHtml(params.paymentModeLabel)} · ${escapeHtml(params.packagingLabel)}</td>
        </tr>
        ${
          params.discountInr && params.discountInr > 0
            ? `<tr>
                <td style="padding:4px 0;color:#15803D;font-size:12px;">Promo Savings${params.promoCode ? ` (${escapeHtml(params.promoCode)})` : ''}</td>
                <td align="right" style="padding:4px 0;color:#15803D;font-weight:700;font-size:12px;">-₹${Math.round(params.discountInr)}</td>
              </tr>`
            : ''
        }
        <tr>
          <td style="padding:10px 0 0;border-top:1px solid #E4E4E7;font-size:14px;font-weight:800;color:#18181B;">Total paid</td>
          <td align="right" style="padding:10px 0 0;border-top:1px solid #E4E4E7;font-size:15px;font-weight:900;color:#E23744;">${amountText}</td>
        </tr>
      </table>
    </div>
    <p style="margin:14px 0 0;font-size:11.5px;color:#71717A;">
      Invoice No.: <strong style="color:#18181B;font-family:monospace;">${escapeHtml(params.invoiceNumber)}</strong>
      ${params.transactionRef ? ` · Ref: <span style="font-family:monospace;">${escapeHtml(params.transactionRef)}</span>` : ''}
      · Official PDF attached.
    </p>
  `;

  return renderBrandedEmailShell({
    eyebrow: 'ORDER SUMMARY',
    headline: isConfirmed ? 'Fresh & confirmed!' : 'Order received!',
    subline: `${params.providerName} · ${params.planName}`,
    ctaLabel: params.invoiceDownloadUrl ? 'Download Tax Invoice PDF' : undefined,
    ctaHref: params.invoiceDownloadUrl,
    ctaColor: '#18181B',
    jsonLdScript: `<script type="application/ld+json">${schemaJson}</script>`,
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
    ? 'Application submitted'
    : 'Kitchen is live on Thali';
  const statusCopy = params.requiresApproval
    ? 'We are reviewing your kitchen details. Meanwhile, sign in to set up your menus and weekly passes.'
    : 'Your kitchen is active. Sign in to generate your daily counter QR and start serving diners.';

  const bodyHtml = `
    <p style="margin:0 0 14px;color:#18181B;">
      Hi <strong>${escapeHtml(params.ownerName)}</strong>, your kitchen <strong>${escapeHtml(params.providerName)}</strong> registration is complete.
    </p>
    <div style="background-color:#FAFAFA;border:1px solid #E4E4E7;border-radius:12px;padding:14px;margin-bottom:14px;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="font-size:13px;">
        <tr><td style="padding:5px 0;color:#71717A;">Receipt No.</td><td align="right" style="padding:5px 0;font-family:monospace;color:#18181B;font-weight:700;">${escapeHtml(params.receiptNumber)}</td></tr>
        <tr><td style="padding:5px 0;color:#71717A;">Kitchen Ref</td><td align="right" style="padding:5px 0;font-family:monospace;color:#18181B;font-weight:700;">${escapeHtml(params.orderReference)}</td></tr>
        <tr><td style="padding:5px 0;color:#71717A;">Status</td><td align="right" style="padding:5px 0;color:${params.requiresApproval ? '#B45309' : '#15803D'};font-weight:700;">${params.requiresApproval ? 'Pending Verification' : 'Verified & Active'}</td></tr>
        <tr><td style="padding:5px 0;color:#71717A;">City · Mobile</td><td align="right" style="padding:5px 0;color:#27272A;">${escapeHtml(params.city || 'India')} · ${escapeHtml(params.phone)}</td></tr>
      </table>
    </div>
    <p style="margin:0;font-size:12.5px;color:#52525B;">${escapeHtml(statusCopy)} Receipt PDF is attached.</p>
  `;

  return renderBrandedEmailShell({
    eyebrow: 'PARTNER ONBOARDING',
    headline: statusHeadline,
    subline: params.providerName,
    ctaLabel: 'Open Partner Hub',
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
    <p style="margin:0 0 14px;color:#18181B;">
      Great news! <strong>${escapeHtml(params.providerName)}</strong> is now verified and live on Thali.
    </p>
    <div style="background-color:#FAFAFA;border:1px solid #E4E4E7;border-radius:12px;padding:14px;margin-bottom:14px;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="font-size:13px;">
        <tr><td style="padding:5px 0;color:#71717A;">Status</td><td align="right" style="padding:5px 0;color:#15803D;font-weight:800;">Verified & Live</td></tr>
        <tr><td style="padding:5px 0;color:#71717A;">Partner Email</td><td align="right" style="padding:5px 0;color:#18181B;font-weight:600;">${escapeHtml(params.email)}</td></tr>
        <tr><td style="padding:5px 0;color:#71717A;">Phone</td><td align="right" style="padding:5px 0;color:#18181B;font-weight:600;">${escapeHtml(params.phone)}</td></tr>
      </table>
    </div>
  `;

  return renderBrandedEmailShell({
    eyebrow: 'KITCHEN VERIFIED',
    headline: 'Your kitchen is now live!',
    subline: 'Start receiving daily tiffin orders and subscriber check-ins.',
    ctaLabel: 'Open Partner Portal',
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
    <p style="margin:0 0 14px;color:#18181B;">
      ${
        params.isCustomerReceipt
          ? `Hi <strong>${escapeHtml(params.name)}</strong>, your support request is logged. Use the 6-digit token below to track updates.`
          : `New support ticket from <strong>${escapeHtml(params.name)}</strong> (${escapeHtml(params.role.toUpperCase())}).`
      }
    </p>
    <div style="background-color:#FFF5F6;border:1.5px solid #E23744;border-radius:12px;padding:14px;text-align:center;margin:0 auto 16px;max-width:280px;">
      <div style="font-size:10.5px;font-weight:800;letter-spacing:0.1em;color:#BE123C;text-transform:uppercase;">Support Token</div>
      <div style="font-family:Consolas,'Courier New',monospace;font-size:28px;font-weight:900;letter-spacing:7px;color:#18181B;margin-top:4px;">#${escapeHtml(params.ticketCode)}</div>
    </div>
    <div style="background-color:#FAFAFA;border:1px solid #E4E4E7;border-radius:12px;padding:12px;font-size:12.5px;">
      <p style="margin:0 0 4px;"><strong style="color:#71717A;">Category:</strong> ${escapeHtml(params.category)}</p>
      <p style="margin:0 0 8px;"><strong style="color:#71717A;">Contact:</strong> ${escapeHtml(params.name)} (${escapeHtml(params.email)}${params.phone ? ` · ${escapeHtml(params.phone)}` : ''})</p>
      <p style="margin:0;padding-top:8px;border-top:1px solid #E4E4E7;color:#27272A;white-space:pre-wrap;">${escapeHtml(params.message)}</p>
    </div>
  `;

  return renderBrandedEmailShell({
    eyebrow: 'THALI CARE',
    headline: params.isCustomerReceipt ? `Support Token #${params.ticketCode}` : `Ticket #${params.ticketCode} · ${params.category}`,
    subline: 'Track resolution updates anytime in Thali Support.',
    bodyHtml,
  });
}
