'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ShieldCheck, Lock, Mail, KeyRound, Eye, EyeOff, ArrowRight, AlertCircle, CheckCircle2 } from 'lucide-react';

function sanitizeNextPath(raw: string | null): string {
  if (!raw || !raw.startsWith('/admin') || raw.startsWith('//')) {
    return '/admin/console';
  }
  return raw;
}

function AdminLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = sanitizeNextPath(searchParams.get('next'));

  const [mode, setMode] = useState<'password' | 'otp'>('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState('');
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const handleSendOtp = async () => {
    setError('');
    setInfo('');
    const trimmed = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setError('Enter a valid administrator email address.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/otp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: trimmed, purpose: 'admin_login' }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error || 'Could not send admin verification code.');
        return;
      }
      setOtpSent(true);
      setInfo(json.message || 'Verification code sent to your admin email.');
      if (json.test_otp) setDevOtpHint(String(json.test_otp));
    } catch {
      setError('Network error while sending verification code.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');

    const trimmedEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Enter a valid administrator email address.');
      return;
    }
    if (mode === 'password' && !password) {
      setError('Enter your administrator password.');
      return;
    }
    if (mode === 'otp' && !/^\d{6}$/.test(otp.trim())) {
      setError('Enter the 6-digit verification code sent to your email.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/admin/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          email: trimmedEmail,
          ...(mode === 'password' ? { password } : { otp: otp.trim() }),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error || 'Administrator authentication failed.');
        return;
      }
      router.replace(nextPath);
      router.refresh();
    } catch {
      setError('Network error during administrator sign-in.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFAFA] dark:bg-[#0F1115] text-[#1C1C1C] dark:text-slate-100 flex flex-col justify-between">
      <header className="border-b border-gray-200/80 dark:border-gray-800 bg-white/80 dark:bg-[#14171D]/85 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/?preview=home" className="flex items-center gap-2.5 group">
            <img src="/brand/logo.png" alt="Thali Logo" className="w-8 h-8 object-contain" />
            <div className="flex flex-col leading-none">
              <span className="text-xl font-black tracking-tight text-[#1C1C1C] dark:text-white">thali</span>
              <span className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#E23744]">Admin Gateway</span>
            </div>
          </Link>
          <div className="flex items-center gap-3 text-xs font-semibold text-gray-500 dark:text-gray-400">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
              <ShieldCheck className="w-3.5 h-3.5" />
              Isolated Session Gate
            </span>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-md bg-white dark:bg-[#171A21] rounded-3xl border border-gray-200 dark:border-gray-800 shadow-[0_24px_60px_-20px_rgba(17,24,39,0.14)] overflow-hidden thali-page-enter">
          <div className="relative h-24 w-full overflow-hidden bg-[#14171D]">
            <img
              src="/brand/workspace-partner-banner.jpg"
              alt="Thali Operations Console"
              className="w-full h-full object-cover object-center opacity-85"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#14171D] via-black/45 to-transparent" />
            <div className="absolute left-6 bottom-3 flex items-center gap-2 text-white">
              <ShieldCheck className="w-4 h-4 text-[#E23744]" />
              <span className="text-xs font-extrabold uppercase tracking-[0.16em]">Operations Command</span>
            </div>
          </div>
          <div className="p-6 sm:p-8">
          <div className="flex items-center gap-3 mb-5">
            <div className="w-11 h-11 rounded-2xl bg-[#FFF0F0] dark:bg-[#E23744]/15 text-[#E23744] flex items-center justify-center border border-[#E23744]/20">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-[#1C1C1C] dark:text-white">
                Admin Console Sign In
              </h1>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                Explicit administrator verification required
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200/80 dark:border-amber-800/60 px-3.5 py-2.5 mb-5 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
            Partner and Customer browser sessions cannot open <code className="font-mono font-bold">/admin/console</code> directly. Authenticate here to unlock the operations console.
          </div>

          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-gray-100 dark:bg-[#101318] border border-gray-200/70 dark:border-gray-800 mb-5">
            <button
              type="button"
              onClick={() => {
                setMode('password');
                setError('');
              }}
              className={`py-2 rounded-lg text-xs font-bold transition-all ${
                mode === 'password'
                  ? 'bg-white dark:bg-[#1E222B] text-[#1C1C1C] dark:text-white shadow-sm'
                  : 'text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
              }`}
            >
              Password Login
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('otp');
                setError('');
              }}
              className={`py-2 rounded-lg text-xs font-bold transition-all ${
                mode === 'otp'
                  ? 'bg-white dark:bg-[#1E222B] text-[#1C1C1C] dark:text-white shadow-sm'
                  : 'text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
              }`}
            >
              Email OTP Login
            </button>
          </div>

          {error ? (
            <div className="mb-4 flex items-start gap-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/70 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:text-red-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          ) : null}

          {info ? (
            <div className="mb-4 flex items-start gap-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 px-3.5 py-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <span>{info}</span>
                {devOtpHint ? (
                  <p className="mt-1 font-mono font-bold">Dev OTP: {devOtpHint}</p>
                ) : null}
              </div>
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
                Administrator Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@thali.store"
                  className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#111318] text-sm font-medium text-[#1C1C1C] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#E23744]/30 focus:border-[#E23744] transition"
                />
              </div>
            </div>

            {mode === 'password' ? (
              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter administrator password"
                    className="w-full pl-10 pr-11 py-3 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#111318] text-sm font-medium text-[#1C1C1C] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#E23744]/30 focus:border-[#E23744] transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 p-1"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-xs font-bold text-gray-700 dark:text-gray-300">
                    6-Digit Admin Code
                  </label>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleSendOtp}
                    className="text-xs font-bold text-[#E23744] hover:text-[#C2212D] disabled:opacity-50"
                  >
                    {otpSent ? 'Resend Code' : 'Send Code'}
                  </button>
                </div>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="6-digit OTP"
                  className="w-full px-4 py-3 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#111318] text-center tracking-[0.35em] font-mono text-base font-extrabold text-[#1C1C1C] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#E23744]/30 focus:border-[#E23744] transition"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 rounded-xl bg-[#E23744] hover:bg-[#C2212D] disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-[#E23744]/20 transition"
            >
              <span>{loading ? 'Verifying Access...' : 'Unlock Admin Console'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-gray-100 dark:border-gray-800 flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
            <Link href="/?preview=home" className="font-semibold hover:text-[#1C1C1C] dark:hover:text-white transition">
              Back to Thali Home
            </Link>
            <Link href="/partner/login" className="font-semibold text-[#E23744] hover:underline">
              Mess Partner Login
            </Link>
          </div>
          </div>
        </div>
      </main>

      <footer className="py-5 text-center text-xs text-gray-500 dark:text-gray-400">
        Thali Operations Command · Session expires after 4 hours of inactivity
      </footer>
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#FAFAFA] dark:bg-[#0F1115]" />}>
      <AdminLoginForm />
    </Suspense>
  );
}
