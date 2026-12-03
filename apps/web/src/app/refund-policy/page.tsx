import type { Metadata } from 'next';
import Link from 'next/link';
import { RefreshCcw } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Refund Policy',
  description: 'Guidelines for single-meal cancellations, prorated upgrades, and verified pass refunds on Thali.',
  alternates: { canonical: 'https://www.thali.store/refund-policy' },
};

export default function RefundPolicyPage() {
  return (
    <main className="flex-1 bg-[#FAFAFA] dark:bg-[#0F1115] text-[#1C1C1C] dark:text-slate-100 py-14 sm:py-20">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 space-y-6">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFF0F0] dark:bg-[#E23744]/15 text-[#E23744] text-xs font-extrabold uppercase tracking-wider">
          <RefreshCcw className="w-3.5 h-3.5" /> Cancellations &amp; Upgrades
        </span>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">Refund &amp; Upgrade Policy</h1>
        <div className="rounded-2xl bg-white dark:bg-[#171A21] border border-gray-200 dark:border-gray-800 p-6 sm:p-8 space-y-5 text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
          <section className="space-y-1.5">
            <h2 className="text-base font-extrabold text-[#1C1C1C] dark:text-white">1. Plan Pauses &amp; Upgrades</h2>
            <p>Customers may configure upcoming pause windows prior to kitchen prep cutoffs or apply remaining prorated plan value toward a higher-tier subscription plan at the same mess.</p>
          </section>
          <section className="space-y-1.5">
            <h2 className="text-base font-extrabold text-[#1C1C1C] dark:text-white">2. Counter Cash &amp; Online Payments</h2>
            <p>Unverified Counter Cash requests can be cancelled freely before the mess owner approves receipt. Verified online payments for undelivered or cancelled kitchen service are reviewed cleanly through support tickets.</p>
          </section>
          <section className="space-y-1.5">
            <h2 className="text-base font-extrabold text-[#1C1C1C] dark:text-white">3. Need Help With a Transaction?</h2>
            <p>
              Submit your transaction or subscription reference on the{' '}
              <Link href="/contact" className="text-[#E23744] font-bold hover:underline">
                Contact Support page
              </Link>{' '}
              for resolution.
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}
