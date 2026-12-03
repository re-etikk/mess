import { getIndiaDateString } from './crypto';

const INDIA_WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;

/**
 * Converts a Date or ISO timestamp into an Asia/Kolkata calendar date string (YYYY-MM-DD).
 * Returns '' if missing or unparseable.
 */
export function toIndiaDateString(value?: string | Date | null): string {
  if (!value) return '';
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
    const parsed = new Date(trimmed);
    if (isNaN(parsed.getTime())) return trimmed.slice(0, 10);
    return getIndiaDateString(parsed);
  }
  if (isNaN(value.getTime())) return '';
  return getIndiaDateString(value);
}

/**
 * Returns the full English weekday name ('Monday'..'Sunday') for a YYYY-MM-DD India date.
 */
export function getIndiaWeekdayName(dateStr: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const todayStr = getIndiaDateString(new Date());
    return getIndiaWeekdayName(todayStr);
  }
  const d = new Date(`${dateStr}T12:00:00+05:30`);
  return INDIA_WEEKDAYS[d.getUTCDay()] || 'Monday';
}

/**
 * Normalizes a requested subscription start date against IST calendar date:
 * - Missing / past / today IST -> immediate `now` so day-1 QR check-ins & My Meals work instantly.
 * - Future IST date (`YYYY-MM-DD` > todayIst) -> midnight `+05:30` on that future IST date.
 */
export function normalizeSubscriptionStart(requestedStart?: string | null, now: Date = new Date()): Date {
  if (!requestedStart || !String(requestedStart).trim()) {
    return now;
  }
  const raw = String(requestedStart).trim();
  const parsed = new Date(raw);
  if (isNaN(parsed.getTime())) {
    return now;
  }

  // If client passed a pure calendar date or naive midnight timestamp (no timezone suffix), treat as IST calendar date
  const hasExplicitTz = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(raw);
  const reqIstDate = hasExplicitTz ? getIndiaDateString(parsed) : raw.slice(0, 10);
  const todayIstDate = getIndiaDateString(now);

  if (!/^\d{4}-\d{2}-\d{2}$/.test(reqIstDate) || reqIstDate <= todayIstDate) {
    return now;
  }

  const futureIstMidnight = new Date(`${reqIstDate}T00:00:00+05:30`);
  return isNaN(futureIstMidnight.getTime()) ? now : futureIstMidnight;
}
