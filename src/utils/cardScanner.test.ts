// Unit tests for visiting card OCR normalization, form merge, and offline draft queue
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  mergeCardScanResults,
  mergeScannedCardIntoForm,
  normalizeCardScanResult,
  normalizeScannedPhone,
  parseBusinessCardText,
  resolveCardConsensus,
  type LeadFormInput,
} from './leadLogic.ts';
import {
  getOfflineDraftCounts,
  removeOfflineDraft,
  upsertOfflineDraft,
  type OfflineDraftItem,
} from './offlineDrafts.ts';

test('normalizeScannedPhone formats Indian mobile and international numbers accurately', () => {
  assert.equal(normalizeScannedPhone('9876543210'), '+91 9876543210');
  assert.equal(normalizeScannedPhone('09876543210'), '+91 9876543210');
  assert.equal(normalizeScannedPhone('+91 98765-43210'), '+91 9876543210');
  assert.equal(normalizeScannedPhone('+1 (415) 555-0199'), '+14155550199');
  assert.equal(normalizeScannedPhone('123'), '');
});

test('normalizeCardScanResult sanitizes fields, keeps alternate phones, and filters equipment', () => {
  const result = normalizeCardScanResult({
    name: '  Vikram   Mehta ',
    designation: 'Managing Director',
    phone: '9811500777',
    alternatePhones: ['+91 98115 00777', '9999888877', 'bad'],
    companyName: 'Royal Oven Bakery',
    city: 'New Delhi',
    emailAddress: '  VIKRAM@RoyalOven.IN ',
    outletsCount: '12 outlets',
    productInterest: ['Display Cabinet', 'Fake Item', 'Commercial Induction Equipment'],
    website: 'www.royaloven.in',
    address: 'Okhla Phase 2, New Delhi',
    notes: 'GSTIN 07AAAAA0000A1Z5',
    confidence: 'high',
  });

  assert.equal(result.name, 'Vikram Mehta');
  assert.equal(result.phone, '+91 9811500777');
  assert.deepEqual(result.alternatePhones, ['+91 9999888877']);
  assert.equal(result.emailAddress, 'vikram@royaloven.in');
  assert.equal(result.outletsCount, '12');
  assert.deepEqual(result.productInterest, ['Display Cabinet', 'Commercial Induction Equipment']);
  assert.equal(result.confidence, 'high');

  const fallbackPhone = normalizeCardScanResult({
    phone: '',
    alternatePhones: ['9876501234'],
    emailAddress: 'not-an-email',
  });
  assert.equal(fallbackPhone.phone, '+91 9876501234');
  assert.equal(fallbackPhone.emailAddress, '');
});

test('mergeScannedCardIntoForm populates scanned fields without wiping existing values', () => {
  const current: LeadFormInput = {
    name: '',
    designation: '',
    phone: '+91 ',
    companyName: 'Existing Co',
    city: '',
    emailAddress: '',
    outletsCount: '',
    productInterest: ['Electronic Shelf Label'],
  };
  const scanned = normalizeCardScanResult({
    name: 'Ananya Gupta',
    designation: 'Founder',
    phone: '9820011223',
    city: 'Mumbai',
    emailAddress: 'ananya@bakehouse.in',
    productInterest: ['Display Cabinet'],
    confidence: 'high',
  });
  const { merged, filledFields } = mergeScannedCardIntoForm(current, scanned);
  assert.equal(merged.name, 'Ananya Gupta');
  assert.equal(merged.designation, 'Founder');
  assert.equal(merged.phone, '+91 9820011223');
  assert.equal(merged.companyName, 'Existing Co');
  assert.equal(merged.city, 'Mumbai');
  assert.equal(merged.emailAddress, 'ananya@bakehouse.in');
  assert.deepEqual(merged.productInterest, ['Electronic Shelf Label', 'Display Cabinet']);
  assert.ok(filledFields.includes('Name'));
  assert.ok(filledFields.includes('Phone'));
});

test('offline draft helpers deduplicate pending_sync by leadId and track counts', () => {
  const baseForm: LeadFormInput = {
    name: 'Raj',
    designation: '',
    phone: '+91 9876543210',
    companyName: 'Cafe',
    city: 'Pune',
    emailAddress: '',
    outletsCount: '',
    productInterest: [],
  };
  const sync1: OfflineDraftItem = {
    id: 'd1',
    leadId: 'lead_1',
    kind: 'pending_sync',
    form: baseForm,
    status: 'confirmed',
    reason: 'Offline',
    createdAt: '2026-12-19T00:00:00.000Z',
    updatedAt: '2026-12-19T00:00:00.000Z',
  };
  const sync1Updated: OfflineDraftItem = {
    ...sync1,
    id: 'd2',
    form: { ...baseForm, name: 'Raj Sharma' },
    updatedAt: '2026-12-19T00:01:00.000Z',
  };
  const pendingScan: OfflineDraftItem = {
    id: 'scan1',
    leadId: 'lead_2',
    kind: 'pending_scan',
    form: baseForm,
    status: 'partial',
    reason: 'Timeout',
    createdAt: '2026-12-19T00:02:00.000Z',
    updatedAt: '2026-12-19T00:02:00.000Z',
  };

  let list = upsertOfflineDraft([], sync1);
  list = upsertOfflineDraft(list, sync1Updated);
  list = upsertOfflineDraft(list, pendingScan);
  assert.equal(list.length, 2);
  assert.deepEqual(getOfflineDraftCounts(list), {
    total: 2,
    pendingScans: 1,
    pendingSyncs: 1,
  });
  assert.equal(removeOfflineDraft(list, 'scan1').length, 1);
});

test('parseBusinessCardText accurately extracts Oasis Baklava style card with hashtag handle', () => {
  const text = [
    'DINESH MUTREJA',
    '#OASISBAKLAVAOFFICIAL',
    'DIRECTOR',
    '+91-989-116-2212',
    "India's First & Largest",
    'Arabic Sweets Brand',
    'HO-10/62 KIRTI NAGAR',
    'INDUSTRIAL AREA',
    'NEW DELHI-110015,',
    'INDIA',
  ].join('\n');

  const card = parseBusinessCardText(text, 92);
  assert.equal(card.name, 'Dinesh Mutreja');
  assert.equal(card.designation, 'Director');
  assert.equal(card.phone, '+91 9891162212');
  assert.equal(card.companyName, 'Oasis Baklava');
  assert.equal(card.city, 'New Delhi');
  assert.match(card.address, /Kirti Nagar/i);
  assert.equal(card.confidence, 'high');
});

test('parseBusinessCardText extracts corporate card with email, website, GSTIN, outlets, and equipment', () => {
  const text = [
    'DAZAJ FOODS PVT. LTD.',
    'DINESH MUTREJA',
    'MANAGING DIRECTOR #OASISBAKLAVAOFFICIAL',
    'Mob: +91-9899-116-212 | Tel: 011-45678901',
    'dinesh@dazaj.in | www.dazaj.in',
    '14 outlets across NCR',
    'Display Cabinet & Commercial Kitchen Equipment',
    'GSTIN: 07AABCU9603R1ZM',
    'HO-10/62 Kirti Nagar Industrial Area, New Delhi-110015, India',
  ].join('\n');

  const card = parseBusinessCardText(text, 88);
  assert.equal(card.companyName, 'Dazaj Foods Pvt. Ltd.');
  assert.equal(card.name, 'Dinesh Mutreja');
  assert.equal(card.designation, 'Managing Director');
  assert.equal(card.phone, '+91 9899116212');
  assert.equal(card.emailAddress, 'dinesh@dazaj.in');
  assert.equal(card.website, 'www.dazaj.in');
  assert.equal(card.outletsCount, '14');
  assert.equal(card.city, 'New Delhi');
  assert.deepEqual(card.productInterest, [
    'Display Cabinet',
    'Commercial Kitchen Equipment',
  ]);
  assert.match(card.notes, /07AABCU9603R1ZM/);
  assert.equal(card.confidence, 'high');
});

test('parseBusinessCardText recovers city from PIN code and OCR digit typos on noisy cards', () => {
  const text = [
    'DINESH MUTREJA',
    'DIRECTOR',
    'Mob: +91 9891l622O2',
    'NEW DELH. 110015 INDIA',
  ].join('\n');
  const card = parseBusinessCardText(text, 66);
  assert.equal(card.name, 'Dinesh Mutreja');
  assert.equal(card.designation, 'Director');
  assert.equal(card.phone, '+91 9891162202');
  assert.equal(card.city, 'New Delhi');
});

test('parseBusinessCardText extracts brand-only company, inline name-role, alt phone, email/web typos, outlets, and locality city', () => {
  const text = [
    'THEOBROMA',
    'Food of the Gods',
    'Mr. Rohan Desai - Head Chef',
    'M: 98200 11223 / O: 022-40123456',
    'rohan@theobroma ,in | www theobroma,in',
    'Outlets: 18 | Display Cabinet & Bakery',
    'Shop 4, Bandra West',
  ].join('\n');

  const card = parseBusinessCardText(text, 85);
  assert.equal(card.companyName, 'Theobroma');
  assert.equal(card.name, 'Rohan Desai');
  assert.equal(card.designation, 'Head Chef');
  assert.equal(card.phone, '+91 9820011223');
  assert.ok(card.alternatePhones.includes('02240123456'));
  assert.equal(card.emailAddress, 'rohan@theobroma.in');
  assert.equal(card.website, 'www.theobroma.in');
  assert.equal(card.outletsCount, '18');
  assert.equal(card.city, 'Mumbai');
});

test('mergeCardScanResults combines missing fields from complementary OCR passes', () => {
  const pass1 = normalizeCardScanResult({
    name: 'Dinesh Mutreja',
    phone: '9891162212',
    city: 'New Delhi',
    address: 'Kirti Nagar',
    confidence: 'medium',
  });
  const pass2 = normalizeCardScanResult({
    designation: 'Director',
    companyName: 'Oasis Baklava',
    emailAddress: 'dinesh@oasisbaklava.in',
    alternatePhones: ['9811561070'],
    address: 'HO-10/62 Kirti Nagar Industrial Area, New Delhi-110015, India',
    confidence: 'medium',
  });

  const merged = mergeCardScanResults(pass1, pass2);
  assert.equal(merged.name, 'Dinesh Mutreja');
  assert.equal(merged.designation, 'Director');
  assert.equal(merged.phone, '+91 9891162212');
  assert.equal(merged.companyName, 'Oasis Baklava');
  assert.equal(merged.emailAddress, 'dinesh@oasisbaklava.in');
  assert.equal(merged.city, 'New Delhi');
  assert.deepEqual(merged.alternatePhones, ['+91 9811561070']);
  assert.match(merged.address, /HO-10\/62/);
  assert.equal(merged.confidence, 'high');
});

test('parseBusinessCardText repairs noisy Gmail IDs, dropped @, labels, and ignores gmail.com as website', () => {
  const c1 = parseBusinessCardText(
    [
      'SHARMA BAKERS',
      'DIRECTOR',
      'ANKIT SHARMA',
      'E: ankit.sharma©gma1l,com',
      'Ph: 09811O 22S34, Tel: 011-45678901',
      'Since 2010-2026 · Pure Veg · Home Delivery',
      'Benga1uru - 56O038',
    ].join('\n'),
    72
  );
  assert.equal(c1.emailAddress, 'ankit.sharma@gmail.com');
  assert.equal(c1.website, '');
  assert.equal(c1.phone, '+91 9811022534');
  assert.ok(c1.alternatePhones.includes('01145678901'));
  assert.equal(c1.name, 'Ankit Sharma');
  assert.equal(c1.designation, 'Director');
  assert.equal(c1.city, 'Bengaluru');

  const c2 = parseBusinessCardText(
    [
      'ROYAL SWEETS',
      'Toll Free: 1800-11-2233',
      'Mail Id: priya(at)yah00.con',
      'Mob: 98765-43210 / 98100-11223',
      'DELHI - 11OO15',
    ].join('\n'),
    68
  );
  assert.equal(c2.emailAddress, 'priya@yahoo.com');
  assert.equal(c2.phone, '+91 9876543210');
  assert.ok(c2.alternatePhones.includes('+91 9810011223'));
  assert.equal(c2.city, 'Delhi');

  const c3 = parseBusinessCardText(
    ['KITCHEN MART', 'rohan.desai gmail.com', 'M: 9820011223'].join('\n'),
    65
  );
  assert.equal(c3.emailAddress, 'rohan.desai@gmail.com');
  assert.equal(c3.name, 'Rohan Desai');
});

test('mergeCardScanResults prefers Indian mobile over landline and fuller multi-word name', () => {
  const pass1 = normalizeCardScanResult({
    name: 'Rohan',
    phone: '022-40123456',
    companyName: 'Cafe Delight',
    confidence: 'medium',
  });
  const pass2 = normalizeCardScanResult({
    name: 'Rohan Desai',
    phone: '9820011223',
    emailAddress: 'rohan@cafedelight.in',
    confidence: 'medium',
  });
  const merged = mergeCardScanResults(pass1, pass2);
  assert.equal(merged.name, 'Rohan Desai');
  assert.equal(merged.phone, '+91 9820011223');
  assert.ok(merged.alternatePhones.includes('02240123456'));
  assert.equal(merged.emailAddress, 'rohan@cafedelight.in');
});

test('parseBusinessCardText splits 2-column merged lines and strips icon glyphs', () => {
  const raw = [
    'ROYAL PASTRY PVT LTD',
    'Rohan Desai     ☎ +91 98200 11223',
    'Head Chef     ✉ rohan@royalpastry.in',
    '🌐 www.royalpastry.in     📍 Bandra West, Mumbai-400050',
  ].join('\n');
  const card = parseBusinessCardText(raw, 88);
  assert.equal(card.companyName, 'Royal Pastry Pvt Ltd');
  assert.equal(card.name, 'Rohan Desai');
  assert.equal(card.designation, 'Head Chef');
  assert.equal(card.phone, '+91 9820011223');
  assert.equal(card.emailAddress, 'rohan@royalpastry.in');
  assert.equal(card.website, 'www.royalpastry.in');
  assert.equal(card.city, 'Mumbai');
});

test('resolveCardConsensus votes out OCR glitches and picks accurate full details across passes', () => {
  const passes = [
    {
      confidence: 62,
      rawText: 'p1',
      card: normalizeCardScanResult({
        name: 'Dinesh',
        phone: '98911622',
        companyName: 'Oasis Baklava',
        city: 'New Delhi',
      }),
    },
    {
      confidence: 88,
      rawText: 'p2',
      card: normalizeCardScanResult({
        name: 'Dinesh Mutreja',
        designation: 'Director',
        phone: '+91 9891162212',
        companyName: 'Oasis Baklava',
        emailAddress: 'dinesh@oasisbaklava.com',
        city: 'New Delhi',
      }),
    },
    {
      confidence: 84,
      rawText: 'p3',
      card: normalizeCardScanResult({
        name: 'Dinesh Mutreja',
        designation: 'Director',
        phone: '9891162212',
        alternatePhones: ['011-45678901'],
        companyName: 'Oasis Baklava',
        address: 'HO-10/62 Kirti Nagar Industrial Area, New Delhi-110015',
      }),
    },
  ];
  const resolved = resolveCardConsensus(passes);
  assert.equal(resolved.name, 'Dinesh Mutreja');
  assert.equal(resolved.designation, 'Director');
  assert.equal(resolved.phone, '+91 9891162212');
  assert.ok(resolved.alternatePhones.includes('01145678901'));
  assert.equal(resolved.companyName, 'Oasis Baklava');
  assert.equal(resolved.emailAddress, 'dinesh@oasisbaklava.com');
  assert.equal(resolved.city, 'New Delhi');
  assert.match(resolved.address, /Kirti Nagar/);
  assert.equal(resolved.confidence, 'high');
});


