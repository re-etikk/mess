import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { clearAllAuthCookies } from '@/lib/admin-session';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();
    await supabase.auth.signOut();
  } catch {}

  const res = NextResponse.json({ success: true, redirectTo: '/admin/login' });
  clearAllAuthCookies(res, req);
  res.headers.set('Cache-Control', 'private, no-store, max-age=0');
  return res;
}
