'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowLeft, ArrowRight, CheckCircle2, Mail } from 'lucide-react';
import { APP_CONFIG } from '@/lib/config';
import { createClient } from '@/lib/supabase/client';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess(false);

    try {
      const supabase = createClient();
      const origin = typeof window !== 'undefined' ? window.location.origin : 'https://www.thali.store';
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${origin}/auth/reset-password`,
      });

      if (resetError) throw resetError;
      setSuccess(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to send recovery email. Please check your address or contact support@thali.store.'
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
            <h1 className="text-2xl font-extrabold text-[#1C1C1C] dark:text-white tracking-tight">Reset Password</h1>
            <p className="text-xs font-bold text-[#E23744] mt-0.5">{APP_CONFIG.tagline}</p>
          </div>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Enter your registered email address and we will send you a password reset link.
          </p>
        </div>

        {success ? (
          <div role="status" className="space-y-4">
            <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 p-4 text-emerald-950 dark:text-emerald-200 flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div className="text-xs leading-5">
                <p className="font-bold">Recovery email sent!</p>
                <p className="mt-1">
                  We sent a secure password reset link to <strong>{email}</strong>. Please check your inbox and spam folder.
                </p>
              </div>
            </div>
            <Link
              href="/auth/login"
              className="w-full py-3 bg-[#1C1C1C] dark:bg-white dark:text-[#1C1C1C] hover:opacity-90 text-white font-bold text-xs rounded-xl shadow-sm transition flex items-center justify-center space-x-1.5"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Sign In</span>
            </Link>
          </div>
        ) : (
          <form onSubmit={handleReset} className="space-y-4 text-xs">
            <div className="space-y-1.5">
              <label htmlFor="recovery-email" className="font-bold text-gray-700 dark:text-gray-300 block">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-gray-400 absolute left-3.5 top-3" />
                <input
                  id="recovery-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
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
              <span>{loading ? 'Sending link...' : 'Send Recovery Link'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <div className="text-center pt-2">
              <Link
                href="/auth/login"
                className="text-xs font-bold text-[#E23744] hover:underline underline-offset-2"
              >
                Remember your password? Sign In
              </Link>
            </div>
          </form>
        )}
      </div>
    </main>
  );
}
