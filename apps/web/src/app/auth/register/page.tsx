'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { APP_CONFIG } from '@/lib/config';
import { ArrowRight, CheckCircle2 } from 'lucide-react';

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setBusy(true);
    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, name, phone, role: 'customer' }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Registration failed. Please try again.');
      if (result.session_created) {
        router.replace('/customer/dashboard');
        router.refresh();
      } else {
        setMessage(result.message || 'Account created. Confirm your email and sign in to explore messes and order meals.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-[85vh] flex items-center justify-center p-4 sm:p-8 bg-[#FAFAFA] dark:bg-[#0F1115]">
      <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-2 rounded-3xl overflow-hidden border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#171A21] shadow-[0_24px_60px_-20px_rgba(17,24,39,0.16)] thali-page-enter">
        {/* Visual Artwork Showcase */}
        <div className="relative min-h-[260px] lg:min-h-[540px] bg-[#14171D] flex flex-col justify-end p-7 text-white overflow-hidden">
          <img
            src="/brand/onboard-discover-3d.jpg"
            alt="Homemade Daily Tiffin & Meal Subscriptions"
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 to-black/20" />
          <div className="relative z-10 space-y-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E23744] text-white text-[11px] font-extrabold uppercase tracking-wider">
              Start Eating Better Today
            </span>
            <h2 className="text-2xl sm:text-3xl font-black leading-tight tracking-tight">
              One account for single meals and monthly tiffin passes.
            </h2>
            <ul className="space-y-1.5 text-xs sm:text-sm text-white/90 pt-1">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                Order a single lunch or dinner plate with zero subscription lock-in
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                Pause or skip meals anytime and download GST-ready PDF invoices
              </li>
            </ul>
          </div>
        </div>

        {/* Form Panel */}
        <div className="p-7 sm:p-10 flex flex-col justify-center space-y-5">
          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <Image
                src="/brand/logo.png"
                alt={APP_CONFIG.brandName}
                width={44}
                height={44}
                className="h-11 w-11 object-contain rounded-xl"
              />
              <div>
                <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">Create Diner Account</h1>
                <p className="text-xs font-semibold text-[#E23744]">{APP_CONFIG.tagline}</p>
              </div>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Sign up to browse nearby verified kitchens, order single meals, or unlock flexible passes.
            </p>
          </div>

          <form onSubmit={handleRegister} className="space-y-3.5 text-xs">
            <div className="space-y-1">
              <label className="font-semibold text-slate-700 dark:text-slate-300 block">Full Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Aarav Sharma"
                className="w-full bg-slate-50 dark:bg-[#101318] border border-slate-300 dark:border-zinc-700 rounded-lg px-3 py-2.5 text-slate-900 dark:text-white focus:outline-none focus:border-[#E23744]"
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-slate-700 dark:text-slate-300 block">Mobile Phone Number</label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="w-full bg-slate-50 dark:bg-[#101318] border border-slate-300 dark:border-zinc-700 rounded-lg px-3 py-2.5 text-slate-900 dark:text-white focus:outline-none focus:border-[#E23744]"
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-slate-700 dark:text-slate-300 block">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full bg-slate-50 dark:bg-[#101318] border border-slate-300 dark:border-zinc-700 rounded-lg px-3 py-2.5 text-slate-900 dark:text-white focus:outline-none focus:border-[#E23744]"
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-slate-700 dark:text-slate-300 block">Create Password</label>
              <input
                type="password"
                minLength={8}
                autoComplete="new-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                className="w-full bg-slate-50 dark:bg-[#101318] border border-slate-300 dark:border-zinc-700 rounded-lg px-3 py-2.5 text-slate-900 dark:text-white focus:outline-none focus:border-[#E23744]"
              />
            </div>

            {error && <p role="alert" className="rounded-md bg-red-50 dark:bg-red-950/50 p-3 text-red-700 dark:text-red-300">{error}</p>}
            {message && <p role="status" className="rounded-md bg-emerald-50 dark:bg-emerald-950/50 p-3 text-emerald-800 dark:text-emerald-300">{message}</p>}

            <button
              type="submit"
              disabled={busy}
              className="w-full py-3 bg-[#E23744] hover:bg-[#C2212D] disabled:opacity-60 text-white font-bold text-xs rounded-xl shadow-sm transition-colors flex items-center justify-center space-x-1.5"
            >
              <span>{busy ? 'Creating Account...' : 'Create Diner Account'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="pt-2 border-t border-slate-100 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>
              Already have an account?{' '}
              <Link href="/auth/login" className="text-[#E23744] font-bold hover:underline">
                Sign In
              </Link>
            </span>
            <Link href="/provider/portal?register=1" className="font-semibold text-slate-700 dark:text-slate-200 hover:text-[#E23744]">
              Own a kitchen? Partner Setup →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
