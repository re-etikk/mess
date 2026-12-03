'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ChevronDown, Globe, LogOut, Menu, Moon, Sun, User, X } from 'lucide-react';
import { useWebPreferences } from '@/components/WebThemeProvider';
import { WEB_LANG_META } from '@/lib/web-i18n';
import { createClient } from '@/lib/supabase/client';
import AuthQuickModal from '@/components/AuthQuickModal';

export default function Navbar() {
  const pathname = usePathname() || '/';
  const router = useRouter();
  const isLanding = pathname === '/';
  const { theme, toggleTheme, lang, setLang, t } = useWebPreferences();

  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<'customer' | 'partner'>('customer');
  const [signedInRole, setSignedInRole] = useState<'customer' | 'provider' | null>(null);
  const [userEmail, setUserEmail] = useState('');
  const langRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (langRef.current && !langRef.current.contains(e.target as Node)) {
        setLangOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!active || !user) {
          if (active) setSignedInRole(null);
          return;
        }
        setUserEmail(user.email || '');
        const metaRole = String(user.user_metadata?.role || '').toLowerCase();
        if (metaRole === 'admin') {
          setSignedInRole(null);
        } else {
          setSignedInRole(metaRole === 'provider' ? 'provider' : 'customer');
        }
      } catch {}
    })();
    return () => {
      active = false;
    };
  }, [pathname]);

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {}
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
    } catch {}
    setSignedInRole(null);
    setUserEmail('');
    setMobileOpen(false);
    router.push('/');
    router.refresh();
  };

  const transparentHeroBar = isLanding && !scrolled;

  const homeHref = signedInRole ? '/?preview=home' : '/';

  const navLinks = [
    { href: homeHref, label: t.nav_home },
    { href: '/explore', label: t.nav_explore },
    { href: '/#onboarding', label: t.nav_onboarding },
    { href: '/#pricing', label: t.nav_pricing },
    { href: '/faq', label: t.nav_faq },
    { href: '/contact', label: t.nav_contact },
  ];

  const currentLang = WEB_LANG_META.find((l) => l.code === lang) || WEB_LANG_META[0];

  return (
    <>
      <header
        className={`w-full z-50 transition-all duration-300 ${
          isLanding ? 'fixed top-0 left-0 right-0' : 'sticky top-0'
        } ${
          transparentHeroBar
            ? 'bg-transparent border-b border-transparent'
            : 'bg-white/95 dark:bg-[#14171D]/95 backdrop-blur-md border-b border-gray-200/80 dark:border-gray-800 shadow-sm'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="h-[72px] flex items-center justify-between gap-4">
            <Link href={homeHref} className="flex items-center gap-3 shrink-0 group">
              <img src="/brand/logo.png" alt="Thali Logo" className="w-9 h-9 object-contain" />
              <div className="flex items-center gap-2.5">
                <span
                  className={`text-2xl font-black tracking-tight transition-colors ${
                    transparentHeroBar ? 'text-white' : 'text-[#1C1C1C] dark:text-white'
                  }`}
                >
                  thali
                </span>
                <span className="hidden sm:inline-block h-5 w-px bg-current opacity-20" />
                <span
                  className={`hidden sm:inline-block text-xs font-bold tracking-wide transition-colors ${
                    transparentHeroBar ? 'text-white/90' : 'text-[#E23744]'
                  }`}
                >
                  {t.tagline}
                </span>
              </div>
            </Link>

            <nav className="hidden lg:flex items-center gap-6" aria-label="Main navigation">
              {navLinks.map((item) => {
                const isActive = item.href !== '/' && !item.href.includes('#') && pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`text-sm font-semibold transition-colors ${
                      transparentHeroBar
                        ? 'text-white/90 hover:text-white'
                        : isActive
                          ? 'text-[#E23744]'
                          : 'text-gray-700 dark:text-gray-200 hover:text-[#E23744]'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            <div className="flex items-center gap-2 sm:gap-2.5">
              {/* Language Switcher */}
              <div className="relative" ref={langRef}>
                <button
                  type="button"
                  onClick={() => setLangOpen((v) => !v)}
                  className={`flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-bold border transition ${
                    transparentHeroBar
                      ? 'border-white/25 bg-white/10 text-white hover:bg-white/20'
                      : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-[#1B1F27] text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800'
                  }`}
                  aria-label="Choose display language"
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>{currentLang.label}</span>
                  <ChevronDown className="w-3.5 h-3.5 opacity-70" />
                </button>

                {langOpen ? (
                  <div className="absolute right-0 mt-2 w-48 rounded-xl bg-white dark:bg-[#1B1F27] border border-gray-200 dark:border-gray-700 shadow-xl py-1.5 z-50">
                    {WEB_LANG_META.map((item) => (
                      <button
                        key={item.code}
                        type="button"
                        onClick={() => {
                          setLang(item.code);
                          setLangOpen(false);
                        }}
                        className={`w-full text-left px-3.5 py-2 text-xs font-semibold flex items-center justify-between transition ${
                          lang === item.code
                            ? 'bg-[#FFF0F0] dark:bg-[#E23744]/15 text-[#E23744]'
                            : 'text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800'
                        }`}
                      >
                        <span>{item.native}</span>
                        <span className="font-mono text-[10px] opacity-70">{item.label}</span>
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>

              {/* Theme Toggle */}
              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Toggle color theme"
                className={`p-2 rounded-lg border transition ${
                  transparentHeroBar
                    ? 'border-white/25 bg-white/10 text-white hover:bg-white/20'
                    : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-[#1B1F27] text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800'
                }`}
              >
                {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
              </button>

              {signedInRole ? (
                <div className="hidden sm:flex items-center gap-2">
                  <Link
                    href={signedInRole === 'provider' ? '/provider/portal' : '/customer/dashboard'}
                    className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold border transition ${
                      transparentHeroBar
                        ? 'border-white/30 bg-white/15 text-white hover:bg-white/25'
                        : 'border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-[#1B1F27] text-[#1C1C1C] dark:text-white hover:border-[#E23744]'
                    }`}
                    title={userEmail}
                  >
                    <User className="w-3.5 h-3.5 text-[#E23744]" />
                    <span>{signedInRole === 'provider' ? 'Open Kitchen Workspace' : 'Open My Workspace'}</span>
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    aria-label="Sign out"
                    className={`p-2 rounded-lg border transition ${
                      transparentHeroBar
                        ? 'border-white/25 text-white hover:bg-white/15'
                        : 'border-gray-200 dark:border-gray-700 text-gray-500 hover:text-[#E23744]'
                    }`}
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="hidden sm:flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthModalTab('customer');
                      setAuthModalOpen(true);
                    }}
                    className={`px-3.5 py-2 rounded-lg text-xs font-bold border transition ${
                      transparentHeroBar
                        ? 'border-white/30 text-white hover:bg-white/15'
                        : 'border-gray-300 dark:border-gray-700 text-gray-800 dark:text-gray-100 hover:border-gray-400 dark:hover:border-gray-500'
                    }`}
                  >
                    {t.nav_login}
                  </button>
                  <Link
                    href="/partner/login?mode=register"
                    className="px-4 py-2 rounded-lg text-xs font-bold bg-[#E23744] hover:bg-[#C2212D] text-white shadow-sm transition"
                  >
                    {t.nav_register}
                  </Link>
                </div>
              )}

              <button
                type="button"
                onClick={() => setMobileOpen((v) => !v)}
                aria-label="Toggle mobile menu"
                className={`lg:hidden p-2 rounded-lg border transition ${
                  transparentHeroBar
                    ? 'border-white/25 text-white hover:bg-white/15'
                    : 'border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200'
                }`}
              >
                {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen ? (
          <div className="lg:hidden bg-white dark:bg-[#14171D] border-t border-gray-200 dark:border-gray-800 px-4 py-4 space-y-2 shadow-xl">
            {navLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="block px-3 py-2.5 rounded-xl text-sm font-semibold text-gray-800 dark:text-gray-100 hover:bg-gray-50 dark:hover:bg-gray-800"
              >
                {item.label}
              </Link>
            ))}
            <div className="pt-2 border-t border-gray-100 dark:border-gray-800 flex flex-col gap-2">
              {signedInRole ? (
                <>
                  <Link
                    href={signedInRole === 'provider' ? '/provider/portal' : '/customer/dashboard'}
                    onClick={() => setMobileOpen(false)}
                    className="w-full py-2.5 rounded-xl bg-[#E23744] text-white text-center text-sm font-bold"
                  >
                    {signedInRole === 'provider' ? 'Open Kitchen Workspace' : 'Open My Workspace'}
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 text-sm font-bold text-gray-700 dark:text-gray-200"
                  >
                    Sign Out
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      setAuthModalTab('customer');
                      setAuthModalOpen(true);
                    }}
                    className="w-full py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 text-sm font-bold text-gray-800 dark:text-white"
                  >
                    {t.nav_login}
                  </button>
                  <Link
                    href="/partner/login?mode=register"
                    onClick={() => setMobileOpen(false)}
                    className="w-full py-2.5 rounded-xl bg-[#E23744] text-white text-center text-sm font-bold"
                  >
                    {t.nav_register}
                  </Link>
                </>
              )}
            </div>
          </div>
        ) : null}
      </header>

      <AuthQuickModal open={authModalOpen} initialTab={authModalTab} onClose={() => setAuthModalOpen(false)} />
    </>
  );
}
