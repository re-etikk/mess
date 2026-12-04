import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getAdminClient } from '@/lib/supabase/admin';
import { platformStore } from '@/lib/platform-service';
import {
  requireCustomerIdentity,
  timingSafeStringEqual,
  verifySignedSessionToken,
} from '@/lib/auth-session';
import { checkDbProviderOwnership } from '@/lib/provider-auth';
import {
  buildThaliPdfDocument,
  formatIstDateLabel,
  generateOrderAndInvoiceCodes,
} from '@/lib/pdf-invoice';

export const dynamic = 'force-dynamic';

function getInvoiceHmacSecret(): string {
  const base =
    process.env.SESSION_SIGNING_SECRET ||
    process.env.QR_SIGNING_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    'thali-invoice-dev-secret-2026';
  return crypto.createHmac('sha256', base).update('thali-invoice-dl-v1').digest('hex');
}

async function resolveCallerIdentity(req: NextRequest, recordId: string) {
  const cust = await requireCustomerIdentity(req);
  if (cust.ok) {
    return cust;
  }

  const cookieTok = req.cookies.get('thali_session_token')?.value;
  if (cookieTok) {
    const signed = verifySignedSessionToken(cookieTok, 'thali_tok_');
    if (signed) {
      return {
        ok: true as const,
        userId: signed.userId,
        email: signed.email || '',
        isAdmin: signed.role === 'admin',
      };
    }
  }

  const dl = req.nextUrl.searchParams.get('dl');
  if (dl) {
    const parts = dl.split('.');
    if (parts.length === 3) {
      const [expStr, uidB64, sigHex] = parts;
      const exp = Number(expStr);
      if (Number.isFinite(exp) && exp >= Math.floor(Date.now() / 1000)) {
        try {
          const userId = Buffer.from(uidB64, 'base64url').toString('utf8');
          const expected = crypto
            .createHmac('sha256', getInvoiceHmacSecret())
            .update(`${recordId}:${userId}:${exp}`)
            .digest('hex');
          if (userId && timingSafeStringEqual(sigHex, expected)) {
            return { ok: true as const, userId, email: '', isAdmin: false };
          }
        } catch {}
      }
    }
  }

  return null;
}

function makeSignedDlToken(recordId: string, userId: string): string {
  const exp = Math.floor(Date.now() / 1000) + 600;
  const uidB64 = Buffer.from(userId, 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getInvoiceHmacSecret())
    .update(`${recordId}:${userId}:${exp}`)
    .digest('hex');
  return `${exp}.${uidB64}.${sig}`;
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const recordId = decodeURIComponent(id || '').trim();
    if (!recordId) {
      return NextResponse.json({ success: false, error: 'Invoice ID is required.' }, { status: 400 });
    }

    const caller = await resolveCallerIdentity(req, recordId);
    if (!caller) {
      return NextResponse.json(
        { success: false, error: 'Authentication required to access invoices.' },
        { status: 401 }
      );
    }

    const reqType = req.nextUrl.searchParams.get('type') || 'auto';
    const format = req.nextUrl.searchParams.get('format') || 'pdf';
    const admin = getAdminClient();

    // 1. Try subscription invoice unless explicitly partner_registration
    if (reqType !== 'partner_registration') {
      let sub: any = null;
      let provider: any = null;
      let customerProf: any = null;

      if (admin) {
        const { data: dbSub } = await admin
          .from('subscriptions')
          .select('*')
          .or(`id.eq.${recordId},invoice_number.eq.${recordId},order_reference.eq.${recordId}`)
          .maybeSingle();
        if (dbSub) {
          sub = dbSub;
          const [provRes, profRes] = await Promise.all([
            admin
              .from('providers')
              .select('id,owner_user_id,display_name,address_line1,locality,city,state')
              .eq('id', dbSub.provider_id)
              .maybeSingle(),
            admin
              .from('profiles')
              .select('display_name,email,phone_e164')
              .eq('id', dbSub.customer_id)
              .maybeSingle(),
          ]);
          provider = provRes.data;
          customerProf = profRes.data;
        }
      }

      if (!sub) {
        for (const item of platformStore.subscriptions.values()) {
          if (
            item.id === recordId ||
            (item as any).invoice_number === recordId ||
            (item as any).order_reference === recordId
          ) {
            sub = item;
            provider = platformStore.providers.get(item.provider_id) || null;
            break;
          }
        }
      }

      if (sub) {
        const isCustomerOwner = sub.customer_id === caller.userId;
        let isProviderOwner = provider?.owner_user_id === caller.userId;
        if (!isCustomerOwner && !isProviderOwner && !caller.isAdmin && sub.provider_id) {
          isProviderOwner = await checkDbProviderOwnership(caller.userId, caller.email, sub.provider_id);
        }
        if (!isCustomerOwner && !isProviderOwner && !caller.isAdmin) {
          return NextResponse.json(
            { success: false, error: 'You do not have permission to view this invoice.' },
            { status: 403 }
          );
        }

        const codes = generateOrderAndInvoiceCodes(sub.id);
        const invoiceNumber = sub.invoice_number || codes.invoiceNumber;
        const orderReference = sub.order_reference || sub.cashfree_order_id || codes.orderReference;
        const amountInr = Number(sub.price_paid_paise || 0) / 100;
        const discountInr = Number(sub.discount_paise || 0) / 100;
        const planName = sub.plan_name_snapshot || sub.plan_name || 'Meal Pass';
        const providerName = provider?.display_name || 'Thali Verified Kitchen';
        const providerAddress = [provider?.address_line1, provider?.locality, provider?.city].filter(Boolean).join(', ');
        const custName = customerProf?.display_name || sub.customer_name || 'Subscriber';
        const custEmail = customerProf?.email || sub.customer_email || caller.email || '';
        const custPhone = customerProf?.phone_e164 || sub.customer_phone || '';
        const payMode =
          sub.payment_mode === 'counter_cash'
            ? 'Pay Cash at Counter'
            : sub.payment_mode === 'direct_upi'
            ? 'Direct UPI Payment'
            : 'Online Payment (Cashfree)';
        const statusLabel =
          sub.status === 'active'
            ? 'Paid & Active'
            : sub.status === 'pending_payment'
            ? 'Pending Counter Payment'
            : String(sub.status || 'Recorded').replace(/_/g, ' ').toUpperCase();
        const startsAtIso = sub.starts_at || sub.created_at || new Date().toISOString();
        const expiresAtIso = sub.expires_at || startsAtIso;

        if (format === 'json') {
          const dlToken = makeSignedDlToken(recordId, caller.userId);
          return NextResponse.json({
            success: true,
            kind: 'subscription_invoice',
            invoice_number: invoiceNumber,
            order_reference: orderReference,
            status: statusLabel,
            provider_name: providerName,
            plan_name: planName,
            amount_inr: amountInr,
            discount_inr: discountInr,
            payment_mode: payMode,
            starts_at: startsAtIso,
            expires_at: expiresAtIso,
            signed_pdf_path: `/api/invoices/${encodeURIComponent(recordId)}?format=pdf&dl=${encodeURIComponent(dlToken)}`,
          });
        }

        const placeOfSupply = [provider?.city, provider?.state].filter(Boolean).join(', ') || 'India';
        const grossInr = Number(((amountInr + discountInr)).toFixed(2));
        const pdfBytes = buildThaliPdfDocument({
          kind: 'subscription_invoice',
          documentNumber: invoiceNumber,
          orderReference,
          issuedAtIso: sub.activated_at || sub.created_at || new Date().toISOString(),
          statusLabel,
          title: 'Tax Invoice',
          subtitle: providerName,
          placeOfSupply,
          hsnCode: '996331',
          serviceDescription: 'Daily Meal & Tiffin Subscription Service',
          partyLeftLabel: 'Subscriber',
          partyLeftLines: [
            custName,
            sub.delivery_address ? `Delivery Address: ${sub.delivery_address}` : '',
            custEmail,
            custPhone ? `Phone: ${custPhone}` : '',
          ].filter(Boolean),
          partyRightLabel: 'Kitchen Partner',
          partyRightLines: [
            providerName,
            providerAddress || 'Registered Mess Kitchen',
          ],
          detailsRows: [
            { label: 'Meal Plan', value: planName },
            { label: 'Validity Period', value: `${formatIstDateLabel(startsAtIso)} to ${formatIstDateLabel(expiresAtIso)}` },
            { label: 'Payment Method', value: payMode },
            { label: 'Order / Pass ID', value: sub.id },
          ],
          taxRows: [
            {
              particulars: `1 x ${planName}`,
              grossInr,
              discountInr,
              netInr: Math.max(0, grossInr - discountInr),
              taxOrFeeInr: 0,
              totalInr: amountInr,
            },
          ],
          totalAmountInr: amountInr,
          paymentSettlementNote: `Amount of INR ${amountInr.toFixed(2)} (${payMode}) recorded against Order ID ${orderReference} dated ${formatIstDateLabel(sub.activated_at || sub.created_at)}.`,
          totalLabel: 'TOTAL AMOUNT',
          totalAmountLabel: `Rs. ${amountInr.toFixed(2)}`,
        });

        return new NextResponse(Buffer.from(pdfBytes), {
          status: 200,
          headers: {
            'Content-Type': 'application/pdf',
            'Content-Disposition': `attachment; filename="${invoiceNumber}.pdf"`,
            'Cache-Control': 'private, no-store',
          },
        });
      }
    }

    // 2. Partner Registration Receipt fallback
    let prov: any = null;
    if (admin) {
      const { data: dbProv } = await admin
        .from('providers')
        .select('*')
        .eq('id', recordId)
        .maybeSingle();
      if (dbProv) prov = dbProv;
    }
    if (!prov) {
      prov = platformStore.providers.get(recordId) || null;
    }

    if (prov) {
      let authorized = prov.owner_user_id === caller.userId || caller.isAdmin;
      if (!authorized) {
        authorized = await checkDbProviderOwnership(caller.userId, caller.email, prov.id);
      }
      if (!authorized) {
        return NextResponse.json(
          { success: false, error: 'You do not have permission to view this registration receipt.' },
          { status: 403 }
        );
      }

      const codes = generateOrderAndInvoiceCodes(prov.id);
      const receiptNumber = codes.invoiceNumber.replace('THL-INV-', 'THL-REG-');
      const orderReference = codes.orderReference.replace('THL-ORD-', 'THL-KRN-');
      const statusLabel = prov.status === 'active' ? 'Verified & Active' : 'Pending Admin Verification';

      if (format === 'json') {
        const dlToken = makeSignedDlToken(recordId, caller.userId);
        return NextResponse.json({
          success: true,
          kind: 'partner_registration',
          receipt_number: receiptNumber,
          order_reference: orderReference,
          status: statusLabel,
          provider_name: prov.display_name,
          signed_pdf_path: `/api/invoices/${encodeURIComponent(recordId)}?type=partner_registration&format=pdf&dl=${encodeURIComponent(dlToken)}`,
        });
      }

      const pdfBytes = buildThaliPdfDocument({
        kind: 'partner_registration',
        documentNumber: receiptNumber,
        orderReference,
        issuedAtIso: prov.created_at || new Date().toISOString(),
        statusLabel,
        title: 'Kitchen Partner Registration Receipt',
        subtitle: 'Official Mess Partner Onboarding & Verification Record',
        partyLeftLabel: 'Kitchen Contact',
        partyLeftLines: [
          prov.display_name,
          prov.public_email || prov.email || '',
          prov.public_phone || prov.phone ? `Phone: ${prov.public_phone || prov.phone}` : '',
        ].filter(Boolean),
        partyRightLabel: 'Kitchen Location',
        partyRightLines: [
          prov.display_name,
          [prov.address_line1, prov.locality, prov.city, prov.pincode].filter(Boolean).join(', ') || 'India',
        ],
        detailsRows: [
          { label: 'Kitchen Partner Name', value: prov.display_name },
          { label: 'Verification Status', value: statusLabel },
          { label: 'Pickup Enabled', value: prov.supports_pickup === false ? 'No' : 'Yes' },
          { label: 'Delivery Enabled', value: prov.supports_delivery === true ? 'Yes' : 'No' },
          { label: 'Kitchen ID', value: prov.id },
        ],
      });

      return new NextResponse(Buffer.from(pdfBytes), {
        status: 200,
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="${receiptNumber}.pdf"`,
          'Cache-Control': 'private, no-store',
        },
      });
    }

    return NextResponse.json({ success: false, error: 'Invoice or receipt not found.' }, { status: 404 });
  } catch (err: any) {
    console.error('Invoice PDF error:', err?.message);
    return NextResponse.json(
      { success: false, error: 'Could not generate invoice PDF. Try again shortly.' },
      { status: 500 }
    );
  }
}
