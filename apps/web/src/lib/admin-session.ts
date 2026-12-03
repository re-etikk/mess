import type { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { ADMIN_GATE_COOKIE, verifyAdminGateToken } from '@/lib/admin-gate-edge';
import { verifyAdminOrServiceBearer } from '@/lib/auth-session';
import { requireAdmin } from '@/lib/supabase/admin';
import type { AdminCapability } from '@/lib/admin-rbac';

type AdminAccessResult = Awaited<ReturnType<typeof requireAdmin>>;

export { ADMIN_GATE_COOKIE, signAdminGateToken, verifyAdminGateToken } from '@/lib/admin-gate-edge';

/**
 * Clears session, admin gate, and all Supabase sb-* auth cookies on a response.
 */
export function clearAllAuthCookies(res: NextResponse, req?: NextRequest): void {
  res.cookies.set(ADMIN_GATE_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
  res.cookies.set('thali_session_token', '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });

  if (req) {
    for (const c of req.cookies.getAll()) {
      if (c.name.startsWith('sb-')) {
        res.cookies.set(c.name, '', {
          httpOnly: true,
          sameSite: 'lax',
          secure: process.env.NODE_ENV === 'production',
          path: '/',
          maxAge: 0,
        });
      }
    }
  }
}

/**
 * Requires BOTH valid admin role verification AND a cryptographic `thali_admin_session`
 * cookie issued explicitly by `/admin/login` (unless authenticated via service/admin Bearer key).
 */
export async function requireVerifiedAdminSession(
  req?: NextRequest,
  requiredCapability?: AdminCapability
): Promise<AdminAccessResult> {
  const authHeader = req?.headers.get('authorization');
  if (authHeader?.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (verifyAdminOrServiceBearer(token)) {
      return requireAdmin(req, requiredCapability);
    }
  }

  let gateRaw: string | undefined;
  if (req) {
    gateRaw = req.cookies.get(ADMIN_GATE_COOKIE)?.value;
  } else {
    try {
      const store = await cookies();
      gateRaw = store.get(ADMIN_GATE_COOKIE)?.value;
    } catch {
      gateRaw = undefined;
    }
  }

  const gate = await verifyAdminGateToken(gateRaw);
  if (!gate) {
    return {
      ok: false,
      status: 401,
      error: 'Admin portal sign-in is required. Please authenticate via /admin/login.',
    };
  }

  const access = await requireAdmin(req, requiredCapability);
  if (!access.ok) return access;

  if (access.userId !== gate.userId && access.userId !== 'service-admin') {
    return {
      ok: false,
      status: 401,
      error: 'Admin session mismatch. Please re-authenticate via /admin/login.',
    };
  }

  return access;
}
