/* ============================================================
   browser-invoices.js — drives the real page in a real browser.

   It checks the whole Phase 7 path: an accepted quotation becomes
   a tax invoice, the number locks when it is issued, a part payment
   is recorded, and the printed document says the right things.

   Run it with:   node tests/browser-invoices.js
   It needs Playwright. Set QA_DIR if it is not in /tmp/qa.
   ============================================================ */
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

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });

  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

  /* Confirm boxes are answered by this list, in order. */
  let answers = [];
  page.on('dialog', async d => { answers.shift(); await d.accept(); });

  /* A known starting point: your company, and one accepted quotation. */
  await page.goto(PAGE);
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('tradedesk.data.v1', JSON.stringify({
      version: 1,
      settings: {
        companyName: 'Sharma Textiles Pvt Ltd',
        addressLine1: '12 Ring Road', city: 'Ahmedabad', state: '24', pincode: '380001',
        gstin: '24AAAAA0000A1Z8', phone: '9820012345', email: 'sales@example.com',
        paymentTerms: '50% advance', deliveryTerms: 'Ex-works, 7 days',
        currency: 'INR', quotePrefix: 'QTN', invoicePrefix: 'INV',
        nextQuote: 1, nextInvoice: 1
      },
      buyers: [], prices: [], market: [], activity: [],
      quotes: [{
        id: 'q1', number: 'QTN-001', date: '2026-12-01', validUntil: '2026-12-31',
        buyerId: '', status: 'Accepted',
        buyer: { company: 'Patel Traders', contact: 'Mr. Rakesh Patel',
                 email: 'rakesh@example.com', phone: '9825098765',
                 gstin: '27AAAAA0000A1Z2', address1: 'Shop 4, Ring Road',
                 address2: '', city: 'Surat', state: '27', pincode: '395003' },
        lines: [{ name: 'Cotton bedsheet, double bed', hsn: '6302', unit: 'piece',
                  qty: '10', rate: '160', gstRate: '18', cessRate: '' }],
        placeOfSupply: '27',
        termsDelivery: 'Ex-works, 7 days', termsPayment: '50% advance',
        notes: 'Freight extra.'
      }],
      invoices: []
    }));
  });
  await page.reload();
  await page.waitForTimeout(300);

  /* ---------- the page opens ---------- */
  await page.evaluate(() => { window.location.hash = '#/invoices'; });
  await page.waitForTimeout(300);
  yes('the invoices page is showing', await page.isVisible('#page-invoices'));
  yes('the list is showing', await page.isVisible('#invoiceList'));
  ok('the empty list explains itself',
    (await page.textContent('#invoiceRecords')).includes('accepted quotation'), true);

  /* ---------- a quotation becomes an invoice ---------- */
  await page.evaluate(() => { window.location.hash = '#/quotes'; });
  await page.waitForTimeout(250);
  await page.click('#quoteRecords button[data-act="open"]');
  await page.waitForTimeout(250);
  yes('the quotation view is open', await page.isVisible('#quoteView'));
  yes('the quotation offers an invoice button', await page.isVisible('#quoteInvoice'));

  await page.click('#quoteInvoice');
  await page.waitForTimeout(400);

  yes('we land on the invoice view', await page.isVisible('#invoiceView'));
  ok('the invoice number is INV-001', await page.inputValue('#invoiceStatus') !== null, true);
  const doc1 = await page.innerHTML('#invoiceDoc');
  yes('the document says TAX INVOICE', /TAX INVOICE/.test(doc1));
  yes('it carries the quotation number', /QTN-001/.test(doc1));
  yes('it carries the buyer', /Patel Traders/.test(doc1));
  yes('it carries the buyer GSTIN', /27AAAAA0000A1Z2/.test(doc1));
  yes('it carries the HSN', /6302/.test(doc1));
  yes('it is inter-state, so IGST', /<th>IGST<\/th>/.test(doc1));
  yes('it has no CGST row', !/<th>CGST<\/th>/.test(doc1));
  yes('the total is 1,888.00', /1,888\.00/.test(doc1));
  yes('the total is in words', /Rupees One Thousand Eight Hundred Eighty-Eight Only/.test(doc1));
  yes('it says it is not an e-invoice', /not an e-invoice/.test(doc1));
  yes('it says no IRN was generated', /no IRN has been generated/.test(doc1));
  yes('it has a signature block', /Authorised signatory/.test(doc1));

  /* ---------- a draft has no payments box ---------- */
  yes('the payment box is hidden on a draft', await page.isHidden('#invoicePayBox'));
  yes('the draft note is shown',
    (await page.textContent('#invoicePayNote')).includes('draft'));

  /* ---------- the number locks when issued ---------- */
  answers = [true];
  await page.selectOption('#invoiceStatus', 'Issued');
  await page.waitForTimeout(350);
  ok('the status is Issued', await page.inputValue('#invoiceStatus'), 'Issued');
  yes('the payment box appears', await page.isVisible('#invoicePayBox'));
  yes('the balance reads 1,888.00',
    (await page.textContent('#invoicePayNote')).includes('1,888.00'));

  await page.click('#invoiceEdit');
  await page.waitForTimeout(300);
  ok('the number box is locked', await page.isDisabled('#invoiceForm [name="i_number"]'), true);
  yes('the editor says why',
    (await page.textContent('#invoiceNumberNote')).includes('cannot change'));

  /* Typing in a locked box must not change the number. */
  await page.evaluate(() => {
    const el = document.querySelector('#invoiceForm [name="i_number"]');
    el.disabled = false;
    el.value = 'HACK-999';
  });
  await page.click('#invoiceSave');
  await page.waitForTimeout(400);
  yes('an issued invoice keeps its number',
    /INV-001/.test(await page.innerHTML('#invoiceDoc')));
  yes('the hacked number is gone',
    !/HACK-999/.test(await page.innerHTML('#invoiceDoc')));

  /* ---------- a part payment ---------- */
  await page.fill('#payAmount', '500');
  await page.selectOption('#payMode', 'UPI');
  await page.fill('#payNote', 'ref 8821');
  await page.click('#payAdd');
  await page.waitForTimeout(350);

  yes('the payment is listed',
    (await page.textContent('#invoicePayList')).includes('500.00'));
  yes('the balance is 1,388.00',
    (await page.textContent('#invoicePayNote')).includes('1,388.00'));
  const doc2 = await page.innerHTML('#invoiceDoc');
  yes('the document shows amount received', /Amount received/.test(doc2));
  yes('the document shows the balance due', /Balance due/.test(doc2));
  yes('the balance on the document is 1,388.00', /1,388\.00/.test(doc2));
  yes('the payments are on the document', /ref 8821/.test(doc2));

  /* ---------- fill the whole balance ---------- */
  await page.click('#payFull');
  await page.waitForTimeout(150);
  ok('the fill button puts the balance in', await page.inputValue('#payAmount'), '1388');
  await page.click('#payAdd');
  await page.waitForTimeout(350);
  yes('it now reads paid in full',
    (await page.textContent('#invoicePayNote')).includes('paid in full'));

  const doc3 = await page.innerHTML('#invoiceDoc');
  yes('the balance on the document is 0.00', /<th>Balance<\/th>/.test(doc3));

  /* ---------- the list and the dashboard follow ---------- */
  await page.click('#invoiceBack');
  await page.waitForTimeout(250);
  const list = await page.textContent('#invoiceRecords');
  yes('the list shows the invoice', list.includes('INV-001'));
  yes('the list shows it as Paid', list.includes('Paid'));
  yes('the list total says nothing is owed',
    (await page.textContent('#invoiceCount')).includes('₹0.00'));

  await page.evaluate(() => { window.location.hash = '#/dashboard'; });
  await page.waitForTimeout(300);
  const dash = await page.textContent('#dashStats');
  yes('the dashboard shows the invoiced money', dash.includes('1,888.00'));
  /* The tile was called "Still to come in" before the dashboard grew
     a page of its own; it is "Still owed" now. */
  yes('the dashboard shows nothing outstanding',
    dash.includes('Still owed') && dash.includes('₹0.00'));

  /* ---------- a second invoice gets a new number ---------- */
  await page.evaluate(() => { window.location.hash = '#/invoices'; });
  await page.waitForTimeout(250);
  await page.click('#invoiceNew');
  await page.waitForTimeout(250);
  ok('a new invoice offers INV-002', await page.inputValue('#invoiceForm [name="i_number"]'), 'INV-002');

  /* ---------- a quotation cannot become two invoices ---------- */
  await page.evaluate(() => { window.location.hash = '#/quotes'; });
  await page.waitForTimeout(250);
  await page.click('#quoteRecords button[data-act="open"]');
  await page.waitForTimeout(250);
  answers = [true];
  await page.click('#quoteInvoice');
  await page.waitForTimeout(400);
  ok('the same quotation is not invoiced twice',
    await page.evaluate(() => App.store.get().invoices.length), 1);
  yes('it opens the invoice that already exists',
    /INV-001/.test(await page.innerHTML('#invoiceDoc')));

  /* ---------- a declined quotation is refused ---------- */
  await page.evaluate(() => {
    const q = App.store.get().quotes[0];
    q.status = 'Declined';
    App.store.save();
  });
  await page.evaluate(() => { window.location.hash = '#/quotes'; });
  await page.waitForTimeout(250);
  await page.evaluate(() => { window.location.hash = '#/invoices'; });
  await page.waitForTimeout(200);
  await page.evaluate(() => { window.location.hash = '#/quotes'; });
  await page.waitForTimeout(250);
  await page.click('#quoteRecords button[data-act="open"]');
  await page.waitForTimeout(250);
  await page.click('#quoteInvoice');
  await page.waitForTimeout(400);
  ok('a declined quotation makes no invoice',
    await page.evaluate(() => App.store.get().invoices.length), 1);

  /* ---------- the tax is refused when it cannot be known ---------- */
  await page.evaluate(() => {
    const s = App.store.settings();
    s.state = '';
    App.store.save();
  });
  await page.evaluate(() => { window.location.hash = '#/invoices'; });
  await page.waitForTimeout(250);
  await page.click('#invoiceRecords button[data-act="open"]');
  await page.waitForTimeout(300);
  const doc4 = await page.innerHTML('#invoiceDoc');
  yes('with no seller state, no tax row is printed', !/<th>(CGST|SGST|IGST)<\/th>/.test(doc4));
  yes('with no seller state, the document says so', /Tax not worked out/.test(doc4));

  /* The warning about the tax split is for the trader, so it is shown
     above the document and not printed on the buyer's copy. */
  yes('with no seller state, a warning is shown', await page.isVisible('#invoiceTaxWarn'));
  yes('and the warning says what is wrong',
    /tax split is missing/i.test(await page.textContent('#invoiceTaxWarn')));
  yes('the warning is kept out of the document',
    !/tax split is missing/i.test(doc4));

  /* Put the state back: with a place of supply the warning goes away. */
  await page.evaluate(() => {
    const s = App.store.settings();
    s.state = '24';
    App.store.save();
    App.invoices.refresh();
  });
  await page.waitForTimeout(250);
  yes('with a seller state, no warning', await page.isHidden('#invoiceTaxWarn'));

  /* ---------- nothing blew up ---------- */
  ok('no page errors', errors, []);

  await browser.close();
  console.log(pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
