import { cookies } from 'next/headers';
import { ADMIN_GATE_COOKIE, verifyAdminGateToken } from '@/lib/admin-gate-edge';
import { verifySignedSessionToken } from '@/lib/auth-session';
import { requireAdmin } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';

export interface HomeRedirectDeps {
  getCookie: (name: string) => Promise<string | undefined> | string | undefined;
  verifyAdminGate: (token: string | undefined) => Promise<{ userId: string } | null>;
  verifySession: (token: string) => { role?: string } | null;
  checkAdmin: () => Promise<{ ok: boolean; userId?: string }>;
  getSupabaseUser: () => Promise<{ id?: string; user_metadata?: Record<string, unknown> } | null>;
}

const defaultDeps: HomeRedirectDeps = {
  async getCookie(name: string) {
    const store = await cookies();
    return store.get(name)?.value;
  },
  verifyAdminGate: verifyAdminGateToken,
  verifySession: (token: string) => verifySignedSessionToken(token, 'thali_tok_'),
  checkAdmin: () => requireAdmin(),
  async getSupabaseUser() {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    return user;
  },
};

/**
 * Resolves the post-login workspace URL when an authenticated user lands on `/`.
 * Security & UX invariant: NEVER redirect an un-gated admin session (no valid
 * `thali_admin_session` cookie) to `/admin/console`, because middleware would bounce
 * visitors entering `thali.store` directly onto `/admin/login`.
 */
export async function resolveHomeRedirectTarget(deps: HomeRedirectDeps = defaultDeps): Promise<string | null> {
  try {
    const adminGateToken = await deps.getCookie(ADMIN_GATE_COOKIE);
    const verifiedGate = await deps.verifyAdminGate(adminGateToken);

    if (verifiedGate) {
      const adminCheck = await deps.checkAdmin();
      if (adminCheck.ok && adminCheck.userId === verifiedGate.userId) {
        return '/admin/console';
      }
    }

    const thaliSession = await deps.getCookie('thali_session_token');
    if (thaliSession) {
      const signed = deps.verifySession(thaliSession);
      if (signed) {
        if (signed.role === 'provider') return '/provider/portal';
        if (signed.role === 'customer') return '/customer/dashboard';
        if (signed.role === 'admin') return null;
      }
    }

    const user = await deps.getSupabaseUser();
    if (user) {
      const metaRole = String(user.user_metadata?.role || '').toLowerCase();
      if (metaRole === 'provider') return '/provider/portal';
      if (metaRole === 'admin') return null;

      // Guard against stale Supabase `sb-*` admin cookies whose 4h gate expired:
      // show the public home page instead of redirecting into `/admin/login` or customer dashboard.
      const adminCheck = await deps.checkAdmin();
      if (adminCheck.ok) {
        return null;
      }

      return '/customer/dashboard';
    }
  } catch {}
  return null;
}
