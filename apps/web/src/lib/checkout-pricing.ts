import { platformStore } from './platform-service';
import { evaluatePromoCode } from './promo-engine';
import { getPlatformAppConfig } from './app-config';
import type { getAdminClient } from './supabase/admin';

const DEFAULT_UPGRADE_PLATFORM_FEE_PAISE = 2500; // ₹25 pro-rata switch convenience fee

export interface ProratedUpgradeInput {
  currentPlanType: 'fixed_period' | 'meal_credits';
  pricePaidPaise: number;
  durationDays: number;
  elapsedDays: number;
  remainingDays: number;
  mealsConsumed: number;
  dailyMealLimit?: number;
  initialMealCredits?: number | null;
  remainingMealCredits?: number | null;
  targetPlanPricePaise: number;
  upgradeFeePaise?: number;
}

export interface ProratedUpgradeMath {
  usedValuePaise: number;
  residualCreditPaise: number;
  upgradeFeePaise: number;
  payablePaise: number;
  unusedFraction: number;
}

/**
 * Dual-consumption bounded proration formula:
 * - For fixed_period ('Early Plan'): takes max(timeElapsedRatio, mealConsumptionRatio)
 *   so heavy consumers cannot drain credits before upgrading, while idle time decays fairly.
 * - For meal_credits ('Premium Flex'): prorates strictly by remaining unused meal credits
 *   within validity window.
 * - Adds small configurable upgrade platform fee (default ₹25).
 */
export function computeProratedUpgradeQuote(input: ProratedUpgradeInput): ProratedUpgradeMath {
  const paid = Math.max(0, Math.round(input.pricePaidPaise));
  const totalDays = Math.max(1, Math.round(input.durationDays));
  const elapsed = Math.min(totalDays, Math.max(0, input.elapsedDays));
  const remainingDays = Math.max(0, input.remainingDays);
  const consumed = Math.max(0, Math.round(input.mealsConsumed));
  const feePaise = Math.max(0, Math.round(input.upgradeFeePaise ?? DEFAULT_UPGRADE_PLATFORM_FEE_PAISE));

  let unusedFraction = 0;
  if (remainingDays > 0 && paid > 0) {
    if (input.currentPlanType === 'meal_credits') {
      const initialCredits = Math.max(1, Math.round(input.initialMealCredits ?? 30));
      const remCredits = Math.min(
        initialCredits,
        Math.max(0, Math.round(input.remainingMealCredits ?? initialCredits - consumed))
      );
      unusedFraction = remCredits / initialCredits;
    } else {
      const dailyLimit = Math.min(4, Math.max(1, Math.round(input.dailyMealLimit ?? 2)));
      const timeUsedRatio = elapsed / totalDays;
      const mealUsedRatio = consumed / (totalDays * dailyLimit);
      const effectiveUsed = Math.min(1, Math.max(timeUsedRatio, mealUsedRatio));
      unusedFraction = Math.max(0, 1 - effectiveUsed);
    }
  }

  const usedValuePaise = Math.round(paid * (1 - unusedFraction));
  const residualCreditPaise = Math.max(0, paid - usedValuePaise);
  const gapPaise = Math.max(0, Math.round(input.targetPlanPricePaise) - residualCreditPaise);
  const payablePaise = Math.max(feePaise, gapPaise + feePaise);

  return {
    usedValuePaise,
    residualCreditPaise,
    upgradeFeePaise: feePaise,
    payablePaise,
    unusedFraction,
  };
}

type AdminClient = NonNullable<ReturnType<typeof getAdminClient>>;

export interface AuthoritativePlan {
  id: string;
  provider_id: string;
  name: string;
  plan_type: 'fixed_period' | 'meal_credits';
  duration_days: number;
  meal_credits: number | null;
  price_paise: number;
  terms_version: string;
}

export async function resolveAuthoritativePlan({
  admin,
  providerId,
  planId,
}: {
  admin: AdminClient | null;
  providerId: string;
  planId: string;
}): Promise<AuthoritativePlan | null> {
  let plan: any = null;
  if (admin && planId) {
    try {
      const { data } = await admin
        .from('subscription_plans')
        .select('*')
        .eq('id', planId)
        .eq('provider_id', providerId)
        .maybeSingle();
      if (data) plan = data;
    } catch {}
  }

  if (!plan && planId) {
    const storePlan = platformStore.plans.get(planId);
    if (storePlan && (!providerId || storePlan.provider_id === providerId)) {
      plan = storePlan;
    }
  }

  if (!plan) return null;

  const isCredits = plan.plan_type === 'meal_credits';
  const durationDays = isCredits
    ? Math.max(30, Number(plan.duration_days || plan.meal_credits || 30))
    : Math.max(1, Number(plan.duration_days || 0) || Math.max(1, Number(plan.duration_months || 1)) * 30);

  const basePrice = Number(plan.price_paise || 0);
  const promoPrice = Number(plan.promo_price_paise || 0);
  const pricePaise = promoPrice > 0 && promoPrice <= basePrice ? promoPrice : basePrice;

  return {
    id: plan.id,
    provider_id: plan.provider_id || providerId,
    name: plan.name || `${durationDays}-Day Meal Pass`,
    plan_type: isCredits ? 'meal_credits' : 'fixed_period',
    duration_days: durationDays,
    meal_credits: isCredits ? Math.max(1, Number(plan.meal_credits || 30)) : null,
    price_paise: Math.max(0, pricePaise),
    terms_version: String(plan.terms_version || '1'),
  };
}

export async function resolveAuthoritativeDiscountPaise({
  admin,
  providerId,
  promoCode,
  orderAmountPaise,
  customerId,
  orderContext,
}: {
  admin: AdminClient | null;
  providerId: string;
  promoCode?: string | null;
  orderAmountPaise: number;
  customerId?: string;
  orderContext?: 'plan' | 'daily';
}): Promise<{ code: string; discountPaise: number; valid: boolean }> {
  const cleanCode = String(promoCode || '').trim().toUpperCase();
  if (!cleanCode || orderAmountPaise <= 0) {
    return { code: '', discountPaise: 0, valid: true };
  }

  const res = await evaluatePromoCode({
    admin,
    code: cleanCode,
    orderAmountPaise,
    providerId,
    customerId,
    orderContext,
  });

  return {
    code: cleanCode,
    discountPaise: res.isValid ? Math.min(orderAmountPaise, res.discountPaise) : 0,
    valid: res.isValid,
  };
}

export async function resolveVerifiedUpgradeQuote({
  admin,
  subscriptionId,
  customerId,
  isAdmin,
  targetPlan,
}: {
  admin: AdminClient | null;
  subscriptionId: string;
  customerId: string;
  isAdmin: boolean;
  targetPlan: AuthoritativePlan;
}) {
  let currentSub: any = null;
  if (admin && subscriptionId) {
    try {
      const { data } = await admin
        .from('subscriptions')
        .select('*, profiles:customer_id(display_name, phone_e164)')
        .eq('id', subscriptionId)
        .maybeSingle();
      if (data) currentSub = data;
    } catch {}
  }
  if (!currentSub && subscriptionId) {
    currentSub = platformStore.subscriptions.get(subscriptionId);
  }

  if (!currentSub) {
    return { ok: false as const, status: 404 as const, error: 'Active subscription to upgrade was not found.' };
  }
  if (!isAdmin && currentSub.customer_id !== customerId) {
    return { ok: false as const, status: 403 as const, error: 'You cannot upgrade another user subscription.' };
  }
  if (currentSub.status !== 'active') {
    return { ok: false as const, status: 400 as const, error: 'Only active subscriptions can be upgraded.' };
  }

  const pricePaidPaise = Math.max(0, Number(currentSub.price_paid_paise || 0));
  if (targetPlan.price_paise <= pricePaidPaise) {
    return {
      ok: false as const,
      status: 400 as const,
      error: `Upgrade must select a higher-tier plan priced above ₹${Math.round(pricePaidPaise / 100)}.`,
    };
  }

  const now = Date.now();
  const expiresMs = currentSub.expires_at ? new Date(currentSub.expires_at).getTime() : now;
  const startsMs = currentSub.starts_at ? new Date(currentSub.starts_at).getTime() : now - 30 * 86400000;
  const remainingMs = Math.max(0, expiresMs - now);
  const remainingDays = Math.ceil(remainingMs / 86400000);
  const totalDays = Math.max(1, Number(currentSub.duration_days || 0) || Math.ceil((expiresMs - startsMs) / 86400000));
  const elapsedMs = Math.max(0, now - startsMs);
  const elapsedDays = Math.min(totalDays, Math.floor(elapsedMs / 86400000));

  let mealsConsumed = 0;
  let dailyLimit = 2;
  if (admin && subscriptionId) {
    try {
      const [{ count: redCount }, { data: planMeta }] = await Promise.all([
        admin
          .from('meal_redemptions')
          .select('id', { count: 'exact', head: true })
          .eq('subscription_id', subscriptionId),
        currentSub.plan_id
          ? admin.from('subscription_plans').select('daily_meal_limit').eq('id', currentSub.plan_id).maybeSingle()
          : Promise.resolve({ data: null }),
      ]);
      mealsConsumed = Number(redCount || 0);
      if (planMeta?.daily_meal_limit) {
        dailyLimit = Number(planMeta.daily_meal_limit);
      }
    } catch {}
  }

  const pType: 'fixed_period' | 'meal_credits' =
    (currentSub.plan_type || currentSub.plan_type_snapshot) === 'meal_credits' ? 'meal_credits' : 'fixed_period';
  const appCfg = await getPlatformAppConfig(admin);
  const upgradeFeePaise = Math.max(0, Number(appCfg.upgrade_platform_fee_paise ?? DEFAULT_UPGRADE_PLATFORM_FEE_PAISE));

  const math = computeProratedUpgradeQuote({
    currentPlanType: pType,
    pricePaidPaise,
    durationDays: totalDays,
    elapsedDays,
    remainingDays,
    mealsConsumed,
    dailyMealLimit: dailyLimit,
    initialMealCredits: currentSub.initial_meal_credits,
    remainingMealCredits: currentSub.remaining_meal_credits,
    targetPlanPricePaise: targetPlan.price_paise,
    upgradeFeePaise,
  });

  return {
    ok: true as const,
    currentSub,
    totalDays,
    elapsedDays,
    remainingDays,
    mealsConsumed,
    usedValuePaise: math.usedValuePaise,
    residualCreditPaise: math.residualCreditPaise,
    upgradeFeePaise: math.upgradeFeePaise,
    payablePaise: math.payablePaise,
  };
}

export interface AuthoritativeSingleMealResolution {
  ok: true;
  itemsSummary: string;
  totalMealsCount: number;
  baseMealsPaise: number;
  verifiedAddOnsPaise: number;
  normalizedSelectedSlots: Record<string, any>;
}

export async function resolveAuthoritativeSingleMealOrder({
  admin,
  providerId,
  selectedSlots,
  fallbackSlot = 'LUNCH',
}: {
  admin: AdminClient | null;
  providerId: string;
  selectedSlots?: Record<string, any> | null;
  fallbackSlot?: string;
}): Promise<AuthoritativeSingleMealResolution | { ok: false; status: number; error: string }> {
  const requestedEntries =
    selectedSlots && typeof selectedSlots === 'object' && Object.keys(selectedSlots).length > 0
      ? Object.entries(selectedSlots)
      : [[fallbackSlot.toLowerCase(), { quantity: 1, addons: [] }]];

  let slotsRows: any[] = [];
  let menuRows: any[] = [];
  let planRows: any[] = [];

  if (admin && providerId) {
    try {
      const [slotsRes, menuRes, plansRes] = await Promise.all([
        admin.from('meal_slots').select('*').eq('provider_id', providerId),
        admin.from('menu_items').select('*').eq('provider_id', providerId).eq('active', true),
        admin.from('subscription_plans').select('price_paise,duration_months,plan_type,published').eq('provider_id', providerId).eq('active', true),
      ]);
      slotsRows = slotsRes.data ?? [];
      menuRows = menuRes.data ?? [];
      planRows = (plansRes.data ?? []).filter((p: any) => p.published !== false);
    } catch {}
  }

  // Fallback daily reference from plans only if >= ₹30/day & no explicit single-meal slot rate exists
  let planFallbackPaise = 0;
  for (const pl of planRows) {
    const pPaise = Number(pl.price_paise || 0);
    const dur = Math.max(1, Number(pl.duration_days || 0) || Math.max(1, Number(pl.duration_months || 1)) * 30);
    if (pPaise >= 3000) {
      const candidate = Math.round(pPaise / dur);
      if (candidate >= 1000 && (planFallbackPaise === 0 || candidate < planFallbackPaise)) {
        planFallbackPaise = candidate;
      }
    }
  }

  let baseMealsPaise = 0;
  let verifiedAddOnsPaise = 0;
  let totalMealsCount = 0;
  const summaryParts: string[] = [];
  const normalizedSelectedSlots: Record<string, any> = {};

  for (const [rawKey, rawCfg] of requestedEntries) {
    const slotKey = String(rawKey || '').trim().toLowerCase();
    if (!slotKey || slotKey === 'all') continue;
    const cfg = rawCfg && typeof rawCfg === 'object' ? rawCfg : {};
    const qty = Math.max(1, Math.min(20, Math.round(Number(cfg.quantity ?? 1))));

    const slotRow = slotsRows.find((s) => String(s.name || '').trim().toLowerCase() === slotKey);
    const slotItems = menuRows.filter(
      (i) =>
        (slotRow && i.meal_slot_id === slotRow.id) ||
        (!i.meal_slot_id && String(i.description || '').toLowerCase().includes(slotKey))
    );

    let unitRatePaise = Number(slotRow?.single_meal_price_paise || 0);
    if (unitRatePaise <= 0) {
      const pricedBaseItems = slotItems
        .filter((i) => !i.is_add_on && Number(i.price_paise || 0) >= 100)
        .map((i) => Number(i.price_paise));
      if (pricedBaseItems.length > 0) {
        unitRatePaise = Math.min(...pricedBaseItems);
      }
    }
    if (unitRatePaise <= 0 && !admin) {
      // In unit-test mode without Supabase, allow platformStore / menu items lookup
      const storeSlotMenu = platformStore.menus.get(`${providerId}_Daily_${slotKey.toUpperCase()}`);
      if ((storeSlotMenu as any)?.single_meal_price_paise > 0) {
        unitRatePaise = Number((storeSlotMenu as any).single_meal_price_paise);
      }
    }
    if (unitRatePaise <= 0 && planFallbackPaise > 0) {
      unitRatePaise = planFallbackPaise;
    }

    let slotAddOnsPaise = 0;
    const normalizedAddOns: Array<{ name: string; price: number; qty: number }> = [];
    const reqAddOns = Array.isArray(cfg.addons) ? cfg.addons : [];
    for (const reqA of reqAddOns) {
      const aName = String(reqA?.name || '').trim();
      const aQty = Math.max(1, Math.min(10, Math.round(Number(reqA?.qty ?? 1))));
      if (!aName) continue;
      const dbAddOn = menuRows.find(
        (m) => String(m.name || '').trim().toLowerCase() === aName.toLowerCase() && m.is_add_on === true
      );
      const aUnitPaise = dbAddOn ? Number(dbAddOn.price_paise || 0) : Math.max(0, Math.round(Number(reqA?.price || 0) * 100));
      slotAddOnsPaise += aUnitPaise * aQty;
      normalizedAddOns.push({ name: aName, price: Math.round(aUnitPaise / 100), qty: aQty });
    }

    baseMealsPaise += unitRatePaise * qty;
    verifiedAddOnsPaise += slotAddOnsPaise * qty;
    totalMealsCount += qty;

    const title = slotKey.charAt(0).toUpperCase() + slotKey.slice(1);
    summaryParts.push(`${qty}x ${title}`);
    normalizedSelectedSlots[slotKey] = {
      quantity: qty,
      slot_rate_paise: unitRatePaise,
      time_slot: typeof cfg.time_slot === 'string' ? cfg.time_slot : '',
      addons: normalizedAddOns,
    };
  }

  if (totalMealsCount <= 0) {
    return { ok: false, status: 400, error: 'Select at least one valid meal slot to order.' };
  }

  if (baseMealsPaise + verifiedAddOnsPaise <= 0) {
    return {
      ok: false,
      status: 400,
      error: 'Single-meal rate is not configured for this kitchen yet. Choose a plan or try another kitchen.',
    };
  }

  return {
    ok: true,
    itemsSummary: summaryParts.join(', '),
    totalMealsCount,
    baseMealsPaise,
    verifiedAddOnsPaise,
    normalizedSelectedSlots,
  };
}

export const SUBSCRIPTION_RENEWAL_WINDOW_DAYS = 5;

export interface ActiveKitchenSubscriptionSummary {
  id: string;
  provider_id: string;
  plan_id: string;
  plan_name: string;
  plan_type: 'fixed_period' | 'meal_credits';
  price_paid_paise: number;
  starts_at: string;
  expires_at: string;
  days_remaining: number;
  remaining_meal_credits: number | null;
}

function isSingleMealOrderRow(row: any): boolean {
  const pType = String(row.plan_type_snapshot || row.plan_type || '').toLowerCase();
  const pName = String(row.plan_name_snapshot || row.plan_name || '').toLowerCase();
  const initCredits = row.initial_meal_credits != null ? Number(row.initial_meal_credits) : null;
  const durDays = row.duration_days != null ? Number(row.duration_days) : null;
  if (pName.startsWith('single order') || pName.startsWith('pay-per-meal')) return true;
  if (pType === 'meal_credits' && initCredits != null && initCredits <= 3 && (durDays == null || durDays <= 2)) {
    return true;
  }
  return durDays != null && durDays <= 2;
}

export async function resolveActiveSubscriptionForKitchen({
  admin,
  customerId,
  providerId,
  now = new Date(),
}: {
  admin: AdminClient | null;
  customerId: string;
  providerId: string;
  now?: Date;
}): Promise<ActiveKitchenSubscriptionSummary | null> {
  if (!customerId || !providerId) return null;
  const nowMs = now.getTime();
  const candidates: any[] = [];

  if (admin && /^[0-9a-f-]{36}$/i.test(customerId) && /^[0-9a-f-]{36}$/i.test(providerId)) {
    try {
      const { data } = await admin
        .from('subscriptions')
        .select('id,provider_id,plan_id,status,plan_type_snapshot,plan_name_snapshot,price_paid_paise,initial_meal_credits,remaining_meal_credits,starts_at,expires_at')
        .eq('customer_id', customerId)
        .eq('provider_id', providerId)
        .eq('status', 'active')
        .order('expires_at', { ascending: false })
        .limit(10);
      if (Array.isArray(data)) candidates.push(...data);
    } catch {}
  }

  for (const s of platformStore.subscriptions.values()) {
    if (s.customer_id === customerId && s.provider_id === providerId && s.status === 'active') {
      candidates.push(s);
    }
  }

  for (const row of candidates) {
    if (isSingleMealOrderRow(row)) continue;
    const expiresIso = String(row.expires_at || '');
    const expiresMs = expiresIso ? new Date(expiresIso).getTime() : 0;
    if (!Number.isFinite(expiresMs) || expiresMs <= nowMs) continue;

    const pType: 'fixed_period' | 'meal_credits' =
      String(row.plan_type_snapshot || row.plan_type || '') === 'meal_credits'
        ? 'meal_credits'
        : 'fixed_period';
    const remCredits = row.remaining_meal_credits != null ? Number(row.remaining_meal_credits) : null;
    if (pType === 'meal_credits' && remCredits != null && remCredits <= 0) continue;

    const daysRemaining = Math.max(1, Math.ceil((expiresMs - nowMs) / 86_400_000));
    return {
      id: String(row.id),
      provider_id: String(row.provider_id || providerId),
      plan_id: String(row.plan_id || ''),
      plan_name: String(row.plan_name_snapshot || row.plan_name || 'Active Meal Pass'),
      plan_type: pType,
      price_paid_paise: Math.max(0, Number(row.price_paid_paise || 0)),
      starts_at: String(row.starts_at || row.created_at || now.toISOString()),
      expires_at: new Date(expiresMs).toISOString(),
      days_remaining: daysRemaining,
      remaining_meal_credits: remCredits,
    };
  }

  return null;
}

export function evaluateSubscriptionOverlap({
  activeSub,
  targetPlanPricePaise,
  targetPlanIsDaily = false,
  allowRenewal = true,
}: {
  activeSub: ActiveKitchenSubscriptionSummary | null;
  targetPlanPricePaise: number;
  targetPlanIsDaily?: boolean;
  allowRenewal?: boolean;
}):
  | { allowed: true; startsAtOverride: Date | null; mode: 'new' | 'renewal' }
  | { allowed: false; status: 409; code: string; error: string } {
  if (!activeSub || targetPlanIsDaily) {
    return { allowed: true, startsAtOverride: null, mode: 'new' };
  }

  if (activeSub.days_remaining > SUBSCRIPTION_RENEWAL_WINDOW_DAYS) {
    const isUpgradeCandidate = targetPlanPricePaise > activeSub.price_paid_paise;
    return {
      allowed: false,
      status: 409,
      code: isUpgradeCandidate ? 'use_plan_upgrade' : 'active_subscription_exists',
      error: isUpgradeCandidate
        ? 'You already have an active pass here. Use Upgrade Plan for pro-rata savings instead.'
        : 'Your active pass already covers this kitchen. Upgrade your plan or order a single meal instead.',
    };
  }

  if (!allowRenewal) {
    return {
      allowed: false,
      status: 409,
      code: 'renewal_confirmation_required',
      error: 'Confirm next-cycle renewal to schedule this pass after your current one ends.',
    };
  }

  return {
    allowed: true,
    startsAtOverride: new Date(activeSub.expires_at),
    mode: 'renewal',
  };
}
