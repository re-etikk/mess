'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { WebThemeProvider } from '@/components/WebThemeProvider';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import ThaliAiAssistant from '@/components/ThaliAiAssistant';

export default function SiteChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '/';
  const hideChrome =
    pathname.startsWith('/admin') ||
    pathname.startsWith('/provider/standee') ||
    pathname.startsWith('/provider/portal') ||
    pathname.startsWith('/customer/dashboard');

  return (
    <WebThemeProvider>
      {hideChrome ? (
        children
      ) : (
        <div data-thali-portal="true" className="min-h-screen flex flex-col bg-[#FAFAFA] dark:bg-[#0F1115] text-[#1C1C1C] dark:text-slate-100">
          <Navbar />
          <div className="flex-1 flex flex-col thali-page-enter">{children}</div>
          <Footer />
          <ThaliAiAssistant role="guest" />
        </div>
      )}
    </WebThemeProvider>
  );
}
