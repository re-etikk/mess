// ==============================================================================
// RATE LIMITING & ABUSE PREVENTION (Anti-Hack Security Layer)
// Bounded in-memory sliding-window guard for logins, OTPs, QR, lookups & APIs
// ==============================================================================

interface RateLimitRecord {
  count: number;
  resetAt: number;
}

const MAX_BUCKETS = 10_000;
const rateLimitStore = new Map<string, RateLimitRecord>();

function pruneExpiredBuckets(now: number): void {
  if (rateLimitStore.size < MAX_BUCKETS) return;
  for (const [k, rec] of rateLimitStore.entries()) {
    if (now > rec.resetAt) {
      rateLimitStore.delete(k);
    }
  }
  if (rateLimitStore.size >= MAX_BUCKETS) {
    // Evict oldest buckets first if flood exceeds MAX_BUCKETS
    let dropCount = Math.ceil(MAX_BUCKETS * 0.25);
    for (const k of rateLimitStore.keys()) {
      rateLimitStore.delete(k);
      dropCount -= 1;
      if (dropCount <= 0) break;
    }
  }
}

export interface RateLimitDecision {
  isAllowed: boolean;
  remaining: number;
  resetInMs: number;
}

/**
 * Checks and updates rate limits for a given IP or identifier.
 */
export function checkRateLimit(
  key: string,
  limit: number = 20,
  windowMs: number = 60 * 1000
): RateLimitDecision {
  const now = Date.now();
  pruneExpiredBuckets(now);

  const record = rateLimitStore.get(key);

  if (!record || now > record.resetAt) {
    rateLimitStore.set(key, { count: 1, resetAt: now + windowMs });
    return { isAllowed: true, remaining: Math.max(0, limit - 1), resetInMs: windowMs };
  }

  if (record.count >= limit) {
    return { isAllowed: false, remaining: 0, resetInMs: Math.max(0, record.resetAt - now) };
  }

  record.count += 1;
  return {
    isAllowed: true,
    remaining: Math.max(0, limit - record.count),
    resetInMs: Math.max(0, record.resetAt - now),
  };
}

export function rateLimitHeaders(decision: RateLimitDecision): Record<string, string> {
  return {
    'X-RateLimit-Remaining': String(decision.remaining),
    'Retry-After': String(Math.max(1, Math.ceil(decision.resetInMs / 1000))),
  };
}
