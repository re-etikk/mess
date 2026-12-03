'use client';

import { FormEvent, useEffect, useRef, useState } from 'react';
import { Camera, CheckCircle2, QrCode, ScanLine, X } from 'lucide-react';

export default function CustomerQrCheckinCard() {
  const [open, setOpen] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [tokenInput, setTokenInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resultMsg, setResultMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [cameraNotice, setCameraNotice] = useState('');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanTimerRef = useRef<number | null>(null);

  const stopCamera = () => {
    if (scanTimerRef.current) {
      window.clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  async function submitCheckin(payload: string) {
    const clean = payload.trim();
    if (!clean) {
      setErrorMsg('Enter the 6-digit counter code or scan the kitchen QR.');
      return;
    }
    setSubmitting(true);
    setErrorMsg('');
    setResultMsg('');
    try {
      const res = await fetch('/api/redemption/redeem', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: clean }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setErrorMsg(json.error || 'Could not redeem meal for this counter code.');
        return;
      }
      const creditsNote =
        json.remaining_credits != null ? ` (${json.remaining_credits} meal credits left)` : '';
      setResultMsg(
        `Checked in for ${json.slot || 'Meal'} at ${json.provider_name || 'Kitchen'}${creditsNote}.`
      );
      setTokenInput('');
      stopCamera();
    } catch {
      setErrorMsg('Network error verifying check-in. Please retry.');
    } finally {
      setSubmitting(false);
    }
  }

  async function startCameraScanner() {
    setErrorMsg('');
    setResultMsg('');
    setCameraNotice('');
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraNotice('Camera access unavailable here — enter the 6-digit counter PIN below.');
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraActive(true);
      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => {});
        }
      }, 60);

      const BarcodeDetectorCtor = (window as unknown as { BarcodeDetector?: any }).BarcodeDetector;
      if (!BarcodeDetectorCtor) {
        setCameraNotice('Browser QR detection unavailable — point or type the 6-digit counter PIN shown by staff.');
        return;
      }
      const detector = new BarcodeDetectorCtor({ formats: ['qr_code'] });
      scanTimerRef.current = window.setInterval(async () => {
        if (!videoRef.current || videoRef.current.readyState < 2) return;
        try {
          const codes = await detector.detect(videoRef.current);
          if (codes && codes.length > 0 && codes[0]?.rawValue) {
            const raw = String(codes[0].rawValue);
            stopCamera();
            await submitCheckin(raw);
          }
        } catch {}
      }, 450);
    } catch {
      setCameraNotice('Camera permission blocked. Enter the 6-digit counter PIN manually below.');
    }
  }

  const onSubmitForm = async (e: FormEvent) => {
    e.preventDefault();
    await submitCheckin(tokenInput);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          setErrorMsg('');
          setResultMsg('');
        }}
        className="flex min-h-14 w-full items-center justify-between gap-3 rounded-xl border border-[#E23744]/30 bg-white dark:bg-[#171A21] px-4 text-left font-semibold text-[#1C1C1C] dark:text-white hover:border-[#E23744] shadow-sm transition"
      >
        <span className="flex items-center gap-3 text-sm">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-[#FFF0F0] dark:bg-[#E23744]/15 text-[#E23744]">
            <ScanLine size={18} aria-hidden="true" />
          </span>
          <span>Counter QR &amp; 6-Digit Check-In</span>
        </span>
        <span className="text-xs font-bold text-[#E23744]">Check In →</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-[#171A21] p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#FFF0F0] dark:bg-[#E23744]/15 text-[#E23744]">
                  <QrCode size={20} />
                </span>
                <div>
                  <h2 className="text-base font-extrabold text-[#1C1C1C] dark:text-white">Meal Check-In</h2>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    Scan kitchen standee QR or enter today&apos;s 6-digit PIN
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close check-in dialog"
                onClick={() => {
                  stopCamera();
                  setOpen(false);
                }}
                className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800"
              >
                <X size={18} />
              </button>
            </div>

            {cameraActive ? (
              <div className="mt-4 overflow-hidden rounded-xl border border-gray-200 dark:border-gray-700 bg-black relative">
                <video ref={videoRef} playsInline muted className="h-52 w-full object-cover" />
                <button
                  type="button"
                  onClick={stopCamera}
                  className="absolute right-2.5 top-2.5 rounded-lg bg-black/75 px-2.5 py-1 text-xs font-bold text-white"
                >
                  Stop Camera
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={startCameraScanner}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[#E23744]/40 bg-[#FFF0F0]/50 dark:bg-[#E23744]/10 py-3 text-xs font-bold text-[#E23744] hover:bg-[#FFF0F0] transition"
              >
                <Camera size={15} /> Open Camera QR Scanner
              </button>
            )}

            {cameraNotice && (
              <p className="mt-2 text-xs font-medium text-amber-700 dark:text-amber-300">{cameraNotice}</p>
            )}

            <form onSubmit={onSubmitForm} className="mt-4 space-y-3">
              <label className="block text-xs font-bold text-gray-700 dark:text-gray-300">
                6-Digit Counter Code or QR Payload
                <input
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  placeholder="e.g. 482913"
                  className="mt-1.5 w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-[#101318] px-3.5 py-2.5 text-sm font-mono text-[#1C1C1C] dark:text-white focus:border-[#E23744] focus:outline-none"
                />
              </label>

              {errorMsg && (
                <div className="rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/30 p-3 text-xs font-semibold text-red-700 dark:text-red-300">
                  {errorMsg}
                </div>
              )}
              {resultMsg && (
                <div className="flex items-start gap-2 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 p-3 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                  <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
                  <span>{resultMsg}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-[#E23744] hover:bg-[#C2212D] py-3 text-sm font-bold text-white shadow-sm disabled:opacity-60 transition"
              >
                {submitting ? 'Verifying Check-In...' : 'Confirm Meal Check-In'}
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
