/**
 * Safe, sanitized WhatsApp Click-to-Chat link helpers (`https://wa.me/...`).
 * Returns `null` when a phone number is missing or invalid so the UI never renders
 * placeholder or fabricated numbers.
 */
export function normalizeWhatsAppDigits(rawPhone?: string | null): string {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
  if (digits.length >= 11 && digits.length <= 15) return digits;
  return '';
}

export function buildWhatsAppUrl(
  rawPhone?: string | null,
  prefillMessage?: string
): string | null {
  const cleanDigits = normalizeWhatsAppDigits(rawPhone);
  if (!cleanDigits) return null;
  const text = (prefillMessage || '').trim();
  return text
    ? `https://wa.me/${cleanDigits}?text=${encodeURIComponent(text)}`
    : `https://wa.me/${cleanDigits}`;
}
