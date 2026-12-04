'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { KeyRound, Mail } from 'lucide-react';

export default function PartnerLoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<'password' | 'otp'>('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState('');
  const [devOtpHint, setDevOtpHint] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submitPassword(event: FormEvent) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const supabase = createClient();
      const { error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (authError) throw authError;
      const response = await fetch('/api/provider/session', { cache: 'no-store' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not verify partner access.');
      router.replace('/provider/portal');
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Sign in failed. Check your details and try again.');
    } finally {
      setBusy(false);
    }
  }

  async function sendOtp(event: FormEvent) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await fetch('/api/auth/otp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: email.trim(), purpose: 'signin' }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Could not send OTP.');
      setOtpSent(true);
      if (data.test_otp) setDevOtpHint(String(data.test_otp));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not send OTP.');
    } finally {
      setBusy(false);
    }
  }

  async function verifyOtp(event: FormEvent) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await fetch('/api/auth/otp/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: email.trim(),
          otp: otp.trim(),
          create_session: true,
          role: 'provider',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Invalid OTP.');
      router.replace('/provider/portal');
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'OTP verification failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-[84vh] max-w-5xl items-center px-5 py-10">
      <div className="w-full grid grid-cols-1 lg:grid-cols-2 rounded-3xl overflow-hidden border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#171A21] shadow-[0_24px_60px_-20px_rgba(17,24,39,0.16)] thali-page-enter">
        <div className="relative min-h-[250px] lg:min-h-[520px] bg-[#14171D] flex flex-col justify-end p-7 text-white overflow-hidden">
          <img
            src="/brand/auth-partner-3d.jpg"
            alt="Thali Kitchen Partner Command"
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 to-black/20" />
          <div className="relative z-10 space-y-2.5">
            <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#E23744] text-white text-[11px] font-extrabold uppercase tracking-wider">
              0% Launch Commission · Month 1
            </span>
            <h2 className="text-2xl sm:text-3xl font-black leading-tight tracking-tight">
              Run your mess on autopilot with live slot demand &amp; instant QR.
            </h2>
            <p className="text-xs sm:text-sm text-white/85 leading-relaxed">
              Accept single-meal orders, monthly passes, counter cash approvals, and settlement payouts in one partner workspace.
            </p>
          </div>
        </div>

      <section className="w-full p-7 sm:p-10 flex flex-col justify-center">
        <p className="text-xs font-bold uppercase tracking-widest text-[#E23744]">Thali Partner</p>
        <h1 className="mt-2 text-2xl font-black text-slate-950 dark:text-white">Sign in to your mess portal</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Manage menus, live queue, riders, QR scans &amp; payouts from web or app.</p>

        <div className="mt-5 grid grid-cols-2 gap-2 rounded-xl bg-slate-100 dark:bg-[#101318] p-1 text-xs font-bold">
          <button
            type="button"
            onClick={() => { setMode('password'); setError(''); }}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 transition ${mode === 'password' ? 'bg-white dark:bg-[#1E222B] text-slate-950 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'}`}
          >
            <KeyRound size={14} /> Password
          </button>
          <button
            type="button"
            onClick={() => { setMode('otp'); setError(''); }}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 transition ${mode === 'otp' ? 'bg-white dark:bg-[#1E222B] text-slate-950 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'}`}
          >
            <Mail size={14} /> Email OTP
          </button>
        </div>

        {mode === 'password' ? (
          <form onSubmit={submitPassword} className="mt-5 space-y-4">
            <label className="block text-sm font-semibold text-slate-800 dark:text-slate-200">
              Email
              <input
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 block min-h-11 w-full rounded-lg border border-slate-300 dark:border-zinc-700 bg-white dark:bg-[#101318] px-3 text-slate-900 dark:text-white"
              />
            </label>
            <label className="block text-sm font-semibold text-slate-800 dark:text-slate-200">
              Password
              <input
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 block min-h-11 w-full rounded-lg border border-slate-300 dark:border-zinc-700 bg-white dark:bg-[#101318] px-3 text-slate-900 dark:text-white"
              />
            </label>
            {error && <p role="alert" className="rounded-lg bg-red-50 dark:bg-red-950/50 p-3 text-sm text-red-800 dark:text-red-300">{error}</p>}
            <button disabled={busy} className="min-h-11 w-full rounded-lg bg-[#E23744] hover:bg-[#C2212D] px-4 font-bold text-white disabled:opacity-60">
              {busy ? 'Verifying…' : 'Sign in'}
            </button>
            <div className="text-right text-xs">
              <Link href="/auth/forgot-password" className="font-semibold text-[#E23744] hover:underline">
                Forgot password?
              </Link>
            </div>
          </form>
        ) : !otpSent ? (
          <form onSubmit={sendOtp} className="mt-5 space-y-4">
            <label className="block text-sm font-semibold text-slate-800 dark:text-slate-200">
              Registered Kitchen Email
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 block min-h-11 w-full rounded-lg border border-slate-300 dark:border-zinc-700 bg-white dark:bg-[#101318] px-3 text-slate-900 dark:text-white"
                placeholder="owner@kitchen.com"
              />
            </label>
            {error && <p role="alert" className="rounded-lg bg-red-50 dark:bg-red-950/50 p-3 text-sm text-red-800 dark:text-red-300">{error}</p>}
            <button disabled={busy} className="min-h-11 w-full rounded-lg bg-[#E23744] hover:bg-[#C2212D] px-4 font-bold text-white disabled:opacity-60">
              {busy ? 'Sending code…' : 'Send 6-Digit Email OTP'}
            </button>
          </form>
        ) : (
          <form onSubmit={verifyOtp} className="mt-5 space-y-4">
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Code sent to <strong>{email}</strong>
            </p>
            {devOtpHint && <p className="rounded bg-amber-50 dark:bg-amber-950/40 p-2 text-xs text-amber-900 dark:text-amber-300">Dev OTP: {devOtpHint}</p>}
            <label className="block text-sm font-semibold text-slate-800 dark:text-slate-200">
              6-Digit Verification Code
              <input
                type="text"
                maxLength={6}
                required
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                className="mt-1 block min-h-11 w-full rounded-lg border border-slate-300 dark:border-zinc-700 bg-white dark:bg-[#101318] px-3 text-slate-900 dark:text-white tracking-[0.4em] text-center font-bold"
                placeholder="123456"
              />
            </label>
            {error && <p role="alert" className="rounded-lg bg-red-50 dark:bg-red-950/50 p-3 text-sm text-red-800 dark:text-red-300">{error}</p>}
            <button disabled={busy} className="min-h-11 w-full rounded-lg bg-[#E23744] hover:bg-[#C2212D] px-4 font-bold text-white disabled:opacity-60">
              {busy ? 'Verifying…' : 'Verify & Open Dashboard'}
            </button>
            <button type="button" onClick={() => setOtpSent(false)} className="w-full text-xs font-semibold text-slate-600 dark:text-slate-400 hover:underline">
              Change email or resend OTP
            </button>
          </form>
        )}

        <p className="mt-5 text-sm text-slate-600 dark:text-slate-400">
          New kitchen partner?{' '}
          <Link className="font-bold text-[#E23744] underline" href="/provider/portal?register=1">
            Register your mess kitchen
          </Link>
        </p>
      </section>
      </div>
    </main>
  );
}
