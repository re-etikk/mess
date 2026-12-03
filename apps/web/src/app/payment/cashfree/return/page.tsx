'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { AlertCircle, CheckCircle2, Loader2, ShieldCheck } from 'lucide-react';

function CashfreeReturnContent() {
  const params = useSearchParams();
  const orderId = params.get('order_id') || '';
  const [status, setStatus] = useState<'verifying' | 'paid' | 'failed'>('verifying');
  const [message, setMessage] = useState('Verifying your payment securely with Cashfree...');
  const [details, setDetails] = useState<any>(null);

  useEffect(() => {
    if (!orderId) {
      setStatus('failed');
      setMessage('Missing payment order reference. Please check your dashboard or retry payment.');
      return;
    }

    let cancelled = false;

    async function verify() {
      try {
        const res = await fetch('/api/payments/cashfree/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ order_id: orderId }),
        });
        const data = await res.json().catch(() => ({}));
        if (cancelled) return;

        if (res.ok && data.success) {
          setStatus('paid');
          setDetails(data);
          setMessage('Payment confirmed and your meal pass is now active!');
        } else {
          setStatus('failed');
          setMessage(data.error || 'Payment could not be confirmed.');
        }
      } catch {
        if (!cancelled) {
          setStatus('failed');
          setMessage('Network error while verifying your payment. Please refresh in a moment.');
        }
      }
    }

    void verify();
    return () => {
      cancelled = true;
    };
  }, [orderId]);

  return (
    <main className="flex-1 bg-[#FAFAFA] dark:bg-[#0F1115] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-3xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-[#171A21] p-7 text-center shadow-lg space-y-5">
        {status === 'verifying' && (
          <>
            <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-[#FFF0F0] dark:bg-[#E23744]/15 text-[#E23744]">
              <Loader2 size={32} className="animate-spin" />
            </div>
            <h1 className="text-xl font-black text-[#1C1C1C] dark:text-white">Confirming Payment</h1>
            <p className="text-xs text-gray-600 dark:text-gray-400 leading-5">{message}</p>
          </>
        )}

        {status === 'paid' && (
          <>
            <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 size={36} />
            </div>
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 dark:bg-emerald-950/60 px-3 py-1 text-[11px] font-bold text-emerald-800 dark:text-emerald-300">
                <ShieldCheck size={13} /> Cashfree Verified
              </span>
              <h1 className="mt-3 text-2xl font-black text-[#1C1C1C] dark:text-white">Payment Successful!</h1>
              <p className="mt-2 text-xs text-gray-600 dark:text-gray-400 leading-5">{message}</p>
            </div>
            <div className="rounded-2xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/25 p-4 text-left text-xs space-y-2">
              <div className="flex justify-between">
                <span className="text-gray-600 dark:text-gray-400">Order ID</span>
                <span className="font-mono font-bold text-[#1C1C1C] dark:text-white">{orderId}</span>
              </div>
              {details?.amount_inr != null && (
                <div className="flex justify-between">
                  <span className="text-gray-600 dark:text-gray-400">Amount Paid</span>
                  <span className="font-black text-emerald-700 dark:text-emerald-300">₹{details.amount_inr}</span>
                </div>
              )}
              {details?.cf_payment_id && (
                <div className="flex justify-between">
                  <span className="text-gray-600 dark:text-gray-400">Payment Ref</span>
                  <span className="font-mono text-gray-800 dark:text-gray-200">{details.cf_payment_id}</span>
                </div>
              )}
            </div>
            <div className="flex flex-col gap-2.5 pt-2">
              <Link
                href="/customer/dashboard"
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#E23744] text-sm font-bold text-white hover:bg-[#C2212D] transition"
              >
                Go to My Meal Passes
              </Link>
              <Link
                href="/explore"
                className="text-xs font-bold text-gray-500 dark:text-gray-400 hover:text-[#1C1C1C] dark:hover:text-white"
              >
                Explore Messes
              </Link>
            </div>
          </>
        )}

        {status === 'failed' && (
          <>
            <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400">
              <AlertCircle size={36} />
            </div>
            <h1 className="text-xl font-black text-[#1C1C1C] dark:text-white">Payment Not Completed</h1>
            <p className="text-xs text-gray-600 dark:text-gray-400 leading-5">{message}</p>
            {orderId && (
              <p className="text-[11px] font-mono text-gray-500 dark:text-gray-400">Order: {orderId}</p>
            )}
            <div className="flex flex-col gap-2.5 pt-2">
              <Link
                href="/explore"
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#E23744] text-sm font-bold text-white hover:bg-[#C2212D] transition"
              >
                Try Again / Browse Messes
              </Link>
              <Link
                href="/customer/dashboard"
                className="text-xs font-bold text-gray-500 dark:text-gray-400 hover:text-[#1C1C1C] dark:hover:text-white"
              >
                Back to Dashboard
              </Link>
            </div>
          </>
        )}
      </div>
    </main>
  );
}

export default function CashfreeReturnPage() {
  return (
    <Suspense
      fallback={
        <main className="flex-1 bg-[#FAFAFA] dark:bg-[#0F1115] flex items-center justify-center">
          <Loader2 size={32} className="animate-spin text-[#E23744]" />
        </main>
      }
    >
      <CashfreeReturnContent />
    </Suspense>
  );
}
