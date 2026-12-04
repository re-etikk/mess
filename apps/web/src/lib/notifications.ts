/**
 * Notification Service for Thali
 * Handles sending Email and SMS alerts for provider approval, verification credentials,
 * and customer subscriptions.
 * Supports:
 * - Resend API (Transactional Email) via RESEND_API_KEY
 * - Fast2SMS (Indian SMS Gateway) via FAST2SMS_API_KEY
 * - Twilio (Global SMS) via TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_PHONE_NUMBER
 * - 1-Click WhatsApp & SMS direct deep links for manual delivery
 */

import { escapeHtml } from './auth-session';
import {
  getPublicBrandBaseUrl,
  renderCustomerInvoiceEmailHtml,
  renderPartnerApprovalEmailHtml,
  renderPartnerRegistrationEmailHtml,
} from './email-templates';
import {
  buildThaliPdfDocument,
  formatIstDateLabel,
  generateOrderAndInvoiceCodes,
} from './pdf-invoice';

export interface ProviderApprovalNoticeParams {
  provider_name: string;
  phone: string;
  email: string;
  user_id: string;
  login_url?: string;
}

export interface NotificationDispatchResult {
  email_sent: boolean;
  sms_sent: boolean;
  email_provider: string;
  sms_provider: string;
  message_text: string;
  whatsapp_url: string;
  sms_url: string;
  credentials: {
    user_id: string;
    email: string;
    phone: string;
    login_url: string;
  };
  error?: string;
}

export async function sendProviderApprovalNotice(
  params: ProviderApprovalNoticeParams
): Promise<NotificationDispatchResult> {
  const cleanPhone = params.phone.replace(/\D/g, '');
  const phoneFormatted = cleanPhone.length === 10 ? `+91${cleanPhone}` : `+${cleanPhone}`;
  const phone10Digits = cleanPhone.slice(-10);
  const configuredBaseUrl = getPublicBrandBaseUrl();
  const loginUrl = params.login_url || `${configuredBaseUrl}/partner/login`;

  const messageText = `Namaste! Aapka mess "${params.provider_name}" Thali platform par successfully verify aur activate ho gaya hai.

Partner portal: ${loginUrl}
Email: ${params.email}
Use the password you registered with, or choose "Forgot password" to reset it.

Ab aap Thali Partner App ya Web Portal me login karke daily QR & 6-digit counter code generate kar sakte hain aur customer subscriptions manage kar sakte hain. Shubhkaamnaye!`;

  const whatsappUrl = `https://wa.me/91${phone10Digits}?text=${encodeURIComponent(messageText)}`;
  const smsUrl = `sms:+91${phone10Digits}?body=${encodeURIComponent(messageText)}`;

  let emailSent = false;
  let emailProvider = 'none';
  let smsSent = false;
  let smsProvider = 'none';

  const brandedHtml = renderPartnerApprovalEmailHtml({
    providerName: params.provider_name,
    email: params.email,
    phone: phone10Digits || params.phone,
    loginUrl,
  });

  // 1. Try Resend API for Email
  const resendApiKey = process.env.RESEND_API_KEY;
  if (resendApiKey && params.email && params.email.includes('@')) {
    try {
      const emailRes = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: process.env.RESEND_FROM_EMAIL || 'Thali Partner Care <support@thali.store>',
          to: [params.email],
          subject: `Your mess "${params.provider_name}" is verified on Thali`,
          text: messageText,
          html: brandedHtml,
        }),
      });

      if (emailRes.ok) {
        emailSent = true;
        emailProvider = 'resend';
      } else {
        const errJson = await emailRes.json().catch(() => ({}));
        console.warn('Resend email dispatch error:', errJson);
        const adminEmail = process.env.ADMIN_EMAIL || process.env.RESEND_ACCOUNT_EMAIL;
        if (adminEmail && params.email !== adminEmail) {
          try {
            const adminCopyRes = await fetch('https://api.resend.com/emails', {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${resendApiKey}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                from: process.env.RESEND_FROM_EMAIL || 'Thali Partner Care <support@thali.store>',
                to: [adminEmail],
                subject: `[Admin Alert] Mess Verified: "${params.provider_name}"`,
                text: messageText,
                html: brandedHtml,
              }),
            });
            if (adminCopyRes.ok) {
              emailSent = true;
              emailProvider = 'resend (delivered to admin)';
            }
          } catch {}
        }
      }
    } catch (e: any) {
      console.warn('Failed to dispatch Resend email:', e?.message || e);
    }
  }

  // 2. Try Fast2SMS for Indian SMS
  const fast2SmsKey = process.env.FAST2SMS_API_KEY;
  if (fast2SmsKey && phone10Digits.length === 10) {
    try {
      const smsRes = await fetch('https://www.fast2sms.com/dev/bulkV2', {
        method: 'POST',
        headers: {
          authorization: fast2SmsKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          route: 'q',
          message: `Thali Mess verified: ${params.provider_name}. Sign in at ${loginUrl} with your registered account. Use Forgot password if needed.`,
          language: 'english',
          flash: 0,
          numbers: phone10Digits,
        }),
      });

      const smsJson = await smsRes.json().catch(() => ({}));
      if (smsRes.ok && (smsJson.return === true || smsJson.status_code === 200)) {
        smsSent = true;
        smsProvider = 'fast2sms';
      } else {
        console.warn('Fast2SMS dispatch notice:', smsJson.message || smsJson);
      }
    } catch (e: any) {
      console.warn('Fast2SMS exception:', e?.message || e);
    }
  }

  // 3. Try Twilio if Fast2SMS not configured
  const twilioSid = process.env.TWILIO_ACCOUNT_SID;
  const twilioToken = process.env.TWILIO_AUTH_TOKEN;
  const twilioPhone = process.env.TWILIO_PHONE_NUMBER;
  if (!smsSent && twilioSid && twilioToken && twilioPhone) {
    try {
      const twilioUrl = `https://api.twilio.com/2010-04-01/Accounts/${twilioSid}/Messages.json`;
      const formParams = new URLSearchParams();
      formParams.append('To', phoneFormatted);
      formParams.append('From', twilioPhone);
      formParams.append('Body', `Thali Mess verified: ${params.provider_name}. Sign in at ${loginUrl} with your registered account. Use Forgot password if needed.`);

      const twilioRes = await fetch(twilioUrl, {
        method: 'POST',
        headers: {
          Authorization: 'Basic ' + Buffer.from(`${twilioSid}:${twilioToken}`).toString('base64'),
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: formParams.toString(),
      });

      if (twilioRes.ok) {
        smsSent = true;
        smsProvider = 'twilio';
      }
    } catch (e: any) {
      console.warn('Twilio SMS exception:', e?.message || e);
    }
  }

  return {
    email_sent: emailSent,
    sms_sent: smsSent,
    email_provider: emailProvider,
    sms_provider: smsProvider,
    message_text: messageText,
    whatsapp_url: whatsappUrl,
    sms_url: smsUrl,
    credentials: {
      user_id: phone10Digits,
      email: params.email,
      phone: phone10Digits,
      login_url: loginUrl,
    },
  };
}

export async function sendEmailNotification(params: {
  to: string;
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
  attachments?: Array<{ filename: string; content: string }>;
}): Promise<{ success: boolean; error?: string }> {
  const resendApiKey = process.env.RESEND_API_KEY;
  if (!resendApiKey) {
    console.warn('RESEND_API_KEY is not configured');
    return { success: false, error: 'RESEND_API_KEY missing' };
  }

  try {
    const payload: Record<string, any> = {
      from: process.env.RESEND_FROM_EMAIL || 'Thali Support <support@thali.store>',
      to: [params.to],
      subject: params.subject,
      html: params.html,
      text: params.text || params.html.replace(/<[^>]+>/g, ''),
    };
    if (params.replyTo) payload.reply_to = params.replyTo;
    if (params.attachments && params.attachments.length > 0) {
      payload.attachments = params.attachments;
    }

    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (res.ok) {
      return { success: true };
    }
    const errData = await res.json().catch(() => ({}));
    return { success: false, error: errData.message || 'Resend API returned error' };
  } catch (err: any) {
    return { success: false, error: err.message || 'Unknown network error' };
  }
}

export interface ProviderRegistrationEmailParams {
  to: string;
  ownerName: string;
  providerName: string;
  providerId: string;
  phone: string;
  city: string;
  address?: string;
  supportsPickup: boolean;
  supportsDelivery: boolean;
  requiresApproval: boolean;
  loginUrl?: string;
}

export async function sendProviderRegistrationEmail(
  params: ProviderRegistrationEmailParams
): Promise<{ success: boolean; receiptNumber: string; orderReference: string; error?: string }> {
  const codes = generateOrderAndInvoiceCodes(params.providerId);
  const receiptNumber = codes.invoiceNumber.replace('THL-INV-', 'THL-REG-');
  const orderReference = codes.orderReference.replace('THL-ORD-', 'THL-KRN-');
  const baseUrl = getPublicBrandBaseUrl();
  const loginUrl = params.loginUrl || `${baseUrl}/partner/login`;
  const issuedIso = new Date().toISOString();

  const pdfBytes = buildThaliPdfDocument({
    kind: 'partner_registration',
    documentNumber: receiptNumber,
    orderReference,
    issuedAtIso: issuedIso,
    statusLabel: params.requiresApproval ? 'Pending Admin Verification' : 'Verified & Active',
    title: 'Kitchen Partner Registration Receipt',
    subtitle: 'Official Mess Partner Onboarding & Verification Record',
    partyLeftLabel: 'Kitchen Owner / Applicant',
    partyLeftLines: [
      params.ownerName || 'Kitchen Owner',
      params.to,
      params.phone ? `Phone: ${params.phone}` : '',
    ].filter(Boolean),
    partyRightLabel: 'Registered Kitchen',
    partyRightLines: [
      params.providerName,
      params.address || params.city || 'India',
      `Modes: ${[params.supportsPickup ? 'Counter Pickup' : '', params.supportsDelivery ? 'Home Delivery' : ''].filter(Boolean).join(', ') || 'Pickup'}`,
    ],
    detailsRows: [
      { label: 'Kitchen Partner Name', value: params.providerName },
      { label: 'Owner Name', value: params.ownerName },
      { label: 'Verification Status', value: params.requiresApproval ? 'Pending Review' : 'Active' },
      { label: 'Service City', value: params.city || 'India' },
      { label: 'Registered Email', value: params.to },
      { label: 'Registered Mobile', value: params.phone || 'On file' },
      { label: 'Kitchen ID', value: params.providerId },
    ],
    footerLines: [
      'Retain this Kitchen Registration Receipt for onboarding & partner support inquiries.',
      `Support: support@thali.store | Portal: ${loginUrl}`,
    ],
  });

  const html = renderPartnerRegistrationEmailHtml({
    ownerName: params.ownerName,
    providerName: params.providerName,
    receiptNumber,
    orderReference,
    email: params.to,
    phone: params.phone,
    city: params.city,
    requiresApproval: params.requiresApproval,
    loginUrl,
  });

  const sent = await sendEmailNotification({
    to: params.to,
    subject: `Registration Receipt #${receiptNumber} — ${params.providerName} on Thali`,
    html,
    attachments: [
      {
        filename: `${receiptNumber}.pdf`,
        content: Buffer.from(pdfBytes).toString('base64'),
      },
    ],
  });

  return {
    success: sent.success,
    receiptNumber,
    orderReference,
    error: sent.error,
  };
}

export interface CustomerInvoiceEmailParams {
  to: string;
  customerName: string;
  customerPhone?: string;
  providerName: string;
  providerAddress?: string;
  planName: string;
  subscriptionId: string;
  invoiceNumber?: string;
  orderReference?: string;
  amountInr: number;
  subtotalInr?: number;
  deliveryFeeInr?: number;
  platformFeeInr?: number;
  discountInr?: number;
  promoCode?: string;
  paymentMode: string;
  paymentStatus: string;
  startsAtIso: string;
  expiresAtIso: string;
  packagingPreference?: string;
  transactionRef?: string;
  attachPdf?: boolean;
}

export async function sendCustomerInvoiceEmail(
  params: CustomerInvoiceEmailParams
): Promise<{ success: boolean; invoiceNumber?: string; orderReference?: string; error?: string }> {
  const email = (params.to || '').trim();
  if (!email || !email.includes('@')) {
    return { success: false, error: 'Customer email missing' };
  }

  const startsAtLabel = formatIstDateLabel(params.startsAtIso);
  const expiresAtLabel = formatIstDateLabel(params.expiresAtIso);
  const codes = generateOrderAndInvoiceCodes(params.subscriptionId);
  const invoiceNumber = params.invoiceNumber || codes.invoiceNumber;
  const orderReference = params.orderReference || codes.orderReference;
  const baseUrl = getPublicBrandBaseUrl();

  const payLabel =
    params.paymentMode === 'counter_cash'
      ? 'Pay Cash at Counter'
      : params.paymentMode === 'direct_upi'
      ? 'Direct UPI Payment'
      : 'Cashfree Online (UPI / Cards)';
  const pkgLabel =
    params.packagingPreference === 'disposable'
      ? 'Disposable Container'
      : params.packagingPreference === 'dine_in'
      ? 'Dine-in / Counter Pickup'
      : 'Reusable Tiffin';

  const subtotalVal =
    params.subtotalInr != null
      ? params.subtotalInr
      : Math.max(
          0,
          Math.round(params.amountInr + (params.discountInr || 0) - (params.deliveryFeeInr || 0) - (params.platformFeeInr || 0))
        );

  const lineItems = [
    { label: `${params.planName} (Meal Pass)`, amountLabel: `Rs. ${Math.round(subtotalVal)}` },
    ...(params.deliveryFeeInr && params.deliveryFeeInr > 0
      ? [{ label: 'Doorstep Delivery Fee', amountLabel: `Rs. ${Math.round(params.deliveryFeeInr)}` }]
      : []),
    ...(params.platformFeeInr && params.platformFeeInr > 0
      ? [{ label: 'Platform Handling Fee', amountLabel: `Rs. ${Math.round(params.platformFeeInr)}` }]
      : []),
    ...(params.discountInr && params.discountInr > 0
      ? [{ label: `Promo Discount${params.promoCode ? ` (${params.promoCode})` : ''}`, amountLabel: `- Rs. ${Math.round(params.discountInr)}` }]
      : []),
  ];

  const grossInr = Number((subtotalVal).toFixed(2));
  const feeInr = Number(((params.deliveryFeeInr || 0) + (params.platformFeeInr || 0)).toFixed(2));
  const discInr = Number((params.discountInr || 0).toFixed(2));

  const pdfBytes = buildThaliPdfDocument({
    kind: 'subscription_invoice',
    documentNumber: invoiceNumber,
    orderReference,
    issuedAtIso: new Date().toISOString(),
    statusLabel: params.paymentStatus,
    title: 'Tax Invoice',
    subtitle: params.providerName,
    placeOfSupply: params.providerAddress || 'India',
    hsnCode: '996331',
    serviceDescription: 'Daily Meal & Tiffin Service',
    partyLeftLabel: 'Subscriber',
    partyLeftLines: [
      params.customerName || 'Subscriber',
      email,
      params.customerPhone ? `Phone: ${params.customerPhone}` : '',
    ].filter(Boolean),
    partyRightLabel: 'Kitchen Partner',
    partyRightLines: [
      params.providerName,
      params.providerAddress || 'Registered Mess Kitchen',
    ],
    detailsRows: [
      { label: 'Meal Plan', value: params.planName },
      { label: 'Validity Period', value: `${startsAtLabel} to ${expiresAtLabel}` },
      { label: 'Tiffin / Packaging', value: pkgLabel },
      { label: 'Payment Method', value: payLabel },
      ...(params.transactionRef ? [{ label: 'Gateway Ref', value: params.transactionRef }] : []),
    ],
    taxRows: [
      {
        particulars: `1 x ${params.planName}`,
        grossInr,
        discountInr: discInr,
        netInr: Math.max(0, grossInr - discInr),
        taxOrFeeInr: feeInr,
        totalInr: Number(params.amountInr.toFixed(2)),
      },
    ],
    totalAmountInr: Number(params.amountInr.toFixed(2)),
    paymentSettlementNote: `Amount of INR ${params.amountInr.toFixed(2)} (${payLabel}) settled against Order ID ${orderReference} dated ${formatIstDateLabel()}.`,
    lineItems,
    totalLabel: 'TOTAL AMOUNT',
    totalAmountLabel: `Rs. ${params.amountInr.toFixed(2)}`,
  });

  const html = renderCustomerInvoiceEmailHtml({
    customerName: params.customerName || 'Subscriber',
    providerName: params.providerName,
    providerAddress: params.providerAddress,
    planName: params.planName,
    invoiceNumber,
    orderReference,
    amountInr: params.amountInr,
    discountInr: params.discountInr,
    promoCode: params.promoCode,
    paymentModeLabel: payLabel,
    paymentStatus: params.paymentStatus,
    startsAtLabel,
    expiresAtLabel,
    packagingLabel: pkgLabel,
    transactionRef: params.transactionRef,
    invoiceDownloadUrl: `${baseUrl}/api/invoices/${encodeURIComponent(params.subscriptionId)}?format=pdf`,
  });

  const sent = await sendEmailNotification({
    to: email,
    subject: `Thali Invoice #${invoiceNumber} — ${params.planName} (${params.providerName})`,
    html,
    attachments:
      params.attachPdf === false
        ? undefined
        : [
            {
              filename: `${invoiceNumber}.pdf`,
              content: Buffer.from(pdfBytes).toString('base64'),
            },
          ],
  });

  return {
    success: sent.success,
    invoiceNumber,
    orderReference,
    error: sent.error,
  };
}
