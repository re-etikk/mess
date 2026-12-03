import type { Metadata } from 'next';
import Link from 'next/link';
import { HelpCircle } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Frequently Asked Questions',
  description:
    'Answers on subscribing to local mess kitchens, counter QR check-in, single-day meal orders, plan upgrades, and partner onboarding on Thali.',
  alternates: { canonical: 'https://www.thali.store/faq' },
};

const FAQS = [
  {
    q: 'Can I book just today’s lunch or dinner without buying a monthly subscription?',
    a: 'Yes. Select any available meal slot on a kitchen menu using Today’s Meal checkout to place a standalone single-day order without locking into a monthly plan.',
  },
  {
    q: 'How do Early Monthly Plans differ from Meal-Count (Credit) Plans?',
    a: 'Early Monthly Plans offer budget-friendly pricing fixed across a 30-day dining window on chosen weekdays. Meal-Count Plans debit credits only when you actually check in at the counter or receive a delivery.',
  },
  {
    q: 'How does mid-month plan upgrade calculation work?',
    a: 'When upgrading to a higher-tier plan, Thali calculates the unused pro-rata value of your current plan (remaining days or meal credits), accounts for nominal upgrade processing, and switches your active pass automatically after verification.',
  },
  {
    q: 'What if I pay cash at the mess counter?',
    a: 'After submitting a Counter Cash request, the kitchen partner verifies cash receipt in Partner Hub with a one-tap Approve action, activating your pass immediately.',
  },
  {
    q: 'Why do some kitchens deliver farther than dine-in messes?',
    a: 'Self-pickup and counter-dining messes focus on immediate student neighborhoods, whereas delivery-capable kitchens publish an expanded local service radius.',
  },
  {
    q: 'How do mess owners join Thali?',
    a: 'Visit Partner Login, register your kitchen profile, add service coordinates and 16:9 cover artwork, configure your weekly timetable, and print your Counter QR standee.',
  },
];

export default function FaqPage() {
  return (
    <main className="flex-1 bg-[#FAFAFA] dark:bg-[#0F1115] text-[#1C1C1C] dark:text-slate-100 py-14 sm:py-20">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="space-y-3">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFF0F0] dark:bg-[#E23744]/15 text-[#E23744] text-xs font-extrabold uppercase tracking-wider">
            <HelpCircle className="w-3.5 h-3.5" /> Help &amp; Answers
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">Frequently Asked Questions</h1>
          <p className="text-sm sm:text-base text-gray-600 dark:text-gray-400">
            Everything diners and mess kitchen owners ask most often about Thali passes, QR scans, and payouts.
          </p>
        </div>

        <div className="space-y-4">
          {FAQS.map((item) => (
            <article
              key={item.q}
              className="rounded-2xl bg-white dark:bg-[#171A21] border border-gray-200 dark:border-gray-800 p-6 shadow-sm"
            >
              <h2 className="text-base sm:text-lg font-extrabold text-[#1C1C1C] dark:text-white">{item.q}</h2>
              <p className="mt-2 text-sm text-gray-600 dark:text-gray-400 leading-relaxed">{item.a}</p>
            </article>
          ))}
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#171A21] border border-gray-200 dark:border-gray-800 p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h3 className="font-extrabold text-base">Still have a question?</h3>
            <p className="text-xs text-gray-600 dark:text-gray-400 mt-0.5">
              Reach our operations and partner onboarding team directly.
            </p>
          </div>
          <Link
            href="/contact"
            className="px-5 py-2.5 rounded-xl bg-[#E23744] hover:bg-[#C2212D] text-white text-xs font-bold transition shrink-0"
          >
            Contact Support
          </Link>
        </div>
      </div>
    </main>
  );
}
