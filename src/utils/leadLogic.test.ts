// Unit tests for lead sanitization, IST timestamps, and WhatsApp formatting
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildThirdMessageWithLinkButtons,
  buildWhatsAppConfirmationMessage,
  buildWhatsAppDirectUrl,
  computeLeadMetrics,
  DEFAULT_PRESTAIR_THIRD_LINK_BUTTONS,
  extractLinkButtonsFromText,
  formatLeadForSheetRow,
  formatReadableTimestamp,
  hasAnyLeadContent,
  leadsToCsv,
  normalizeLeadRecord,
  normalizePhoneForWhatsApp,
  normalizeSafeHttpUrl,
  PRODUCT_OPTIONS,
  sanitizeLeadInput,
  sanitizeWhatsAppLinkButtons,
  validateLeadForSubmit,
  type LeadRecord,
} from './leadLogic.ts';

test('WhatsApp link buttons validate URLs safely, extract from text, and avoid duplicates', () => {
  assert.equal(normalizeSafeHttpUrl('javascript:alert(1)'), '');
  assert.equal(normalizeSafeHttpUrl('data:text/html,hi'), '');
  assert.equal(
    normalizeSafeHttpUrl(' https://heyzine.com/flip-book/13d1696e2f.html '),
    'https://heyzine.com/flip-book/13d1696e2f.html'
  );

  const sanitized = sanitizeWhatsAppLinkButtons([
    { id: '1', label: 'Bad', url: 'javascript:evil()' },
    { id: '2', label: 'ESL Catalog', url: 'https://heyzine.com/flip-book/9854b95935.html' },
    { id: '3', label: 'Duplicate ESL', url: 'https://heyzine.com/flip-book/9854b95935.html' },
  ]);
  assert.equal(sanitized.length, 1);
  assert.equal(sanitized[0].label, 'ESL Catalog');

  const extracted = extractLinkButtonsFromText(
    [
      'Click Below to find:',
      '',
      'Display Cabinet & Commercial Kitchen Catalog   https://heyzine.com/flip-book/13d1696e2f.html',
      'Commercial Kitchen Catalog https://heyzine.com/flip-book/495707829e.html',
      'ESL Catalog https://heyzine.com/flip-book/9854b95935.html',
    ].join('\n')
  );
  assert.equal(extracted.remainingText, 'Click Below to find:');
  assert.equal(extracted.buttons.length, 3);
  assert.equal(extracted.buttons[2].label, 'ESL Catalog');

  const formatted = buildThirdMessageWithLinkButtons(
    'Click Below to find:',
    DEFAULT_PRESTAIR_THIRD_LINK_BUTTONS
  );
  assert.ok(formatted.includes('*ESL Catalog*\nhttps://heyzine.com/flip-book/9854b95935.html'));

  const deduped = buildThirdMessageWithLinkButtons(
    [
      'Click Below to find:',
      'Display Cabinet & Commercial Kitchen Catalog    https://heyzine.com/flip-book/13d1696e2f.html',
      'Commercial Kitchen Catalog https://heyzine.com/flip-book/495707829e.html',
      'ESL Catalog https://heyzine.com/flip-book/9854b95935.html',
    ].join('\n'),
    DEFAULT_PRESTAIR_THIRD_LINK_BUTTONS
  );
  const firstMatches = deduped.match(/13d1696e2f\.html/g) || [];
  assert.equal(firstMatches.length, 1);
  assert.ok(deduped.includes('*Display Cabinet & Commercial Kitchen Catalog*\nhttps://heyzine.com/flip-book/13d1696e2f.html'));
  assert.ok(deduped.includes('*Commercial Kitchen Catalog*\nhttps://heyzine.com/flip-book/495707829e.html'));
  assert.ok(deduped.includes('*ESL Catalog*\nhttps://heyzine.com/flip-book/9854b95935.html'));
  assert.ok(deduped.includes('\n\n\n*Commercial Kitchen Catalog*'));

  const capped = sanitizeWhatsAppLinkButtons([
    { id: '1', label: '**Catalog One**', url: 'https://example.com/1' },
    { id: '2', label: 'Catalog Two', url: 'https://example.com/2' },
    { id: '3', label: 'Catalog Three', url: 'https://example.com/3' },
    { id: '4', label: 'Catalog Four', url: 'https://example.com/4' },
  ]);
  assert.equal(capped.length, 3);
  assert.equal(capped[0].label, 'Catalog One');
  assert.equal(
    buildThirdMessageWithLinkButtons('', DEFAULT_PRESTAIR_THIRD_LINK_BUTTONS).startsWith(
      '*Display Cabinet & Commercial Kitchen Catalog*'
    ),
    true
  );

  // Idempotency regression: calling twice (e.g. test-message enqueue + worker send) must never double-print titles
  const once = buildThirdMessageWithLinkButtons(
    'Click Below to find:',
    DEFAULT_PRESTAIR_THIRD_LINK_BUTTONS
  );
  const twice = buildThirdMessageWithLinkButtons(once, DEFAULT_PRESTAIR_THIRD_LINK_BUTTONS);
  assert.equal(twice, once);
  assert.equal((twice.match(/ESL Catalog/g) || []).length, 1);
  assert.equal((twice.match(/Commercial Kitchen Catalog/g) || []).length, 2); // 1 inside first title + 1 standalone title
});

test('PRODUCT_OPTIONS includes all 4 current equipment options without Degree-In Equipment', () => {
  assert.deepEqual(
    PRODUCT_OPTIONS.map((opt) => opt.value),
    [
      'Display Cabinet',
      'Electronic Shelf Label',
      'Commercial Induction Equipment',
      'Commercial Kitchen Equipment',
    ]
  );
  const legacyRecord = normalizeLeadRecord({
    leadId: 'lead_legacy_1',
    phone: '+91 9876543210',
    productInterest: ['Degree-In Equipment'],
    status: 'confirmed',
  });
  assert.deepEqual(legacyRecord.productInterest, ['Degree-In Equipment']);
});

test('sanitizeLeadInput trims strings and filters unknown product interests', () => {
  const res = sanitizeLeadInput({
    name: '  Rajesh Sharma  ',
    designation: 'Director',
    phone: '+91 9876543210',
    companyName: 'Royal Bakery',
    city: 'Mumbai',
    emailAddress: 'rajesh@royalbakery.in',
    outletsCount: '5',
    productInterest: [
      'Display Cabinet',
      'Unknown Product',
      'Degree-In Equipment',
      'Electronic Shelf Label',
      'Commercial Induction Equipment',
      'Commercial Kitchen Equipment',
    ],
  });
  assert.equal(res.name, 'Rajesh Sharma');
  assert.deepEqual(res.productInterest, [
    'Display Cabinet',
    'Electronic Shelf Label',
    'Commercial Induction Equipment',
    'Commercial Kitchen Equipment',
  ]);
});

test('hasAnyLeadContent detects partial keystroke drafts', () => {
  assert.equal(
    hasAnyLeadContent({
      name: '',
      designation: '',
      phone: '+91 ',
      companyName: '',
      city: '',
      emailAddress: '',
      outletsCount: '',
      productInterest: [],
    }),
    false
  );
  assert.equal(
    hasAnyLeadContent({
      name: 'R',
      designation: '',
      phone: '+91 ',
      companyName: '',
      city: '',
      emailAddress: '',
      outletsCount: '',
      productInterest: [],
    }),
    true
  );
});

test('validateLeadForSubmit enforces compulsory valid phone number', () => {
  const emptyResult = validateLeadForSubmit({
    name: 'Rajesh',
    designation: '',
    phone: '',
    companyName: '',
    city: '',
    emailAddress: '',
    outletsCount: '',
    productInterest: [],
  });
  assert.equal(emptyResult.valid, false);
  assert.ok(Boolean(emptyResult.errors.phone));

  const shortResult = validateLeadForSubmit({
    name: 'Rajesh',
    designation: '',
    phone: '+91 98765',
    companyName: '',
    city: '',
    emailAddress: '',
    outletsCount: '',
    productInterest: [],
  });
  assert.equal(shortResult.valid, false);

  const validResult = validateLeadForSubmit({
    name: '',
    designation: '',
    phone: '+91 98765 43210',
    companyName: '',
    city: '',
    emailAddress: '',
    outletsCount: '',
    productInterest: [],
  });
  assert.equal(validResult.valid, true);
});

test('normalizePhoneForWhatsApp handles 10-digit Indian and international numbers', () => {
  assert.equal(normalizePhoneForWhatsApp('98765 43210'), '919876543210');
  assert.equal(normalizePhoneForWhatsApp('09876543210'), '919876543210');
  assert.equal(normalizePhoneForWhatsApp('+91 9876543210'), '919876543210');
});

test('buildWhatsAppConfirmationMessage and direct URL format cleanly', () => {
  const msg = buildWhatsAppConfirmationMessage({
    name: 'Ananya',
    designation: 'Founder',
    phone: '9876543210',
    companyName: 'Artisan Crust',
    city: 'Pune',
    emailAddress: 'ananya@artisancrust.in',
    outletsCount: '4',
    productInterest: ['Display Cabinet'],
  });
  assert.ok(msg.includes('Team Prestair'));
  const url = buildWhatsAppDirectUrl('9876543210', msg);
  assert.ok(url.startsWith('https://wa.me/919876543210?text='));
});

test('formatLeadForSheetRow, IST timestamps, leadsToCsv, and computeLeadMetrics work accurately', () => {
  const formattedIst = formatReadableTimestamp('2026-11-24T18:07:34.000Z');
  assert.ok(formattedIst.includes('24 Nov 2026'));
  assert.ok(formattedIst.toLowerCase().includes('11:37:34'));
  assert.ok(formattedIst.endsWith('IST'));

  const sample: LeadRecord = {
    leadId: 'lead_test_1',
    name: 'Abhishek Chauhan',
    designation: 'Owner',
    phone: '+91 7318531953',
    companyName: 'Cake Urban',
    city: 'Maharajganj',
    emailAddress: 'abhi@example.com',
    outletsCount: '7',
    productInterest: ['Display Cabinet'],
    status: 'confirmed',
    whatsappSent: true,
    sheetSynced: true,
    createdAt: '2026-11-24T18:07:34.000Z',
    updatedAt: '2026-11-24T18:07:34.000Z',
  };
  const row = formatLeadForSheetRow(sample);
  assert.equal(row[0], 'lead_test_1');
  assert.equal(row[1], 'CONFIRMED');
  assert.ok(row[11].endsWith('IST'));

  const csv = leadsToCsv([sample]);
  assert.ok(csv.includes('Cake Urban'));

  const metrics = computeLeadMetrics([sample]);
  assert.equal(metrics.total, 1);
  assert.equal(metrics.confirmed, 1);
  assert.equal(metrics.whatsappSent, 1);
});
