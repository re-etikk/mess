'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ShieldCheck,
  Lock,
  Mail,
  KeyRound,
  Eye,
  EyeOff,
  ArrowRight,
  ArrowLeft,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';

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

  const [step, setStep] = useState<'password' | 'verify_2fa'>('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [challengeToken, setChallengeToken] = useState('');
  const [maskedEmail, setMaskedEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setTimeout(() => setResendCooldown((v) => Math.max(0, v - 1)), 1000);
    return () => clearTimeout(t);
  }, [resendCooldown]);

  const handleStep1Password = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');

    const trimmedEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Enter a valid email address.');
      return;
    }
    if (!password) {
      setError('Enter your password.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/admin/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ step: 'password', email: trimmedEmail, password }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success || !json.requires_2fa || !json.challenge_token) {
        setError(json.error || 'Unable to verify credentials. Please try again.');
        return;
      }
      setChallengeToken(String(json.challenge_token));
      setMaskedEmail(String(json.masked_email || trimmedEmail));
      setOtp('');
      setStep('verify_2fa');
      setResendCooldown(30);
      setInfo(`Enter the 6-digit security code sent to ${json.masked_email || trimmedEmail}.`);
    } catch {
      setError('Network error. Please check your connection and retry.');
    } finally {
      setLoading(false);
    }
  };

  const handleStep2Verify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');

    if (!/^\d{6}$/.test(otp.trim())) {
      setError('Enter the 6-digit verification code.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/admin/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          step: 'verify_2fa',
          challenge_token: challengeToken,
          otp: otp.trim(),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setError(json.error || 'Verification failed. Please try again.');
        return;
      }
      router.replace(nextPath);
      router.refresh();
    } catch {
      setError('Network error. Please try again shortly.');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (loading || resendCooldown > 0 || !challengeToken) return;
    setError('');
    setInfo('');
    setLoading(true);
    try {
      const res = await fetch('/api/admin/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ step: 'resend_2fa', challenge_token: challengeToken }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setError(json.error || 'Could not resend code. Please sign in again.');
        return;
      }
      setResendCooldown(30);
      setInfo(`New security code sent to ${maskedEmail || email}.`);
    } catch {
      setError('Network error. Please try again shortly.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFAFA] dark:bg-[#0F1115] text-[#1C1C1C] dark:text-slate-100 flex flex-col justify-between">
      <header className="border-b border-gray-200/80 dark:border-gray-800 bg-white/85 dark:bg-[#14171D]/85 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/?preview=home" className="flex items-center gap-2.5 group">
            <img src="/brand/logo.png" alt="Thali Logo" className="w-8 h-8 object-contain" />
            <div className="flex flex-col leading-none">
              <span className="text-xl font-black tracking-tight text-[#1C1C1C] dark:text-white">thali</span>
              <span className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#E23744]">Admin Gateway</span>
            </div>
          </Link>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20 text-xs font-bold">
            <ShieldCheck className="w-3.5 h-3.5" />
            2-Step Protected
          </span>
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
            <div className="absolute left-6 right-6 bottom-3 flex items-center justify-between text-white">
              <span className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.16em]">
                <ShieldCheck className="w-4 h-4 text-[#E23744]" />
                Operations Command
              </span>
              <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold">
                {step === 'password' ? 'Step 1 of 2' : 'Step 2 of 2'}
              </span>
            </div>
          </div>

          <div className="p-6 sm:p-8">
            <div className="flex items-center gap-3 mb-5">
              <div className="w-11 h-11 rounded-2xl bg-[#FFF0F0] dark:bg-[#E23744]/15 text-[#E23744] flex items-center justify-center border border-[#E23744]/20">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-xl font-extrabold tracking-tight text-[#1C1C1C] dark:text-white">
                  {step === 'password' ? 'Administrator Sign In' : 'Two-Step Verification'}
                </h1>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                  {step === 'password' ? 'Verify credentials to receive your 2FA code' : `Confirm 6-digit code for ${maskedEmail}`}
                </p>
              </div>
            </div>

            {error ? (
              <div role="alert" className="mb-4 flex items-start gap-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/70 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:text-red-300">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            ) : null}

            {info ? (
              <div className="mb-4 flex items-start gap-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 px-3.5 py-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{info}</span>
              </div>
            ) : null}

            {step === 'password' ? (
              <form onSubmit={handleStep1Password} className="space-y-4">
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

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 rounded-xl bg-[#E23744] hover:bg-[#C2212D] disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-[#E23744]/20 transition"
                >
                  <span>{loading ? 'Checking Credentials...' : 'Continue to 2-Step Verification'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            ) : (
              <form onSubmit={handleStep2Verify} className="space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300">
                      6-Digit Security Code
                    </label>
                    <button
                      type="button"
                      disabled={loading || resendCooldown > 0}
                      onClick={handleResend}
                      className="text-xs font-bold text-[#E23744] hover:text-[#C2212D] disabled:opacity-50"
                    >
                      {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend Code'}
                    </button>
                  </div>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    autoFocus
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="••••••"
                    className="w-full px-4 py-3.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#111318] text-center tracking-[0.42em] font-mono text-lg font-black text-[#1C1C1C] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#E23744]/30 focus:border-[#E23744] transition"
                  />
                </div>

                <div className="flex gap-2.5">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => {
                      setStep('password');
                      setChallengeToken('');
                      setOtp('');
                      setError('');
                      setInfo('');
                    }}
                    className="px-4 py-3.5 rounded-xl border border-gray-300 dark:border-gray-700 text-xs font-bold text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-[#1E222B] inline-flex items-center gap-1.5"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" /> Back
                  </button>
                  <button
                    type="submit"
                    disabled={loading || otp.trim().length !== 6}
                    className="flex-1 py-3.5 rounded-xl bg-[#E23744] hover:bg-[#C2212D] disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-[#E23744]/20 transition"
                  >
                    <span>{loading ? 'Unlocking...' : 'Verify & Unlock Console'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </form>
            )}

            <div className="mt-6 pt-5 border-t border-gray-100 dark:border-gray-800 flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
              <Link href="/?preview=home" className="font-semibold hover:text-[#1C1C1C] dark:hover:text-white transition">
                Back to Thali Home
              </Link>
              <Link href="/partner/login" className="font-semibold text-[#E23744] hover:underline">
                Partner Login
              </Link>
            </div>
          </div>
        </div>
      </main>

      <footer className="py-5 text-center text-xs text-gray-500 dark:text-gray-400">
        Thali Operations Command · Protected by Mandatory 2-Step Verification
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
