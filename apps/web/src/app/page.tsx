import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import LandingPageClient from '@/components/LandingPageClient';
import { getAdminClient, requireAdmin } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { verifySignedSessionToken } from '@/lib/auth-session';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Thali — Mess Partner & Daily Tiffin Marketplace',
  description:
    'Discover verified daily mess kitchens near you or partner with Thali to launch digital menus, counter QR attendance, and flexible meal passes.',
  alternates: { canonical: 'https://www.thali.store' },
};

async function detectPostLoginRedirectTarget(): Promise<string | null> {
  try {
    const adminCheck = await requireAdmin();
    if (adminCheck.ok) {
      return '/admin/console';
    }

    const cookieStore = await cookies();
    const thaliSession = cookieStore.get('thali_session_token')?.value;
    if (thaliSession) {
      const signed = verifySignedSessionToken(thaliSession, 'thali_tok_');
      if (signed) {
        if (signed.role === 'admin') return '/admin/console';
        if (signed.role === 'provider') return '/provider/portal';
        return '/customer/dashboard';
      }
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      const role = String(user.user_metadata?.role || '').toLowerCase();
      if (role === 'provider') return '/provider/portal';
      if (role === 'admin') return '/admin/console';
      return '/customer/dashboard';
    }
  } catch {}
  return null;
}

async function loadLiveStats(): Promise<{ liveKitchenCount: number | null; liveCityCount: number | null }> {
  try {
    const admin = getAdminClient();
    if (!admin) return { liveKitchenCount: null, liveCityCount: null };

    const { data } = await admin
      .from('providers')
      .select('id, city')
      .eq('is_verified', true)
      .limit(500);

    if (!data || data.length === 0) return { liveKitchenCount: null, liveCityCount: null };
    const cities = new Set(data.map((row: any) => String(row.city || '').trim().toLowerCase()).filter(Boolean));
    return {
      liveKitchenCount: data.length,
      liveCityCount: cities.size > 0 ? cities.size : null,
    };
  } catch {
    return { liveKitchenCount: null, liveCityCount: null };
  }
}

export default async function HomePage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = searchParams ? await searchParams : {};
  const previewHome = sp?.preview === 'home';

  if (!previewHome) {
    const target = await detectPostLoginRedirectTarget();
    if (target) {
      redirect(target);
    }
  }

  const { liveKitchenCount, liveCityCount } = await loadLiveStats();
  return <LandingPageClient liveKitchenCount={liveKitchenCount} liveCityCount={liveCityCount} />;
}
