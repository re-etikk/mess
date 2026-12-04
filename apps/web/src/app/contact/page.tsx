import type { Metadata } from 'next';
import { LifeBuoy, Mail, MessageCircle, Phone } from 'lucide-react';
import { getAdminClient } from '@/lib/supabase/admin';
import { getPlatformAppConfig } from '@/lib/app-config';
import { buildWhatsAppUrl } from '@/lib/whatsapp';
import ContactFormClient from './ContactFormClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Contact Us & Support Desk',
  description:
    'Get in touch with the Thali team for meal pass support, payment verification, or kitchen partner onboarding, or track your 6-digit support token.',
  alternates: { canonical: 'https://www.thali.store/contact' },
};

export default async function ContactPage() {
  const admin = getAdminClient();
  const cfg = await getPlatformAppConfig(admin);
  const supportEmail = cfg.support_email || 'support@thali.store';
  const supportPhone = (cfg.support_phone || '').trim();
  const supportWhatsappUrl = buildWhatsAppUrl(
    cfg.support_whatsapp || cfg.support_phone,
    'Hi Thali Support! I need help with my meal subscription / order.'
  );

  return (
    <main className="flex-1 bg-[#FAFAFA] dark:bg-[#0F1115] text-[#1C1C1C] dark:text-slate-100 py-14 sm:py-20">
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFF0F0] dark:bg-[#E23744]/15 text-[#E23744] text-xs font-extrabold uppercase tracking-wider mb-3">
          <LifeBuoy className="w-3.5 h-3.5" /> Thali Support Care
        </span>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">Contact Thali Support</h1>
        <p className="mt-3 text-gray-600 dark:text-gray-400 text-sm sm:text-base leading-relaxed">
          Need help with a meal subscription, counter check-in, invoice PDF, or partner kitchen setup? Submit a ticket to get a 6-digit tracking token routed straight to our operations team.
        </p>

        <div className={`mt-6 grid gap-3 ${supportWhatsappUrl ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
          <a
            href={`mailto:${supportEmail}`}
            className="flex items-center gap-3 rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-[#171A21] p-4 hover:border-[#E23744] transition"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF0F0] dark:bg-[#E23744]/15 text-[#E23744]">
              <Mail size={18} />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">Official Support Email</p>
              <p className="truncate text-sm font-extrabold text-[#1C1C1C] dark:text-white">{supportEmail}</p>
            </div>
          </a>

          {supportWhatsappUrl && (
            <a
              href={supportWhatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 rounded-2xl border border-emerald-200 dark:border-emerald-800/60 bg-white dark:bg-[#171A21] p-4 hover:border-emerald-500 transition"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
                <MessageCircle size={18} />
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">WhatsApp Chat</p>
                <p className="text-sm font-extrabold text-[#1C1C1C] dark:text-white">Instant Care Reply</p>
              </div>
            </a>
          )}

          {supportPhone ? (
            <a
              href={`tel:${supportPhone.replace(/\s+/g, '')}`}
              className="flex items-center gap-3 rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-[#171A21] p-4 hover:border-[#E23744] transition"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400">
                <Phone size={18} />
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">Customer Care Helpline</p>
                <p className="text-sm font-extrabold text-[#1C1C1C] dark:text-white">{supportPhone}</p>
              </div>
            </a>
          ) : (
            <div className="flex items-center gap-3 rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-[#171A21] p-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400">
                <LifeBuoy size={18} />
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">24/7 Digital Ticket Desk</p>
                <p className="text-sm font-bold text-[#1C1C1C] dark:text-white">6-Digit Token &amp; AI Help</p>
              </div>
            </div>
          )}
        </div>

        <ContactFormClient supportEmail={supportEmail} />
      </div>
    </main>
  );
}
