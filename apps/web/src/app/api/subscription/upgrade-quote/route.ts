import { NextRequest, NextResponse } from 'next/server';
import { getAdminClient } from '@/lib/supabase/admin';
import { requireCustomerIdentity } from '@/lib/auth-session';
import {
  resolveAuthoritativePlan,
  resolveVerifiedUpgradeQuote,
} from '@/lib/checkout-pricing';

export const dynamic = 'force-dynamic';

/**
 * Calculates pro-rata upgrade difference strictly from authoritative database records.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const subscriptionId = String(body.subscription_id || body.subscriptionId || '').trim();
    const targetPlanId = String(body.target_plan_id || body.targetPlanId || '').trim();
    const claimedCustomerId = String(body.customer_id || '').trim();

    if (!subscriptionId || !targetPlanId) {
      return NextResponse.json(
        { success: false, error: 'subscription_id and target_plan_id are required.' },
        { status: 400 }
      );
    }

    const auth = await requireCustomerIdentity(req, claimedCustomerId || undefined);
    if (!auth.ok) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }

    const admin = getAdminClient();
    const providerHint = String(body.provider_id || '').trim();
    const targetPlan = await resolveAuthoritativePlan({
      admin,
      providerId: providerHint,
      planId: targetPlanId,
    });

    if (!targetPlan) {
      return NextResponse.json({ success: false, error: 'Target upgrade plan was not found.' }, { status: 404 });
    }

    const quoteRes = await resolveVerifiedUpgradeQuote({
      admin,
      subscriptionId,
      customerId: auth.userId,
      isAdmin: auth.isAdmin,
      targetPlan,
    });

    if (!quoteRes.ok) {
      return NextResponse.json({ success: false, error: quoteRes.error }, { status: quoteRes.status });
    }

    const {
      currentSub,
      totalDays,
      elapsedDays,
      remainingDays,
      mealsConsumed,
      usedValuePaise,
      residualCreditPaise,
      upgradeFeePaise,
      payablePaise,
    } = quoteRes;
    const targetPriceInr = Math.round(targetPlan.price_paise / 100);
    const payableInr = Math.round(payablePaise / 100);

    return NextResponse.json({
      success: true,
      quote: {
        current_plan_name: currentSub.plan_name || currentSub.plan_name_snapshot || 'Current Pass',
        target_plan_name: targetPlan.name,
        total_days: totalDays,
        elapsed_days: elapsedDays,
        days_remaining: remainingDays,
        meals_consumed: mealsConsumed,
        remaining_credits: currentSub.remaining_meal_credits ?? null,
        current_price_inr: Math.round(Number(currentSub.price_paid_paise || 0) / 100),
        used_value_inr: Math.round(usedValuePaise / 100),
        target_price_inr: targetPriceInr,
        target_plan_price_inr: targetPriceInr,
        residual_credit_inr: Math.round(residualCreditPaise / 100),
        upgrade_fee_inr: Math.round(upgradeFeePaise / 100),
        payable_inr: payableInr,
        upgrade_payable_inr: payableInr,
        payable_paise: payablePaise,
      },
    });
  } catch (err: any) {
    console.error('Upgrade quote error:', err?.message);
    return NextResponse.json(
      { success: false, error: 'Unable to calculate upgrade quote right now. Try again shortly.' },
      { status: 500 }
    );
  }
}
