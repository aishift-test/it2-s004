/* ============================================================
   browser-report.js — presses the export buttons in a real browser
   and reads the files that come out.

   Run it with:   node tests/browser-report.js
   It needs Playwright. Set QA_DIR if it is not in /tmp/qa.
   ============================================================ */
const fs = require('fs');
const path = require('path');
const QA = process.env.QA_DIR || '/tmp/qa';
const { chromium } = require(path.join(QA, 'node_modules', 'playwright'));

const PAGE = 'file://' + path.join(__dirname, '..', 'index.html');

let pass = 0, fail = 0;
function ok(name, got, want) {
  const a = JSON.stringify(got), b = JSON.stringify(want);
  if (a === b) pass++;
  else { fail++; console.log('FAIL ' + name + '\n  got  ' + a + '\n  want ' + b); }
}
function yes(name, got) { ok(name, !!got, true); }

const SEED = `(() => {
  const day = (n) => { const d = new Date(); d.setDate(d.getDate() + n);
    return new Date(d.getTime() - d.getTimezoneOffset()*60000).toISOString().slice(0,10); };
  const line = (name, hsn, qty, rate, gst) =>
    [{ name: name, hsn: hsn, unit: 'piece', qty: qty, rate: rate, gstRate: gst, cessRate: '' }];
  const buyer = (c, g) => ({ company: c, contact: '', email: '', phone: '', gstin: g,
                             address1: '', address2: '', city: 'Surat', state: '24', pincode: '395003' });
  localStorage.clear();
  localStorage.setItem('tradedesk.data.v1', JSON.stringify({
    version: 1,
    settings: { companyName: 'Sharma Textiles Pvt Ltd', addressLine1: '12 Ring Road',
      city: 'Ahmedabad', state: '24', pincode: '380001', gstin: '24AAAAA0000A1Z8',
      currency: 'INR', quotePrefix: 'QTN', invoicePrefix: 'INV', nextQuote: 9, nextInvoice: 9 },
    buyers: [], prices: [], market: [], activity: [], quotes: [],
    invoices: [
      { id:'A', number:'INV-001', date: day(-1), dueDate: day(10), status:'Issued',
        buyer: buyer('Patel Traders', '24AAAAA0000A1Z8'), placeOfSupply:'24',
        lines: line('Cotton bedsheet', '6302', '1', '1000', '18'),
        termsDelivery:'', termsPayment:'', notes:'', paid: [] },
      { id:'B', number:'INV-002', date: day(-35), dueDate: day(-5), status:'Issued',
        buyer: buyer('Gupta Store', '27AAAAA0000A1Z2'), placeOfSupply:'27',
        lines: line('Pillow cover', '6304', '2', '250', '12'),
        termsDelivery:'', termsPayment:'', notes:'', paid: [{ on: day(0), amount: 280, mode:'UPI', note:'' }] },
      { id:'C', number:'INV-003', date: day(-75), dueDate: day(-45), status:'Issued',
        buyer: buyer('Mehta Brothers', '24BBBBB0000B1Z9'), placeOfSupply:'24',
        lines: line('Cotton bedsheet', '6302', '5', '1000', '18'),
        termsDelivery:'', termsPayment:'', notes:'', paid: [] },
      { id:'D', number:'INV-004', date: day(-2), dueDate: day(28), status:'Draft',
        buyer: buyer('Patel Traders', '24AAAAA0000A1Z8'), placeOfSupply:'24',
        lines: line('Cotton bedsheet', '6302', '1', '1000', '18'),
        termsDelivery:'', termsPayment:'', notes:'', paid: [] }
    ]
  }));
})()`;

/* The app's own CSV reader, so the file is read back the way the
   app would read a list it was given. */
function parseCsv(page, text) {
  return page.evaluate((t) => window.App.csv.parse(t), text);
}

async function grab(page, selector) {
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.click(selector)
  ]);
  const file = await download.path();
  return { name: download.suggestedFilename(), text: fs.readFileSync(file, 'utf8') };
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });

  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

  await page.goto(PAGE);
  await page.evaluate(SEED);
  await page.reload();
  await page.waitForTimeout(350);

  await page.evaluate(() => { window.location.hash = '#/invoices'; });
  await page.waitForTimeout(300);

  /* ---------- the buttons are there ---------- */
  yes('the invoices page is showing', await page.isVisible('#page-invoices'));
  yes('there is an export row', await page.isVisible('.export-bar'));
  yes('an invoices button', await page.isVisible('#exportInvoices'));
  yes('a lines button', await page.isVisible('#exportLines'));
  yes('a payments button', await page.isVisible('#exportPayments'));

  /* The export row belongs to the list, so it is out of the way
     while a document is open. */
  await page.click('#invoiceRecords button[data-act="open"]');
  await page.waitForTimeout(300);
  yes('the export row hides while reading a document', await page.isHidden('.export-bar'));
  await page.click('#invoiceBack');
  await page.waitForTimeout(300);

  /* ---------- the invoice register ---------- */
  const reg = await grab(page, '#exportInvoices');
  const today = await page.evaluate(() => window.App.ui.todayISO());
  ok('the file is named for today', reg.name, 'tradedesk-invoices-' + today + '.csv');
  yes('the file starts with a byte-order mark for Excel', reg.text.charCodeAt(0) === 0xfeff);
  yes('and no rupee sign', !reg.text.includes('₹'));
  yes('and no thousands comma', !reg.text.includes('1,180'));

  const rows = await parseCsv(page, reg.text);
  ok('a heading row plus four invoices', rows.length, 5);
  ok('twenty columns', rows[0].length, 20);
  ok('the first heading', rows[0][0], 'Invoice number');
  ok('the tax columns are named', rows[0].slice(8, 17),
    ['Taxable value', 'CGST', 'SGST', 'IGST', 'Cess', 'Invoice total',
     'Received', 'Balance', 'Payment']);

  const byNumber = {};
  rows.slice(1).forEach(r => { byNumber[r[0]] = r; });

  /* INV-001: one state, ₹1,000 + 18%, nothing paid. */
  ok('INV-001 taxable', byNumber['INV-001'][8], '1000.00');
  ok('INV-001 is split CGST + SGST', [byNumber['INV-001'][9], byNumber['INV-001'][10]],
    ['90.00', '90.00']);
  ok('INV-001 has no IGST', byNumber['INV-001'][11], '0.00');
  ok('INV-001 total', byNumber['INV-001'][13], '1180.00');
  ok('INV-001 balance', byNumber['INV-001'][15], '1180.00');
  ok('INV-001 unpaid', byNumber['INV-001'][16], 'Unpaid');
  ok('INV-001 place of supply reads as a place', byNumber['INV-001'][6], '24 Gujarat');

  /* INV-002: across states, part paid, five days late.
     2 × ₹250 is ₹500, and 12% IGST on that is ₹60. */
  ok('INV-002 is inter-state', byNumber['INV-002'][7], 'Inter-state (IGST)');
  ok('INV-002 taxable', byNumber['INV-002'][8], '500.00');
  ok('INV-002 IGST', byNumber['INV-002'][11], '60.00');
  ok('INV-002 no CGST', byNumber['INV-002'][9], '0.00');
  ok('INV-002 total', byNumber['INV-002'][13], '560.00');
  ok('INV-002 received', byNumber['INV-002'][14], '280.00');
  ok('INV-002 balance', byNumber['INV-002'][15], '280.00');
  ok('INV-002 part paid', byNumber['INV-002'][16], 'Part paid');
  ok('INV-002 five days late', byNumber['INV-002'][17], '5');

  /* INV-003: 45 days late, nothing paid. */
  ok('INV-003 days late', byNumber['INV-003'][17], '45');

  /* INV-004: a draft. It is in the register, but it is not money. */
  ok('the draft is in the register', byNumber['INV-004'][3], 'Draft');
  ok('the draft is not late', byNumber['INV-004'][17], '');
  ok('the draft has no payment state', byNumber['INV-004'][16], '');

  /* Every money cell is a number a spreadsheet can add. */
  const money = rows.slice(1).map(r => r[13]);
  ok('every total is a plain number', money.every(v => /^\d+\.\d\d$/.test(v)), true);

  /* ---------- the invoice lines ---------- */
  const lines = await parseCsv(page, (await grab(page, '#exportLines')).text);
  ok('a heading row plus four lines', lines.length, 5);
  ok('seventeen columns', lines[0].length, 17);
  ok('the product is named', lines[1][6], 'Cotton bedsheet');
  ok('the HSN is there', lines[1][7], '6302');
  ok('the quantity', lines[1][9], '1');
  ok('the rate', lines[1][10], '1000');
  ok('the GST rate', lines[1][12], '18');
  ok('the line total', lines[1][16], '1180.00');

  /* INV-002's line is 2 × 250 at 12% across states: 500 + 60. */
  const second = lines.find(r => r[0] === 'INV-002');
  ok('a two-piece line', second[9], '2');
  ok('a two-piece taxable value', second[11], '500.00');
  ok('a two-piece IGST', second[15], '60.00');
  ok('a two-piece line total', second[16], '560.00');

  /* ---------- the payments ---------- */
  const pays = await parseCsv(page, (await grab(page, '#exportPayments')).text);
  ok('a heading row plus one payment', pays.length, 2);
  ok('seven columns', pays[0].length, 7);
  ok('the invoice it belongs to', pays[1][0], 'INV-002');
  ok('the buyer', pays[1][2], 'Gupta Store');
  ok('the amount', pays[1][4], '280.00');
  ok('how it came', pays[1][5], 'UPI');

  /* ---------- the export follows the filter ---------- */

  await page.selectOption('#invoiceFilter', 'overdue');
  await page.waitForTimeout(250);
  const overdue = await parseCsv(page, (await grab(page, '#exportInvoices')).text);
  ok('the overdue export holds only the late ones', overdue.length, 3);
  ok('and they are the two late invoices',
    overdue.slice(1).map(r => r[0]).sort(), ['INV-002', 'INV-003']);

  await page.selectOption('#invoiceFilter', 'Draft');
  await page.waitForTimeout(250);
  const drafts = await parseCsv(page, (await grab(page, '#exportInvoices')).text);
  ok('the draft export holds one invoice', drafts.length, 2);
  ok('and it is the draft', drafts[1][0], 'INV-004');

  await page.selectOption('#invoiceFilter', 'all');
  await page.fill('#invoiceSearch', 'Mehta');
  await page.waitForTimeout(250);
  const found = await parseCsv(page, (await grab(page, '#exportInvoices')).text);
  ok('the search narrows the file too', found.length, 2);
  ok('to the buyer that was searched for', found[1][4], 'Mehta Brothers');

  /* ---------- nothing to export ---------- */

  await page.fill('#invoiceSearch', 'nobody at all');
  await page.waitForTimeout(250);
  await page.click('#exportInvoices');
  await page.waitForTimeout(250);
  const warn = await page.textContent('#toasts');
  yes('an empty export says so instead of writing a file',
    /Nothing to export/.test(warn));

  await page.fill('#invoiceSearch', '');
  await page.selectOption('#invoiceFilter', 'all');
  await page.waitForTimeout(250);

  /* ---------- no errors anywhere ---------- */
  ok('no page errors', errors, []);

  await browser.close();
  console.log(pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
