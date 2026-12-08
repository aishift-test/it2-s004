/* ============================================================
   pdf.js — make a real PDF and read it back.

   "Print or save as PDF" is how the app makes a document. This
   runs the same thing headlessly and then reads the text out of
   the PDF, so a broken layout or a garbled rupee sign is caught
   before the student finds it.

   Run it with:   node tests/pdf.js
   It needs Playwright, and poppler-utils (pdftotext, pdfinfo).
   ============================================================ */
const path = require('path');
const fs = require('fs');
const os = require('os');
const { execFileSync } = require('child_process');

const QA = process.env.QA_DIR || '/tmp/qa';
const { chromium } = require(path.join(QA, 'node_modules', 'playwright'));

const PAGE = 'file://' + path.join(__dirname, '..', 'index.html');
const OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'tradedesk-pdf-'));

let pass = 0, fail = 0;
function ok(name, got, want) {
  const a = JSON.stringify(got), b = JSON.stringify(want);
  if (a === b) pass++;
  else { fail++; console.log('FAIL ' + name + '\n  got  ' + a + '\n  want ' + b); }
}
function yes(name, got) { ok(name, !!got, true); }

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto(PAGE);
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('tradedesk.data.v1', JSON.stringify({
      version: 1,
      settings: {
        companyName: 'Sharma Textiles Pvt Ltd',
        addressLine1: '12 Ring Road', addressLine2: 'Near Bus Stand',
        city: 'Ahmedabad', state: '24', pincode: '380001',
        gstin: '24AAAAA0000A1Z8', pan: 'AAAAA0000A',
        phone: '9820012345', email: 'sales@example.com',
        bankName: 'State Bank', accountNumber: '1234567890', ifsc: 'SBIN0001234',
        paymentTerms: '50% advance', deliveryTerms: 'Ex-works, 7 days',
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

  async function makePdf(hash, openSelector, file) {
    await page.evaluate(h => { window.location.hash = h; }, hash);
    await page.waitForTimeout(250);
    await page.click(openSelector);
    await page.waitForTimeout(300);
    const target = path.join(OUT, file);
    await page.pdf({ path: target, format: 'A4', printBackground: true });
    return target;
  }

  const invoicePdf = await makePdf('#/invoices', '#invoiceRecords button[data-act="open"]', 'invoice.pdf');
  const quotePdf = await makePdf('#/quotes', '#quoteRecords button[data-act="open"]', 'quote.pdf');

  await browser.close();

  function text(file) {
    const out = path.join(OUT, path.basename(file) + '.txt');
    execFileSync('pdftotext', ['-layout', file, out]);
    return fs.readFileSync(out, 'utf8');
  }
  function info(file) {
    return execFileSync('pdfinfo', [file]).toString();
  }

  /* ---------- the invoice ---------- */
  const inv = text(invoicePdf);
  const flat = inv.replace(/\s+/g, ' ');

  yes('invoice: one page', /Pages:\s+1\b/.test(info(invoicePdf)));
  yes('invoice: says TAX INVOICE', /TAX INVOICE/.test(flat));
  yes('invoice: the seller', /Sharma Textiles Pvt Ltd/.test(flat));
  yes('invoice: the seller GSTIN', /24AAAAA0000A1Z8/.test(flat));
  yes('invoice: the buyer', /Patel Traders/.test(flat));
  yes('invoice: the buyer GSTIN', /27AAAAA0000A1Z2/.test(flat));
  yes('invoice: the number', /INV-001/.test(flat));
  yes('invoice: the quotation it came from', /QTN-001/.test(flat));
  yes('invoice: the HSN', /6302/.test(flat));
  yes('invoice: the line', /Cotton bedsheet/.test(flat));
  yes('invoice: the taxable value', /1,600\.00/.test(flat));
  yes('invoice: IGST, not CGST', /IGST/.test(flat) && !/CGST/.test(flat));
  yes('invoice: the tax', /288\.00/.test(flat));
  yes('invoice: the total', /1,888\.00/.test(flat));
  yes('invoice: the amount in words', /Rupees One Thousand Eight Hundred Eighty-Eight Only/.test(flat));
  yes('invoice: amount received', /Amount received/.test(flat));
  yes('invoice: the balance due', /Balance due/.test(flat));
  yes('invoice: the balance', /1,388\.00/.test(flat));
  yes('invoice: the payment', /ref 8821/.test(flat));
  yes('invoice: the signature block', /Authorised signatory/.test(flat));
  yes('invoice: says it is not an e-invoice', /not an e-invoice/.test(flat));
  yes('invoice: the rupee sign is right', inv.includes('₹'));
  yes('invoice: no menu on the page', !/Dashboard/.test(flat));
  yes('invoice: no buttons on the page', !/Print or save/.test(flat));

  /* ---------- the quotation ---------- */
  const quo = text(quotePdf).replace(/\s+/g, ' ');

  yes('quotation: one page', /Pages:\s+1\b/.test(info(quotePdf)));
  yes('quotation: says QUOTATION', /QUOTATION/.test(quo));
  yes('quotation: does not say TAX INVOICE', !/TAX INVOICE/.test(quo));
  yes('quotation: the number', /QTN-001/.test(quo));
  yes('quotation: the total', /1,888\.00/.test(quo));
  yes('quotation: says it is not a tax invoice', /not a tax invoice/.test(quo));
  yes('quotation: no payments section', !/Amount received/.test(quo));

  fs.rmSync(OUT, { recursive: true, force: true });

  console.log(pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
