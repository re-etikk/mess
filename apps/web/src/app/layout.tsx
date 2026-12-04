import type { Metadata } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import SiteChrome from '@/components/SiteChrome';

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-jakarta',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL('https://www.thali.store'),
  title: {
    default: 'Thali — Mess Partner & Daily Tiffin Marketplace',
    template: '%s | Thali',
  },
  description:
    'Discover verified daily mess & tiffin kitchens near you or partner with Thali to run your mess digitally with counter QR check-in, weekly menus, and instant plans.',
  icons: {
    icon: '/favicon.png',
    apple: '/brand/logo.png',
  },
  openGraph: {
    type: 'website',
    locale: 'en_IN',
    url: 'https://www.thali.store',
    siteName: 'Thali',
    title: 'Thali — Home-Style Mess & Daily Tiffins',
    description: 'Single meals today or flexible monthly passes with instant QR check-in.',
    images: [{ url: '/brand/og-preview.jpg', width: 1200, height: 630, alt: 'Thali — Home-Style Mess & Daily Tiffins' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Thali — Home-Style Mess & Daily Tiffins',
    description: 'Single meals today or flexible monthly passes with instant QR check-in.',
    images: ['/brand/og-preview.jpg'],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${jakarta.variable} scroll-smooth`} suppressHydrationWarning>
      <body className="font-sans antialiased bg-[#FAFAFA] dark:bg-[#0F1115] text-[#1C1C1C] dark:text-slate-100">
        <SiteChrome>{children}</SiteChrome>
      </body>
    </html>
  );
}
