'use client';

import { useState } from 'react';
import { LocateFixed, MapPin, Search } from 'lucide-react';

export interface ResolvedLocationPayload {
  building_no: string;
  building_name: string;
  street: string;
  locality: string;
  city: string;
  state: string;
  pincode: string;
  formatted: string;
  latitude?: number | null;
  longitude?: number | null;
}

export default function PartnerLocationAutocomplete({
  onSelect,
}: {
  onSelect: (loc: ResolvedLocationPayload) => void;
}) {
  const [query, setQuery] = useState('');
  const [predictions, setPredictions] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [resolvedLabel, setResolvedLabel] = useState('');
  const [hintError, setHintError] = useState('');

  async function searchPlaces(value: string) {
    setQuery(value);
    setHintError('');
    if (value.trim().length < 2) {
      setPredictions([]);
      return;
    }
    setSearching(true);
    try {
      const res = await fetch(
        `/api/location/autocomplete?input=${encodeURIComponent(value.trim())}`
      );
      const data = await res.json().catch(() => ({}));
      setPredictions(Array.isArray(data?.predictions) ? data.predictions : []);
    } catch {
      setPredictions([]);
    } finally {
      setSearching(false);
    }
  }

  async function handlePickPrediction(item: any) {
    setPredictions([]);
    setHintError('');
    const pid = String(item?.place_id || '').trim();
    let payload: ResolvedLocationPayload = {
      building_no: String(item?.building_no || ''),
      building_name: String(item?.building_name || ''),
      street: String(item?.street || ''),
      locality: String(item?.locality || item?.main_text || ''),
      city: String(item?.city || ''),
      state: String(item?.state || ''),
      pincode: String(item?.pincode || ''),
      formatted: String(item?.description || item?.main_text || ''),
      latitude: item?.latitude ?? null,
      longitude: item?.longitude ?? null,
    };

    if (pid && !pid.startsWith('prov-area-')) {
      try {
        const res = await fetch(
          `/api/location/autocomplete?place_id=${encodeURIComponent(pid)}`
        );
        const data = await res.json().catch(() => ({}));
        if (res.ok && data?.address) {
          payload = { ...payload, ...data.address };
        }
      } catch {}
    }

    setQuery(payload.formatted || item?.description || '');
    setResolvedLabel(
      [payload.building_no, payload.building_name, payload.locality, payload.city]
        .filter(Boolean)
        .join(', ')
    );
    onSelect(payload);
  }

  function detectGpsLocation() {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setHintError('Location detection is unavailable in this browser.');
      return;
    }
    setLocating(true);
    setHintError('');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const { latitude, longitude } = pos.coords;
          const res = await fetch(
            `/api/location/autocomplete?lat=${latitude}&lng=${longitude}`
          );
          const data = await res.json().catch(() => ({}));
          if (!res.ok || !data?.address) {
            setHintError('Unable to detect exact building here. Search your street or building below.');
          } else {
            const addr: ResolvedLocationPayload = data.address;
            setQuery(addr.formatted || addr.locality);
            setResolvedLabel(
              [addr.building_no, addr.building_name, addr.street, addr.locality]
                .filter(Boolean)
                .join(', ')
            );
            onSelect(addr);
          }
        } catch {
          setHintError('Unable to resolve location right now.');
        } finally {
          setLocating(false);
        }
      },
      () => {
        setLocating(false);
        setHintError('Allow location access to auto-detect your kitchen address.');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  }

  return (
    <div className="rounded-2xl border border-amber-200/80 bg-amber-50/50 p-3.5 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
          <MapPin size={14} className="text-[#E23744]" />
          Google Places &amp; Building-Level Pin
        </span>
        <button
          type="button"
          onClick={detectGpsLocation}
          disabled={locating}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-slate-800 disabled:opacity-50"
        >
          <LocateFixed size={12} />
          {locating ? 'Detecting GPS...' : 'Auto-Detect Building'}
        </button>
      </div>

      <div className="relative">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={query}
          onChange={(e) => void searchPlaces(e.target.value)}
          placeholder="Search building, apartment, street, or hostel..."
          className="w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 py-2 text-xs text-slate-900 outline-none focus:border-[#E23744]"
        />
      </div>

      {searching && <p className="text-[11px] text-slate-500">Searching Google Places...</p>}
      {hintError && <p className="text-[11px] font-medium text-red-600">{hintError}</p>}
      {resolvedLabel && (
        <p className="text-[11px] font-semibold text-emerald-700">
          Pin resolved: {resolvedLabel}
        </p>
      )}

      {predictions.length > 0 && (
        <ul className="max-h-44 overflow-y-auto divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
          {predictions.map((p, idx) => (
            <li key={`${p.place_id || idx}`}>
              <button
                type="button"
                onClick={() => void handlePickPrediction(p)}
                className="w-full px-3 py-2 text-left hover:bg-amber-50/70 transition"
              >
                <p className="text-xs font-bold text-slate-900 truncate">
                  {p.main_text || p.description}
                </p>
                {p.secondary_text && (
                  <p className="text-[11px] text-slate-500 truncate">{p.secondary_text}</p>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
