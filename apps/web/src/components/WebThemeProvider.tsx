'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { getWebDictionary, type WebDictionary, type WebLang } from '@/lib/web-i18n';

export type WebThemeMode = 'light' | 'dark';

interface WebPreferencesContextValue {
  theme: WebThemeMode;
  setTheme: (mode: WebThemeMode) => void;
  toggleTheme: () => void;
  lang: WebLang;
  setLang: (lang: WebLang) => void;
  t: WebDictionary;
  hydrated: boolean;
}

const WebPreferencesContext = createContext<WebPreferencesContextValue | null>(null);

export function WebThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<WebThemeMode>('light');
  const [lang, setLangState] = useState<WebLang>('en');
  const [hydrated, setHydrated] = useState(false);

  const applyThemeClass = useCallback((mode: WebThemeMode) => {
    if (typeof document === 'undefined') return;
    document.documentElement.classList.toggle('dark', mode === 'dark');
  }, []);

  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem('thali_web_theme') as WebThemeMode | null;
      const prefersDark =
        typeof window !== 'undefined' &&
        window.matchMedia &&
        window.matchMedia('(prefers-color-scheme: dark)').matches;
      const resolvedTheme: WebThemeMode =
        savedTheme === 'dark' || savedTheme === 'light' ? savedTheme : prefersDark ? 'dark' : 'light';
      setThemeState(resolvedTheme);
      applyThemeClass(resolvedTheme);

      const savedLang = localStorage.getItem('thali_web_lang') as WebLang | null;
      if (savedLang && ['en', 'hi', 'te', 'kn', 'ta', 'mr', 'bn'].includes(savedLang)) {
        setLangState(savedLang);
        document.documentElement.lang = savedLang;
      }
    } catch {}
    setHydrated(true);
  }, [applyThemeClass]);

  const setTheme = useCallback(
    (mode: WebThemeMode) => {
      setThemeState(mode);
      applyThemeClass(mode);
      try {
        localStorage.setItem('thali_web_theme', mode);
      } catch {}
    },
    [applyThemeClass]
  );

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next: WebThemeMode = prev === 'dark' ? 'light' : 'dark';
      applyThemeClass(next);
      try {
        localStorage.setItem('thali_web_theme', next);
      } catch {}
      return next;
    });
  }, [applyThemeClass]);

  const setLang = useCallback((nextLang: WebLang) => {
    setLangState(nextLang);
    if (typeof document !== 'undefined') {
      document.documentElement.lang = nextLang;
    }
    try {
      localStorage.setItem('thali_web_lang', nextLang);
    } catch {}
  }, []);

  const t = useMemo(() => getWebDictionary(lang), [lang]);

  const value = useMemo(
    () => ({ theme, setTheme, toggleTheme, lang, setLang, t, hydrated }),
    [theme, setTheme, toggleTheme, lang, setLang, t, hydrated]
  );

  return <WebPreferencesContext.Provider value={value}>{children}</WebPreferencesContext.Provider>;
}

export function useWebPreferences(): WebPreferencesContextValue {
  const ctx = useContext(WebPreferencesContext);
  if (!ctx) {
    return {
      theme: 'light',
      setTheme: () => {},
      toggleTheme: () => {},
      lang: 'en',
      setLang: () => {},
      t: getWebDictionary('en'),
      hydrated: false,
    };
  }
  return ctx;
}
