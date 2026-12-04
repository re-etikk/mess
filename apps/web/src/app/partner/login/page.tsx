'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Eye, EyeOff, Lock, Mail, Store } from 'lucide-react';

export default function PartnerLoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<'password' | 'otp'>('otp');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [devOtpHint, setDevOtpHint] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const m = new URLSearchParams(window.location.search).get('mode');
      if (m === 'register') {
        router.replace('/provider/portal?register=1');
        return;
      }
    }
    let active = true;
    async function checkSession() {
      try {
        const response = await fetch('/api/provider/session', { cache: 'no-store' });
        const payload = await response.json().catch(() => ({}));
        if (active && payload.authenticated && payload.session?.providerId) {
          router.replace('/provider/portal');
          router.refresh();
        }
      } catch {}
    }
    void checkSession();
    return () => {
      active = false;
    };
  }, [router]);

  async function sendOtp(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setDevOtpHint('');
    try {
      const res = await fetch('/api/auth/otp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: email.trim(), purpose: 'login' }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok || !payload.success) {
        setError(payload.error || 'Could not send verification code. Try again shortly.');
        return;
      }
      setOtpSent(true);
      if (payload.test_otp) setDevOtpHint(String(payload.test_otp));
    } catch {
      setError('Network error. Try again shortly.');
    } finally {
      setBusy(false);
    }
  }

  async function verifyOtp(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/auth/otp/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: email.trim(),
          otp_code: otp.trim(),
          purpose: 'login',
          role: 'provider',
        }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok || !payload.success) {
        setError(payload.error || 'Invalid verification code.');
        return;
      }
      router.replace('/provider/portal');
      router.refresh();
    } catch {
      setError('Network error. Try again shortly.');
    } finally {
      setBusy(false);
    }
  }

  async function handlePasswordSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password, role: 'provider' }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload.success) {
        setError(payload.error || 'Unable to sign in. Check credentials and retry.');
      } else {
        router.replace('/provider/portal');
        router.refresh();
      }
    } catch {
      setError('Network error. Try again shortly.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-[#FAFAFA] dark:bg-[#0F1115] px-4 py-8 sm:py-12 flex items-center justify-center">
      <div className="w-full max-w-4xl grid lg:grid-cols-12 overflow-hidden rounded-3xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#171A21] shadow-xl">
        <div className="lg:col-span-5 relative min-h-[210px] lg:min-h-[520px] bg-[#14171D]">
          <img
            src="/brand/auth-partner-3d.jpg"
            alt="Thali Kitchen Partner console"
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-black/20" />
          <div className="relative z-10 h-full flex flex-col justify-between p-7 text-white">
            <Link href="/" className="inline-flex items-center gap-2.5 w-fit">
              <img
                src="/brand/logo.png"
                alt="Thali"
                className="h-9 w-9 rounded-xl bg-white p-1 object-contain"
              />
              <span className="text-xl font-black tracking-tight">Thali Partner</span>
            </Link>
            <div className="space-y-2.5">
              <h2 className="text-2xl font-black leading-tight tracking-tight">
                Your entire mess in one dashboard.
              </h2>
              <p className="text-xs text-slate-200/90 leading-relaxed">
                Menus, daily counter QR, prep counts, riders, and payouts.
              </p>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold">
                <Store size={13} className="text-amber-300" />
                Verified Partner Workspace
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 p-6 sm:p-9 flex flex-col justify-center space-y-5">
          <div className="space-y-1">
            <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">
              Partner Sign In
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Sign in to manage orders, menus, and settlements.
            </p>
          </div>

          <div className="grid grid-cols-2 rounded-xl bg-slate-100 dark:bg-[#101318] p-1 border border-slate-200 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => {
                setMode('otp');
                setOtpSent(false);
                setError('');
              }}
              className={`rounded-lg py-2 text-xs font-bold transition ${
                mode === 'otp'
                  ? 'bg-white dark:bg-[#171A21] text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Email Code (OTP)
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('password');
                setOtpSent(false);
                setError('');
              }}
              className={`rounded-lg py-2 text-xs font-bold transition ${
                mode === 'password'
                  ? 'bg-white dark:bg-[#171A21] text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Password
            </button>
          </div>

          {error && (
            <p role="alert" className="rounded-xl border border-red-200 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:text-red-300">
              {error}
            </p>
          )}

          {mode === 'password' ? (
            <form onSubmit={handlePasswordSubmit} className="space-y-4 text-xs">
              <div className="space-y-1.5">
                <label htmlFor="partner-email" className="font-bold text-slate-700 dark:text-slate-300 block">
                  Partner Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="partner-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="owner@kitchen.com"
                    className="w-full rounded-xl border border-slate-300 dark:border-zinc-700 bg-slate-50 dark:bg-[#101318] pl-9 pr-3 py-2.5 text-sm text-slate-900 dark:text-white focus:border-[#E23744] focus:outline-none"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="partner-password" className="font-bold text-slate-700 dark:text-slate-300">
                    Password
                  </label>
                  <Link href="/auth/forgot-password" className="font-bold text-[#E23744] hover:underline">
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="partner-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full rounded-xl border border-slate-300 dark:border-zinc-700 bg-slate-50 dark:bg-[#101318] pl-9 pr-10 py-2.5 text-sm text-slate-900 dark:text-white focus:border-[#E23744] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>
              <button
                disabled={busy}
                className="w-full min-h-11 rounded-xl bg-[#E23744] hover:bg-[#C2212D] disabled:opacity-60 text-white font-bold text-sm transition flex items-center justify-center gap-2 shadow-sm"
              >
                <span>{busy ? 'Signing in...' : 'Sign In'}</span>
                <ArrowRight size={16} />
              </button>
            </form>
          ) : !otpSent ? (
            <form onSubmit={sendOtp} className="space-y-4 text-xs">
              <div className="space-y-1.5">
                <label htmlFor="partner-otp-email" className="font-bold text-slate-700 dark:text-slate-300 block">
                  Registered Kitchen Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="partner-otp-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="owner@kitchen.com"
                    className="w-full rounded-xl border border-slate-300 dark:border-zinc-700 bg-slate-50 dark:bg-[#101318] pl-9 pr-3 py-2.5 text-sm text-slate-900 dark:text-white focus:border-[#E23744] focus:outline-none"
                  />
                </div>
              </div>
              <button
                disabled={busy}
                className="w-full min-h-11 rounded-xl bg-[#E23744] hover:bg-[#C2212D] disabled:opacity-60 text-white font-bold text-sm transition flex items-center justify-center gap-2 shadow-sm"
              >
                <span>{busy ? 'Sending code...' : 'Send Verification Code'}</span>
                <ArrowRight size={16} />
              </button>
            </form>
          ) : (
            <form onSubmit={verifyOtp} className="space-y-4 text-xs">
              <p className="text-slate-600 dark:text-slate-400">
                Code sent to <strong>{email}</strong>
              </p>
              {devOtpHint && (
                <p className="rounded-lg bg-amber-50 dark:bg-amber-950/40 px-3 py-2 font-bold text-amber-800 dark:text-amber-300">
                  Test Code: {devOtpHint}
                </p>
              )}
              <input
                type="text"
                maxLength={6}
                required
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                className="w-full rounded-xl border border-slate-300 dark:border-zinc-700 bg-slate-50 dark:bg-[#101318] px-4 py-3 text-center text-lg font-black tracking-[0.45em] text-slate-900 dark:text-white focus:border-[#E23744] focus:outline-none"
                placeholder="123456"
              />
              <button
                disabled={busy || otp.length < 6}
                className="w-full min-h-11 rounded-xl bg-[#E23744] hover:bg-[#C2212D] disabled:opacity-60 text-white font-bold text-sm transition flex items-center justify-center gap-2"
              >
                <span>{busy ? 'Verifying...' : 'Verify & Open Dashboard'}</span>
                <ArrowRight size={16} />
              </button>
              <button
                type="button"
                onClick={() => setOtpSent(false)}
                className="w-full text-center font-bold text-slate-500 hover:underline"
              >
                Change email or resend code
              </button>
            </form>
          )}

          <div className="pt-3 border-t border-slate-100 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>
              New kitchen?{' '}
              <Link className="font-bold text-[#E23744] hover:underline" href="/provider/portal?register=1">
                Register Kitchen (4 Steps)
              </Link>
            </span>
            <Link href="/auth/login" className="font-semibold text-slate-700 dark:text-slate-200 hover:text-[#E23744]">
              Diner Login →
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
