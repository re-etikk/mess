import { NextRequest, NextResponse } from 'next/server';
import { clearAllAuthCookies } from '@/lib/admin-session';
import { createClient } from '@/lib/supabase/server';

export async function POST(req: NextRequest) {
  let signOutErr = false;
  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.signOut();
    if (error) signOutErr = true;
  } catch {
    signOutErr = true;
  }

  const res = NextResponse.json(
    signOutErr ? { success: true, cleared: true } : { success: true }
  );
  clearAllAuthCookies(res, req);
  res.headers.set('Cache-Control', 'private, no-store, max-age=0');
  return res;
}
