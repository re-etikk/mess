import type { Metadata } from 'next';
import Link from 'next/link';
import { QrCode, ShieldCheck, Store, Truck, UtensilsCrossed } from 'lucide-react';

export const metadata: Metadata = {
  title: 'About Thali',
  description:
    'Learn how Thali connects local mess kitchens and daily tiffin cooks with students and working professionals across India.',
  alternates: { canonical: 'https://www.thali.store/about' },
};

export default function AboutPage() {
  const pillars = [
    {
      icon: Store,
      title: 'Built for Local Mess Kitchens',
      desc: 'Neighborhood messes and home-style tiffin cooks get a 0% launch-commission digital storefront, counter QR check-ins, and clear customer attendance tracking.',
    },
    {
      icon: QrCode,
      title: 'Verified Counter & Delivery Redemptions',
      desc: 'Whether dining at the counter or receiving doorstep delivery, every meal plate is authenticated cleanly with zero register disputes.',
    },
    {
      icon: UtensilsCrossed,
      title: 'Single Meals & Flexible Subscriptions',
      desc: 'Order today’s single meal without mandatory lock-in, or step into Early Monthly and Meal-Count plans with fair prorated mid-month upgrades.',
    },
    {
      icon: Truck,
      title: 'Live Proximity & Rider Dispatch',
      desc: 'Dine-in kitchens focus on nearby hostel & PG clusters while delivery tiffins reach across configured neighborhood delivery ranges with live status tracking.',
    },
  ];

  return (
    <main className="flex-1 bg-[#FAFAFA] dark:bg-[#0F1115] text-[#1C1C1C] dark:text-slate-100 py-14 sm:py-20">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <div className="space-y-4">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFF0F0] dark:bg-[#E23744]/15 text-[#E23744] text-xs font-extrabold uppercase tracking-wider">
            <ShieldCheck className="w-3.5 h-3.5" /> About Thali
          </span>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight">
            Modern infrastructure for everyday Indian meals
          </h1>
          <p className="text-base sm:text-lg text-gray-600 dark:text-gray-400 leading-relaxed max-w-3xl">
            Thali bridges local mess providers and daily tiffin diners — replacing manual paper attendance cards and fragmented WhatsApp menus with transparent daily slots, instant QR check-in, and reliable settlements.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          {pillars.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-2xl bg-white dark:bg-[#171A21] border border-gray-200 dark:border-gray-800 p-6 shadow-sm space-y-3"
              >
                <div className="w-11 h-11 rounded-xl bg-[#FFF0F0] dark:bg-[#E23744]/15 text-[#E23744] flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-extrabold">{item.title}</h2>
                <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">{item.desc}</p>
              </div>
            );
          })}
        </div>

        <div className="rounded-3xl bg-[#1C1C1C] dark:bg-[#14171D] border border-gray-800 p-8 text-white flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <h2 className="text-xl font-extrabold">Ready to explore or onboard your kitchen?</h2>
            <p className="text-sm text-gray-300 mt-1">
              Discover verified daily kitchens nearby or launch your mess profile in under 10 minutes.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              href="/explore"
              className="px-5 py-2.5 rounded-xl bg-[#E23744] hover:bg-[#C2212D] text-white text-sm font-bold transition"
            >
              Explore Messes
            </Link>
            <Link
              href="/partner/login?mode=register"
              className="px-5 py-2.5 rounded-xl border border-white/25 hover:bg-white/10 text-white text-sm font-bold transition"
            >
              Partner With Us
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
