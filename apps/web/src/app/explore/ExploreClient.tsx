'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Lock,
  MapPin,
  Search,
  Sparkles,
  Star,
  Store,
  Truck,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useWebPreferences } from '@/components/WebThemeProvider';

type MatchedDish = {
  name: string;
  slot: string;
  day_of_week: string;
  price_inr: number | null;
  is_add_on: boolean;
};

type Provider = {
  id: string;
  display_name: string;
  slug: string;
  description: string | null;
  cover_path?: string | null;
  locality: string | null;
  city: string;
  state: string;
  supports_pickup: boolean;
  supports_delivery?: boolean;
  is_open_today?: boolean;
  rating?: number | null;
  total_reviews?: number;
  starting_meal_price?: number | null;
  dietary_types?: string[];
  distance_km?: number | null;
  matched_dishes?: MatchedDish[];
  match_reason?: string;
};

const QUICK_SEARCH_CHIPS = [
  'Aloo Paratha',
  'Paneer Thali',
  'Dal Chawal',
  'Poha Breakfast',
  'Under 100 Veg',
];

export default function ExploreClient() {
  const { t } = useWebPreferences();
  const [providers, setProviders] = useState<Provider[]>([]);
  const [query, setQuery] = useState('');
  const [dietary, setDietary] = useState<'all' | 'veg' | 'jain' | 'non_veg'>('all');
  const [slot, setSlot] = useState<'' | 'breakfast' | 'lunch' | 'snacks' | 'dinner'>('');
  const [deliveryOnly, setDeliveryOnly] = useState(false);
  const [under100, setUnder100] = useState(false);
  const [sortBy, setSortBy] = useState<'' | 'price' | 'rating' | 'distance'>('');
  const [normalizedQuery, setNormalizedQuery] = useState('');
  const [appliedFilters, setAppliedFilters] = useState<Record<string, unknown>>({});
  const [suggestedQueries, setSuggestedQueries] = useState<string[]>(QUICK_SEARCH_CHIPS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setError('');
      try {
        const sp = new URLSearchParams();
        if (query.trim()) sp.set('q', query.trim());
        if (dietary !== 'all') sp.set('dietary', dietary);
        if (slot) sp.set('slot', slot);
        if (deliveryOnly) sp.set('delivery_only', 'true');
        if (under100) sp.set('max_price_inr', '100');
        if (sortBy) sp.set('sort', sortBy);

        const qs = sp.toString();
        const response = await fetch(`/api/mess/search${qs ? `?${qs}` : ''}`, {
          cache: 'no-store',
          signal: controller.signal,
        });
        const result = await response.json();
        if (!response.ok || result.success === false) {
          throw new Error(result.error || 'Provider listings are unavailable.');
        }
        setProviders(Array.isArray(result.providers) ? result.providers : []);
        setNormalizedQuery(typeof result.normalized_query === 'string' ? result.normalized_query : '');
        setAppliedFilters(result.applied_filters && typeof result.applied_filters === 'object' ? result.applied_filters : {});
        if (Array.isArray(result.suggested_queries) && result.suggested_queries.length > 0) {
          setSuggestedQueries(result.suggested_queries);
        }
      } catch (reason: unknown) {
        if ((reason as { name?: string })?.name === 'AbortError') return;
        setError(reason instanceof Error ? reason.message : 'Failed to load providers.');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, query.trim() ? 240 : 0);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, dietary, slot, deliveryOnly, under100, sortBy]);

  const detectedBadges: string[] = [];
  if (appliedFilters.dietary && appliedFilters.dietary !== 'all') {
    detectedBadges.push(
      appliedFilters.dietary === 'veg'
        ? 'Pure Veg'
        : appliedFilters.dietary === 'jain'
          ? 'Jain'
          : 'Non-Veg'
    );
  }
  if (typeof appliedFilters.slot === 'string' && appliedFilters.slot) {
    detectedBadges.push(appliedFilters.slot.charAt(0).toUpperCase() + appliedFilters.slot.slice(1));
  }
  if (appliedFilters.delivery_only) detectedBadges.push('Delivery Only');
  if (appliedFilters.max_meal_price_inr) detectedBadges.push(`Under ₹${String(appliedFilters.max_meal_price_inr)}/meal`);
  if (appliedFilters.max_monthly_inr) detectedBadges.push(`Under ₹${String(appliedFilters.max_monthly_inr)}/mo`);

  const clearAllFilters = () => {
    setQuery('');
    setDietary('all');
    setSlot('');
    setDeliveryOnly(false);
    setUnder100(false);
    setSortBy('');
  };

  return (
    <main className="min-h-screen bg-[#FAFAFA] px-4 py-10 text-[#1C1C1C] transition-colors dark:bg-[#0F1115] dark:text-slate-100 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-[#1C1C1C] dark:text-white sm:text-4xl">
              {t.explore_title}
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-600 dark:text-slate-300">
              {t.explore_sub}
            </p>
          </div>
          <Link
            href="/provider/portal?register=1"
            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#E23744] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#C2212D]"
          >
            {t.hero_cta_partner}
            <ArrowRight size={16} className="ml-2" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-[#171A21]">
          <div className="relative">
            <label htmlFor="explore-smart-search" className="sr-only">
              Search approved kitchens or dishes
            </label>
            <Search className="pointer-events-none absolute left-4 top-3.5 text-slate-400" size={18} aria-hidden="true" />
            <input
              id="explore-smart-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.explore_placeholder}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-11 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#E23744] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#E23744]/20 dark:border-white/10 dark:bg-[#101318] dark:text-white dark:focus:bg-[#101318]"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search query"
                className="absolute right-3 top-3 rounded-lg p-1 text-slate-400 transition hover:text-slate-700 dark:hover:text-white"
              >
                <X size={16} />
              </button>
            )}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {(['all', 'veg', 'jain', 'non_veg'] as const).map((d) => {
              const label =
                d === 'all'
                  ? t.filter_all
                  : d === 'veg'
                    ? t.filter_veg
                    : d === 'jain'
                      ? t.filter_jain
                      : t.filter_non_veg;
              const active = dietary === d;
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDietary(d)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'border-[#E23744] bg-[#E23744] text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 dark:border-white/10 dark:bg-[#101318] dark:text-slate-300'
                  }`}
                >
                  {label}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setDeliveryOnly((v) => !v)}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                deliveryOnly
                  ? 'border-[#E23744] bg-[#E23744] text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 dark:border-white/10 dark:bg-[#101318] dark:text-slate-300'
              }`}
            >
              {t.filter_delivery}
            </button>

            <button
              type="button"
              onClick={() => setUnder100((v) => !v)}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                under100
                  ? 'border-[#E23744] bg-[#E23744] text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 dark:border-white/10 dark:bg-[#101318] dark:text-slate-300'
              }`}
            >
              Under ₹100/meal
            </button>

            <select
              aria-label="Filter by meal slot"
              value={slot}
              onChange={(e) => setSlot(e.target.value as typeof slot)}
              className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:border-white/10 dark:bg-[#101318] dark:text-slate-300"
            >
              <option value="">All Slots</option>
              <option value="breakfast">Breakfast</option>
              <option value="lunch">Lunch</option>
              <option value="snacks">Snacks</option>
              <option value="dinner">Dinner</option>
            </select>

            <select
              aria-label="Sort kitchens"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="ml-auto rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:border-white/10 dark:bg-[#101318] dark:text-slate-300"
            >
              <option value="">Sort: Best Match</option>
              <option value="price">Sort: Lowest Meal Price</option>
              <option value="rating">Sort: Top Rated</option>
              <option value="distance">Sort: Nearest</option>
            </select>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 text-xs dark:border-white/10">
            <span className="font-semibold text-slate-500 dark:text-slate-400">Popular searches:</span>
            {QUICK_SEARCH_CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => setQuery(chip)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-700 transition hover:border-[#E23744]/50 hover:text-[#E23744] dark:border-white/10 dark:bg-[#101318] dark:text-slate-300"
              >
                {chip}
              </button>
            ))}
          </div>

          {detectedBadges.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1 font-semibold text-[#E23744]">
                <Sparkles size={13} aria-hidden="true" />
                Smart filters:
              </span>
              {detectedBadges.map((b) => (
                <span
                  key={b}
                  className="rounded-full border border-[#E23744]/25 bg-[#E23744]/10 px-2.5 py-0.5 font-semibold text-[#E23744]"
                >
                  {b}
                </span>
              ))}
              {normalizedQuery && query.trim() && normalizedQuery !== query.trim().toLowerCase() && (
                <span className="text-slate-500 dark:text-slate-400">
                  Normalized: &ldquo;{normalizedQuery}&rdquo;
                </span>
              )}
            </div>
          )}
        </div>

        {loading && (
          <p role="status" className="mt-8 text-sm font-medium text-slate-600 dark:text-slate-400">
            Searching approved kitchens and daily menus…
          </p>
        )}

        {error && (
          <div role="alert" className="mt-8 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm leading-6 text-rose-950 dark:border-rose-500/30 dark:bg-rose-950/30 dark:text-rose-200">
            {error}
          </div>
        )}

        {!loading && !error && providers.length === 0 && (
          <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center dark:border-white/15 dark:bg-[#171A21]">
            <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-[#E23744]/10 text-[#E23744]">
              <Store size={22} aria-hidden="true" />
            </div>
            <h2 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">
              {query || dietary !== 'all' || slot || deliveryOnly || under100 ? 'No matching kitchens found' : 'No approved kitchens yet'}
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-600 dark:text-slate-300">
              Try a Hinglish dish spelling, broaden a filter, or tap one of these suggestions:
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {suggestedQueries.map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => {
                    clearAllFilters();
                    setQuery(term);
                  }}
                  className="rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-semibold text-slate-800 transition hover:border-[#E23744] hover:text-[#E23744] dark:border-white/15 dark:bg-[#101318] dark:text-slate-200"
                >
                  {term}
                </button>
              ))}
              {(query || dietary !== 'all' || slot || deliveryOnly || under100) && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="rounded-full bg-[#E23744] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#C2212D]"
                >
                  Reset Filters
                </button>
              )}
            </div>
          </div>
        )}

        {!loading && !error && providers.length > 0 && (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {providers.map((provider) => {
              const isClosed = provider.is_open_today === false;
              const matched = provider.matched_dishes || [];
              return (
                <Link
                  key={provider.id}
                  href={`/provider/${provider.slug}`}
                  className={`group flex flex-col overflow-hidden rounded-2xl border shadow-sm transition hover:-translate-y-0.5 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#E23744] ${
                    isClosed
                      ? 'border-slate-800 bg-slate-950 text-white'
                      : 'border-slate-200 bg-white dark:border-white/10 dark:bg-[#171A21]'
                  }`}
                >
                  <div className="relative aspect-[16/9] w-full overflow-hidden bg-slate-100 dark:bg-[#101318]">
                    {provider.cover_path ? (
                      <img
                        src={provider.cover_path}
                        alt={provider.display_name}
                        className={`h-full w-full object-cover transition duration-300 group-hover:scale-[1.03] ${isClosed ? 'opacity-50 grayscale' : ''}`}
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#1C1C1C] to-[#2B1F24] text-white/80">
                        <Store size={32} aria-hidden="true" />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />

                    <div className="absolute right-3 top-3 flex items-center gap-1.5">
                      {isClosed ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-red-600/95 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                          <Lock size={10} aria-hidden="true" />
                          Closed Today
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600/95 px-2.5 py-0.5 text-[11px] font-bold text-white">
                          <Star size={11} className="fill-current" aria-hidden="true" />
                          {provider.rating != null ? provider.rating.toFixed(1) : 'New'}
                        </span>
                      )}
                    </div>

                    {provider.starting_meal_price != null && (
                      <div className="absolute bottom-2.5 left-3 rounded-lg bg-black/75 px-2.5 py-1 text-xs font-bold text-white backdrop-blur-sm">
                        From ₹{provider.starting_meal_price}/meal
                      </div>
                    )}
                  </div>

                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex items-start justify-between gap-2">
                      <h2
                        className={`line-clamp-1 text-lg font-bold ${
                          isClosed ? 'text-white' : 'text-[#1C1C1C] group-hover:text-[#E23744] dark:text-white'
                        }`}
                      >
                        {provider.display_name}
                      </h2>
                    </div>

                    <p
                      className={`mt-1.5 line-clamp-2 text-sm leading-5 ${
                        isClosed ? 'text-slate-300' : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {provider.description || 'Verified home-style mess & tiffin kitchen.'}
                    </p>

                    {matched.length > 0 && (
                      <div className="mt-3 rounded-xl border border-[#E23744]/20 bg-[#E23744]/5 p-2.5 dark:bg-[#E23744]/10">
                        <p className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide text-[#E23744]">
                          <UtensilsCrossed size={11} aria-hidden="true" />
                          Matched in Menu
                        </p>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {matched.slice(0, 3).map((dish, idx) => (
                            <span
                              key={`${dish.name}-${idx}`}
                              className="rounded-md border border-[#E23744]/25 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-800 dark:bg-[#101318] dark:text-slate-100"
                            >
                              {dish.name}
                              {dish.price_inr != null ? ` · ₹${dish.price_inr}` : ''}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="mt-auto pt-4">
                      <p
                        className={`flex items-center gap-1.5 text-xs font-medium ${
                          isClosed ? 'text-slate-300' : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        <MapPin size={13} aria-hidden="true" />
                        {[provider.locality, provider.city, provider.state].filter(Boolean).join(', ')}
                      </p>

                      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-xs font-semibold dark:border-white/10">
                        <span
                          className={`inline-flex items-center gap-1 ${
                            isClosed
                              ? 'text-red-400'
                              : provider.supports_delivery
                                ? 'text-[#E23744]'
                                : 'text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          {provider.supports_delivery && <Truck size={13} aria-hidden="true" />}
                          {isClosed
                            ? 'Kitchen closed today'
                            : provider.supports_delivery
                              ? 'Home Delivery + Pickup'
                              : 'Counter Pickup'}
                        </span>
                        <span className="text-slate-500 group-hover:text-[#E23744] dark:text-slate-400">
                          View Menu →
                        </span>
                      </div>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
