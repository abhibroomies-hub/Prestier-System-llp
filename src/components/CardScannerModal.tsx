// Ultra-fast visiting/business card camera scanner & offline draft drawer
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Loader2,
  RefreshCw,
  RotateCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { CardScanResult } from '../utils/leadLogic';
import type { OfflineDraftItem } from '../utils/offlineDrafts';

export function playScanSuccessBeep(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playTone = (freq: number, start: number, duration: number, gainVal: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(gainVal, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration + 0.02);
    };

    // Crisp barcode-style double chirp confirmation beep
    playTone(1046.5, now, 0.09, 0.14);
    playTone(1568.0, now + 0.09, 0.14, 0.16);
    setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 450);
  } catch {
    // Ignore audio restrictions silently
  }
}

export async function rotateImageDataUrl90(dataUrl: string): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalHeight || img.height;
      canvas.height = img.naturalWidth || img.width;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Could not rotate card image.'));
        return;
      }
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate(Math.PI / 2);
      ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
      resolve(canvas.toDataURL('image/jpeg', 0.9));
    };
    img.onerror = () => reject(new Error('Could not rotate card image.'));
    img.src = dataUrl;
  });
}

export async function compressCardImageToDataUrl(
  source: File | Blob | HTMLVideoElement,
  maxEdge = 1800,
  quality = 0.92
): Promise<string> {
  if (source instanceof HTMLVideoElement) {
    const srcW = source.videoWidth || 1280;
    const srcH = source.videoHeight || 720;
    const scale = Math.min(1, maxEdge / Math.max(srcW, srcH));
    const dstW = Math.max(1, Math.round(srcW * scale));
    const dstH = Math.max(1, Math.round(srcH * scale));
    const canvas = document.createElement('canvas');
    canvas.width = dstW;
    canvas.height = dstH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Unable to initialize camera canvas.');
    ctx.drawImage(source, 0, 0, dstW, dstH);
    return canvas.toDataURL('image/jpeg', quality);
  }

  return new Promise<string>((resolve, reject) => {
    const objectUrl = URL.createObjectURL(source);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const srcW = img.naturalWidth || 1280;
      const srcH = img.naturalHeight || 720;
      const scale = Math.min(1, maxEdge / Math.max(srcW, srcH));
      const dstW = Math.max(1, Math.round(srcW * scale));
      const dstH = Math.max(1, Math.round(srcH * scale));
      const canvas = document.createElement('canvas');
      canvas.width = dstW;
      canvas.height = dstH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Unable to process card photo.'));
        return;
      }
      ctx.drawImage(img, 0, 0, dstW, dstH);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not open the selected image file.'));
    };
    img.src = objectUrl;
  });
}

export async function requestCardScan(
  imageDataUrl: string,
  timeoutMs = 30000,
  rotation?: 0 | 90 | 180 | 270
): Promise<
  | {
      ok: true;
      card: CardScanResult;
      durationMs?: number;
      rawText?: string;
    }
  | { ok: false; error: string }
> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch('/api/scan-card', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(
        rotation !== undefined ? { imageDataUrl, rotation } : { imageDataUrl }
      ),
      signal: controller.signal,
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      card?: CardScanResult;
      durationMs?: number;
      rawText?: string;
      error?: string;
    };
    if (!res.ok || !data.ok || !data.card) {
      return {
        ok: false,
        error: data.error || 'Could not read the card right now. Saved safely in Drafts.',
      };
    }
    return {
      ok: true,
      card: data.card,
      durationMs: data.durationMs,
      rawText: typeof data.rawText === 'string' ? data.rawText : undefined,
    };
  } catch (err) {
    const aborted = (err as Error)?.name === 'AbortError';
    return {
      ok: false,
      error: aborted
        ? 'Network is slow — card photo saved in Drafts. Retry anytime.'
        : 'Internet unavailable — card photo saved in Drafts automatically.',
    };
  } finally {
    clearTimeout(timer);
  }
}

interface CardScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCardScanned: (
    card: CardScanResult,
    imageDataUrl: string,
    durationMs?: number,
    rawText?: string
  ) => void;
  onScanFailedSaveDraft: (imageDataUrl: string, errorReason: string) => void;
}

export const CardScannerModal: React.FC<CardScannerModalProps> = ({
  isOpen,
  onClose,
  onCardScanned,
  onScanFailedSaveDraft,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const nativeCameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  const [cameraState, setCameraState] = useState<'starting' | 'live' | 'fallback'>('starting');
  const [phase, setPhase] = useState<'capture' | 'scanning' | 'error'>('capture');
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const startLiveCamera = useCallback(async () => {
    stopCameraStream();
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setCameraState('fallback');
      return;
    }
    setCameraState('starting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      setCameraState('live');
    } catch {
      setCameraState('fallback');
    }
  }, [stopCameraStream]);

  useEffect(() => {
    if (!isOpen) {
      stopCameraStream();
      setPhase('capture');
      setPreviewDataUrl(null);
      setErrorMessage(null);
      return;
    }

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    void startLiveCamera();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
      stopCameraStream();
    };
  }, [isOpen, onClose, startLiveCamera, stopCameraStream]);

  const runScanOnDataUrl = async (dataUrl: string) => {
    stopCameraStream();
    setPreviewDataUrl(dataUrl);
    setErrorMessage(null);
    setPhase('scanning');

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      const msg = 'No internet connection — card photo saved in Drafts automatically.';
      onScanFailedSaveDraft(dataUrl, msg);
      setErrorMessage(msg);
      setPhase('error');
      return;
    }

    const outcome = await requestCardScan(dataUrl);
    if (outcome.ok) {
      playScanSuccessBeep();
      onCardScanned(outcome.card, dataUrl, outcome.durationMs, outcome.rawText);
      onClose();
      return;
    }

    onScanFailedSaveDraft(dataUrl, outcome.error);
    setErrorMessage(outcome.error);
    setPhase('error');
  };

  const handleCaptureLiveFrame = async () => {
    if (!videoRef.current || cameraState !== 'live') return;
    try {
      const dataUrl = await compressCardImageToDataUrl(videoRef.current, 1800, 0.92);
      await runScanOnDataUrl(dataUrl);
    } catch (err) {
      setErrorMessage((err as Error)?.message || 'Could not capture frame.');
      setPhase('error');
    }
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await compressCardImageToDataUrl(file, 1800, 0.92);
      await runScanOnDataUrl(dataUrl);
    } catch (err) {
      setErrorMessage((err as Error)?.message || 'Could not process image file.');
      setPhase('error');
    }
  };

  const handleRotateAndRescan = async () => {
    if (!previewDataUrl) return;
    try {
      const rotated = await rotateImageDataUrl90(previewDataUrl);
      await runScanOnDataUrl(rotated);
    } catch (err) {
      setErrorMessage((err as Error)?.message || 'Could not rotate card image.');
    }
  };

  const handleTryAgain = () => {
    setPreviewDataUrl(null);
    setErrorMessage(null);
    setPhase('capture');
    void startLiveCamera();
  };

  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="card-scanner-title"
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-3 sm:p-6 overflow-y-auto"
    >
      <div className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-9 w-9 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
              <Camera className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2
                id="card-scanner-title"
                className="font-display text-base font-bold text-slate-900 truncate"
              >
                Scan Visiting Card
              </h2>
              <p className="text-xs text-slate-600 truncate">
                Free instant scan · drafts if offline
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close card scanner"
            className="min-h-10 min-w-10 flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {phase === 'capture' && (
            <>
              <div className="relative w-full aspect-[16/10] rounded-xl bg-slate-900 overflow-hidden flex items-center justify-center">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  autoPlay
                  className={`h-full w-full object-cover ${
                    cameraState === 'live' ? 'opacity-100' : 'opacity-0'
                  }`}
                />

                {cameraState === 'live' && (
                  <div
                    className="pointer-events-none absolute inset-4 sm:inset-6 rounded-lg border-2 border-white/85 shadow-[0_0_0_9999px_rgba(2,6,23,0.35)] flex items-end justify-center pb-2"
                    aria-hidden="true"
                  >
                    <span className="rounded-md bg-slate-950/75 px-2.5 py-0.5 text-[11px] font-medium text-white">
                      Fill box closely with card · bright light
                    </span>
                  </div>
                )}

                {cameraState === 'starting' && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white">
                    <Loader2 className="h-6 w-6 animate-spin text-sky-400" />
                    <span className="text-xs font-medium text-slate-200">
                      Opening rear camera…
                    </span>
                  </div>
                )}

                {cameraState === 'fallback' && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center text-white">
                    <Camera className="h-9 w-9 text-sky-300" />
                    <p className="text-sm font-semibold">
                      Use your phone camera or choose a card photo
                    </p>
                    <p className="text-xs text-slate-300">
                      Keep the full card flat and clearly lit for 100% accurate reading.
                    </p>
                  </div>
                )}
              </div>

              {/* Action Controls */}
              <div className="flex flex-col gap-2.5">
                {cameraState === 'live' ? (
                  <button
                    type="button"
                    onClick={() => void handleCaptureLiveFrame()}
                    className="w-full min-h-12 inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 hover:bg-sky-900 active:scale-[0.99] text-white text-sm font-bold px-5 py-3 transition-all cursor-pointer"
                  >
                    <Camera className="h-4 w-4" />
                    <span>Capture &amp; Read Card</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => nativeCameraInputRef.current?.click()}
                    className="w-full min-h-12 inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 hover:bg-sky-900 active:scale-[0.99] text-white text-sm font-bold px-5 py-3 transition-all cursor-pointer"
                  >
                    <Camera className="h-4 w-4" />
                    <span>Open Phone Camera</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => galleryInputRef.current?.click()}
                  className="w-full min-h-11 inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-semibold px-4 py-2.5 transition-colors cursor-pointer"
                >
                  <Upload className="h-4 w-4" />
                  <span>Upload Card Photo</span>
                </button>
              </div>
            </>
          )}

          {phase === 'scanning' && (
            <div className="space-y-4">
              {previewDataUrl && (
                <div className="relative w-full aspect-[16/10] rounded-xl overflow-hidden bg-slate-900 border border-slate-200">
                  <img
                    src={previewDataUrl}
                    alt="Captured business card preview"
                    className="h-full w-full object-contain opacity-65"
                  />
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 bg-slate-950/35 text-white">
                    <Loader2 className="h-8 w-8 animate-spin text-sky-300" />
                    <p className="font-display text-sm font-bold">
                      Reading card details…
                    </p>
                    <p className="text-xs text-slate-200">
                      Auto-filling Name, Phone, Company, City &amp; Email
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          {phase === 'error' && (
            <div className="space-y-4">
              {previewDataUrl && (
                <div className="relative w-full aspect-[16/10] rounded-xl overflow-hidden bg-slate-950 border border-slate-200">
                  <img
                    src={previewDataUrl}
                    alt="Saved business card draft"
                    className="h-full w-full object-contain"
                  />
                  <button
                    type="button"
                    onClick={() => void handleRotateAndRescan()}
                    aria-label="Rotate card 90 degrees and rescan"
                    className="absolute top-2.5 right-2.5 inline-flex items-center gap-1.5 rounded-lg bg-white/95 hover:bg-white text-slate-900 text-xs font-semibold px-2.5 py-1.5 shadow-sm cursor-pointer"
                  >
                    <RotateCw className="h-3.5 w-3.5" />
                    <span>Rotate 90°</span>
                  </button>
                </div>
              )}

              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 flex items-start gap-2.5">
                <AlertCircle className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="text-xs font-bold text-amber-900">
                    Saved in Offline Drafts
                  </p>
                  <p className="text-xs text-amber-800 leading-relaxed">
                    {errorMessage}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {previewDataUrl && (
                  <button
                    type="button"
                    onClick={() => void runScanOnDataUrl(previewDataUrl)}
                    className="min-h-11 inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 hover:bg-sky-900 text-white text-sm font-semibold px-4 py-2.5 transition-colors cursor-pointer"
                  >
                    <RefreshCw className="h-4 w-4" />
                    <span>Retry Scan</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleTryAgain}
                  className="min-h-11 inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 text-sm font-semibold px-4 py-2.5 transition-colors cursor-pointer"
                >
                  <Camera className="h-4 w-4" />
                  <span>Scan Again</span>
                </button>
              </div>
            </div>
          )}

          {/* Hidden File Inputs for Native Mobile Camera & Gallery */}
          <input
            ref={nativeCameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={(e) => void handleFileSelected(e)}
            className="hidden"
          />
          <input
            ref={galleryInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/*"
            onChange={(e) => void handleFileSelected(e)}
            className="hidden"
          />
        </div>
      </div>
    </div>,
    document.body
  );
};

interface OfflineDraftsModalProps {
  isOpen: boolean;
  drafts: OfflineDraftItem[];
  isBusyId: string | null;
  onClose: () => void;
  onRestoreForm: (draft: OfflineDraftItem) => void;
  onRetryScan: (draft: OfflineDraftItem) => void;
  onSyncDraft: (draft: OfflineDraftItem) => void;
  onSyncAll: () => void;
  onDeleteDraft: (id: string) => void;
}

export const OfflineDraftsModal: React.FC<OfflineDraftsModalProps> = ({
  isOpen,
  drafts,
  isBusyId,
  onClose,
  onRestoreForm,
  onRetryScan,
  onSyncDraft,
  onSyncAll,
  onDeleteDraft,
}) => {
  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="offline-drafts-title"
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-3 sm:p-6 overflow-y-auto"
    >
      <div className="w-full max-w-xl max-h-[85vh] rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden flex flex-col">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div>
            <h2
              id="offline-drafts-title"
              className="font-display text-base font-bold text-slate-900"
            >
              Offline &amp; Pending Drafts ({drafts.length})
            </h2>
            <p className="text-xs text-slate-600">
              Failed card scans and unsaved leads stay safely here until synced.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {drafts.length > 0 && (
              <button
                type="button"
                onClick={onSyncAll}
                disabled={Boolean(isBusyId)}
                className="min-h-9 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 hover:bg-sky-900 disabled:opacity-50 text-white text-xs font-semibold px-3 py-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isBusyId ? 'animate-spin' : ''}`} />
                <span>Sync All</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close drafts"
              className="min-h-10 min-w-10 flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="p-4 overflow-y-auto space-y-3 flex-1">
          {drafts.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <CheckCircle2 className="h-8 w-8 text-emerald-600 mx-auto" />
              <p className="text-sm font-semibold text-slate-900">All drafts synced</p>
              <p className="text-xs text-slate-600">
                No pending card scans or unsaved inquiries right now.
              </p>
            </div>
          ) : (
            drafts.map((draft) => {
              const busy = isBusyId === draft.id;
              const title =
                draft.form.name ||
                draft.form.companyName ||
                draft.form.phone ||
                (draft.kind === 'pending_scan' ? 'Pending Card Photo' : 'Unsaved Lead');
              return (
                <div
                  key={draft.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 flex flex-col sm:flex-row sm:items-center gap-3"
                >
                  {draft.cardImageDataUrl && (
                    <img
                      src={draft.cardImageDataUrl}
                      alt="Saved visiting card"
                      className="h-16 w-24 rounded-lg object-cover border border-slate-200 bg-white shrink-0"
                    />
                  )}
                  <div className="flex-1 min-w-0 space-y-1">
                    <p className="text-sm font-bold text-slate-900 truncate">{title}</p>
                    <p className="text-xs text-slate-600 truncate">
                      {draft.kind === 'pending_scan'
                        ? 'Card scan pending'
                        : `Form save pending (${draft.status})`}
                      {draft.form.phone ? ` · ${draft.form.phone}` : ''}
                    </p>
                    <p className="text-xs text-amber-800">{draft.reason}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {draft.kind === 'pending_scan' && draft.cardImageDataUrl ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onRetryScan(draft)}
                        className="min-h-9 inline-flex items-center gap-1 rounded-lg bg-slate-900 hover:bg-sky-900 disabled:opacity-50 text-white text-xs font-semibold px-3 py-1.5 cursor-pointer whitespace-nowrap"
                      >
                        {busy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Camera className="h-3.5 w-3.5" />
                        )}
                        <span>Scan</span>
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => onRestoreForm(draft)}
                          className="min-h-9 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs font-semibold px-2.5 py-1.5 cursor-pointer whitespace-nowrap"
                        >
                          Load
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => onSyncDraft(draft)}
                          className="min-h-9 inline-flex items-center gap-1 rounded-lg bg-slate-900 hover:bg-sky-900 disabled:opacity-50 text-white text-xs font-semibold px-3 py-1.5 cursor-pointer whitespace-nowrap"
                        >
                          {busy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <RefreshCw className="h-3.5 w-3.5" />
                          )}
                          <span>Sync</span>
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      aria-label={`Delete draft ${title}`}
                      onClick={() => onDeleteDraft(draft.id)}
                      className="min-h-9 min-w-9 flex items-center justify-center rounded-lg border border-slate-300 bg-white hover:bg-rose-50 text-slate-500 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
