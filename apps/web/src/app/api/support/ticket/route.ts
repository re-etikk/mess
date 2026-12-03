import { randomInt } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { sendEmailNotification } from '@/lib/notifications';
import { renderSupportTicketEmailHtml } from '@/lib/email-templates';
import { getPlatformAppConfig } from '@/lib/app-config';
import { inMemorySupportTickets } from '@/lib/support-store';
import {
  getClientIp,
  verifySignedSessionToken,
} from '@/lib/auth-session';
import { getAdminClient } from '@/lib/supabase/admin';
import { createClient as createSessionClient } from '@/lib/supabase/server';
import { checkRateLimit } from '@/lib/rate-limiter';

export const dynamic = 'force-dynamic';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function extractTicketCode(row: { ticket_code?: string | null; subject?: string | null; id?: string | null }): string {
  if (row.ticket_code && /^\d{6}$/.test(String(row.ticket_code).trim())) {
    return String(row.ticket_code).trim();
  }
  const m = String(row.subject || '').match(/#(\d{6})\b/);
  if (m) return m[1];
  let hash = 0;
  const s = String(row.id || '');
  for (let i = 0; i < s.length; i++) {
    hash = (hash * 31 + s.charCodeAt(i)) % 900000;
  }
  return String(100000 + Math.abs(hash)).slice(0, 6);
}

async function resolveOptionalAuthUser(req: NextRequest): Promise<{ userId: string; email?: string; role?: string; providerId?: string } | null> {
  const authHeader = req.headers.get('authorization');
  if (authHeader?.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (!token) return null;
    const signed = verifySignedSessionToken(token, 'thali_tok_');
    if (signed) {
      return {
        userId: signed.userId,
        email: signed.email,
        role: signed.role,
        providerId: signed.providerId,
      };
    }
    const admin = getAdminClient();
    if (admin) {
      try {
        const { data: { user } } = await admin.auth.getUser(token);
        if (user) {
          return { userId: user.id, email: user.email || undefined };
        }
      } catch {}
    }
  }
  const cookieToken = req.cookies.get('thali_session_token')?.value?.trim();
  if (cookieToken) {
    const signedCookie = verifySignedSessionToken(cookieToken, 'thali_tok_');
    if (signedCookie) {
      return {
        userId: signedCookie.userId,
        email: signedCookie.email,
        role: signedCookie.role,
        providerId: signedCookie.providerId,
      };
    }
  }
  try {
    const supabase = await createSessionClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (user) return { userId: user.id, email: user.email || undefined };
  } catch {}
  return null;
}

export async function GET(req: NextRequest) {
  const actor = await resolveOptionalAuthUser(req);
  const lookupCode = (req.nextUrl.searchParams.get('ticket_code') || '')
    .trim()
    .replace(/^#/, '');
  const lookupEmail = (req.nextUrl.searchParams.get('email') || '').trim().toLowerCase();
  const admin = getAdminClient();

  // Guest / public lookup by 6-digit support token + email
  if (!actor) {
    if (!/^\d{6}$/.test(lookupCode) || !lookupEmail.includes('@')) {
      return NextResponse.json(
        { success: false, error: 'Authentication or valid 6-digit ticket code with email is required.' },
        { status: 401 }
      );
    }

    const memMatch = Array.from(inMemorySupportTickets.values()).find(
      (t) =>
        t.ticket_code === lookupCode &&
        t.requester_email.trim().toLowerCase() === lookupEmail
    );
    if (memMatch) {
      return NextResponse.json(
        {
          success: true,
          tickets: [memMatch],
          ticket: memMatch,
        },
        { headers: { 'Cache-Control': 'private, no-store' } }
      );
    }

    if (admin) {
      let queryRes = await admin
        .from('support_tickets')
        .select(
          'id,ticket_code,category,subject,description,status,priority,requester_role,requester_email,resolution_note,resolution_action,promo_code_granted,resolved_at,created_at,updated_at'
        )
        .eq('requester_email', lookupEmail)
        .or(`ticket_code.eq.${lookupCode},subject.ilike.%#${lookupCode}%`)
        .order('created_at', { ascending: false })
        .limit(5);

      if (queryRes.error) {
        queryRes = await admin
          .from('support_tickets')
          .select(
            'id,category,subject,description,status,priority,requester_role,requester_email,resolution_note,resolution_action,promo_code_granted,resolved_at,created_at,updated_at'
          )
          .eq('requester_email', lookupEmail)
          .ilike('subject', `%#${lookupCode}%`)
          .order('created_at', { ascending: false })
          .limit(5) as any;
      }

      const row = queryRes.data?.[0];
      if (row) {
        const { data: msgs } = await admin
          .from('support_ticket_messages')
          .select('id,sender_role,sender_name,message,created_at')
          .eq('ticket_id', row.id)
          .eq('is_internal', false)
          .order('created_at', { ascending: true });
        const sanitized = {
          id: row.id,
          ticket_code: extractTicketCode(row),
          category: row.category,
          subject: row.subject,
          description: row.description,
          status: row.status,
          priority: row.priority,
          requester_role: row.requester_role,
          resolution_note: row.resolution_note,
          promo_code_granted: row.promo_code_granted,
          created_at: row.created_at,
          updated_at: row.updated_at,
          messages: msgs ?? [],
        };
        return NextResponse.json(
          { success: true, tickets: [sanitized], ticket: sanitized },
          { headers: { 'Cache-Control': 'private, no-store' } }
        );
      }
    }

    return NextResponse.json(
      { success: false, error: `No support ticket found for token #${lookupCode} and email.` },
      { status: 404 }
    );
  }

  // Signed-in lookup: check in-memory + DB tickets belonging to user/provider
  const memOwned = Array.from(inMemorySupportTickets.values()).filter(
    (t) =>
      (t.created_by === actor.userId || (actor.providerId && t.provider_id === actor.providerId)) &&
      (!/^\d{6}$/.test(lookupCode) || t.ticket_code === lookupCode)
  );

  if (!admin || !UUID_RE.test(actor.userId)) {
    if (/^\d{6}$/.test(lookupCode) && memOwned.length === 0) {
      return NextResponse.json(
        { success: false, error: `No support ticket found with token #${lookupCode}.` },
        { status: 404 }
      );
    }
    return NextResponse.json(
      { success: true, tickets: memOwned, ticket: memOwned[0] || null },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  }

  try {
    let providerIds: string[] = [];
    if (actor.providerId && UUID_RE.test(actor.providerId)) {
      providerIds = [actor.providerId];
    } else {
      const { data: owned } = await admin.from('providers').select('id').eq('owner_user_id', actor.userId).limit(10);
      providerIds = (owned ?? []).map((p: any) => String(p.id));
    }

    const orFilters = [`created_by.eq.${actor.userId}`, `about_user_id.eq.${actor.userId}`];
    if (providerIds.length > 0) {
      orFilters.push(`provider_id.in.(${providerIds.join(',')})`);
    }

    let ticketsRes = await admin
      .from('support_tickets')
      .select(
        'id,ticket_code,category,subject,description,status,priority,requester_role,resolution_note,resolution_action,promo_code_granted,resolved_at,created_at,updated_at'
      )
      .or(orFilters.join(','))
      .order('created_at', { ascending: false })
      .limit(40);

    if (ticketsRes.error) {
      ticketsRes = (await admin
        .from('support_tickets')
        .select(
          'id,category,subject,description,status,priority,requester_role,resolution_note,resolution_action,promo_code_granted,resolved_at,created_at,updated_at'
        )
        .or(orFilters.join(','))
        .order('created_at', { ascending: false })
        .limit(40)) as any;
    }

    if (ticketsRes.error) {
      return NextResponse.json({ success: false, error: 'Support tickets could not be loaded.' }, { status: 503 });
    }

    const tickets = ticketsRes.data ?? [];
    const ticketIds = tickets.map((t: any) => t.id);
    const messagesByTicket = new Map<string, any[]>();
    if (ticketIds.length > 0) {
      try {
        const { data: msgs } = await admin
          .from('support_ticket_messages')
          .select('id,ticket_id,sender_role,sender_name,message,created_at')
          .in('ticket_id', ticketIds)
          .eq('is_internal', false)
          .order('created_at', { ascending: true });

        for (const m of msgs ?? []) {
          const arr = messagesByTicket.get(m.ticket_id) || [];
          arr.push(m);
          messagesByTicket.set(m.ticket_id, arr);
        }
      } catch {}
    }

    const dbMapped = tickets.map((t: any) => ({
      ...t,
      ticket_code: extractTicketCode(t),
      messages: messagesByTicket.get(t.id) || [],
    }));
    const merged = [...dbMapped, ...memOwned.filter((m) => !dbMapped.some((d: any) => d.id === m.id))];
    const filtered = /^\d{6}$/.test(lookupCode)
      ? merged.filter((t) => t.ticket_code === lookupCode)
      : merged;

    if (/^\d{6}$/.test(lookupCode) && filtered.length === 0) {
      return NextResponse.json(
        { success: false, error: `No support ticket found with token #${lookupCode}.` },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        tickets: filtered,
        ticket: filtered[0] || null,
      },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch {
    return NextResponse.json({ success: false, error: 'Support tickets are temporarily unavailable.' }, { status: 503 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const rl = checkRateLimit(`support:${getClientIp(req)}`, 8, 15 * 60 * 1000);
    if (!rl.isAllowed) {
      return NextResponse.json(
        { success: false, error: 'Too many support requests submitted. Please try again later.' },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const actor = await resolveOptionalAuthUser(req);

    const name = String(body.name || '').trim().slice(0, 80) || 'User';
    const email = String(body.email || actor?.email || '').trim().slice(0, 120) || 'No email provided';
    const phone = String(body.phone || '').trim().slice(0, 20) || 'No phone provided';
    const category = String(body.category || '').trim().slice(0, 60) || 'General Inquiry';
    const subjectInput = String(body.subject || '').trim().slice(0, 160);
    const description = String(body.description ?? body.message ?? '').trim().slice(0, 2500);
    const role = body.role === 'provider' || actor?.role === 'provider' ? 'provider' : 'customer';
    const priority = ['low', 'normal', 'high', 'urgent'].includes(String(body.priority || '').toLowerCase())
      ? String(body.priority).toLowerCase()
      : 'normal';

    if (!description || description.length < 5) {
      return NextResponse.json(
        { success: false, error: 'Please enter a brief description of your issue.' },
        { status: 400 }
      );
    }

    const admin = getAdminClient();
    const ticketCode = randomInt(100000, 1000000).toString();
    let ticketId: string | null = null;
    const rawProv = String(body.provider_id || actor?.providerId || '').trim();
    let providerId: string | null = UUID_RE.test(rawProv) ? rawProv : null;
    const bookingId = UUID_RE.test(String(body.booking_id || '')) ? String(body.booking_id) : null;
    const paymentId = UUID_RE.test(String(body.payment_transaction_id || ''))
      ? String(body.payment_transaction_id)
      : null;

    const cleanSubject = `[#${ticketCode}] ${subjectInput || `${category} support request`}`;

    if (admin) {
      try {
        if (!providerId && role === 'provider' && actor && UUID_RE.test(actor.userId)) {
          const { data: owned } = await admin
            .from('providers')
            .select('id')
            .eq('owner_user_id', actor.userId)
            .limit(1)
            .maybeSingle();
          if (owned?.id) providerId = owned.id;
        }

        const createdBy = actor && UUID_RE.test(actor.userId) ? actor.userId : null;
        const basePayload = {
          created_by: createdBy,
          about_user_id: createdBy,
          provider_id: providerId,
          booking_id: bookingId,
          payment_transaction_id: paymentId,
          category,
          subject: cleanSubject,
          description,
          status: 'open',
          priority,
          requester_name: name,
          requester_email: email,
          requester_phone: phone,
          requester_role: role,
        };

        let ins = await admin
          .from('support_tickets')
          .insert({ ...basePayload, ticket_code: ticketCode })
          .select('id')
          .single();
        if (ins.error) {
          ins = await admin.from('support_tickets').insert(basePayload).select('id').single();
        }

        if (!ins.error && ins.data?.id) {
          ticketId = ins.data.id;
          await admin
            .from('support_ticket_messages')
            .insert({
              ticket_id: ins.data.id,
              sender_role: role,
              sender_id: createdBy,
              sender_name: name,
              message: description,
              is_internal: false,
            })
            .then(() => null, () => null);
        } else if (ins.error) {
          console.warn('support_tickets DB insert error:', ins.error.message);
        }
      } catch (e: any) {
        console.warn('Support DB persistence warning:', e?.message || 'unknown');
      }
    }

    if (!ticketId) {
      ticketId = `tkt-${Date.now()}-${ticketCode}`;
      inMemorySupportTickets.set(ticketId, {
        id: ticketId,
        ticket_code: ticketCode,
        created_by: actor?.userId || null,
        provider_id: providerId,
        category,
        subject: cleanSubject,
        description,
        status: 'open',
        priority,
        requester_role: role,
        requester_name: name,
        requester_email: email,
        requester_phone: phone,
        created_at: new Date().toISOString(),
        messages: [
          {
            id: `msg-${Date.now()}`,
            sender_role: role,
            sender_name: name,
            message: description,
            created_at: new Date().toISOString(),
          },
        ],
      });
    }

    const appCfg = await getPlatformAppConfig(admin);
    const supportEmail = process.env.SUPPORT_EMAIL || appCfg.support_email || 'support@thali.store';
    const mailSubject = `[THALI SUPPORT #${ticketCode}] ${category} - from ${name} (${role.toUpperCase()})`;
    const teamHtml = renderSupportTicketEmailHtml({
      ticketCode,
      category,
      name,
      role,
      email,
      phone,
      message: description,
      isCustomerReceipt: false,
    });

    const emailResult = await sendEmailNotification({
      to: supportEmail,
      subject: mailSubject,
      html: teamHtml,
      replyTo: email.includes('@') ? email : undefined,
    });

    if (email.includes('@') && email.toLowerCase() !== supportEmail.toLowerCase()) {
      void sendEmailNotification({
        to: email,
        subject: `Support Token #${ticketCode} Received — Thali Care`,
        html: renderSupportTicketEmailHtml({
          ticketCode,
          category,
          name,
          role,
          email,
          phone,
          message: description,
          isCustomerReceipt: true,
        }),
      }).catch(() => null);
    }

    return NextResponse.json(
      {
        success: true,
        ticket_id: ticketId,
        ticket_code: ticketCode,
        support_email: supportEmail,
        email_dispatched: emailResult.success,
        message: `Support ticket #${ticketCode} created and routed to ${supportEmail}.`,
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { success: false, error: 'Failed to submit support ticket. Please try again.' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const actor = await resolveOptionalAuthUser(req);
  if (!actor || !UUID_RE.test(actor.userId)) {
    return NextResponse.json({ success: false, error: 'Authentication required.' }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const ticketId = String(body.ticket_id || '').trim();
  const message = String(body.message || '').trim().slice(0, 2000);
  if (!UUID_RE.test(ticketId) || message.length < 2) {
    return NextResponse.json({ success: false, error: 'Valid ticket ID and reply message are required.' }, { status: 400 });
  }

  const admin = getAdminClient();
  if (!admin) {
    return NextResponse.json({ success: false, error: 'Support service unavailable.' }, { status: 503 });
  }

  const { data: ticket } = await admin
    .from('support_tickets')
    .select('id,created_by,about_user_id,provider_id,requester_role,requester_name')
    .eq('id', ticketId)
    .maybeSingle();

  if (!ticket) {
    return NextResponse.json({ success: false, error: 'Ticket not found.' }, { status: 404 });
  }

  let authorized = ticket.created_by === actor.userId || ticket.about_user_id === actor.userId;
  if (!authorized && ticket.provider_id) {
    const { data: prov } = await admin
      .from('providers')
      .select('id')
      .eq('id', ticket.provider_id)
      .eq('owner_user_id', actor.userId)
      .maybeSingle();
    if (prov) authorized = true;
  }

  if (!authorized) {
    return NextResponse.json({ success: false, error: 'You cannot reply to another user ticket.' }, { status: 403 });
  }

  const senderRole = actor.role === 'provider' ? 'provider' : ticket.requester_role === 'provider' ? 'provider' : 'customer';
  const { error: msgErr } = await admin.from('support_ticket_messages').insert({
    ticket_id: ticketId,
    sender_role: senderRole,
    sender_id: actor.userId,
    sender_name: ticket.requester_name || 'User',
    message,
    is_internal: false,
  });

  if (msgErr) {
    return NextResponse.json({ success: false, error: 'Could not save reply.' }, { status: 503 });
  }

  await admin
    .from('support_tickets')
    .update({ status: 'open', updated_at: new Date().toISOString() })
    .eq('id', ticketId)
    .in('status', ['waiting_for_user', 'resolved']);

  return NextResponse.json({ success: true, message: 'Reply added to ticket.' });
}
