/* ============================================================
   browser-widths.js — no page may slide sideways.

   A phone is the usual way a small trader looks at this. If a page
   is wider than the screen, everything shifts and the buttons get
   hard to hit. This checks every page at every common width.

   Run it with:   node tests/browser-widths.js
   It needs Playwright. Set QA_DIR if it is not in /tmp/qa.
   ============================================================ */
const path = require('path');
const QA = process.env.QA_DIR || '/tmp/qa';
const { chromium } = require(path.join(QA, 'node_modules', 'playwright'));

const PAGE = 'file://' + path.join(__dirname, '..', 'index.html');

const WIDTHS = [320, 375, 390, 430, 768, 1000, 1440];
const PAGES = ['dashboard', 'find', 'buyers', 'pricing', 'hsn', 'quotes', 'invoices', 'settings'];

let pass = 0, fail = 0;
function ok(name, got, want) {
  const a = JSON.stringify(got), b = JSON.stringify(want);
  if (a === b) pass++;
  else { fail++; console.log('FAIL ' + name + '\n  got  ' + a + '\n  want ' + b); }
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();

  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

  await page.goto(PAGE);
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('tradedesk.data.v1', JSON.stringify({
      version: 1,
      settings: {
        companyName: 'Sharma Textiles Pvt Ltd',
        addressLine1: '12 Ring Road', city: 'Ahmedabad', state: '24', pincode: '380001',
        gstin: '24AAAAA0000A1Z8', phone: '9820012345', email: 'sales@example.com',
        currency: 'INR', quotePrefix: 'QTN', invoicePrefix: 'INV',
        nextQuote: 2, nextInvoice: 2
      },
      buyers: [], prices: [], market: [], activity: [],
      quotes: [{
        id: 'q1', number: 'QTN-001', date: '2026-12-01', validUntil: '2026-12-31',
        buyerId: '', status: 'Accepted',
        buyer: { company: 'Patel Traders', contact: 'Mr. Rakesh Patel',
                 email: 'rakesh@example.com', phone: '9825098765',
                 gstin: '27AAAAA0000A1Z2', address1: 'Shop 4, Ring Road',
                 address2: 'Near Bus Stand', city: 'Surat', state: '27', pincode: '395003' },
        lines: [{ name: 'Cotton bedsheet, double bed, 400 thread', hsn: '6302', unit: 'piece',
                  qty: '10', rate: '160', gstRate: '18', cessRate: '' }],
        placeOfSupply: '27', termsDelivery: 'Ex-works, 7 days',
        termsPayment: '50% advance', notes: 'Freight extra.'
      }],
      invoices: [{
        id: 'i1', number: 'INV-001', date: '2026-12-01', dueDate: '2026-12-31',
        quoteId: 'q1', quoteNumber: 'QTN-001', buyerId: '', status: 'Issued',
        buyer: { company: 'Patel Traders', contact: 'Mr. Rakesh Patel',
                 email: 'rakesh@example.com', phone: '9825098765',
                 gstin: '27AAAAA0000A1Z2', address1: 'Shop 4, Ring Road',
                 address2: 'Near Bus Stand', city: 'Surat', state: '27', pincode: '395003' },
        lines: [{ name: 'Cotton bedsheet, double bed, 400 thread', hsn: '6302', unit: 'piece',
                  qty: '10', rate: '160', gstRate: '18', cessRate: '' }],
        placeOfSupply: '27', termsDelivery: 'Ex-works, 7 days',
        termsPayment: '50% advance', notes: 'Freight extra.',
        paid: [{ on: '2026-12-05', amount: 500, mode: 'UPI', note: 'ref 8821' }]
      }]
    }));
  });
  await page.reload();
  await page.waitForTimeout(300);

  const wide = async (label) => {
    const over = await page.evaluate(() =>
      Math.max(0, document.documentElement.scrollWidth - window.innerWidth));
    ok(label, over <= 1, true);
    return over;
  };

  for (const width of WIDTHS) {
    await page.setViewportSize({ width: width, height: 900 });
    await page.waitForTimeout(120);

    for (const name of PAGES) {
      await page.evaluate(n => { window.location.hash = '#/' + n; }, name);
      await page.waitForTimeout(140);
      await wide(width + 'px · ' + name + ' list');
    }
  }

  /* The editors and the two documents, at the two tightest widths. */
  for (const width of [320, 390]) {
    await page.setViewportSize({ width: width, height: 900 });

    await page.evaluate(() => { window.location.hash = '#/quotes'; });
    await page.waitForTimeout(200);
    await page.click('#quoteRecords button[data-act="open"]');
    await page.waitForTimeout(250);
    await wide(width + 'px · quotation document');

    await page.click('#quoteEdit');
    await page.waitForTimeout(250);
    await wide(width + 'px · quotation editor');

    await page.evaluate(() => { window.location.hash = '#/invoices'; });
    await page.waitForTimeout(250);
    await page.click('#invoiceRecords button[data-act="open"]');
    await page.waitForTimeout(250);
    await wide(width + 'px · invoice document');

    await page.click('#invoiceEdit');
    await page.waitForTimeout(250);
    await wide(width + 'px · invoice editor');
  }

  /* The side menu must not push the page sideways either. */
  await page.setViewportSize({ width: 320, height: 900 });
  await page.evaluate(() => { window.location.hash = '#/dashboard'; });
  await page.waitForTimeout(200);
  await page.click('#burger');
  await page.waitForTimeout(300);
  await wide('320px · side menu open');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);

  /* ---------- the money words follow the currency ----------

     This file is the one place that loads every page with settings
     already saved, so the settings-to-pricing hand-over is checked
     here. The rounding words name the money you quote in, and they
     must be written again when the currency changes. */
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.evaluate(() => { window.location.hash = '#/settings'; });
  await page.waitForTimeout(200);
  await page.selectOption('#page-settings [name="currency"]', 'USD');
  await page.click('#page-settings button[type="submit"]');
  await page.waitForTimeout(300);
  await page.evaluate(() => { window.location.hash = '#/pricing'; });
  await page.waitForTimeout(300);

  const roundLabels = await page.$$eval(
    '#page-pricing [name="roundTo"] option', os => os.map(o => o.textContent));
  ok('rounding words follow the currency',
    roundLabels[3], 'Round up to the next USD 10');

  await page.selectOption('#page-pricing [name="currency"]', 'INR').catch(() => {});
  await page.evaluate(() => { window.location.hash = '#/settings'; });
  await page.waitForTimeout(200);
  await page.selectOption('#page-settings [name="currency"]', 'INR');
  await page.click('#page-settings button[type="submit"]');
  await page.waitForTimeout(300);
  await page.evaluate(() => { window.location.hash = '#/pricing'; });
  await page.waitForTimeout(300);
  const backToRupees = await page.$$eval(
    '#page-pricing [name="roundTo"] option', os => os.map(o => o.textContent));
  ok('and back to rupees', backToRupees[3], 'Round up to the next ₹10');

  ok('no page errors', errors, []);

  await browser.close();
  console.log(pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
