import type { Metadata } from 'next';
import Link from 'next/link';
import { FileCheck2 } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Terms of Service',
  description: 'Terms governing use of the Thali platform for diners, mess kitchen partners, and riders.',
  alternates: { canonical: 'https://www.thali.store/terms' },
};

export default function TermsPage() {
  return (
    <main className="flex-1 bg-[#FAFAFA] dark:bg-[#0F1115] text-[#1C1C1C] dark:text-slate-100 py-14 sm:py-20">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 space-y-6">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFF0F0] dark:bg-[#E23744]/15 text-[#E23744] text-xs font-extrabold uppercase tracking-wider">
          <FileCheck2 className="w-3.5 h-3.5" /> Terms &amp; Guidelines
        </span>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">Terms of Service</h1>
        <div className="rounded-2xl bg-white dark:bg-[#171A21] border border-gray-200 dark:border-gray-800 p-6 sm:p-8 space-y-5 text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
          <section className="space-y-1.5">
            <h2 className="text-base font-extrabold text-[#1C1C1C] dark:text-white">1. Marketplace Role</h2>
            <p>Thali provides the digital discovery, menu scheduling, pass ledger, and QR check-in platform connecting independent mess providers with diners. Meal preparation, hygiene standards, and FSSAI compliance remain the responsibility of each listed kitchen partner.</p>
          </section>
          <section className="space-y-1.5">
            <h2 className="text-base font-extrabold text-[#1C1C1C] dark:text-white">2. Subscriptions &amp; Check-Ins</h2>
            <p>Meal passes remain valid according to their configured dining weekdays, active dates, and credit allocations. Mid-cycle upgrades convert unused credit balance proportionally to higher-tier plans.</p>
          </section>
          <section className="space-y-1.5">
            <h2 className="text-base font-extrabold text-[#1C1C1C] dark:text-white">3. Fair Usage &amp; Support</h2>
            <p>
              Passes are personal to the registered subscriber and cannot be shared across multiple concurrent diners. Reach our{' '}
              <Link href="/contact" className="text-[#E23744] font-bold hover:underline">
                Support Team
              </Link>{' '}
              for operational disputes.
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}
