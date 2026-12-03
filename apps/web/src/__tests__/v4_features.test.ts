import { describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { middleware } from '@/middleware';
import {
  ADMIN_GATE_COOKIE,
  requireVerifiedAdminSession,
  signAdminGateToken,
  verifyAdminGateToken,
} from '@/lib/admin-session';
import { POST as adminAuthLoginPost } from '@/app/api/admin/auth/login/route';
import { GET as customerMealsGet } from '@/app/api/customer/meals/route';
import { GET as searchMessGet } from '@/app/api/mess/search/route';
import { signSessionToken } from '@/lib/auth-session';
import { getIndiaDateString } from '@/lib/crypto';
import { toIndiaDateString } from '@/lib/ist-date';
import {
  canonicalizeHinglish,
  findMatchingMenuItems,
  parseSmartSearchQuery,
  suggestSearchTerms,
} from '@/lib/dish-search-engine';
import { platformStore } from '@/lib/platform-service';

describe('Thali V4: Admin Auth Isolation & Hinglish Smart Search', () => {
  it('blocks unauthenticated /admin and /admin/console access and redirects to /admin/login', async () => {
    const req = new NextRequest('http://localhost:3000/admin/console/offers?tab=active');
    const res = await middleware(req);
    expect(res.status).toBe(307);
    const location = res.headers.get('location') || '';
    expect(location).toContain('/admin/login');
    expect(location).toContain(encodeURIComponent('/admin/console/offers?tab=active'));
  });

  it('allows /admin/login without session cookie and blocks /api/admin/* with 401', async () => {
    const loginReq = new NextRequest('http://localhost:3000/admin/login');
    const loginRes = await middleware(loginReq);
    expect(loginRes.status).toBe(200);

    const apiReq = new NextRequest('http://localhost:3000/api/admin/metrics', {
      headers: { cookie: 'thali_session_token=customer_cookie_only' },
    });
    const apiRes = await middleware(apiReq);
    expect(apiRes.status).toBe(401);
    const json = await apiRes.json();
    expect(json.success).toBe(false);
  });

  it('signs and verifies cryptographic thali_admin_session tokens and rejects tampered tokens', async () => {
    const token = await signAdminGateToken({
      userId: 'admin-user-1',
      email: 'ops@thali.store',
      adminRole: 'super_admin',
      ttlSeconds: 3600,
    });
    const verified = await verifyAdminGateToken(token, 'admin-user-1');
    expect(verified).not.toBeNull();
    expect(verified?.adminRole).toBe('super_admin');

    // Tamper signature
    const tampered = `${token.slice(0, -4)}ffff`;
    expect(await verifyAdminGateToken(tampered)).toBeNull();

    // Valid gate cookie passes edge middleware for /admin/console
    const req = new NextRequest('http://localhost:3000/admin/console', {
      headers: { cookie: `${ADMIN_GATE_COOKIE}=${token}` },
    });
    const res = await middleware(req);
    expect(res.status).toBe(200);

    // Without gate cookie, requireVerifiedAdminSession fails closed
    const unauthReq = new NextRequest('http://localhost:3000/api/admin/offers');
    const sessionCheck = await requireVerifiedAdminSession(unauthReq);
    expect(sessionCheck.ok).toBe(false);
    if (!sessionCheck.ok) {
      expect(sessionCheck.status).toBe(401);
    }
  });

  it('validates /api/admin/auth/login input strictly', async () => {
    const req = new NextRequest('http://localhost:3000/api/admin/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'not-an-email', password: '' }),
    });
    const res = await adminAuthLoginPost(req);
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.success).toBe(false);
  });

  it('parses natural Hinglish queries, finds matched menu dishes, and suggests typo corrections', () => {
    expect(canonicalizeHinglish('aalo')).toBe('alu');
    expect(canonicalizeHinglish('aalu')).toBe('alu');
    expect(canonicalizeHinglish('omelette')).toBe(canonicalizeHinglish('omlet'));

    const parsed = parseSmartSearchQuery('aalo paratha under 80 veg');
    expect(parsed.cleanQuery).toBe('aalo paratha');
    expect(parsed.maxMealPriceInr).toBe(80);
    expect(parsed.dietaryHint).toBe('veg');
    expect(parsed.deliveryOnly).toBe(false);

    const parsedMonthly = parseSmartSearchQuery('mix veg lunch under 3500 home delivery');
    expect(parsedMonthly.cleanQuery).toBe('mix veg');
    expect(parsedMonthly.slotHint).toBe('lunch');
    expect(parsedMonthly.maxMonthlyInr).toBe(3500);
    expect(parsedMonthly.deliveryOnly).toBe(true);

    const matched = findMatchingMenuItems('aalo paratha', [
      { name: 'Aloo Paratha with Curd', slot: 'BREAKFAST', price_inr: 65, is_add_on: false },
      { name: 'Margherita Pizza', slot: 'SNACKS', price_inr: 150, is_add_on: true },
    ]);
    expect(matched).toHaveLength(1);
    expect(matched[0].name).toBe('Aloo Paratha with Curd');
    expect(matched[0].price_inr).toBe(65);

    const suggestions = suggestSearchTerms('aalo pratha', ['Aloo Paratha', 'Paneer Thali', 'Dal Chawal']);
    expect(suggestions[0]).toBe('Aloo Paratha');
  });

  it('returns structured smart filters, normalized_query, and suggestions from /api/mess/search', async () => {
    platformStore.providers.set('prov-v4-test', {
      id: 'prov-v4-test',
      display_name: 'Annapurna Aloo Kitchen',
      status: 'active',
      description: 'Fresh Aloo Paratha and home-style thalis',
      address: 'Sector 62, Noida',
      supports_pickup: true,
      supports_delivery: true,
      is_open_today: true,
    } as any);

    const req = new NextRequest('http://localhost:3000/api/mess/search?q=aalo%20under%2080%20delivery');
    const res = await searchMessGet(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.success).toBe(true);
    expect(Array.isArray(json.providers)).toBe(true);
    expect(json.normalized_query).toBe('alu');
    expect(json.applied_filters).toMatchObject({
      max_meal_price_inr: 80,
      delivery_only: true,
    });
    expect(Array.isArray(json.suggested_queries)).toBe(true);

    platformStore.providers.delete('prov-v4-test');
  });

  it('aligns subscription active date with IST calendar day during 18:30-23:59 UTC rollover', async () => {
    vi.useFakeTimers();
    try {
      // 19:25:02 UTC on Dec 3 is already 00:55:02 IST on Dec 4
      vi.setSystemTime(new Date('2026-12-03T19:25:02.000Z'));
      expect(getIndiaDateString()).toBe('2026-12-04');
      expect(toIndiaDateString(new Date())).toBe('2026-12-04');

      const custId = 'cust-tz-check';
      const subId = 'sub-tz-check';
      platformStore.subscriptions.set(subId, {
        id: subId,
        customer_id: custId,
        customer_name: 'Riya',
        provider_id: 'prov-tz-check',
        plan_id: 'plan-tz',
        plan_type: 'fixed_period',
        plan_name: 'Monthly Plan',
        status: 'active',
        starts_at: new Date().toISOString(),
        expires_at: new Date(Date.now() + 7 * 86400000).toISOString(),
        price_paid_paise: 180000,
        payment_mode: 'cashfree_online',
        created_at: new Date().toISOString(),
      });

      const tok = signSessionToken({ userId: custId, email: 'riya@example.com', role: 'customer', name: 'Riya' });
      const res = await customerMealsGet(
        new NextRequest(`https://www.thali.store/api/customer/meals?customer_id=${custId}&date=${getIndiaDateString()}`, {
          headers: { Authorization: `Bearer ${tok}` },
        })
      );
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.success).toBe(true);
      expect(json.has_active_subscription).toBe(true);
      expect(json.meals.find((m: any) => m.slot === 'LUNCH')).toBeDefined();
      platformStore.subscriptions.delete(subId);
    } finally {
      vi.useRealTimers();
    }
  });
});
