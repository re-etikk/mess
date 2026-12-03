'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { ArrowRight, CheckCircle2, Lock } from 'lucide-react';
import { APP_CONFIG } from '@/lib/config';
import { createClient } from '@/lib/supabase/client';

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const supabase = createClient();
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw updateError;
      setSuccess(true);
      setTimeout(() => {
        router.push('/customer/dashboard');
      }, 2000);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to update password. Recovery link may have expired.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex-1 flex items-center justify-center p-4 bg-[#FAFAFA] dark:bg-[#0F1115]">
      <div className="max-w-md w-full bg-white dark:bg-[#171A21] rounded-2xl border border-gray-200 dark:border-gray-800 p-8 shadow-sm space-y-6">
        <div className="text-center space-y-3">
          <div className="flex justify-center">
            <Image
              src="/brand/logo.png"
              alt={APP_CONFIG.brandName}
              width={64}
              height={64}
              className="h-14 w-auto object-contain rounded-xl"
            />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-[#1C1C1C] dark:text-white tracking-tight">Set New Password</h1>
            <p className="text-xs font-bold text-[#E23744] mt-0.5">{APP_CONFIG.tagline}</p>
          </div>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Enter your new password below to secure your account.
          </p>
        </div>

        {success ? (
          <div role="status" className="space-y-4">
            <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 p-4 text-emerald-950 dark:text-emerald-200 flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div className="text-xs leading-5">
                <p className="font-bold">Password updated successfully!</p>
                <p className="mt-1">Redirecting you to your account dashboard…</p>
              </div>
            </div>
            <Link
              href="/customer/dashboard"
              className="w-full py-3 bg-[#E23744] hover:bg-[#C2212D] text-white font-bold text-xs rounded-xl shadow-sm transition flex items-center justify-center space-x-1.5"
            >
              <span>Go to Dashboard</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ) : (
          <form onSubmit={handleUpdate} className="space-y-4 text-xs">
            <div className="space-y-1.5">
              <label htmlFor="new-password" className="font-bold text-gray-700 dark:text-gray-300 block">
                New Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-gray-400 absolute left-3.5 top-3" />
                <input
                  id="new-password"
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  required
                  className="w-full bg-gray-50 dark:bg-[#101318] border border-gray-300 dark:border-gray-700 rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-[#1C1C1C] dark:text-white focus:outline-none focus:border-[#E23744]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="confirm-password" className="font-bold text-gray-700 dark:text-gray-300 block">
                Confirm New Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-gray-400 absolute left-3.5 top-3" />
                <input
                  id="confirm-password"
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  required
                  className="w-full bg-gray-50 dark:bg-[#101318] border border-gray-300 dark:border-gray-700 rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-[#1C1C1C] dark:text-white focus:outline-none focus:border-[#E23744]"
                />
              </div>
            </div>

            {error && (
              <p role="alert" className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 p-3 text-red-700 dark:text-red-300 text-xs">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-[#E23744] hover:bg-[#C2212D] disabled:opacity-60 text-white font-bold text-xs rounded-xl shadow-sm transition flex items-center justify-center space-x-1.5"
            >
              <span>{loading ? 'Saving...' : 'Update Password'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
