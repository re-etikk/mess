'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Globe,
  LifeBuoy,
  LogOut,
  Moon,
  ShieldCheck,
  Store,
  Sun,
  UtensilsCrossed,
} from 'lucide-react';
import { useWebPreferences } from '@/components/WebThemeProvider';
import { WEB_LANG_META } from '@/lib/web-i18n';
import { createClient } from '@/lib/supabase/client';
import ThaliAiAssistant from '@/components/ThaliAiAssistant';
import WebPushPrompt from '@/components/WebPushPrompt';

interface PortalWorkspaceShellProps {
  role: 'customer' | 'provider';
  userName: string;
  userEmail?: string;
  providerId?: string;
  bannerTitle: string;
  bannerSubtitle: string;
  statusBadge?: string;
  actionHref?: string;
  actionLabel?: string;
  headerRightExtra?: React.ReactNode;
  children: React.ReactNode;
}

export default function PortalWorkspaceShell({
  role,
  userName,
  userEmail,
  providerId,
  bannerTitle,
  bannerSubtitle,
  statusBadge,
  actionHref,
  actionLabel,
  headerRightExtra,
  children,
}: PortalWorkspaceShellProps) {
  const router = useRouter();
  const { theme, toggleTheme, lang, setLang, t } = useWebPreferences();
  const [langOpen, setLangOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const bannerSrc =
    role === 'provider'
      ? '/brand/workspace-partner-banner.jpg'
      : '/brand/workspace-customer-banner.jpg';

  const currentLang = WEB_LANG_META.find((l) => l.code === lang) || WEB_LANG_META[0];

  async function handleLogout() {
    setSigningOut(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {}
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
    } catch {}
    router.push('/');
    router.refresh();
  }

  return (
    <div
      data-thali-portal="true"
      className="min-h-screen flex flex-col bg-[#FAFAFA] dark:bg-[#0F1115] text-[#1C1C1C] dark:text-slate-100"
    >
      {/* Isolated App Workspace Top Navigation Bar */}
      <header className="sticky top-0 z-40 border-b border-gray-200 dark:border-zinc-800 bg-white/95 dark:bg-[#14171D]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href={role === 'provider' ? '/provider/portal' : '/customer/dashboard'}
              className="flex items-center gap-2.5 shrink-0"
            >
              <img src="/brand/logo.png" alt="Thali" className="h-8 w-8 object-contain" />
              <span className="text-xl font-black tracking-tight text-[#1C1C1C] dark:text-white">thali</span>
            </Link>
            <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-[#FFF0F0] dark:bg-[#E23744]/15 px-2.5 py-0.5 text-[11px] font-extrabold text-[#E23744] uppercase tracking-wide">
              {role === 'provider' ? <Store size={12} /> : <UtensilsCrossed size={12} />}
              {role === 'provider' ? t.workspace_partner : t.workspace_diner}
            </span>
            <span className="hidden md:inline-block truncate text-xs font-semibold text-gray-500 dark:text-gray-400">
              {userName}
              {userEmail ? ` (${userEmail})` : ''}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {headerRightExtra}
            <WebPushPrompt role={role} providerId={providerId} />

            {role === 'customer' && (
              <Link
                href="/explore"
                className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-gray-200 dark:border-zinc-700 bg-white dark:bg-[#1B1F27] px-3 py-2 text-xs font-bold text-gray-700 dark:text-gray-200 hover:border-[#E23744]"
              >
                {t.nav_explore}
              </Link>
            )}

            <Link
              href="/contact"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-gray-200 dark:border-zinc-700 bg-white dark:bg-[#1B1F27] px-3 py-2 text-xs font-bold text-gray-700 dark:text-gray-200 hover:border-[#E23744]"
            >
              <LifeBuoy size={13} className="text-[#E23744]" />
              {t.workspace_help}
            </Link>

            <div className="relative">
              <button
                type="button"
                onClick={() => setLangOpen((v) => !v)}
                className="flex items-center gap-1 rounded-xl border border-gray-200 dark:border-zinc-700 bg-white dark:bg-[#1B1F27] px-2.5 py-2 text-xs font-bold text-gray-700 dark:text-gray-200"
                aria-label="Language switcher"
              >
                <Globe size={13} />
                <span>{currentLang.label}</span>
              </button>
              {langOpen && (
                <div className="absolute right-0 mt-1.5 w-44 rounded-xl border border-gray-200 dark:border-zinc-700 bg-white dark:bg-[#1B1F27] py-1 shadow-xl z-50">
                  {WEB_LANG_META.map((item) => (
                    <button
                      key={item.code}
                      type="button"
                      onClick={() => {
                        setLang(item.code);
                        setLangOpen(false);
                      }}
                      className={`w-full px-3 py-1.5 text-left text-xs font-semibold flex items-center justify-between ${
                        lang === item.code
                          ? 'bg-[#FFF0F0] dark:bg-[#E23744]/15 text-[#E23744]'
                          : 'text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-zinc-800'
                      }`}
                    >
                      <span>{item.native}</span>
                      <span className="font-mono text-[10px] opacity-70">{item.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle workspace theme"
              className="rounded-xl border border-gray-200 dark:border-zinc-700 bg-white dark:bg-[#1B1F27] p-2 text-gray-700 dark:text-gray-200 hover:border-[#E23744]"
            >
              {theme === 'dark' ? <Sun size={15} className="text-amber-400" /> : <Moon size={15} />}
            </button>

            <button
              type="button"
              disabled={signingOut}
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 dark:bg-[#E23744] px-3 py-2 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50 transition"
            >
              <LogOut size={13} />
              <span>{signingOut ? '...' : t.workspace_signout}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Branded Workspace Banner Hero */}
      <div className="mx-auto w-full max-w-7xl px-4 pt-6 sm:px-6 lg:px-8 thali-page-enter">
        <div className="relative overflow-hidden rounded-3xl border border-gray-200 dark:border-zinc-800 bg-[#14161D] shadow-lg">
          <img
            src={bannerSrc}
            alt={`${bannerTitle} workspace branding`}
            className="absolute inset-0 h-full w-full object-cover object-center opacity-55"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(95deg, rgba(16,18,24,0.92) 0%, rgba(16,18,24,0.78) 58%, rgba(226,55,68,0.28) 100%)',
            }}
          />
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 px-6 py-7 sm:px-8 sm:py-8 text-white">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/20 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-200 mb-2.5">
                <ShieldCheck size={13} className="text-emerald-400" />
                <span>{statusBadge || (role === 'provider' ? 'Verified Partner Environment' : 'Active Diner Environment')}</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">{bannerTitle}</h1>
              <p className="mt-1.5 text-xs sm:text-sm text-gray-200/90 leading-relaxed">{bannerSubtitle}</p>
            </div>
            {actionHref && actionLabel && (
              <Link
                href={actionHref}
                className="inline-flex items-center gap-2 rounded-xl bg-[#E23744] hover:bg-[#C2212D] px-5 py-3 text-xs sm:text-sm font-bold text-white shadow-lg shadow-[#E23744]/25 transition transform hover:-translate-y-0.5"
              >
                <span>{actionLabel}</span>
                <ArrowRight size={15} />
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Main Workspace Body */}
      <div className="flex-1 thali-page-enter">{children}</div>

      <ThaliAiAssistant role={role} providerId={providerId} />
    </div>
  );
}
