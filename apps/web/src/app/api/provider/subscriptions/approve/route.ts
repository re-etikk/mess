import { NextRequest, NextResponse } from 'next/server';
import { getAdminClient } from '@/lib/supabase/admin';
import { platformStore } from '@/lib/platform-service';
import { requireProviderOwnership } from '@/lib/provider-auth';
import { sendCustomerInvoiceEmail } from '@/lib/notifications';
import { ensurePlanSlotsLinked } from '@/lib/auth-session';
import { normalizeSubscriptionStart } from '@/lib/ist-date';
import { generateOrderAndInvoiceCodes } from '@/lib/pdf-invoice';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const providerId = body.provider_id || body.providerId;
    const subscriptionId = body.subscription_id || body.subscriptionId || body.id;

    if (!providerId || !subscriptionId) {
      return NextResponse.json(
        { success: false, error: 'provider_id and subscription_id are required.' },
        { status: 400 }
      );
    }

    const access = await requireProviderOwnership(req, providerId);
    if (!access.ok) {
      return NextResponse.json({ success: false, error: access.error }, { status: access.status });
    }

    const now = new Date();
    let updatedInDb = false;
    let oldSubToUpgrade: string | null = null;
    let approvedPlanName = 'Meal Pass';
    let approvedCustomerId = '';

    // 1. Update in Supabase DB if available
    const admin = getAdminClient();
    if (admin) {
      try {
        const { data: currentSub } = await admin
          .from('subscriptions')
          .select('id, status, plan_id, plan_name_snapshot, duration_days, initial_meal_credits, customer_id, starts_at, upgrade_from_subscription_id')
          .eq('id', subscriptionId)
          .eq('provider_id', providerId)
          .maybeSingle();

        if (currentSub) {
          if (currentSub.status !== 'pending_payment') {
            return NextResponse.json(
              { success: false, error: `Subscription is already ${currentSub.status}.` },
              { status: 400 }
            );
          }

          approvedCustomerId = currentSub.customer_id || '';
          approvedPlanName = currentSub.plan_name_snapshot || approvedPlanName;
          oldSubToUpgrade = currentSub.upgrade_from_subscription_id || null;

          const dur = currentSub.duration_days || 30;
          const isUpgrade = Boolean(oldSubToUpgrade);
          const effectiveStart = isUpgrade ? now : normalizeSubscriptionStart(currentSub.starts_at, now);
          const expiresAt = new Date(effectiveStart.getTime() + dur * 24 * 60 * 60 * 1000);

          const { error: updErr } = await admin
            .from('subscriptions')
            .update({
              status: 'active',
              starts_at: effectiveStart.toISOString(),
              activated_at: now.toISOString(),
              payment_verified_at: now.toISOString(),
              expires_at: expiresAt.toISOString(),
              remaining_meal_credits: currentSub.initial_meal_credits ?? null,
            })
            .eq('id', subscriptionId)
            .eq('provider_id', providerId)
            .eq('status', 'pending_payment');

          if (updErr) {
            return NextResponse.json(
              { success: false, error: 'Failed to activate subscription in database. Please retry.' },
              { status: 500 }
            );
          }

          await ensurePlanSlotsLinked(admin, providerId);
          updatedInDb = true;
        }
      } catch (e) {
        console.warn('DB error approving subscription:', e);
      }
    }

    // 2. Update in platformStore
    const storeSub = platformStore.subscriptions.get(subscriptionId);
    if (storeSub) {
      if (!updatedInDb && storeSub.provider_id !== providerId) {
        return NextResponse.json({ success: false, error: 'Subscription belongs to another kitchen.' }, { status: 403 });
      }
      storeSub.status = 'active';
      oldSubToUpgrade = oldSubToUpgrade || (storeSub as any).upgrade_from_subscription_id || null;
      const effectiveStart = oldSubToUpgrade ? now : normalizeSubscriptionStart(storeSub.starts_at, now);
      storeSub.starts_at = effectiveStart.toISOString();
      (storeSub as any).activated_at = now.toISOString();
      const dur = (storeSub as any).duration_days || (storeSub.plan_type === 'meal_credits' ? 45 : 30);
      storeSub.expires_at = new Date(effectiveStart.getTime() + dur * 24 * 60 * 60 * 1000).toISOString();
      if (storeSub.plan_type === 'meal_credits') {
        storeSub.remaining_meal_credits = storeSub.initial_meal_credits || 30;
      }
      approvedCustomerId = approvedCustomerId || storeSub.customer_id;
      approvedPlanName = storeSub.plan_name || approvedPlanName;
      platformStore.subscriptions.set(subscriptionId, storeSub);

      // Add in-app notification for customer
      const notifId = `notif-${Date.now()}`;
      platformStore.notifications.set(notifId, {
        id: notifId,
        customer_id: storeSub.customer_id,
        title: 'Payment Confirmed & Pass Activated',
        message: `Your payment for ${storeSub.plan_name} has been verified by the mess counter. Your pass is now active!`,
        notification_type: 'system',
        is_read: false,
        created_at: now.toISOString(),
      });
    }

    if (!updatedInDb && !storeSub) {
      return NextResponse.json({ success: false, error: 'Pending subscription not found.' }, { status: 404 });
    }

    if (admin && approvedCustomerId) {
      await admin
        .from('customer_notifications')
        .insert({
          customer_id: approvedCustomerId,
          title: 'Payment Confirmed & Pass Activated',
          message: `Your payment for ${approvedPlanName} was verified by the kitchen. Your pass is now active.`,
          notification_type: 'system',
          action_route: '/plans',
        })
        .then(() => null, () => null);
    }

    // Send confirmed invoice email when cash subscription is approved
    const codes = generateOrderAndInvoiceCodes(subscriptionId);
    if (admin) {
      try {
        const [{ data: subRow }, { data: provRow }] = await Promise.all([
          admin
            .from('subscriptions')
            .select('id,customer_id,plan_name_snapshot,price_paid_paise,starts_at,expires_at,packaging_preference,promo_code,discount_paise,invoice_number,order_reference')
            .eq('id', subscriptionId)
            .maybeSingle(),
          admin.from('providers').select('display_name,address_line1,city').eq('id', providerId).maybeSingle(),
        ]);
        const invoiceNumber = subRow?.invoice_number || codes.invoiceNumber;
        const orderReference = subRow?.order_reference || codes.orderReference;
        if (subRow && (!subRow.invoice_number || !subRow.order_reference)) {
          await admin
            .from('subscriptions')
            .update({ invoice_number: invoiceNumber, order_reference: orderReference })
            .eq('id', subscriptionId)
            .then(() => null, () => null);
        }
        if (subRow?.customer_id) {
          const { data: prof } = await admin.from('profiles').select('display_name,email,phone_e164').eq('id', subRow.customer_id).maybeSingle();
          const custEmail = prof?.email || storeSub?.customer_email || '';
          if (custEmail && custEmail.includes('@')) {
            await Promise.race([
              sendCustomerInvoiceEmail({
                to: custEmail,
                customerName: prof?.display_name || storeSub?.customer_name || 'Subscriber',
                customerPhone: prof?.phone_e164 || storeSub?.customer_phone || '',
                providerName: provRow?.display_name || 'Thali Mess Kitchen',
                providerAddress: [provRow?.address_line1, provRow?.city].filter(Boolean).join(', '),
                planName: subRow.plan_name_snapshot || storeSub?.plan_name || 'Meal Pass',
                subscriptionId,
                invoiceNumber,
                orderReference,
                amountInr: Number(subRow.price_paid_paise || 0) / 100,
                discountInr: Number(subRow.discount_paise || 0) / 100,
                promoCode: subRow.promo_code || undefined,
                paymentMode: 'counter_cash',
                paymentStatus: 'Cash Paid & Pass Activated',
                startsAtIso: subRow.starts_at || now.toISOString(),
                expiresAtIso: subRow.expires_at || now.toISOString(),
                packagingPreference: subRow.packaging_preference || 'reusable_tiffin',
                transactionRef: orderReference,
              }).catch(() => null),
              new Promise((r) => setTimeout(r, 2000)),
            ]);
          }
        }
      } catch {}
    } else if (storeSub?.customer_email && String(storeSub.customer_email).includes('@')) {
      await Promise.race([
        sendCustomerInvoiceEmail({
          to: String(storeSub.customer_email),
          customerName: storeSub.customer_name || 'Subscriber',
          customerPhone: storeSub.customer_phone || '',
          providerName: 'Thali Mess Kitchen',
          planName: storeSub.plan_name || 'Meal Pass',
          subscriptionId,
          invoiceNumber: (storeSub as any).invoice_number || codes.invoiceNumber,
          orderReference: (storeSub as any).order_reference || codes.orderReference,
          amountInr: Number(storeSub.price_paid_paise || 0) / 100,
          paymentMode: storeSub.payment_mode || 'counter_cash',
          paymentStatus: 'Cash Paid & Pass Activated',
          startsAtIso: storeSub.starts_at || now.toISOString(),
          expiresAtIso: storeSub.expires_at || now.toISOString(),
          transactionRef: (storeSub as any).order_reference || codes.orderReference,
        }).catch(() => null),
        new Promise((r) => setTimeout(r, 2000)),
      ]);
    }

    // If this was an upgrade, cancel/archive old subscription
    if (oldSubToUpgrade) {
      const prevSub = platformStore.subscriptions.get(oldSubToUpgrade);
      if (prevSub) {
        prevSub.status = 'cancelled';
        platformStore.subscriptions.set(oldSubToUpgrade, prevSub);
      }
      if (admin) {
        try {
          const oldUpd = await admin
            .from('subscriptions')
            .update({ status: 'cancelled', replaced_by_subscription_id: subscriptionId })
            .eq('id', oldSubToUpgrade);
          if (oldUpd.error) {
            await admin.from('subscriptions').update({ status: 'cancelled' }).eq('id', oldSubToUpgrade);
          }
        } catch {}
      }
    }

    return NextResponse.json({
      success: true,
      message: 'Subscription payment approved and pass activated successfully.',
      subscription_id: subscriptionId,
      invoice_number: codes.invoiceNumber,
      order_reference: codes.orderReference,
      invoice_url: `/api/invoices/${encodeURIComponent(subscriptionId)}?format=pdf`,
      status: 'active',
      activated_at: now.toISOString(),
    });
  } catch (err: any) {
    console.error('Approve subscription error:', err?.message);
    return NextResponse.json(
      { success: false, error: 'Unable to approve subscription right now. Try again shortly.' },
      { status: 500 }
    );
  }
}
