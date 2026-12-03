import type { getAdminClient } from '@/lib/supabase/admin';

type AdminClient = NonNullable<ReturnType<typeof getAdminClient>>;

/**
 * Uploads a base64 image data URI to the public Supabase `thali-media` bucket and
 * falls back to returning the data URI itself when storage is unavailable locally.
 */
export async function uploadDataUriToThaliMedia(
  admin: AdminClient,
  storagePrefix: string,
  rawInput: string | null | undefined,
  maxBytesLength = 3_500_000
): Promise<{ ok: true; url: string | null } | { ok: false; error: string }> {
  const raw = String(rawInput || '').trim();
  if (!raw) return { ok: true, url: null };
  if (raw.length > maxBytesLength) {
    return { ok: false, error: 'Image exceeds maximum 2.5 MB limit.' };
  }
  const match = raw.match(/^data:image\/(png|jpe?g|webp);base64,(.+)$/i);
  if (match) {
    const ext = match[1].toLowerCase() === 'png' ? 'png' : 'jpg';
    const bytes = Buffer.from(match[2], 'base64');
    const cleanPrefix = storagePrefix.replace(/^\/+|\/+$/g, '');
    const filePath = `${cleanPrefix}-${Date.now()}.${ext}`;
    try {
      await admin.storage.createBucket('thali-media', { public: true }).catch(() => null);
      await admin.storage.updateBucket('thali-media', { public: true }).catch(() => null);
      const { error: upErr } = await admin.storage
        .from('thali-media')
        .upload(filePath, bytes, { contentType: `image/${ext === 'png' ? 'png' : 'jpeg'}`, upsert: true });
      if (!upErr) {
        const { data: pub } = admin.storage.from('thali-media').getPublicUrl(filePath);
        if (pub?.publicUrl) return { ok: true, url: pub.publicUrl };
      }
      return { ok: true, url: raw };
    } catch {
      return { ok: true, url: raw };
    }
  }
  return { ok: true, url: raw };
}
