import { describe, expect, it, beforeEach } from 'vitest';
import { platformStore } from '../lib/platform-service';
import { computeProratedUpgradeQuote, resolveVerifiedUpgradeQuote } from '../lib/checkout-pricing';
import { canonicalizeHinglish, isWithinDiscoveryRange, scoreDishQueryMatch } from '../lib/dish-search-engine';
import { normalizeSubscriptionStart, toIndiaDateString } from '../lib/ist-date';
import { computeKitchenForecast } from '../lib/ai-service';

describe('Thali V3: DSA Proration, Hinglish Search, Dual Geo-Radius & IST Dates', () => {
  beforeEach(() => {
    platformStore.subscriptions.clear();
  });

  it('computes Hotstar-style dual-consumption bounded proration with platform upgrade fee', () => {
    const res = computeProratedUpgradeQuote({
      currentPlanType: 'fixed_period',
      pricePaidPaise: 180000, // ₹1800
      durationDays: 30,
      elapsedDays: 10, // 1/3 time elapsed
      remainingDays: 20,
      mealsConsumed: 12, // 12 / 60 = 0.2 meal usage -> bounded by time (1/3)
      dailyMealLimit: 2,
      targetPlanPricePaise: 300000, // ₹3000
      upgradeFeePaise: 2500, // ₹25 platform upgrade fee
    });

    expect(res.residualCreditPaise).toBe(120000); // ₹1200 credited
    expect(res.usedValuePaise).toBe(60000);
    expect(res.payablePaise).toBe(182500); // ₹1800 diff + ₹25 fee = ₹1825

    // Heavy meal consumer within few days: meal ratio dominates elapsed time ratio
    const heavyRes = computeProratedUpgradeQuote({
      currentPlanType: 'fixed_period',
      pricePaidPaise: 180000,
      durationDays: 30,
      elapsedDays: 5, // 1/6 time
      remainingDays: 25,
      mealsConsumed: 45, // 45 / 60 = 0.75 usage
      dailyMealLimit: 2,
      targetPlanPricePaise: 300000,
      upgradeFeePaise: 2500,
    });
    expect(heavyRes.residualCreditPaise).toBe(45000);
    expect(heavyRes.payablePaise).toBe(257500);

    // Premium Flex (meal_credits): prorates strictly by remaining credits
    const flexRes = computeProratedUpgradeQuote({
      currentPlanType: 'meal_credits',
      pricePaidPaise: 180000,
      durationDays: 45,
      elapsedDays: 12,
      remainingDays: 33,
      mealsConsumed: 12,
      initialMealCredits: 30,
      remainingMealCredits: 18,
      targetPlanPricePaise: 300000,
      upgradeFeePaise: 2500,
    });
    expect(flexRes.residualCreditPaise).toBe(108000);
    expect(flexRes.payablePaise).toBe(194500);
  });

  it('rejects equal or lower-priced plan upgrades in resolveVerifiedUpgradeQuote', async () => {
    const subId = 'sub-v3-upgrade-check';
    platformStore.subscriptions.set(subId, {
      id: subId,
      customer_id: 'cust-1',
      provider_id: 'prov-1',
      plan_id: 'plan-basic',
      plan_type: 'fixed_period',
      plan_name: 'Basic Early Plan',
      status: 'active',
      price_paid_paise: 180000,
      duration_days: 30,
      starts_at: new Date(Date.now() - 5 * 86400000).toISOString(),
      expires_at: new Date(Date.now() + 25 * 86400000).toISOString(),
      created_at: new Date().toISOString(),
    });

    const quote = await resolveVerifiedUpgradeQuote({
      admin: null,
      subscriptionId: subId,
      customerId: 'cust-1',
      isAdmin: false,
      targetPlan: {
        id: 'plan-same',
        provider_id: 'prov-1',
        name: 'Same Value Plan',
        plan_type: 'fixed_period',
        duration_days: 30,
        meal_credits: null,
        price_paise: 180000,
        terms_version: '1',
      },
    });

    expect(quote.ok).toBe(false);
    if (!quote.ok) {
      expect(quote.status).toBe(400);
    }
  });

  it('handles Hinglish phonetic variants and culinary Word2Vec semantic clusters', () => {
    expect(canonicalizeHinglish('aalo')).toBe('alu');
    expect(canonicalizeHinglish('aalu')).toBe('alu');
    expect(canonicalizeHinglish('aloo')).toBe('alu');

    expect(scoreDishQueryMatch('aalo', ['Aloo Paratha with Curd'])).toBeGreaterThanOrEqual(0.9);
    expect(scoreDishQueryMatch('panir', ['Matar Paneer Thali'])).toBeGreaterThanOrEqual(0.9);
    expect(scoreDishQueryMatch('chapati', ['4 Phulka Roti & Dal Tadka'])).toBeGreaterThanOrEqual(0.7);
    expect(scoreDishQueryMatch('pizza', ['Rajma Chawal & Mix Veg'])).toBe(0);
  });

  it('enforces dual geo-radius (12km delivery vs 4.5km pickup) and city isolation', () => {
    // Delivery kitchen reachable at 9.5 km
    expect(
      isWithinDiscoveryRange({
        hasUserCoords: true,
        userCity: 'Noida',
        providerCity: 'Noida',
        providerLocality: 'Sector 62',
        supportsDelivery: true,
        distanceKm: 9.5,
      })
    ).toBe(true);

    // Pickup-only kitchen filtered out at 9.5 km, kept at 3.2 km
    expect(
      isWithinDiscoveryRange({
        hasUserCoords: true,
        userCity: 'Noida',
        providerCity: 'Noida',
        providerLocality: 'Sector 62',
        supportsDelivery: false,
        distanceKm: 9.5,
      })
    ).toBe(false);
    expect(
      isWithinDiscoveryRange({
        hasUserCoords: true,
        userCity: 'Noida',
        providerCity: 'Noida',
        providerLocality: 'Sector 62',
        supportsDelivery: false,
        distanceKm: 3.2,
      })
    ).toBe(true);

    // Hyderabad user must not see Noida kitchen lacking coordinates
    expect(
      isWithinDiscoveryRange({
        hasUserCoords: true,
        userCity: 'Hyderabad',
        providerCity: 'Noida',
        providerLocality: 'Sector 62',
        supportsDelivery: true,
        distanceKm: null,
      })
    ).toBe(false);
  });

  it('normalizes today IST subscription start immediately and future date to +05:30 midnight', () => {
    const fixedNow = new Date('2026-11-30T08:00:00+05:30');
    const todayIst = toIndiaDateString(fixedNow);
    expect(todayIst).toBe('2026-11-30');

    const startToday = normalizeSubscriptionStart('2026-11-30', fixedNow);
    expect(startToday.getTime()).toBe(fixedNow.getTime());

    const startFuture = normalizeSubscriptionStart('2026-12-05', fixedNow);
    expect(startFuture.toISOString()).toBe('2026-12-04T18:30:00.000Z');
  });

  it('computes 7-day trend and active plan mix in computeKitchenForecast', () => {
    const forecast = computeKitchenForecast({
      subscriptions: [
        { id: 's1', status: 'active', plan_type_snapshot: 'fixed_period', duration_days: 30, customer_id: 'c1' },
        { id: 's2', status: 'active', plan_type_snapshot: 'meal_credits', initial_meal_credits: 30, duration_days: 45, customer_id: 'c2' },
        { id: 's3', status: 'active', plan_type_snapshot: 'fixed_period', duration_days: 1, customer_id: 'c3' },
      ],
      eventsToday: [],
      redemptionsLast28Days: [
        { id: 'r1', redeemed_at: '2026-11-30T07:00:00.000Z' }, // 12:30 PM IST on Nov 30
        { id: 'r2', redeemed_at: '2026-11-30T08:00:00.000Z' },
        { id: 'r3', redeemed_at: '2026-11-29T07:00:00.000Z' },
      ],
      targetDateStr: '2026-11-30',
      supportsDelivery: true,
      avgMealPriceInr: 80,
    });

    expect(forecast.daily_trend).toHaveLength(7);
    expect(forecast.daily_trend[6]).toMatchObject({ date: '2026-11-30', plates_served: 2, estimated_revenue_inr: 160 });
    expect(forecast.daily_trend[5]).toMatchObject({ date: '2026-11-29', plates_served: 1, estimated_revenue_inr: 80 });
    expect(forecast.plan_mix).toEqual({
      early_plan_count: 1,
      premium_flex_count: 1,
      single_meal_count: 1,
      total_active: 3,
    });
  });
});
