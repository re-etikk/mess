import type { Metadata } from 'next';
import { LifeBuoy } from 'lucide-react';
import ContactFormClient from './ContactFormClient';

export const metadata: Metadata = {
  title: 'Contact Us',
  description:
    'Get in touch with the Thali team for meal pass support, payment verification, or kitchen partner onboarding.',
  alternates: { canonical: 'https://www.thali.store/contact' },
};

export default function ContactPage() {
  return (
    <main className="flex-1 bg-[#FAFAFA] dark:bg-[#0F1115] text-[#1C1C1C] dark:text-slate-100 py-14 sm:py-20">
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFF0F0] dark:bg-[#E23744]/15 text-[#E23744] text-xs font-extrabold uppercase tracking-wider mb-3">
          <LifeBuoy className="w-3.5 h-3.5" /> Support Desk
        </span>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">Contact Thali Support</h1>
        <p className="mt-3 text-gray-600 dark:text-gray-400 text-sm sm:text-base leading-relaxed">
          Need help with a meal subscription, single order, payment verification, or partner kitchen setup? Submit a ticket below and our operations team will respond cleanly.
        </p>
        <ContactFormClient />
      </div>
    </main>
  );
}
