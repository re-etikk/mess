'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Coins,
  CreditCard,
  MapPin,
  Minus,
  Plus,
  QrCode,
  ShieldCheck,
  Store,
  Tag,
  Truck,
  UtensilsCrossed,
} from 'lucide-react';
import { launchCashfreeWebCheckout } from '@/lib/cashfree-client';
import ThaliBrandedLoader from '@/components/ThaliBrandedLoader';

interface Plan {
  id: string;
  name: string;
  description: string;
  plan_type: 'fixed_period' | 'meal_credits' | 'daily';
  duration_days?: number;
  duration_months?: number;
  price_paise: number;
  meal_credits?: number | null;
}

interface DailySlotOption {
  slotKey: string;
  label: string;
  timeWindow: string;
  pricePaise: number;
  summary: string;
}

interface ProviderInfo {
  id: string;
  display_name: string;
  public_phone?: string;
  phone?: string;
  address_line1?: string;
  locality?: string;
  city: string;
  state?: string;
  description?: string;
  is_open_today?: boolean;
  supports_delivery?: boolean;
  supports_pickup?: boolean;
}

interface PromoSuggestion {
  code: string;
  title?: string;
  discount_percent?: number;
  flat_discount_paise?: number;
}

function JoinMessInner() {
  const params = useParams();
  const searchParams = useSearchParams();
  const providerId = (params?.id as string) || '';
  const initialMode = searchParams.get('mode') === 'daily' ? 'daily' : 'plan';
  const initialSlotParam = (searchParams.get('slot') || 'lunch').toLowerCase();

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [orderMode, setOrderMode] = useState<'plan' | 'daily'>(initialMode);
  const [provider, setProvider] = useState<ProviderInfo | null>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [selectedPlanId, setSelectedPlanId] = useState<string>('');
  const [dailySlots, setDailySlots] = useState<DailySlotOption[]>([]);
  const [selectedSlotKey, setSelectedSlotKey] = useState<string>(initialSlotParam);
  const [dailyQty, setDailyQty] = useState<number>(1);
  const [deliveryAddress, setDeliveryAddress] = useState<string>('');

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [paymentMode, setPaymentMode] = useState<'cashfree' | 'counter_cash'>('cashfree');
  const [fulfillmentMode, setFulfillmentMode] = useState<'pickup' | 'delivery'>('pickup');

  const [platformFeePaise, setPlatformFeePaise] = useState(0);
  const [availablePromos, setAvailablePromos] = useState<PromoSuggestion[]>([]);
  const [promoCode, setPromoCode] = useState('');
  const [promoApplying, setPromoApplying] = useState(false);
  const [appliedPromo, setAppliedPromo] = useState<{ code: string; discount_paise: number; message: string } | null>(null);
  const [promoError, setPromoError] = useState('');

  const [error, setError] = useState('');
  const [requiresSignIn, setRequiresSignIn] = useState(false);
  const [successData, setSuccessData] = useState<any>(null);

  useEffect(() => {
    if (!providerId) return;

    let cancelled = false;

    async function loadMessDetails() {
      setLoading(true);
      setError('');
      try {
        const [provRes, plansRes, promoRes, cfgRes, menuRes] = await Promise.all([
          fetch('/api/providers').then((r) => r.json()).catch(() => ({})),
          fetch(`/api/provider/plans?provider_id=${providerId}`).then((r) => r.json()).catch(() => ({})),
          fetch(`/api/promos/validate?provider_id=${providerId}&order_context=${orderMode === 'daily' ? 'daily' : 'plan'}`)
            .then((r) => r.json())
            .catch(() => ({})),
          fetch('/api/app-config').then((r) => r.json()).catch(() => ({})),
          fetch(`/api/mess/${providerId}/menu`).then((r) => r.json()).catch(() => ({})),
        ]);

        if (cancelled) return;

        const matched = provRes?.providers?.find(
          (p: { id: string; slug?: string }) => p.id === providerId || p.slug === providerId
        );
        if (matched) setProvider(matched);

        const rawPlans: Plan[] = Array.isArray(plansRes?.plans) ? plansRes.plans : [];
        let planList: Plan[] = rawPlans;
        let matchedActiveSub: any = null;
        try {
          const dashRes = await fetch('/api/customer/dashboard', { credentials: 'same-origin' });
          if (dashRes.ok) {
            const dashData = await dashRes.json().catch(() => ({}));
            const subs: any[] = Array.isArray(dashData?.subscriptions) ? dashData.subscriptions : [];
            const nowMs = Date.now();
            const targetProvId = matched?.id || providerId;
            matchedActiveSub = subs.find((s) => {
              if (s.status !== 'active' || s.provider_id !== targetProvId) return false;
              const pName = String(s.plan_name_snapshot || s.plan_name || '').toLowerCase();
              const isDaily =
                pName.startsWith('single order') ||
                (s.plan_type_snapshot === 'meal_credits' &&
                  s.initial_meal_credits != null &&
                  Number(s.initial_meal_credits) <= 3);
              if (isDaily) return false;
              const expMs = s.expires_at ? new Date(s.expires_at).getTime() : 0;
              return Number.isFinite(expMs) && expMs > nowMs;
            });
          }
        } catch {}

        if (matchedActiveSub) {
          const daysRemaining = Math.max(
            1,
            Math.ceil((new Date(matchedActiveSub.expires_at).getTime() - Date.now()) / 86_400_000)
          );
          const activePaid = Number(matchedActiveSub.price_paid_paise || 0);
          if (daysRemaining > 5) {
            const higherPlans = rawPlans.filter((p) => Number(p.price_paise || 0) > activePaid);
            if (higherPlans.length > 0) {
              planList = await Promise.all(
                higherPlans.map(async (p) => {
                  let quotePayableInr: number | undefined;
                  let quoteCreditInr: number | undefined;
                  try {
                    const qRes = await fetch('/api/subscription/upgrade-quote', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        subscription_id: matchedActiveSub.id,
                        target_plan_id: p.id,
                        provider_id: matched?.id || providerId,
                      }),
                    });
                    const qData = await qRes.json().catch(() => ({}));
                    if (qRes.ok && qData?.quote) {
                      quotePayableInr = Number(qData.quote.payable_inr ?? qData.quote.upgrade_payable_inr ?? 0);
                      quoteCreditInr = Number(qData.quote.residual_credit_inr ?? 0);
                    }
                  } catch {}
                  return {
                    ...p,
                    _isUpgrade: true,
                    _activeSub: matchedActiveSub,
                    _daysRemaining: daysRemaining,
                    _quotePayableInr: quotePayableInr,
                    _quoteCreditInr: quoteCreditInr,
                  } as any;
                })
              );
            } else {
              planList = [
                {
                  id: '__active_pass_covered__',
                  name: matchedActiveSub.plan_name_snapshot || 'Active Pass Covered',
                  description: `Valid for ${daysRemaining} more days. Order a single extra meal today anytime.`,
                  price_paise: activePaid,
                  plan_type: matchedActiveSub.plan_type_snapshot || 'fixed_period',
                  _coveredMaxTier: true,
                  _activeSub: matchedActiveSub,
                  _daysRemaining: daysRemaining,
                } as any,
              ];
            }
          } else {
            planList = rawPlans.map(
              (p) =>
                ({
                  ...p,
                  _isRenewal: true,
                  _renewalAfterIso: matchedActiveSub.expires_at,
                  _activeSub: matchedActiveSub,
                  _daysRemaining: daysRemaining,
                }) as any
            );
          }
        }

        if (planList.length > 0) {
          setPlans(planList);
          setSelectedPlanId((prev) =>
            planList.some((p) => p.id === prev) ? prev : planList[0].id
          );
        } else {
          setPlans([]);
        }

        const rawMenus: any[] = Array.isArray(menuRes?.menus) ? menuRes.menus : [];
        const parsedDaily: DailySlotOption[] = rawMenus
          .filter((m) => m && m.enabled !== false && Number(m.single_meal_price_paise || 0) >= 100)
          .map((m) => {
            const key = String(m.slot || 'lunch').toLowerCase();
            return {
              slotKey: key,
              label: key.charAt(0).toUpperCase() + key.slice(1),
              timeWindow:
                m.starts_at_local && m.ends_at_local
                  ? `${String(m.starts_at_local).slice(0, 5)} – ${String(m.ends_at_local).slice(0, 5)}`
                  : 'Today',
              pricePaise: Number(m.single_meal_price_paise || 0),
              summary:
                Array.isArray(m.items_included) && m.items_included.length > 0
                  ? m.items_included.slice(0, 4).join(' · ')
                  : 'Fresh daily homestyle thali',
            };
          });
        setDailySlots(parsedDaily);
        if (parsedDaily.length > 0 && !parsedDaily.some((s) => s.slotKey === selectedSlotKey)) {
          setSelectedSlotKey(parsedDaily[0].slotKey);
        }

        setAvailablePromos(promoRes?.promos || []);
        setPlatformFeePaise(Number(cfgRes?.config?.platform_fee_paise || 0));
      } catch {
        if (!cancelled) setError('Unable to load kitchen details. Please retry in a moment.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadMessDetails();
    return () => {
      cancelled = true;
    };
  }, [providerId, orderMode, selectedSlotKey]);

  const selectedPlan = plans.find((p) => p.id === selectedPlanId);
  const selectedDailySlot = dailySlots.find((s) => s.slotKey === selectedSlotKey) || dailySlots[0];
  const baseOrderPaise =
    orderMode === 'daily'
      ? (selectedDailySlot?.pricePaise || 0) * Math.max(1, dailyQty)
      : selectedPlan?.price_paise || 0;
  const discountPaise = Math.min(baseOrderPaise, appliedPromo?.discount_paise || 0);
  const finalPayablePaise = Math.max(0, baseOrderPaise - discountPaise) + platformFeePaise;

  async function applyPromo(codeOverride?: string) {
    const clean = (codeOverride ?? promoCode).trim().toUpperCase();
    if (!clean || baseOrderPaise <= 0) return;
    setPromoApplying(true);
    setPromoError('');
    try {
      const res = await fetch('/api/promos/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: clean,
          provider_id: provider?.id || providerId,
          order_context: orderMode === 'daily' ? 'daily' : 'plan',
          order_amount_paise: baseOrderPaise,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.isValid) {
        setAppliedPromo(null);
        setPromoError(data.message || data.error || 'Promo code is not valid for this order.');
      } else {
        setPromoCode(data.code || clean);
        setAppliedPromo({
          code: data.code || clean,
          discount_paise: Number(data.discount_paise || 0),
          message: data.message || 'Promo applied.',
        });
      }
    } catch {
      setPromoError('Could not validate promo code.');
    } finally {
      setPromoApplying(false);
    }
  }

  async function handleCheckoutAttempt(e: React.FormEvent) {
    e.preventDefault();
    if (!phone || phone.replace(/\D/g, '').length < 10) {
      setError('Please enter a valid 10-digit mobile number.');
      return;
    }

    setSubmitting(true);
    setError('');
    setRequiresSignIn(false);

    const activeSlot = selectedDailySlot?.slotKey || selectedSlotKey || 'lunch';
    const dailySlotsPayload = {
      [activeSlot]: {
        quantity: dailyQty,
        time_slot: selectedDailySlot?.timeWindow || 'Today',
        addons: [],
      },
    };

    const isUpgradePlan = orderMode === 'plan' && Boolean((selectedPlan as any)?._isUpgrade);
    const activeUpgradeSub = (selectedPlan as any)?._activeSub;
    const isCoveredMaxTier = orderMode === 'plan' && Boolean((selectedPlan as any)?._coveredMaxTier);
    if (isCoveredMaxTier) {
      setSubmitting(false);
      setOrderMode('daily');
      return;
    }

    try {
      if (paymentMode === 'cashfree') {
        const orderRes = await fetch('/api/payments/cashfree/create-order', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(
            orderMode === 'daily'
              ? {
                  purpose: 'single_meal_purchase',
                  provider_id: provider?.id || providerId,
                  slot: activeSlot.toUpperCase(),
                  selected_slots: dailySlotsPayload,
                  customer_phone: phone.trim(),
                  customer_name: name.trim(),
                  customer_email: email.trim(),
                  promo_code: appliedPromo?.code || undefined,
                  fulfillment_mode: fulfillmentMode,
                  delivery_address: fulfillmentMode === 'delivery' ? deliveryAddress.trim() : undefined,
                }
              : isUpgradePlan && activeUpgradeSub?.id
              ? {
                  purpose: 'plan_upgrade',
                  provider_id: provider?.id || providerId,
                  subscription_id: activeUpgradeSub.id,
                  target_plan_id: selectedPlanId,
                  customer_phone: phone.trim(),
                  customer_name: name.trim(),
                  customer_email: email.trim(),
                }
              : {
                  purpose: 'subscription_purchase',
                  provider_id: provider?.id || providerId,
                  plan_id: selectedPlanId,
                  customer_phone: phone.trim(),
                  customer_name: name.trim(),
                  customer_email: email.trim(),
                  promo_code: appliedPromo?.code || undefined,
                  fulfillment_mode: fulfillmentMode,
                  delivery_address: fulfillmentMode === 'delivery' ? deliveryAddress.trim() : undefined,
                  starts_at: (selectedPlan as any)?._renewalAfterIso || undefined,
                  allow_renewal: Boolean((selectedPlan as any)?._isRenewal),
                  plan_type: selectedPlan?.plan_type,
                  plan_name: selectedPlan?.name,
                  duration_days:
                    selectedPlan?.duration_days ||
                    (selectedPlan?.duration_months ? selectedPlan.duration_months * 30 : 30),
                  meal_credits: selectedPlan?.meal_credits,
                  price_paise: selectedPlan?.price_paise,
                }
          ),
        });
        const orderData = await orderRes.json().catch(() => ({}));
        if (orderRes.status === 401) {
          setRequiresSignIn(true);
          setError('Please sign in first to complete your meal checkout.');
          return;
        }
        if (!orderRes.ok || !orderData.success || !orderData.payment_session_id) {
          setError(orderData.error || 'Unable to start Cashfree online checkout. You can choose Pay on Counter instead.');
          return;
        }
        await launchCashfreeWebCheckout({
          paymentSessionId: orderData.payment_session_id,
          environment: orderData.environment === 'production' ? 'production' : 'sandbox',
        });
        return;
      }

      if (orderMode === 'daily') {
        const dailyRes = await fetch('/api/meal/daily_purchase', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            provider_id: provider?.id || providerId,
            slot: activeSlot.toUpperCase(),
            selected_slots: dailySlotsPayload,
            customer_phone: phone.trim(),
            customer_name: name.trim(),
            promo_code: appliedPromo?.code || undefined,
            fulfillment_mode: fulfillmentMode,
            delivery_address: fulfillmentMode === 'delivery' ? deliveryAddress.trim() : undefined,
          }),
        });
        const data = await dailyRes.json().catch(() => ({}));
        if (dailyRes.status === 401) {
          setRequiresSignIn(true);
          setError('Please sign in first to place a single-meal counter order.');
          return;
        }
        if (!dailyRes.ok || !data.success) {
          setError(data.error || 'Unable to submit single-meal order. Please retry.');
        } else {
          setSuccessData({ ...data, wasSingleMeal: true, slotLabel: selectedDailySlot?.label || 'Meal' });
        }
        return;
      }

      if (isUpgradePlan && activeUpgradeSub?.id) {
        const upgRes = await fetch('/api/subscription/upgrade', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            subscription_id: activeUpgradeSub.id,
            target_plan_id: selectedPlanId,
            provider_id: provider?.id || providerId,
            payment_mode: 'counter_cash',
          }),
        });
        const upgData = await upgRes.json().catch(() => ({}));
        if (upgRes.status === 401) {
          setRequiresSignIn(true);
          setError('Please sign in first to request a plan upgrade.');
          return;
        }
        if (!upgRes.ok || !upgData.success) {
          setError(upgData.error || 'Unable to submit plan upgrade. Try again shortly.');
        } else {
          setSuccessData({
            ...upgData,
            subscription: { price_paid_paise: Math.round(Number(upgData.payable_inr || 0) * 100) },
          });
        }
        return;
      }

      const res = await fetch('/api/subscription/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider_id: provider?.id || providerId,
          plan_id: selectedPlanId,
          customer_phone: phone.trim(),
          customer_name: name.trim(),
          customer_email: email.trim(),
          promo_code: appliedPromo?.code || undefined,
          fulfillment_mode: fulfillmentMode,
          delivery_address: fulfillmentMode === 'delivery' ? deliveryAddress.trim() : undefined,
          starts_at: (selectedPlan as any)?._renewalAfterIso || undefined,
          allow_renewal: Boolean((selectedPlan as any)?._isRenewal),
          payment_mode: paymentMode,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        setRequiresSignIn(true);
        setError('Please sign in first to activate a monthly pass.');
        return;
      }
      if (!res.ok || !data.success) {
        setError(data.error || 'Unable to register subscription. Please retry.');
      } else {
        setSuccessData(data);
      }
    } catch (err: any) {
      setError(err?.message || 'Network error placing order. Please check your connection.');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return <ThaliBrandedLoader role="customer" title="Connecting to Kitchen" subtitle="Loading single meals, plans & live availability..." />;
  }

  if (successData) {
    const isSingle = Boolean(successData.wasSingleMeal);
    return (
      <main className="min-h-screen bg-[#FAFAFA] dark:bg-[#0F1115] px-4 py-12 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-lg rounded-3xl border border-amber-950/10 dark:border-zinc-800 bg-white dark:bg-[#171A21] p-7 text-center shadow-lg space-y-6">
          <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 size={36} />
          </div>

          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 dark:bg-emerald-950/50 px-3 py-1 text-xs font-bold text-emerald-800 dark:text-emerald-300">
              {isSingle ? 'Single Meal Order Submitted' : 'Pass Registered Successfully'}
            </span>
            <h1 className="mt-3 text-2xl font-black text-slate-900 dark:text-white">
              Welcome to {provider?.display_name || 'Kitchen Partner'}!
            </h1>
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
              Complete payment at the counter or wait for partner confirmation, then scan QR to redeem your meal.
            </p>
          </div>

          <div className="rounded-2xl border border-amber-200 dark:border-zinc-800 bg-amber-50/70 dark:bg-[#101318] p-5 text-left text-xs space-y-2.5">
            <div className="flex justify-between items-center text-slate-700 dark:text-slate-300">
              <span className="font-semibold">{isSingle ? 'Meal Selected:' : 'Selected Plan:'}</span>
              <span className="font-bold text-slate-900 dark:text-white">
                {isSingle ? `${dailyQty}× ${successData.slotLabel} (Today)` : selectedPlan?.name || 'Meal Plan'}
              </span>
            </div>
            <div className="flex justify-between items-center text-slate-700 dark:text-slate-300">
              <span className="font-semibold">Total to Pay at Counter:</span>
              <span className="text-base font-black text-[#E23744]">
                ₹{((successData?.subscription?.price_paid_paise ?? finalPayablePaise) / 100).toLocaleString('en-IN')}
              </span>
            </div>
            <div className="flex justify-between items-center text-slate-700 dark:text-slate-300">
              <span className="font-semibold">Payment Mode:</span>
              <span className="font-bold text-slate-900 dark:text-white uppercase">Cash at Counter</span>
            </div>
            <div className="flex justify-between items-center text-slate-700 dark:text-slate-300">
              <span className="font-semibold">Customer:</span>
              <span className="font-bold text-slate-900 dark:text-white">{name || phone}</span>
            </div>
          </div>

          <div className="rounded-2xl bg-slate-900 p-4 text-white text-xs text-left space-y-2">
            <p className="font-bold flex items-center gap-1.5 text-amber-400">
              <QrCode size={16} /> How to Redeem Meals:
            </p>
            <ol className="list-decimal list-inside space-y-1 text-slate-300 text-[11px] leading-5">
              <li>Visit the mess counter or open your Customer Dashboard for today&apos;s check-in.</li>
              <li>Scan the daily Mess QR on your mobile app or enter today&apos;s 6-digit PIN.</li>
            </ol>
          </div>

          <div className="pt-2 flex flex-col gap-3">
            <Link
              href="/customer/dashboard"
              className="inline-flex min-h-12 items-center justify-center rounded-2xl bg-[#E23744] font-bold text-white text-sm shadow hover:bg-[#C2212D] transition"
            >
              Open My Diner Workspace
            </Link>
            <Link href="/explore" className="text-xs font-bold text-slate-500 hover:text-slate-800 dark:hover:text-white transition">
              Browse Other Messes
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const hasNothingPublished = plans.length === 0 && dailySlots.length === 0;
  const loginRedirectUrl = `/auth/login?next=${encodeURIComponent(
    `/join/${provider?.id || providerId}?mode=${orderMode}&slot=${selectedSlotKey}`
  )}`;

  return (
    <main className="min-h-screen bg-[#FAFAFA] dark:bg-[#0F1115] px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-2xl space-y-6">
        <Link
          href={`/provider/${provider?.id || providerId}`}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#E23744] hover:text-[#C2212D]"
        >
          <ArrowLeft size={14} /> Back to kitchen details
        </Link>

        {/* MESS HEADER */}
        <div className="rounded-3xl border border-amber-950/10 dark:border-zinc-800 bg-white dark:bg-[#171A21] p-6 shadow-sm sm:p-7">
          <div className="flex items-center gap-3">
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[#FFF0F0] dark:bg-[#E23744]/15 text-[#E23744] font-black text-xl">
              <Store size={24} />
            </div>
            <div>
              <div className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-0.5 rounded-full">
                <ShieldCheck size={13} /> Verified Kitchen Partner
              </div>
              <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight mt-1">
                {provider?.display_name || 'Kitchen Partner'}
              </h1>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-y-2 gap-x-4 text-xs text-slate-600 dark:text-slate-400 border-t border-slate-100 dark:border-zinc-800 pt-3">
            <span className="flex items-center gap-1.5">
              <MapPin size={14} className="text-slate-400 shrink-0" />
              {[provider?.locality, provider?.city, provider?.state].filter(Boolean).join(', ') || 'Campus Location'}
            </span>
            <span className="flex items-center gap-1.5">
              <Clock size={14} className="text-emerald-700 dark:text-emerald-400 shrink-0" />
              {provider?.is_open_today ? 'Open Today' : 'Daily Meals'}
            </span>
          </div>
        </div>

        {/* ORDER MODE SWITCH: SINGLE MEAL TODAY VS MONTHLY PASS */}
        {!hasNothingPublished && (
          <div className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-slate-200/70 dark:bg-[#171A21] border border-slate-200 dark:border-zinc-800">
            <button
              type="button"
              disabled={dailySlots.length === 0}
              onClick={() => {
                setOrderMode('daily');
                setAppliedPromo(null);
              }}
              className={`py-2.5 px-3 rounded-xl text-xs font-extrabold transition flex items-center justify-center gap-1.5 disabled:opacity-45 ${
                orderMode === 'daily'
                  ? 'bg-[#E23744] text-white shadow-sm'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-zinc-800'
              }`}
            >
              <UtensilsCrossed size={14} />
              <span>Single Meal Today</span>
            </button>
            <button
              type="button"
              disabled={plans.length === 0}
              onClick={() => {
                setOrderMode('plan');
                setAppliedPromo(null);
              }}
              className={`py-2.5 px-3 rounded-xl text-xs font-extrabold transition flex items-center justify-center gap-1.5 disabled:opacity-45 ${
                orderMode === 'plan'
                  ? 'bg-[#E23744] text-white shadow-sm'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-zinc-800'
              }`}
            >
              <Calendar size={14} />
              <span>Monthly / Credit Pass</span>
            </button>
          </div>
        )}

        {hasNothingPublished ? (
          <div className="rounded-3xl border border-dashed border-slate-300 dark:border-zinc-700 bg-white dark:bg-[#171A21] p-8 text-center space-y-3">
            <Calendar className="h-10 w-10 text-slate-400 mx-auto" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">No Active Menus or Plans Yet</h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 max-w-md mx-auto leading-5">
              This kitchen partner has not published single-meal rates or passes yet. Browse other verified kitchens nearby.
            </p>
            <div className="pt-2">
              <Link
                href="/explore"
                className="inline-flex min-h-10 items-center justify-center rounded-xl bg-[#E23744] px-4 text-xs font-bold text-white hover:bg-[#C2212D]"
              >
                Browse Other Messes
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleCheckoutAttempt} className="space-y-6">
            {orderMode === 'daily' ? (
              <div className="rounded-3xl border border-amber-950/10 dark:border-zinc-800 bg-white dark:bg-[#171A21] p-6 shadow-sm space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#E23744] text-white text-xs font-bold">
                      1
                    </span>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">Pick Today&apos;s Single Meal</h3>
                  </div>
                  <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">No subscription required</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {dailySlots.map((s) => {
                    const active = selectedSlotKey === s.slotKey;
                    return (
                      <label
                        key={s.slotKey}
                        onClick={() => {
                          setSelectedSlotKey(s.slotKey);
                          setAppliedPromo(null);
                        }}
                        className={`cursor-pointer rounded-2xl border p-3.5 transition ${
                          active
                            ? 'border-[#E23744] bg-[#FFF0F0]/50 dark:bg-[#E23744]/15 ring-2 ring-[#E23744]/20'
                            : 'border-slate-200 dark:border-zinc-800 hover:border-slate-300 bg-white dark:bg-[#111318]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-extrabold text-slate-900 dark:text-white">{s.label}</p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">{s.timeWindow}</p>
                          </div>
                          <span className="text-sm font-black text-[#E23744]">₹{Math.round(s.pricePaise / 100)}</span>
                        </div>
                        <p className="mt-1.5 text-[11px] text-slate-600 dark:text-slate-400 line-clamp-2">{s.summary}</p>
                      </label>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-zinc-800">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300">Plates Quantity (Today)</span>
                  <div className="inline-flex items-center gap-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-[#101318] px-2 py-1">
                    <button
                      type="button"
                      onClick={() => setDailyQty((q) => Math.max(1, q - 1))}
                      className="p-1 text-slate-600 dark:text-slate-300 hover:text-[#E23744]"
                      aria-label="Decrease plate quantity"
                    >
                      <Minus size={14} />
                    </button>
                    <span className="text-sm font-black text-slate-900 dark:text-white min-w-[20px] text-center">
                      {dailyQty}
                    </span>
                    <button
                      type="button"
                      onClick={() => setDailyQty((q) => Math.min(10, q + 1))}
                      className="p-1 text-slate-600 dark:text-slate-300 hover:text-[#E23744]"
                      aria-label="Increase plate quantity"
                    >
                      <Plus size={14} />
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-3xl border border-amber-950/10 dark:border-zinc-800 bg-white dark:bg-[#171A21] p-6 shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#E23744] text-white text-xs font-bold">
                      1
                    </span>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                      {(plans[0] as any)?._isUpgrade
                        ? 'Upgrade Your Active Pass'
                        : (plans[0] as any)?._isRenewal
                        ? 'Schedule Next-Cycle Renewal'
                        : 'Select Subscription Plan'}
                    </h3>
                  </div>
                  {(plans[0] as any)?._activeSub && (
                    <span className="rounded-full bg-emerald-100 dark:bg-emerald-950/50 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-800 dark:text-emerald-300">
                      {(plans[0] as any)._daysRemaining}d active
                    </span>
                  )}
                </div>

                {(plans[0] as any)?._coveredMaxTier ? (
                  <div className="mt-4 rounded-2xl border border-emerald-200 dark:border-emerald-800/40 bg-emerald-50/70 dark:bg-emerald-950/20 p-4 space-y-2.5">
                    <p className="text-sm font-black text-slate-900 dark:text-white">
                      Active Pass Covered: {(plans[0] as any).name}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      You already hold the highest monthly plan here ({(plans[0] as any)._daysRemaining} days left). Need an extra plate today?
                    </p>
                    {dailySlots.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setOrderMode('daily');
                          setAppliedPromo(null);
                        }}
                        className="inline-flex items-center rounded-xl bg-[#E23744] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#C2212D] transition"
                      >
                        Switch to Single Meal Today
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="mt-4 space-y-3">
                    {plans.map((plan) => {
                      const isSelected = selectedPlanId === plan.id;
                      const pAny = plan as any;
                      return (
                        <label
                          key={plan.id}
                          onClick={() => {
                            if (selectedPlanId !== plan.id) setAppliedPromo(null);
                            setSelectedPlanId(plan.id);
                          }}
                          className={`block cursor-pointer rounded-2xl border p-4 transition ${
                            isSelected
                              ? 'border-[#E23744] bg-[#FFF0F0]/50 dark:bg-[#E23744]/15 ring-2 ring-[#E23744]/20'
                              : 'border-slate-200 dark:border-zinc-800 hover:border-slate-300 bg-white dark:bg-[#111318]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3">
                              <input
                                type="radio"
                                name="plan"
                                checked={isSelected}
                                onChange={() => {
                                  if (selectedPlanId !== plan.id) setAppliedPromo(null);
                                  setSelectedPlanId(plan.id);
                                }}
                                className="h-4 w-4 accent-[#E23744]"
                              />
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <p className="text-sm font-bold text-slate-900 dark:text-white">{plan.name}</p>
                                  {pAny._isUpgrade && pAny._quoteCreditInr > 0 && (
                                    <span className="rounded-md bg-emerald-100 dark:bg-emerald-950/50 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800 dark:text-emerald-300">
                                      Save ₹{pAny._quoteCreditInr} credit
                                    </span>
                                  )}
                                  {pAny._isRenewal && (
                                    <span className="rounded-md bg-amber-100 dark:bg-amber-950/50 px-2 py-0.5 text-[10px] font-extrabold text-amber-800 dark:text-amber-300">
                                      Starts after expiry
                                    </span>
                                  )}
                                </div>
                                {plan.description && (
                                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{plan.description}</p>
                                )}
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <span className="text-lg font-black text-slate-950 dark:text-white">
                                ₹{(
                                  pAny._quotePayableInr != null
                                    ? pAny._quotePayableInr
                                    : plan.price_paise / 100
                                ).toLocaleString('en-IN')}
                              </span>
                              {pAny._quotePayableInr != null && (
                                <span className="block text-[10px] text-slate-400 line-through">
                                  ₹{(plan.price_paise / 100).toLocaleString('en-IN')}
                                </span>
                              )}
                              <span className="block text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                                {plan.plan_type === 'meal_credits'
                                  ? `${plan.meal_credits} meals`
                                  : plan.duration_months
                                  ? `${plan.duration_months} mo`
                                  : plan.duration_days
                                  ? `${plan.duration_days} days`
                                  : 'Plan pass'}
                              </span>
                            </div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* STEP 2: CONTACT */}
            <div className="rounded-3xl border border-amber-950/10 dark:border-zinc-800 bg-white dark:bg-[#171A21] p-6 shadow-sm">
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#E23744] text-white text-xs font-bold">
                  2
                </span>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">Your Contact Details</h3>
              </div>

              <div className="mt-4 space-y-4 text-xs">
                <div>
                  <label htmlFor="join-name" className="block font-bold text-slate-700 dark:text-slate-300">
                    Full Name
                  </label>
                  <input
                    id="join-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Rahul Sharma"
                    required
                    className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-zinc-700 bg-white dark:bg-[#101318] p-3 text-slate-900 dark:text-white outline-none focus:border-[#E23744]"
                  />
                </div>

                <div>
                  <label htmlFor="join-phone" className="block font-bold text-slate-700 dark:text-slate-300">
                    Mobile Number (10 Digits)
                  </label>
                  <input
                    id="join-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="e.g. 9876543210"
                    maxLength={10}
                    required
                    className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-zinc-700 bg-white dark:bg-[#101318] p-3 text-slate-900 dark:text-white outline-none focus:border-[#E23744] font-mono"
                  />
                </div>

                <div>
                  <label htmlFor="join-email" className="block font-bold text-slate-700 dark:text-slate-300">
                    Email Address (Optional, for PDF Invoice)
                  </label>
                  <input
                    id="join-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="e.g. rahul@example.com"
                    className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-zinc-700 bg-white dark:bg-[#101318] p-3 text-slate-900 dark:text-white outline-none focus:border-[#E23744]"
                  />
                </div>
              </div>
            </div>

            {/* STEP 3: OFFERS, FULFILLMENT & PAYMENT METHOD */}
            <div className="rounded-3xl border border-amber-950/10 dark:border-zinc-800 bg-white dark:bg-[#171A21] p-6 shadow-sm space-y-5">
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#E23744] text-white text-xs font-bold">
                  3
                </span>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">Offers &amp; Payment</h3>
              </div>

              {provider?.supports_delivery && (
                <div className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-[#101318] p-3.5 space-y-3">
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <Truck size={14} className="text-[#E23744]" /> Fulfillment Preference
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setFulfillmentMode('pickup')}
                      className={`rounded-xl px-3 py-2 text-xs font-bold border transition ${
                        fulfillmentMode === 'pickup'
                          ? 'border-[#E23744] bg-white dark:bg-[#171A21] text-[#E23744]'
                          : 'border-slate-200 dark:border-zinc-700 bg-transparent text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      Dine-in / Counter Pickup
                    </button>
                    <button
                      type="button"
                      onClick={() => setFulfillmentMode('delivery')}
                      className={`rounded-xl px-3 py-2 text-xs font-bold border transition ${
                        fulfillmentMode === 'delivery'
                          ? 'border-[#E23744] bg-white dark:bg-[#171A21] text-[#E23744]'
                          : 'border-slate-200 dark:border-zinc-700 bg-transparent text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      Tiffin Delivery
                    </button>
                  </div>
                  {fulfillmentMode === 'delivery' && (
                    <input
                      type="text"
                      required
                      value={deliveryAddress}
                      onChange={(e) => setDeliveryAddress(e.target.value)}
                      placeholder="Flat / Hostel room, Street & Landmark"
                      className="w-full rounded-xl border border-slate-300 dark:border-zinc-700 bg-white dark:bg-[#171A21] p-2.5 text-xs text-slate-900 dark:text-white outline-none focus:border-[#E23744]"
                    />
                  )}
                </div>
              )}

              <div className="rounded-2xl border border-slate-200 dark:border-zinc-800 p-4 space-y-2.5">
                <label htmlFor="join-promo" className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
                  <Tag size={14} className="text-[#E23744]" /> Apply Promo Code
                </label>
                <div className="flex gap-2">
                  <input
                    id="join-promo"
                    type="text"
                    value={promoCode}
                    onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                    placeholder="Enter coupon code"
                    className="flex-1 rounded-xl border border-slate-300 dark:border-zinc-700 bg-white dark:bg-[#101318] px-3 py-2 text-xs font-mono uppercase text-slate-900 dark:text-white outline-none focus:border-[#E23744]"
                  />
                  {appliedPromo ? (
                    <button
                      type="button"
                      onClick={() => {
                        setAppliedPromo(null);
                        setPromoCode('');
                        setPromoError('');
                      }}
                      className="rounded-xl border border-slate-300 dark:border-zinc-700 px-3.5 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-zinc-800"
                    >
                      Remove
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={promoApplying || !promoCode.trim()}
                      onClick={() => applyPromo()}
                      className="rounded-xl bg-slate-900 dark:bg-[#E23744] px-4 text-xs font-bold text-white hover:opacity-90 disabled:opacity-40"
                    >
                      {promoApplying ? 'Checking...' : 'Apply'}
                    </button>
                  )}
                </div>

                {availablePromos.length > 0 && !appliedPromo && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {availablePromos.slice(0, 4).map((p) => (
                      <button
                        key={p.code}
                        type="button"
                        onClick={() => applyPromo(p.code)}
                        className="rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-1 text-[11px] font-bold text-amber-900 dark:text-amber-200 hover:opacity-90"
                      >
                        {p.code}
                        {p.flat_discount_paise
                          ? ` · Save ₹${Math.round(p.flat_discount_paise / 100)}`
                          : p.discount_percent
                          ? ` · ${p.discount_percent}% OFF`
                          : ''}
                      </button>
                    ))}
                  </div>
                )}
                {appliedPromo && (
                  <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">{appliedPromo.message}</p>
                )}
                {promoError && <p className="text-[11px] font-semibold text-red-600 dark:text-red-400">{promoError}</p>}
              </div>

              <div className="space-y-3">
                <label
                  onClick={() => setPaymentMode('cashfree')}
                  className={`flex items-center gap-3 p-3.5 rounded-2xl border cursor-pointer transition ${
                    paymentMode === 'cashfree'
                      ? 'border-[#E23744] bg-[#FFF0F0]/50 dark:bg-[#E23744]/15 ring-2 ring-[#E23744]/20'
                      : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#111318]'
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMode"
                    checked={paymentMode === 'cashfree'}
                    onChange={() => setPaymentMode('cashfree')}
                    className="h-4 w-4 accent-[#E23744]"
                  />
                  <CreditCard className="h-5 w-5 text-[#E23744] shrink-0" />
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <p className="text-xs font-bold text-slate-900 dark:text-white">Pay Online via Cashfree</p>
                      <span className="rounded-full bg-emerald-100 dark:bg-emerald-950/50 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800 dark:text-emerald-300">
                        INSTANT
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      UPI, Cards, Netbanking &amp; Wallets · Instant activation.
                    </p>
                  </div>
                </label>

                <label
                  onClick={() => setPaymentMode('counter_cash')}
                  className={`flex items-center gap-3 p-3.5 rounded-2xl border cursor-pointer transition ${
                    paymentMode === 'counter_cash'
                      ? 'border-amber-600 bg-amber-50/50 dark:bg-amber-950/30 ring-2 ring-amber-600/20'
                      : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#111318]'
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMode"
                    checked={paymentMode === 'counter_cash'}
                    onChange={() => setPaymentMode('counter_cash')}
                    className="h-4 w-4 accent-amber-600"
                  />
                  <Coins className="h-5 w-5 text-amber-700 dark:text-amber-400 shrink-0" />
                  <div>
                    <p className="text-xs font-bold text-slate-900 dark:text-white">Pay Cash at Mess Counter</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Pay directly at the mess counter for partner verification.
                    </p>
                  </div>
                </label>
              </div>
            </div>

            {error && (
              <div role="alert" className="rounded-2xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 p-4 text-xs text-red-700 dark:text-red-300 space-y-2">
                <p>{error}</p>
                {requiresSignIn && (
                  <Link
                    href={loginRedirectUrl}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#E23744] px-3 py-1.5 text-[11px] font-bold text-white"
                  >
                    Sign In to Complete Checkout →
                  </Link>
                )}
              </div>
            )}

            <div className="space-y-3 pt-2">
              {baseOrderPaise > 0 && (
                <div className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#171A21] px-4 py-3 text-xs space-y-1">
                  <div className="flex justify-between text-slate-600 dark:text-slate-400">
                    <span>{orderMode === 'daily' ? `${dailyQty}× ${selectedDailySlot?.label} (Today)` : 'Plan Subtotal'}</span>
                    <span>₹{(baseOrderPaise / 100).toLocaleString('en-IN')}</span>
                  </div>
                  {discountPaise > 0 && (
                    <div className="flex justify-between font-semibold text-emerald-700 dark:text-emerald-400">
                      <span>Promo Discount ({appliedPromo?.code})</span>
                      <span>-₹{(discountPaise / 100).toLocaleString('en-IN')}</span>
                    </div>
                  )}
                  {platformFeePaise > 0 && (
                    <div className="flex justify-between text-slate-600 dark:text-slate-400">
                      <span>Platform Fee</span>
                      <span>₹{(platformFeePaise / 100).toLocaleString('en-IN')}</span>
                    </div>
                  )}
                  <div className="flex justify-between border-t border-slate-100 dark:border-zinc-800 pt-1.5 text-sm font-black text-slate-950 dark:text-white">
                    <span>Total Payable</span>
                    <span>₹{(finalPayablePaise / 100).toLocaleString('en-IN')}</span>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-12 rounded-2xl bg-[#E23744] font-black text-white text-sm shadow-md hover:bg-[#C2212D] disabled:opacity-50 transition flex items-center justify-center gap-2"
              >
                <CheckCircle2 size={18} />
                <span>
                  {submitting
                    ? paymentMode === 'cashfree'
                      ? 'Opening Cashfree Checkout...'
                      : 'Submitting Order...'
                    : paymentMode === 'cashfree'
                    ? `Pay ₹${(finalPayablePaise / 100).toLocaleString('en-IN')} Online (Cashfree)`
                    : `${orderMode === 'daily' ? 'Order Today' : 'Confirm Pass'} · Pay ₹${(
                        finalPayablePaise / 100
                      ).toLocaleString('en-IN')} on Counter`}
                </span>
              </button>
            </div>
          </form>
        )}
      </div>
    </main>
  );
}

export default function JoinMessPage() {
  return (
    <Suspense fallback={<ThaliBrandedLoader role="customer" title="Connecting to Kitchen" />}>
      <JoinMessInner />
    </Suspense>
  );
}
