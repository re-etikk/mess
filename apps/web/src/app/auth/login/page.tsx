'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowRight, Eye, EyeOff, Lock, Mail, ShieldCheck } from 'lucide-react';

export default function CustomerLoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<'otp' | 'password'>('otp');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [devOtpHint, setDevOtpHint] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  function getSafeNext(): string {
    if (typeof window === 'undefined') return '/customer/dashboard';
    const nextPath = new URLSearchParams(window.location.search).get('next');
    return nextPath && nextPath.startsWith('/') && !nextPath.startsWith('//')
      ? nextPath
      : '/customer/dashboard';
  }

  async function handlePasswordLogin(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password, role: 'customer' }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.success) {
        setError(data.error || 'Unable to sign in. Check credentials and retry.');
      } else {
        router.replace(getSafeNext());
        router.refresh();
      }
    } catch {
      setError('Network error. Try again shortly.');
    } finally {
      setLoading(false);
    }
  }

  async function handleSendOtp(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setDevOtpHint('');
    setLoading(true);
    try {
      const response = await fetch('/api/auth/otp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: email.trim(), purpose: 'login' }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.success) {
        setError(data.error || 'Unable to send verification code. Try again shortly.');
      } else {
        setOtpSent(true);
        if (data.test_otp) setDevOtpHint(String(data.test_otp));
      }
    } catch {
      setError('Network error. Try again shortly.');
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const response = await fetch('/api/auth/otp/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: email.trim(),
          otp_code: otpCode.replace(/\D/g, ''),
          purpose: 'login',
          role: 'customer',
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.success) {
        setError(data.error || 'Invalid or expired verification code.');
      } else {
        router.replace(getSafeNext());
        router.refresh();
      }
    } catch {
      setError('Network error. Try again shortly.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-[#FAFAFA] dark:bg-[#0F1115] px-4 py-8 sm:py-12 flex items-center justify-center">
      <div className="w-full max-w-4xl grid lg:grid-cols-12 overflow-hidden rounded-3xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#171A21] shadow-xl">
        <div className="lg:col-span-5 relative min-h-[210px] lg:min-h-[520px] bg-[#14171D]">
          <img
            src="/brand/auth-customer-3d.jpg"
            alt="Thali fresh meal delivery"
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
              <span className="text-xl font-black tracking-tight">Thali</span>
            </Link>
            <div className="space-y-2.5">
              <h2 className="text-2xl font-black leading-tight tracking-tight">
                Fresh meals, one tap away.
              </h2>
              <p className="text-xs text-slate-200/90 leading-relaxed">
                Order single plates today, manage skips, and scan your daily counter QR.
              </p>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold">
                <ShieldCheck size={13} className="text-emerald-400" />
                Verified Kitchens
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 p-6 sm:p-9 flex flex-col justify-center space-y-6">
          <div className="space-y-1">
            <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">
              Sign in to Thali
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Access your active passes, invoices, and single-plate orders.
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
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 dark:border-red-900/50 dark:bg-red-950/40 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          {mode === 'password' ? (
            <form onSubmit={handlePasswordLogin} className="space-y-4 text-xs">
              <div className="space-y-1.5">
                <label htmlFor="cust-email" className="font-bold text-slate-700 dark:text-slate-300 block">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="cust-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full rounded-xl border border-slate-300 dark:border-zinc-700 bg-slate-50 dark:bg-[#101318] pl-9 pr-3 py-2.5 text-sm text-slate-900 dark:text-white focus:border-[#E23744] focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="cust-password" className="font-bold text-slate-700 dark:text-slate-300">
                    Password
                  </label>
                  <Link href="/auth/forgot-password" className="font-bold text-[#E23744] hover:underline">
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="cust-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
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
                type="submit"
                disabled={loading}
                className="w-full min-h-11 rounded-xl bg-[#E23744] hover:bg-[#C2212D] disabled:opacity-60 text-white font-bold text-sm transition flex items-center justify-center gap-2 shadow-sm"
              >
                <span>{loading ? 'Signing in...' : 'Sign In'}</span>
                <ArrowRight size={16} />
              </button>
            </form>
          ) : !otpSent ? (
            <form onSubmit={handleSendOtp} className="space-y-4 text-xs">
              <div className="space-y-1.5">
                <label htmlFor="cust-otp-email" className="font-bold text-slate-700 dark:text-slate-300 block">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="cust-otp-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full rounded-xl border border-slate-300 dark:border-zinc-700 bg-slate-50 dark:bg-[#101318] pl-9 pr-3 py-2.5 text-sm text-slate-900 dark:text-white focus:border-[#E23744] focus:outline-none"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-11 rounded-xl bg-[#E23744] hover:bg-[#C2212D] disabled:opacity-60 text-white font-bold text-sm transition flex items-center justify-center gap-2 shadow-sm"
              >
                <span>{loading ? 'Sending code...' : 'Send Verification Code'}</span>
                <ArrowRight size={16} />
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-4 text-xs">
              <p className="text-slate-600 dark:text-slate-400">
                Enter the 6-digit code sent to <strong>{email}</strong>.
              </p>
              {devOtpHint && (
                <p className="rounded-lg bg-amber-50 dark:bg-amber-950/40 px-3 py-2 font-bold text-amber-800 dark:text-amber-300">
                  Test Code: {devOtpHint}
                </p>
              )}
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                placeholder="123456"
                className="w-full rounded-xl border border-slate-300 dark:border-zinc-700 bg-slate-50 dark:bg-[#101318] px-4 py-3 text-center text-lg font-black tracking-[0.45em] text-slate-900 dark:text-white focus:border-[#E23744] focus:outline-none"
              />
              <button
                type="submit"
                disabled={loading || otpCode.length < 6}
                className="w-full min-h-11 rounded-xl bg-[#E23744] hover:bg-[#C2212D] disabled:opacity-60 text-white font-bold text-sm transition flex items-center justify-center gap-2"
              >
                <span>{loading ? 'Verifying...' : 'Verify & Sign In'}</span>
                <ArrowRight size={16} />
              </button>
              <button
                type="button"
                onClick={() => {
                  setOtpSent(false);
                  setOtpCode('');
                }}
                className="w-full text-center font-bold text-slate-500 hover:text-slate-800 dark:hover:text-white"
              >
                Change email address
              </button>
            </form>
          )}

          <div className="pt-3 border-t border-slate-100 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>
              New here?{' '}
              <Link href="/auth/register" className="text-[#E23744] font-bold hover:underline">
                Create Account
              </Link>
            </span>
            <Link href="/partner/login" className="font-semibold text-slate-700 dark:text-slate-200 hover:text-[#E23744]">
              Partner Portal →
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
