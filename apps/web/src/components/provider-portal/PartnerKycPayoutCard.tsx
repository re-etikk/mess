'use client';

import { useState } from 'react';
import { CheckCircle2, FileCheck2, Landmark, ShieldCheck, Upload } from 'lucide-react';

async function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

export default function PartnerKycPayoutCard({
  providerId,
}: {
  providerId: string;
}) {
  const [fssaiNumber, setFssaiNumber] = useState('');
  const [ownerIdRef, setOwnerIdRef] = useState('');
  const [gstin, setGstin] = useState('');
  const [fssaiFileName, setFssaiFileName] = useState('');
  const [fssaiBase64, setFssaiBase64] = useState('');
  const [ownerIdFileName, setOwnerIdFileName] = useState('');
  const [ownerIdBase64, setOwnerIdBase64] = useState('');

  const [upiId, setUpiId] = useState('');
  const [upiVerifiedName, setUpiVerifiedName] = useState('');
  const [ifscCode, setIfscCode] = useState('');
  const [bankInfo, setBankInfo] = useState('');
  const [accountNumber, setAccountNumber] = useState('');

  const [saving, setSaving] = useState(false);
  const [savedOk, setSavedOk] = useState(false);
  const [err, setErr] = useState('');

  async function pickFile(
    e: React.ChangeEvent<HTMLInputElement>,
    kind: 'fssai' | 'owner'
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 3.5 * 1024 * 1024) {
      setErr('Document must be under 3.5 MB.');
      return;
    }
    setErr('');
    const dataUrl = await fileToDataUrl(file);
    if (kind === 'fssai') {
      setFssaiFileName(file.name);
      setFssaiBase64(dataUrl);
    } else {
      setOwnerIdFileName(file.name);
      setOwnerIdBase64(dataUrl);
    }
  }

  async function verifyUpi() {
    if (!upiId.includes('@')) return;
    const res = await fetch(`/api/upi/lookup?upi_id=${encodeURIComponent(upiId.trim())}`);
    const d = await res.json().catch(() => ({}));
    if (res.ok && d.success) {
      setUpiVerifiedName(`${d.name} (${d.bank})`);
    }
  }

  async function verifyIfsc() {
    if (ifscCode.trim().length < 11) return;
    const res = await fetch(`/api/bank/ifsc?code=${encodeURIComponent(ifscCode.trim().toUpperCase())}`);
    const d = await res.json().catch(() => ({}));
    if (res.ok && d.success) {
      setBankInfo(`${d.bank} · ${d.branch}`);
    }
  }

  async function saveKycAndPayout() {
    if (!providerId) return;
    setErr('');
    const cleanFssai = fssaiNumber.replace(/\D/g, '');
    if (cleanFssai && cleanFssai.length !== 14) {
      setErr('Enter a valid 14-digit FSSAI license number.');
      return;
    }
    setSaving(true);
    try {
      const documents: any[] = [];
      if (cleanFssai) {
        documents.push({
          document_type: 'fssai',
          document_reference: cleanFssai,
          document_label: 'FSSAI Certificate',
          file_base64: fssaiBase64 || undefined,
        });
      }
      if (ownerIdRef.trim().length >= 3) {
        documents.push({
          document_type: 'owner_id',
          document_reference: ownerIdRef.trim(),
          document_label: 'Owner Identity KYC',
          file_base64: ownerIdBase64 || undefined,
        });
      }

      if (cleanFssai || documents.length > 0 || gstin.trim()) {
        const res = await fetch('/api/provider/compliance', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            provider_id: providerId,
            fssai_number: cleanFssai || undefined,
            gstin: gstin.trim() || undefined,
            documents,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.success) {
          throw new Error(data.error || 'Could not save verification documents.');
        }
      }

      if (upiId.trim() || accountNumber.trim()) {
        await fetch('/api/provider/payment-settings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            provider_id: providerId,
            upi_id: upiId.trim(),
            upi_name: upiVerifiedName || 'Kitchen Payout',
            account_number: accountNumber.trim(),
            ifsc_code: ifscCode.trim().toUpperCase(),
            bank_name: bankInfo,
          }),
        });
      }

      setSavedOk(true);
    } catch (e: any) {
      setErr(e?.message || 'Unable to save documents right now.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-4 text-xs">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-bold text-slate-900">
          <ShieldCheck size={16} className="text-[#E23744]" />
          Legal Documents &amp; Payout Settlement
        </div>
        {savedOk && (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
            <CheckCircle2 size={12} /> Saved
          </span>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="block font-bold text-slate-700 mb-1">14-Digit FSSAI License</label>
          <input
            type="text"
            maxLength={14}
            value={fssaiNumber}
            onChange={(e) => setFssaiNumber(e.target.value.replace(/\D/g, ''))}
            placeholder="20425341000280"
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 outline-none focus:border-[#E23744]"
          />
          <label className="mt-1.5 inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-bold text-[#E23744]">
            <Upload size={12} />
            {fssaiFileName ? fssaiFileName : 'Upload FSSAI Certificate (PDF/Photo)'}
            <input
              type="file"
              accept="image/*,application/pdf"
              onChange={(e) => void pickFile(e, 'fssai')}
              className="hidden"
            />
          </label>
        </div>

        <div>
          <label className="block font-bold text-slate-700 mb-1">Owner KYC ID (PAN / Aadhaar Last 4)</label>
          <input
            type="text"
            value={ownerIdRef}
            onChange={(e) => setOwnerIdRef(e.target.value.toUpperCase())}
            placeholder="PAN or ID Reference"
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 outline-none focus:border-[#E23744]"
          />
          <label className="mt-1.5 inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-bold text-[#E23744]">
            <FileCheck2 size={12} />
            {ownerIdFileName ? ownerIdFileName : 'Upload Owner ID Document'}
            <input
              type="file"
              accept="image/*,application/pdf"
              onChange={(e) => void pickFile(e, 'owner')}
              className="hidden"
            />
          </label>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3 pt-1 border-t border-slate-200">
        <div>
          <label className="block font-bold text-slate-700 mb-1">Kitchen UPI ID</label>
          <div className="flex gap-1">
            <input
              type="text"
              value={upiId}
              onChange={(e) => setUpiId(e.target.value)}
              onBlur={() => void verifyUpi()}
              placeholder="kitchen@okaxis"
              className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 outline-none focus:border-[#E23744]"
            />
          </div>
          {upiVerifiedName && (
            <p className="mt-1 text-[10px] font-bold text-emerald-700">{upiVerifiedName}</p>
          )}
        </div>
        <div>
          <label className="block font-bold text-slate-700 mb-1">Bank Account No.</label>
          <input
            type="text"
            value={accountNumber}
            onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, ''))}
            placeholder="Optional bank payout"
            className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 outline-none focus:border-[#E23744]"
          />
        </div>
        <div>
          <label className="block font-bold text-slate-700 mb-1">IFSC Code / GSTIN</label>
          <input
            type="text"
            maxLength={11}
            value={ifscCode}
            onChange={(e) => setIfscCode(e.target.value.toUpperCase())}
            onBlur={() => void verifyIfsc()}
            placeholder="SBIN0001234"
            className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 outline-none focus:border-[#E23744]"
          />
          {bankInfo && (
            <p className="mt-1 text-[10px] font-bold text-emerald-700 flex items-center gap-1">
              <Landmark size={11} /> {bankInfo}
            </p>
          )}
        </div>
      </div>

      {err && <p className="text-[11px] font-bold text-red-600">{err}</p>}

      <button
        type="button"
        disabled={saving || !providerId}
        onClick={() => void saveKycAndPayout()}
        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-900 bg-white px-3.5 py-2 text-[11px] font-bold text-slate-900 hover:bg-slate-900 hover:text-white transition disabled:opacity-50"
      >
        {saving ? 'Saving Documents & Payout...' : savedOk ? 'Update KYC & Payout Details' : 'Save Legal Docs & Payout Details'}
      </button>
    </div>
  );
}
