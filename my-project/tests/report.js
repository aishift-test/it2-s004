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
ok('what one month is called', report.what('summary'), 'month');

/* ============================================================
   The date range
   ============================================================ */

const per = ctx.window.App.period;

const allTime = per.range('all', today);
const fy = per.range('fy', today);
const lastFy = per.range('lastFy', today);

/* Dates built from the financial year itself, so these checks mean
   the same thing in April as they do in December. */
const early = inv.addDays(fy.from, 3);       /* a few days into this year */
const before = inv.addDays(fy.from, -10);    /* ten days before it began */

/* ---------- the register follows the invoice date ---------- */

const inYear = make({ id: 'y1', number: 'INV-101', date: early });
const outYear = make({ id: 'y2', number: 'INV-102', date: before });

ok('an invoice in the year is in the year', report.invoiceTable([inYear], fy).length, 2);
ok('an invoice before it is not', report.invoiceTable([outYear], fy).length, 1);
ok('and it is in last year', report.invoiceTable([outYear], lastFy).length, 2);
ok('the lines follow the same rule', report.lineTable([outYear], fy).length, 1);
ok('all time keeps everything',
  report.invoiceTable([inYear, outYear], allTime).length, 3);
ok('the first and last day of the year are inside it',
  report.invoiceTable([make({ id: 'y3', number: 'INV-103', date: fy.from }),
                       make({ id: 'y4', number: 'INV-104', date: fy.to })], fy).length, 3);
ok('the day before it is outside',
  report.invoiceTable([make({ id: 'y5', number: 'INV-105',
                              date: inv.addDays(fy.from, -1) })], fy).length, 1);
ok('the day after it is outside',
  report.invoiceTable([make({ id: 'y6', number: 'INV-106',
                              date: inv.addDays(fy.to, 1) })], fy).length, 1);

/* ---------- the payments follow the day the money arrived ----------

   This is the rule that matters most. An invoice raised in March and
   paid in April is April's money, and a payment register that filed
   it under March would never match the bank. */

const oldInvoicePaidNow = make({
  id: 'y7', number: 'INV-107', date: before,
  paid: [{ on: early, amount: 400, mode: 'NEFT', note: '' }]
});

ok('the invoice is not in this year', report.invoiceTable([oldInvoicePaidNow], fy).length, 1);
ok('but the payment is', report.paymentTable([oldInvoicePaidNow], fy).length, 2);
ok('and the payment keeps its invoice number',
  report.paymentTable([oldInvoicePaidNow], fy)[1][0], 'INV-107');
ok('a payment from before this year is not in it',
  report.paymentTable([oldInvoicePaidNow], lastFy).length, 1);
ok('all time holds the payment', report.paymentTable([oldInvoicePaidNow], allTime).length, 2);

/* ---------- counting what a range holds ---------- */

ok('counting invoices in the year', report.count('invoices', [inYear, outYear], fy), 1);
ok('counting them in all time', report.count('invoices', [inYear, outYear], allTime), 2);
ok('counting a payment by its own date',
  report.count('payments', [oldInvoicePaidNow], fy), 1);

/* ---------- the file name says which range ---------- */

ok('the register file name for all time', report.fileName('invoices', allTime),
  'tradedesk-invoices-' + today + '.csv');
ok('the register file name for this year', report.fileName('invoices', fy),
  'tradedesk-invoices-' + today + '-fy-' + fy.from.slice(0, 4) + '-' + fy.to.slice(2, 4) + '.csv');
ok('the summary file name', report.fileName('summary', fy),
  'tradedesk-monthly-summary-' + today + '-fy-' + fy.from.slice(0, 4) + '-' +
  fy.to.slice(2, 4) + '.csv');
ok('the month goes in the name too',
  report.fileName('payments', per.range('month', today)),
  'tradedesk-payments-' + today + '-' + today.slice(0, 7) + '.csv');

/* ============================================================
   The monthly summary
   ============================================================ */

ok('summary headings', report.summaryTable([], allTime)[0], report.SUMMARY_HEADINGS);
ok('summary column count', report.SUMMARY_HEADINGS.length, 12);
ok('the summary names the money columns',
  report.SUMMARY_HEADINGS.includes('Invoiced total') &&
  report.SUMMARY_HEADINGS.includes('Payments received') &&
  report.SUMMARY_HEADINGS.includes('Still open') &&
  report.SUMMARY_HEADINGS.includes('Late'), true);

/* A financial year summary lists all twelve months, even the empty
   ones: a year with April missing looks like a mistake. */
const year = report.summaryTable([inYear], fy);
ok('a year has twelve rows', year.length, 13);
ok('starting in April', year[1][0], fy.from.slice(0, 7));
ok('and ending in March', year[12][0], fy.to.slice(0, 7));
ok('an empty month is still a row', year[6][2], '0');
ok('and its money is zero', year[6][8], '0.00');

/* One month in, one month out. */
const monthNow = per.range('month', today);
ok('a month has one row', report.summaryTable([inYear], monthNow).length,
  per.monthOf(early) === per.monthOf(today) ? 2 : 1);

/* ---------- what a month row adds up ---------- */

const billed = make({
  id: 'm1', number: 'INV-201', date: early,
  lines: [{ name: 'Cotton bedsheet', hsn: '6302', unit: 'piece', qty: '1',
            rate: '1000', gstRate: '18', cessRate: '' }],
  paid: [{ on: early, amount: 500, mode: 'UPI', note: '' }]
});

const lateInv = make({
  id: 'm2', number: 'INV-202', date: early, dueDate: day(-10),
  lines: [{ name: 'Pillow cover', hsn: '6304', unit: 'piece', qty: '2',
            rate: '1000', gstRate: '18', cessRate: '' }]
});

const outside = make({ id: 'm3', number: 'INV-203', date: before });

function rowFor(table, key) {
  for (let i = 1; i < table.length; i++) if (table[i][0] === key) return table[i];
  return null;
}

const table = report.summaryTable([billed, lateInv, outside], fy);
const mRow = rowFor(table, per.monthOf(early));

ok('the month is written the sortable way', mRow[0], per.monthOf(early));
ok('and the readable way', mRow[1], per.monthLabel(per.monthOf(early)));
ok('two invoices raised', mRow[2], '2');
ok('the taxable value of both', mRow[3], '3000.00');
ok('the CGST of both', mRow[4], '270.00');
ok('the SGST of both', mRow[5], '270.00');
ok('no IGST inside one state', mRow[6], '0.00');
ok('the invoiced total of both', mRow[8], '3540.00');
ok('the money that came in that month', mRow[9], '500.00');
ok('what is still open on that month', mRow[10], '3040.00');
ok('and how much of it is late', mRow[11], '2360.00');

/* An invoice from before the year is in no month of it. */
ok('an invoice from before the year is not in it', rowFor(table, per.monthOf(before)), null);
/* All time is the other way round: it lists the months that happened
   and nothing else, so it is shorter than a year of twelve. */
ok('all time lists only the months that happened',
  report.summaryTable([billed, lateInv, outside], allTime).length, 3);
ok('and one of them is the month before the year',
  rowFor(report.summaryTable([billed, lateInv, outside], allTime),
         per.monthOf(before)) !== null, true);

/* ---------- the summary is plain numbers too ---------- */

const moneyCells = mRow.slice(3);
ok('every summary money cell is a plain number',
  moneyCells.every(v => /^\d+\.\d\d$/.test(v)), true);
ok('and none of them carries a rupee sign', mRow.join('|').includes('₹'), false);

/* ---------- cancelled and draft ---------- */

const deadInv = make({ id: 'm4', number: 'INV-204', date: early, status: 'Cancelled',
                    paid: [{ on: early, amount: 900, mode: 'Cash', note: '' }] });
const draftInv = make({ id: 'm5', number: 'INV-205', date: early, status: 'Draft' });

const without = report.summaryTable([deadInv, draftInv], fy);
ok('a year of only a cancelled invoice and a draft has no rows',
  without.length, 1);
ok('so there is nothing to export',
  report.count('summary', [deadInv, draftInv], fy), 0);
ok('but a real invoice makes the file', report.count('summary', [billed], fy), 12);

const withDead = rowFor(report.summaryTable([billed, deadInv, draftInv], fy), per.monthOf(early));
ok('a cancelled invoice is not billed', withDead[2], '1');
ok('and its money is not counted', withDead[9], '500.00');

/* ---------- all time lists the months that happened ---------- */

const spread = report.summaryTable([billed, outside], allTime);
const keys = spread.slice(1).map(r => r[0]);
ok('all time has a row for the month that was billed',
  keys.includes(per.monthOf(early)), true);
ok('and one for the month before the year',
  keys.includes(per.monthOf(before)), true);
ok('no month appears twice', new Set(keys).size, keys.length);
ok('the months run oldest first', keys.slice().sort().join(' '), keys.join(' '));
ok('nothing at all means no rows', report.summaryTable([], allTime).length, 1);
ok('and no file', report.count('summary', [], allTime), 0);

/* The whole summary reads back as what was written. */
for (const kind of ['summary']) {
  const built = report.build(kind, [billed, lateInv, outside], fy);
  ok('the ' + kind + ' file reads back exactly',
    csv.parse('﻿' + csv.write(built)), built);
}

console.log(pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
