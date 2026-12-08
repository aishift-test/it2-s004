/* ============================================================
   quote.js — tests for the quotation maths and dates.

   No browser. Run it with:   node tests/quote.js
   ============================================================ */
const fs = require('fs');
const vm = require('vm');
const path = require('path');

const JS = path.join(__dirname, '..', 'js');
const ctx = { window: {} };
vm.createContext(ctx);

for (const f of ['states.js', 'store.js', 'ui.js', 'csv.js', 'gst.js', 'buyers.js', 'pricing.js', 'quote.js']) {
  vm.runInContext(fs.readFileSync(path.join(JS, f), 'utf8'), ctx, { filename: f });
}

const { ui, store, quotes: quote } = ctx.window.App;

let pass = 0, fail = 0;
function ok(name, got, want) {
  const a = JSON.stringify(got), b = JSON.stringify(want);
  if (a === b) pass++;
  else { fail++; console.log('FAIL ' + name + '\n  got  ' + a + '\n  want ' + b); }
}

/* A known starting point. */
const S = store.settings();
S.state = '24';
S.companyName = 'Test Co';
S.quotePrefix = 'QTN';
S.nextQuote = 1;

/* ---------- addDays ---------- */
ok('addDays basic', quote.addDays('2026-12-04', 15), '2026-12-19');
ok('addDays month end', quote.addDays('2026-01-31', 1), '2026-02-01');
ok('addDays leap 2028', quote.addDays('2028-02-28', 1), '2028-02-29');
ok('addDays non-leap 2026', quote.addDays('2026-02-28', 1), '2026-03-01');
ok('addDays year end', quote.addDays('2026-12-31', 1), '2027-01-01');
ok('addDays backwards', quote.addDays('2026-01-01', -1), '2025-12-31');
ok('addDays zero', quote.addDays('2026-06-15', 0), '2026-06-15');
ok('addDays on rubbish', quote.addDays('not a date', 5), 'not a date');
ok('addDays on 31 Feb', quote.addDays('2026-02-31', 1), '2026-02-31');

/* ---------- numbering ---------- */
ok('nextNumber 1', quote.nextNumber(), 'QTN-001');
S.nextQuote = 12;  ok('nextNumber 12', quote.nextNumber(), 'QTN-012');
S.nextQuote = 123; ok('nextNumber 123', quote.nextNumber(), 'QTN-123');
S.nextQuote = 1234; ok('nextNumber 1234', quote.nextNumber(), 'QTN-1234');
S.nextQuote = 1;
S.quotePrefix = 'OFFER'; ok('nextNumber other prefix', quote.nextNumber(), 'OFFER-001');
S.quotePrefix = ''; ok('nextNumber empty prefix falls back', quote.nextNumber(), 'QTN-001');
S.quotePrefix = 'QTN';

ok('freeNumber when free', quote.freeNumber('QTN-001', []), 'QTN-001');
ok('freeNumber taken', quote.freeNumber('QTN-001', [{ id: 'a', number: 'QTN-001' }]), 'QTN-002');
ok('freeNumber two taken', quote.freeNumber('QTN-001',
  [{ id: 'a', number: 'QTN-001' }, { id: 'b', number: 'QTN-002' }]), 'QTN-003');
ok('freeNumber ignores itself', quote.freeNumber('QTN-001',
  [{ id: 'a', number: 'QTN-001' }], 'a'), 'QTN-001');
ok('freeNumber case blind', quote.freeNumber('qtn-001',
  [{ id: 'a', number: 'QTN-001' }]), 'qtn-002');
ok('freeNumber blank input', quote.freeNumber('',
  [{ id: 'a', number: 'QTN-001' }]), 'QTN-002');
ok('freeNumber skips a gap', quote.freeNumber('QTN-005',
  [{ id: 'a', number: 'QTN-005' }, { id: 'b', number: 'QTN-006' }]), 'QTN-007');

/* ---------- blank ---------- */
const b = quote.blank();
ok('blank one line', b.lines.length, 1);
ok('blank status', b.status, 'Draft');
ok('blank place from settings', b.placeOfSupply, '24');
ok('blank id', b.id, '');
ok('blank validUntil', b.validUntil, quote.addDays(ui.todayISO(), 15));
ok('blank date is today', b.date, ui.todayISO());
ok('blank line qty', b.lines[0].qty, '1');
ok('blank buyer shape', Object.keys(b.buyer).sort().join(','),
  'address1,address2,city,company,contact,email,gstin,phone,pincode,state');

/* ---------- totals ---------- */
function q(lines, place) {
  const out = quote.blank();
  out.placeOfSupply = place === undefined ? '24' : place;
  out.lines = lines;
  return out;
}
const line = (qty, rate, gstRate, cess) =>
  ({ name: 'x', hsn: '', unit: '', qty: String(qty), rate: String(rate),
     gstRate: String(gstRate), cessRate: cess === undefined ? '' : String(cess) });

let t = quote.totals(q([line(10, 160, 18)]));
ok('intra taxable', t.taxable, 1600);
ok('intra cgst', t.cgst, 144);
ok('intra sgst', t.sgst, 144);
ok('intra igst', t.igst, 0);
ok('intra total', t.total, 1888);
ok('intra known', t.known, true);
ok('intra sameState', t.sameState, true);
ok('intra words', ui.amountInWords(t.total), 'Rupees One Thousand Eight Hundred Eighty-Eight Only');
ok('intra line amount', t.lines[0].amount, 1600);

t = quote.totals(q([line(10, 160, 18)], '27'));
ok('inter igst', t.igst, 288);
ok('inter cgst', t.cgst, 0);
ok('inter total', t.total, 1888);
ok('inter known', t.known, true);
ok('inter sameState', t.sameState, false);

/* Every line is taxed on its own rate, then the lines are added. */
t = quote.totals(q([line(1, 100, 5), line(1, 100, 18)]));
ok('two rates taxable', t.taxable, 200);
ok('two rates cgst', t.cgst, 11.5);
ok('two rates sgst', t.sgst, 11.5);
ok('two rates total', t.total, 223);

/* Cess is added on top of the GST. */
t = quote.totals(q([line(1, 1000, 18, 12)]));
ok('cess', t.cess, 120);
ok('cess total tax', t.totalTax, 300);
ok('cess total', t.total, 1300);

/* A fractional quantity must still add up. */
t = quote.totals(q([line(2.5, 99.99, 18)]));
ok('fractional taxable', t.taxable, 249.98);
ok('fractional cgst', t.cgst, 22.5);
ok('fractional total', t.total, 294.98);
ok('fractional invariant', ui.round2(t.total), ui.round2(t.taxable + t.totalTax));

/* Zero rate. */
t = quote.totals(q([line(3, 50, 0)]));
ok('nil rated total', t.total, 150);
ok('nil rated tax', t.totalTax, 0);

/* No place of supply: the app must refuse to guess. */
t = quote.totals(q([line(10, 160, 18)], ''));
ok('unknown place: not known', t.known, false);
ok('unknown place: no tax', t.totalTax, 0);
ok('unknown place: total is taxable', t.total, 1600);
ok('unknown place: no cgst', t.cgst, 0);
ok('unknown place: no igst', t.igst, 0);

/* No seller state either. */
const keptState = S.state;
S.state = '';
t = quote.totals(q([line(10, 160, 18)]));
ok('no seller state: not known', t.known, false);
ok('no seller state: no tax', t.totalTax, 0);
S.state = keptState;

/* Empty lines make no money. */
t = quote.totals(q([line('', '', 18)]));
ok('empty line total', t.total, 0);

/* ---------- buyer state ---------- */
ok('state from GSTIN', quote.buyerStateCode({ gstin: '27AAAAA0000A1Z2', state: '24' }), '27');
ok('state from GSTIN lower', quote.buyerStateCode({ gstin: '27aaaaa0000a1z2' }), '27');
ok('state falls back to the state box', quote.buyerStateCode({ gstin: '', state: '29' }), '29');
ok('state from a broken GSTIN', quote.buyerStateCode({ gstin: '99', state: '29' }), '29');
ok('state from nothing', quote.buyerStateCode({}), '');
ok('state from no buyer', quote.buyerStateCode(null), '');

/* ---------- validity ---------- */
const today = ui.todayISO();
const past = quote.addDays(today, -3);
const soon = quote.addDays(today, 4);
ok('expired draft', quote.isExpired({ validUntil: past, status: 'Draft' }), true);
ok('expired but accepted', quote.isExpired({ validUntil: past, status: 'Accepted' }), false);
ok('expired but declined', quote.isExpired({ validUntil: past, status: 'Declined' }), false);
ok('not expired', quote.isExpired({ validUntil: soon, status: 'Sent' }), false);
ok('expires today', quote.isExpired({ validUntil: today, status: 'Sent' }), false);
ok('no date is not expired', quote.isExpired({ validUntil: '', status: 'Sent' }), false);
ok('words: ran out', quote.validWords({ validUntil: quote.addDays(today, -1) }),
  'Ran out 1 day ago');
ok('words: ran out plural', quote.validWords({ validUntil: quote.addDays(today, -5) }),
  'Ran out 5 days ago');
ok('words: today', quote.validWords({ validUntil: today }), 'Last day today');
ok('words: tomorrow', quote.validWords({ validUntil: quote.addDays(today, 1) }),
  'Valid until tomorrow');
ok('words: days', quote.validWords({ validUntil: quote.addDays(today, 6) }),
  'Valid for 6 more days');
ok('words: no date', quote.validWords({ validUntil: '' }), '');

/* ---------- clean ---------- */
const messy = {
  number: 'QTN-009', date: '2026-13-45', validUntil: 'nonsense',
  placeOfSupply: '27', status: 'Whatever',
  lines: [], notes: null,
  buyer: { company: 'Patel Traders', city: 'Surat' }
};
const c = quote.clean(messy);
ok('clean fixes the date', c.date, today);
ok('clean fixes validUntil', c.validUntil, quote.addDays(today, 15));
ok('clean fixes the status', c.status, 'Draft');
ok('clean keeps the number', c.number, 'QTN-009');
ok('clean keeps the buyer name', c.buyer.company, 'Patel Traders');
ok('clean fills a missing buyer field', c.buyer.gstin, '');
ok('clean gives one blank line', c.lines.length, 1);
ok('clean notes becomes empty text', c.notes, '');
ok('clean keeps the place', c.placeOfSupply, '27');

/* An old quotation with no place of supply falls back to your own state. */
ok('clean fills the place', quote.clean({ number: 'X' }).placeOfSupply, '24');

/* Long text is cut, so one bad field cannot fill the storage. */
ok('clean cuts a long name', quote.clean({ buyer: { company: 'x'.repeat(500) } }).buyer.company.length, 200);
ok('clean cuts long notes', quote.clean({ notes: 'x'.repeat(5000) }).notes.length, 1000);
ok('clean keeps line rates as text',
  quote.clean({ lines: [{ name: 'a', qty: '2', rate: '160', gstRate: '18' }] }).lines[0].rate, '160');
ok('clean gives a line a default GST rate',
  quote.clean({ lines: [{ name: 'a' }] }).lines[0].gstRate, '18');
ok('clean gives a line a default qty',
  quote.clean({ lines: [{ name: 'a' }] }).lines[0].qty, '1');

/* A saved quotation must round-trip without losing anything. */
const full = q([line(10, 160, 18)]);
full.buyer.company = 'Patel Traders';
full.buyer.gstin = '27AAAAA0000A1Z2';
full.notes = 'Freight extra.';
const round = quote.clean(JSON.parse(JSON.stringify(full)));
ok('round trip buyer', round.buyer.company, 'Patel Traders');
ok('round trip gstin', round.buyer.gstin, '27AAAAA0000A1Z2');
ok('round trip notes', round.notes, 'Freight extra.');
ok('round trip total', quote.totals(round).total, 1888);
ok('round trip line name', round.lines[0].name, 'x');

/* ---------- sameStateFor ---------- */
ok('sameStateFor yes', quote.sameStateFor({ placeOfSupply: '24' }), true);
ok('sameStateFor no', quote.sameStateFor({ placeOfSupply: '27' }), false);
ok('sameStateFor blank', quote.sameStateFor({ placeOfSupply: '' }), false);

/* ---------- the status list ---------- */
ok('statuses', quote.STATUSES, ['Draft', 'Sent', 'Accepted', 'Declined']);
ok('every status survives clean',
  quote.STATUSES.map(s => quote.clean({ status: s }).status), quote.STATUSES);

console.log(pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
