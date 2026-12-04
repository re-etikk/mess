import { NextRequest, NextResponse } from 'next/server';
import { getAdminClient } from '@/lib/supabase/admin';
import { getClientIp } from '@/lib/auth-session';
import { checkRateLimit, rateLimitHeaders } from '@/lib/rate-limiter';
import { geocodePlaceId, getGoogleMapsServerKey, reverseGeocodeCoords } from '@/lib/geocoding';

export const dynamic = 'force-dynamic';

/**
 * Structured address autocomplete & building-level reverse geocoding endpoint.
 * Query params:
 *   - input: user search text for location autocomplete
 *   - place_id: resolves exact building, coordinates, locality, city, state, pincode
 *   - lat, lng: GPS coordinates for building/premise-level reverse geocoding
 */
export async function GET(req: NextRequest) {
  const rl = checkRateLimit(`geo_autocomplete:${getClientIp(req)}`, 80, 15 * 60 * 1000);
  if (!rl.isAllowed) {
    return NextResponse.json(
      { success: false, error: 'Too many location requests. Try again shortly.' },
      { status: 429, headers: rateLimitHeaders(rl) }
    );
  }

  const { searchParams } = new URL(req.url);
  const input = (searchParams.get('input') || searchParams.get('q') || '').trim();
  const placeId = (searchParams.get('place_id') || '').trim();
  const lat = searchParams.get('lat');
  const lng = searchParams.get('lng');

  const apiKey = getGoogleMapsServerKey();

  // 0. Place Details lookup when place_id is selected
  if (placeId) {
    const resolved = await geocodePlaceId(placeId);
    if (resolved) {
      return NextResponse.json({ success: true, address: resolved });
    }
    return NextResponse.json({ success: false, error: 'Location details could not be loaded.' }, { status: 404 });
  }

  // 1. Building-level reverse geocoding when lat/lng coordinates are passed
  if (lat && lng) {
    const resolved = await reverseGeocodeCoords(lat, lng);
    if (resolved) {
      return NextResponse.json({
        success: true,
        address: resolved,
      });
    }
    return NextResponse.json({ success: false, error: 'Could not detect exact address here. Move the map pin slightly.' }, { status: 404 });
  }

  // 2. Autocomplete predictions for text input
  if (input.length < 2) {
    return NextResponse.json({ success: true, predictions: [] });
  }

  // Try Google Places Autocomplete first (includes buildings, hostels, societies & addresses)
  if (apiKey) {
    try {
      const placesUrl = `https://maps.googleapis.com/maps/api/place/autocomplete/json?input=${encodeURIComponent(
        input
      )}&components=country:in&language=en&key=${apiKey}`;
      const gRes = await fetch(placesUrl, { signal: AbortSignal.timeout(5000) });
      const gData = await gRes.json();
      if (gData.status === 'OK' && Array.isArray(gData.predictions)) {
        return NextResponse.json({
          success: true,
          predictions: gData.predictions.map((p: any) => ({
            place_id: p.place_id,
            description: p.description,
            main_text: p.structured_formatting?.main_text || p.description,
            secondary_text: p.structured_formatting?.secondary_text || '',
          })),
        });
      }
    } catch {}
  }

  // Fallback to OpenStreetMap Nominatim (Free pan-India search including buildings)
  try {
    const osmRes = await fetch(
      `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(
        input
      )}&countrycodes=in&format=jsonv2&addressdetails=1&limit=8`,
      {
        headers: { 'User-Agent': 'ThaliMessPlatform/1.0 (+https://www.thali.store)' },
        signal: AbortSignal.timeout(5000),
      }
    );
    const osmData = await osmRes.json();
    if (Array.isArray(osmData) && osmData.length > 0) {
      const predictions = osmData.map((p: any) => {
        const addr = p.address || {};
        const building = addr.house_number ? `${addr.house_number} ${addr.building || addr.road || ''}`.trim() : (addr.building || '');
        const mainText =
          building ||
          p.name ||
          addr.suburb ||
          addr.neighbourhood ||
          addr.city ||
          addr.town ||
          p.display_name.split(',')[0];
        const secParts = [
          addr.road,
          addr.suburb || addr.neighbourhood,
          addr.city || addr.town || addr.state_district,
          addr.state,
          addr.postcode,
        ].filter((v, idx, arr) => Boolean(v) && v !== mainText && arr.indexOf(v) === idx);
        const latVal = p.lat ? Number(p.lat) : null;
        const lngVal = p.lon ? Number(p.lon) : null;
        return {
          place_id: latVal != null && lngVal != null ? `osm:${latVal}:${lngVal}` : `osm-${p.place_id}`,
          description: p.display_name,
          main_text: mainText,
          secondary_text: secParts.join(', '),
          building_no: (addr.house_number || '').trim(),
          building_name: (addr.building || addr.apartments || addr.amenity || p.name || '').trim(),
          street: (addr.road || '').trim(),
          locality: (addr.suburb || addr.neighbourhood || mainText || '').trim(),
          city: (addr.city || addr.town || addr.state_district || '').trim(),
          state: (addr.state || '').trim(),
          pincode: (addr.postcode || '').trim(),
          latitude: latVal,
          longitude: lngVal,
        };
      });
      return NextResponse.json({ success: true, predictions });
    }
  } catch {}

  // Last-resort DB area suggestions matching input from registered providers
  const admin = getAdminClient();
  if (admin) {
    try {
      const safe = input.replace(/[%_,]/g, '').slice(0, 60);
      const { data: provs } = await admin
        .from('providers')
        .select('locality, city, state, pincode, latitude, longitude')
        .or(`locality.ilike.%${safe}%,city.ilike.%${safe}%`)
        .limit(8);
      const seen = new Set<string>();
      const predictions: any[] = [];
      for (const p of provs ?? []) {
        const desc = [p.locality, p.city, p.state].filter(Boolean).join(', ');
        if (desc && !seen.has(desc)) {
          seen.add(desc);
          predictions.push({
            place_id: `prov-area-${seen.size}`,
            description: desc,
            main_text: p.locality || p.city || desc,
            secondary_text: [p.city, p.state, p.pincode].filter(Boolean).join(', '),
            locality: p.locality || p.city || '',
            city: p.city || '',
            state: p.state || '',
            pincode: p.pincode || '',
            latitude: p.latitude ? Number(p.latitude) : null,
            longitude: p.longitude ? Number(p.longitude) : null,
          });
        }
      }
      return NextResponse.json({ success: true, predictions });
    } catch {}
  }

  return NextResponse.json({ success: true, predictions: [] });
}
