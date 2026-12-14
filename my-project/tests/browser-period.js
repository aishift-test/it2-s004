/* ============================================================
   browser-period.js — the date range in a real browser.

   Run it with:   node tests/browser-period.js
   It needs Playwright. Set QA_DIR if it is not in /tmp/qa.

   The range is one choice shown on two pages, and the exports
   follow it. So the things worth pressing are: does the button
   move, does the other page agree, and does the file change.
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

/* Three invoices: one this month, one last month, one three months
   ago. The one this month is part paid, so the month has both
   money billed and money received. */
const SEED = `(() => {
  const day = (n) => { const d = new Date(); d.setDate(d.getDate() + n);
    return new Date(d.getTime() - d.getTimezoneOffset()*60000).toISOString().slice(0,10); };
  const inMonth = (back, on) => { const d = new Date();
    return new Date(d.getFullYear(), d.getMonth() - back, on)
      .toLocaleDateString('en-CA'); };
  const line = (rate) =>
    [{ name: 'Cotton bedsheet', hsn: '6302', unit: 'piece', qty: '1',
       rate: rate, gstRate: '18', cessRate: '' }];
  const buyer = (c) => ({ company: c, contact: '', email: '', phone: '',
    gstin: '24AAAAA0000A1Z8', address1: '', address2: '', city: 'Surat',
    state: '24', pincode: '395003' });
  localStorage.clear();
  localStorage.setItem('tradedesk.data.v1', JSON.stringify({
    version: 1,
    settings: { companyName: 'Sharma Textiles Pvt Ltd', addressLine1: '12 Ring Road',
      city: 'Ahmedabad', state: '24', pincode: '380001', gstin: '24AAAAA0000A1Z8',
      currency: 'INR', quotePrefix: 'QTN', invoicePrefix: 'INV',
      nextQuote: 9, nextInvoice: 9 },
    buyers: [], prices: [], market: [], activity: [], quotes: [],
    invoices: [
      { id:'A', number:'INV-001', date: inMonth(0, 2), dueDate: day(20), status:'Issued',
        buyer: buyer('Patel Traders'), placeOfSupply:'24', lines: line('1000'),
        termsDelivery:'', termsPayment:'', notes:'',
        paid: [{ on: inMonth(0, 5), amount: 500, mode:'UPI', note:'' }] },
      { id:'B', number:'INV-002', date: inMonth(1, 4), dueDate: day(10), status:'Issued',
        buyer: buyer('Gupta Store'), placeOfSupply:'24', lines: line('2000'),
        termsDelivery:'', termsPayment:'', notes:'', paid: [] },
      { id:'C', number:'INV-003', date: inMonth(3, 6), dueDate: day(5), status:'Issued',
        buyer: buyer('Mehta Brothers'), placeOfSupply:'24', lines: line('1000'),
        termsDelivery:'', termsPayment:'', notes:'',
        paid: [{ on: inMonth(2, 7), amount: 1180, mode:'RTGS', note:'' }] }
    ]
  }));
})()`;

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

  const today = await page.evaluate(() => window.App.ui.todayISO());
  const thisMonth = today.slice(0, 7);

  /* ---------- a fresh install has nothing to narrow ---------- */

  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForTimeout(350);
  yes('the welcome list is shown', await page.isVisible('#dashEmpty'));
  yes('and no range bar, because there is nothing to narrow',
    await page.isHidden('#dashPeriodRow'));

  await page.evaluate(SEED);
  await page.reload();
  await page.waitForTimeout(350);
  yes('the range bar is back once there is something to show',
    await page.isVisible('#dashPeriod'));

  /* ---------- the bar ---------- */

  yes('the dashboard has a range bar', await page.isVisible('#dashPeriod'));
  ok('with four ranges', await page.locator('#dashPeriod .period-btn').count(), 4);
  ok('named', await page.locator('#dashPeriod .period-btn').allTextContents(),
    ['All time', 'This month', 'This year', 'Last year']);
  ok('all time is chosen to start with',
    await page.locator('#dashPeriod .period-btn.is-on').textContent(), 'All time');
  ok('and it says so for a screen reader',
    await page.getAttribute('#dashPeriod .period-btn.is-on', 'aria-pressed'), 'true');
  yes('no dates are shown for all time', await page.isHidden('.period-words'));
  yes('and no note about the range', await page.isHidden('#dashNote'));

  /* ---------- all time ---------- */

  const tiles = () => page.locator('#dashStats .v').allTextContents();

  const allTiles = await tiles();
  yes('all three invoices are billed in all time', allTiles[0].includes('4,720.00'));
  yes('and both payments came in', allTiles[1].includes('1,680.00'));
  yes('and the money still owed', allTiles[2].includes('3,040.00'));
  ok('six bars for all time',
    await page.locator('#dashMoneyIn .bar').count(), 6);

  /* ---------- this month ---------- */

  await page.click('#dashPeriod button[data-period="month"]');
  await page.waitForTimeout(250);

  ok('the button moves', await page.locator('#dashPeriod .period-btn.is-on').textContent(),
    'This month');
  yes('the exact dates are shown', await page.isVisible('.period-words'));
  const words = await page.textContent('.period-words');
  yes('and they are this month: ' + words, words.includes('2026') && words.includes(' to '));

  const monthTiles = await tiles();
  yes('only this month is billed', monthTiles[0].includes('1,180.00'));
  yes('and only this month came in', monthTiles[1].includes('500.00'));
  yes('but what is owed is unchanged', monthTiles[2].includes('3,040.00'));
  yes('and what is late is unchanged', monthTiles[3].includes('0.00'));

  yes('the note says which tiles follow the range',
    (await page.textContent('#dashNote')).includes('as they stand today'));
  ok('one bar for one month', await page.locator('#dashMoneyIn .bar').count(), 1);

  const monthName = await page.evaluate(() =>
    window.App.period.monthLabel(window.App.period.monthOf(window.App.ui.todayISO())));
  ok('the bar is this month', await page.textContent('#dashMoneyIn .bar-label'), monthName);

  /* ---------- the choice is remembered ---------- */

  ok('the choice is saved in the browser',
    await page.evaluate(() => localStorage.getItem('tradedesk.period.v1')), 'month');

  await page.reload();
  await page.waitForTimeout(350);
  ok('and it comes back after a reload',
    await page.locator('#dashPeriod .period-btn.is-on').textContent(), 'This month');

  /* ---------- the same choice on the invoices page ---------- */

  await page.evaluate(() => { window.location.hash = '#/invoices'; });
  await page.waitForTimeout(300);

  ok('the invoices page shows the same range',
    await page.locator('#invoicePeriod .period-btn.is-on').textContent(), 'This month');
  ok('the list is narrowed to the month', await page.locator('#invoiceRecords .record').count(), 1);
  yes('and the count says which month',
    (await page.textContent('#invoiceCount')).includes('1 of 3 invoices'));

  /* ---------- the export follows the range ---------- */

  const reg = await grab(page, '#exportInvoices');
  ok('the file name says which month', reg.name,
    'tradedesk-invoices-' + today + '-' + thisMonth + '.csv');

  const rows = await page.evaluate(t => window.App.csv.parse(t), reg.text);
  ok('one invoice in the file', rows.length, 2);
  ok('and it is the one from this month', rows[1][0], 'INV-001');
  ok('with its part payment', rows[1][14], '500.00');
  ok('and its balance', rows[1][15], '680.00');

  /* ---------- the monthly summary ---------- */

  const sum = await grab(page, '#exportSummary');
  ok('the summary file name', sum.name,
    'tradedesk-monthly-summary-' + today + '-' + thisMonth + '.csv');

  const months = await page.evaluate(t => window.App.csv.parse(t), sum.text);
  ok('a heading and one month', months.length, 2);
  ok('twelve columns', months[0].length, 12);
  ok('the month is written the sortable way', months[1][0], thisMonth);
  ok('one invoice raised', months[1][2], '1');
  ok('what was billed', months[1][8], '1180.00');
  ok('what came in', months[1][9], '500.00');
  ok('what is still open on it', months[1][10], '680.00');
  ok('and none of it is late', months[1][11], '0.00');

  /* ---------- a financial year ---------- */

  await page.click('#invoicePeriod button[data-period="fy"]');
  await page.waitForTimeout(300);

  ok('all three invoices are in the year',
    await page.locator('#invoiceRecords .record').count(), 3);

  const yearSum = await grab(page, '#exportSummary');
  const yearRows = await page.evaluate(t => window.App.csv.parse(t), yearSum.text);
  ok('a year of twelve months', yearRows.length, 13);
  ok('starting in April', yearRows[1][0].slice(5), '04');
  ok('and ending in March', yearRows[12][0].slice(5), '03');

  const thisRow = yearRows.filter(r => r[0] === thisMonth)[0];
  ok('the month is the same row as before', thisRow.slice(2), months[1].slice(2));

  /* How many of the three invoices the year really holds depends on
     what month it is today, so ask the app rather than guess. */
  const inYear = await page.evaluate(() => {
    const per = window.App.period;
    const fy = per.current();
    return window.App.store.get().invoices.filter(i => per.holds(fy, i.date)).length;
  });
  const raised = yearRows.slice(1).reduce((n, r) => n + Number(r[2]), 0);
  ok('the year counts every invoice raised in it', raised, inYear);
  ok('and it is at least the one from this month', raised >= 1, true);

  /* ---------- back to all time ---------- */

  await page.click('#invoicePeriod button[data-period="all"]');
  await page.waitForTimeout(300);

  ok('all three invoices are back',
    await page.locator('#invoiceRecords .record').count(), 3);
  ok('and the dashboard agrees',
    await page.locator('#dashPeriod .period-btn.is-on').textContent(), 'All time');

  const back = await grab(page, '#exportInvoices');
  ok('the file name has no range in it', back.name,
    'tradedesk-invoices-' + today + '.csv');

  /* ---------- a range with nothing in it ----------

     Last year is chosen and every invoice is taken away, so the
     range is empty whatever month this test is run in. */
  await page.evaluate(() => {
    const raw = JSON.parse(localStorage.getItem('tradedesk.data.v1'));
    raw.invoices = [];
    localStorage.setItem('tradedesk.data.v1', JSON.stringify(raw));
    localStorage.setItem('tradedesk.period.v1', 'lastFy');
  });
  await page.reload();
  await page.waitForTimeout(350);
  await page.evaluate(() => { window.location.hash = '#/invoices'; });
  await page.waitForTimeout(300);

  ok('last year holds nothing', await page.locator('#invoiceRecords .record').count(), 0);
  ok('and the bar says last year',
    await page.locator('#invoicePeriod .period-btn.is-on').textContent(), 'Last year');

  await page.click('#exportInvoices');
  await page.waitForTimeout(250);
  const warn = await page.textContent('#toasts');
  yes('an empty range says so instead of writing a file: ' + warn.slice(0, 60),
    /No invoice in FY/.test(warn));

  await page.click('#exportSummary');
  await page.waitForTimeout(250);
  yes('and so does the summary',
    /Nothing has been billed or paid yet/.test(await page.textContent('#toasts')));

  /* ---------- no errors anywhere ---------- */

  ok('no page errors', errors, []);

  await browser.close();
  console.log(pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
