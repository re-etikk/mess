import { NextRequest, NextResponse } from 'next/server';
import { getAdminClient } from '@/lib/supabase/admin';
import { platformStore } from '@/lib/platform-service';
import { requireProviderOwnership } from '@/lib/provider-auth';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const providerId = new URL(req.url).searchParams.get('provider_id');
  if (!providerId) {
    return NextResponse.json({ success: false, error: 'provider_id is required.' }, { status: 400 });
  }

  const access = await requireProviderOwnership(req, providerId);
  if (!access.ok) {
    return NextResponse.json({ success: false, error: access.error }, { status: access.status });
  }

  const allMessages: any[] = [];
  const seenIds = new Set<string>();

  const admin = getAdminClient();
  if (admin) {
    try {
      const { data: messages, error } = await admin
        .from('chat_messages')
        .select('*')
        .eq('provider_id', providerId)
        .order('created_at', { ascending: false })
        .limit(300);

      if (!error && messages) {
        for (const m of messages) {
          seenIds.add(m.id);
          allMessages.push(m);
        }
      }
    } catch {}
  }

  for (const m of platformStore.chatMessages) {
    if (m.provider_id === providerId && !seenIds.has(m.id)) {
      seenIds.add(m.id);
      allMessages.push(m);
    }
  }

  allMessages.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  const conversationsMap = new Map<
    string,
    {
      customer_id: string;
      customer_name: string;
      customer_phone?: string;
      last_message: string;
      last_message_at: string;
      unread_count: number;
    }
  >();

  for (const msg of allMessages) {
    const existing = conversationsMap.get(msg.customer_id);
    if (!existing) {
      conversationsMap.set(msg.customer_id, {
        customer_id: msg.customer_id,
        customer_name: msg.sender_role === 'customer' ? msg.sender_name : 'Customer',
        last_message: msg.message,
        last_message_at: msg.created_at,
        unread_count: !msg.is_read && msg.sender_role === 'customer' ? 1 : 0,
      });
    } else {
      if (!msg.is_read && msg.sender_role === 'customer') {
        existing.unread_count += 1;
      }
      if (existing.customer_name === 'Customer' && msg.sender_role === 'customer') {
        existing.customer_name = msg.sender_name;
      }
    }
  }

  if (admin && conversationsMap.size > 0) {
    try {
      const custIds = Array.from(conversationsMap.keys());
      const { data: profs } = await admin
        .from('profiles')
        .select('id,phone_e164,display_name')
        .in('id', custIds);
      for (const p of profs ?? []) {
        const conv = conversationsMap.get(String(p.id));
        if (conv) {
          if (p.phone_e164) conv.customer_phone = String(p.phone_e164);
          if (conv.customer_name === 'Customer' && p.display_name) conv.customer_name = String(p.display_name);
        }
      }
    } catch {}
  }

  return NextResponse.json(
    {
      success: true,
      conversations: Array.from(conversationsMap.values()),
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
