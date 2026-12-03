import { NextRequest, NextResponse } from 'next/server';
import { getAdminClient } from '@/lib/supabase/admin';
import { getCurrentMealSlot } from '@/lib/platform-service';
import { generateCounterQRToken, generateShortCounterCode, getIndiaDateString } from '@/lib/crypto';
import { requireProviderOwnership } from '@/lib/provider-auth';
import { ensurePlanSlotsLinked } from '@/lib/auth-session';

export async function issueProviderQr(req: NextRequest, providerId: string | null, slot: string | null) {
  if (!providerId) return NextResponse.json({ success: false, error: 'provider_id is required.' }, { status: 400 });

  const access = await requireProviderOwnership(req, providerId);
  if (!access.ok) {
    return NextResponse.json({ success: false, error: access.error }, { status: access.status });
  }

  const rawSlot = (slot || getCurrentMealSlot() || 'LUNCH').toUpperCase().trim();
  const mealSlot = rawSlot === 'ALL' ? (getCurrentMealSlot() || 'LUNCH').toUpperCase() : rawSlot;
  if (!['BREAKFAST', 'LUNCH', 'DINNER', 'SNACKS'].includes(mealSlot)) {
    return NextResponse.json({ success: false, error: 'Invalid meal slot.' }, { status: 400 });
  }

  const date = getIndiaDateString();
  const token = generateCounterQRToken({ providerId, date, slot: mealSlot });
  const shortCode = generateShortCounterCode({ providerId, date, slot: mealSlot });

  const db = getAdminClient();
  if (db) {
    try {
      const { data: existingSlots } = await db
        .from('meal_slots')
        .select('id,name')
        .eq('provider_id', providerId)
        .ilike('name', mealSlot)
        .limit(1);
      if (!existingSlots || existingSlots.length === 0) {
        const starts = mealSlot === 'BREAKFAST' ? '07:30:00' : mealSlot === 'DINNER' ? '19:30:00' : '12:00:00';
        const ends = mealSlot === 'BREAKFAST' ? '10:00:00' : mealSlot === 'DINNER' ? '22:30:00' : '15:30:00';
        await db.from('meal_slots').insert({
          provider_id: providerId,
          name: mealSlot.toLowerCase(),
          starts_at_local: starts,
          ends_at_local: ends,
          active: true,
        });
      }
      await ensurePlanSlotsLinked(db, providerId);
    } catch {}
  }

  return NextResponse.json(
    {
      success: true,
      token,
      short_code: shortCode,
      provider_id: providerId,
      date,
      slot: mealSlot,
    },
    { headers: { 'Cache-Control': 'private, no-store' } }
  );
}
