/* ============================================================
   report.js — tests for the CSV exports.

   No browser. Run it with:   node tests/report.js

   A CSV that opens in Excel and adds up is the whole point, so
   these checks are about the shape of the file: plain numbers,
   the tax in the right columns, and a file that reads back as
   exactly what was written.
   ============================================================ */
const fs = require('fs');
const vm = require('vm');
const path = require('path');

const JS = path.join(__dirname, '..', 'js');
const ctx = { window: {} };
vm.createContext(ctx);

for (const f of ['states.js', 'store.js', 'ui.js', 'csv.js', 'period.js', 'gst.js', 'buyers.js',
                 'pricing.js', 'quote.js', 'doc.js', 'invoice.js', 'report.js']) {
  vm.runInContext(fs.readFileSync(path.join(JS, f), 'utf8'), ctx, { filename: f });
}

const { ui, store, csv, invoices: inv, report } = ctx.window.App;

let pass = 0, fail = 0;
function ok(name, got, want) {
  const a = JSON.stringify(got), b = JSON.stringify(want);
  if (a === b) pass++;
  else { fail++; console.log('FAIL ' + name + '\n  got  ' + a + '\n  want ' + b); }
}

const S = store.settings();
S.state = '24';               /* the seller is in Gujarat */
S.companyName = 'Test Co';

const today = ui.todayISO();
const day = (n) => inv.addDays(today, n);

/* ---------- building an invoice ---------- */

let seq = 0;

function make(opts) {
  const row = inv.blank();
  row.id = opts.id || ('r' + (++seq));
  row.number = opts.number || ('INV-00' + seq);
  row.date = opts.date || today;
  row.dueDate = opts.dueDate || day(30);
  row.status = opts.status || 'Issued';
  row.placeOfSupply = opts.placeOfSupply || '24';
  row.buyer.company = opts.company || 'Patel Traders';
  row.buyer.gstin = opts.gstin || '24AAAAA0000A1Z8';
  row.quoteNumber = opts.quoteNumber || '';
  row.notes = opts.notes || '';
  row.lines = opts.lines || [{ name: 'Cotton bedsheet', hsn: '6302', unit: 'piece',
                               qty: '1', rate: '1000', gstRate: '18', cessRate: '' }];
  row.paid = opts.paid || [];
  return inv.clean(row);
}

/* ---------- headings ---------- */

ok('invoice headings', report.invoiceTable([])[0], report.INVOICE_HEADINGS);
ok('invoice column count', report.INVOICE_HEADINGS.length, 20);
ok('line headings', report.lineTable([])[0], report.LINE_HEADINGS);
ok('payment headings', report.paymentTable([])[0], report.PAYMENT_HEADINGS);

/* Every money column says what it is, because the number itself
   carries no rupee sign. */
ok('the register names the tax columns',
  report.INVOICE_HEADINGS.includes('Taxable value') &&
  report.INVOICE_HEADINGS.includes('CGST') &&
  report.INVOICE_HEADINGS.includes('IGST') &&
  report.INVOICE_HEADINGS.includes('Invoice total') &&
  report.INVOICE_HEADINGS.includes('Balance'), true);

/* An empty list still gives a file with its headings, not nothing. */
ok('an empty register is just the headings', report.invoiceTable([]).length, 1);
ok('count of nothing', report.count('invoices', []), 0);
ok('an unknown kind builds nothing', report.build('nonsense', []), []);

/* ---------- the money is plain ---------- */

const local = make({ id: 'a', number: 'INV-001' });
const row = report.invoiceTable([local])[1];

ok('a row is as wide as the headings', row.length, report.INVOICE_HEADINGS.length);
ok('no rupee sign anywhere', row.join('|').includes('₹'), false);
ok('no thousands comma in a money cell', row.join('|').includes('1,180'), false);
ok('taxable value', row[8], '1000.00');
ok('CGST', row[9], '90.00');
ok('SGST', row[10], '90.00');
ok('IGST is zero in one state', row[11], '0.00');
ok('invoice total', row[13], '1180.00');
ok('received', row[14], '0.00');
ok('balance', row[15], '1180.00');
ok('payment state', row[16], 'Unpaid');
ok('supply type', row[7], 'Intra-state (CGST + SGST)');
ok('place of supply reads as a place', row[6], '24 Gujarat');
ok('buyer GSTIN', row[5], '24AAAAA0000A1Z8');

/* A plain number, so a spreadsheet will total the column. */
ok('the amount is a number a spreadsheet can add',
  String(Number(row[13])), '1180');
ok('two decimal places always', /^\d+\.\d\d$/.test(row[13]), true);

/* ---------- across states ---------- */

const other = make({ id: 'b', number: 'INV-002', placeOfSupply: '27',
                     company: 'Mehta Brothers' });
const orow = report.invoiceTable([other])[1];
ok('IGST across states', orow[11], '180.00');
ok('no CGST across states', orow[9], '0.00');
ok('no SGST across states', orow[10], '0.00');
ok('supply type across states', orow[7], 'Inter-state (IGST)');

/* ---------- late, paid, cancelled, draft ---------- */

const late = make({ id: 'c', number: 'INV-003', dueDate: day(-5),
                    paid: [{ on: today, amount: 180, mode: 'UPI', note: '' }] });
const lrow = report.invoiceTable([late])[1];
ok('days late', lrow[17], '5');
ok('received after a part payment', lrow[14], '180.00');
ok('balance after a part payment', lrow[15], '1000.00');
ok('part paid', lrow[16], 'Part paid');

const soon = make({ id: 'd', number: 'INV-004', dueDate: day(9) });
ok('not late yet means no days late', report.invoiceTable([soon])[1][17], '');

const paid = make({ id: 'e', number: 'INV-005', dueDate: day(-40),
                    paid: [{ on: today, amount: 1180, mode: 'RTGS', note: '' }] });
const prow = report.invoiceTable([paid])[1];
ok('paid in full', prow[16], 'Paid');
ok('a paid invoice is not late, however old', prow[17], '');
ok('nothing left to pay', prow[15], '0.00');

/* A cancelled invoice is a real document with a used number, so it
   belongs in the register — but it is not money owed. */
const dead = make({ id: 'f', number: 'INV-006', status: 'Cancelled', dueDate: day(-90) });
const drow = report.invoiceTable([dead])[1];
ok('cancelled is in the register', drow[3], 'Cancelled');
ok('cancelled has no payment state', drow[16], '');
ok('cancelled is not counted as late', drow[17], '');

const draft = make({ id: 'g', number: 'INV-007', status: 'Draft', dueDate: day(-3) });
ok('a draft is not late', report.invoiceTable([draft])[1][17], '');

/* ---------- one row per line ---------- */

const two = make({ id: 'h', number: 'INV-008', lines: [
  { name: 'Cotton bedsheet', hsn: '6302', unit: 'piece', qty: '10', rate: '160',
    gstRate: '18', cessRate: '' },
  { name: 'Pillow cover', hsn: '6304', unit: 'piece', qty: '20', rate: '50',
    gstRate: '12', cessRate: '' }
] });

const lines = report.lineTable([two]);
ok('headings plus two lines', lines.length, 3);
ok('line number', [lines[1][5], lines[2][5]], ['1', '2']);
ok('the first product', lines[1][6], 'Cotton bedsheet');
ok('the first HSN', lines[1][7], '6302');
ok('the first quantity', lines[1][9], '10');
ok('the first taxable value', lines[1][11], '1600.00');
ok('the first GST rate', lines[1][12], '18');
ok('the first CGST', lines[1][13], '144.00');
ok('the first line total', lines[1][16], '1888.00');
ok('the second GST rate', lines[2][12], '12');
ok('the second CGST', lines[2][13], '60.00');
ok('the second line total', lines[2][16], '1120.00');

/* The line totals must add up to the invoice total. */
const whole = report.invoiceTable([two])[1];
ok('the lines add up to the invoice',
  ui.round2(Number(lines[1][16]) + Number(lines[2][16])), Number(whole[13]));

/* ---------- one row per payment ---------- */

const part = make({ id: 'i', number: 'INV-009', company: 'Gupta Store', paid: [
  { on: day(-10), amount: 500, mode: 'NEFT', note: 'advance' },
  { on: today, amount: 300, mode: 'UPI', note: '' }
] });

const pays = report.paymentTable([part]);
ok('headings plus two payments', pays.length, 3);
ok('the payment date', pays[1][3], day(-10));
ok('the payment amount', pays[1][4], '500.00');
ok('how it came', pays[1][5], 'NEFT');
ok('the note', pays[1][6], 'advance');
ok('the second payment', pays[2][4], '300.00');
ok('the invoice number on every payment row', [pays[1][0], pays[2][0]], ['INV-009', 'INV-009']);
ok('the buyer on every payment row', pays[2][2], 'Gupta Store');
ok('an invoice with no payments adds no rows', report.paymentTable([local]).length, 1);

/* ---------- counting ---------- */

const all = [local, other, late, paid, two, part];
ok('count invoices', report.count('invoices', all), 6);
ok('count lines', report.count('lines', all), 7);
ok('count payments', report.count('payments', all), 4);

/* ---------- the file reads back as what was written ---------- */

const tricky = make({ id: 'j', number: 'INV-010',
                      company: 'Sharma, Sons & "Co"',
                      notes: 'First line\nSecond line' });

for (const kind of ['invoices', 'lines', 'payments']) {
  const table = report.build(kind, [tricky, part]);
  const text = '﻿' + csv.write(table);          /* as the download writes it */
  ok('the ' + kind + ' file reads back exactly', csv.parse(text), table);
}

/* A comma, a quote mark and a line break all survive the round trip. */
const back = csv.parse('﻿' + csv.write(report.invoiceTable([tricky])));
ok('a comma in a name survives', back[1][4], 'Sharma, Sons & "Co"');
ok('a line break in a note survives', back[1][19], 'First line\nSecond line');

/* ---------- the file name ---------- */

ok('the invoice file name', report.fileName('invoices'),
  'tradedesk-invoices-' + today + '.csv');
ok('the lines file name', report.fileName('lines'),
  'tradedesk-invoice-lines-' + today + '.csv');
ok('the payments file name', report.fileName('payments'),
  'tradedesk-payments-' + today + '.csv');
ok('an unknown kind still gets a name', report.fileName('nonsense').includes('.csv'), true);

/* ---------- what to call a row ---------- */

ok('what one invoice is called', report.what('invoices'), 'invoice');
ok('what one line is called', report.what('lines'), 'invoice line');
ok('what one payment is called', report.what('payments'), 'payment');

console.log(pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
