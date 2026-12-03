import { NextRequest, NextResponse } from 'next/server';
import { getAdminClient } from '@/lib/supabase/admin';
import { getClientIp, verifySignedSessionToken } from '@/lib/auth-session';
import { checkRateLimit } from '@/lib/rate-limiter';
import { createClient as createSessionClient } from '@/lib/supabase/server';
import { getPlatformAppConfig } from '@/lib/app-config';
import { generateThaliChatReply } from '@/lib/ai-service';

export const dynamic = 'force-dynamic';

async function resolveOptionalChatActor(req: NextRequest) {
  const authHeader = req.headers.get('authorization');
  if (authHeader?.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    const signed = verifySignedSessionToken(token, 'thali_tok_');
    if (signed) return signed;
  }
  const cookieTok = req.cookies.get('thali_session_token')?.value?.trim();
  if (cookieTok) {
    const signed = verifySignedSessionToken(cookieTok, 'thali_tok_');
    if (signed) return signed;
  }
  try {
    const supabase = await createSessionClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      return {
        userId: user.id,
        email: user.email || '',
        role: 'customer' as const,
        name: (user.user_metadata?.display_name as string) || '',
        providerId: undefined,
      };
    }
  } catch {}
  return null;
}

export async function POST(req: NextRequest) {
  const rl = checkRateLimit(`ai_support_chat:${getClientIp(req)}`, 20, 5 * 60 * 1000);
  if (!rl.isAllowed) {
    return NextResponse.json(
      { success: false, error: 'Too many assistant requests. Please wait a moment.' },
      { status: 429 }
    );
  }

  const body = await req.json().catch(() => ({}));
  const message = String(body.message || '').trim().slice(0, 600);
  if (!message || message.length < 2) {
    return NextResponse.json(
      { success: false, error: 'Please type a question for Thali Assistant.' },
      { status: 400 }
    );
  }

  const rawHistory = Array.isArray(body.history) ? body.history : [];
  const history = rawHistory
    .slice(-8)
    .filter((h: any) => h && typeof h.content === 'string' && (h.role === 'user' || h.role === 'assistant'))
    .map((h: any) => ({ role: h.role as 'user' | 'assistant', content: String(h.content).slice(0, 300) }));

  const admin = getAdminClient();
  const actor = await resolveOptionalChatActor(req);
  const appCfg = await getPlatformAppConfig(admin);

  const requestedRole =
    body.role === 'provider' || actor?.role === 'provider'
      ? 'provider'
      : actor
      ? 'customer'
      : 'guest';

  let activeSubSummary: string | undefined;
  let providerName: string | undefined;
  let userName = actor?.name || undefined;

  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (admin && actor && isUuid.test(actor.userId)) {
    try {
      if (requestedRole === 'provider') {
        const provId = body.provider_id || actor.providerId;
        const { data: prov } = provId
          ? await admin.from('providers').select('display_name').eq('id', provId).maybeSingle()
          : await admin.from('providers').select('display_name').eq('owner_user_id', actor.userId).limit(1).maybeSingle();
        if (prov?.display_name) providerName = prov.display_name;
      } else {
        const { data: sub } = await admin
          .from('subscriptions')
          .select('plan_name_snapshot,status,expires_at,providers(display_name)')
          .eq('customer_id', actor.userId)
          .in('status', ['active', 'pending_payment'])
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        if (sub) {
          const provData = Array.isArray((sub as any).providers) ? (sub as any).providers[0] : (sub as any).providers;
          activeSubSummary = `${sub.plan_name_snapshot || 'Meal Pass'} at ${provData?.display_name || 'Kitchen'} (${sub.status})`;
        }
      }
    } catch {}
  }

  const res = await generateThaliChatReply({
    message,
    history,
    role: requestedRole,
    userName,
    activeSubSummary,
    providerName,
    supportEmail: appCfg.support_email || 'support@thali.store',
    supportPhone: appCfg.support_phone || '',
  });

  return NextResponse.json({
    success: true,
    source: res.source,
    reply: res.data.reply,
    suggested_actions: res.data.suggested_actions,
    escalate_to_ticket: res.data.escalate_to_ticket,
  });
}
