export interface GeocodedLocation {
  formatted: string;
  locality: string;
  city: string;
  state: string;
  pincode: string;
  latitude: number | null;
  longitude: number | null;
}

function getMapsApiKey(): string {
  return (process.env.GOOGLE_MAPS_API_KEY || process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || '').trim();
}

function parseGoogleAddressComponents(components: any[] | undefined, formatted: string, lat: number | null, lng: number | null): GeocodedLocation {
  const comp = (t: string) =>
    components?.find((c: any) => Array.isArray(c.types) && c.types.includes(t))?.long_name || '';
  const locality =
    comp('sublocality_level_1') ||
    comp('sublocality') ||
    comp('neighborhood') ||
    comp('locality') ||
    formatted.split(',')[0] ||
    '';
  const city = comp('locality') || comp('administrative_area_level_2') || '';
  return {
    formatted,
    locality: String(locality).trim(),
    city: String(city).trim(),
    state: String(comp('administrative_area_level_1') || '').trim(),
    pincode: String(comp('postal_code') || '').trim(),
    latitude: lat != null && Number.isFinite(lat) ? lat : null,
    longitude: lng != null && Number.isFinite(lng) ? lng : null,
  };
}

export async function geocodePlaceId(placeId: string): Promise<GeocodedLocation | null> {
  const cleanId = (placeId || '').trim();
  const apiKey = getMapsApiKey();
  if (!cleanId || !apiKey) return null;

  try {
    const res = await fetch(
      `https://maps.googleapis.com/maps/api/place/details/json?place_id=${encodeURIComponent(cleanId)}&fields=geometry,address_components,formatted_address,name&key=${apiKey}`,
      { next: { revalidate: 3600 } }
    );
    const data = await res.json();
    const r = data?.result;
    if (r?.geometry?.location) {
      const lat = Number(r.geometry.location.lat);
      const lng = Number(r.geometry.location.lng);
      const parsed = parseGoogleAddressComponents(r.address_components, r.formatted_address || r.name || '', lat, lng);
      if (!parsed.locality && r.name) parsed.locality = String(r.name);
      return parsed;
    }
  } catch {}
  return null;
}

export async function geocodeAddressText(addressText: string): Promise<GeocodedLocation | null> {
  const clean = (addressText || '').trim();
  if (!clean) return null;
  const apiKey = getMapsApiKey();

  if (apiKey) {
    try {
      const res = await fetch(
        `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(`${clean}, India`)}&components=country:IN&key=${apiKey}`,
        { next: { revalidate: 3600 } }
      );
      const data = await res.json();
      const first = data?.results?.[0];
      if (first?.geometry?.location) {
        return parseGoogleAddressComponents(
          first.address_components,
          first.formatted_address || clean,
          Number(first.geometry.location.lat),
          Number(first.geometry.location.lng)
        );
      }
    } catch {}
  }

  try {
    const osmRes = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&countrycodes=in&limit=1&q=${encodeURIComponent(clean)}`,
      { headers: { 'User-Agent': 'ThaliApp/1.0 (https://www.thali.store)' } }
    );
    const rows = await osmRes.json();
    const first = Array.isArray(rows) ? rows[0] : null;
    if (first?.lat && first?.lon) {
      const a = first.address || {};
      return {
        formatted: first.display_name || clean,
        locality: a.suburb || a.neighbourhood || a.road || a.town || clean.split(',')[0] || '',
        city: a.city || a.town || a.state_district || '',
        state: a.state || '',
        pincode: a.postcode || '',
        latitude: Number(first.lat),
        longitude: Number(first.lon),
      };
    }
  } catch {}

  return null;
}
