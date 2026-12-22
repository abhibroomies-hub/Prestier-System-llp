// Offline & failed-save draft storage helpers for card scans and inquiry forms
import { sanitizeLeadInput, type LeadFormInput } from './leadLogic';

export type OfflineDraftKind = 'pending_scan' | 'pending_sync';

export interface OfflineDraftItem {
  id: string;
  leadId: string;
  kind: OfflineDraftKind;
  form: LeadFormInput;
  status: 'partial' | 'confirmed';
  cardImageDataUrl?: string;
  reason: string;
  createdAt: string;
  updatedAt: string;
}

const OFFLINE_DRAFTS_STORAGE_KEY = 'prestair_offline_drafts_v1';
const MAX_OFFLINE_DRAFTS = 25;

export function upsertOfflineDraft(
  list: ReadonlyArray<OfflineDraftItem>,
  incoming: OfflineDraftItem
): OfflineDraftItem[] {
  const filtered = list.filter((item) => {
    if (item.id === incoming.id) return false;
    if (incoming.kind === 'pending_sync' && item.kind === 'pending_sync' && item.leadId === incoming.leadId) {
      return false;
    }
    return true;
  });
  return [incoming, ...filtered].slice(0, MAX_OFFLINE_DRAFTS);
}

export function removeOfflineDraft(
  list: ReadonlyArray<OfflineDraftItem>,
  id: string
): OfflineDraftItem[] {
  return list.filter((item) => item.id !== id);
}

export function getOfflineDraftCounts(list: ReadonlyArray<OfflineDraftItem>): {
  total: number;
  pendingScans: number;
  pendingSyncs: number;
} {
  let pendingScans = 0;
  let pendingSyncs = 0;
  for (const item of list) {
    if (item.kind === 'pending_scan') pendingScans += 1;
    else pendingSyncs += 1;
  }
  return { total: list.length, pendingScans, pendingSyncs };
}

function isSafeCardDataUrl(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  return /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=\s]+$/i.test(raw.trim());
}

export function loadOfflineDrafts(): OfflineDraftItem[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(OFFLINE_DRAFTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid: OfflineDraftItem[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const obj = item as Record<string, unknown>;
      if (typeof obj.id !== 'string' || typeof obj.leadId !== 'string') continue;
      const kind: OfflineDraftKind =
        obj.kind === 'pending_scan' ? 'pending_scan' : 'pending_sync';
      valid.push({
        id: obj.id.slice(0, 128),
        leadId: obj.leadId.slice(0, 128),
        kind,
        form: sanitizeLeadInput(
          obj.form && typeof obj.form === 'object'
            ? (obj.form as Partial<Record<keyof LeadFormInput, unknown>>)
            : {}
        ),
        status: obj.status === 'confirmed' ? 'confirmed' : 'partial',
        ...(isSafeCardDataUrl(obj.cardImageDataUrl)
          ? { cardImageDataUrl: obj.cardImageDataUrl }
          : {}),
        reason: typeof obj.reason === 'string' ? obj.reason.slice(0, 240) : 'Saved locally',
        createdAt:
          typeof obj.createdAt === 'string' ? obj.createdAt : new Date().toISOString(),
        updatedAt:
          typeof obj.updatedAt === 'string' ? obj.updatedAt : new Date().toISOString(),
      });
    }
    return valid.slice(0, MAX_OFFLINE_DRAFTS);
  } catch {
    return [];
  }
}

export function saveOfflineDrafts(list: ReadonlyArray<OfflineDraftItem>): boolean {
  if (typeof window === 'undefined' || !window.localStorage) return false;
  try {
    window.localStorage.setItem(
      OFFLINE_DRAFTS_STORAGE_KEY,
      JSON.stringify(list.slice(0, MAX_OFFLINE_DRAFTS))
    );
    return true;
  } catch {
    // Quota fallback: keep all form fields and drop oldest card thumbnails if storage is tight
    try {
      const compact = list.slice(0, MAX_OFFLINE_DRAFTS).map((item, idx) =>
        idx >= 5 && item.kind === 'pending_sync'
          ? { ...item, cardImageDataUrl: undefined }
          : item
      );
      window.localStorage.setItem(OFFLINE_DRAFTS_STORAGE_KEY, JSON.stringify(compact));
      return true;
    } catch {
      return false;
    }
  }
}
