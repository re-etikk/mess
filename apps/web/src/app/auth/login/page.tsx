'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { APP_CONFIG } from '@/lib/config';
import { ArrowRight, Lock, Mail } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const supabase = createClient();
      const { data, error: authError } = await supabase.auth.signInWithPassword({ email, password });
      if (authError) throw authError;
      const nextPath = new URLSearchParams(window.location.search).get('next');
      const role = String(data.user?.user_metadata?.role || '').toLowerCase();
      const roleDefault =
        role === 'provider' ? '/provider/portal' : role === 'admin' ? '/admin/login' : '/customer/dashboard';
      const safeNext = nextPath && nextPath.startsWith('/') && !nextPath.startsWith('//') ? nextPath : roleDefault;
      router.replace(safeNext);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed. Check your details and try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[85vh] flex items-center justify-center p-4 sm:p-8 bg-[#FAFAFA] dark:bg-[#0F1115]">
      <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-2 rounded-3xl overflow-hidden border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#171A21] shadow-[0_24px_60px_-20px_rgba(17,24,39,0.16)] thali-page-enter">
        {/* Visual Showcase Panel */}
        <div className="relative min-h-[260px] lg:min-h-[520px] bg-[#14171D] flex flex-col justify-end p-7 text-white overflow-hidden">
          <img
            src="/brand/auth-customer-3d.jpg"
            alt="Thali Kitchen Chef & Daily Tiffins"
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 to-black/20" />
          <div className="relative z-10 space-y-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E23744] text-white text-[11px] font-extrabold uppercase tracking-wider">
              Daily Plates &amp; Flex Passes
            </span>
            <h2 className="text-2xl sm:text-3xl font-black leading-tight tracking-tight">
              Homestyle meals, zero commitment or monthly savings.
            </h2>
            <p className="text-xs sm:text-sm text-white/85 leading-relaxed">
              Order today&apos;s lunch with one tap, scan counter QR in seconds, or track skips and PDF tax invoices in your workspace.
            </p>
          </div>
        </div>

        {/* Form Panel */}
        <div className="p-7 sm:p-10 flex flex-col justify-center space-y-6">
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <Image
              src="/brand/logo.png"
              alt={APP_CONFIG.brandName}
              width={44}
              height={44}
              className="h-11 w-11 object-contain rounded-xl"
            />
            <div>
              <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">Sign In to {APP_CONFIG.brandName}</h1>
              <p className="text-xs font-semibold text-[#E23744]">{APP_CONFIG.tagline}</p>
            </div>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">Access your meals, QR attendance, single plates &amp; active passes.</p>
        </div>

        <form onSubmit={handleLogin} className="space-y-4 text-xs">
          <div className="space-y-1">
            <label className="font-semibold text-slate-700 dark:text-slate-300 block">Email Address</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full bg-slate-50 dark:bg-[#101318] border border-slate-300 dark:border-zinc-700 rounded-lg pl-9 pr-3 py-2.5 text-slate-900 dark:text-white focus:outline-none focus:border-[#E23744]"
              />
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex justify-between">
              <label className="font-semibold text-slate-700 dark:text-slate-300 block">Password</label>
              <Link href="/auth/forgot-password" className="text-[#E23744] hover:underline font-semibold underline-offset-2">Forgot password?</Link>
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full bg-slate-50 dark:bg-[#101318] border border-slate-300 dark:border-zinc-700 rounded-lg pl-9 pr-3 py-2.5 text-slate-900 dark:text-white focus:outline-none focus:border-[#E23744]"
              />
            </div>
          </div>

          {error && <p role="alert" className="rounded-md bg-red-50 dark:bg-red-950/50 p-3 text-red-700 dark:text-red-300">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-[#E23744] hover:bg-[#C2212D] disabled:opacity-60 text-white font-bold text-xs rounded-xl shadow-sm transition-colors flex items-center justify-center space-x-1.5"
          >
            <span>{loading ? 'Authenticating...' : 'Sign In Securely'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="pt-2 border-t border-slate-100 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>
            New to {APP_CONFIG.brandName}?{' '}
            <Link href="/auth/register" className="text-[#E23744] font-bold hover:underline">
              Create an Account
            </Link>
          </span>
          <Link href="/partner/login" className="font-semibold text-slate-700 dark:text-slate-200 hover:text-[#E23744]">
            Kitchen Partner Login →
          </Link>
        </div>
        </div>
      </div>
    </div>
  );
}
