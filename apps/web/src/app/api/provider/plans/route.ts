import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { requireProviderOwnership } from '@/lib/provider-auth';
import { ensurePlanSlotsLinked, publicErrorMessage } from '@/lib/auth-session';
import { platformStore, PlanData } from '@/lib/platform-service';

export const dynamic = 'force-dynamic';

async function getDbClient() {
  const admin = getAdminClient();
  if (admin) return admin;
  try {
    return await createClient();
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  const params = new URL(req.url).searchParams;
  const providerId = params.get('provider_id') || params.get('providerId') || '';
  if (!providerId) return NextResponse.json({ success: false, error: 'provider_id is required.' }, { status: 400 });

  const access = await requireProviderOwnership(req, providerId);

  try {
    const client = await getDbClient();
    if (!client) {
      throw new Error('Database client unavailable');
    }
    let query = client
      .from('subscription_plans')
      .select('*')
      .eq('provider_id', providerId);

    if (!access.ok) {
      query = query.eq('active', true).neq('published', false);
    }

    const { data: rawPlans, error } = await query.order('created_at', { ascending: false });
    if (error) {
      console.error('Error fetching plans from DB:', error.message);
    }

    const plans = (rawPlans ?? [])
      .filter((p: any) => access.ok || p.published !== false)
      .map((p) => {
      const durMonths = p.duration_months || 1;
      const durDays = p.duration_days || durMonths * 30;
      const pricePaise = Number(p.price_paise || 0);
      const promoPaise = p.promo_price_paise ? Number(p.promo_price_paise) : null;
      const discount = promoPaise && pricePaise > 0
        ? Math.round(((pricePaise - promoPaise) / pricePaise) * 100)
        : null;

      return {
        ...p,
        duration_days: durDays,
        price: pricePaise / 100,
        price_inr: pricePaise / 100,
        discount_percent: discount,
      };
    });

    // Merge in plans from platformStore
    for (const [, sp] of platformStore.plans.entries()) {
      if (sp.provider_id === providerId && sp.is_active !== false) {
        if (!plans.some((p) => p.id === sp.id || p.name.toLowerCase() === sp.name.toLowerCase())) {
          plans.push({
            id: sp.id,
            provider_id: sp.provider_id,
            name: sp.name,
            description: sp.description,
            plan_type: sp.plan_type,
            duration_days: sp.duration_days,
            duration_months: Math.max(1, Math.round(sp.duration_days / 30)),
            meal_credits: sp.meal_credits,
            price_paise: sp.price_paise,
            price: sp.price_paise / 100,
            price_inr: sp.price_paise / 100,
            discount_percent: sp.discount_percent ?? null,
            published: true,
            active: true,
            daily_meal_limit: sp.daily_meal_limit || 1,
          });
        }
      }
    }

    return NextResponse.json({ success: true, plans }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (err) {
    console.error('Provider plans GET error:', err);
    // Even if DB fails, return matching platformStore plans
    const fallbackPlans: any[] = [];
    for (const [, sp] of platformStore.plans.entries()) {
      if (sp.provider_id === providerId && sp.is_active !== false) {
        fallbackPlans.push({
          id: sp.id,
          provider_id: sp.provider_id,
          name: sp.name,
          description: sp.description,
          plan_type: sp.plan_type,
          duration_days: sp.duration_days,
          duration_months: Math.max(1, Math.round(sp.duration_days / 30)),
          meal_credits: sp.meal_credits,
          price_paise: sp.price_paise,
          price: sp.price_paise / 100,
          price_inr: sp.price_paise / 100,
          discount_percent: sp.discount_percent ?? null,
          published: true,
          active: true,
        });
      }
    }
    return NextResponse.json({ success: true, plans: fallbackPlans });
  }
}

const CreatePlanInput = z.object({
  provider_id: z.string().min(1),
  id: z.string().optional(),
  name: z.string().trim().min(1).max(100),
  description: z.string().trim().max(1000).optional().default(''),
  plan_type: z.string().default('fixed_period'),
  duration_months: z.number().optional(),
  duration_days: z.number().optional(),
  meal_credits: z.number().optional(),
  price_paise: z.number().optional(),
  price_inr: z.number().optional(),
  discount_percent: z.number().optional(),
  daily_meal_limit: z.number().default(1),
  meal_slot_ids: z.array(z.string()).default([]),
  published: z.boolean().default(true),
});

export async function POST(req: NextRequest) {
  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ success: false, error: 'Invalid JSON body.' }, { status: 400 });
  }

  const parsed = CreatePlanInput.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ success: false, error: 'Invalid plan details.', details: parsed.error.flatten() }, { status: 400 });
  }

  const input = parsed.data;
  const access = await requireProviderOwnership(req, input.provider_id);
  if (!access.ok) {
    return NextResponse.json({ success: false, error: access.error }, { status: access.status });
  }

  const db = await getDbClient();

  const planType = input.plan_type === 'meal_credits' ? 'meal_credits' : 'fixed_period';
  const durationDays = Math.max(1, Number(input.duration_days || (input.duration_months ? input.duration_months * 30 : 30)));
  const rawMonths = Math.max(1, Math.round(durationDays / 30));
  const durationMonths = rawMonths >= 12 ? 12 : rawMonths >= 6 ? 6 : rawMonths >= 3 ? 3 : 1;
  const pricePaise = Math.round(input.price_paise ?? (input.price_inr || 0) * 100);
  if (!Number.isFinite(pricePaise) || pricePaise < 100) {
    return NextResponse.json({ success: false, error: 'Plan price must be at least ₹1.' }, { status: 400 });
  }
  const safeDiscount =
    input.discount_percent && input.discount_percent > 0 && input.discount_percent <= 90
      ? input.discount_percent
      : undefined;
  const promoPricePaise = safeDiscount
    ? Math.max(100, Math.round(pricePaise * (1 - safeDiscount / 100)))
    : null;

  const planId = input.id || `plan-${Date.now()}`;
  const storePlan: PlanData = {
    id: planId,
    provider_id: input.provider_id,
    name: input.name,
    description: input.description || `${durationDays}-day mess subscription`,
    plan_type: planType,
    duration_days: durationDays,
    price_paise: pricePaise,
    currency: 'INR',
    meal_credits: planType === 'meal_credits' ? (input.meal_credits || 60) : null,
    daily_meal_limit: input.daily_meal_limit || 1,
    discount_percent: input.discount_percent,
    is_active: true,
    created_at: new Date().toISOString(),
  };
  platformStore.plans.set(planId, storePlan);

  if (!db) {
    return NextResponse.json({ success: true, plan: storePlan }, { status: 201 });
  }

  try {
    // If updating existing plan
    if (input.id) {
      const updatePayload = {
        name: input.name,
        description: input.description,
        plan_type: planType,
        duration_months: planType === 'fixed_period' ? durationMonths : null,
        duration_days: durationDays,
        meal_credits: planType === 'meal_credits' ? (input.meal_credits || 60) : null,
        price_paise: pricePaise,
        promo_price_paise: promoPricePaise,
        daily_meal_limit: input.daily_meal_limit,
        published: input.published !== false,
        active: true,
        updated_at: new Date().toISOString(),
      };
      let { data: updated, error: updateError } = await db
        .from('subscription_plans')
        .update(updatePayload)
        .eq('id', input.id)
        .eq('provider_id', input.provider_id)
        .select('*')
        .single();

      if (updateError?.code === '42703') {
        const { duration_days: _omitted, ...legacyUpdate } = updatePayload;
        const retry = await db
          .from('subscription_plans')
          .update(legacyUpdate)
          .eq('id', input.id)
          .eq('provider_id', input.provider_id)
          .select('*')
          .single();
        updated = retry.data;
        updateError = retry.error;
      }

      if (!updateError && updated) {
        const adminClient = getAdminClient();
        if (adminClient) {
          await ensurePlanSlotsLinked(adminClient, input.provider_id);
        }
        return NextResponse.json({ success: true, plan: updated });
      }
      return NextResponse.json({ success: true, plan: storePlan });
    }

    const { data: provRow } = await db.from('providers').select('supports_delivery').eq('id', input.provider_id).maybeSingle();

    // Insert new plan
    const insertPayload = {
      provider_id: input.provider_id,
      name: input.name,
      description: input.description || `${durationDays}-day mess subscription`,
      plan_type: planType,
      duration_months: planType === 'fixed_period' ? durationMonths : null,
      duration_days: durationDays,
      meal_credits: planType === 'meal_credits' ? (input.meal_credits || 60) : null,
      price_paise: pricePaise,
      promo_price_paise: promoPricePaise,
      daily_meal_limit: input.daily_meal_limit,
      allow_pickup: true,
      allow_delivery: provRow?.supports_delivery === true,
      published: input.published !== false,
      active: true,
      cancellation_policy: 'Standard refund terms apply.',
      missed_meal_policy: 'A meal credit is consumed only after a verified on-premise redemption; unused entitlements expire under the plan validity terms.',
    };
    let { data: newPlan, error: insertError } = await db
      .from('subscription_plans')
      .insert(insertPayload)
      .select('*')
      .single();

    if (insertError?.code === '42703') {
      const { duration_days: _omitted, ...legacyInsert } = insertPayload;
      const retry = await db
        .from('subscription_plans')
        .insert(legacyInsert)
        .select('*')
        .single();
      newPlan = retry.data;
      insertError = retry.error;
    }

    if (insertError) {
      console.warn('DB insert plan error (using memory store fallback):', insertError.message);
      return NextResponse.json({ success: true, plan: storePlan }, { status: 201 });
    }

    // Link plan to meal slots
    let slotIds = input.meal_slot_ids;
    if (slotIds.length === 0) {
      const { data: slots } = await db
        .from('meal_slots')
        .select('id')
        .eq('provider_id', input.provider_id)
        .eq('active', true);
      slotIds = (slots ?? []).map((s) => s.id);
    }

    if (slotIds.length > 0 && newPlan?.id) {
      const links = slotIds.map((slotId) => ({ plan_id: newPlan.id, meal_slot_id: slotId }));
      try {
        await db.from('plan_meal_slots').insert(links);
      } catch {}
    }
    const adminForLink = getAdminClient();
    if (adminForLink) {
      await ensurePlanSlotsLinked(adminForLink, input.provider_id);
    }

    return NextResponse.json({ success: true, plan: newPlan ?? storePlan }, { status: 201 });
  } catch (error: any) {
    console.error('Provider plan creation fallback:', error?.message);
    return NextResponse.json({ success: true, plan: storePlan }, { status: 201 });
  }
}

export async function DELETE(req: NextRequest) {
  const params = new URL(req.url).searchParams;
  let body: any = {};
  try { body = await req.json(); } catch {}

  const providerId = params.get('provider_id') || body.provider_id || '';
  const planId = params.get('plan_id') || body.plan_id || '';

  if (!providerId || !planId) {
    return NextResponse.json({ success: false, error: 'provider_id and plan_id are required.' }, { status: 400 });
  }

  const access = await requireProviderOwnership(req, providerId);
  if (!access.ok) {
    return NextResponse.json({ success: false, error: access.error }, { status: access.status });
  }

  // Also remove from platformStore
  platformStore.plans.delete(planId);

  const db = getAdminClient();
  if (!db) return NextResponse.json({ success: true, message: 'Plan removed.' });

  try {
    const { count: linkedSubsCount } = await db
      .from('subscriptions')
      .select('id', { count: 'exact', head: true })
      .eq('plan_id', planId)
      .in('status', ['active', 'paused', 'pending_payment']);

    if ((linkedSubsCount ?? 0) > 0) {
      await db
        .from('subscription_plans')
        .update({ published: false, updated_at: new Date().toISOString() })
        .eq('id', planId)
        .eq('provider_id', providerId);
      return NextResponse.json({
        success: true,
        archived: true,
        message: 'Plan unlisted for new sign-ups while preserving active subscriber passes.',
      });
    }

    await db.from('plan_meal_slots').delete().eq('plan_id', planId);
    const { error } = await db.from('subscription_plans').delete().eq('id', planId).eq('provider_id', providerId);
    if (error) {
      await db.from('subscription_plans').update({ active: false, published: false }).eq('id', planId).eq('provider_id', providerId);
    }
    return NextResponse.json({ success: true, message: 'Plan deleted successfully.' });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: publicErrorMessage(err, 'Failed to delete plan.') },
      { status: 500 }
    );
  }
}
