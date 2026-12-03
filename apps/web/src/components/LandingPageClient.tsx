'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BarChart3,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  FileText,
  Landmark,
  MapPin,
  MessageSquareMore,
  Play,
  QrCode,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Store,
  Truck,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useWebPreferences } from '@/components/WebThemeProvider';

interface LandingPageProps {
  liveKitchenCount: number | null;
  liveCityCount: number | null;
}

const FAQ_ITEMS = [
  {
    q: 'How fast can a mess or tiffin kitchen go live on Thali?',
    a: 'Under 10 minutes. Register your kitchen account, pin your serving location, upload a 16:9 kitchen cover photo, configure your daily Breakfast/Lunch/Snacks/Dinner slots, and publish Early Monthly or Meal-Count plans.',
  },
  {
    q: 'What is the difference between Early Monthly Plans and Flexible Credit Plans?',
    a: 'Early Monthly Plans lock a student-friendly recurring price across a 30-day dining calendar, while Premium Meal-Count (Credit) Plans deduct one credit per actual check-in so occasional diners never lose unused meals.',
  },
  {
    q: 'How does Counter QR Check-In work without lag?',
    a: 'Every mess receives a signed rotating daily standee QR inside Partner Hub. Diners scan the standee QR from the Thali Customer app—counter redemptions validate active slots, weekday rules, and meal credits instantly.',
  },
  {
    q: 'Can customers upgrade their plan mid-month?',
    a: 'Yes. Thali calculates exact prorated unused credit value from their existing plan based on remaining active days/credits and quotes the fair difference to step up to a higher plan cleanly.',
  },
  {
    q: 'How far do delivery-enabled tiffins appear vs dine-in messes?',
    a: 'Self-pickup and counter-only messes stay focused within a tight local student neighborhood radius, whereas delivery-enabled tiffin kitchens automatically expand across their configured delivery range.',
  },
];

export default function LandingPageClient({ liveKitchenCount, liveCityCount }: LandingPageProps) {
  const { t } = useWebPreferences();
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [walkthroughOpen, setWalkthroughOpen] = useState(false);
  const rootRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const container = rootRef.current;
    if (!container) return;
    const targets = container.querySelectorAll<HTMLElement>('.thali-reveal');
    if (typeof IntersectionObserver === 'undefined') {
      targets.forEach((el) => el.classList.add('is-visible'));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            io.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.12 }
    );
    targets.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  const metricsStrip = [
    {
      value: liveKitchenCount && liveKitchenCount > 0 ? `${liveKitchenCount}+` : 'Active',
      label: liveKitchenCount && liveKitchenCount > 0 ? 'Verified Mess Kitchens' : 'Kitchen Network',
    },
    {
      value: liveCityCount && liveCityCount > 0 ? `${liveCityCount}+ Cities` : 'Multi-City',
      label: 'Hostel, PG & Office Zones',
    },
    {
      value: '0% Fee',
      label: 'First Month Partner Launch',
    },
    {
      value: '4 Slots',
      label: 'Breakfast · Lunch · Snacks · Dinner',
    },
  ];

  const onboardingSteps = [
    {
      step: 'Step 1',
      title: 'Register & Pin Kitchen',
      desc: 'Create your partner login, pin exact mess coordinates on Google Maps, and set pickup vs delivery radius.',
    },
    {
      step: 'Step 2',
      title: 'Upload Cover & Timing',
      desc: 'Upload a 16:9 kitchen cover photo, logo, and clear service hours for each meal slot.',
    },
    {
      step: 'Step 3',
      title: 'Publish Weekly Menu',
      desc: 'Set veg/non-veg dishes per day of week plus add-ons and one-day today-special single meals.',
    },
    {
      step: 'Step 4',
      title: 'Configure Plans & UPI',
      desc: 'Add Early Monthly and Meal-Count plans alongside your UPI ID or online Cashfree checkout.',
    },
    {
      step: 'Step 5',
      title: 'Print Counter QR Standee',
      desc: 'Download your printable /join QR and start serving counter check-ins and tracked rider dispatches.',
    },
  ];

  const partnerTools = [
    {
      icon: QrCode,
      title: 'Counter QR & One-Tap Approval',
      desc: 'Validate subscriber passes instantaneously at the counter and approve or reject cash payments in one tap.',
    },
    {
      icon: CalendarClock,
      title: 'Smart Weekly Menu & Today Meals',
      desc: 'Highlight today’s live Breakfast, Lunch, Snacks, and Dinner with support for both single meals and plans.',
    },
    {
      icon: Sparkles,
      title: 'Hinglish & Typo-Tolerant Search',
      desc: 'Diners typing "aalo", "roti", or budget queries like "lunch under 2000" find matching dishes immediately.',
    },
    {
      icon: BarChart3,
      title: 'Revenue Charts & Pie Analytics',
      desc: 'Visual breakdown of daily check-ins, plan mix, collections, and upcoming subscription renewals.',
    },
    {
      icon: Truck,
      title: 'Rider Dispatch & Live Map',
      desc: 'Assign kitchen delivery staff with PIN sign-in, live location pings, and turn-by-turn customer routing.',
    },
    {
      icon: MessageSquareMore,
      title: 'Subscriber Detail & Photo Chat',
      desc: 'Tap any subscriber to inspect last check-in time, remaining days, pause windows, and direct photo chat.',
    },
  ];

  return (
    <main ref={rootRef} className="flex-1 bg-[#FAFAFA] dark:bg-[#0F1115] text-[#1C1C1C] dark:text-slate-100">
      {/* 1. HERO SECTION */}
      <section className="relative min-h-[95vh] flex items-center pt-28 pb-20 overflow-hidden bg-[#121318]">
        <img
          src="/brand/hero-cover.jpg"
          alt="Fresh Indian spices and kitchen prep backdrop"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-75 scale-[1.02] transition-transform duration-1000"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(90deg, rgba(16,18,24,0.92) 0%, rgba(16,18,24,0.78) 52%, rgba(16,18,24,0.58) 100%)',
          }}
        />

        <div className="relative z-10 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Hero Copy */}
          <div className="lg:col-span-7 text-white space-y-6 thali-hero-rise">
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/20 text-xs font-bold tracking-wide text-amber-200 backdrop-blur-sm">
              <UtensilsCrossed className="w-3.5 h-3.5 text-[#E23744]" />
              {t.hero_badge}
            </span>

            <h1 className="text-4xl sm:text-5xl lg:text-[54px] font-extrabold leading-[1.08] tracking-tight text-white">
              {t.hero_title}
            </h1>

            <p className="text-base sm:text-lg text-gray-200/95 leading-relaxed max-w-2xl">
              {t.hero_subtitle}
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              <Link
                href="/explore"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#E23744] hover:bg-[#C2212D] text-white font-bold text-sm sm:text-base shadow-xl shadow-[#E23744]/25 transition transform hover:-translate-y-0.5"
              >
                <MapPin className="w-4 h-4" />
                <span>{t.hero_cta_explore}</span>
              </Link>
              <Link
                href="/partner/login?mode=register"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/25 text-white font-bold text-sm sm:text-base backdrop-blur-sm transition"
              >
                <Store className="w-4 h-4" />
                <span>{t.hero_cta_partner}</span>
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-3 text-xs font-semibold text-gray-300">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-400" /> Verified Kitchen Profiles
              </span>
              <span className="inline-flex items-center gap-1.5">
                <QrCode className="w-4 h-4 text-amber-300" /> Instant Counter QR Check-In
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Smartphone className="w-4 h-4 text-sky-300" /> Single-Meal & Monthly Passes
              </span>
            </div>
          </div>

          {/* Right Onboarding Checklist Card */}
          <div className="lg:col-span-5 thali-hero-rise" style={{ animationDelay: '0.12s' }}>
            <div className="bg-white dark:bg-[#171A21] text-[#1C1C1C] dark:text-slate-100 rounded-2xl p-6 sm:p-7 shadow-[0_24px_60px_-15px_rgba(0,0,0,0.45)] border border-gray-200 dark:border-gray-800 thali-hover-lift">
              <div className="flex items-start justify-between gap-3 mb-2">
                <div>
                  <h2 className="text-xl font-extrabold tracking-tight">{t.card_title}</h2>
                  <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mt-1">{t.card_subtitle}</p>
                </div>
                <span className="shrink-0 px-2.5 py-1 rounded-full bg-[#FFF0F0] dark:bg-[#E23744]/15 text-[#E23744] text-[11px] font-extrabold">
                  0% Launch Fee
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 my-5 text-xs font-semibold">
                <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-gray-50 dark:bg-[#111318] border border-gray-100 dark:border-gray-800">
                  <FileText className="w-4 h-4 text-[#E23744] shrink-0 mt-0.5" />
                  <span>Kitchen Name & Street Pin</span>
                </div>
                <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-gray-50 dark:bg-[#111318] border border-gray-100 dark:border-gray-800">
                  <ShieldCheck className="w-4 h-4 text-[#E23744] shrink-0 mt-0.5" />
                  <span>FSSAI / Identity Verification</span>
                </div>
                <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-gray-50 dark:bg-[#111318] border border-gray-100 dark:border-gray-800">
                  <UtensilsCrossed className="w-4 h-4 text-[#E23744] shrink-0 mt-0.5" />
                  <span>16:9 Cover & Weekly Menu</span>
                </div>
                <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-gray-50 dark:bg-[#111318] border border-gray-100 dark:border-gray-800">
                  <Landmark className="w-4 h-4 text-[#E23744] shrink-0 mt-0.5" />
                  <span>UPI ID or Bank Settlement</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setWalkthroughOpen(true)}
                className="w-full rounded-xl bg-gray-100 dark:bg-[#101318] hover:bg-gray-200/70 dark:hover:bg-[#1D212B] border border-gray-200 dark:border-gray-800 px-4 py-3.5 flex items-center justify-between transition group mb-4"
              >
                <div className="flex items-center gap-3 text-left">
                  <span className="w-10 h-10 rounded-full bg-[#E23744] text-white flex items-center justify-center shadow-md group-hover:scale-105 transition">
                    <Play className="w-4 h-4 fill-current ml-0.5" />
                  </span>
                  <div>
                    <p className="text-xs font-extrabold text-[#1C1C1C] dark:text-white">{t.card_video}</p>
                    <p className="text-[11px] text-gray-500 dark:text-gray-400">Preview counter QR & plan flow</p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-gray-400 group-hover:text-[#E23744] transition" />
              </button>

              <Link
                href="/partner/login?mode=register"
                className="w-full py-3.5 rounded-xl bg-[#E23744] hover:bg-[#C2212D] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-[#E23744]/20 transition"
              >
                <span>Register Your Kitchen Free</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <p className="mt-2.5 text-center text-[11.5px] text-gray-500 dark:text-gray-400">
                Already partnered?{' '}
                <Link href="/partner/login" className="font-bold text-[#E23744] hover:underline">
                  Sign in here
                </Link>
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 2. CAPABILITIES & PLATFORM STATS STRIP */}
      <section className="bg-white dark:bg-[#14171D] border-b border-gray-200 dark:border-gray-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 grid grid-cols-2 lg:grid-cols-4 gap-6 text-center">
          {metricsStrip.map((item) => (
            <div key={item.label} className="space-y-1">
              <p className="text-2xl sm:text-3xl font-black text-[#E23744] tracking-tight">{item.value}</p>
              <p className="text-xs sm:text-sm font-semibold text-gray-600 dark:text-gray-400">{item.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 3. 5-STEP ONBOARDING PROCESS */}
      <section id="onboarding" className="py-16 sm:py-20 bg-[#FAFAFA] dark:bg-[#0F1115]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight">{t.steps_heading}</h2>
            <p className="mt-3 text-sm sm:text-base text-gray-600 dark:text-gray-400">{t.steps_sub}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-5 gap-4 thali-reveal">
            {onboardingSteps.map((s, idx) => (
              <div
                key={s.step}
                className="thali-hover-lift rounded-2xl bg-white dark:bg-[#171A21] border border-gray-200 dark:border-gray-800 p-5 flex flex-col justify-between shadow-sm hover:border-[#E23744]/40 transition"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="w-9 h-9 rounded-full bg-[#FFF0F0] dark:bg-[#E23744]/15 text-[#E23744] font-black text-sm flex items-center justify-center">
                      {idx + 1}
                    </span>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400">{s.step}</span>
                  </div>
                  <h3 className="font-bold text-base mb-1.5">{s.title}</h3>
                  <p className="text-xs text-gray-600 dark:text-gray-400 leading-relaxed">{s.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. CUSTOMER & PARTNER APPS / PORTALS */}
      <section className="py-16 sm:py-20 bg-white dark:bg-[#14171D] border-y border-gray-200 dark:border-gray-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight">{t.apps_heading}</h2>
            <p className="mt-3 text-sm sm:text-base text-gray-600 dark:text-gray-400">{t.apps_sub}</p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 thali-reveal">
            {/* Customer Card */}
            <div className="thali-hover-lift rounded-3xl border border-gray-200 dark:border-gray-800 bg-[#FAFAFA] dark:bg-[#171A21] p-7 sm:p-9 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-12 h-12 rounded-2xl bg-[#FFF0F0] dark:bg-[#E23744]/15 flex items-center justify-center p-2 border border-[#E23744]/20">
                    <img src="/brand/logo.png" alt="Thali Customer" className="w-full h-full object-contain" />
                  </div>
                  <div>
                    <h3 className="text-xl font-extrabold">Thali Customer Experience</h3>
                    <p className="text-xs font-semibold text-[#E23744]">Web & Android App for Diners</p>
                  </div>
                </div>
                <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed mb-5">
                  Search dishes in English or Hinglish, buy today’s single meal without forcing a subscription, or unlock Early Monthly & Credit passes with 1-tap Counter QR check-in.
                </p>
                <ul className="space-y-2.5 text-sm font-medium mb-7">
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span>Live Google Maps nearby discovery & delivery filtering</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span>Transparent prorated plan upgrades mid-cycle</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span>Direct chat & photo sharing with mess kitchen</span>
                  </li>
                </ul>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link
                  href="/explore"
                  className="px-5 py-3 rounded-xl bg-[#E23744] hover:bg-[#C2212D] text-white text-sm font-bold inline-flex items-center gap-2 transition"
                >
                  <span>Explore Messes</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  href="/customer/dashboard"
                  className="px-5 py-3 rounded-xl border border-gray-300 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800 text-sm font-bold transition"
                >
                  Customer Dashboard
                </Link>
              </div>
            </div>

            {/* Partner Card */}
            <div className="thali-hover-lift rounded-3xl border border-gray-800 bg-[#1C1C1C] dark:bg-[#101318] text-white p-7 sm:p-9 flex flex-col justify-between shadow-xl">
              <div>
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-12 h-12 rounded-2xl bg-[#E23744] flex items-center justify-center text-white">
                    <Store className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-xl font-extrabold text-white">Thali Partner Platform</h3>
                    <p className="text-xs font-semibold text-amber-300">Kitchen Operations &amp; Partner Mobile App</p>
                  </div>
                </div>
                <p className="text-sm text-gray-300 leading-relaxed mb-5">
                  Run your entire mess from one responsive cockpit: approve cash subscriptions in one tap, inspect revenue pie charts, message active diners, and track rider deliveries.
                </p>
                <ul className="space-y-2.5 text-sm font-medium text-gray-200 mb-7">
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>One-tap cash verification & automatic credit allocation</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>16:9 kitchen branding & rotating customer app promotions</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>Standee QR printer & delivery staff dispatch portal</span>
                  </li>
                </ul>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link
                  href="/partner/login?mode=register"
                  className="px-5 py-3 rounded-xl bg-[#E23744] hover:bg-[#C2212D] text-white text-sm font-bold inline-flex items-center gap-2 transition"
                >
                  <span>Register Mess Kitchen</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  href="/partner/login"
                  className="px-5 py-3 rounded-xl border border-white/25 hover:bg-white/10 text-white text-sm font-bold transition"
                >
                  Partner Sign In
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. 6 PARTNER & PLATFORM TOOLS GRID */}
      <section className="py-16 sm:py-20 bg-[#FAFAFA] dark:bg-[#0F1115]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight">{t.tools_heading}</h2>
            <p className="mt-3 text-sm sm:text-base text-gray-600 dark:text-gray-400">{t.tools_sub}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 thali-reveal">
            {partnerTools.map((tool) => {
              const Icon = tool.icon;
              return (
                <div
                  key={tool.title}
                  className="thali-hover-lift rounded-2xl bg-white dark:bg-[#171A21] border border-gray-200 dark:border-gray-800 p-6 shadow-sm hover:shadow-md hover:border-[#E23744]/40 transition"
                >
                  <div className="w-11 h-11 rounded-xl bg-[#FFF0F0] dark:bg-[#E23744]/15 text-[#E23744] flex items-center justify-center mb-4">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-lg font-extrabold mb-2">{tool.title}</h3>
                  <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">{tool.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. BUILT FOR EVERY TABLE (ROLE CARDS) */}
      <section className="py-16 sm:py-20 bg-white dark:bg-[#14171D] border-y border-gray-200 dark:border-gray-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight">{t.roles_heading}</h2>
            <p className="mt-3 text-sm sm:text-base text-gray-600 dark:text-gray-400">{t.roles_sub}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-[#FAFAFA] dark:bg-[#171A21] p-6">
              <span className="inline-block px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-300 text-[11px] font-bold mb-3">
                Hostel & PG Students
              </span>
              <h3 className="text-lg font-extrabold mb-2">Predictable budgets, zero wasted credits</h3>
              <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
                Pause meals when travelling home, switch smoothly from daily trial plates to Early Monthly plans, and check today’s live sabji before walking to the mess.
              </p>
            </div>
            <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-[#FAFAFA] dark:bg-[#171A21] p-6">
              <span className="inline-block px-2.5 py-1 rounded-full bg-sky-500/10 text-sky-700 dark:text-sky-300 text-[11px] font-bold mb-3">
                Office Professionals
              </span>
              <p className="text-lg font-extrabold mb-2">Doorstep tiffins with flexible count plans</p>
              <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
                Filter nearby delivery-enabled kitchens within real service range, track live rider status, and redeem Premium meal credits only on the days you dine.
              </p>
            </div>
            <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-[#FAFAFA] dark:bg-[#171A21] p-6">
              <span className="inline-block px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold mb-3">
                Mess Kitchen Owners
              </span>
              <h3 className="text-lg font-extrabold mb-2">Higher renewals without register chaos</h3>
              <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
                Know exact headcount before cooking starts, eliminate proxy plates with signed QR redemptions, and turn casual trial diners into monthly regulars.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 7. TRANSPARENT PLANS & PARTNER ECONOMICS */}
      <section id="pricing" className="py-16 sm:py-20 bg-[#FAFAFA] dark:bg-[#0F1115]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight">{t.pricing_heading}</h2>
            <p className="mt-3 text-sm sm:text-base text-gray-600 dark:text-gray-400">{t.pricing_sub}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 thali-reveal">
            <div className="thali-hover-lift rounded-2xl bg-white dark:bg-[#171A21] border border-gray-200 dark:border-gray-800 p-7 flex flex-col justify-between">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                  For Trial Diners
                </p>
                <h3 className="text-2xl font-black mt-2">Today&apos;s Single Meal</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400 mt-2">
                  Pick today&apos;s live Breakfast, Lunch, Snacks, or Dinner plate without locking into a monthly plan.
                </p>
                <ul className="mt-5 space-y-2 text-sm text-gray-700 dark:text-gray-300">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#E23744]" /> Instant single-day meal ticket
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#E23744]" /> Counter QR or delivery option
                  </li>
                </ul>
              </div>
              <Link
                href="/explore"
                className="mt-7 w-full py-3 rounded-xl border border-gray-300 dark:border-gray-700 hover:border-[#E23744] text-center text-sm font-bold transition"
              >
                Browse Today&apos;s Menus
              </Link>
            </div>

            <div className="rounded-2xl bg-white dark:bg-[#171A21] border-2 border-[#E23744] p-7 flex flex-col justify-between shadow-xl shadow-[#E23744]/10 relative">
              <span className="absolute -top-3 left-6 px-3 py-0.5 rounded-full bg-[#E23744] text-white text-[11px] font-extrabold">
                Most Popular
              </span>
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#E23744]">For Regular Diners</p>
                <h3 className="text-2xl font-black mt-2">Early Monthly &amp; Credit Passes</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400 mt-2">
                  Lock affordable monthly dining or choose count-based credits with prorated mid-cycle plan upgrades.
                </p>
                <ul className="mt-5 space-y-2 text-sm text-gray-700 dark:text-gray-300">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" /> Fair prorated upgrade calculator
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" /> Flexible weekdays &amp; pause calendar
                  </li>
                </ul>
              </div>
              <Link
                href="/explore"
                className="mt-7 w-full py-3 rounded-xl bg-[#E23744] hover:bg-[#C2212D] text-white text-center text-sm font-bold transition"
              >
                Find Monthly Mess Plans
              </Link>
            </div>

            <div className="rounded-2xl bg-white dark:bg-[#171A21] border border-gray-200 dark:border-gray-800 p-7 flex flex-col justify-between">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                  For Mess Owners
                </p>
                <h3 className="text-2xl font-black mt-2">Partner Launch · 0% Commission</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400 mt-2">
                  Keep full kitchen margin during your first month while digitalizing QR attendance and billing.
                </p>
                <ul className="mt-5 space-y-2 text-sm text-gray-700 dark:text-gray-300">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#E23744]" /> Free partner dashboard &amp; QR standee
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#E23744]" /> Direct UPI &amp; online settlement ledger
                  </li>
                </ul>
              </div>
              <Link
                href="/partner/login?mode=register"
                className="mt-7 w-full py-3 rounded-xl bg-[#1C1C1C] dark:bg-white text-white dark:text-[#1C1C1C] hover:opacity-90 text-center text-sm font-bold transition"
              >
                Start Partner Onboarding
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 8. FAQ ACCORDION */}
      <section id="faq" className="py-16 sm:py-20 bg-white dark:bg-[#14171D] border-t border-gray-200 dark:border-gray-800">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-3xl font-extrabold text-center tracking-tight mb-10">{t.faq_heading}</h2>
          <div className="space-y-3">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={item.q}
                  className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-[#FAFAFA] dark:bg-[#171A21] overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 font-bold text-sm sm:text-base"
                    aria-expanded={isOpen}
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 shrink-0 text-gray-500 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-[#E23744]' : ''
                      }`}
                    />
                  </button>
                  {isOpen ? (
                    <div className="px-5 pb-4 text-sm text-gray-600 dark:text-gray-400 leading-relaxed border-t border-gray-200/70 dark:border-gray-800 pt-3">
                      {item.a}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 9. DARK SUPPORT CTA BANNER */}
      <section className="py-16 bg-[#1C1C1C] dark:bg-[#0B0D12] text-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-5">
          <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight">{t.cta_heading}</h2>
          <p className="text-sm sm:text-base text-gray-300 max-w-2xl mx-auto">{t.cta_sub}</p>
          <div className="flex flex-wrap items-center justify-center gap-3.5 pt-2">
            <Link
              href="/contact"
              className="px-6 py-3 rounded-xl bg-[#E23744] hover:bg-[#C2212D] text-white font-bold text-sm transition"
            >
              Contact Operations Support
            </Link>
            <Link
              href="/explore"
              className="px-6 py-3 rounded-xl border border-white/25 hover:bg-white/10 text-white font-bold text-sm transition"
            >
              Explore Nearby Messes
            </Link>
          </div>
        </div>
      </section>

      {/* WALKTHROUGH PREVIEW MODAL */}
      {walkthroughOpen ? (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setWalkthroughOpen(false);
          }}
        >
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#171A21] border border-gray-200 dark:border-gray-800 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold">2-Minute Kitchen Setup Overview</h3>
              <button
                type="button"
                onClick={() => setWalkthroughOpen(false)}
                className="p-1.5 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800"
                aria-label="Close walkthrough modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ol className="space-y-3 text-sm text-gray-700 dark:text-gray-300">
              {onboardingSteps.map((s, i) => (
                <li key={s.step} className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-[#E23744] text-white text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                    {i + 1}
                  </span>
                  <div>
                    <p className="font-bold text-[#1C1C1C] dark:text-white">{s.title}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">{s.desc}</p>
                  </div>
                </li>
              ))}
            </ol>
            <div className="pt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setWalkthroughOpen(false)}
                className="px-4 py-2 rounded-xl border border-gray-300 dark:border-gray-700 text-xs font-bold"
              >
                Close
              </button>
              <Link
                href="/partner/login?mode=register"
                onClick={() => setWalkthroughOpen(false)}
                className="px-4 py-2 rounded-xl bg-[#E23744] text-white text-xs font-bold"
              >
                Register Kitchen Now
              </Link>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}
