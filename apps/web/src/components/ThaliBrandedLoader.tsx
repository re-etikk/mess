'use client';

import React from 'react';
import { ShieldCheck, Sparkles, Store, UtensilsCrossed } from 'lucide-react';

interface ThaliBrandedLoaderProps {
  role?: 'customer' | 'provider' | 'admin';
  title?: string;
  subtitle?: string;
  fullScreen?: boolean;
}

export default function ThaliBrandedLoader({
  role = 'provider',
  title,
  subtitle,
  fullScreen = true,
}: ThaliBrandedLoaderProps) {
  const defaultTitle =
    role === 'admin'
      ? 'Unlocking Operations Command'
      : role === 'customer'
        ? 'Preparing Your Meal Workspace'
        : 'Opening Partner Kitchen Workspace';

  const defaultSubtitle =
    role === 'admin'
      ? 'Verifying admin gate telemetry, partner approvals, and support queue...'
      : role === 'customer'
        ? 'Syncing active meal passes, today’s menu slots, and QR check-in readiness...'
        : 'Syncing live meal queue, weekly menus, counter QR codes, and settlements...';

  const RoleIcon = role === 'admin' ? ShieldCheck : role === 'customer' ? UtensilsCrossed : Store;
  const roleLabel =
    role === 'admin' ? 'Admin Console' : role === 'customer' ? 'Diner Workspace' : 'Partner Hub';

  return (
    <div
      className={`${
        fullScreen ? 'min-h-screen' : 'min-h-[60vh]'
      } w-full flex flex-col items-center justify-center p-6 bg-[#FAFAFA] dark:bg-[#0F1115] text-[#1C1C1C] dark:text-slate-100 thali-page-enter`}
      role="status"
      aria-live="polite"
    >
      <div className="w-full max-w-md rounded-3xl border border-gray-200/90 dark:border-zinc-800 bg-white dark:bg-[#171A21] p-7 shadow-[0_24px_60px_-22px_rgba(226,55,68,0.18)]">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2.5">
            <img src="/brand/logo.png" alt="Thali" className="w-9 h-9 object-contain" />
            <div className="leading-none">
              <span className="text-xl font-black tracking-tight text-[#1C1C1C] dark:text-white">thali</span>
              <span className="block text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#E23744] mt-0.5">
                {roleLabel}
              </span>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF0F0] dark:bg-[#E23744]/15 px-3 py-1 text-[11px] font-bold text-[#E23744] border border-[#E23744]/20">
            <RoleIcon size={12} />
            Live Sync
          </span>
        </div>

        <div className="flex items-center gap-4 mb-5">
          <div className="relative w-14 h-14 shrink-0 flex items-center justify-center">
            <div className="absolute inset-0 rounded-full border-[3px] border-gray-200 dark:border-zinc-800" />
            <div className="absolute inset-0 rounded-full border-[3px] border-transparent border-t-[#E23744] border-r-[#E23744] animate-spin" />
            <div className="w-9 h-9 rounded-2xl bg-[#FFF0F0] dark:bg-[#E23744]/15 flex items-center justify-center text-[#E23744]">
              <Sparkles size={17} />
            </div>
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-extrabold tracking-tight text-[#1C1C1C] dark:text-white leading-snug">
              {title || defaultTitle}
            </h2>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 leading-relaxed">
              {subtitle || defaultSubtitle}
            </p>
          </div>
        </div>

        {/* Animated Shimmer Preview Skeletons */}
        <div className="space-y-2.5 pt-2 border-t border-gray-100 dark:border-zinc-800">
          <div className="h-3 w-4/5 rounded-full bg-gray-200/80 dark:bg-zinc-800 animate-pulse" />
          <div className="grid grid-cols-3 gap-2.5 pt-1">
            <div className="h-12 rounded-xl bg-gray-100 dark:bg-zinc-800/80 animate-pulse" />
            <div className="h-12 rounded-xl bg-gray-100 dark:bg-zinc-800/80 animate-pulse" />
            <div className="h-12 rounded-xl bg-gray-100 dark:bg-zinc-800/80 animate-pulse" />
          </div>
        </div>
      </div>
    </div>
  );
}
