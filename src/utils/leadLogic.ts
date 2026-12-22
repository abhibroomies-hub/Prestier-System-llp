// Shared lead validation, formatting, IST timestamp, and Apps Script helpers
export type LeadStatus = 'partial' | 'confirmed';

export interface LeadFormInput {
  name: string;
  designation: string;
  phone: string;
  companyName: string;
  city: string;
  emailAddress: string;
  outletsCount: string;
  productInterest: string[];
}

export interface LeadRecord extends LeadFormInput {
  leadId: string;
  sessionToken?: string;
  status: LeadStatus;
  whatsappSent: boolean;
  sheetSynced: boolean;
  sheetRowNumber?: number | null;
  createdAt: string;
  updatedAt: string;
}

export const DEFAULT_PRESTAIR_WHATSAPP_REPLY = [
  'Thank you for your inquiry! 😊',
  'We appreciate your interest in our bakery solutions.',
  '',
  'Please let us know your exact requirements so that our team can understand your needs and get back to you with the most suitable solutions.',
  '',
  'Meanwhile, follow us on Instagram to explore our latest products, innovative designs, and updates.',
  '',
  '📲 instagram.com/prestairsystem',
  '',
  'Looking forward to connecting with you!',
  '',
  'Team Prestair',
].join('\n');

export const DEFAULT_PRESTAIR_SECOND_WHATSAPP_REPLY = [
  '✨ *Prestair System LLP — Food Service Equipments*',
  '',
  '• *Display Cabinet* — Refrigerated & dry bakery showcases',
  '• *Electronic Shelf Label* — Smart wireless digital retail pricing',
  '• *Commercial Induction Equipment* — High-efficiency induction cooktops & ranges',
  '• *Commercial Kitchen Equipment* — Heavy-duty stainless steel kitchen solutions',
  '',
  'Share your store layout or equipment requirements here on WhatsApp and our team will assist you right away.',
  '',
  'Team Prestair',
].join('\n');

export interface WhatsAppLinkButton {
  id: string;
  label: string;
  url: string;
}

export const MAX_WHATSAPP_LINK_BUTTONS = 3;

export const DEFAULT_PRESTAIR_THIRD_LINK_BUTTONS: ReadonlyArray<WhatsAppLinkButton> = [
  {
    id: 'cat_display_kitchen',
    label: 'Display Cabinet & Commercial Kitchen Catalog',
    url: 'https://heyzine.com/flip-book/13d1696e2f.html',
  },
  {
    id: 'cat_commercial_kitchen',
    label: 'Commercial Kitchen Catalog',
    url: 'https://heyzine.com/flip-book/495707829e.html',
  },
  {
    id: 'cat_esl',
    label: 'ESL Catalog',
    url: 'https://heyzine.com/flip-book/9854b95935.html',
  },
];

export const DEFAULT_PRESTAIR_THIRD_WHATSAPP_REPLY = 'Click Below to find:';

export const PRESTAIR_REPLY_IMAGES = [
  '/assets/aistudio/image_667a0296.png',
] as const;

export const PRESTAIR_SECOND_REPLY_IMAGES = [
  '/assets/aistudio/image_88f025f4.png',
] as const;

export const PRODUCT_OPTIONS: ReadonlyArray<{
  value: string;
  label: string;
  shortLabel: string;
  description: string;
  accentKey: 'sky' | 'emerald' | 'amber' | 'slate';
}> = [
  {
    value: 'Display Cabinet',
    label: 'Display Cabinet',
    shortLabel: 'Display Cabinet',
    description: 'Precision stainless steel refrigerated & dry bakery display showcases',
    accentKey: 'sky',
  },
  {
    value: 'Electronic Shelf Label',
    label: 'Electronic Shelf Label',
    shortLabel: 'Electronic Shelf Label',
    description: 'Smart digital ESL pricing tags with instant wireless retail sync',
    accentKey: 'emerald',
  },
  {
    value: 'Commercial Induction Equipment',
    label: 'Commercial Induction Equipment',
    shortLabel: 'Commercial Induction Equipment',
    description: 'High-efficiency commercial induction cooktops, woks & stock-pot ranges',
    accentKey: 'amber',
  },
  {
    value: 'Commercial Kitchen Equipment',
    label: 'Commercial Kitchen Equipment',
    shortLabel: 'Commercial Kitchen Equipment',
    description: 'Heavy-duty stainless steel cooking, prep & food service kitchen systems',
    accentKey: 'slate',
  },
];

export const VALID_PRODUCT_INTERESTS = new Set<string>([
  'Display Cabinet',
  'Electronic Shelf Label',
  'Commercial Induction Equipment',
  'Commercial Kitchen Equipment',
]);

// Preserve previously saved legacy option only when reading historical lead records
const LEGACY_PRODUCT_INTERESTS = new Set<string>(['Degree-In Equipment']);

export const LEAD_FIELD_LIMITS = {
  leadId: 128,
  sessionToken: 128,
  name: 120,
  designation: 100,
  phone: 32,
  companyName: 150,
  city: 100,
  emailAddress: 150,
  outletsCount: 24,
  productInterest: 200,
} as const;

export function sanitizeField(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\r\n/g, ' ').replace(/\n/g, ' ').trim().slice(0, maxLength);
}

export function normalizeProductInterests(raw: unknown, allowLegacy = false): string[] {
  const isAllowed = (val: string) =>
    VALID_PRODUCT_INTERESTS.has(val) || (allowLegacy && LEGACY_PRODUCT_INTERESTS.has(val));
  if (Array.isArray(raw)) {
    const unique = new Set<string>();
    for (const item of raw) {
      if (typeof item === 'string') {
        const trimmed = item.trim();
        if (isAllowed(trimmed)) {
          unique.add(trimmed);
        }
      }
    }
    return Array.from(unique);
  }
  if (typeof raw === 'string' && raw.trim()) {
    const unique = new Set<string>();
    for (const part of raw.split(',')) {
      const trimmed = part.trim();
      if (isAllowed(trimmed)) {
        unique.add(trimmed);
      }
    }
    return Array.from(unique);
  }
  return [];
}

export function sanitizeLeadInput(
  raw: Partial<Record<keyof LeadFormInput, unknown>>
): LeadFormInput {
  return {
    name: sanitizeField(raw.name, LEAD_FIELD_LIMITS.name),
    designation: sanitizeField(raw.designation, LEAD_FIELD_LIMITS.designation),
    phone: sanitizeField(raw.phone, LEAD_FIELD_LIMITS.phone),
    companyName: sanitizeField(raw.companyName, LEAD_FIELD_LIMITS.companyName),
    city: sanitizeField(raw.city, LEAD_FIELD_LIMITS.city),
    emailAddress: sanitizeField(raw.emailAddress, LEAD_FIELD_LIMITS.emailAddress),
    outletsCount: sanitizeField(raw.outletsCount, LEAD_FIELD_LIMITS.outletsCount),
    productInterest: normalizeProductInterests(raw.productInterest),
  };
}

export function normalizeLeadRecord(raw: unknown): LeadRecord {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const sanitized = sanitizeLeadInput(obj);
  const nowIso = new Date().toISOString();
  const rawLeadId = sanitizeField(obj.leadId, LEAD_FIELD_LIMITS.leadId);
  return {
    leadId: rawLeadId || generateLeadId(),
    ...(typeof obj.sessionToken === 'string' && obj.sessionToken
      ? { sessionToken: sanitizeField(obj.sessionToken, LEAD_FIELD_LIMITS.sessionToken) }
      : {}),
    name: sanitized.name,
    designation: sanitized.designation,
    phone: sanitized.phone,
    companyName: sanitized.companyName,
    city: sanitized.city,
    emailAddress: sanitized.emailAddress,
    outletsCount: sanitized.outletsCount,
    productInterest: normalizeProductInterests(obj.productInterest, true),
    status: obj.status === 'confirmed' ? 'confirmed' : 'partial',
    whatsappSent: Boolean(obj.whatsappSent),
    sheetSynced: Boolean(obj.sheetSynced),
    sheetRowNumber: typeof obj.sheetRowNumber === 'number' ? obj.sheetRowNumber : null,
    createdAt: typeof obj.createdAt === 'string' && obj.createdAt ? obj.createdAt : nowIso,
    updatedAt: typeof obj.updatedAt === 'string' && obj.updatedAt ? obj.updatedAt : nowIso,
  };
}

export function hasAnyLeadContent(input: LeadFormInput): boolean {
  const phoneDigits = input.phone.replace(/\D/g, '');
  const hasRealPhone = phoneDigits.length > 0 && phoneDigits !== '91';
  return Boolean(
    input.name.trim() ||
      input.designation.trim() ||
      hasRealPhone ||
      input.companyName.trim() ||
      input.city.trim() ||
      input.emailAddress.trim() ||
      input.outletsCount.trim() ||
      (Array.isArray(input.productInterest) && input.productInterest.length > 0)
  );
}

export function normalizePhoneForWhatsApp(phone: string, defaultCountryCode = '91'): string {
  const digits = phone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) {
    return `${defaultCountryCode}${digits}`;
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return `${defaultCountryCode}${digits.slice(1)}`;
  }
  return digits;
}

export interface ValidationResult {
  valid: boolean;
  errors: Partial<Record<keyof LeadFormInput, string>>;
}

export function validateLeadForSubmit(input: LeadFormInput): ValidationResult {
  const errors: Partial<Record<keyof LeadFormInput, string>> = {};
  const rawDigits = (input.phone || '').replace(/\D/g, '');
  const effectiveDigits = rawDigits === '91' ? '' : rawDigits;
  const localDigits =
    effectiveDigits.length === 12 && effectiveDigits.startsWith('91')
      ? effectiveDigits.slice(2)
      : effectiveDigits.length === 11 && effectiveDigits.startsWith('0')
        ? effectiveDigits.slice(1)
        : effectiveDigits;

  if (!localDigits) {
    errors.phone = 'Phone / WhatsApp number is required.';
  } else if (localDigits.length < 10 || effectiveDigits.length > 15) {
    errors.phone = 'Please enter a valid 10-digit Phone / WhatsApp number.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export const GOOGLE_APPS_SCRIPT_CODE = `/**
 * Prestier System LLP — 24x7 Live Google Sheets Sync (Apps Script)
 *
 * Setup Steps:
 * 1. Open your Google Sheet -> Extensions -> Apps Script
 * 2. Delete existing code, paste this entire script, and press Ctrl+S (Save)
 * 3. Click "Deploy" -> "New deployment"
 * 4. Select type: "Web app"
 *    - Description: Prestier Live Leads Sync
 *    - Execute as: "Me"
 *    - Who has access: "Anyone"
 * 5. Click "Deploy", authorize access, copy the Web App URL (ends with /exec),
 *    and paste it inside the Prestier Admin -> Google Sheet Sync tab.
 */

var SHEET_NAME = 'Prestier Leads';
var HEADERS = [
  'Lead ID',
  'Status',
  'Full Name',
  'Designation',
  'Phone Number',
  'Company Name',
  'City',
  'Email Address',
  'No. of Outlets',
  'Equipment Requirements',
  'WhatsApp Sent',
  'Captured At',
  'Last Updated'
];

function getOrCreateLeadSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
  }
  if (sheet.getLastRow() === 0) {
    var headerRange = sheet.getRange(1, 1, 1, HEADERS.length);
    headerRange.setValues([HEADERS]);
    headerRange.setFontWeight('bold');
    headerRange.setBackground('#0F172A');
    headerRange.setFontColor('#FFFFFF');
    sheet.setFrozenRows(1);
  }
  return { ss: ss, sheet: sheet };
}

function normalizeRowValues_(row) {
  var out = [];
  for (var i = 0; i < HEADERS.length; i++) {
    var val = row && i < row.length && row[i] !== null && row[i] !== undefined ? String(row[i]) : '—';
    out.push(val);
  }
  return out;
}

function upsertRows_(sheet, rows) {
  if (!rows || !rows.length) return 0;

  var lastRow = sheet.getLastRow();
  var idToRow = {};

  if (lastRow >= 2) {
    var existingIds = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    for (var r = 0; r < existingIds.length; r++) {
      var id = String(existingIds[r][0] || '').trim();
      if (id) {
        idToRow[id] = r + 2;
      }
    }
  }

  var rowsToAppend = [];
  var processed = 0;

  for (var i = 0; i < rows.length; i++) {
    var cleanRow = normalizeRowValues_(rows[i]);
    var leadId = String(cleanRow[0] || '').trim();
    if (!leadId) continue;

    var targetRow = idToRow[leadId];
    if (targetRow) {
      var updateRange = sheet.getRange(targetRow, 1, 1, HEADERS.length);
      updateRange.setNumberFormat('@');
      updateRange.setValues([cleanRow]);
    } else {
      rowsToAppend.push(cleanRow);
      idToRow[leadId] = lastRow + rowsToAppend.length;
    }
    processed++;
  }

  if (rowsToAppend.length > 0) {
    var startRow = sheet.getLastRow() + 1;
    var appendRange = sheet.getRange(startRow, 1, rowsToAppend.length, HEADERS.length);
    appendRange.setNumberFormat('@');
    appendRange.setValues(rowsToAppend);
  }

  return processed;
}

function syncExactRows_(sheet, rows) {
  var safeRows = Array.isArray(rows) ? rows : [];
  var validIds = {};
  for (var i = 0; i < safeRows.length; i++) {
    var rId = safeRows[i] && safeRows[i][0] ? String(safeRows[i][0]).trim() : '';
    if (rId) {
      validIds[rId] = true;
    }
  }

  var lastRow = sheet.getLastRow();
  if (lastRow >= 2) {
    var existingIds = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    for (var r = existingIds.length - 1; r >= 0; r--) {
      var id = String(existingIds[r][0] || '').trim();
      if (!id || !validIds[id]) {
        sheet.deleteRow(r + 2);
      }
    }
  }

  return upsertRows_(sheet, safeRows);
}

function deleteRowByLeadId_(sheet, targetLeadId) {
  var id = String(targetLeadId || '').trim();
  if (!id) return 0;
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return 0;
  var ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
  var deleted = 0;
  for (var i = ids.length - 1; i >= 0; i--) {
    if (String(ids[i][0] || '').trim() === id) {
      sheet.deleteRow(i + 2);
      deleted++;
    }
  }
  return deleted;
}

function doGet() {
  var info = getOrCreateLeadSheet_();
  return ContentService.createTextOutput(
    JSON.stringify({
      ok: true,
      service: 'Prestier System LLP Live Sheet Sync',
      spreadsheetName: info.ss.getName(),
      sheetName: info.sheet.getName(),
      totalRows: Math.max(0, info.sheet.getLastRow() - 1)
    })
  ).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var raw = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    var payload = JSON.parse(raw);
    var info = getOrCreateLeadSheet_();
    var sheet = info.sheet;
    var synced = 0;

    if (payload.action === 'bulk_sync' && Array.isArray(payload.rows)) {
      synced = syncExactRows_(sheet, payload.rows);
    } else if (payload.action === 'upsert' && Array.isArray(payload.row)) {
      synced = upsertRows_(sheet, [payload.row]);
    } else if (payload.action === 'delete' && payload.leadId) {
      synced = deleteRowByLeadId_(sheet, payload.leadId);
    } else if (payload.action === 'ping') {
      synced = 0;
    }

    return ContentService.createTextOutput(
      JSON.stringify({
        ok: true,
        synced: synced,
        spreadsheetName: info.ss.getName(),
        sheetName: sheet.getName(),
        spreadsheetUrl: info.ss.getUrl(),
        totalRows: Math.max(0, sheet.getLastRow() - 1)
      })
    ).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(
      JSON.stringify({
        ok: false,
        error: String(err && err.message ? err.message : err)
      })
    ).setMimeType(ContentService.MimeType.JSON);
  } finally {
    lock.releaseLock();
  }
}
`;

export function generateLeadId(): string {
  const ts = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 8);
  return `lead_${ts}_${rand}`;
}

export function generateSessionToken(): string {
  const part1 = Math.random().toString(36).slice(2, 10);
  const part2 = Math.random().toString(36).slice(2, 10);
  const part3 = Date.now().toString(36);
  return `tok_${part1}${part2}_${part3}`;
}

export function buildWhatsAppConfirmationMessage(
  lead: LeadFormInput,
  customTemplate?: string
): string {
  const interestsStr =
    Array.isArray(lead.productInterest) && lead.productInterest.length > 0
      ? lead.productInterest.join(', ')
      : 'Food service equipment';

  const template =
    customTemplate && customTemplate.trim().length > 0
      ? customTemplate
      : DEFAULT_PRESTAIR_WHATSAPP_REPLY;

  return template
    .replace(/\{\{name\}\}/g, lead.name || 'Valued Partner')
    .replace(/\{\{designation\}\}/g, lead.designation || '-')
    .replace(/\{\{phone\}\}/g, lead.phone || '-')
    .replace(/\{\{companyName\}\}/g, lead.companyName || '-')
    .replace(/\{\{city\}\}/g, lead.city || '-')
    .replace(/\{\{emailAddress\}\}/g, lead.emailAddress || '-')
    .replace(/\{\{outletsCount\}\}/g, lead.outletsCount || '-')
    .replace(/\{\{productInterest\}\}/g, interestsStr);
}

export function normalizeSafeHttpUrl(rawUrl: unknown): string {
  if (typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim().slice(0, 500);
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return '';
    }
    return parsed.toString();
  } catch {
    return '';
  }
}

export function sanitizeWhatsAppLinkButtons(raw: unknown): WhatsAppLinkButton[] {
  if (!Array.isArray(raw)) return [];
  const out: WhatsAppLinkButton[] = [];
  const seenUrls = new Set<string>();
  for (let i = 0; i < raw.length && out.length < MAX_WHATSAPP_LINK_BUTTONS; i++) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const label = sanitizeField(obj.label, 80).replace(/\*+/g, '').replace(/\s+/g, ' ').trim();
    const url = normalizeSafeHttpUrl(obj.url);
    if (!label || !url) continue;
    if (seenUrls.has(url)) continue;
    seenUrls.add(url);
    const rawId = typeof obj.id === 'string' ? obj.id.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 48) : '';
    out.push({
      id: rawId || `lnk_${i + 1}_${url.length}`,
      label,
      url,
    });
  }
  return out;
}

export function extractLinkButtonsFromText(text: string): {
  remainingText: string;
  buttons: WhatsAppLinkButton[];
} {
  const lines = String(text || '').replace(/\r\n/g, '\n').split('\n');
  const keptLines: string[] = [];
  const extracted: WhatsAppLinkButton[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const match = line.match(/https?:\/\/[^\s<>'"]+/i);
    if (!match) {
      keptLines.push(line);
      continue;
    }
    const rawUrl = match[0].replace(/[),.;]+$/, '');
    const validUrl = normalizeSafeHttpUrl(rawUrl);
    if (!validUrl) {
      keptLines.push(line);
      continue;
    }
    const rawLabel = line
      .replace(match[0], '')
      .replace(/[—–\-:|👉•*]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 80);
    extracted.push({
      id: `imp_${Date.now().toString(36)}_${i}`,
      label: rawLabel || `Open Link ${extracted.length + 1}`,
      url: validUrl,
    });
  }

  return {
    remainingText: keptLines.join('\n').replace(/\n{3,}/g, '\n\n').trim(),
    buttons: sanitizeWhatsAppLinkButtons(extracted),
  };
}

function normalizeLineForDedupe(line: string): string {
  return line
    .replace(/[*_~`]+/g, '')
    .replace(/^[•\-–—👉\s]+/, '')
    .replace(/[:\s]+$/, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function buildThirdMessageWithLinkButtons(
  template: string,
  buttons: ReadonlyArray<WhatsAppLinkButton>
): string {
  const base = String(template || '').trim();
  const safeButtons = sanitizeWhatsAppLinkButtons(buttons);
  if (safeButtons.length === 0) {
    return base;
  }

  const buttonUrlNeedles = safeButtons.map((btn) => btn.url.replace(/\/$/, '').toLowerCase());
  const buttonLabelSet = new Set(
    safeButtons.map((btn) => normalizeLineForDedupe(btn.label)).filter(Boolean)
  );

  const cleanedLines = base
    .replace(/\r\n/g, '\n')
    .split('\n')
    .filter((line) => {
      const lower = line.toLowerCase();
      if (buttonUrlNeedles.some((needle) => needle && lower.includes(needle))) {
        return false;
      }
      const normLine = normalizeLineForDedupe(line);
      if (normLine && buttonLabelSet.has(normLine)) {
        return false;
      }
      return true;
    });
  const cleanedBase = cleanedLines.join('\n').replace(/\n{3,}/g, '\n\n').trim();

  const formattedBlocks = safeButtons.map(
    (btn) => `*${btn.label.replace(/\*+/g, '').trim()}*\n${btn.url}`
  );
  if (!cleanedBase) {
    return formattedBlocks.join('\n\n\n');
  }
  return `${cleanedBase}\n\n${formattedBlocks.join('\n\n\n')}`;
}

export function buildWhatsAppDirectUrl(phone: string, message: string): string {
  const normalized = normalizePhoneForWhatsApp(phone);
  const encoded = encodeURIComponent(message);
  if (!normalized) {
    return `https://wa.me/?text=${encoded}`;
  }
  return `https://wa.me/${normalized}?text=${encoded}`;
}

export const SHEET_HEADERS = [
  'Lead ID',
  'Status',
  'Full Name',
  'Designation',
  'Phone Number',
  'Company Name',
  'City',
  'Email Address',
  'No. of Outlets',
  'Product Interest',
  'WhatsApp Sent',
  'Captured At',
  'Last Updated',
] as const;

export function formatLeadForSheetRow(lead: LeadRecord): string[] {
  const normalized = normalizeLeadRecord(lead);
  const interestsStr =
    normalized.productInterest.length > 0
      ? normalized.productInterest.join(', ')
      : 'Pending Selection';
  return [
    normalized.leadId,
    normalized.status === 'confirmed' ? 'CONFIRMED' : 'PARTIAL (LIVE DRAFT)',
    normalized.name || '—',
    normalized.designation || '—',
    normalized.phone || '—',
    normalized.companyName || '—',
    normalized.city || '—',
    normalized.emailAddress || '—',
    normalized.outletsCount || '—',
    interestsStr,
    normalized.whatsappSent ? 'Yes' : 'Pending',
    formatReadableTimestamp(normalized.createdAt),
    formatReadableTimestamp(normalized.updatedAt),
  ];
}

export function formatReadableTimestamp(iso: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return `${date.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  })} IST`;
}

export function escapeCsvCell(value: string): string {
  const safe = String(value ?? '');
  if (safe.includes(',') || safe.includes('"') || safe.includes('\n')) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function leadsToCsv(leads: LeadRecord[]): string {
  const headerLine = SHEET_HEADERS.map(escapeCsvCell).join(',');
  const rows = leads.map((lead) => formatLeadForSheetRow(lead).map(escapeCsvCell).join(','));
  return [headerLine, ...rows].join('\n');
}

export function computeLeadMetrics(leads: LeadRecord[]) {
  let confirmed = 0;
  let partial = 0;
  let sheetSynced = 0;
  let whatsappSent = 0;
  for (const l of leads) {
    if (l.status === 'confirmed') confirmed += 1;
    else partial += 1;
    if (l.sheetSynced) sheetSynced += 1;
    if (l.whatsappSent) whatsappSent += 1;
  }
  return {
    total: leads.length,
    confirmed,
    partial,
    sheetSynced,
    whatsappSent,
  };
}

// ============================================================================
// Visiting / Business Card Scanner Normalization & Form Auto-Fill Helpers
// ============================================================================

export type CardScanConfidence = 'high' | 'medium' | 'low';

export interface CardScanResult extends LeadFormInput {
  alternatePhones: string[];
  website: string;
  address: string;
  notes: string;
  confidence: CardScanConfidence;
}

export function normalizeScannedPhone(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const hasPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/\D/g, '');
  if (!digits || digits.length < 7 || digits.length > 15) return '';

  // Indian 10-digit mobile starting 6-9
  if (!hasPlus && digits.length === 10 && /^[6-9]/.test(digits)) {
    return `+91 ${digits}`;
  }
  // Indian number with leading 0 (11 digits)
  if (!hasPlus && digits.length === 11 && digits.startsWith('0') && /^0[6-9]/.test(digits)) {
    return `+91 ${digits.slice(1)}`;
  }
  // Indian number with 91 country code (12 digits)
  if (digits.length === 12 && digits.startsWith('91') && /^91[6-9]/.test(digits)) {
    return `+91 ${digits.slice(2)}`;
  }
  if (hasPlus) {
    return `+${digits}`.slice(0, LEAD_FIELD_LIMITS.phone);
  }
  return digits.slice(0, LEAD_FIELD_LIMITS.phone);
}

function normalizeScannedEmail(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '')
    .slice(0, LEAD_FIELD_LIMITS.emailAddress);
  if (!cleaned) return '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleaned)) return '';
  return cleaned;
}

export function normalizeCardScanResult(raw: unknown): CardScanResult {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const cleanScanText = (val: unknown, maxLen: number) =>
    sanitizeField(val, maxLen).replace(/\s+/g, ' ').trim();
  const name = cleanScanText(obj.name, LEAD_FIELD_LIMITS.name);
  const designation = cleanScanText(obj.designation, LEAD_FIELD_LIMITS.designation);
  const companyName = cleanScanText(obj.companyName, LEAD_FIELD_LIMITS.companyName);
  const city = cleanScanText(obj.city, LEAD_FIELD_LIMITS.city);
  const emailAddress = normalizeScannedEmail(obj.emailAddress);
  const rawOutlets = cleanScanText(
    typeof obj.outletsCount === 'number' ? String(obj.outletsCount) : obj.outletsCount,
    LEAD_FIELD_LIMITS.outletsCount
  );
  const outletsCount = rawOutlets.replace(/[^\d]/g, '');

  const primaryPhone = normalizeScannedPhone(obj.phone);
  const rawAltPhones = Array.isArray(obj.alternatePhones) ? obj.alternatePhones : [];
  const altSet = new Set<string>();
  const primaryDigits = primaryPhone.replace(/\D/g, '');
  for (const candidate of rawAltPhones) {
    const norm = normalizeScannedPhone(candidate);
    if (!norm) continue;
    if (norm.replace(/\D/g, '') === primaryDigits) continue;
    altSet.add(norm);
    if (altSet.size >= 4) break;
  }

  let phone = primaryPhone;
  if (!phone && altSet.size > 0) {
    const firstAlt = Array.from(altSet)[0];
    phone = firstAlt;
    altSet.delete(firstAlt);
  }

  const productInterest = normalizeProductInterests(obj.productInterest, false);
  const website = cleanScanText(obj.website, 160);
  const address = cleanScanText(obj.address, 260);
  const notes = cleanScanText(obj.notes, 240);
  const confidence: CardScanConfidence =
    obj.confidence === 'high' || obj.confidence === 'low' ? obj.confidence : 'medium';

  return {
    name,
    designation,
    phone,
    companyName,
    city,
    emailAddress,
    outletsCount,
    productInterest,
    alternatePhones: Array.from(altSet),
    website,
    address,
    notes,
    confidence,
  };
}

export function mergeScannedCardIntoForm(
  current: LeadFormInput,
  scanned: CardScanResult
): { merged: LeadFormInput; filledFields: string[] } {
  const filledFields: string[] = [];
  const next: LeadFormInput = {
    name: current.name,
    designation: current.designation,
    phone: current.phone,
    companyName: current.companyName,
    city: current.city,
    emailAddress: current.emailAddress,
    outletsCount: current.outletsCount,
    productInterest: [...(current.productInterest || [])],
  };

  const applyText = (
    key: Exclude<keyof LeadFormInput, 'productInterest'>,
    label: string,
    val: string
  ) => {
    if (!val || !val.trim()) return;
    next[key] = val.trim();
    filledFields.push(label);
  };

  applyText('name', 'Name', scanned.name);
  applyText('designation', 'Designation', scanned.designation);
  applyText('phone', 'Phone', scanned.phone);
  applyText('companyName', 'Company', scanned.companyName);
  applyText('city', 'City', scanned.city);
  applyText('emailAddress', 'Email', scanned.emailAddress);
  applyText('outletsCount', 'Outlets', scanned.outletsCount);

  if (Array.isArray(scanned.productInterest) && scanned.productInterest.length > 0) {
    const union = Array.from(new Set([...next.productInterest, ...scanned.productInterest]));
    next.productInterest = union;
    filledFields.push('Equipment');
  }

  return { merged: next, filledFields };
}

// ============================================================================
// Pure Built-in OCR Text Parser for Indian Visiting / Business Cards
// ============================================================================

const KNOWN_DESIGNATION_PATTERNS: ReadonlyArray<{ re: RegExp; label?: string }> = [
  { re: /\b(?:managing\s+director|m\.?\s*d\.?)\b/i },
  { re: /\b(?:managing\s+partner|managing\s+trustee)\b/i },
  { re: /\b(?:co[- ]?founder(?:\s*(?:&|and)\s*(?:ceo|director|chef))?)\b/i },
  { re: /\b(?:founder(?:\s*(?:&|and)\s*(?:ceo|director|chef))?)\b/i },
  { re: /\b(?:owner(?:\s*(?:&|and)\s*(?:chef|founder|director))?)\b/i },
  { re: /\b(?:executive\s+director|joint\s+managing\s+director|director)\b/i },
  { re: /\b(?:proprietor|partner|franchise\s+owner)\b/i },
  { re: /\b(?:chief\s+executive\s+officer|ceo|chief\s+operating\s+officer|coo|chief\s+financial\s+officer|cfo|chief\s+technology\s+officer|cto)\b/i },
  { re: /\b(?:vice\s+president|v\.?\s*p\.?|president|chairman|chairperson)\b/i },
  { re: /\b(?:executive\s+chef|head\s+chef|master\s+chef|sous\s+chef|pastry\s+chef|chef)\b/i },
  { re: /\b(?:general\s+manager|asst\.?\s*manager|assistant\s+manager|purchase\s+manager|procurement\s+manager|store\s+manager|sales\s+manager|marketing\s+manager|operations\s+manager|branch\s+manager|area\s+manager|regional\s+manager|territory\s+manager|business\s+development\s+manager|key\s+account\s+manager|project\s+manager|manager|agm|dgm|zsm|rsm|asm|gm)\b/i },
  { re: /\b(?:sales\s+executive|sales\s+head|branch\s+head|purchase\s+head|operations\s+head|marketing\s+head|business\s+development|head\s+of\s+[a-z\s]+|consultant|architect|engineer|buyer|merchandiser|distributor|dealer|wholesaler|retailer|stockist|supervisor|coordinator|incharge|specialist|advisor)\b/i },
];

const KNOWN_INDIAN_CITIES: ReadonlyArray<string> = [
  'New Delhi',
  'Delhi',
  'Navi Mumbai',
  'Greater Noida',
  'Mumbai',
  'Thane',
  'Pune',
  'Nagpur',
  'Nashik',
  'Bengaluru',
  'Bangalore',
  'Mysuru',
  'Hyderabad',
  'Secunderabad',
  'Chennai',
  'Coimbatore',
  'Madurai',
  'Kolkata',
  'Howrah',
  'Ahmedabad',
  'Surat',
  'Vadodara',
  'Rajkot',
  'Jaipur',
  'Udaipur',
  'Jodhpur',
  'Noida',
  'Gurugram',
  'Gurgaon',
  'Faridabad',
  'Ghaziabad',
  'Chandigarh',
  'Panchkula',
  'Mohali',
  'Ludhiana',
  'Amritsar',
  'Jalandhar',
  'Lucknow',
  'Kanpur',
  'Agra',
  'Varanasi',
  'Indore',
  'Bhopal',
  'Kochi',
  'Ernakulam',
  'Thiruvananthapuram',
  'Trivandrum',
  'Kozhikode',
  'Patna',
  'Ranchi',
  'Bhubaneswar',
  'Guwahati',
  'Dehradun',
  'Goa',
  'Panaji',
  'Visakhapatnam',
  'Vijayawada',
  'Tirupati',
  'Raipur',
  'Aurangabad',
  'Kolhapur',
];

const COMPANY_HINT_RE =
  /\b(?:pvt\.?\s*ltd\.?|private\s+limited|limited|ltd\.?|llp|inc\.?|corp\.?|foods?|sweets?|bakery|bakers?|bakehouse|cafe|café|coffee|restaurant|restaurants|restro|hotel|hotels|resorts?|hospitality|kitchen|kitchens|catering|caterers|supermarket|hypermarket|mart|store|stores|retail|traders?|trading|enterprises?|industries|industrial|solutions?|equipments?|equipment|appliances?|refrigeration|international|exports?|imports?|group|associates|company|co\.?|ventures?|patisserie|confectionery|dairy|beverages?|bistro|dining|lounge|bar|club)\b/i;

const ADDRESS_HINT_RE =
  /\b(?:h\.?o\.?[-:\s]|plot\s*no|sector|sec[-.\s]?\d|block|phase|road|rd\.?|marg|street|st\.?|lane|nagar|vihar|enclave|colony|area|industrial|ind\.?\s*area|floor|flr|tower|plaza|complex|market|estate|chowk|bazaar|gali|near|opp\.?|pin\s*[:-]?\s*\d{6}|\b\d{6}\b)\b|\bindia\b(?!['’]s)/i;

const SLOGAN_HINT_RE =
  /\b(?:first\s*&\s*largest|largest\s+[a-z\s]*brand|sweets\s+brand|bakery\s+brand|since\s+\d{4}|shop\s+online|follow\s+us|scan\s+qr|quality\s+you\s+trust|taste\s+of|food\s+of|home\s+of|art\s+of|spirit\s+of|essence\s+of|flavou?rs?\s+of|baked\s+with|crafted\s+with|made\s+with|excellence\s+in|your\s+partner|one[- ]stop)\b/i;

function toSmartTitleCase(input: string): string {
  const trimmed = input.replace(/\s+/g, ' ').trim();
  if (!trimmed) return '';
  const letters = trimmed.replace(/[^A-Za-z]/g, '');
  const upperRatio =
    letters.length > 0
      ? (letters.match(/[A-Z]/g)?.length || 0) / letters.length
      : 0;
  // Preserve mixed-case brands (e.g. iFood, McDonald's) and short acronyms
  if (upperRatio < 0.85) return trimmed;
  return trimmed
    .toLowerCase()
    .replace(/\b([a-z])/g, (m) => m.toUpperCase())
    .replace(/\b(Llp|Ceo|Coo|Cfo|Cto|Vp|Md|Ho|Esl|Gst|Gstin)\b/g, (m) =>
      m.toUpperCase()
    );
}

function cleanSocialHandleToCompany(rawHandle: string): string {
  const cleaned = rawHandle
    .replace(/^#/, '')
    .replace(/^@/, '')
    .replace(/(?:official|india|foods?|pvtltd|llp|online|shop|store)$/i, '')
    .replace(/[_.-]+/g, ' ')
    .trim();
  if (cleaned.length < 3 || cleaned.length > 40) return '';
  // Try splitting known common food/hospitality words stuck together (e.g. OASISBAKLAVA -> Oasis Baklava)
  const spaced = cleaned
    .replace(
      /(baklava|sweets|bakery|bakers|foods|cafe|coffee|kitchen|hotels|hotel|restro|mart|store|india|delight|bites|treats|catering|equipments|equipment)/gi,
      ' $1 '
    )
    .replace(/\s+/g, ' ')
    .trim();
  return toSmartTitleCase(spaced);
}

const PIN_CITY_PREFIX_MAP: Readonly<Record<string, string>> = {
  '110': 'New Delhi',
  '121': 'Faridabad',
  '122': 'Gurugram',
  '141': 'Ludhiana',
  '143': 'Amritsar',
  '144': 'Jalandhar',
  '160': 'Chandigarh',
  '201': 'Noida',
  '208': 'Kanpur',
  '221': 'Varanasi',
  '226': 'Lucknow',
  '248': 'Dehradun',
  '282': 'Agra',
  '302': 'Jaipur',
  '313': 'Udaipur',
  '342': 'Jodhpur',
  '360': 'Rajkot',
  '380': 'Ahmedabad',
  '390': 'Vadodara',
  '395': 'Surat',
  '400': 'Mumbai',
  '403': 'Goa',
  '411': 'Pune',
  '422': 'Nashik',
  '440': 'Nagpur',
  '452': 'Indore',
  '462': 'Bhopal',
  '492': 'Raipur',
  '500': 'Hyderabad',
  '530': 'Visakhapatnam',
  '560': 'Bengaluru',
  '570': 'Mysuru',
  '600': 'Chennai',
  '625': 'Madurai',
  '641': 'Coimbatore',
  '682': 'Kochi',
  '695': 'Thiruvananthapuram',
  '700': 'Kolkata',
  '751': 'Bhubaneswar',
  '781': 'Guwahati',
  '800': 'Patna',
  '834': 'Ranchi',
};

const LOCALITY_CITY_MAP: ReadonlyArray<[RegExp, string]> = [
  [/\b(?:kirti\s+nagar|okhla|connaught\s+place|karol\s+bagh|lajpat\s+nagar|saket|rohini|dwarka|janakpuri|pitampura|nehru\s+place|naraina|mayapuri|patparganj|vasant\s+kunj|south\s+ex)\b/i, 'New Delhi'],
  [/\b(?:andheri|bandra|powai|goregaon|malad|borivali|lower\s+parel|dadar|worli|colaba|juhu|chembur|ghatkopar|kurla)\b/i, 'Mumbai'],
  [/\b(?:whitefield|koramangala|indiranagar|jayanagar|hsr\s+layout|marathahalli|hebbal|malleshwaram|electronic\s+city)\b/i, 'Bengaluru'],
  [/\b(?:banjara\s+hills|jubilee\s+hills|gachibowli|hitech\s+city|madhapur|kukatpally|begumpet)\b/i, 'Hyderabad'],
  [/\b(?:viman\s+nagar|hinjewadi|koregaon\s+park|kothrud|baner|wakad|hadapsar)\b/i, 'Pune'],
  [/\b(?:dlf\s+cyber|cyber\s+city|udyog\s+vihar|sohna\s+road|mg\s+road\s+gurgaon|manesar)\b/i, 'Gurugram'],
  [/\b(?:salt\s+lake|park\s+street|new\s+town|ballygunge)\b/i, 'Kolkata'],
  [/\b(?:t\.?\s*nagar|adyar|anna\s+nagar|velachery|omr|guindy)\b/i, 'Chennai'],
];

const HONORIFIC_PREFIX_RE = /^(?:(?:mr|mrs|ms|miss|dr|prof|shri|smt|er|ca|adv)\.?\s+|name\s*[:=-]\s*)+/i;

const NON_NAME_PHRASE_RE =
  /\b(?:all\s+india|shop\s+online|order\s+online|home\s+delivery|free\s+delivery|follow\s+us|visit\s+us|call\s+us|contact\s+us|scan\s+qr|scan\s+here|whatsapp|instagram|facebook|youtube|twitter|linkedin|email|e-mail|mail\s*id|website|web\s*:|sales\s*&\s*marketing|head\s+office|branch\s+office|registered\s+office|regd\.?\s*office|corporate\s+office|gst|gstin|cin|pan|pin|fssai|iso\s*\d*|certified|tel|mob|mobile|phone|india|official|pvt|ltd|llp|pure\s+veg|since\s+\d|estd?\.?|manufactur\w*|supplier\w*|wholesal\w*|distributor\w*|authorised|authorized|dealer\w*|display\s+cabinet|commercial\s+kitchen|shelf\s+label|induction|bakery\s+equipment|ice\s+cream|cold\s+room|gmail|yahoo|hotmail|outlook|rediffmail|kirti\s+nagar|bandra|andheri|indiranagar|koramangala|whitefield|industrial\s+area|connaught\s+place|mg\s+road|near\s+metro|sector|phase|block|plot|shop\s+no|floor|tower|plaza|complex|market|arcade|nagar|vihar|enclave|colony|road|marg|street|highway)\b/i;

const GENERIC_EMAIL_DOMAINS = new Set([
  'gmail',
  'yahoo',
  'hotmail',
  'outlook',
  'live',
  'rediffmail',
  'icloud',
  'protonmail',
  'aol',
  'mail',
  'ymail',
]);

const GENERIC_EMAIL_LOCAL_WORDS = new Set([
  'info',
  'sales',
  'contact',
  'admin',
  'support',
  'hello',
  'hi',
  'hr',
  'accounts',
  'account',
  'orders',
  'order',
  'enquiry',
  'inquiry',
  'marketing',
  'office',
  'care',
  'customercare',
  'help',
  'helpdesk',
  'billing',
  'business',
  'team',
  'mail',
  'email',
  'connect',
  'response',
  'service',
  'services',
  'feedback',
  'noreply',
  'director',
  'manager',
  'founder',
  'owner',
  'ceo',
  'coo',
  'cfo',
  'md',
  'chef',
  'purchase',
  'procurement',
  'store',
  'stores',
  'desk',
  'frontdesk',
  'booking',
  'bookings',
  'reservations',
  'reservation',
  'franchise',
  'export',
  'exports',
  'import',
  'imports',
  'jobs',
  'careers',
]);

const CITY_OCR_TYPO_MAP: ReadonlyArray<[RegExp, string]> = [
  [/\b(?:new\s+delh[i1l]?|n\.?\s*delhi)\b/i, 'New Delhi'],
  [/\bdelh[i1l]\b/i, 'Delhi'],
  [/\bmum[ab]{2}i\b|\bbombay\b/i, 'Mumbai'],
  [/\bbenga[l1i]uru\b|\bbengalore\b|\bbanglore\b|\bblore\b|\bblr\b/i, 'Bengaluru'],
  [/\bhyder[ae]?bad\b|\bhyd\b/i, 'Hyderabad'],
  [/\bchenn[ae][i1l]\b|\bmadras\b/i, 'Chennai'],
  [/\bko[l1]kata\b|\bcalcutta\b/i, 'Kolkata'],
  [/\bgur[ug]r?a[mn]\b|\bgurg[ao]on\b/i, 'Gurugram'],
  [/\bn[o0][i1l]daa?\b/i, 'Noida'],
  [/\bahm[ea]dabad\b|\bahemdabad\b/i, 'Ahmedabad'],
  [/\bja[i1l]pur\b/i, 'Jaipur'],
  [/\b[l1]uckn[o0]w\b/i, 'Lucknow'],
  [/\b[i1l]nd[o0]re\b/i, 'Indore'],
  [/\bchand[i1l]garh\b/i, 'Chandigarh'],
  [/\bpun[ea]\b/i, 'Pune'],
];

function fixOcrDigitsInToken(token: string): string {
  return token
    .replace(/[OoQD]/g, '0')
    .replace(/[Il|!]/g, '1')
    .replace(/(?<=\d)[Ss](?=\d)/g, '5')
    .replace(/(?<=\d)B(?=\d)/g, '8')
    .replace(/(?<=\d)Z(?=\d)/g, '2')
    .replace(/(?<=\d)G(?=\d)/g, '6');
}

function fixOcrEmailDomain(rawDomain: string): string {
  let d = rawDomain
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/,/g, '.')
    .replace(/\.{2,}/g, '.')
    .replace(/^\.+|\.+$/g, '');

  // Fix common OCR misreads of popular email providers
  d = d
    .replace(/^(?:gma[i1l]l|gm[ao]ll|gna[i1l]l|gma11|gmall|gmil|gmali|qmail|9mail|gmai)(?=\.|$)/, 'gmail')
    .replace(/^(?:yah[o0]{1,2}|yhoo|yaoo)(?=\.|$)/, 'yahoo')
    .replace(/^(?:hotma[i1l]l|hotmali|h0tmail)(?=\.|$)/, 'hotmail')
    .replace(/^(?:out[l1]ook|outl00k|0utlook)(?=\.|$)/, 'outlook')
    .replace(/^(?:red[i1l]ffma[i1l]l|redifmail)(?=\.|$)/, 'rediffmail')
    .replace(/^(?:[i1l]c[l1]oud|icl0ud)(?=\.|$)/, 'icloud');

  // Fix common OCR TLD misreads
  d = d
    .replace(/\.(?:c0m|con|cpm|cm|om|corn)$/, '.com')
    .replace(/\.(?:1n|ln|ir)$/, '.in')
    .replace(/\.co\.(?:1n|ln|ir)$/, '.co.in')
    .replace(/^(gmail|yahoo|hotmail|outlook|rediffmail|icloud)$/, '$1.com')
    .replace(/^(gmail|yahoo|hotmail|outlook|rediffmail|icloud)(com|in)$/, '$1.$2');

  return d;
}

function extractEmailFromText(rawText: string): string {
  if (!rawText) return '';
  const candidates: Array<{ email: string; score: number }> = [];
  const seen = new Set<string>();

  const pushCandidate = (localRaw: string, domainRaw: string, bonus = 0) => {
    const local = localRaw
      .toLowerCase()
      .replace(/^(?:e-?mail|mail|emailid|id)[:=.\-\s]+/i, '')
      .replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, '')
      .replace(/\s+/g, '');
    const domain = fixOcrEmailDomain(domainRaw);
    if (local.length < 2 || !/^[a-z0-9._%+-]+$/.test(local)) return;
    if (!/^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,6}$/.test(domain)) return;

    const full = normalizeScannedEmail(`${local}@${domain}`);
    if (!full || seen.has(full)) return;
    seen.add(full);

    const localRoot = local.split(/[._-]/)[0];
    const isGenericLocal = GENERIC_EMAIL_LOCAL_WORDS.has(localRoot);
    const isKnownProvider = GENERIC_EMAIL_DOMAINS.has(domain.split('.')[0]);
    let score = 20 + bonus;
    if (!isGenericLocal) score += 12;
    if (isKnownProvider) score += 8;
    if (/\.(?:com|in|co\.in|net|org|io|biz)$/.test(domain)) score += 6;
    candidates.push({ email: full, score });
  };

  const lines = rawText.split(/\r?\n/);
  for (const rawLine of lines) {
    // Clean common OCR stand-ins for '@' and email labels
    const cleanedLine = rawLine
      .replace(/\b(?:e-?\s*mail|mail\s*id|email\s*id)\s*[:=-]?\s*/gi, ' ')
      .replace(/\b[eE]\s*[:=]\s*(?=[A-Za-z0-9])/g, ' ')
      .replace(/[\[(]\s*at\s*[\])]/gi, '@')
      .replace(/[©®]/g, '@')
      .replace(/\s*@\s*/g, '@')
      .replace(/([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+)\s*[.,]\s*(com|c0m|con|in|1n|co\.?in|net|org|io|biz|info)\b/gi, '$1.$2')
      .replace(/([A-Za-z0-9._%+-]+@(?:gmail|qmail|gma1l|gmai1|gmall|gnail|gmil|yahoo|yah00|hotmail|outlook|rediffmail|icloud))\s+(com|in)\b/gi, '$1.$2');

    // Pass A: standard '@' emails (with repaired OCR domain)
    const directMatches =
      cleanedLine.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9._-]+[.,][A-Za-z0-9]{2,6}(?:\.[A-Za-z]{2,3})?/g) || [];
    for (const m of directMatches) {
      const atIdx = m.indexOf('@');
      if (atIdx > 0) {
        pushCandidate(m.slice(0, atIdx), m.slice(atIdx + 1), 25);
      }
    }

    // Pass B: OCR dropped or misread '@' as 'a'/'Q'/'0' right before well-known providers
    const missingAtRe =
      /([A-Za-z0-9._%+-]{3,40})[\s@aQ0&©®]+(gmail|qmail|gma[i1l]l|gnail|gmil|gmall|yahoo|yah00|hotmail|outlook|rediffmail|icloud)[.,\s]+(com|c0m|con|in|co\.in)\b/gi;
    let m: RegExpExecArray | null;
    while ((m = missingAtRe.exec(rawLine)) !== null) {
      pushCandidate(m[1], `${m[2]}.${m[3]}`, 10);
    }

    // Pass C: glued handle with no separator (e.g., "rohandesaigmail.com")
    const gluedRe =
      /\b([A-Za-z0-9._-]{3,35}?)(gmail|yahoo|hotmail|outlook|rediffmail|icloud)[.,](com|in)\b/gi;
    while ((m = gluedRe.exec(rawLine)) !== null) {
      if (m[1].endsWith('@')) continue;
      pushCandidate(m[1], `${m[2]}.${m[3]}`, 4);
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  return candidates[0]?.email || '';
}

function inferNameFromPersonalEmail(email: string): string {
  if (!email || !email.includes('@')) return '';
  const local = email.split('@')[0].toLowerCase().replace(/\d+$/g, '');
  if (!local || local.length < 4) return '';
  const parts = local
    .split(/[._-]+/)
    .map((p) => p.replace(/[^a-z]/g, ''))
    .filter((p) => p.length >= 2);
  if (parts.length < 2 || parts.length > 3) return '';
  if (parts.some((p) => GENERIC_EMAIL_LOCAL_WORDS.has(p))) return '';
  return parts.map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join(' ');
}

function extractPhonesFromText(rawText: string): {
  primary: string;
  alternates: string[];
} {
  const candidates: Array<{ formatted: string; score: number }> = [];
  const seenDigits = new Set<string>();

  const lines = rawText.split(/\r?\n/);
  const phoneSpanRe =
    /(?:(?:\+|00)\s*\d{1,3}[\s.,-]*)?(?:\(?\d{2,5}\)?[\s.,-]*){2,5}\d{2,5}/g;

  for (const rawLine of lines) {
    // Strip dates like 12/05/2026 and year ranges like 2010-2026 before splitting on '/'
    const sanitizedLine = rawLine
      .replace(/\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/g, ' ')
      .replace(/\b(?:19|20)\d{2}\s*[-–]\s*(?:19|20)?\d{2,4}\b/g, ' ')
      .replace(/\b(?:gst|gstin|cin|pan|fssai|pin)\b[:\s-]*[A-Z0-9-]+/gi, ' ')
      .replace(/[A-Za-z]+-\d{6}\b/g, ' ');

    // Split multi-phone lines on slashes, pipes, semicolons, "and", "or", or comma between distinct numbers
    const prelimChunks = sanitizedLine.split(/\s*(?:\/|\||;|\band\b|\bor\b)\s*/i);
    const subChunks: string[] = [];
    for (const pc of prelimChunks) {
      if (pc.includes(',')) {
        const commaParts = pc.split(/\s*,\s*/);
        const digitHeavyCount = commaParts.filter(
          (cp) => cp.replace(/\D/g, '').length >= 8
        ).length;
        if (digitHeavyCount >= 2) {
          subChunks.push(...commaParts);
          continue;
        }
      }
      subChunks.push(pc);
    }

    for (const chunk of subChunks) {
      const looksLikePhoneLine =
        /(?:\+91|0091|\(\+?91\)|mob|mobile|cell|ph|phone|whatsapp|wa\b|tel|call|direct|off(?:ice)?|\b[mot]\s*[:.]|\b\d[\d\s.,OoIlSBZG-]{6,})/i.test(
          chunk
        );
      const fixedLine = looksLikePhoneLine
        ? chunk.replace(/\b(?:\+?91[\s.-]*)?[0-9OoIlQD|!SsBZG\s().-]{8,}\b/g, (seg) =>
            fixOcrDigitsInToken(seg)
          )
        : chunk;

      const matches = fixedLine.match(phoneSpanRe) || [];
      for (const m of matches) {
        const hasPlus = m.trim().startsWith('+') || m.trim().startsWith('(+');
        let digits = m.replace(/\D/g, '');
        if (digits.startsWith('0091') && digits.length === 14) {
          digits = digits.slice(2);
        } else if (digits.length === 11 && digits.startsWith('0') && /^[6-9]/.test(digits.slice(1))) {
          digits = digits.slice(1);
        }
        if (digits.length < 8 || digits.length > 13) continue;
        if (digits.length === 8 && /^(?:19|20)\d{6}$/.test(digits)) continue;

        const norm = normalizeScannedPhone(hasPlus ? `+${digits}` : digits);
        if (!norm) continue;
        const normDigits = norm.replace(/\D/g, '');
        if (seenDigits.has(normDigits)) continue;
        seenDigits.add(normDigits);

        let score = 10;
        const local10 =
          normDigits.length === 12 && normDigits.startsWith('91')
            ? normDigits.slice(2)
            : normDigits.length === 10
              ? normDigits
              : '';
        if (local10 && /^[6-9]/.test(local10)) score += 55;
        if (/^1800/.test(normDigits)) score -= 25;
        if (hasPlus || norm.startsWith('+91')) score += 15;
        if (/(?:mob|mobile|cell|ph|phone|whatsapp|wa\b|call|\bm\s*[:.])/i.test(chunk)) {
          score += 14;
        }
        if (/(?:tel|landline|fax|office|desk|toll|\b[ot]\s*[:.])/i.test(chunk)) {
          score -= 12;
        }
        candidates.push({ formatted: norm, score });
      }
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  return {
    primary: candidates[0]?.formatted || '',
    alternates: candidates.slice(1, 5).map((c) => c.formatted),
  };
}

export function parseBusinessCardText(
  rawText: string,
  ocrConfidence = 75
): CardScanResult {
  const safeRaw = typeof rawText === 'string' ? rawText : '';
  const lines = safeRaw
    .split(/\r?\n/)
    .map((l) =>
      l
        .replace(/[\t]+/g, ' | ')
        .replace(/ {3,}/g, ' | ')
        .replace(/[|•·●▪▸►❖✦»«☎✆✉📧🌐📍]+/g, ' | ')
        .replace(/\s+/g, ' ')
        .trim()
    )
    .filter((l) => l.length >= 2 && /[A-Za-z0-9]/.test(l));

  // Split column-merged / pipe-delimited chunks cleanly so 2-column cards never blend fields together
  const segments: string[] = [];
  for (const line of lines) {
    const parts = line.includes(' | ') ? line.split(' | ') : [line];
    for (const part of parts) {
      const clean = part
        .replace(/^[>•*=\-–—~`'"\\/\s]+/, '')
        .replace(/[•*=\-–—~`'"\\/\s]+$/, '')
        .trim();
      if (clean.length >= 2 && /[A-Za-z0-9]/.test(clean)) segments.push(clean);
    }
  }

  // 1. Phones
  const { primary: phone, alternates: alternatePhones } = extractPhonesFromText(safeRaw);

  // 2. Email / Gmail ID (handles OCR @, provider & TLD typos, spaces, labels, dropped @)
  const emailAddress = extractEmailFromText(safeRaw);

  // 3. Website (fix OCR commas/spaces after www., ignore generic email provider domains)
  let website = '';
  const webNormalizedText = safeRaw
    .replace(/\b(www)[.,\s]+([A-Za-z0-9-]+)[.,\s]+(com|in|co\.in|net|org|io|biz|info|co)\b/gi, '$1.$2.$3');
  const webMatch = webNormalizedText.match(
    /\b(?:https?:\/\/)?(?:www\.)?[A-Za-z0-9-]+\.(?:com|in|co\.in|net|org|io|biz|info|co)\b(?:\/[^\s]*)?/gi
  );
  if (webMatch) {
    for (const candidate of webMatch) {
      const lower = candidate.toLowerCase();
      if (emailAddress && emailAddress.endsWith(lower)) continue;
      if (/^@/.test(candidate)) continue;
      const hostBase = lower.replace(/^https?:\/\//, '').replace(/^www\./, '').split(/[./]/)[0];
      if (GENERIC_EMAIL_DOMAINS.has(hostBase)) continue;
      website = lower.replace(/[.,;)]+$/, '').slice(0, 160);
      break;
    }
  }

  // 4. GSTIN & Notes
  const noteParts: string[] = [];
  const gstMatch = safeRaw.match(
    /\b\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]\b/i
  );
  if (gstMatch) {
    noteParts.push(`GSTIN: ${gstMatch[0].toUpperCase()}`);
  }

  // 5. Outlets count (both "12 outlets" and "Outlets: 12")
  let outletsCount = '';
  const outletsMatch =
    safeRaw.match(/\b(\d{1,4})\s*\+?\s*(?:outlets?|branches?|stores?|locations?)\b/i) ||
    safeRaw.match(/\b(?:outlets?|branches?|stores?)\s*[:=-]\s*(\d{1,4})\b/i);
  if (outletsMatch) {
    outletsCount = outletsMatch[1];
  }

  // 6. Product interest keywords
  const productInterests = new Set<string>();
  if (/\b(?:display\s*cabinet|display\s*counter|pastry\s*counter|showcase|cold\s*display)\b/i.test(safeRaw)) {
    productInterests.add('Display Cabinet');
  }
  if (/\b(?:electronic\s*shelf\s*label|esl\s*tag|digital\s*price\s*tag|shelf\s*label)\b/i.test(safeRaw)) {
    productInterests.add('Electronic Shelf Label');
  }
  if (/\b(?:commercial\s*induction|induction\s*cooktop|induction\s*wok|induction\s*range|induction)\b/i.test(safeRaw)) {
    productInterests.add('Commercial Induction Equipment');
  }
  if (/\b(?:commercial\s*kitchen|kitchen\s*equipment|ss\s*kitchen|cooking\s*equipment|bakery\s*equipment)\b/i.test(safeRaw)) {
    productInterests.add('Commercial Kitchen Equipment');
  }

  // 7. Social handle fallback for brand/company name (e.g. #OASISBAKLAVAOFFICIAL)
  const socialHandleMatch = safeRaw.match(/#([A-Za-z0-9_.-]{4,40})/);
  const socialBrandHint = socialHandleMatch
    ? cleanSocialHandleToCompany(socialHandleMatch[1])
    : '';

  // 8. Designation (also handles inline "Name - Designation" / "Name, Designation")
  let designation = '';
  let inlineNameFromDesignationLine = '';
  let designationLineIdx = -1;
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    if (emailAddress && seg.toLowerCase().includes(emailAddress)) continue;
    const segWithoutHandle = seg.replace(/#[A-Za-z0-9_.-]+/g, '').trim();
    if (!segWithoutHandle || segWithoutHandle.length > 68) continue;

    // Check inline separator: "Rohan Desai - Head Chef" or "Rohan Desai, Founder"
    const splitMatch = segWithoutHandle.match(/^(.{3,35}?)\s*[-–—,:]\s*(.{3,40})$/);
    if (splitMatch) {
      const left = splitMatch[1].replace(HONORIFIC_PREFIX_RE, '').trim();
      const right = splitMatch[2].trim();
      const rightRole = KNOWN_DESIGNATION_PATTERNS.find((p) => p.re.test(right));
      const leftHasRole = KNOWN_DESIGNATION_PATTERNS.some((p) => p.re.test(left));
      if (rightRole && !leftHasRole && /^[A-Za-z.\s]+$/.test(left)) {
        inlineNameFromDesignationLine = toSmartTitleCase(left);
        designation = toSmartTitleCase(
          right.split(/\s+/).length <= 4 ? right : right.match(rightRole.re)![0]
        );
        designationLineIdx = i;
        break;
      }
    }

    for (const pat of KNOWN_DESIGNATION_PATTERNS) {
      const m = segWithoutHandle.match(pat.re);
      if (m) {
        const words = segWithoutHandle.split(/\s+/);
        designation = toSmartTitleCase(
          words.length <= 4
            ? segWithoutHandle.replace(/^[^A-Za-z]+|[^A-Za-z]+$/g, '')
            : m[0]
        );
        designationLineIdx = i;
        break;
      }
    }
    if (designation) break;
  }

  // 9. City & Address (city name -> locality map -> PIN prefix -> text before PIN)
  let city = '';
  const addressLines: string[] = [];
  for (const seg of segments) {
    if (ADDRESS_HINT_RE.test(seg) || /\b\d{6}\b/.test(seg)) {
      const letters = (seg.match(/[A-Za-z]/g) || []).length;
      if (letters >= 4) {
        addressLines.push(seg.replace(/,$/, ''));
      }
    }
    if (!city) {
      const lowerSeg = seg.toLowerCase();
      for (const candidate of KNOWN_INDIAN_CITIES) {
        const re = new RegExp(`\\b${candidate.replace(/\s+/g, '\\s+')}\\b`, 'i');
        if (re.test(lowerSeg)) {
          city = candidate === 'Bangalore' ? 'Bengaluru' : candidate === 'Gurgaon' ? 'Gurugram' : candidate;
          break;
        }
      }
      if (!city) {
        for (const [re, mappedCity] of CITY_OCR_TYPO_MAP) {
          if (re.test(seg)) {
            city = mappedCity;
            break;
          }
        }
      }
      if (!city) {
        for (const [re, mappedCity] of LOCALITY_CITY_MAP) {
          if (re.test(seg)) {
            city = mappedCity;
            break;
          }
        }
      }
      if (!city) {
        const pinCandidate = seg.match(/\b([1-8][0-9OoIl]{5})\b/);
        if (pinCandidate) {
          const pinDigits = fixOcrDigitsInToken(pinCandidate[1]).replace(/\D/g, '');
          if (pinDigits.length === 6 && PIN_CITY_PREFIX_MAP[pinDigits.slice(0, 3)]) {
            city = PIN_CITY_PREFIX_MAP[pinDigits.slice(0, 3)];
          }
        }
      }
      if (!city) {
        const pinCity = seg.match(/([A-Za-z][A-Za-z\s]{2,20})[-,\s]+[1-8]\d{5}\b/);
        if (pinCity) {
          city = toSmartTitleCase(pinCity[1]);
        }
      }
    }
  }
  const address = addressLines.join(', ').slice(0, 260);

  // 10. Company Name (exact domain-matched brand line -> suffix match -> hashtag handle -> brand header fallback)
  let companyName = '';
  let companyLineIdx = -1;
  const equipmentLineRe =
    /\b(?:display\s*cabinet|display\s*counter|pastry\s*counter|cold\s*display|electronic\s*shelf\s*label|esl\s*tag|digital\s*price\s*tag|commercial\s*induction|commercial\s*kitchen|kitchen\s*equipment|bakery\s*equipment)\b/i;

  if (emailAddress || website) {
    const domainSource = website || emailAddress.split('@')[1] || '';
    const domainHost = domainSource
      .replace(/^https?:\/\//i, '')
      .replace(/^www\./i, '')
      .split(/[./]/)[0]
      .replace(/[^a-z0-9]/gi, '')
      .toLowerCase();
    const genericDomains = new Set([
      'gmail', 'yahoo', 'hotmail', 'outlook', 'live', 'rediffmail', 'icloud', 'protonmail', 'aol', 'mail',
    ]);
    if (domainHost.length >= 4 && !genericDomains.has(domainHost)) {
      for (let i = 0; i < segments.length; i++) {
        if (i === designationLineIdx) continue;
        const seg = segments[i].replace(/#[A-Za-z0-9_.-]+/g, '').trim();
        if (emailAddress && seg.toLowerCase().includes(emailAddress)) continue;
        if (website && seg.toLowerCase().includes(website)) continue;
        if (SLOGAN_HINT_RE.test(seg) || ADDRESS_HINT_RE.test(seg) || equipmentLineRe.test(seg)) continue;
        const segKey = seg.replace(/[^a-z0-9]/gi, '').toLowerCase();
        if (segKey.length >= 4 && segKey.length <= 40 && (segKey === domainHost || segKey.startsWith(domainHost))) {
          companyName = toSmartTitleCase(seg.replace(/[®™|]+/g, '').trim());
          companyLineIdx = i;
          break;
        }
      }
    }
  }
  if (!companyName) {
    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i];
      if (i === designationLineIdx) continue;
      if (SLOGAN_HINT_RE.test(seg) || equipmentLineRe.test(seg)) continue;
      if (emailAddress && seg.toLowerCase().includes(emailAddress)) continue;
      if (website && seg.toLowerCase().includes(website)) continue;
      if (/^#[A-Za-z0-9_.-]+$/i.test(seg)) continue;
      if (ADDRESS_HINT_RE.test(seg) && !/\b(?:pvt|ltd|llp|foods|sweets|bakery|cafe|hotel|restaurant|kitchen|industries|enterprises)\b/i.test(seg)) {
        continue;
      }
      if (phone && seg.replace(/\D/g, '').length >= 8) continue;
      if (COMPANY_HINT_RE.test(seg)) {
        const cleaned = seg.replace(/[)#|]+/g, ' ').replace(/\s+/g, ' ').trim();
        if (cleaned.length >= 3 && cleaned.length <= 80) {
          companyName = toSmartTitleCase(cleaned);
          companyLineIdx = i;
          break;
        }
      }
    }
  }
  if (!companyName && socialBrandHint) {
    companyName = socialBrandHint;
  }

  // 11. Person Name (inline split -> highest-scoring human name line -> personal email fallback)
  let name = inlineNameFromDesignationLine;
  let nameLineIdx = inlineNameFromDesignationLine ? designationLineIdx : -1;
  if (!name) {
    let bestNameScore = -1;
    for (let i = 0; i < segments.length; i++) {
      const rawSeg = segments[i]
        .replace(/#[A-Za-z0-9_.-]+/g, '')
        .replace(/^[>•*=\-–—\s]+/, '')
        .trim();
      const seg = rawSeg.replace(HONORIFIC_PREFIX_RE, '').trim();
      if (!seg || i === designationLineIdx || i === companyLineIdx) continue;
      if (/@|www\.|https?:|\d{3,}|gst|pin|india's|largest|brand/i.test(seg)) continue;
      if (ADDRESS_HINT_RE.test(seg) || SLOGAN_HINT_RE.test(seg)) continue;
      if (COMPANY_HINT_RE.test(seg) || NON_NAME_PHRASE_RE.test(seg)) continue;
      if (KNOWN_DESIGNATION_PATTERNS.some((p) => p.re.test(seg))) continue;

      const cleaned = seg.replace(/[^A-Za-z.\s]/g, ' ').replace(/\s+/g, ' ').trim();
      const words = cleaned.split(' ').filter((w) => w.length >= 1);
      if (words.length < 1 || words.length > 4) continue;
      if (cleaned.length < 4 || cleaned.length > 42) continue;
      const alphaRatio = (seg.match(/[A-Za-z]/g) || []).length / seg.length;
      if (alphaRatio < 0.78) continue;

      let score = 20;
      if (HONORIFIC_PREFIX_RE.test(rawSeg)) score += 30;
      if (words.length === 2 || words.length === 3) score += 26;
      if (words.length === 1) score -= 12;
      if (designationLineIdx > 0 && i === designationLineIdx - 1) score += 45;
      else if (designationLineIdx >= 0 && i === designationLineIdx + 1) score += 32;
      else if (designationLineIdx >= 0 && Math.abs(i - designationLineIdx) <= 2) score += 20;
      if (i <= 2) score += 10;
      if (seg === seg.toUpperCase() && words.length >= 2) score += 8;
      if (KNOWN_INDIAN_CITIES.some((c) => c.toLowerCase() === cleaned.toLowerCase())) {
        score -= 70;
      }

      if (score > bestNameScore) {
        bestNameScore = score;
        name = toSmartTitleCase(cleaned);
        nameLineIdx = i;
      }
    }
  }
  if (!name && emailAddress) {
    name = inferNameFromPersonalEmail(emailAddress);
  }

  // Final company name fallback for brand-only cards (e.g. "THEOBROMA", "BIKANERVALA", "KARIM'S")
  if (!companyName) {
    for (let i = 0; i < segments.length; i++) {
      if (i === nameLineIdx || i === designationLineIdx) continue;
      const seg = segments[i].replace(/#[A-Za-z0-9_.-]+/g, '').trim();
      if (!seg || seg.length < 3 || seg.length > 42) continue;
      if (/@|www\.|https?:|\d{4,}|outlets?|branches?|stores?/i.test(seg)) continue;
      if (ADDRESS_HINT_RE.test(seg) || SLOGAN_HINT_RE.test(seg) || NON_NAME_PHRASE_RE.test(seg)) {
        continue;
      }
      if (KNOWN_DESIGNATION_PATTERNS.some((p) => p.re.test(seg))) continue;
      if (KNOWN_INDIAN_CITIES.some((c) => c.toLowerCase() === seg.toLowerCase())) continue;
      const alphaCount = (seg.match(/[A-Za-z]/g) || []).length;
      if (alphaCount < 3 || alphaCount / seg.length < 0.7) continue;
      // Prefer prominent top-line brand headers or lines containing &, TM, ®
      if (i <= 2 || /[&®™'’]/.test(seg) || seg === seg.toUpperCase()) {
        companyName = toSmartTitleCase(seg.replace(/[®™|]+/g, '').trim());
        break;
      }
    }
  }

  // Even last fallback: extract clean brand name from custom email/website domain (ignore gmail/yahoo/etc.)
  if (!companyName && (emailAddress || website)) {
    const domainSource = website || emailAddress.split('@')[1] || '';
    const domainHost = domainSource
      .replace(/^https?:\/\//i, '')
      .replace(/^www\./i, '')
      .split(/[./]/)[0]
      .toLowerCase();
    const genericDomains = new Set([
      'gmail',
      'yahoo',
      'hotmail',
      'outlook',
      'live',
      'rediffmail',
      'icloud',
      'protonmail',
      'aol',
      'mail',
    ]);
    if (domainHost.length >= 3 && !genericDomains.has(domainHost)) {
      companyName = toSmartTitleCase(domainHost.replace(/[-_]+/g, ' '));
    }
  }

  const keyFieldCount = [name, designation, phone, companyName, city, emailAddress].filter(
    Boolean
  ).length;
  const confidence: CardScanConfidence =
    keyFieldCount >= 4 && ocrConfidence >= 65
      ? 'high'
      : keyFieldCount >= 2 && ocrConfidence >= 40
        ? 'medium'
        : 'low';

  return normalizeCardScanResult({
    name,
    designation,
    phone,
    alternatePhones,
    companyName,
    city,
    emailAddress,
    outletsCount,
    productInterest: Array.from(productInterests),
    website,
    address,
    notes: noteParts.join(' · '),
    confidence,
  });
}

export function mergeCardScanResults(
  primary: CardScanResult,
  secondary: CardScanResult
): CardScanResult {
  const isIndianMobile = (num: string): boolean => {
    const d = num.replace(/\D/g, '');
    if (d.length === 12 && d.startsWith('91')) return /^[6-9]/.test(d.slice(2));
    if (d.length === 10) return /^[6-9]/.test(d);
    return false;
  };

  let mergedPhone = primary.phone || secondary.phone;
  if (primary.phone && secondary.phone) {
    if (!isIndianMobile(primary.phone) && isIndianMobile(secondary.phone)) {
      mergedPhone = secondary.phone;
    }
  }

  const altSet = new Set<string>();
  const primaryDigits = mergedPhone.replace(/\D/g, '');
  for (const candidate of [
    primary.phone,
    secondary.phone,
    ...primary.alternatePhones,
    ...secondary.alternatePhones,
  ]) {
    if (!candidate) continue;
    if (candidate.replace(/\D/g, '') === primaryDigits) continue;
    altSet.add(candidate);
    if (altSet.size >= 4) break;
  }

  const primaryNameWords = primary.name ? primary.name.trim().split(/\s+/).length : 0;
  const secondaryNameWords = secondary.name ? secondary.name.trim().split(/\s+/).length : 0;
  const mergedName =
    primaryNameWords === 0
      ? secondary.name
      : primaryNameWords === 1 && secondaryNameWords >= 2 && secondaryNameWords <= 3
        ? secondary.name
        : primary.name;

  const noteSet = new Set(
    [primary.notes, secondary.notes]
      .flatMap((n) => (n ? n.split(/\s*·\s*/) : []))
      .map((s) => s.trim())
      .filter(Boolean)
  );

  const mergedAddress =
    secondary.address.length > primary.address.length + 6
      ? secondary.address
      : primary.address || secondary.address;

  const productInterest = Array.from(
    new Set([...primary.productInterest, ...secondary.productInterest])
  );

  const mergedEmail = primary.emailAddress || secondary.emailAddress;

  const keyCount = [
    mergedName,
    primary.designation || secondary.designation,
    mergedPhone,
    primary.companyName || secondary.companyName,
    primary.city || secondary.city,
    mergedEmail,
  ].filter(Boolean).length;

  const confidence: CardScanConfidence =
    primary.confidence === 'high' || secondary.confidence === 'high' || keyCount >= 5
      ? 'high'
      : keyCount >= 3 || primary.confidence === 'medium' || secondary.confidence === 'medium'
        ? 'medium'
        : 'low';

  return normalizeCardScanResult({
    name: mergedName,
    designation: primary.designation || secondary.designation,
    phone: mergedPhone,
    alternatePhones: Array.from(altSet),
    companyName: primary.companyName || secondary.companyName,
    city: primary.city || secondary.city,
    emailAddress: mergedEmail,
    outletsCount: primary.outletsCount || secondary.outletsCount,
    productInterest,
    website: primary.website || secondary.website,
    address: mergedAddress,
    notes: Array.from(noteSet).join(' · '),
    confidence,
  });
}

export interface CardScanPass {
  card: CardScanResult;
  confidence: number;
  rawText: string;
}

/**
 * Multi-pass consensus brain: aggregates all OCR pass candidates and votes per field
 * using both cross-pass agreement AND domain validity scoring (e.g. exact 10-digit Indian
 * mobiles beat truncated digits, clean 2-3 word human names beat 1-word fragments,
 * verified email domains beat OCR noise).
 */
export function resolveCardConsensus(passes: ReadonlyArray<CardScanPass>): CardScanResult {
  if (!passes || passes.length === 0) {
    return normalizeCardScanResult({});
  }
  if (passes.length === 1) {
    return passes[0].card;
  }

  const isIndianMobile = (num: string): boolean => {
    const d = num.replace(/\D/g, '');
    if (d.length === 12 && d.startsWith('91')) return /^[6-9]/.test(d.slice(2));
    if (d.length === 10) return /^[6-9]/.test(d);
    return false;
  };

  const voteString = (
    getter: (p: CardScanPass) => string,
    qualityScore: (val: string) => number,
    keyFn: (val: string) => string = (v) => v.toLowerCase().replace(/[^a-z0-9]+/g, '')
  ): string => {
    const buckets = new Map<string, { value: string; votes: number; confSum: number; quality: number }>();
    for (const p of passes) {
      const val = getter(p).trim();
      if (!val) continue;
      const key = keyFn(val);
      if (!key) continue;
      const q = qualityScore(val);
      const cur = buckets.get(key);
      if (!cur) {
        buckets.set(key, {
          value: val,
          votes: 1,
          confSum: Math.max(10, p.confidence),
          quality: q,
        });
      } else {
        cur.votes += 1;
        cur.confSum += Math.max(10, p.confidence);
        if (q > cur.quality || (q === cur.quality && val.length > cur.value.length)) {
          cur.value = val;
          cur.quality = q;
        }
      }
    }
    if (buckets.size === 0) return '';
    let best: { value: string; score: number } | null = null;
    for (const entry of buckets.values()) {
      const avgConf = entry.confSum / entry.votes;
      const score = entry.votes * 34 + entry.quality + avgConf * 0.35;
      if (!best || score > best.score) {
        best = { value: entry.value, score };
      }
    }
    return best?.value || '';
  };

  const phone = voteString(
    (p) => p.card.phone,
    (v) => {
      const d = v.replace(/\D/g, '');
      let s = 0;
      if (isIndianMobile(v)) s += 70;
      else if (d.length >= 10) s += 25;
      else if (d.length >= 8) s += 8;
      if (/^1800/.test(d)) s -= 30;
      return s;
    },
    (v) => v.replace(/\D/g, '')
  );

  const emailAddress = voteString(
    (p) => p.card.emailAddress,
    (v) => {
      let s = 0;
      if (/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,6}$/i.test(v)) s += 50;
      if (/\.(?:com|in|co\.in|net|org|io|biz)$/i.test(v)) s += 18;
      const local = v.split('@')[0]?.split(/[._-]/)[0]?.toLowerCase() || '';
      if (!GENERIC_EMAIL_LOCAL_WORDS.has(local)) s += 10;
      return s;
    },
    (v) => v.toLowerCase()
  );

  const name = voteString(
    (p) => p.card.name,
    (v) => {
      const words = v.trim().split(/\s+/);
      let s = 0;
      if (words.length === 2 || words.length === 3) s += 38;
      else if (words.length === 4) s += 18;
      else if (words.length === 1) s -= 15;
      if (/^[A-Za-z.\s]+$/.test(v)) s += 15;
      if (v.length >= 6 && v.length <= 32) s += 8;
      return s;
    }
  );

  const designation = voteString(
    (p) => p.card.designation,
    (v) => {
      const words = v.trim().split(/\s+/);
      let s = 20;
      if (words.length >= 2 && words.length <= 4) s += 18;
      if (KNOWN_DESIGNATION_PATTERNS.some((pat) => pat.re.test(v))) s += 20;
      return s;
    }
  );

  const companyName = voteString(
    (p) => p.card.companyName,
    (v) => {
      let s = 18;
      if (COMPANY_HINT_RE.test(v)) s += 26;
      if (v.split(/\s+/).length >= 2 && v.length <= 50) s += 10;
      if (SLOGAN_HINT_RE.test(v)) s -= 40;
      return s;
    }
  );

  const city = voteString(
    (p) => p.card.city,
    (v) =>
      KNOWN_INDIAN_CITIES.some((c) => c.toLowerCase() === v.toLowerCase()) ? 40 : 12
  );

  const website = voteString(
    (p) => p.card.website,
    (v) => {
      let s = 15;
      if (/^www\./i.test(v)) s += 15;
      if (/\.(?:com|in|co\.in|net|org|io)$/i.test(v)) s += 12;
      return s;
    },
    (v) => v.toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '')
  );

  const outletsCount = voteString(
    (p) => p.card.outletsCount,
    (v) => (/^\d{1,4}$/.test(v) ? 25 : 0),
    (v) => v.replace(/\D/g, '')
  );

  // Union alternate phones (excluding primary)
  const primaryDigits = phone.replace(/\D/g, '');
  const altSet = new Set<string>();
  const altScoreMap = new Map<string, number>();
  for (const p of passes) {
    for (const num of [p.card.phone, ...p.card.alternatePhones]) {
      if (!num) continue;
      const d = num.replace(/\D/g, '');
      if (!d || d === primaryDigits) continue;
      altScoreMap.set(d, (altScoreMap.get(d) || 0) + 1);
      if (altSet.size < 6) altSet.add(num);
    }
  }
  const alternatePhones = Array.from(altSet)
    .sort((a, b) => (altScoreMap.get(b.replace(/\D/g, '')) || 0) - (altScoreMap.get(a.replace(/\D/g, '')) || 0))
    .slice(0, 4);

  // Best (longest clean) address
  const address = passes
    .map((p) => p.card.address)
    .filter(Boolean)
    .sort((a, b) => b.length - a.length)[0] || '';

  const productInterest = Array.from(
    new Set(passes.flatMap((p) => p.card.productInterest))
  );

  const noteSet = new Set(
    passes
      .flatMap((p) => (p.card.notes ? p.card.notes.split(/\s*·\s*/) : []))
      .map((s) => s.trim())
      .filter(Boolean)
  );

  const keyCount = [name, designation, phone, companyName, city, emailAddress].filter(
    Boolean
  ).length;
  const maxConf = passes.reduce((m, p) => Math.max(m, p.confidence), 0);
  const confidence: CardScanConfidence =
    keyCount >= 4 && maxConf >= 62
      ? 'high'
      : keyCount >= 2 && maxConf >= 38
        ? 'medium'
        : 'low';

  return normalizeCardScanResult({
    name,
    designation,
    phone,
    alternatePhones,
    companyName,
    city,
    emailAddress,
    outletsCount,
    productInterest,
    website,
    address,
    notes: Array.from(noteSet).join(' · '),
    confidence,
  });
}

