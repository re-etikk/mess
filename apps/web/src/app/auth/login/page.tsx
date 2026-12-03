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
    <div className="min-h-[80vh] flex items-center justify-center p-4 bg-[#FAFAFA] dark:bg-[#0F1115]">
      <div className="max-w-md w-full bg-white dark:bg-[#171A21] rounded-2xl border border-slate-200 dark:border-zinc-800 p-8 shadow-sm space-y-6 thali-page-enter">
        <div className="text-center space-y-3">
          <div className="flex justify-center">
            <Image
              src="/brand/logo.png"
              alt={APP_CONFIG.brandName}
              width={112}
              height={56}
              className="h-14 w-auto object-contain rounded-md"
            />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">Sign In to {APP_CONFIG.brandName}</h1>
            <p className="text-xs font-semibold text-[#E23744]">{APP_CONFIG.tagline}</p>
          </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Sign in to access your Thali account</p>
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
                className="w-full bg-slate-50 dark:bg-[#101318] border border-slate-300 dark:border-zinc-700 rounded-lg pl-9 pr-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-[#E23744]"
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
                className="w-full bg-slate-50 dark:bg-[#101318] border border-slate-300 dark:border-zinc-700 rounded-lg pl-9 pr-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-[#E23744]"
              />
            </div>
          </div>

          {error && <p role="alert" className="rounded-md bg-red-50 dark:bg-red-950/50 p-3 text-red-700 dark:text-red-300">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 bg-[#E23744] hover:bg-[#C2212D] disabled:bg-slate-400 text-white font-semibold text-xs rounded-lg shadow-sm transition-colors flex items-center justify-center space-x-1.5"
          >
            <span>{loading ? 'Authenticating...' : 'Sign In Securely'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="pt-2 text-center text-xs text-slate-500">
          New to {APP_CONFIG.brandName}?{' '}
          <Link href="/auth/register" className="text-amber-700 font-semibold hover:underline">
            Create an Account
          </Link>
        </div>
      </div>
    </div>
  );
}
