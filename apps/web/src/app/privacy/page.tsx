import type { Metadata } from 'next';
import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'How Thali collects, protects, and processes diner, kitchen partner, and rider data.',
  alternates: { canonical: 'https://www.thali.store/privacy' },
};

export default function PrivacyPage() {
  return (
    <main className="flex-1 bg-[#FAFAFA] dark:bg-[#0F1115] text-[#1C1C1C] dark:text-slate-100 py-14 sm:py-20">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 space-y-6">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFF0F0] dark:bg-[#E23744]/15 text-[#E23744] text-xs font-extrabold uppercase tracking-wider">
          <ShieldCheck className="w-3.5 h-3.5" /> Privacy &amp; Data Handling
        </span>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">Privacy Policy</h1>
        <div className="rounded-2xl bg-white dark:bg-[#171A21] border border-gray-200 dark:border-gray-800 p-6 sm:p-8 space-y-5 text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
          <section className="space-y-1.5">
            <h2 className="text-base font-extrabold text-[#1C1C1C] dark:text-white">1. Information We Collect</h2>
            <p>Thali collects only the details required to verify accounts, discover nearby kitchens, coordinate delivery addresses, and process meal check-ins: name, email address, phone number, saved street pin coordinates, and subscription ledger history.</p>
          </section>
          <section className="space-y-1.5">
            <h2 className="text-base font-extrabold text-[#1C1C1C] dark:text-white">2. Location &amp; Counter QR Security</h2>
            <p>Location coordinates are used solely to show nearby mess kitchens, verify delivery range eligibility, and update rider dispatch progress when active. Signed counter QR tokens are time-bound to prevent replay misuse.</p>
          </section>
          <section className="space-y-1.5">
            <h2 className="text-base font-extrabold text-[#1C1C1C] dark:text-white">3. Questions &amp; Account Deletion</h2>
            <p>
              To request account data updates or deletion, please reach out via our{' '}
              <Link href="/contact" className="text-[#E23744] font-bold hover:underline">
                Support Desk
              </Link>.
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}
