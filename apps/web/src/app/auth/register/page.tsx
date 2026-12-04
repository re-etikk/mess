'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Eye, EyeOff, Lock, Mail, Phone, ShieldCheck, User } from 'lucide-react';

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const strength = (() => {
    if (!password) return 0;
    if (password.length < 8) return 1;
    let s = 1;
    if (/[A-Z]/.test(password) && /[a-z]/.test(password)) s++;
    if (/[0-9!@#$%^&*]/.test(password)) s++;
    return s;
  })();

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');

    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), phone: phone.trim(), email: email.trim(), password }),
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload.success) {
        setError(payload.error || 'Could not create account. Check inputs and retry.');
      } else {
        setMessage('Account ready. Opening dashboard...');
        router.replace('/customer/dashboard');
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
        <div className="lg:col-span-5 relative min-h-[200px] lg:min-h-[560px] bg-[#14171D]">
          <img
            src="/brand/onboard-discover-3d.jpg"
            alt="Homemade meals ready for pickup and delivery"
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
                Eat well, every single day.
              </h2>
              <p className="text-xs text-slate-200/90 leading-relaxed">
                Start with one plate today or unlock lower per-meal pricing on passes.
              </p>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold">
                <ShieldCheck size={13} className="text-emerald-400" />
                Zero Hidden Charges
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 p-6 sm:p-9 flex flex-col justify-center space-y-5">
          <div className="space-y-1">
            <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">
              Create your account
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              One profile for single plates, passes, and invoices.
            </p>
          </div>

          <form onSubmit={onSubmit} className="space-y-3.5 text-xs">
            <div className="space-y-1">
              <label htmlFor="reg-name" className="font-bold text-slate-700 dark:text-slate-300 block">
                Full Name
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="reg-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Riya Sharma"
                  className="w-full rounded-xl border border-slate-300 dark:border-zinc-700 bg-slate-50 dark:bg-[#101318] pl-9 pr-3 py-2.5 text-sm text-slate-900 dark:text-white focus:border-[#E23744] focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="reg-phone" className="font-bold text-slate-700 dark:text-slate-300 block">
                Mobile Number
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="reg-phone"
                  type="tel"
                  required
                  maxLength={10}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                  placeholder="9876543210"
                  className="w-full rounded-xl border border-slate-300 dark:border-zinc-700 bg-slate-50 dark:bg-[#101318] pl-9 pr-3 py-2.5 text-sm text-slate-900 dark:text-white focus:border-[#E23744] focus:outline-none font-mono"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="reg-email" className="font-bold text-slate-700 dark:text-slate-300 block">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="reg-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full rounded-xl border border-slate-300 dark:border-zinc-700 bg-slate-50 dark:bg-[#101318] pl-9 pr-3 py-2.5 text-sm text-slate-900 dark:text-white focus:border-[#E23744] focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="reg-pass" className="font-bold text-slate-700 dark:text-slate-300 block">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="reg-pass"
                  type={showPassword ? 'text' : 'password'}
                  minLength={8}
                  autoComplete="new-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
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
              {strength > 0 && (
                <div className="grid grid-cols-3 gap-1.5 pt-1">
                  {[1, 2, 3].map((lvl) => (
                    <span
                      key={lvl}
                      className={`h-1 rounded-full ${
                        lvl <= strength
                          ? strength === 1
                            ? 'bg-red-500'
                            : strength === 2
                            ? 'bg-amber-500'
                            : 'bg-emerald-500'
                          : 'bg-slate-200 dark:bg-zinc-800'
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>

            {error && (
              <p role="alert" className="rounded-xl border border-red-200 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 font-medium text-red-700 dark:text-red-300">
                {error}
              </p>
            )}
            {message && (
              <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/40 px-3.5 py-2.5 font-medium text-emerald-800 dark:text-emerald-300">
                {message}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-11 rounded-xl bg-[#E23744] hover:bg-[#C2212D] disabled:opacity-60 text-white font-bold text-sm transition flex items-center justify-center gap-2 shadow-sm"
            >
              <span>{busy ? 'Creating account...' : 'Create Account'}</span>
              <ArrowRight size={16} />
            </button>
          </form>

          <div className="pt-3 border-t border-slate-100 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>
              Already joined?{' '}
              <Link href="/auth/login" className="text-[#E23744] font-bold hover:underline">
                Sign In
              </Link>
            </span>
            <Link href="/provider/portal?register=1" className="font-semibold text-slate-700 dark:text-slate-200 hover:text-[#E23744]">
              Partner Registration →
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
