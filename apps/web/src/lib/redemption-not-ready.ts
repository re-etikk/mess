import { NextRequest, NextResponse } from 'next/server';
import { getAdminClient } from '@/lib/supabase/admin';
import { generateShortCounterCode, getIndiaDateString, verifyCounterQRToken } from '@/lib/crypto';
import { toIndiaDateString } from '@/lib/ist-date';
import { addPartnerNotification } from '@/lib/partner-notifications';
import { ensurePlanSlotsLinked, requireCustomerIdentity } from '@/lib/auth-session';
import { checkRateLimit } from '@/lib/rate-limiter';

async function resolveFallbackRedemption(params: {
  admin: NonNullable<ReturnType<typeof getAdminClient>>;
  customerId: string;
  providerId: string;
  serviceDateStr: string;
  slotLower: string;
  slotUpper: string;
  customerEmail?: string;
}) {
  const { admin, customerId, providerId, serviceDateStr, slotLower, slotUpper, customerEmail } = params;

  const { data: ownProfile } = await admin
    .from('profiles')
    .select('phone_e164')
    .eq('id', customerId)
    .maybeSingle();

  const candidateIds = [customerId];
  const digits = String(ownProfile?.phone_e164 || '').replace(/\D/g, '').slice(-10);
  if (digits.length === 10) {
    try {
      const { data: samePhoneProfiles } = await admin
        .from('profiles')
        .select('id,email')
        .or(`phone_e164.eq.+91${digits},phone_e164.eq.${digits}`)
        .limit(10);
      for (const prof of samePhoneProfiles ?? []) {
        const em = String(prof.email || '').toLowerCase();
        if (prof.id && prof.id !== customerId && (!em || em.endsWith('@counter.thali.local'))) {
          candidateIds.push(prof.id);
        }
      }
    } catch {}
  }

  const { data: customerSubs } = await admin
    .from('subscriptions')
    .select('*')
    .in('customer_id', candidateIds)
    .order('created_at', { ascending: false })
    .limit(20);

  const subsList = customerSubs ?? [];
  const sameProviderSubs = subsList.filter((s: any) => s.provider_id === providerId);
  const nowMs = Date.now();

  const matchingActive = sameProviderSubs.find((s: any) => {
    if (s.status !== 'active') return false;
    const startIst = toIndiaDateString(s.starts_at);
    const endIst = toIndiaDateString(s.expires_at);
    const startsOk =
      !startIst || startIst <= serviceDateStr || (s.starts_at && new Date(s.starts_at).getTime() <= nowMs);
    const expiresOk =
      !s.expires_at ||
      endIst >= serviceDateStr ||
      new Date(s.expires_at).getTime() > nowMs;
    if (!startsOk || !expiresOk) return false;
    const isCredits = String(s.plan_type_snapshot || '').toLowerCase() === 'meal_credits';
    if (isCredits && Number(s.remaining_meal_credits ?? 0) <= 0) return false;
    return true;
  });

  if (!matchingActive) {
    const pendingHere = sameProviderSubs.find((s: any) => s.status === 'pending_payment');
    if (pendingHere) {
      return NextResponse.json(
        {
          success: false,
          code: 'PENDING_APPROVAL',
          error: 'Your payment is still pending partner confirmation. Ask the mess owner to approve it once.',
        },
        { status: 400 }
      );
    }

    const activeOther = subsList.find((s: any) => {
      if (s.status !== 'active' || s.provider_id === providerId) return false;
      return !s.expires_at || new Date(s.expires_at).getTime() > nowMs;
    });
    if (activeOther) {
      const { data: otherProv } = await admin
        .from('providers')
        .select('display_name')
        .eq('id', activeOther.provider_id)
        .maybeSingle();
      const otherName = otherProv?.display_name || 'another kitchen';
      return NextResponse.json(
        {
          success: false,
          code: 'WRONG_KITCHEN',
          error: `Your active meal pass is for ${otherName}, not this counter.`,
        },
        { status: 400 }
      );
    }

    return null;
  }

  // Verified active subscription exists for this kitchen: sync slot links & check slot/daily limits
  await ensurePlanSlotsLinked(admin, providerId);

  const { data: slotRows } = await admin
    .from('meal_slots')
    .select('id,name,starts_at_local,active')
    .eq('provider_id', providerId)
    .eq('active', true);

  const matchedSlot = (slotRows ?? []).find(
    (sl: any) => String(sl.name || '').trim().toLowerCase() === slotLower
  );
  if (!matchedSlot) {
    return NextResponse.json(
      { success: false, code: 'INVALID_SLOT', error: 'This meal slot is not active for this kitchen.' },
      { status: 400 }
    );
  }

  const { data: existingRedemptions } = await admin
    .from('meal_redemptions')
    .select('id,meal_bookings!inner(service_date,meal_slot_id)')
    .eq('customer_id', customerId)
    .eq('provider_id', providerId)
    .eq('meal_bookings.service_date', serviceDateStr)
    .eq('meal_bookings.meal_slot_id', matchedSlot.id);

  if (existingRedemptions && existingRedemptions.length > 0) {
    return NextResponse.json(
      { success: false, code: 'ALREADY_REDEEMED', error: 'A meal was already redeemed for this slot today.' },
      { status: 400 }
    );
  }

  const { data: planRow } = await admin
    .from('subscription_plans')
    .select('daily_meal_limit')
    .eq('id', matchingActive.plan_id)
    .maybeSingle();
  const dailyLimit = Math.max(1, Number(planRow?.daily_meal_limit ?? 4));

  const { data: subRedemptionsToday } = await admin
    .from('meal_redemptions')
    .select('id,redeemed_at')
    .eq('subscription_id', matchingActive.id);

  const countToday = (subRedemptionsToday ?? []).filter(
    (r: any) => toIndiaDateString(r.redeemed_at) === serviceDateStr
  ).length;
  if (countToday >= dailyLimit) {
    return NextResponse.json(
      { success: false, code: 'DAILY_LIMIT_REACHED', error: 'The daily meal limit has been reached.' },
      { status: 400 }
    );
  }

  const idempotencyKey = `pickup-qr:${customerId}:${providerId}:${serviceDateStr}:${matchedSlot.id}`;
  const serviceAt = `${serviceDateStr}T${String(matchedSlot.starts_at_local || '12:00:00')}+05:30`;

  const { data: bookingRow, error: bookingErr } = await admin
    .from('meal_bookings')
    .insert({
      customer_id: customerId,
      provider_id: providerId,
      booking_type: 'subscription_meal',
      subscription_id: matchingActive.id,
      meal_slot_id: matchedSlot.id,
      fulfillment_mode: 'pickup',
      status: 'redeemed',
      service_at: serviceAt,
      service_date: serviceDateStr,
      idempotency_key: idempotencyKey,
    })
    .select('id')
    .single();

  if (bookingErr || !bookingRow?.id) {
    return NextResponse.json(
      { success: false, code: 'ALREADY_REDEEMED', error: 'A meal was already redeemed for this slot today.' },
      { status: 400 }
    );
  }

  let newCredits: number | null = null;
  if (String(matchingActive.plan_type_snapshot || '').toLowerCase() === 'meal_credits') {
    const prev = Math.max(0, Number(matchingActive.remaining_meal_credits ?? 1));
    newCredits = Math.max(0, prev - 1);
    await admin
      .from('subscriptions')
      .update({
        remaining_meal_credits: newCredits,
        status: newCredits === 0 ? 'expired' : matchingActive.status,
        updated_at: new Date().toISOString(),
      })
      .eq('id', matchingActive.id);
  }

  const { data: redRow } = await admin
    .from('meal_redemptions')
    .insert({
      booking_id: bookingRow.id,
      subscription_id: matchingActive.id,
      customer_id: customerId,
      provider_id: providerId,
      fulfillment_mode: 'pickup',
      confirmation_method: 'pickup_qr',
      metadata: { meal_slot_id: matchedSlot.id, service_date: serviceDateStr, fallback_synced: true },
    })
    .select('id')
    .single();

  const { data: provRow } = await admin.from('providers').select('display_name').eq('id', providerId).maybeSingle();
  const providerName = provRow?.display_name || 'Mess Counter';

  await admin.from('daily_meal_events').upsert(
    {
      subscription_id: matchingActive.id,
      customer_id: customerId,
      provider_id: providerId,
      service_date: serviceDateStr,
      slot: slotUpper,
      status: 'delivered',
      fulfillment_mode: 'pickup',
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'subscription_id,service_date,slot' }
  ).then(() => null, () => null);

  try {
    addPartnerNotification({
      provider_id: providerId,
      type: 'redemption',
      title: 'Meal Redeemed',
      message: `${customerEmail?.split('@')[0] || 'Subscriber'} checked in at counter for ${slotUpper}`,
      customer_name: customerEmail?.split('@')[0] || 'Subscriber',
    });
  } catch {}

  return NextResponse.json(
    {
      success: true,
      redemption_id: redRow?.id || `red-${Date.now()}`,
      booking_id: bookingRow.id,
      subscription_id: matchingActive.id,
      plan_type: matchingActive.plan_type_snapshot,
      remaining_credits: newCredits,
      slot: slotUpper,
      provider_name: providerName,
      provider_id: providerId,
    },
    { status: 200 }
  );
}

/**
 * Executes atomic QR redemption via Postgres RPC `redeem_meal_atomic`.
 * Strictly requires verified customer (or admin) authentication, NEVER auto-activates
 * unpaid `pending_payment` passes, and returns slot + kitchen metadata cleanly.
 */
export async function rejectUnimplementedRedemption(
  req: NextRequest,
  token?: string,
  customerIdParam?: string
) {
  const rawToken = String(token || '').trim();
  if (!rawToken) {
    return NextResponse.json({ success: false, error: 'QR token or 6-digit check-in code is required.' }, { status: 400 });
  }

  const isSixDigitCode = /^\d{6}$/.test(rawToken);
  let qrVerification: ReturnType<typeof verifyCounterQRToken>;

  if (!isSixDigitCode) {
    // 1. Verify token cryptographic integrity and date/window validity
    qrVerification = verifyCounterQRToken(rawToken);
    if (!qrVerification.isValid || !qrVerification.providerId) {
      return NextResponse.json(
        {
          success: false,
          code: qrVerification.isExpired ? 'QR_EXPIRED' : 'INVALID_QR_TOKEN',
          error: qrVerification.error || 'Invalid or expired QR code.',
        },
        { status: 400 }
      );
    }
  } else {
    qrVerification = { isValid: false, isExpired: false };
  }

  try {
    // 2. Cryptographically authenticate caller & bind customer identity
    const auth = await requireCustomerIdentity(req, customerIdParam);
    if (!auth.ok) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }

    const rl = checkRateLimit(
      isSixDigitCode ? `pin_scan:${auth.userId}` : `scan:${auth.userId}`,
      isSixDigitCode ? 8 : 15,
      60 * 1000
    );
    if (!rl.isAllowed) {
      return NextResponse.json(
        { success: false, error: 'Too many scan attempts. Please wait a minute.' },
        { status: 429 }
      );
    }

    const admin = getAdminClient();
    if (!admin) {
      return NextResponse.json(
        {
          success: false,
          code: 'redemption_unavailable',
          error: 'Secure redemption is not enabled on the connected database. No meal credit was consumed.',
        },
        { status: 503 }
      );
    }

    if (isSixDigitCode) {
      const todayIst = getIndiaDateString();
      const { data: activeProvs } = await admin
        .from('providers')
        .select('id')
        .eq('status', 'active')
        .limit(300);

      let matchedProvId: string | null = null;
      let matchedSlotName = 'LUNCH';
      for (const prov of activeProvs ?? []) {
        for (const sl of ['BREAKFAST', 'LUNCH', 'SNACKS', 'DINNER']) {
          if (generateShortCounterCode({ providerId: prov.id, date: todayIst, slot: sl }) === rawToken) {
            matchedProvId = prov.id;
            matchedSlotName = sl;
            break;
          }
        }
        if (matchedProvId) break;
      }

      if (!matchedProvId) {
        return NextResponse.json(
          {
            success: false,
            code: 'INVALID_QR_TOKEN',
            error: 'Invalid or expired 6-digit counter code. Refresh it at the kitchen counter.',
          },
          { status: 400 }
        );
      }

      qrVerification = {
        isValid: true,
        isExpired: false,
        providerId: matchedProvId,
        date: todayIst,
        slot: matchedSlotName,
      };
    }

    if (!qrVerification.providerId) {
      return NextResponse.json({ success: false, code: 'INVALID_QR_TOKEN', error: 'Invalid counter token.' }, { status: 400 });
    }

    const slotLower = (qrVerification.slot || 'lunch').toLowerCase();
    const slotUpper = slotLower.toUpperCase();
    const serviceDateStr = String(qrVerification.date || getIndiaDateString());

    // Ensure slot exists and is linked to active provider plans before RPC executes
    await ensurePlanSlotsLinked(admin, qrVerification.providerId);

    // 3. Execute atomic stored procedure ONLY for verified active/paid subscriptions
    const { data, error } = await admin.rpc('redeem_meal_atomic', {
      p_customer_id: auth.userId,
      p_provider_id: qrVerification.providerId,
      p_service_date: serviceDateStr,
      p_slot_name: slotLower,
    });

    if (error) {
      if (error.code === '42883' || error.code === 'PGRST202') {
        return NextResponse.json(
          {
            success: false,
            code: 'redemption_unavailable',
            error: 'Secure redemption is not enabled on the connected database. No meal credit was consumed.',
          },
          { status: 503, headers: { 'Cache-Control': 'private, no-store' } }
        );
      }
      console.error('Atomic redemption RPC error:', error.message);
      return NextResponse.json({ success: false, error: 'Redemption check failed. No credit was deducted.' }, { status: 503 });
    }

    if (data && typeof data === 'object') {
      if (data.success === false) {
        if (data.code === 'NO_ACTIVE_SUBSCRIPTION' || data.code === 'PLAN_UNAVAILABLE') {
          const fallbackRes = await resolveFallbackRedemption({
            admin,
            customerId: auth.userId,
            providerId: qrVerification.providerId,
            serviceDateStr,
            slotLower,
            slotUpper,
            customerEmail: auth.email,
          });
          if (fallbackRes) return fallbackRes;
        }
        return NextResponse.json(
          {
            success: false,
            code: data.code || 'REDEMPTION_FAILED',
            error: data.error || 'Meal redemption could not be completed. No meal credit was deducted.',
          },
          { status: 400 }
        );
      }

      let providerName = 'Mess Counter';
      try {
        const [{ data: provRow }, { data: activeSub }] = await Promise.all([
          admin.from('providers').select('display_name').eq('id', qrVerification.providerId).maybeSingle(),
          admin
            .from('subscriptions')
            .select('id')
            .eq('customer_id', auth.userId)
            .eq('provider_id', qrVerification.providerId)
            .eq('status', 'active')
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle(),
        ]);

        if (provRow?.display_name) providerName = provRow.display_name;

        if (activeSub?.id) {
          await admin.from('daily_meal_events').upsert(
            {
              subscription_id: activeSub.id,
              customer_id: auth.userId,
              provider_id: qrVerification.providerId,
              service_date: serviceDateStr,
              slot: slotUpper,
              status: 'delivered',
              fulfillment_mode: 'pickup',
              updated_at: new Date().toISOString(),
            },
            { onConflict: 'subscription_id,service_date,slot' }
          );
        }
      } catch {}

      try {
        addPartnerNotification({
          provider_id: qrVerification.providerId,
          type: 'redemption',
          title: 'Meal Redeemed',
          message: `${auth.email?.split('@')[0] || 'Subscriber'} checked in at counter for ${slotUpper}`,
          customer_name: auth.email?.split('@')[0] || 'Subscriber',
        });
      } catch {}

      return NextResponse.json(
        {
          success: true,
          ...data,
          slot: slotUpper,
          provider_name: providerName,
          provider_id: qrVerification.providerId,
        },
        { status: 200 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        code: 'redemption_unavailable',
        error: 'Secure redemption is not enabled on the connected database. No meal credit was consumed.',
      },
      { status: 503, headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch (err: any) {
    console.error('Redemption error:', err instanceof Error ? err.message : 'unknown');
    return NextResponse.json(
      { success: false, error: 'Authentication is unavailable. No credit was consumed.' },
      { status: 503 }
    );
  }
}
