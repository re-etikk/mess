import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Calendar, CheckCircle2, Clock, MapPin, MessageCircle, Store, Utensils, UtensilsCrossed } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { getIstWeekday, isKitchenOpenFromRecord, isUndefinedColumnError } from '@/lib/kitchen-status';
import { buildWhatsAppUrl } from '@/lib/whatsapp';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  try {
    const supabase = await createClient();
    const column = /^[0-9a-f-]{36}$/i.test(id) ? 'id' : 'slug';
    const { data: provider } = await supabase
      .from('providers')
      .select('display_name,description,locality,city')
      .eq(column, id)
      .eq('status', 'active')
      .maybeSingle();

    if (provider) {
      return {
        title: `${provider.display_name} — Mess & Daily Meals`,
        description:
          provider.description ||
          `View daily meals, menu and subscription plans for ${provider.display_name} in ${provider.locality || provider.city || 'your area'} on Thali.`,
        alternates: { canonical: `https://www.thali.store/provider/${id}` },
        openGraph: {
          title: `${provider.display_name} | Thali`,
          description: provider.description || `Everyday meals at ${provider.display_name}.`,
          url: `https://www.thali.store/provider/${id}`,
          images: [{ url: '/brand/og-preview.jpg', width: 1200, height: 630, alt: `${provider.display_name} on Thali` }],
        },
      };
    }
  } catch {}

  return {
    title: 'Mess Provider',
    description: 'View meal plans and operating hours on Thali.',
    robots: { index: false, follow: false },
  };
}

export default async function ProviderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const supabase = await createClient();
    const column = /^[0-9a-f-]{36}$/i.test(id) ? 'id' : 'slug';
    const primaryRes = await supabase
      .from('providers')
      .select('id,display_name,description,cover_path,logo_path,locality,city,state,pincode,supports_pickup,supports_delivery,public_phone,whatsapp_number,whatsapp_chat_enabled,status,is_accepting_orders')
      .eq(column, id)
      .eq('status', 'active')
      .maybeSingle();

    let provider: any = primaryRes.data;
    if (
      isUndefinedColumnError(primaryRes.error, 'is_accepting_orders') ||
      isUndefinedColumnError(primaryRes.error, 'whatsapp_number') ||
      isUndefinedColumnError(primaryRes.error, 'whatsapp_chat_enabled')
    ) {
      const fallbackRes = await supabase
        .from('providers')
        .select('id,display_name,description,cover_path,logo_path,locality,city,state,pincode,supports_pickup,supports_delivery,public_phone,status')
        .eq(column, id)
        .eq('status', 'active')
        .maybeSingle();
      provider = fallbackRes.data;
    }

    if (!provider) notFound();

    const todayWeekday = getIstWeekday();

    const [slotsPrimary, menuResult, plansResult, todayHoursResult] = await Promise.all([
      supabase
        .from('meal_slots')
        .select('id,name,starts_at_local,ends_at_local,single_meal_price_paise')
        .eq('provider_id', provider.id)
        .eq('active', true)
        .order('starts_at_local'),
      supabase
        .from('menu_items')
        .select('id,name,description,category,dietary_type,price_paise,meal_slot_id,is_add_on')
        .eq('provider_id', provider.id)
        .eq('active', true),
      supabase
        .from('subscription_plans')
        .select('id,name,description,plan_type,duration_months,meal_credits,price_paise,published')
        .eq('provider_id', provider.id)
        .eq('active', true)
        .order('price_paise'),
      supabase
        .from('provider_operating_hours')
        .select('closed')
        .eq('provider_id', provider.id)
        .eq('weekday', todayWeekday)
        .maybeSingle(),
    ]);

    let slots: any[] = slotsPrimary.data ?? [];
    if (isUndefinedColumnError(slotsPrimary.error, 'single_meal_price_paise')) {
      const fbSlots = await supabase
        .from('meal_slots')
        .select('id,name,starts_at_local,ends_at_local')
        .eq('provider_id', provider.id)
        .eq('active', true)
        .order('starts_at_local');
      slots = fbSlots.data ?? [];
    }

    const isOpenToday = isKitchenOpenFromRecord({
      status: provider.status,
      is_accepting_orders: provider.is_accepting_orders,
      todayHours: todayHoursResult.data,
    });

    const menuItems = menuResult.data ?? [];
    const plans = (plansResult.data ?? []).filter((p: any) => p.published !== false);

    let activeSub: Awaited<
      ReturnType<(typeof import('@/lib/checkout-pricing'))['resolveActiveSubscriptionForKitchen']>
    > = null;
    try {
      const { data: userRes } = await supabase.auth.getUser();
      if (userRes?.user?.id) {
        const [{ getAdminClient }, { resolveActiveSubscriptionForKitchen }] = await Promise.all([
          import('@/lib/supabase/admin'),
          import('@/lib/checkout-pricing'),
        ]);
        activeSub = await resolveActiveSubscriptionForKitchen({
          admin: getAdminClient(),
          customerId: userRes.user.id,
          providerId: provider.id,
        });
      }
    } catch {}

    const renewalWindow = activeSub ? activeSub.days_remaining <= 5 : false;
    const visiblePlans = activeSub && !renewalWindow
      ? plans.filter((p: any) => Number(p.price_paise || 0) > activeSub!.price_paid_paise)
      : plans;

    let planPerDayPaise = 0;
    for (const pl of plans) {
      const pPaise = Number(pl.price_paise || 0);
      const dur = Math.max(1, Number(pl.duration_months || 1) * 30);
      if (pPaise >= 3000) {
        const cand = Math.round(pPaise / dur);
        if (cand >= 1000 && (planPerDayPaise === 0 || cand < planPerDayPaise)) {
          planPerDayPaise = cand;
        }
      }
    }

    const resolveSinglePriceInr = (slotRow: any) => {
      const explicit = Number(slotRow.single_meal_price_paise || 0);
      if (explicit >= 100) return Math.round(explicit / 100);
      const sItems = menuItems.filter(
        (m: any) => !m.is_add_on && Number(m.price_paise || 0) >= 100 && (!m.meal_slot_id || m.meal_slot_id === slotRow.id)
      );
      if (sItems.length > 0) {
        return Math.round(Math.min(...sItems.map((m: any) => Number(m.price_paise))) / 100);
      }
      return planPerDayPaise >= 1000 ? Math.round(planPerDayPaise / 100) : null;
    };

    return (
      <main className="min-h-screen bg-[#fcf8ef] px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        <div className="mx-auto max-w-4xl space-y-6">
          {/* TOP BREADCRUMB */}
          <Link
            href="/explore"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#E23744] hover:text-[#C2212D]"
          >
            <ArrowLeft size={14} /> Back to verified kitchens
          </Link>

          {/* KITCHEN PROFILE CARD */}
          <article className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-white/10 dark:bg-[#171A21]">
            {provider.cover_path && (
              <div className="relative aspect-[16/9] w-full overflow-hidden bg-slate-100 dark:bg-[#101318]">
                <img
                  src={provider.cover_path}
                  alt={provider.display_name}
                  className={`h-full w-full object-cover ${isOpenToday ? '' : 'opacity-60 grayscale'}`}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
              </div>
            )}
            <div className="p-6 sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-start gap-4">
                <div className="grid h-16 w-16 place-items-center rounded-2xl bg-amber-50 text-amber-800">
                  <Store size={32} aria-hidden="true" />
                </div>
                <div>
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-0.5 text-[11px] font-bold text-emerald-800">
                    <CheckCircle2 size={13} /> Verified Kitchen Partner
                  </div>
                  <h1 className="mt-2 text-2xl font-black text-slate-950 sm:text-3xl">
                    {provider.display_name}
                  </h1>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-600">
                    <MapPin size={14} className="text-slate-400 shrink-0" />
                    {[provider.locality, provider.city, provider.state, provider.pincode].filter(Boolean).join(', ')}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {provider.whatsapp_chat_enabled !== false &&
                  (() => {
                    const waUrl = buildWhatsAppUrl(
                      provider.whatsapp_number || provider.public_phone,
                      `Hi ${provider.display_name}! I found your kitchen on Thali and wanted to ask about today's thali or monthly plans.`
                    );
                    if (!waUrl) return null;
                    return (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3.5 py-1.5 text-xs font-extrabold text-white shadow-sm hover:bg-emerald-700 transition"
                      >
                        <MessageCircle size={13} /> WhatsApp Kitchen
                      </a>
                    );
                  })()}
                <span
                  className={`rounded-full px-3 py-1 text-xs font-extrabold ${
                    isOpenToday
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-slate-950 text-white'
                  }`}
                >
                  {isOpenToday ? 'Open Today' : 'Closed Today'}
                </span>
              </div>
            </div>

            {provider.description && (
              <p className="mt-5 whitespace-pre-wrap text-sm leading-6 text-slate-700 border-t border-slate-100 pt-4">
                {provider.description}
              </p>
            )}

            {/* OPERATING MEAL SLOTS */}
            {slots.length > 0 && (
              <div className="mt-6 border-t border-slate-100 pt-5">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                  <Clock size={14} /> Service Timings &amp; Slots
                </h2>
                <div className="mt-3 flex flex-wrap gap-2.5">
                  {slots.map((s) => (
                    <div
                      key={s.id}
                      className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800"
                    >
                      <span className="capitalize font-bold text-slate-950">{s.name}</span>
                      {s.starts_at_local && s.ends_at_local && (
                        <span className="ml-2 text-slate-500 font-normal">
                          {String(s.starts_at_local).slice(0, 5)} – {String(s.ends_at_local).slice(0, 5)}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
            </div>
          </article>

          {/* MENU SECTION */}
          <section className="rounded-3xl border border-amber-950/10 bg-white p-6 shadow-sm sm:p-8">
            <h2 className="text-lg font-black text-slate-950 flex items-center gap-2">
              <UtensilsCrossed size={18} className="text-orange-600" />
              Kitchen Menu
            </h2>

            {menuItems.length === 0 ? (
              <div className="mt-4 rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-600">
                This partner has not published a digital menu yet. Homestyle dishes are served fresh daily on-site.
              </div>
            ) : (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {menuItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200 p-4"
                  >
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`h-2 w-2 rounded-full ${
                            item.dietary_type === 'non_vegetarian' ? 'bg-red-600' : 'bg-emerald-600'
                          }`}
                        />
                        <h3 className="text-sm font-bold text-slate-900">{item.name}</h3>
                      </div>
                      {item.description && (
                        <p className="mt-1 text-xs text-slate-500 line-clamp-2">{item.description}</p>
                      )}
                    </div>
                    {item.price_paise > 0 && (
                      <span className="text-xs font-bold text-slate-900 shrink-0">
                        ₹{(item.price_paise / 100).toLocaleString('en-IN')}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* TODAY'S SINGLE MEAL ORDER SECTION (NO MONTHLY PLAN REQUIRED) */}
          {slots.length > 0 && (
            <section className="rounded-3xl border border-[#E23744]/20 bg-white dark:bg-[#171A21] dark:border-zinc-800 p-6 shadow-sm sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="inline-flex items-center rounded-full bg-[#FFF0F0] dark:bg-[#E23744]/15 px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-[#E23744]">
                    Pay-Per-Meal · Zero Lock-In
                  </span>
                  <h2 className="mt-1.5 text-lg font-black text-slate-950 dark:text-white flex items-center gap-2">
                    <Utensils size={18} className="text-[#E23744]" />
                    Order Single Meal Today
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                    Want only Lunch or Dinner today? Add any single meal directly without a monthly subscription.
                  </p>
                </div>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {slots.map((s) => {
                  const slotKey = String(s.name || 'lunch').toLowerCase();
                  const singleInr = resolveSinglePriceInr(s);
                  return (
                    <div
                      key={s.id}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-[#111318] p-4"
                    >
                      <div>
                        <p className="text-sm font-extrabold capitalize text-slate-950 dark:text-white">{s.name}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {s.starts_at_local && s.ends_at_local
                            ? `${String(s.starts_at_local).slice(0, 5)} – ${String(s.ends_at_local).slice(0, 5)}`
                            : 'Available today'}
                        </p>
                        {singleInr != null && (
                          <p className="mt-1 text-xs font-black text-[#E23744]">₹{singleInr} / plate today</p>
                        )}
                      </div>
                      <Link
                        href={`/join/${provider.id}?mode=daily&slot=${encodeURIComponent(slotKey)}`}
                        className="shrink-0 rounded-xl bg-[#E23744] hover:bg-[#C2212D] px-3.5 py-2 text-xs font-bold text-white shadow-sm transition"
                      >
                        {singleInr != null ? `+ Add · ₹${singleInr}` : '+ Add Single Meal'}
                      </Link>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* SUBSCRIPTION PLANS SECTION */}
          <section className="rounded-3xl border border-amber-950/10 dark:border-zinc-800 bg-white dark:bg-[#171A21] p-6 shadow-sm sm:p-8">
            <h2 className="text-lg font-black text-slate-950 flex items-center gap-2">
              <Calendar size={18} className="text-amber-700" />
              {activeSub && !renewalWindow ? 'Active Pass & Upgrades' : 'Meal Subscription Plans'}
            </h2>

            {activeSub && (
              <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50/75 p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white">
                    {renewalWindow ? `Expiring in ${activeSub.days_remaining}d` : 'Active Pass Here'}
                  </span>
                  <p className="mt-1.5 text-sm font-black text-slate-950">
                    {activeSub.plan_name} · ₹{Math.round(activeSub.price_paid_paise / 100).toLocaleString('en-IN')}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-700">
                    {renewalWindow
                      ? `Ends on ${new Date(activeSub.expires_at).toLocaleDateString('en-IN')}. Renew next cycle cleanly without losing days.`
                      : `${activeSub.days_remaining} days left. Duplicate monthly passes are hidden — upgrade for pro-rata credit or add a single meal today.`}
                  </p>
                </div>
                <Link
                  href={`/join/${provider.id}?mode=daily`}
                  className="inline-flex shrink-0 items-center justify-center rounded-xl border border-emerald-700 bg-white px-3.5 py-2 text-xs font-bold text-emerald-900 hover:bg-emerald-50 transition"
                >
                  Order Single Meal Today
                </Link>
              </div>
            )}

            {visiblePlans.length === 0 ? (
              <div className="mt-4 rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-600">
                {activeSub
                  ? 'You already hold the highest monthly tier here. Order an extra plate anytime via Single Meal Today.'
                  : 'No subscription plans are currently active for this kitchen. Please check back later or visit the kitchen directly.'}
              </div>
            ) : (
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {visiblePlans.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-2xl border border-amber-200/80 bg-gradient-to-b from-amber-50/30 to-white p-5 flex flex-col justify-between"
                  >
                    <div>
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-900">
                        {activeSub && !renewalWindow
                          ? 'Pro-Rata Upgrade Tier'
                          : activeSub && renewalWindow
                          ? 'Next-Cycle Renewal'
                          : p.plan_type === 'meal_credits'
                          ? 'Meal Credit Pack'
                          : 'Fixed Period Plan'}
                      </span>
                      <h3 className="mt-1 text-base font-black text-slate-950">{p.name}</h3>
                      {p.description && (
                        <p className="mt-1 text-xs text-slate-600 line-clamp-2">{p.description}</p>
                      )}
                    </div>

                    <div className="mt-4 border-t border-amber-100 pt-3 flex items-baseline justify-between">
                      <div>
                        <span className="text-xl font-black text-slate-950">
                          ₹{(p.price_paise / 100).toLocaleString('en-IN')}
                        </span>
                        <span className="ml-1 text-[11px] text-slate-500 font-medium">
                          {p.plan_type === 'meal_credits'
                            ? ` · ${p.meal_credits} meals`
                            : p.duration_months
                            ? ` · ${p.duration_months} mo`
                            : ''}
                        </span>
                      </div>

                      <Link
                        href={`/join/${provider.id}${activeSub && !renewalWindow ? '?mode=plan&action=upgrade' : ''}`}
                        className="rounded-xl bg-orange-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-orange-700 transition"
                      >
                        {activeSub && !renewalWindow
                          ? 'Upgrade Pass'
                          : activeSub && renewalWindow
                          ? 'Renew Next Cycle'
                          : 'Select Plan'}
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-6 rounded-2xl bg-amber-50/80 border border-amber-200 p-4 text-xs text-amber-950 leading-5">
              <strong>Verified Pass Checkout:</strong> Subscribe securely online via Cashfree or request Pay-at-Counter verification directly with the kitchen.
            </div>
          </section>
        </div>
      </main>
    );
  } catch (error) {
    if (error && typeof error === 'object' && 'digest' in error) throw error;
    return (
      <main className="mx-auto max-w-3xl px-4 py-16">
        <h1 className="text-2xl font-bold">Provider details unavailable</h1>
        <p className="mt-3 text-slate-600">
          Connect and verify the Thali backend to load approved provider details. No sample business data is shown.
        </p>
      </main>
    );
  }
}
