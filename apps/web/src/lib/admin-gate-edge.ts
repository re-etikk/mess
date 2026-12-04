export const ADMIN_GATE_COOKIE = 'thali_admin_session';
export const ADMIN_GATE_PREFIX = 'thali_adm_';

export interface AdminGatePayload {
  userId: string;
  email: string;
  adminRole: string;
  iat: number;
  exp: number;
}

const enc = new TextEncoder();
const dec = new TextDecoder();

function toHex(bytes: ArrayBuffer | Uint8Array): string {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let out = '';
  for (let i = 0; i < view.length; i += 1) {
    out += view[i].toString(16).padStart(2, '0');
  }
  return out;
}

function toBase64Url(input: string): string {
  const bytes = enc.encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(b64u: string): string | null {
  try {
    const padded = b64u.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64u.length + 3) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return dec.decode(bytes);
  } catch {
    return null;
  }
}

function constantTimeEqualHex(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return toHex(sig);
}

export async function getAdminGateSecret(): Promise<string | null> {
  const dedicated =
    process.env.ADMIN_GATE_SECRET ||
    process.env.SESSION_SIGNING_SECRET ||
    process.env.QR_SIGNING_SECRET ||
    process.env.QR_HMAC_SECRET;
  if (dedicated && dedicated.trim().length >= 16) {
    return await hmacSha256Hex(dedicated.trim(), 'thali-admin-gate-v1');
  }

  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (serviceKey && serviceKey.trim().length >= 16) {
    return await hmacSha256Hex(serviceKey.trim(), 'thali-admin-gate-v1');
  }

  if (process.env.NODE_ENV === 'test') {
    return await hmacSha256Hex('test-only-thali-session-secret-0001', 'thali-admin-gate-v1');
  }
  return null;
}

export async function signAdminGateToken(input: {
  userId: string;
  email: string;
  adminRole: string;
  ttlSeconds?: number;
}): Promise<string> {
  const secret = await getAdminGateSecret();
  if (!secret) {
    throw new Error('Admin gate signing secret is not configured on this server.');
  }
  const now = Math.floor(Date.now() / 1000);
  const payload: AdminGatePayload = {
    userId: input.userId,
    email: input.email,
    adminRole: input.adminRole,
    iat: now,
    exp: now + (input.ttlSeconds ?? 4 * 3600),
  };
  const b64 = toBase64Url(JSON.stringify(payload));
  const sig = await hmacSha256Hex(secret, `${ADMIN_GATE_PREFIX}${b64}`);
  return `${ADMIN_GATE_PREFIX}${b64}.${sig}`;
}

export async function verifyAdminGateToken(
  token: string | null | undefined,
  expectedUserId?: string
): Promise<AdminGatePayload | null> {
  const trimmed = (token || '').trim();
  if (!trimmed.startsWith(ADMIN_GATE_PREFIX)) return null;

  const rest = trimmed.slice(ADMIN_GATE_PREFIX.length);
  const dotIdx = rest.indexOf('.');
  if (dotIdx <= 0) return null;

  const b64 = rest.slice(0, dotIdx);
  const sig = rest.slice(dotIdx + 1);
  if (!b64 || !sig) return null;

  const secret = await getAdminGateSecret();
  if (!secret) return null;

  const expectedSig = await hmacSha256Hex(secret, `${ADMIN_GATE_PREFIX}${b64}`);
  if (!constantTimeEqualHex(sig, expectedSig)) return null;

  const decoded = fromBase64Url(b64);
  if (!decoded) return null;

  try {
    const payload = JSON.parse(decoded) as AdminGatePayload;
    if (!payload?.userId || !payload?.exp) return null;
    if (Math.floor(Date.now() / 1000) > Number(payload.exp)) return null;
    if (expectedUserId && payload.userId !== expectedUserId) return null;
    return payload;
  } catch {
    return null;
  }
}

export const ADMIN_CHALLENGE_PREFIX = 'thali_adm_chk_';

export interface AdminChallengePayload {
  userId: string;
  email: string;
  adminRole: string;
  totpAvailable?: boolean;
  nonce: string;
  iat: number;
  exp: number;
}

export async function signAdminChallengeToken(input: {
  userId: string;
  email: string;
  adminRole: string;
  totpAvailable?: boolean;
  ttlSeconds?: number;
}): Promise<string> {
  const secret = await getAdminGateSecret();
  if (!secret) {
    throw new Error('Service temporarily unavailable.');
  }
  const now = Math.floor(Date.now() / 1000);
  const randBytes = new Uint8Array(12);
  crypto.getRandomValues(randBytes);
  const payload: AdminChallengePayload = {
    userId: input.userId,
    email: input.email,
    adminRole: input.adminRole,
    totpAvailable: Boolean(input.totpAvailable),
    nonce: toHex(randBytes),
    iat: now,
    exp: now + (input.ttlSeconds ?? 300),
  };
  const b64 = toBase64Url(JSON.stringify(payload));
  const sig = await hmacSha256Hex(secret, `${ADMIN_CHALLENGE_PREFIX}${b64}`);
  return `${ADMIN_CHALLENGE_PREFIX}${b64}.${sig}`;
}

export async function verifyAdminChallengeToken(
  token: string | null | undefined
): Promise<AdminChallengePayload | null> {
  const trimmed = (token || '').trim();
  if (!trimmed.startsWith(ADMIN_CHALLENGE_PREFIX)) return null;

  const rest = trimmed.slice(ADMIN_CHALLENGE_PREFIX.length);
  const dotIdx = rest.indexOf('.');
  if (dotIdx <= 0) return null;

  const b64 = rest.slice(0, dotIdx);
  const sig = rest.slice(dotIdx + 1);
  if (!b64 || !sig) return null;

  const secret = await getAdminGateSecret();
  if (!secret) return null;

  const expectedSig = await hmacSha256Hex(secret, `${ADMIN_CHALLENGE_PREFIX}${b64}`);
  if (!constantTimeEqualHex(sig, expectedSig)) return null;

  const decoded = fromBase64Url(b64);
  if (!decoded) return null;

  try {
    const payload = JSON.parse(decoded) as AdminChallengePayload;
    if (!payload?.userId || !payload?.email || !payload?.exp) return null;
    if (Math.floor(Date.now() / 1000) > Number(payload.exp)) return null;
    return payload;
  } catch {
    return null;
  }
}
