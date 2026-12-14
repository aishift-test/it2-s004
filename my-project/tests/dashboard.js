/* ============================================================
   dashboard.js — tests for the numbers on the dashboard.

   No browser. Run it with:   node tests/dashboard.js

   The dashboard is the one page that adds numbers up, so these
   checks are about the adding up: which invoices count, which
   payments count, and what comes first in the chase list.
   ============================================================ */
const fs = require('fs');
const vm = require('vm');
const path = require('path');

const JS = path.join(__dirname, '..', 'js');
const ctx = { window: {} };
vm.createContext(ctx);

for (const f of ['states.js', 'store.js', 'ui.js', 'csv.js', 'period.js', 'gst.js', 'buyers.js',
                 'pricing.js', 'quote.js', 'doc.js', 'invoice.js', 'dashboard.js']) {
  vm.runInContext(fs.readFileSync(path.join(JS, f), 'utf8'), ctx, { filename: f });
}

const { ui, store, quotes: quote, invoices: inv, buyers: buy, dashboard: dash } = ctx.window.App;

let pass = 0, fail = 0;
function ok(name, got, want) {
  const a = JSON.stringify(got), b = JSON.stringify(want);
  if (a === b) pass++;
  else { fail++; console.log('FAIL ' + name + '\n  got  ' + a + '\n  want ' + b); }
}

const S = store.settings();
S.state = '24';
S.companyName = 'Test Co';

const today = ui.todayISO();
const day = (n) => inv.addDays(today, n);

/* A date `back` months ago, on the same day of the month. */
function monthsAgo(back) {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth() - back, 15);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-15';
}

/* ---------- building records ---------- */

let seq = 0;

/* One line at ₹1,000 + 18% GST, so every invoice totals ₹1,180.
   The tax split (CGST+SGST or IGST) changes, the total does not. */
function makeInvoice(opts) {
  const row = inv.blank();
  row.id = opts.id || ('inv' + (++seq));
  row.number = opts.number || ('INV-00' + seq);
  row.date = opts.date || today;
  row.dueDate = opts.dueDate || day(10);
  row.status = opts.status || 'Issued';
  row.buyer.company = opts.company || 'Patel Traders';
  row.lines = [{ name: 'Widget', hsn: '1234', unit: 'kg', qty: '1',
                 rate: '1000', gstRate: '18', cessRate: '' }];
  row.paid = opts.paid || [];
  store.add('invoices', row);
  return row;
}

function makeQuote(opts) {
  const row = quote.blank();
  row.id = opts.id || ('q' + (++seq));
  row.number = opts.number || ('QTN-00' + seq);
  row.date = opts.date || today;
  row.validUntil = opts.validUntil || day(15);
  row.status = opts.status || 'Sent';
  row.buyer.company = opts.company || 'Patel Traders';
  row.lines = [{ name: 'Widget', hsn: '1234', unit: 'kg', qty: '1',
                 rate: '1000', gstRate: '18', cessRate: '' }];
  store.add('quotes', row);
  return row;
}

function makeBuyer(opts) {
  const row = buy.blank();
  row.id = opts.id || ('b' + (++seq));
  row.company = opts.company || 'Patel Traders';
  row.status = opts.status || 'Contacted';
  row.followUp = opts.followUp || '';
  row.noteLog = opts.noteLog || [];
  store.add('buyers', row);
  return row;
}

/* ---------- nothing saved yet ---------- */

ok('empty picture billed', dash.picture().billed, 0);
ok('empty picture outstanding', dash.picture().outstanding, 0);
ok('empty chase list', dash.chase().length, 0);
ok('empty activity list', dash.activity().length, 0);
ok('empty money in', dash.moneyIn().total, 0);
ok('six months of bars', dash.moneyIn().months.length, 6);

/* ---------- seed ---------- */

/* A — issued, not due yet, with an old part payment. */
makeInvoice({ id: 'A', number: 'INV-001', dueDate: day(10),
              paid: [{ on: monthsAgo(8), amount: 500, mode: 'NEFT', note: '' }] });

/* B — issued, 5 days late, ₹180 of ₹1,180 paid. */
makeInvoice({ id: 'B', number: 'INV-002', dueDate: day(-5),
              paid: [{ on: today, amount: 180, mode: 'UPI', note: '' }] });

/* C — issued, 45 days late, nothing paid. */
makeInvoice({ id: 'C', number: 'INV-003', dueDate: day(-45) });

/* D — issued, 100 days late but fully paid, so nothing is owed. */
makeInvoice({ id: 'D', number: 'INV-004', dueDate: day(-100),
              paid: [{ on: today, amount: 1180, mode: 'RTGS', note: '' }] });

/* E — a draft. Not sent, so not billed. */
makeInvoice({ id: 'E', number: 'INV-005', status: 'Draft' });

/* F — cancelled. Not owed, not counted anywhere. */
makeInvoice({ id: 'F', number: 'INV-006', status: 'Cancelled', dueDate: day(-200) });

makeQuote({ id: 'Q1', number: 'QTN-001', status: 'Sent', validUntil: day(-3) });
makeQuote({ id: 'Q2', number: 'QTN-002', status: 'Sent', validUntil: day(10) });
makeQuote({ id: 'Q3', number: 'QTN-003', status: 'Draft', validUntil: day(-10) });
makeQuote({ id: 'Q4', number: 'QTN-004', status: 'Accepted', validUntil: day(-10) });

makeBuyer({ id: 'X', company: 'Sharma Mills', status: 'Contacted', followUp: day(-2) });
makeBuyer({ id: 'Y', company: 'Rao Exports', status: 'New Lead', followUp: today });
makeBuyer({ id: 'Z', company: 'Done Deal', status: 'Order Confirmed', followUp: day(-5) });
makeBuyer({ id: 'W', company: 'Later Co', status: 'Interested', followUp: day(3) });

/* ---------- what is still owed ---------- */

const p = dash.picture();
ok('issued count', p.issued, 4);
ok('drafts counted apart', p.drafts, 1);
ok('billed', p.billed, 4720);
ok('received', p.received, 1860);
ok('outstanding', p.outstanding, 2860);
ok('unpaid count', p.unpaid, 3);
ok('overdue amount', p.overdue, 2180);
ok('overdue count', p.overdueCount, 2);
ok('payments counted', p.payments, 3);

ok('bucket not yet due', p.buckets[0].amount, 680);
ok('bucket not yet due count', p.buckets[0].count, 1);
ok('bucket 1-30 late', p.buckets[1].amount, 1000);
ok('bucket 31-60 late', p.buckets[2].amount, 1180);
ok('bucket over 60 late', p.buckets[3].amount, 0);
ok('buckets add up to the outstanding',
  ui.round2(p.buckets.reduce((sum, b) => sum + b.amount, 0)), p.outstanding);

/* The cancelled invoice is not owed, even though it is long past due. */
ok('cancelled invoice is nowhere', dash.activity().filter(e => /INV-006/.test(e.text)).length, 0);

/* ---------- what came in ---------- */

const mi = dash.moneyIn();
ok('payments counted', mi.payments, 3);
ok('all payments totalled', mi.total, 1860);

const now = new Date();
const thisMonth = mi.months[mi.months.length - 1];
ok('last bar is this month',
  thisMonth.key, now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0'));
ok('this month total', thisMonth.total, 1360);
ok('this month payments', thisMonth.count, 2);
ok('highest bar', mi.highest, 1360);

/* The payment from eight months ago is in the total, but the bars
   only go back six months, so it must not be in any of them. */
ok('old payment is out of the bars',
  ui.round2(mi.months.reduce((sum, m) => sum + m.total, 0)), 1360);

/* ---------- who to chase today ---------- */

const chase = dash.chase();
ok('chase rows', chase.length, 5);
ok('most overdue first', chase.map(r => r.kind),
  ['Overdue invoice', 'Overdue invoice', 'Quotation expired', 'Follow-up', 'Follow-up']);
ok('most overdue first is the oldest', chase[0].id, 'C');
ok('then the five-day-late invoice', chase[1].id, 'B');
ok('late invoice amount', chase[1].amount, 1000);
ok('late invoice words', chase[1].sub, 'Invoice INV-002 · Was due 5 days ago');
ok('expired quotation', chase[2].id, 'Q1');
ok('expired quotation amount', chase[2].amount, 1180);
ok('follow-up overdue', chase[3].id, 'X');
ok('follow-up today', chase[4].id, 'Y');
ok('follow-up today badge', chase[4].cls, 'badge-today');

/* A quotation that is still in time, a draft, a closed buyer and a
   buyer whose date has not come are all left out. */
ok('nothing else is chased',
  chase.map(r => r.id).sort().join(','), 'B,C,Q1,X,Y');

/* Every row points at the page that can open it. */
ok('rows know their page', chase.map(r => r.page).sort().join(','),
  'buyers,buyers,invoices,invoices,quotes');

/* ---------- recent activity ---------- */

const feed = dash.activity();
ok('activity is newest first',
  feed.every((e, i) => i === 0 || feed[i - 1].on >= e.on), true);
ok('a draft quotation is not activity',
  feed.filter(e => /QTN-003/.test(e.text)).length, 0);
ok('a cancelled invoice is not activity',
  feed.filter(e => /INV-006/.test(e.text)).length, 0);
ok('payments are activity',
  feed.filter(e => /Payment received/.test(e.text)).length, 3);
ok('an issued invoice is activity',
  feed.filter(e => /INV-004 raised/.test(e.text)).length, 1);

/* A buyer note is activity too. */
makeBuyer({ id: 'N1', company: 'Note Co', status: 'Interested',
            noteLog: [{ id: 'n1', on: today, text: 'Asked for a better rate' }] });
const feed2 = dash.activity();
ok('a buyer note is activity',
  feed2.filter(e => /Note Co: Asked for a better rate/.test(e.text)).length, 1);
ok('the note is on top, dated today', feed2[0].on, today);

/* ---------- the page links ---------- */

/* The dashboard can open one record on another page. */
ok('invoices can be opened by id', typeof inv.openId, 'function');
ok('quotations can be opened by id', typeof quote.openId, 'function');
ok('buyers can be focused', typeof buy.focus, 'function');

console.log(pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
