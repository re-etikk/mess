'use client';

import { FormEvent, useState } from 'react';
import { Check, CheckCircle2, Copy, Search, Send } from 'lucide-react';

export default function ContactFormClient({ supportEmail = 'support@thali.store' }: { supportEmail?: string }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<'customer' | 'provider'>('customer');
  const [category, setCategory] = useState('General Inquiry');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [ticketCode, setTicketCode] = useState('');
  const [copied, setCopied] = useState(false);

  const [trackCode, setTrackCode] = useState('');
  const [trackEmail, setTrackEmail] = useState('');
  const [trackBusy, setTrackBusy] = useState(false);
  const [trackErr, setTrackErr] = useState('');
  const [trackedTicket, setTrackedTicket] = useState<any>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setTicketCode('');
    setBusy(true);
    try {
      const res = await fetch('/api/support/ticket', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim(),
          role,
          category,
          subject: subject.trim(),
          description: message.trim(),
          message: message.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Could not submit ticket.');
      const code = String(json.ticket_code || '').trim() || String(json.ticket_id || '').slice(0, 6);
      setTicketCode(code);
      setTrackCode(code);
      setTrackEmail(email.trim());
      setSubject('');
      setMessage('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to send support ticket right now.');
    } finally {
      setBusy(false);
    }
  }

  async function copyCode() {
    if (!ticketCode) return;
    try {
      await navigator.clipboard.writeText(ticketCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  }

  async function trackTicket(e: FormEvent) {
    e.preventDefault();
    const code = trackCode.replace(/\D/g, '').slice(0, 6);
    if (code.length !== 6) {
      setTrackErr('Enter your 6-digit support token (e.g. 482910).');
      return;
    }
    setTrackBusy(true);
    setTrackErr('');
    setTrackedTicket(null);
    try {
      const qs = new URLSearchParams({ ticket_code: code });
      if (trackEmail.trim()) qs.set('email', trackEmail.trim());
      const res = await fetch(`/api/support/ticket?${qs.toString()}`, { cache: 'no-store' });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success || !json.ticket) {
        throw new Error(json.error || 'No ticket matched this 6-digit token and email.');
      }
      setTrackedTicket(json.ticket);
    } catch (err: any) {
      setTrackErr(err?.message || 'Could not look up support token.');
    } finally {
      setTrackBusy(false);
    }
  }

  return (
    <div className="mt-8 space-y-6">
      <form onSubmit={submit} className="grid gap-4 rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-[#171A21] p-6 sm:p-8 shadow-sm">
        {ticketCode && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 p-4 text-sm text-emerald-900 dark:text-emerald-200">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 shrink-0" size={18} />
              <div>
                <strong>Support Token Issued: #{ticketCode}</strong>
                <p className="text-xs text-emerald-800 dark:text-emerald-300 mt-0.5">
                  Routed to Admin Console &amp; {supportEmail}. Save this 6-digit token to track your ticket status anytime.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={copyCode}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 px-3 py-1.5 text-xs font-bold text-white transition"
            >
              {copied ? <Check size={14} /> : <Copy size={14} />}
              {copied ? 'Copied' : `Copy #${ticketCode}`}
            </button>
          </div>
        )}
        {error && (
          <div className="rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/40 p-3 text-sm text-red-800 dark:text-red-200">{error}</div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-xs font-bold text-gray-700 dark:text-gray-300">
            Your Name
            <input required className="mt-1.5 block w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#101318] px-3.5 py-2.5 text-sm text-[#1C1C1C] dark:text-white focus:border-[#E23744] focus:outline-none" value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="text-xs font-bold text-gray-700 dark:text-gray-300">
            Email Address
            <input type="email" required className="mt-1.5 block w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#101318] px-3.5 py-2.5 text-sm text-[#1C1C1C] dark:text-white focus:border-[#E23744] focus:outline-none" value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label className="text-xs font-bold text-gray-700 dark:text-gray-300">
            10-Digit Phone
            <input type="tel" required className="mt-1.5 block w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#101318] px-3.5 py-2.5 text-sm text-[#1C1C1C] dark:text-white focus:border-[#E23744] focus:outline-none" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </label>
          <label className="text-xs font-bold text-gray-700 dark:text-gray-300">
            Account Type &amp; Topic
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              <select className="rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#101318] px-3 py-2.5 text-sm text-[#1C1C1C] dark:text-white focus:border-[#E23744] focus:outline-none" value={role} onChange={(e) => setRole(e.target.value as any)}>
                <option value="customer">Customer</option>
                <option value="provider">Kitchen Partner</option>
              </select>
              <select className="rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#101318] px-3 py-2.5 text-sm text-[#1C1C1C] dark:text-white focus:border-[#E23744] focus:outline-none" value={category} onChange={(e) => setCategory(e.target.value)}>
                <option value="General Inquiry">General</option>
                <option value="Order / Meal Issue">Order / Meal</option>
                <option value="Payment / Refund">Payment / Refund</option>
                <option value="Partner Onboarding">Kitchen Onboarding</option>
              </select>
            </div>
          </label>
        </div>

        <label className="text-xs font-bold text-gray-700 dark:text-gray-300">
          Subject
          <input required className="mt-1.5 block w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#101318] px-3.5 py-2.5 text-sm text-[#1C1C1C] dark:text-white focus:border-[#E23744] focus:outline-none" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Brief summary of your issue" />
        </label>

        <label className="text-xs font-bold text-gray-700 dark:text-gray-300">
          Details
          <textarea required rows={4} className="mt-1.5 block w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#101318] px-3.5 py-2.5 text-sm text-[#1C1C1C] dark:text-white focus:border-[#E23744] focus:outline-none" value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Share order reference, kitchen name, or meal details so our team can resolve quickly..." />
        </label>

        <div>
          <button type="submit" disabled={busy} className="inline-flex items-center gap-2 rounded-xl bg-[#E23744] hover:bg-[#C2212D] px-6 py-3 text-sm font-bold text-white shadow-sm disabled:opacity-60 transition">
            <Send size={15} /> {busy ? 'Submitting...' : 'Submit Ticket & Get 6-Digit Token'}
          </button>
        </div>
      </form>

      <section className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-[#171A21] p-6 shadow-sm">
        <h2 className="text-base font-extrabold text-[#1C1C1C] dark:text-white">Track Support Token Status</h2>
        <p className="mt-1 text-xs text-gray-600 dark:text-gray-400">
          Already raised a ticket? Enter your 6-digit support token and registered email to view live status and replies.
        </p>
        <form onSubmit={trackTicket} className="mt-4 flex flex-wrap gap-2.5">
          <input
            type="text"
            inputMode="numeric"
            maxLength={6}
            value={trackCode}
            onChange={(e) => setTrackCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            placeholder="6-digit token (e.g. 482910)"
            className="w-48 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#101318] px-3.5 py-2.5 text-sm font-mono font-bold text-[#1C1C1C] dark:text-white focus:border-[#E23744] focus:outline-none"
          />
          <input
            type="email"
            value={trackEmail}
            onChange={(e) => setTrackEmail(e.target.value)}
            placeholder="Email used for ticket"
            className="flex-1 min-w-[200px] rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#101318] px-3.5 py-2.5 text-sm text-[#1C1C1C] dark:text-white focus:border-[#E23744] focus:outline-none"
          />
          <button
            type="submit"
            disabled={trackBusy}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 dark:bg-white px-4 py-2.5 text-xs font-bold text-white dark:text-slate-900 hover:opacity-90 disabled:opacity-50 transition"
          >
            <Search size={14} /> {trackBusy ? 'Checking...' : 'Check Status'}
          </button>
        </form>

        {trackErr && (
          <p className="mt-3 text-xs font-semibold text-red-600 dark:text-red-400">{trackErr}</p>
        )}

        {trackedTicket && (
          <div className="mt-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-[#101318] p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xs font-extrabold text-[#E23744]">Token #{trackedTicket.ticket_code}</span>
              <span className="rounded-full bg-emerald-100 dark:bg-emerald-950 px-2.5 py-0.5 text-[11px] font-bold uppercase text-emerald-800 dark:text-emerald-300">
                {String(trackedTicket.status || 'open').replace(/_/g, ' ')}
              </span>
            </div>
            <p className="text-sm font-bold text-[#1C1C1C] dark:text-white">{trackedTicket.subject}</p>
            <p className="text-xs text-gray-600 dark:text-gray-300">{trackedTicket.description}</p>
            {trackedTicket.resolution_note && (
              <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                Resolution: {trackedTicket.resolution_note}
              </p>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
