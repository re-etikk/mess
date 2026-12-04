export interface StructuredAddressComponents {
  building_no: string;
  building_name: string;
  street: string;
  locality: string;
  city: string;
  state: string;
  pincode: string;
  formatted: string;
}

export interface GeocodeResult extends StructuredAddressComponents {
  latitude: number;
  longitude: number;
}

export function getGoogleMapsServerKey(): string {
  return (
    process.env.GOOGLE_MAPS_SERVER_KEY ||
    process.env.GOOGLE_MAPS_API_KEY ||
    process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ||
    ''
  ).trim();
}

export function extractGoogleAddressComponents(
  components: Array<{ long_name?: string; short_name?: string; types?: string[] }> = [],
  formattedAddress = '',
  placeName = ''
): StructuredAddressComponents {
  const byType = (types: string[]) => {
    for (const t of types) {
      const match = components.find((c) => Array.isArray(c.types) && c.types.includes(t));
      if (match?.long_name?.trim()) return match.long_name.trim();
    }
    return '';
  };

  const subpremise = byType(['subpremise']);
  const streetNum = byType(['street_number']);
  const buildingNo = [subpremise, streetNum].filter(Boolean).join(', ');

  const rawBuildingName = byType(['premise', 'sublocality_level_3', 'establishment', 'point_of_interest']);
  const buildingName = rawBuildingName || placeName.trim();
  const street = byType(['route', 'neighborhood', 'sublocality_level_2']);

  const sublocality = byType(['sublocality_level_1', 'sublocality', 'sublocality_level_2', 'neighborhood']);
  const city = byType(['locality', 'administrative_area_level_2', 'administrative_area_level_3']);
  const state = byType(['administrative_area_level_1']);
  const pincode = byType(['postal_code']);

  const locality = sublocality || buildingName || street || city || 'Local Area';
  const lineParts = [buildingNo, buildingName, street, locality, city, state, pincode]
    .filter((v, idx, arr) => Boolean(v) && arr.indexOf(v) === idx);
  const formatted = formattedAddress.trim() || lineParts.join(', ');

  return {
    building_no: buildingNo,
    building_name: buildingName,
    street,
    locality,
    city: city || state || 'India',
    state,
    pincode,
    formatted,
  };
}

function extractNominatimAddress(data: any): StructuredAddressComponents {
  const addr = (data?.address && typeof data.address === 'object' ? data.address : {}) as Record<string, string>;
  const buildingNo = (addr.house_number || '').trim();
  const buildingName = (
    addr.building ||
    addr.apartments ||
    addr.residential ||
    addr.amenity ||
    addr.commercial ||
    addr.shop ||
    data?.name ||
    ''
  ).trim();
  const street = (addr.road || addr.pedestrian || addr.footway || addr.neighbourhood || '').trim();
  const locality = (
    addr.suburb ||
    addr.neighbourhood ||
    addr.city_district ||
    addr.quarter ||
    addr.village ||
    addr.town ||
    street ||
    'Local Area'
  ).trim();
  const city = (addr.city || addr.town || addr.state_district || addr.county || locality || 'India').trim();
  const state = (addr.state || '').trim();
  const pincode = (addr.postcode || '').trim();

  const lineParts = [buildingNo, buildingName, street, locality, city, state, pincode]
    .filter((v, idx, arr) => Boolean(v) && arr.indexOf(v) === idx);

  return {
    building_no: buildingNo,
    building_name: buildingName,
    street,
    locality,
    city,
    state,
    pincode,
    formatted: lineParts.join(', ') || String(data?.display_name || '').trim() || locality,
  };
}

/**
 * Resolves high-precision building-level coordinates & structured address fields
 * using Google Places Nearby Search + Geocoding, with Nominatim zoom=18 fallback.
 */
export async function reverseGeocodeCoords(lat: string | number, lng: string | number): Promise<GeocodeResult | null> {
  const numLat = Number(lat);
  const numLng = Number(lng);
  if (!Number.isFinite(numLat) || !Number.isFinite(numLng)) return null;

  const apiKey = getGoogleMapsServerKey();
  if (apiKey) {
    try {
      const geoUrl = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${numLat},${numLng}&location_type=ROOFTOP|RANGE_INTERPOLATED|GEOMETRIC_CENTER&language=en&key=${apiKey}`;
      const gRes = await fetch(geoUrl, { signal: AbortSignal.timeout(6000) });
      const gData = await gRes.json();

      const results: any[] = Array.isArray(gData?.results) ? gData.results : [];
      if (results.length > 0) {
        // Pick the most granular result (premise / subpremise / street_address first)
        const best =
          results.find((r) =>
            (r.types || []).some((t: string) => ['subpremise', 'premise', 'street_address'].includes(t))
          ) || results[0];

        let nearestBuildingName = '';
        // If Google Geocoding lacked a building/premise name, query nearby building/establishment within 60m
        const hasBuilding = Array.isArray(best.address_components) &&
          best.address_components.some((c: any) =>
            (c.types || []).some((t: string) => ['premise', 'subpremise', 'establishment', 'point_of_interest'].includes(t))
          );
        if (!hasBuilding) {
          try {
            const nearbyUrl = `https://maps.googleapis.com/maps/api/place/nearbysearch/json?location=${numLat},${numLng}&rankby=distance&key=${apiKey}`;
            const nRes = await fetch(nearbyUrl, { signal: AbortSignal.timeout(4000) });
            const nData = await nRes.json();
            const topPlace = Array.isArray(nData?.results) ? nData.results[0] : null;
            if (topPlace?.name) {
              nearestBuildingName = String(topPlace.name).trim();
            }
          } catch {}
        }

        const parsed = extractGoogleAddressComponents(
          best.address_components || [],
          best.formatted_address || '',
          nearestBuildingName
        );
        return {
          latitude: Number(best.geometry?.location?.lat ?? numLat),
          longitude: Number(best.geometry?.location?.lng ?? numLng),
          ...parsed,
        };
      }
    } catch {}
  }

  try {
    const nomUrl = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${numLat}&lon=${numLng}&zoom=18&addressdetails=1`;
    const nRes = await fetch(nomUrl, {
      headers: { 'User-Agent': 'ThaliMessPlatform/1.0 (+https://www.thali.store)' },
      signal: AbortSignal.timeout(6000),
    });
    const nData = await nRes.json();
    if (nData && !nData.error) {
      const parsed = extractNominatimAddress(nData);
      return {
        latitude: Number(nData.lat ?? numLat),
        longitude: Number(nData.lon ?? numLng),
        ...parsed,
      };
    }
  } catch {}

  return null;
}

/**
 * Resolves geographic coordinates & structured Indian address components
 * from Google Place ID (or `osm:<lat>:<lng>:<label>` fallback).
 */
export async function geocodePlaceId(placeId: string): Promise<GeocodeResult | null> {
  const cleanId = placeId.trim();
  if (!cleanId) return null;

  if (cleanId.startsWith('osm:')) {
    const parts = cleanId.split(':');
    if (parts.length >= 3) {
      const rLat = Number(parts[1]);
      const rLng = Number(parts[2]);
      if (Number.isFinite(rLat) && Number.isFinite(rLng)) {
        const rev = await reverseGeocodeCoords(rLat, rLng);
        if (rev) return rev;
      }
    }
  }

  const apiKey = getGoogleMapsServerKey();
  if (apiKey) {
    try {
      const url = `https://maps.googleapis.com/maps/api/place/details/json?place_id=${encodeURIComponent(cleanId)}&fields=name,geometry,address_components,formatted_address&key=${apiKey}`;
      const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
      const data = await res.json();
      const result = data?.result;
      const lat = result?.geometry?.location?.lat;
      const lng = result?.geometry?.location?.lng;
      if (lat != null && lng != null) {
        const parsed = extractGoogleAddressComponents(
          result.address_components || [],
          result.formatted_address || '',
          result.name || ''
        );
        return {
          latitude: Number(lat),
          longitude: Number(lng),
          ...parsed,
        };
      }
    } catch {}
  }

  return null;
}

/**
 * Resolves coordinates & structured locality/city from free-text address.
 */
export async function geocodeAddressText(address: string): Promise<GeocodeResult | null> {
  const clean = address.trim();
  if (!clean) return null;

  const apiKey = getGoogleMapsServerKey();
  if (apiKey) {
    try {
      const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(clean)}&components=country:IN&key=${apiKey}`;
      const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
      const data = await res.json();
      const first = data?.results?.[0];
      const lat = first?.geometry?.location?.lat;
      const lng = first?.geometry?.location?.lng;
      if (lat != null && lng != null) {
        const parsed = extractGoogleAddressComponents(
          first.address_components || [],
          first.formatted_address || clean
        );
        return {
          latitude: Number(lat),
          longitude: Number(lng),
          ...parsed,
        };
      }
    } catch {}
  }

  try {
    const nomUrl = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(clean)}&countrycodes=in&format=jsonv2&addressdetails=1&limit=1`;
    const res = await fetch(nomUrl, {
      headers: { 'User-Agent': 'ThaliMessPlatform/1.0 (+https://www.thali.store)' },
      signal: AbortSignal.timeout(6000),
    });
    const list = await res.json();
    const first = Array.isArray(list) ? list[0] : null;
    if (first?.lat && first?.lon) {
      const parsed = extractNominatimAddress(first);
      return {
        latitude: Number(first.lat),
        longitude: Number(first.lon),
        ...parsed,
      };
    }
  } catch {}

  return null;
}
