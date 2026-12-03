import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import LandingPageClient from '@/components/LandingPageClient';
import { getAdminClient } from '@/lib/supabase/admin';
import { resolveHomeRedirectTarget } from '@/lib/home-redirect';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Thali — Mess Partner & Daily Tiffin Marketplace',
  description:
    'Discover verified daily mess kitchens near you or partner with Thali to launch digital menus, counter QR attendance, and flexible meal passes.',
  alternates: { canonical: 'https://www.thali.store' },
};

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
    const target = await resolveHomeRedirectTarget();
    if (target) {
      redirect(target);
    }
  }

  const { liveKitchenCount, liveCityCount } = await loadLiveStats();
  return <LandingPageClient liveKitchenCount={liveKitchenCount} liveCityCount={liveCityCount} />;
}
