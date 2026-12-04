import { describe, expect, it, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { generateShortCounterCode, getIndiaDateString } from '../lib/crypto';
import { buildThaliPdfDocument, generateOrderAndInvoiceCodes } from '../lib/pdf-invoice';
import { platformStore } from '../lib/platform-service';
import { signSessionToken } from '../lib/auth-session';
import { GET as getInvoice } from '../app/api/invoices/[id]/route';
import { POST as postSupportTicket, GET as getSupportTicket } from '../app/api/support/ticket/route';
import { inMemorySupportTickets } from '../lib/support-store';
import { POST as postAiChat } from '../app/api/ai/support-chat/route';
import { resolveHomeRedirectTarget } from '../lib/home-redirect';
import { getWebDictionary, WEB_LANG_META } from '../lib/web-i18n';

describe('Thali V5: Short Counter PIN, Genuine PDF Invoices, 6-Digit Support Tokens & AI Chatbot', () => {
  beforeEach(() => {
    platformStore.subscriptions.clear();
    platformStore.providers.clear();
    inMemorySupportTickets.clear();
  });

  it('generates deterministic 6-digit daily slot PINs distinct per slot and provider', () => {
    const today = getIndiaDateString();
    const pinLunchA1 = generateShortCounterCode({ providerId: 'prov-1', date: today, slot: 'LUNCH' });
    const pinLunchA2 = generateShortCounterCode({ providerId: 'prov-1', date: today, slot: 'LUNCH' });
    const pinDinnerA = generateShortCounterCode({ providerId: 'prov-1', date: today, slot: 'DINNER' });
    const pinLunchB = generateShortCounterCode({ providerId: 'prov-2', date: today, slot: 'LUNCH' });

    expect(pinLunchA1).toMatch(/^\d{6}$/);
    expect(pinLunchA1).toBe(pinLunchA2);
    expect(pinLunchA1).not.toBe(pinDinnerA);
    expect(pinLunchA1).not.toBe(pinLunchB);
  });

  it('generates valid PDF 1.4 invoice & partner registration bytes with genuine codes', () => {
    const codes = generateOrderAndInvoiceCodes('sub-test-998811');
    expect(codes.invoiceNumber).toMatch(/^THL-INV-\d{4}-[A-Z0-9]+$/);
    expect(codes.orderReference).toMatch(/^THL-ORD-\d{4}-[A-Z0-9]+$/);

    const bytes = buildThaliPdfDocument({
      kind: 'subscription_invoice',
      documentNumber: codes.invoiceNumber,
      orderReference: codes.orderReference,
      issuedAtIso: new Date().toISOString(),
      statusLabel: 'Paid & Active',
      title: 'Meal Subscription Tax Invoice',
      subtitle: 'Maa Annapurna Kitchen',
      partyLeftLabel: 'Billed To',
      partyLeftLines: ['Aarav Sharma', 'aarav@example.com', 'Phone: +919876543210'],
      partyRightLabel: 'Issued By',
      partyRightLines: ['Maa Annapurna Kitchen', 'Sector 62, Noida'],
      detailsRows: [
        { label: 'Meal Plan', value: 'Early Unlimited Monthly' },
        { label: 'Payment Method', value: 'Online Payment' },
      ],
      lineItems: [{ label: 'Early Unlimited Monthly', amountLabel: 'Rs. 3000' }],
      totalLabel: 'TOTAL AMOUNT',
      totalAmountLabel: 'Rs. 3000',
    });

    const text = Buffer.from(bytes).toString('utf8');
    expect(text.startsWith('%PDF-1.4')).toBe(true);
    expect(text.trimEnd().endsWith('%%EOF')).toBe(true);
    expect(text).toContain(codes.invoiceNumber);
    expect(text).toContain(codes.orderReference);
    expect(text).toContain('Rs. 3000');
  });

  it('serves authenticated PDF invoices and blocks unauthorized access with 401/403', async () => {
    const ownerId = 'cust-inv-owner-1';
    const subId = 'sub-inv-valid-001';
    platformStore.providers.set('prov-inv-1', {
      id: 'prov-inv-1',
      owner_user_id: 'owner-1',
      display_name: 'Apna Rasoi Mess',
      slug: 'apna-rasoi',
      description: 'Home food',
      email: 'rasoi@thali.store',
      phone: '9876500001',
      address: 'Sector 18',
      locality: 'Sector 18',
      city: 'Noida',
      rating: 4.8,
      total_reviews: 20,
      cuisines: ['Indian'],
      dietary_types: ['veg'],
      status: 'active',
      created_at: new Date().toISOString(),
    });
    platformStore.subscriptions.set(subId, {
      id: subId,
      customer_id: ownerId,
      customer_name: 'Riya Gupta',
      customer_phone: '9876543210',
      customer_email: 'riya@example.com',
      provider_id: 'prov-inv-1',
      plan_id: 'plan-1',
      plan_type: 'fixed_period',
      plan_name: 'Monthly Two-Slot Pass',
      status: 'active',
      starts_at: new Date().toISOString(),
      expires_at: new Date(Date.now() + 28 * 86400000).toISOString(),
      remaining_meal_credits: null,
      initial_meal_credits: null,
      price_paid_paise: 320000,
      payment_mode: 'online',
      fulfillment_mode: 'pickup',
      created_at: new Date().toISOString(),
    });

    // 1. Unauthenticated caller must get 401
    const unauthReq = new NextRequest(`http://localhost/api/invoices/${subId}?format=pdf`);
    const unauthRes = await getInvoice(unauthReq, { params: Promise.resolve({ id: subId }) });
    expect(unauthRes.status).toBe(401);

    // 2. Different customer must get 403
    const otherTok = signSessionToken({ userId: 'cust-other-99', email: 'other@example.com', role: 'customer' });
    const otherReq = new NextRequest(`http://localhost/api/invoices/${subId}?format=pdf`, {
      headers: { Authorization: `Bearer ${otherTok}` },
    });
    const otherRes = await getInvoice(otherReq, { params: Promise.resolve({ id: subId }) });
    expect(otherRes.status).toBe(403);

    // 3. Subscription owner receives valid application/pdf bytes
    const ownerTok = signSessionToken({ userId: ownerId, email: 'riya@example.com', role: 'customer' });
    const ownerReq = new NextRequest(`http://localhost/api/invoices/${subId}?format=pdf`, {
      headers: { Authorization: `Bearer ${ownerTok}` },
    });
    const pdfRes = await getInvoice(ownerReq, { params: Promise.resolve({ id: subId }) });
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers.get('content-type')).toBe('application/pdf');
    const pdfBuf = Buffer.from(await pdfRes.arrayBuffer()).toString('utf8');
    expect(pdfBuf.startsWith('%PDF-1.4')).toBe(true);
    expect(pdfBuf).toContain('Rs. 3200');
  });

  it('issues real 6-digit support tokens on ticket POST and retrieves them on GET lookup', async () => {
    const postReq = new NextRequest('http://localhost/api/support/ticket', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Kabir Verma',
        email: 'kabir@example.com',
        phone: '9876543211',
        role: 'customer',
        category: 'Payment & Refund',
        subject: 'Invoice download help',
        description: 'Need a copy of my monthly pass tax invoice for Noida Sector 62.',
      }),
    });
    const postRes = await postSupportTicket(postReq);
    const postJson = await postRes.json();
    expect(postRes.status).toBe(201);
    expect(postJson.success).toBe(true);
    expect(postJson.ticket_code).toMatch(/^\d{6}$/);

    // Guest lookup requires 6-digit token + matching email
    const getReq = new NextRequest(
      `http://localhost/api/support/ticket?ticket_code=${postJson.ticket_code}&email=kabir@example.com`
    );
    const getRes = await getSupportTicket(getReq);
    const getJson = await getRes.json();
    expect(getRes.status).toBe(200);
    expect(getJson.success).toBe(true);
    expect(getJson.ticket.ticket_code).toBe(postJson.ticket_code);
    expect(getJson.ticket.status).toBe('open');
  });

  it('answers customer & partner inquiries via /api/ai/support-chat cleanly', async () => {
    const req = new NextRequest('http://localhost/api/ai/support-chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: 'Where can I download my PDF tax invoice?',
        role: 'customer',
      }),
    });
    const res = await postAiChat(req);
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(typeof json.reply).toBe('string');
    expect(json.reply.length).toBeGreaterThan(10);
    expect(Array.isArray(json.suggested_actions)).toBe(true);
  });

  it('keeps `/` on Home when admin session lacks valid gate cookie, and redirects verified workspaces cleanly', async () => {
    // 1. Stale Supabase admin session without valid `thali_admin_session` gate cookie MUST NOT redirect to `/admin/console`
    const ungatedAdmin = await resolveHomeRedirectTarget({
      getCookie: async () => undefined,
      verifyAdminGate: async () => null,
      verifySession: () => null,
      checkAdmin: async () => ({ ok: true, userId: 'admin-1' }),
      getSupabaseUser: async () => ({ id: 'admin-1', user_metadata: { role: 'admin' } }),
    });
    expect(ungatedAdmin).toBeNull();

    // 2. Stale admin user_roles record with blank metadata and no gate cookie also stays on Home
    const staleAdminRole = await resolveHomeRedirectTarget({
      getCookie: async () => undefined,
      verifyAdminGate: async () => null,
      verifySession: () => null,
      checkAdmin: async () => ({ ok: true, userId: 'admin-2' }),
      getSupabaseUser: async () => ({ id: 'admin-2', user_metadata: {} }),
    });
    expect(staleAdminRole).toBeNull();

    // 3. Verified `thali_admin_session` cookie matching userId redirects straight to `/admin/console`
    const unlockedAdmin = await resolveHomeRedirectTarget({
      getCookie: async (name) => (name === 'thali_admin_session' ? 'valid-gate' : undefined),
      verifyAdminGate: async (tok) => (tok === 'valid-gate' ? { userId: 'admin-1' } : null),
      verifySession: () => null,
      checkAdmin: async () => ({ ok: true, userId: 'admin-1' }),
      getSupabaseUser: async () => ({ id: 'admin-1', user_metadata: { role: 'admin' } }),
    });
    expect(unlockedAdmin).toBe('/admin/console');

    // 4. Customer and Partner sessions redirect to their respective isolated workspaces
    const partnerTarget = await resolveHomeRedirectTarget({
      getCookie: async (name) => (name === 'thali_session_token' ? 'partner-tok' : undefined),
      verifyAdminGate: async () => null,
      verifySession: () => ({ role: 'provider' }),
      checkAdmin: async () => ({ ok: false }),
      getSupabaseUser: async () => null,
    });
    expect(partnerTarget).toBe('/provider/portal');

    const customerTarget = await resolveHomeRedirectTarget({
      getCookie: async () => undefined,
      verifyAdminGate: async () => null,
      verifySession: () => null,
      checkAdmin: async () => ({ ok: false }),
      getSupabaseUser: async () => ({ id: 'cust-1', user_metadata: { role: 'customer' } }),
    });
    expect(customerTarget).toBe('/customer/dashboard');
  });

  it('provides translated UI dictionaries across all 7 supported web languages', () => {
    expect(WEB_LANG_META.length).toBe(7);
    const en = getWebDictionary('en');
    const hi = getWebDictionary('hi');
    const mr = getWebDictionary('mr');
    const bn = getWebDictionary('bn');
    const te = getWebDictionary('te');
    const kn = getWebDictionary('kn');
    const ta = getWebDictionary('ta');

    expect(hi.hero_title).not.toBe(en.hero_title);
    expect(mr.hero_title).not.toBe(en.hero_title);
    expect(bn.hero_title).not.toBe(en.hero_title);
    expect(te.nav_explore).toBeTruthy();
    expect(kn.nav_explore).toBeTruthy();
    expect(ta.nav_explore).toBeTruthy();
    expect(hi.workspace_signout).not.toBe(en.workspace_signout);
  });
});
