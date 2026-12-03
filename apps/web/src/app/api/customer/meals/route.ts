import { NextRequest, NextResponse } from 'next/server';
import { getAdminClient } from '@/lib/supabase/admin';
import { platformStore } from '@/lib/platform-service';
import { getIndiaDateString } from '@/lib/crypto';
import { addPartnerNotification } from '@/lib/partner-notifications';
import { requireCustomerIdentity } from '@/lib/auth-session';
import { getIndiaWeekdayName, toIndiaDateString } from '@/lib/ist-date';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';

function isoDayOfWeek1To7(dateStr: string): number {
  const d = new Date(`${dateStr}T12:00:00+05:30`);
  const day = d.getUTCDay();
  return day === 0 ? 7 : day;
}

function addDays(dateStr: string, offset: number): string {
  const d = new Date(`${dateStr}T12:00:00+05:30`);
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
}

function displayClock(val?: string | null): string {
  if (!val) return '';
  const [hStr, mStr] = val.split(':');
  const h = Number(hStr);
  if (isNaN(h)) return val;
  const suf = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return `${h12}:${(mStr || '00').slice(0, 2)} ${suf}`;
}

export async function GET(req: NextRequest) {
  const params = new URL(req.url).searchParams;
  const customerIdParam = params.get('customer_id')?.trim() || '';
  const dateStr = params.get('date')?.trim() || getIndiaDateString();

  if (!customerIdParam) {
    return NextResponse.json({ success: false, error: 'customer_id is required.' }, { status: 400 });
  }

  const auth = await requireCustomerIdentity(req, customerIdParam);
  if (!auth.ok) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
  }
  const customerId = auth.userId;

  const admin = getAdminClient();
  let subs: any[] = [];
  let events: any[] = [];
  let redemptions: any[] = [];
  let providerSlots: any[] = [];
  let providerMenuItems: any[] = [];

  if (admin) {
    try {
      const { data: dbSubs } = await admin
        .from('subscriptions')
        .select('*, providers:provider_id(id,display_name,locality,city,public_phone,latitude,longitude,supports_pickup,supports_delivery)')
        .eq('customer_id', customerId)
        .in('status', ['active', 'paused', 'pending_payment'])
        .order('created_at', { ascending: false });

      subs = dbSubs ?? [];

      if (subs.length > 0) {
        const providerIds = Array.from(new Set(subs.map((s) => s.provider_id)));
        const weekStart = addDays(dateStr, -3);
        const weekEnd = addDays(dateStr, 6);

        const [evRes, redRes, slotsRes, itemsRes] = await Promise.all([
          admin
            .from('daily_meal_events')
            .select('*')
            .eq('customer_id', customerId)
            .gte('service_date', weekStart)
            .lte('service_date', weekEnd)
            .then((r) => r, () => ({ data: [] as any[] })),
          admin
            .from('meal_redemptions')
            .select('id,provider_id,redeemed_at,meal_bookings(service_date,meal_slots(name))')
            .eq('customer_id', customerId)
            .order('redeemed_at', { ascending: false })
            .limit(40)
            .then((r) => r, () => ({ data: [] as any[] })),
          admin.from('meal_slots').select('*').in('provider_id', providerIds).eq('active', true),
          admin.from('menu_items').select('*').in('provider_id', providerIds).eq('active', true),
        ]);

        events = (evRes as any)?.data ?? [];
        redemptions = (redRes as any)?.data ?? [];
        providerSlots = (slotsRes.data ?? []).filter((s: any) => String(s.name || '').trim().toLowerCase() !== 'all');
        providerMenuItems = itemsRes.data ?? [];
      }
    } catch (e: any) {
      console.warn('customer/meals GET error:', e?.message);
    }
  }

  if (subs.length === 0) {
    for (const s of platformStore.subscriptions.values()) {
      if (s.customer_id === customerId && (s.status === 'active' || (s as any).status === 'paused' || s.status === 'pending_payment')) {
        const prov = platformStore.providers.get(s.provider_id);
        subs.push({
          ...s,
          providers: prov
            ? { id: prov.id, display_name: prov.display_name, locality: prov.locality, city: prov.city, public_phone: prov.phone }
            : { id: s.provider_id, display_name: 'Mess Partner' },
        });
      }
    }
    for (const ev of platformStore.dailyMealEvents.values()) {
      if (ev.customer_id === customerId) events.push(ev);
    }
  }

  // Prioritize active passes first, then paused, then pending today single-meal orders
  subs.sort((a, b) => {
    const rank = (s: any) => (s.status === 'active' ? 0 : s.status === 'paused' ? 1 : 2);
    return rank(a) - rank(b);
  });

  if (subs.length === 0) {
    return NextResponse.json({
      success: true,
      date: dateStr,
      has_active_subscription: false,
      is_break_day: true,
      week_days: [],
      meals: [],
    });
  }

  const parseRepeatDays = (s: any): number[] =>
    Array.isArray(s.repeat_days) && s.repeat_days.length > 0
      ? s.repeat_days.map((n: any) => Number(n))
      : [1, 2, 3, 4, 5, 6, 7];

  const isSubPausedOnDate = (s: any, dStr: string): boolean => {
    if (s.status !== 'paused') return false;
    const pStart = toIndiaDateString(s.pause_started_at || s.pause_starts_at);
    const pEnd = toIndiaDateString(s.pause_ends_at);
    if (pStart && pEnd) {
      return dStr >= pStart && dStr <= pEnd;
    }
    return true;
  };

  const isSubValidOnDate = (s: any, dStr: string): boolean => {
    const startIso = toIndiaDateString(s.starts_at);
    const endIso = toIndiaDateString(s.expires_at);
    if (startIso && dStr < startIso) return false;
    if (endIso && dStr > endIso) return false;
    if (isSubPausedOnDate(s, dStr)) return false;
    const credits = s.remaining_meal_credits;
    if ((s.plan_type_snapshot === 'meal_credits' || s.plan_type === 'meal_credits') && credits !== null && credits !== undefined && Number(credits) <= 0) {
      return false;
    }
    if (s.status === 'pending_payment') {
      const createdIst = toIndiaDateString(s.created_at) || startIso;
      return createdIst === dStr;
    }
    const rDays = parseRepeatDays(s);
    const isSingleDayOrder = Number(s.duration_days || 0) === 1;
    return isSingleDayOrder || rDays.includes(isoDayOfWeek1To7(dStr));
  };

  const validSubsOnDate = subs.filter((s) => isSubValidOnDate(s, dateStr));
  const primarySub = validSubsOnDate[0] || subs[0];
  const primaryProvider = Array.isArray(primarySub.providers) ? primarySub.providers[0] : primarySub.providers;

  const dow = isoDayOfWeek1To7(dateStr);
  const mondayStr = addDays(dateStr, -(dow - 1));
  const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const weekDays = dayNames.map((label, idx) => {
    const dIso = addDays(mondayStr, idx);
    const daySubs = subs.filter((s) => isSubValidOnDate(s, dIso));
    const dayEvents = events.filter((e) => e.service_date === dIso);
    const hasSkip = dayEvents.some((e) => e.status === 'skipped');
    const allDelivered = dayEvents.length > 0 && dayEvents.every((e) => e.status === 'delivered');

    let indicator = 'scheduled';
    if (daySubs.length === 0) indicator = 'break_day';
    else if (allDelivered) indicator = 'completed';
    else if (hasSkip) indicator = 'skipped';

    return {
      date: dIso,
      day_label: label,
      day_number: Number(dIso.slice(8, 10)),
      is_selected: dIso === dateStr,
      indicator,
    };
  });

  if (validSubsOnDate.length === 0) {
    const futureStarts = subs
      .filter((s) => s.status === 'active' || s.status === 'paused')
      .map((s) => toIndiaDateString(s.starts_at))
      .filter((iso) => Boolean(iso && iso > dateStr))
      .sort();
    const upcomingStartDate = futureStarts[0] || null;
    const anyPaused = subs.some((s) => isSubPausedOnDate(s, dateStr));
    const hasAnyPass = subs.some((s) => s.status === 'active' || s.status === 'paused');

    return NextResponse.json(
      {
        success: true,
        date: dateStr,
        has_active_subscription: hasAnyPass,
        subscription_id: primarySub.id,
        provider_id: primarySub.provider_id,
        provider_name: primaryProvider?.display_name || 'Mess Partner',
        is_break_day: !upcomingStartDate,
        is_paused: anyPaused,
        upcoming_start_date: upcomingStartDate,
        week_days: weekDays,
        meals: [],
      },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  }

  const targetWeekdayName = getIndiaWeekdayName(dateStr);
  const meals: any[] = [];
  const defaultSlotDefs = [
    { id: 'breakfast', name: 'BREAKFAST', starts_at_local: '07:30:00', ends_at_local: '09:30:00', booking_cutoff_minutes: 90 },
    { id: 'lunch', name: 'LUNCH', starts_at_local: '12:00:00', ends_at_local: '14:00:00', booking_cutoff_minutes: 90 },
    { id: 'snacks', name: 'SNACKS', starts_at_local: '16:30:00', ends_at_local: '18:30:00', booking_cutoff_minutes: 60 },
    { id: 'dinner', name: 'DINNER', starts_at_local: '19:30:00', ends_at_local: '21:30:00', booking_cutoff_minutes: 90 },
  ];

  // Prioritize active subs first, then today's single/pending orders; deduplicate per provider+slot
  const seenProviderSlot = new Set<string>();
  for (const sub of validSubsOnDate) {
    const provObj = Array.isArray(sub.providers) ? sub.providers[0] : sub.providers;
    const pSlots = providerSlots.filter((s) => s.provider_id === sub.provider_id);
    const dedupSlots: any[] = [];
    const seenNames = new Set<string>();
    for (const s of pSlots) {
      const k = String(s.name || '').trim().toLowerCase();
      if (!k || seenNames.has(k)) continue;
      seenNames.add(k);
      dedupSlots.push(s);
    }
    const slotDefs = dedupSlots.length > 0 ? dedupSlots : defaultSlotDefs;
    const selectedSlotsConfig: Record<string, any> =
      sub.selected_slots && typeof sub.selected_slots === 'object' ? sub.selected_slots : {};
    const hasSlotSelection = Object.keys(selectedSlotsConfig).length > 0;
    const activeSlotDefs = hasSlotSelection
      ? slotDefs.filter((slotRow) => Boolean(selectedSlotsConfig[String(slotRow.name || '').toLowerCase()]))
      : slotDefs;

    for (const slotRow of activeSlotDefs.length > 0 ? activeSlotDefs : slotDefs) {
      const slotUpper = String(slotRow.name || '').toUpperCase();
      const slotKey = slotUpper.toLowerCase();
      const dedupKey = `${sub.provider_id}_${slotUpper}`;
      if (seenProviderSlot.has(dedupKey)) continue;
      seenProviderSlot.add(dedupKey);

      const ev = events.find((e) => e.subscription_id === sub.id && e.service_date === dateStr && e.slot === slotUpper);
      const redeemed = redemptions.some(
        (r: any) =>
          (!r.provider_id || r.provider_id === sub.provider_id) &&
          r.meal_bookings?.service_date === dateStr &&
          String(r.meal_bookings?.meal_slots?.name || '').toUpperCase() === slotUpper
      );

      const allSlotDishes = providerMenuItems.filter(
        (i: any) =>
          i.provider_id === sub.provider_id &&
          !i.is_add_on &&
          (i.meal_slot_id === slotRow.id || (i.description || '').toLowerCase().includes(slotKey))
      );
      const daySpecificDishes = allSlotDishes.filter((i: any) => i.day_of_week === targetWeekdayName);
      const dailyFallbackDishes = allSlotDishes.filter((i: any) => !i.day_of_week || i.day_of_week === 'Daily');
      const resolvedDishes = (daySpecificDishes.length > 0 ? [...daySpecificDishes, ...dailyFallbackDishes] : allSlotDishes).map(
        (i: any) => i.name
      );

      const storeMenu =
        platformStore.menus.get(`${sub.provider_id}_${targetWeekdayName}_${slotUpper}`) ||
        platformStore.menus.get(`${sub.provider_id}_Daily_${slotUpper}`);
      const itemsSummary =
        resolvedDishes.length > 0
          ? resolvedDishes.join(' · ')
          : storeMenu?.items_included?.join(' · ') || 'Chef daily special menu';

      const preferredWindow =
        ev?.custom_time_slot ||
        selectedSlotsConfig[slotKey]?.time_slot ||
        `${displayClock(slotRow.starts_at_local)} - ${displayClock(slotRow.ends_at_local)}`;

      const status = redeemed
        ? 'delivered'
        : sub.status === 'pending_payment'
          ? 'pending_payment'
          : ev?.status || 'scheduled';

      const effectiveFulfillment =
        ev?.fulfillment_mode ||
        sub.fulfillment_mode ||
        (sub.packaging_preference === 'dine_in'
          ? 'pickup'
          : provObj?.supports_delivery === true
            ? 'delivery'
            : 'pickup');

      meals.push({
        id: ev?.id || `${sub.id}_${dateStr}_${slotUpper}`,
        subscription_id: sub.id,
        provider_id: sub.provider_id,
        provider_name: provObj?.display_name || 'Mess Partner',
        provider_locality: provObj?.locality || '',
        provider_phone: provObj?.public_phone || '',
        provider_lat: provObj?.latitude ? Number(provObj.latitude) : null,
        provider_lng: provObj?.longitude ? Number(provObj.longitude) : null,
        supports_delivery: provObj?.supports_delivery === true,
        service_date: dateStr,
        slot: slotUpper,
        slot_label: slotUpper.slice(0, 1) + slotUpper.slice(1).toLowerCase(),
        menu_summary: itemsSummary,
        time_window: preferredWindow,
        status,
        fulfillment_mode: effectiveFulfillment,
        instructions: ev?.instructions || sub.delivery_instructions || '',
        eta_minutes: ev?.eta_minutes || null,
        rider_name: ev?.rider_name || null,
        rider_phone: ev?.rider_phone || null,
        rider_lat: ev?.rider_lat != null ? Number(ev.rider_lat) : null,
        rider_lng: ev?.rider_lng != null ? Number(ev.rider_lng) : null,
        rider_updated_at: ev?.rider_updated_at || null,
        cutoff_time: displayClock(slotRow.starts_at_local),
      });
    }
  }

  const skipAllowance = Number(primarySub.skip_allowance ?? 2);
  const skipsUsed = Number(primarySub.skips_used ?? 0);

  return NextResponse.json(
    {
      success: true,
      date: dateStr,
      has_active_subscription: true,
      subscription_id: primarySub.id,
      provider_id: primarySub.provider_id,
      provider_name: primaryProvider?.display_name || 'Mess Partner',
      provider_phone: primaryProvider?.public_phone || '',
      is_break_day: false,
      upcoming_start_date: null,
      skip_allowance: skipAllowance,
      skips_used: skipsUsed,
      remaining_skips: Math.max(0, skipAllowance - skipsUsed),
      week_days: weekDays,
      meals,
    },
    { headers: { 'Cache-Control': 'private, no-store' } }
  );
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const action = String(body.action || '').trim();
  const subscriptionId = String(body.subscription_id || '').trim();
  const claimedCustomerId = String(body.customer_id || '').trim();
  const providerId = String(body.provider_id || '').trim();
  const serviceDate = String(body.service_date || getIndiaDateString()).trim();
  const slot = String(body.slot || '').toUpperCase().trim();

  if (!action || !subscriptionId || !claimedCustomerId || !providerId || !slot) {
    return NextResponse.json(
      { success: false, error: 'action, subscription_id, customer_id, provider_id, and slot are required.' },
      { status: 400 }
    );
  }

  const auth = await requireCustomerIdentity(req, claimedCustomerId);
  if (!auth.ok) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
  }
  const customerId = auth.userId;

  const admin = getAdminClient();
  const memKey = `${subscriptionId}_${serviceDate}_${slot}`;
  const nowIso = new Date().toISOString();

  // Verify subscription ownership before any mutation (`skip`, `reschedule`, or `instruction`)
  let verifiedSub: any = null;
  if (admin) {
    const { data: sub } = await admin
      .from('subscriptions')
      .select('id,skip_allowance,skips_used,customer_id,provider_id,status')
      .eq('id', subscriptionId)
      .maybeSingle();
    verifiedSub = sub;
  }
  if (!verifiedSub) {
    verifiedSub = platformStore.subscriptions.get(subscriptionId) || null;
  }
  if (!verifiedSub) {
    return NextResponse.json({ success: false, error: 'Subscription not found.' }, { status: 404 });
  }
  if (!auth.isAdmin && verifiedSub.customer_id !== customerId) {
    return NextResponse.json({ success: false, error: 'You cannot modify this meal.' }, { status: 403 });
  }
  if (verifiedSub.provider_id && verifiedSub.provider_id !== providerId) {
    return NextResponse.json({ success: false, error: 'Subscription does not match kitchen.' }, { status: 400 });
  }

  if (action === 'skip') {
    const skipAllowance = Number(verifiedSub.skip_allowance ?? 2);
    const skipsUsed = Number(verifiedSub.skips_used ?? 0);

    if (admin) {
      const { data: existingEv } = await admin
        .from('daily_meal_events')
        .select('id,status')
        .eq('subscription_id', subscriptionId)
        .eq('service_date', serviceDate)
        .eq('slot', slot)
        .maybeSingle();

      if (existingEv?.status === 'skipped') {
        return NextResponse.json({
          success: true,
          event: existingEv,
          remaining_skips: Math.max(0, skipAllowance - skipsUsed),
          message: `${slot} is already skipped for ${serviceDate}.`,
        });
      }

      if (skipsUsed >= skipAllowance) {
        return NextResponse.json(
          { success: false, error: `You have already used all ${skipAllowance} skips allowed for this plan.` },
          { status: 400 }
        );
      }
      await admin.from('subscriptions').update({ skips_used: skipsUsed + 1 }).eq('id', subscriptionId);

      const { data: ev, error } = await admin
        .from('daily_meal_events')
        .upsert(
          {
            subscription_id: subscriptionId,
            customer_id: customerId,
            provider_id: providerId,
            service_date: serviceDate,
            slot,
            status: 'skipped',
            skipped_at: nowIso,
            skip_reason: body.reason ? String(body.reason).slice(0, 240) : 'Skipped by customer',
            updated_at: nowIso,
          },
          { onConflict: 'subscription_id,service_date,slot' }
        )
        .select('*')
        .single();

      addPartnerNotification({
        provider_id: providerId,
        type: 'info',
        title: `Meal Skipped (${slot})`,
        message: `A subscriber skipped ${slot.toLowerCase()} for ${serviceDate}.`,
        subscription_id: subscriptionId,
      });

      if (!error && ev) {
        return NextResponse.json({
          success: true,
          event: ev,
          remaining_skips: Math.max(0, skipAllowance - (skipsUsed + 1)),
          message: `${slot} skipped for ${serviceDate}.`,
        });
      }
    }

    const existingMem = platformStore.dailyMealEvents.get(memKey);
    if (existingMem?.status === 'skipped') {
      return NextResponse.json({
        success: true,
        event: existingMem,
        remaining_skips: Math.max(0, skipAllowance - skipsUsed),
      });
    }
    if (skipsUsed >= skipAllowance) {
      return NextResponse.json(
        { success: false, error: `You have already used all ${skipAllowance} skips allowed for this plan.` },
        { status: 400 }
      );
    }
    (verifiedSub as any).skips_used = skipsUsed + 1;
    const memEv = {
      id: memKey,
      subscription_id: subscriptionId,
      customer_id: customerId,
      provider_id: providerId,
      service_date: serviceDate,
      slot,
      status: 'skipped',
      skipped_at: nowIso,
    };
    platformStore.dailyMealEvents.set(memKey, memEv);
    return NextResponse.json({ success: true, event: memEv, remaining_skips: Math.max(0, skipAllowance - (skipsUsed + 1)) });
  }

  if (action === 'reschedule') {
    const customTimeSlot = String(body.custom_time_slot || body.time_window || '').trim().slice(0, 80);
    if (!customTimeSlot) {
      return NextResponse.json({ success: false, error: 'custom_time_slot is required.' }, { status: 400 });
    }
    if (admin) {
      const { data: ev, error } = await admin
        .from('daily_meal_events')
        .upsert(
          {
            subscription_id: subscriptionId,
            customer_id: customerId,
            provider_id: providerId,
            service_date: serviceDate,
            slot,
            custom_time_slot: customTimeSlot,
            updated_at: nowIso,
          },
          { onConflict: 'subscription_id,service_date,slot' }
        )
        .select('*')
        .single();
      if (!error && ev) {
        return NextResponse.json({ success: true, event: ev, message: 'Meal slot rescheduled.' });
      }
    }
    const existing = platformStore.dailyMealEvents.get(memKey) || {
      id: memKey,
      subscription_id: subscriptionId,
      customer_id: customerId,
      provider_id: providerId,
      service_date: serviceDate,
      slot,
      status: 'scheduled',
    };
    existing.custom_time_slot = customTimeSlot;
    platformStore.dailyMealEvents.set(memKey, existing);
    return NextResponse.json({ success: true, event: existing, message: 'Meal slot rescheduled.' });
  }

  if (action === 'instruction') {
    const instructions = String(body.instructions || '').trim().slice(0, 500);
    if (admin) {
      const { data: ev, error } = await admin
        .from('daily_meal_events')
        .upsert(
          {
            subscription_id: subscriptionId,
            customer_id: customerId,
            provider_id: providerId,
            service_date: serviceDate,
            slot,
            instructions,
            updated_at: nowIso,
          },
          { onConflict: 'subscription_id,service_date,slot' }
        )
        .select('*')
        .single();
      if (!error && ev) {
        return NextResponse.json({ success: true, event: ev, message: 'Delivery instruction saved.' });
      }
    }
    const existing = platformStore.dailyMealEvents.get(memKey) || {
      id: memKey,
      subscription_id: subscriptionId,
      customer_id: customerId,
      provider_id: providerId,
      service_date: serviceDate,
      slot,
      status: 'scheduled',
    };
    existing.instructions = instructions;
    platformStore.dailyMealEvents.set(memKey, existing);
    return NextResponse.json({ success: true, event: existing, message: 'Delivery instruction saved.' });
  }

  return NextResponse.json({ success: false, error: 'Unsupported action.' }, { status: 400 });
}
