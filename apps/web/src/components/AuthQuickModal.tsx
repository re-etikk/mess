'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { X, Mail, Lock, ArrowRight, Store, UtensilsCrossed, Eye, EyeOff } from 'lucide-react';

interface AuthQuickModalProps {
  open: boolean;
  initialTab?: 'customer' | 'partner';
  onClose: () => void;
}

export default function AuthQuickModal({ open, initialTab = 'customer', onClose }: AuthQuickModalProps) {
  const router = useRouter();
  const [tab, setTab] = useState<'customer' | 'partner'>(initialTab);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  React.useEffect(() => {
    setTab(initialTab);
    setError('');
  }, [initialTab, open]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          password,
          role: tab === 'partner' ? 'provider' : 'customer',
          portal: tab === 'partner' ? 'provider' : 'customer',
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setError(json.error || 'Invalid email or password.');
        return;
      }
      onClose();
      router.push(tab === 'partner' ? '/provider/portal' : '/customer/dashboard');
      router.refresh();
    } catch {
      setError('Network error while signing in. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#171A21] border border-gray-200 dark:border-gray-800 overflow-hidden shadow-2xl relative animate-in fade-in zoom-in-95 duration-150">
        <div className="relative h-28 w-full overflow-hidden bg-[#14171D]">
          <img
            src={tab === 'partner' ? '/brand/auth-partner-3d.jpg' : '/brand/auth-customer-3d.jpg'}
            alt={tab === 'partner' ? 'Thali Partner Kitchen' : 'Thali Fresh Meals'}
            className="w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
          <div className="absolute left-5 bottom-3 flex items-center gap-2">
            <img src="/brand/logo.png" alt="Thali" className="w-7 h-7 object-contain bg-white rounded-lg p-0.5" />
            <span className="text-lg font-black tracking-tight text-white">thali</span>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close sign in dialog"
          className="absolute right-3.5 top-3.5 w-8 h-8 rounded-full flex items-center justify-center bg-black/45 text-white hover:bg-black/70 transition z-10"
        >
          <X className="w-4 h-4" />
        </button>
        <div className="p-6 sm:p-7">

        <h2 className="text-2xl font-extrabold text-[#1C1C1C] dark:text-white">
          {tab === 'partner' ? 'Partner Kitchen Login' : 'Diner Sign In'}
        </h2>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1 mb-5">
          {tab === 'partner'
            ? 'Manage daily menus, QR check-ins, plans, and subscriber chats.'
            : 'Access your active meal passes, QR scanner, and nearby tiffins.'}
        </p>

        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-gray-100 dark:bg-[#101318] border border-gray-200 dark:border-gray-800 mb-5">
          <button
            type="button"
            onClick={() => {
              setTab('customer');
              setError('');
            }}
            className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-bold transition ${
              tab === 'customer'
                ? 'bg-white dark:bg-[#1E222B] text-[#1C1C1C] dark:text-white shadow-sm'
                : 'text-gray-500 dark:text-gray-400'
            }`}
          >
            <UtensilsCrossed className="w-3.5 h-3.5" />
            Customer
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('partner');
              setError('');
            }}
            className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-bold transition ${
              tab === 'partner'
                ? 'bg-white dark:bg-[#1E222B] text-[#1C1C1C] dark:text-white shadow-sm'
                : 'text-gray-500 dark:text-gray-400'
            }`}
          >
            <Store className="w-3.5 h-3.5" />
            Mess Partner
          </button>
        </div>

        {error ? (
          <div className="mb-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/70 px-3.5 py-2.5 text-xs font-semibold text-red-700 dark:text-red-300">
            {error}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">Email Address</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#101318] text-sm text-[#1C1C1C] dark:text-white focus:outline-none focus:border-[#E23744] focus:ring-2 focus:ring-[#E23744]/20"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold text-gray-700 dark:text-gray-300">Password</label>
              <Link
                href="/auth/forgot-password"
                onClick={onClose}
                className="text-xs font-semibold text-[#E23744] hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type={showPwd ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full pl-10 pr-10 py-3 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#101318] text-sm text-[#1C1C1C] dark:text-white focus:outline-none focus:border-[#E23744] focus:ring-2 focus:ring-[#E23744]/20"
              />
              <button
                type="button"
                onClick={() => setShowPwd((v) => !v)}
                aria-label="Toggle password visibility"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
              >
                {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 rounded-xl bg-[#E23744] hover:bg-[#C2212D] disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-[#E23744]/20 transition"
          >
            <span>{loading ? 'Signing in...' : tab === 'partner' ? 'Continue to Partner Portal' : 'Sign In'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="mt-5 pt-4 border-t border-gray-100 dark:border-gray-800 flex flex-wrap items-center justify-between gap-2 text-xs text-gray-500 dark:text-gray-400">
          {tab === 'partner' ? (
            <>
              <span>New mess kitchen?</span>
              <Link href="/partner/login?mode=register" onClick={onClose} className="font-bold text-[#E23744] hover:underline">
                Register your kitchen →
              </Link>
            </>
          ) : (
            <>
              <span>Prefer phone/OTP or new user?</span>
              <div className="flex items-center gap-3">
                <Link href="/auth/login" onClick={onClose} className="font-bold text-gray-700 dark:text-gray-200 hover:underline">
                  Full Sign In
                </Link>
                <Link href="/auth/register" onClick={onClose} className="font-bold text-[#E23744] hover:underline">
                  Create Account
                </Link>
              </div>
            </>
          )}
        </div>
        </div>
      </div>
    </div>
  );
}
