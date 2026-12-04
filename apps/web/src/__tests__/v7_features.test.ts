import { beforeEach, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { amountInWordsInr, buildThaliPdfDocument } from '../lib/pdf-invoice';
import { renderCustomerInvoiceEmailHtml, renderOtpEmailHtml, renderSupportTicketEmailHtml } from '../lib/email-templates';
import { signAdminChallengeToken, verifyAdminChallengeToken } from '../lib/admin-gate-edge';
import { extractGoogleAddressComponents } from '../lib/geocoding';
import { platformStore } from '../lib/platform-service';
import { signSessionToken } from '../lib/auth-session';
import { POST as otpSendPost } from '../app/api/auth/otp/send/route';
import { POST as adminLoginPost } from '../app/api/admin/auth/login/route';
import { POST as subscribePost } from '../app/api/subscription/subscribe/route';
import { POST as compliancePost } from '../app/api/provider/compliance/route';

describe('V7 Invoice PDF, Emails, Admin 2FA, Smart Plans, Precision Geo & Compliance Suite', () => {
  beforeEach(() => {
    process.env.SESSION_SIGNING_SECRET = 'test-v7-thali-secret-2026';
  });

  it('generates white Tax Invoice A4 PDF with amount in Indian words', () => {
    expect(amountInWordsInr(118.65)).toContain('One Hundred Eighteen Rupees');
    expect(amountInWordsInr(118.65)).toContain('Sixty Five Paise Only');

    const pdfBytes = buildThaliPdfDocument({
      kind: 'subscription_invoice',
      documentNumber: 'INV-THALI-001',
      orderReference: 'ORD-991002',
      issuedAtIso: '2026-12-04T10:00:00.000Z',
      statusLabel: 'Paid Digitally',
      title: 'Tax Invoice',
      subtitle: 'Annapurna Kitchen',
      placeOfSupply: 'Bihar (10)',
      hsnCode: '996331',
      serviceDescription: 'Daily Meal Service',
      partyLeftLabel: 'Subscriber',
      partyLeftLines: ['Riya Sharma', 'Sector 62, Noida'],
      partyRightLabel: 'Kitchen Partner',
      partyRightLines: ['Annapurna Kitchen', 'Sector 62, Noida'],
      detailsRows: [{ label: 'Plan', value: 'Monthly Lunch Pass' }],
      taxRows: [
        {
          particulars: 'Monthly Lunch Pass',
          grossInr: 2000,
          discountInr: 200,
          netInr: 1800,
          taxOrFeeInr: 0,
          totalInr: 1800,
        },
      ],
      totalAmountInr: 1800,
      paymentSettlementNote: 'Amount of INR 1,800 settled against ORD-991002.',
    });

    expect(pdfBytes.byteLength).toBeGreaterThan(800);
    expect(Buffer.from(pdfBytes.slice(0, 5)).toString('ascii')).toBe('%PDF-');
  });

  it('renders crisp light Order email with Schema.org JSON-LD and admin 2FA OTP email', () => {
    const orderHtml = renderCustomerInvoiceEmailHtml({
      customerName: 'Riya <script>alert(1)</script>',
      providerName: 'Annapurna Kitchen',
      providerAddress: 'Sector 62, Noida',
      planName: 'Monthly Lunch Pass',
      invoiceNumber: 'INV-THALI-002',
      orderReference: 'ORD-556677',
      amountInr: 1800,
      discountInr: 200,
      promoCode: 'FIRSTTHALI',
      paymentModeLabel: 'Cashfree Online',
      paymentStatus: 'Paid',
      startsAtLabel: '04 Dec 2026',
      expiresAtLabel: '03 Jan 2027',
      packagingLabel: 'Reusable Steel Tiffin',
    });

    expect(orderHtml).toContain('application/ld+json');
    expect(orderHtml).toContain('"@type":"Order"');
    expect(orderHtml).toContain('Annapurna Kitchen');
    expect(orderHtml).not.toContain('<script>alert(1)</script>');

    const otpHtml = renderOtpEmailHtml({
      recipientEmail: 'admin@thali.store',
      otpCode: '654321',
      purpose: 'admin_2fa',
    });
    expect(otpHtml).toContain('654321');
    expect(otpHtml).toContain('#FFFFFF');

    const supportHtml = renderSupportTicketEmailHtml({
      ticketCode: 'THL-4411',
      name: 'Amit',
      role: 'customer',
      email: 'amit@example.com',
      phone: '9876543210',
      category: 'delivery',
      message: 'Need gate drop.',
    });
    expect(supportHtml).toContain('THL-4411');
  });

  it('enforces mandatory 2-step Admin 2FA and blocks public OTP admin bypass', async () => {
    const bypassRes = await otpSendPost(
      new NextRequest('https://www.thali.store/api/auth/otp/send', {
        method: 'POST',
        body: JSON.stringify({ identifier: 'admin@thali.store', purpose: 'admin_login' }),
      })
    );
    expect(bypassRes.status).toBe(403);

    const bypass2faRes = await otpSendPost(
      new NextRequest('https://www.thali.store/api/auth/otp/send', {
        method: 'POST',
        body: JSON.stringify({ identifier: 'admin@thali.store', purpose: 'admin_2fa' }),
      })
    );
    expect(bypass2faRes.status).toBe(403);

    const missingPassRes = await adminLoginPost(
      new NextRequest('https://www.thali.store/api/admin/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: 'admin@thali.store', mode: 'otp' }),
      })
    );
    expect(missingPassRes.status).toBe(400);

    const token = await signAdminChallengeToken({
      userId: 'adm-1',
      email: 'admin@thali.store',
      adminRole: 'super_admin',
      ttlSeconds: 300,
    });
    const decoded = await verifyAdminChallengeToken(token);
    expect(decoded?.userId).toBe('adm-1');
    expect(decoded?.adminRole).toBe('super_admin');
    expect(await verifyAdminChallengeToken(`${token}tamper`)).toBeNull();
  });

  it('blocks duplicate monthly passes when covered (>5d left), queues renewal within 5d, and allows single-meal micro plans', async () => {
    const custId = 'cust-overlap-v7';
    const provId = 'prov-overlap-v7';
    const planLow = 'plan-v7-1800';
    const planHigh = 'plan-v7-2500';
    const planDaily = 'plan-v7-daily';

    platformStore.plans.set(planLow, {
      id: planLow,
      provider_id: provId,
      name: 'Standard Monthly',
      description: 'Monthly 1 meal',
      plan_type: 'fixed_period',
      duration_days: 30,
      price_paise: 180000,
      currency: 'INR',
      daily_meal_limit: 1,
      is_active: true,
      created_at: new Date().toISOString(),
    });
    platformStore.plans.set(planHigh, {
      id: planHigh,
      provider_id: provId,
      name: 'Premium Monthly',
      description: 'Monthly 2 meals',
      plan_type: 'fixed_period',
      duration_days: 30,
      price_paise: 250000,
      currency: 'INR',
      daily_meal_limit: 2,
      is_active: true,
      created_at: new Date().toISOString(),
    });
    platformStore.plans.set(planDaily, {
      id: planDaily,
      provider_id: provId,
      name: 'Single Lunch Plate',
      description: 'Single day order',
      plan_type: 'meal_credits',
      duration_days: 1,
      meal_credits: 1,
      price_paise: 8000,
      currency: 'INR',
      daily_meal_limit: 1,
      is_active: true,
      created_at: new Date().toISOString(),
    });

    const farExpiry = new Date(Date.now() + 20 * 86_400_000).toISOString();
    platformStore.subscriptions.set('sub-v7-active', {
      id: 'sub-v7-active',
      customer_id: custId,
      customer_name: 'Buyer',
      customer_phone: '9876543210',
      provider_id: provId,
      plan_id: planLow,
      plan_type: 'fixed_period',
      plan_name: 'Standard Monthly',
      status: 'active',
      starts_at: new Date(Date.now() - 10 * 86_400_000).toISOString(),
      expires_at: farExpiry,
      remaining_meal_credits: null,
      initial_meal_credits: null,
      price_paid_paise: 180000,
      payment_mode: 'counter_cash',
      fulfillment_mode: 'pickup',
      created_at: new Date().toISOString(),
    });

    const token = signSessionToken({ userId: custId, email: 'overlap@example.com', role: 'customer', name: 'Buyer' });

    const dupRes = await subscribePost(
      new NextRequest('https://www.thali.store/api/subscription/subscribe', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: JSON.stringify({ provider_id: provId, plan_id: planLow, customer_id: custId }),
      })
    );
    expect(dupRes.status).toBe(409);
    const dupJson = await dupRes.json();
    expect(dupJson.code).toBe('active_subscription_exists');

    const higherRes = await subscribePost(
      new NextRequest('https://www.thali.store/api/subscription/subscribe', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: JSON.stringify({ provider_id: provId, plan_id: planHigh, customer_id: custId }),
      })
    );
    expect(higherRes.status).toBe(409);
    const higherJson = await higherRes.json();
    expect(higherJson.code).toBe('use_plan_upgrade');

    // Single-meal micro order remains unrestricted anytime
    const singleRes = await subscribePost(
      new NextRequest('https://www.thali.store/api/subscription/subscribe', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: JSON.stringify({ provider_id: provId, plan_id: planDaily, customer_id: custId }),
      })
    );
    expect(singleRes.status).toBe(200);

    // Within 5 days of expiry: renewal queues cleanly after current expires_at
    const nearExpiry = new Date(Date.now() + 3 * 86_400_000).toISOString();
    platformStore.subscriptions.get('sub-v7-active')!.expires_at = nearExpiry;

    const renewRes = await subscribePost(
      new NextRequest('https://www.thali.store/api/subscription/subscribe', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: JSON.stringify({ provider_id: provId, plan_id: planLow, customer_id: custId }),
      })
    );
    expect(renewRes.status).toBe(200);
    const renewJson = await renewRes.json();
    expect(new Date(renewJson.subscription.starts_at).getTime()).toBeGreaterThanOrEqual(
      new Date(nearExpiry).getTime() - 1000
    );
  });

  it('extracts building-level Google address fields and validates partner compliance KYC submissions', async () => {
    const parsed = extractGoogleAddressComponents([
      { long_name: 'Shop 14', types: ['subpremise'] },
      { long_name: 'Tower B, Stellar Residency', types: ['premise'] },
      { long_name: 'Knowledge Park II Road', types: ['route'] },
      { long_name: 'Sector 62', types: ['sublocality_level_1'] },
      { long_name: 'Noida', types: ['locality'] },
      { long_name: 'Uttar Pradesh', types: ['administrative_area_level_1'] },
      { long_name: '201309', types: ['postal_code'] },
    ]);

    expect(parsed.building_no).toBe('Shop 14');
    expect(parsed.building_name).toBe('Tower B, Stellar Residency');
    expect(parsed.street).toBe('Knowledge Park II Road');
    expect(parsed.locality).toBe('Sector 62');
    expect(parsed.city).toBe('Noida');
    expect(parsed.state).toBe('Uttar Pradesh');
    expect(parsed.pincode).toBe('201309');

    const provToken = signSessionToken({
      userId: 'usr-comp-1',
      email: 'partner-kyc@thali.store',
      role: 'provider',
      providerId: 'prov-kyc-1',
      name: 'Owner',
    });

    const badFssai = await compliancePost(
      new NextRequest('https://www.thali.store/api/provider/compliance', {
        method: 'POST',
        headers: { Authorization: `Bearer ${provToken}` },
        body: JSON.stringify({ provider_id: 'prov-kyc-1', fssai_number: '12345', documents: [] }),
      })
    );
    expect(badFssai.status).toBe(400);

    const okKyc = await compliancePost(
      new NextRequest('https://www.thali.store/api/provider/compliance', {
        method: 'POST',
        headers: { Authorization: `Bearer ${provToken}` },
        body: JSON.stringify({
          provider_id: 'prov-kyc-1',
          fssai_number: '20425341000280',
          documents: [
            { document_type: 'fssai', document_reference: '20425341000280' },
            { document_type: 'owner_id', document_reference: 'ABCDE1234F' },
          ],
        }),
      })
    );
    expect(okKyc.status).toBe(200);
    const kycJson = await okKyc.json();
    expect(kycJson.success).toBe(true);
    expect(kycJson.documents.length).toBe(2);
  });
});
