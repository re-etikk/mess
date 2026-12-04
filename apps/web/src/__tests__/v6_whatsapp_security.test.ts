import { describe, it, expect, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { buildWhatsAppUrl, normalizeWhatsAppDigits } from '../lib/whatsapp';
import {
  hashSecretCode,
  verifyHashedSecretCode,
  publicErrorMessage,
  signSessionToken,
} from '../lib/auth-session';
import { checkRateLimit, rateLimitHeaders } from '../lib/rate-limiter';
import { middleware } from '../middleware';
import { platformStore } from '../lib/platform-service';
import { GET as adminMetricsGet } from '../app/api/admin/metrics/route';
import { GET as adminCustomizeGet } from '../app/api/admin/customize/route';
import { GET as adminFinanceGet } from '../app/api/admin/finance/route';
import { GET as deliveryRidersGet } from '../app/api/delivery/riders/route';
import { GET as upiLookupGet } from '../app/api/upi/lookup/route';

describe('WhatsApp Support & Defense-in-Depth Security Audit (v6)', () => {
  beforeEach(() => {
    process.env.SESSION_SIGNING_SECRET = 'test-only-thali-session-secret-0001';
  });

  it('normalizes WhatsApp numbers cleanly and rejects empty/invalid inputs without fabricating numbers', () => {
    expect(normalizeWhatsAppDigits('9876543210')).toBe('919876543210');
    expect(normalizeWhatsAppDigits('098765-43210')).toBe('919876543210');
    expect(normalizeWhatsAppDigits('+91 98765 43210')).toBe('919876543210');
    expect(normalizeWhatsAppDigits('12345')).toBe('');
    expect(normalizeWhatsAppDigits('')).toBe('');
    expect(normalizeWhatsAppDigits(null)).toBe('');

    expect(buildWhatsAppUrl('')).toBeNull();
    expect(buildWhatsAppUrl('000')).toBeNull();
    expect(buildWhatsAppUrl('9876543210', 'Hi Kitchen!')).toBe(
      'https://wa.me/919876543210?text=Hi%20Kitchen!'
    );
  });

  it('hashes OTPs and 4-digit PINs with salted HMAC digests and verifies scope strictly', () => {
    const hashedOtp = hashSecretCode('847291', 'otp:user@example.com');
    const hashedOtpSecond = hashSecretCode('847291', 'otp:user@example.com');

    expect(hashedOtp).toMatch(/^h1\$[a-f0-9]+\$[a-f0-9]+$/);
    expect(hashedOtp).not.toContain('847291');
    // Independent random salts produce distinct hashes
    expect(hashedOtp).not.toBe(hashedOtpSecond);

    expect(verifyHashedSecretCode('847291', hashedOtp, 'otp:user@example.com')).toBe(true);
    expect(verifyHashedSecretCode('000000', hashedOtp, 'otp:user@example.com')).toBe(false);
    expect(verifyHashedSecretCode('847291', hashedOtp, 'otp:other@example.com')).toBe(false);

    const hashedPin = hashSecretCode('4829', 'rider_pin');
    expect(verifyHashedSecretCode('4829', hashedPin, 'rider_pin')).toBe(true);
    expect(verifyHashedSecretCode('4829', hashedPin, 'otp:rider')).toBe(false);
  });

  it('masks stored rider PINs on GET /api/delivery/riders while keeping has_pin intact', async () => {
    const providerId = `prov-rider-mask-${Date.now()}`;
    const ownerId = `owner-rider-mask-${Date.now()}`;
    platformStore.providers.set(providerId, {
      id: providerId,
      owner_user_id: ownerId,
      slug: providerId,
      display_name: 'Shield Kitchen',
      description: 'Test kitchen for security audit',
      phone: '9876543210',
      email: 'shield@thali.store',
      address: 'Sector 62',
      locality: 'Sector 62',
      city: 'Noida',
      rating: 4.9,
      total_reviews: 10,
      cuisines: ['North Indian'],
      dietary_types: ['veg'],
      status: 'active',
      is_open_today: true,
      created_at: new Date().toISOString(),
    });
    platformStore.providerRiders.set(`rider-mask-${Date.now()}`, {
      id: `rider-mask-${Date.now()}`,
      provider_id: providerId,
      name: 'Suresh Kumar',
      phone: '9876501234',
      pin_code: hashSecretCode('4829', 'rider_pin'),
      is_active: true,
    });

    const ownerToken = signSessionToken({
      userId: ownerId,
      email: 'shield@thali.store',
      role: 'provider',
      providerId,
    });
    const res = await deliveryRidersGet(
      new NextRequest(`https://www.thali.store/api/delivery/riders?provider_id=${providerId}`, {
        headers: { Authorization: `Bearer ${ownerToken}` },
      })
    );
    const data = await res.json();
    expect(res.status).toBe(200);
    expect(data.success).toBe(true);
    expect(data.riders.length).toBeGreaterThanOrEqual(1);
    expect(data.riders[0].pin_code).toBe('••••');
    expect(data.riders[0].has_pin).toBe(true);
    expect(JSON.stringify(data)).not.toContain('4829');
    expect(JSON.stringify(data)).not.toContain('h1$');
  });

  it('enforces HTTPS 308 redirect in production (skipping localhost) and private no-store headers', async () => {
    const env = process.env as Record<string, string | undefined>;
    const prevNodeEnv = env.NODE_ENV;
    try {
      env.NODE_ENV = 'production';
      const httpReq = new NextRequest('https://www.thali.store/explore', {
        headers: {
          host: 'www.thali.store',
          'x-forwarded-proto': 'http',
        },
      });
      const redirectRes = await middleware(httpReq);
      expect(redirectRes.status).toBe(308);
      expect(redirectRes.headers.get('location')).toBe('https://www.thali.store/explore');

      const localhostReq = new NextRequest('http://localhost:3000/customer/dashboard', {
        headers: {
          host: 'localhost:3000',
          'x-forwarded-proto': 'http',
        },
      });
      const localRes = await middleware(localhostReq);
      expect(localRes.status).toBe(200);
      expect(localRes.headers.get('cache-control')).toContain('no-store');
      expect(localRes.headers.get('x-robots-tag')).toContain('noindex');

      const adminBypassRes = await middleware(
        new NextRequest('https://www.thali.store/api/admin/metrics', {
          headers: { host: 'www.thali.store', 'x-forwarded-proto': 'https' },
        })
      );
      expect(adminBypassRes.status).toBe(401);
      expect(adminBypassRes.headers.get('cache-control')).toContain('no-store');
    } finally {
      env.NODE_ENV = prevNodeEnv;
    }
  });

  it('fails closed (401) on direct /api/admin/** route calls without verified admin gate cookie', async () => {
    const forgedCustomerToken = signSessionToken({
      userId: 'cust-attacker',
      email: 'attacker@example.com',
      role: 'customer',
    });

    const responses = await Promise.all([
      adminMetricsGet(new NextRequest('https://www.thali.store/api/admin/metrics')),
      adminCustomizeGet(
        new NextRequest('https://www.thali.store/api/admin/customize', {
          headers: { Authorization: `Bearer ${forgedCustomerToken}` },
        })
      ),
      adminFinanceGet(new NextRequest('https://www.thali.store/api/admin/finance')),
    ]);

    for (const res of responses) {
      expect(res.status).toBe(401);
    }
  });

  it('scrubs internal PostgreSQL / Supabase error strings before returning client JSON', () => {
    expect(
      publicErrorMessage(new Error('permission denied for table auth_otps (42501)'), 'Service unavailable.')
    ).toBe('Service unavailable.');
    expect(
      publicErrorMessage({ message: 'duplicate key value violates unique constraint "users_pkey" (23505)' }, 'Failed.')
    ).toBe('Failed.');
    expect(publicErrorMessage(new Error('relation "public.payments" does not exist'), 'Fallback.')).toBe('Fallback.');
    expect(publicErrorMessage(new Error('Please enter a valid 10-digit mobile number.'), 'Fallback.')).toBe(
      'Please enter a valid 10-digit mobile number.'
    );
  });

  it('rate-limits repeated requests cleanly and returns Retry-After headers', async () => {
    const rlKey = `test_bucket_${Date.now()}`;
    const first = checkRateLimit(rlKey, 2, 30_000);
    const second = checkRateLimit(rlKey, 2, 30_000);
    const third = checkRateLimit(rlKey, 2, 30_000);
    expect(first.isAllowed).toBe(true);
    expect(second.isAllowed).toBe(true);
    expect(third.isAllowed).toBe(false);
    expect(rateLimitHeaders(third)['Retry-After']).toBeDefined();

    const testIp = `203.0.113.${Math.floor(Math.random() * 200) + 10}`;
    let lastRes: Response | null = null;
    for (let i = 0; i < 31; i += 1) {
      lastRes = await upiLookupGet(
        new NextRequest(`https://www.thali.store/api/upi/lookup?upi_id=kitchen${i}@okaxis`, {
          headers: { 'x-forwarded-for': testIp },
        })
      );
    }
    expect(lastRes?.status).toBe(429);
    expect(lastRes?.headers.get('Retry-After')).toBeTruthy();
  });
});
