/* ============================================================
   invoice.js — tests for the invoice maths, dates and payments.

   No browser. Run it with:   node tests/invoice.js
   ============================================================ */
const fs = require('fs');
const vm = require('vm');
const path = require('path');

const JS = path.join(__dirname, '..', 'js');
const ctx = { window: {} };
vm.createContext(ctx);

for (const f of ['states.js', 'store.js', 'ui.js', 'csv.js', 'gst.js', 'buyers.js',
                 'pricing.js', 'quote.js', 'doc.js', 'invoice.js']) {
  vm.runInContext(fs.readFileSync(path.join(JS, f), 'utf8'), ctx, { filename: f });
}

const { ui, store, quotes: quote, invoices: inv } = ctx.window.App;

let pass = 0, fail = 0;
function ok(name, got, want) {
  const a = JSON.stringify(got), b = JSON.stringify(want);
  if (a === b) pass++;
  else { fail++; console.log('FAIL ' + name + '\n  got  ' + a + '\n  want ' + b); }
}

const S = store.settings();
S.state = '24';
S.companyName = 'Test Co';
S.invoicePrefix = 'INV';
S.nextInvoice = 1;

const today = ui.todayISO();

/* ---------- numbering ---------- */
ok('nextNumber 1', inv.nextNumber(), 'INV-001');
S.nextInvoice = 7;  ok('nextNumber 7', inv.nextNumber(), 'INV-007');
S.nextInvoice = 42; ok('nextNumber 42', inv.nextNumber(), 'INV-042');
S.nextInvoice = 1;
S.invoicePrefix = 'TAX'; ok('nextNumber other prefix', inv.nextNumber(), 'TAX-001');
S.invoicePrefix = '';    ok('nextNumber empty prefix falls back', inv.nextNumber(), 'INV-001');
S.invoicePrefix = 'INV';

ok('freeNumber when free', inv.freeNumber('INV-001', []), 'INV-001');
ok('freeNumber taken', inv.freeNumber('INV-001', [{ id: 'a', number: 'INV-001' }]), 'INV-002');
ok('freeNumber ignores itself',
  inv.freeNumber('INV-001', [{ id: 'a', number: 'INV-001' }], 'a'), 'INV-001');
ok('freeNumber case blind',
  inv.freeNumber('inv-001', [{ id: 'a', number: 'INV-001' }]), 'inv-002');
ok('freeNumber blank input',
  inv.freeNumber('', [{ id: 'a', number: 'INV-001' }]), 'INV-002');

/* Quotations and invoices number themselves the same way. */
ok('same rule as quotations', typeof quote.freeNumber, 'function');

/* ---------- blank ---------- */
const b = inv.blank();
ok('blank number', b.number, 'INV-001');
ok('blank date', b.date, today);
ok('blank due date is 30 days on', b.dueDate, inv.addDays(today, 30));
ok('blank status', b.status, 'Draft');
ok('blank one line', b.lines.length, 1);
ok('blank no payments', b.paid, []);
ok('blank place from settings', b.placeOfSupply, '24');
ok('blank id', b.id, '');
ok('blank buyer shape', Object.keys(b.buyer).sort().join(','),
  'address1,address2,city,company,contact,email,gstin,phone,pincode,state');
ok('blank has no quote link', b.quoteId + b.quoteNumber, '');

/* ---------- fromQuote ---------- */
const q = quote.blank();
q.id = 'q1';
q.number = 'QTN-004';
q.buyerId = 'b1';
q.buyer.company = 'Patel Traders';
q.buyer.gstin = '27AAAAA0000A1Z2';
q.buyer.city = 'Surat';
q.placeOfSupply = '27';
q.termsPayment = '50% advance';
q.notes = 'Freight extra.';
q.lines = [{ name: 'Bedsheet', hsn: '6302', unit: 'piece',
             qty: '10', rate: '160', gstRate: '18', cessRate: '' }];

const made = inv.fromQuote(q);
ok('fromQuote links the quotation', made.quoteId, 'q1');
ok('fromQuote keeps the quote number', made.quoteNumber, 'QTN-004');
ok('fromQuote copies the buyer', made.buyer.company, 'Patel Traders');
ok('fromQuote copies the GSTIN', made.buyer.gstin, '27AAAAA0000A1Z2');
ok('fromQuote copies the place of supply', made.placeOfSupply, '27');
ok('fromQuote copies the terms', made.termsPayment, '50% advance');
ok('fromQuote copies the notes', made.notes, 'Freight extra.');
ok('fromQuote copies the line', made.lines[0].name, 'Bedsheet');
ok('fromQuote copies the line rate', made.lines[0].rate, '160');
ok('fromQuote has one line', made.lines.length, 1);
ok('fromQuote starts a draft', made.status, 'Draft');
ok('fromQuote has no payments', made.paid, []);
ok('fromQuote has no id yet', made.id, '');
ok('fromQuote takes its own number', made.number, 'INV-001');
ok('fromQuote tax matches the quotation',
  inv.totals(made).total, quote.totals(q).total);

/* The buyer is copied, not linked: changing the quotation afterwards
   must not change the invoice. */
q.buyer.company = 'Someone Else';
ok('fromQuote is a copy, not a link', made.buyer.company, 'Patel Traders');

/* A quotation with no lines still gives a usable invoice. */
ok('fromQuote with no lines gives one blank line',
  inv.fromQuote({ number: 'QTN-001', lines: [] }).lines.length, 1);

/* ---------- totals delegate to the quotation rule ---------- */
const one = inv.blank();
one.placeOfSupply = '24';
one.lines = [{ name: 'x', hsn: '', unit: '', qty: '10', rate: '160', gstRate: '18', cessRate: '' }];
let t = inv.totals(one);
ok('intra taxable', t.taxable, 1600);
ok('intra cgst', t.cgst, 144);
ok('intra sgst', t.sgst, 144);
ok('intra total', t.total, 1888);
ok('intra known', t.known, true);

const across = inv.blank();
across.placeOfSupply = '27';
across.lines = one.lines;
t = inv.totals(across);
ok('inter igst', t.igst, 288);
ok('inter total', t.total, 1888);

const nowhere = inv.blank();
nowhere.placeOfSupply = '';
nowhere.lines = one.lines;
t = inv.totals(nowhere);
ok('no place: not known', t.known, false);
ok('no place: no tax', t.totalTax, 0);
ok('no place: total is taxable', t.total, 1600);

/* ---------- payments ---------- */
function billed(amount) {
  const out = inv.blank();
  out.id = 'i1';
  out.placeOfSupply = '24';
  out.lines = [{ name: 'x', hsn: '', unit: '', qty: '1', rate: String(amount),
                 gstRate: '0', cessRate: '' }];
  return out;
}

let bill = billed(1000);
ok('paidTotal with nothing', inv.paidTotal(bill), 0);
ok('outstanding with nothing', inv.outstanding(bill), 1000);
ok('overpaid with nothing', inv.overpaid(bill), 0);
ok('payState unpaid', inv.payState(bill), 'Unpaid');

bill.paid = [{ on: today, amount: 400, mode: 'UPI', note: '' }];
ok('paidTotal part', inv.paidTotal(bill), 400);
ok('outstanding part', inv.outstanding(bill), 600);
ok('payState part', inv.payState(bill), 'Part paid');

bill.paid = [{ on: today, amount: 400, mode: 'UPI', note: '' },
             { on: today, amount: 600, mode: 'Cash', note: '' }];
ok('paidTotal full', inv.paidTotal(bill), 1000);
ok('outstanding full', inv.outstanding(bill), 0);
ok('payState paid', inv.payState(bill), 'Paid');
ok('overpaid full', inv.overpaid(bill), 0);

bill.paid = [{ on: today, amount: 1200, mode: 'Cash', note: '' }];
ok('outstanding never below zero', inv.outstanding(bill), 0);
ok('overpaid is shown', inv.overpaid(bill), 200);
ok('payState overpaid still reads Paid', inv.payState(bill), 'Paid');

/* A one-paise shortfall must not read as paid. */
bill.paid = [{ on: today, amount: 999.99, mode: 'Cash', note: '' }];
ok('one paise short is part paid', inv.payState(bill), 'Part paid');

/* A payment of nothing is not a payment. */
bill.paid = [{ on: today, amount: 0, mode: 'Cash', note: '' }];
ok('zero payment is unpaid', inv.payState(bill), 'Unpaid');
ok('zero payment adds nothing', inv.paidTotal(bill), 0);

/* A payment with letters in the amount adds nothing. */
bill.paid = [{ on: today, amount: 'abc', mode: 'Cash', note: '' }];
ok('junk payment is unpaid', inv.payState(bill), 'Unpaid');

/* ---------- clean ---------- */
const messy = inv.clean({
  number: 'INV-009', date: '2026-13-45', dueDate: 'nonsense',
  placeOfSupply: '27', status: 'Whatever', lines: [], notes: null,
  buyer: { company: 'Patel Traders' },
  paid: [
    { on: '2026-12-01', amount: 500, mode: 'UPI', note: 'ref 1' },
    { on: '2026-12-02', amount: 0 },
    { on: '2026-12-03', amount: 'abc' },
    { on: 'nonsense', amount: 100, mode: 'Cash' }
  ]
});
ok('clean fixes the date', messy.date, today);
ok('clean fixes the due date', messy.dueDate, inv.addDays(today, 30));
ok('clean fixes the status', messy.status, 'Draft');
ok('clean keeps the number', messy.number, 'INV-009');
ok('clean keeps the buyer name', messy.buyer.company, 'Patel Traders');
ok('clean fills a missing buyer field', messy.buyer.gstin, '');
ok('clean gives one blank line', messy.lines.length, 1);
ok('clean notes becomes empty text', messy.notes, '');
ok('clean drops empty payments', messy.paid.length, 2);
ok('clean keeps the good payment', messy.paid[0].amount, 500);
ok('clean keeps the good payment date', messy.paid[0].on, '2026-12-01');
ok('clean fixes a bad payment date', messy.paid[1].on, today);
ok('clean keeps the place', messy.placeOfSupply, '27');
ok('clean fills the place', inv.clean({ number: 'X' }).placeOfSupply, '24');
ok('clean cuts a long name',
  inv.clean({ buyer: { company: 'x'.repeat(500) } }).buyer.company.length, 200);
ok('clean cuts long notes', inv.clean({ notes: 'x'.repeat(5000) }).notes.length, 1000);
ok('clean rounds a payment', inv.clean({ paid: [{ amount: 100.005 }] }).paid[0].amount, 100.01);
ok('clean keeps the quote link', inv.clean({ quoteId: 'q9', quoteNumber: 'QTN-009' }).quoteId, 'q9');

/* A saved invoice must round-trip without losing anything. */
const round = inv.clean(JSON.parse(JSON.stringify(billed(1888))));
ok('round trip total', inv.totals(round).total, 1888);
ok('round trip line name', round.lines[0].name, 'x');

/* ---------- overdue ---------- */
const late = inv.blank();
late.placeOfSupply = '24';
late.lines = one.lines;
late.status = 'Issued';
late.dueDate = inv.addDays(today, -5);
ok('issued and late is overdue', inv.isOverdue(late), true);
ok('due words for a late invoice', inv.dueWords(late), 'Was due 5 days ago');

late.paid = [{ on: today, amount: 1888, mode: 'Cash', note: '' }];
ok('paid invoice is not overdue', inv.isOverdue(late), false);
ok('due words when paid', inv.dueWords(late), 'Nothing left to pay');

late.paid = [];
late.dueDate = today;
ok('due today is not overdue', inv.isOverdue(late), false);
ok('due words today', inv.dueWords(late), 'Due today');

late.dueDate = inv.addDays(today, 1);
ok('due words tomorrow', inv.dueWords(late), 'Due tomorrow');
late.dueDate = inv.addDays(today, 9);
ok('due words in days', inv.dueWords(late), 'Due in 9 days');

/* A draft is never overdue, even with a late due date. */
late.status = 'Draft';
late.dueDate = inv.addDays(today, -5);
ok('draft is not overdue', inv.isOverdue(late), false);

late.status = 'Cancelled';
ok('cancelled is not overdue', inv.isOverdue(late), false);
ok('due words when cancelled', inv.dueWords(late), 'Cancelled');

/* ---------- the number lock ---------- */
ok('a new invoice is not locked', inv.numberLocked({ id: '', status: 'Draft' }), false);
ok('a saved draft is not locked', inv.numberLocked({ id: 'i1', status: 'Draft' }), false);
ok('an issued invoice is locked', inv.numberLocked({ id: 'i1', status: 'Issued' }), true);
ok('a cancelled invoice is locked', inv.numberLocked({ id: 'i1', status: 'Cancelled' }), true);
ok('an unsaved issued invoice is not locked', inv.numberLocked({ id: '', status: 'Issued' }), false);

/* ---------- summary ---------- */
const keep = store.get().invoices.slice();
store.get().invoices.length = 0;

let s = inv.summary();
ok('summary on nothing', s, { count: 0, drafts: 0, issued: 0, billed: 0, paid: 0, outstanding: 0, overdue: 0 });

function push(amount, status, paidAmount, dueOffset) {
  const rec = billed(amount);
  rec.id = 'x' + store.get().invoices.length;
  rec.number = 'INV-10' + store.get().invoices.length;
  rec.status = status;
  rec.dueDate = inv.addDays(today, dueOffset === undefined ? 10 : dueOffset);
  if (paidAmount) rec.paid = [{ on: today, amount: paidAmount, mode: 'Cash', note: '' }];
  store.get().invoices.push(inv.clean(rec));
  return rec;
}

push(1000, 'Draft');
s = inv.summary();
ok('summary counts a draft', s.count, 1);
ok('summary draft is not billed', s.billed, 0);
ok('summary counts drafts', s.drafts, 1);
ok('summary counts no issued', s.issued, 0);

push(2000, 'Issued');
push(3000, 'Issued', 1000);
push(500, 'Issued', 500);
push(900, 'Issued', 0, -3);
push(700, 'Cancelled');

s = inv.summary();
ok('summary count skips cancelled', s.count, 5);
ok('summary issued count', s.issued, 4);
ok('summary billed', s.billed, 6400);
ok('summary paid', s.paid, 1500);
ok('summary outstanding', s.outstanding, 4900);
ok('summary overdue count', s.overdue, 1);

store.get().invoices.length = 0;
for (const r of keep) store.get().invoices.push(r);

/* ---------- forQuote ---------- */
const keep2 = store.get().invoices.slice();
store.get().invoices.length = 0;
store.get().invoices.push(inv.clean({ id: 'i9', number: 'INV-009', quoteId: 'q9' }));

ok('forQuote finds it', inv.forQuote('q9').number, 'INV-009');
ok('forQuote with no match', inv.forQuote('q8'), null);
ok('forQuote with no id', inv.forQuote(''), null);
ok('forQuote ignores other invoices', inv.forQuote('nope'), null);

store.get().invoices.length = 0;
for (const r of keep2) store.get().invoices.push(r);

/* ---------- the fixed lists ---------- */
ok('statuses', inv.STATUSES, ['Draft', 'Issued', 'Cancelled']);
ok('every status survives clean',
  inv.STATUSES.map(x => inv.clean({ status: x }).status), inv.STATUSES);
ok('payment modes', inv.MODES, ['Bank transfer', 'UPI', 'Cash', 'Cheque', 'Card', 'Other']);

/* ---------- the document ---------- */
const docRec = inv.blank();
docRec.buyer.company = 'Patel Traders';
docRec.lines = [{ name: 'Bedsheet', hsn: '6302', unit: 'piece',
                  qty: '10', rate: '160', gstRate: '18', cessRate: '' }];
docRec.paid = [{ on: today, amount: 500, mode: 'UPI', note: 'ref 1' }];

const html = ctx.window.App.doc.build(docRec, {
  kind: 'TAX INVOICE',
  totals: inv.totals(docRec),
  meta: [['Date', 'x'], ['Due date', 'y']],
  extraTotals: [['Amount received', 'a'], ['Balance due', 'b']],
  wordsLabel: 'Total in words',
  afterWords: '<div id="probe">paid list</div>',
  banner: '<p id="banner">banner</p>',
  footer: ['small print']
});

ok('doc says TAX INVOICE', /TAX INVOICE/.test(html), true);
ok('doc shows the buyer', /Patel Traders/.test(html), true);
ok('doc shows the HSN', /6302/.test(html), true);
ok('doc shows the CGST row', /<th>CGST<\/th>/.test(html), true);
ok('doc shows the total in words', /Total in words: Rupees One Thousand Eight Hundred Eighty-Eight Only/.test(html), true);
ok('doc shows the balance row', /<th>Balance due<\/th>/.test(html), true);
ok('doc keeps the payments', /id="probe"/.test(html), true);
ok('doc keeps the banner', /id="banner"/.test(html), true);
ok('doc shows the small print', /small print/.test(html), true);
ok('doc has a signature block', /Authorised signatory/.test(html), true);

/* With no place of supply the document must not invent a tax row. */
const noTax = inv.blank();
noTax.placeOfSupply = '';
noTax.buyer.company = 'Patel Traders';
noTax.lines = docRec.lines;
const html2 = ctx.window.App.doc.build(noTax, { kind: 'TAX INVOICE', totals: inv.totals(noTax) });
ok('doc with no place has no tax row', /<th>(CGST|SGST|IGST)<\/th>/.test(html2), false);
ok('doc with no place has no total row', /<th>Total<\/th>/.test(html2), false);
ok('doc with no place says so', /Tax not worked out/.test(html2), true);

console.log(pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
