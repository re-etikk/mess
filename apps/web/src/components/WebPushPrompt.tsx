'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Bell, BellRing, Check } from 'lucide-react';

interface WebPushPromptProps {
  role: 'customer' | 'provider';
  providerId?: string;
}

const SEEN_WEB_ALERTS_KEY = 'thali_web_seen_alert_ids_v1';

function loadSeenAlertIds(): Set<string> {
  try {
    const raw = localStorage.getItem(SEEN_WEB_ALERTS_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown[]) : [];
    return new Set(parsed.map((x) => String(x)));
  } catch {
    return new Set();
  }
}

function saveSeenAlertIds(ids: Set<string>) {
  try {
    localStorage.setItem(SEEN_WEB_ALERTS_KEY, JSON.stringify(Array.from(ids).slice(-80)));
  } catch {}
}

export default function WebPushPrompt({ role, providerId }: WebPushPromptProps) {
  const [supported, setSupported] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission>('default');
  const [reg, setReg] = useState<ServiceWorkerRegistration | null>(null);

  const showOsNotification = useCallback(
    async (title: string, body: string, tag: string) => {
      if (typeof window === 'undefined' || !('Notification' in window)) return;
      if (Notification.permission !== 'granted') return;
      const targetUrl = role === 'provider' ? '/provider/portal' : '/customer/dashboard';
      try {
        if (reg && typeof reg.showNotification === 'function') {
          await reg.showNotification(title, {
            body,
            icon: '/brand/logo.png',
            badge: '/brand/logo.png',
            tag,
            data: { url: targetUrl },
          });
          return;
        }
        new Notification(title, { body, icon: '/brand/logo.png', tag });
      } catch {}
    },
    [reg, role]
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    setSupported(true);
    setPermission(Notification.permission);

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .register('/sw.js')
        .then((registration) => {
          setReg(registration);
        })
        .catch(() => {});
    }
  }, []);

  // Poll new offers/notifications cleanly while workspace is open & dispatch unseen OS heads-up alerts
  useEffect(() => {
    if (!supported || permission !== 'granted') return;
    let cancelled = false;

    const syncLatestAlerts = async () => {
      try {
        const audience = role === 'provider' ? 'provider' : 'customer';
        const requests: Promise<any>[] = [
          fetch(`/api/announcements?audience=${audience}`, { cache: 'no-store' })
            .then((r) => r.json())
            .catch(() => ({})),
        ];
        if (role === 'provider' && providerId) {
          requests.push(
            fetch(`/api/provider/notifications?provider_id=${encodeURIComponent(providerId)}`, {
              cache: 'no-store',
            })
              .then((r) => r.json())
              .catch(() => ({}))
          );
        } else {
          requests.push(
            fetch('/api/notifications', { cache: 'no-store' })
              .then((r) => r.json())
              .catch(() => ({}))
          );
        }

        const [annRes, notifRes] = await Promise.all(requests);
        if (cancelled) return;

        const seen = loadSeenAlertIds();
        const isFirstRun = seen.size === 0;
        let dirty = false;

        const banners: any[] = Array.isArray(annRes?.announcements) ? annRes.announcements : [];
        for (const item of banners.slice(0, 5)) {
          const id = `ann_${String(item.id || item.title || '')}`;
          if (!id || seen.has(id)) continue;
          seen.add(id);
          dirty = true;
          if (!isFirstRun) {
            const promo = item.promo_code ? ` (Use code ${item.promo_code})` : '';
            await showOsNotification(
              String(item.title || 'New Offer on Thali'),
              `${String(item.body || 'Tap to view latest kitchen offer.')}${promo}`,
              id
            );
          }
        }

        const list: any[] = Array.isArray(notifRes?.notifications) ? notifRes.notifications : [];
        for (const n of list.slice(0, 5)) {
          if (n.is_read || n.read) continue;
          const id = `notif_${String(n.id || n.title || '')}`;
          if (!id || seen.has(id)) continue;
          seen.add(id);
          dirty = true;
          if (!isFirstRun) {
            await showOsNotification(
              String(n.title || 'Thali Meal Alert'),
              String(n.message || 'Check your latest meal & pass update.'),
              id
            );
          }
        }

        if (dirty) saveSeenAlertIds(seen);
      } catch {}
    };

    void syncLatestAlerts();
    const timer = window.setInterval(syncLatestAlerts, 60_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [supported, permission, role, providerId, showOsNotification]);

  const requestAlerts = async () => {
    if (!supported) return;
    try {
      const next = await Notification.requestPermission();
      setPermission(next);
      if (next === 'granted') {
        await showOsNotification(
          'Thali Alerts Enabled',
          role === 'provider'
            ? 'You will receive live order, cash approval, and slot reminders.'
            : 'You will receive daily meal timings, offers, and delivery updates.',
          'thali-alerts-enabled'
        );
      }
    } catch {}
  };

  if (!supported || permission === 'denied') return null;

  if (permission === 'granted') {
    return (
      <span
        title="OS Meal & Offer Alerts active"
        className="hidden sm:inline-flex items-center gap-1 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-2 text-[11px] font-bold text-emerald-700 dark:text-emerald-300"
      >
        <BellRing size={13} />
        <span className="hidden lg:inline">Alerts On</span>
        <Check size={12} />
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={requestAlerts}
      className="inline-flex items-center gap-1.5 rounded-xl border border-[#E23744]/35 bg-[#FFF0F0] dark:bg-[#E23744]/15 px-3 py-2 text-xs font-bold text-[#E23744] hover:opacity-90 transition"
    >
      <Bell size={13} />
      <span className="hidden sm:inline">Enable Alerts</span>
    </button>
  );
}
