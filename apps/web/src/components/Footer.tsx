'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { useWebPreferences } from '@/components/WebThemeProvider';
import { buildWhatsAppUrl } from '@/lib/whatsapp';

export default function Footer() {
  const { t } = useWebPreferences();
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);
  const [whatsappUrl, setWhatsappUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/app-config', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.config) return;
        setWhatsappUrl(
          buildWhatsAppUrl(
            data.config.support_whatsapp || data.config.support_phone,
            'Hi Thali Team, I have a question.'
          )
        );
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return;
    setSubscribed(true);
    setEmail('');
  };

  return (
    <footer className="bg-[#1C1C1C] dark:bg-[#0A0C10] text-gray-300 border-t border-gray-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10 pb-10 border-b border-gray-800">
          <div>
            <Link href="/" className="flex items-center gap-2.5 mb-3">
              <img src="/brand/logo.png" alt="Thali Logo" className="w-8 h-8 object-contain" />
              <div>
                <span className="text-xl font-black tracking-tight text-white">thali</span>
                <span className="ml-2 text-xs font-semibold text-gray-400">{t.tagline}</span>
              </div>
            </Link>
            <p className="text-sm text-gray-400 leading-relaxed max-w-xs">
              Verified daily messes, flexible meal subscriptions, counter QR check-in, and complete partner kitchen tools built for India.
            </p>
          </div>

          <div>
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-white mb-4">{t.footer_platform}</h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link href="/explore" className="text-gray-400 hover:text-white transition">
                  {t.nav_explore}
                </Link>
              </li>
              <li>
                <Link href="/customer/dashboard" className="text-gray-400 hover:text-white transition">
                  Customer Dashboard
                </Link>
              </li>
              <li>
                <Link href="/provider/portal" className="text-gray-400 hover:text-white transition">
                  Partner Kitchen Portal
                </Link>
              </li>
              <li>
                <Link href="/rider/portal" className="text-gray-400 hover:text-white transition">
                  Rider Delivery Portal
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-white mb-4">{t.footer_resources}</h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link href="/about" className="text-gray-400 hover:text-white transition">
                  About Thali
                </Link>
              </li>
              <li>
                <Link href="/faq" className="text-gray-400 hover:text-white transition">
                  Frequently Asked Questions
                </Link>
              </li>
              <li>
                <Link href="/contact" className="text-gray-400 hover:text-white transition">
                  Contact Support
                </Link>
              </li>
              {whatsappUrl && (
                <li>
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-emerald-400 hover:text-emerald-300 transition"
                  >
                    WhatsApp Support
                  </a>
                </li>
              )}
              <li>
                <Link href="/privacy" className="text-gray-400 hover:text-white transition">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="text-gray-400 hover:text-white transition">
                  Terms of Service
                </Link>
              </li>
              <li>
                <Link href="/refund-policy" className="text-gray-400 hover:text-white transition">
                  Refund Policy
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-white mb-4">{t.footer_updates}</h4>
            <p className="text-sm text-gray-400 mb-3 leading-relaxed">
              Receive onboarding tips, new city launches, and kitchen operational guides.
            </p>
            {subscribed ? (
              <div className="flex items-center gap-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-3.5 py-2.5 text-xs font-semibold text-emerald-300">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Subscribed for Thali product updates.</span>
              </div>
            ) : (
              <form onSubmit={handleSubscribe} className="flex">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email"
                  aria-label="Email address for partner updates"
                  className="w-full px-3.5 py-2.5 rounded-l-lg bg-white/10 border border-white/15 text-sm text-white placeholder-gray-400 focus:outline-none focus:border-[#E23744]"
                />
                <button
                  type="submit"
                  aria-label="Subscribe"
                  className="px-3.5 py-2.5 rounded-r-lg bg-[#E23744] hover:bg-[#C2212D] text-white font-semibold transition flex items-center justify-center"
                >
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            )}
          </div>
        </div>

        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-gray-400">
          <p>© {new Date().getFullYear()} Thali Technologies. All rights reserved.</p>
          <div className="flex items-center gap-5">
            <Link href="/auth/login" className="hover:text-white transition">
              Customer Sign In
            </Link>
            <Link href="/partner/login" className="hover:text-white transition">
              Partner Sign In
            </Link>
            <Link href="/admin/login" className="hover:text-white transition">
              Admin Gateway
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
