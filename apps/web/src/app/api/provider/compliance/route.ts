import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getAdminClient } from '@/lib/supabase/admin';
import { requireProviderOwnership } from '@/lib/provider-auth';
import { isAllowedMediaUrl } from '@/lib/auth-session';
import { platformStore } from '@/lib/platform-service';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';

const DocumentItemSchema = z.object({
  document_type: z.enum(['fssai', 'owner_id', 'gst', 'kitchen_license', 'other']),
  document_reference: z.string().trim().min(3).max(80),
  document_label: z.string().trim().max(80).optional(),
  file_base64: z.string().trim().optional(),
  storage_path: z.string().trim().optional(),
  expires_on: z.string().trim().optional().nullable(),
});

const CompliancePayloadSchema = z.object({
  provider_id: z.string().trim().min(1),
  fssai_number: z
    .string()
    .trim()
    .regex(/^\d{14}$/, 'FSSAI license number must be exactly 14 digits.')
    .optional()
    .or(z.literal('')),
  gstin: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/, 'Enter a valid 15-character GSTIN.')
    .optional()
    .or(z.literal('')),
  documents: z.array(DocumentItemSchema).max(6).default([]),
});

const complianceMemoryStore = new Map<
  string,
  { fssai_number?: string; gstin?: string; documents: any[] }
>();

async function uploadComplianceFile(
  admin: NonNullable<ReturnType<typeof getAdminClient>>,
  providerId: string,
  docType: string,
  rawBase64: string
): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  const raw = rawBase64.trim();
  if (raw.length > 5_500_000) {
    return { ok: false, error: 'Document file must be under 4 MB.' };
  }
  const match = raw.match(/^data:(image\/(png|jpe?g|webp)|application\/pdf);base64,(.+)$/i);
  if (!match) {
    if (isAllowedMediaUrl(raw)) return { ok: true, url: raw };
    return { ok: false, error: 'Upload a valid JPG, PNG, WebP, or PDF document.' };
  }

  const mime = match[1].toLowerCase();
  const ext = mime === 'application/pdf' ? 'pdf' : mime.includes('png') ? 'png' : 'jpg';
  const bytes = Buffer.from(match[3], 'base64');
  const objectPath = `compliance/${providerId}/${docType}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}.${ext}`;

  try {
    await admin.storage.createBucket('thali-media', { public: true }).catch(() => null);
    const { error } = await admin.storage
      .from('thali-media')
      .upload(objectPath, bytes, { contentType: mime, upsert: true });
    if (!error) {
      const { data: pub } = admin.storage.from('thali-media').getPublicUrl(objectPath);
      if (pub?.publicUrl) return { ok: true, url: pub.publicUrl };
    }
  } catch {}
  return { ok: true, url: `compliance-pending://${objectPath}` };
}

export async function GET(req: NextRequest) {
  const providerId = new URL(req.url).searchParams.get('provider_id')?.trim() || '';
  if (!providerId) {
    return NextResponse.json({ success: false, error: 'provider_id is required.' }, { status: 400 });
  }
  const access = await requireProviderOwnership(req, providerId);
  if (!access.ok) {
    return NextResponse.json({ success: false, error: access.error }, { status: access.status });
  }

  const admin = getAdminClient();
  if (admin && /^[0-9a-f-]{36}$/i.test(providerId)) {
    try {
      const [{ data: prov }, { data: docs }] = await Promise.all([
        admin.from('providers').select('id,fssai_number,gstin').eq('id', providerId).maybeSingle(),
        admin
          .from('provider_compliance_documents')
          .select('id,document_type,document_reference,storage_path,expires_on,verification_status,uploaded_at')
          .eq('provider_id', providerId)
          .order('uploaded_at', { ascending: false }),
      ]);
      return NextResponse.json({
        success: true,
        fssai_number: prov?.fssai_number || complianceMemoryStore.get(providerId)?.fssai_number || '',
        gstin: prov?.gstin || complianceMemoryStore.get(providerId)?.gstin || '',
        documents: docs ?? complianceMemoryStore.get(providerId)?.documents ?? [],
      });
    } catch {}
  }

  const mem = complianceMemoryStore.get(providerId) || { fssai_number: '', gstin: '', documents: [] };
  return NextResponse.json({ success: true, ...mem });
}

export async function POST(req: NextRequest) {
  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json({ success: false, error: 'Invalid request body.' }, { status: 400 });
  }

  const parsed = CompliancePayloadSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, error: parsed.error.issues[0]?.message || 'Check document details and retry.' },
      { status: 400 }
    );
  }

  const { provider_id: providerId, fssai_number: fssaiNumber, gstin, documents } = parsed.data;
  const access = await requireProviderOwnership(req, providerId);
  if (!access.ok) {
    return NextResponse.json({ success: false, error: access.error }, { status: access.status });
  }

  const admin = getAdminClient();
  const savedDocs: any[] = [];

  for (const doc of documents) {
    let storagePath = doc.storage_path || '';
    if (doc.file_base64) {
      if (admin) {
        const up = await uploadComplianceFile(admin, providerId, doc.document_type, doc.file_base64);
        if (!up.ok) {
          return NextResponse.json({ success: false, error: up.error }, { status: 400 });
        }
        storagePath = up.url;
      } else {
        storagePath = `mem://compliance/${providerId}/${doc.document_type}-${Date.now()}`;
      }
    }
    if (!storagePath) {
      storagePath = `reference://${doc.document_type}/${doc.document_reference}`;
    }

    const row = {
      id: crypto.randomUUID(),
      provider_id: providerId,
      document_type: doc.document_type,
      document_reference: doc.document_reference,
      storage_path: storagePath,
      expires_on: doc.expires_on || null,
      verification_status: 'pending_review',
    };

    if (admin && /^[0-9a-f-]{36}$/i.test(providerId)) {
      try {
        await admin
          .from('provider_compliance_documents')
          .delete()
          .eq('provider_id', providerId)
          .eq('document_type', doc.document_type);
        const { data: inserted } = await admin
          .from('provider_compliance_documents')
          .insert({
            ...row,
            document_label: doc.document_label || doc.document_type.toUpperCase(),
          })
          .select('*')
          .maybeSingle();
        if (inserted) {
          savedDocs.push(inserted);
          continue;
        }
      } catch {}
    }
    savedDocs.push(row);
  }

  if (admin && /^[0-9a-f-]{36}$/i.test(providerId)) {
    try {
      const updateCols: Record<string, string> = {};
      if (fssaiNumber) updateCols.fssai_number = fssaiNumber;
      if (gstin) updateCols.gstin = gstin;
      if (Object.keys(updateCols).length > 0) {
        await admin.from('providers').update(updateCols).eq('id', providerId);
      }
    } catch {}
  }

  const prev = complianceMemoryStore.get(providerId) || { documents: [] };
  complianceMemoryStore.set(providerId, {
    fssai_number: fssaiNumber || prev.fssai_number || '',
    gstin: gstin || prev.gstin || '',
    documents: savedDocs.length > 0 ? savedDocs : prev.documents,
  });

  const memProv = platformStore.providers.get(providerId) as any;
  if (memProv) {
    if (fssaiNumber) memProv.fssai_number = fssaiNumber;
    if (gstin) memProv.gstin = gstin;
  }

  return NextResponse.json({
    success: true,
    fssai_number: fssaiNumber || '',
    gstin: gstin || '',
    documents: savedDocs,
    message: 'Compliance documents submitted for review.',
  });
}
