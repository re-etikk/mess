import { NextRequest, NextResponse } from 'next/server';
import { getAdminClient } from '@/lib/supabase/admin';
import { requireCustomerIdentity } from '@/lib/auth-session';
import { requireProviderOwnership } from '@/lib/provider-auth';

export const dynamic = 'force-dynamic';

const MAX_BYTES = 3 * 1024 * 1024; // 3 MB

export async function POST(req: NextRequest) {
  const admin = getAdminClient();
  if (!admin) {
    return NextResponse.json({ success: false, error: 'Storage service unavailable.' }, { status: 503 });
  }

  let providerId = '';
  let customerId = '';
  let fileBuffer: Buffer | null = null;
  let fileName = `chat-${Date.now()}.jpg`;
  let contentType = 'image/jpeg';

  try {
    const ct = req.headers.get('content-type') || '';
    if (ct.includes('multipart/form-data')) {
      const form = await req.formData();
      providerId = String(form.get('provider_id') || '').trim();
      customerId = String(form.get('customer_id') || '').trim();
      const file = form.get('file');
      if (file && file instanceof Blob) {
        if (file.size > MAX_BYTES) {
          return NextResponse.json({ success: false, error: 'Image must be under 3 MB.' }, { status: 413 });
        }
        const ab = await file.arrayBuffer();
        fileBuffer = Buffer.from(ab);
        fileName = (file as any).name || fileName;
        contentType = file.type || contentType;
      }
    } else {
      const body = await req.json().catch(() => ({}));
      providerId = String(body.provider_id || '').trim();
      customerId = String(body.customer_id || '').trim();
      const b64 = String(body.base64 || body.image || '').trim();
      if (b64) {
        const mimeMatch = b64.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,/);
        if (mimeMatch) contentType = mimeMatch[1];
        const raw = b64.includes(',') ? b64.split(',')[1] : b64;
        fileBuffer = Buffer.from(raw, 'base64');
        if (fileBuffer.byteLength > MAX_BYTES) {
          return NextResponse.json({ success: false, error: 'Image must be under 3 MB.' }, { status: 413 });
        }
        fileName = String(body.file_name || fileName);
        if (body.content_type) contentType = String(body.content_type);
      }
    }

    if (!providerId || !customerId) {
      return NextResponse.json({ success: false, error: 'provider_id and customer_id are required.' }, { status: 400 });
    }

    const provAuth = await requireProviderOwnership(req, providerId);
    let authorized = provAuth.ok;
    let authStatus: number = provAuth.ok ? 200 : provAuth.status;
    if (!authorized) {
      const custAuth = await requireCustomerIdentity(req, customerId);
      authorized = custAuth.ok;
      if (!custAuth.ok) {
        authStatus = custAuth.status === 403 || authStatus === 403 ? 403 : 401;
      }
    }

    if (!authorized) {
      return NextResponse.json({ success: false, error: 'Authentication required to upload chat media.' }, { status: authStatus });
    }

    if (!fileBuffer || fileBuffer.byteLength === 0) {
      return NextResponse.json({ success: false, error: 'No image data provided.' }, { status: 400 });
    }

    const safeFileName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storagePath = `chat/${providerId}/${customerId}/${Date.now()}-${safeFileName}`;

    await admin.storage.createBucket('thali-media', { public: true }).catch(() => {});

    const { error: uploadError } = await admin.storage
      .from('thali-media')
      .upload(storagePath, fileBuffer, {
        contentType,
        upsert: false,
      });

    if (uploadError) {
      console.error('Chat upload error:', uploadError.message);
      return NextResponse.json({ success: false, error: 'Failed to upload image.' }, { status: 500 });
    }

    const { data: urlData } = admin.storage.from('thali-media').getPublicUrl(storagePath);
    return NextResponse.json({ success: true, url: urlData.publicUrl }, { status: 201 });
  } catch (err: any) {
    console.error('Chat upload exception:', err?.message);
    return NextResponse.json({ success: false, error: 'Failed to upload image.' }, { status: 500 });
  }
}
