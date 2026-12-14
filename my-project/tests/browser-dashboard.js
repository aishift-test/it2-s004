/* ============================================================
   browser-dashboard.js — drives the dashboard in a real browser.

   It checks the whole Phase 8 path: the tiles add up, the bars
   show the right month, the chase list is in the right order,
   and tapping a row opens the thing it is talking about.

   Run it with:   node tests/browser-dashboard.js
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

/* The seed, written as a string so the browser can build dates
   relative to its own today. Every invoice is one ₹1,000 line plus
   18% GST, so each one totals ₹1,180. */
const SEED = `(() => {
  const day = (n) => {
    const d = new Date();
    d.setDate(d.getDate() + n);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  };
  const line = () => [{ name: 'Cotton bedsheet', hsn: '6302', unit: 'piece',
                        qty: '1', rate: '1000', gstRate: '18', cessRate: '' }];
  const buyer = (company) => ({ company: company, contact: '', email: '', phone: '',
                                gstin: '', address1: '', address2: '', city: 'Surat',
                                state: '24', pincode: '395003' });

  localStorage.clear();
  localStorage.setItem('tradedesk.data.v1', JSON.stringify({
    version: 1,
    settings: {
      companyName: 'Sharma Textiles Pvt Ltd', addressLine1: '12 Ring Road',
      city: 'Ahmedabad', state: '24', pincode: '380001',
      gstin: '24AAAAA0000A1Z8', currency: 'INR',
      quotePrefix: 'QTN', invoicePrefix: 'INV', nextQuote: 9, nextInvoice: 9
    },
    prices: [], market: [], activity: [],
    buyers: [
      { id: 'X', company: 'Sharma Mills', status: 'Contacted', followUp: day(-2),
        verified: false, noteLog: [], addedOn: day(-9) },
      { id: 'Y', company: 'Rao Exports', status: 'New Lead', followUp: day(0),
        verified: false, noteLog: [], addedOn: day(-8) },
      { id: 'V', company: 'Nair Fabrics', status: 'Interested', followUp: day(-9),
        verified: false, noteLog: [], addedOn: day(-40) }
    ],
    quotes: [
      { id: 'Q1', number: 'QTN-001', date: day(-20), validUntil: day(-3),
        status: 'Sent', buyer: buyer('Patel Traders'), lines: line(),
        placeOfSupply: '24', termsDelivery: '', termsPayment: '', notes: '' },
      { id: 'Q3', number: 'QTN-003', date: day(-20), validUntil: day(-10),
        status: 'Draft', buyer: buyer('Patel Traders'), lines: line(),
        placeOfSupply: '24', termsDelivery: '', termsPayment: '', notes: '' }
    ],
    invoices: [
      { id: 'A', number: 'INV-001', date: day(-1), dueDate: day(10), status: 'Issued',
        buyer: buyer('Patel Traders'), lines: line(), placeOfSupply: '24',
        termsDelivery: '', termsPayment: '', notes: '', paid: [] },
      { id: 'B', number: 'INV-002', date: day(-35), dueDate: day(-5), status: 'Issued',
        buyer: buyer('Gupta Store'), lines: line(), placeOfSupply: '24',
        termsDelivery: '', termsPayment: '', notes: '',
        paid: [{ on: day(0), amount: 180, mode: 'UPI', note: '' }] },
      { id: 'C', number: 'INV-003', date: day(-75), dueDate: day(-45), status: 'Issued',
        buyer: buyer('Mehta Brothers'), lines: line(), placeOfSupply: '24',
        termsDelivery: '', termsPayment: '', notes: '', paid: [] },
      { id: 'D', number: 'INV-004', date: day(-40), dueDate: day(-10), status: 'Issued',
        buyer: buyer('Rao Exports'), lines: line(), placeOfSupply: '24',
        termsDelivery: '', termsPayment: '', notes: '',
        paid: [{ on: day(0), amount: 1180, mode: 'RTGS', note: '' }] },
      { id: 'E', number: 'INV-005', date: day(-2), dueDate: day(28), status: 'Draft',
        buyer: buyer('Patel Traders'), lines: line(), placeOfSupply: '24',
        termsDelivery: '', termsPayment: '', notes: '', paid: [] }
    ]
  }));
})()`;

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });

  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

  /* ---------- a fresh install shows the to-do list ---------- */
  await page.goto(PAGE);
  await page.evaluate(() => { localStorage.clear(); });
  await page.reload();
  await page.waitForTimeout(300);

  yes('the dashboard is the first page', await page.isVisible('#page-dashboard'));
  yes('a fresh install sees the welcome list', await page.isVisible('#dashEmpty'));
  yes('and no empty boxes', await page.isHidden('#dashBody'));
  const welcome = await page.textContent('#dashEmpty');
  yes('the welcome list starts with Settings', /Fill in your company details/.test(welcome));
  yes('and ends with the invoice', /Raise the invoice/.test(welcome));

  /* ---------- with records, the real dashboard ---------- */
  await page.evaluate(SEED);
  await page.reload();
  await page.waitForTimeout(350);

  yes('the dashboard is showing', await page.isVisible('#page-dashboard'));
  yes('the welcome list is gone', await page.isHidden('#dashEmpty'));
  yes('the dashboard body is showing', await page.isVisible('#dashBody'));

  /* ---------- the tiles ---------- */
  const tiles = await page.$$eval('#dashStats .stat', ns => ns.map(n => n.textContent));
  ok('four tiles', tiles.length, 4);
  yes('a tile says Invoiced', /Invoiced/.test(tiles[0]));
  yes('invoiced is 4,720.00', /4,720\.00/.test(tiles[0]));
  yes('invoiced counts four issued', /4 issued/.test(tiles[0]));
  yes('a tile says Came in', /Came in/.test(tiles[1]));
  yes('came in is 1,360.00', /1,360\.00/.test(tiles[1]));
  yes('a tile says Still owed', /Still owed/.test(tiles[2]));
  yes('still owed is 3,360.00', /3,360\.00/.test(tiles[2]));
  yes('a tile says Overdue', /Overdue/.test(tiles[3]));
  yes('overdue is 2,180.00', /2,180\.00/.test(tiles[3]));
  yes('overdue counts two', /2 late/.test(tiles[3]));

  /* ---------- what came in ---------- */
  const bars = await page.$$eval('#dashMoneyIn .bar', ns => ns.map(n => ({
    label: n.querySelector('.bar-label').textContent,
    value: n.querySelector('.bar-value').textContent,
    share: n.querySelector('.bar-fill').style.getPropertyValue('--share')
  })));
  ok('six months of bars', bars.length, 6);
  const thisMonth = new Date().toLocaleDateString('en-IN', { month: 'short' });
  yes('the last bar is this month', bars[5].label.indexOf(thisMonth) === 0);
  yes('this month holds both payments', /1,360\.00/.test(bars[5].value));
  yes('this month is the tallest bar', bars[5].share, '100%');
  yes('an empty month is drawn empty', bars[0].share === '0%');

  /* The same six bars must lie down on a phone, not squeeze into
     six columns of money text that cannot fit. */
  await page.setViewportSize({ width: 390, height: 900 });
  await page.waitForTimeout(250);
  const laid = await page.$eval('#dashMoneyIn .bar',
    n => getComputedStyle(n).flexDirection);
  ok('on a phone the bars lie down', laid, 'row');
  const sideways = await page.evaluate(() =>
    document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
  ok('and nothing slides sideways', sideways, false);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.waitForTimeout(250);
  const moneyInNote = await page.textContent('#dashMoneyIn');
  yes('the note totals all payments', /1,360\.00 came in over the last 6 months/.test(moneyInNote));
  yes('the note counts the payments', /from 2 payments/.test(moneyInNote));

  /* ---------- what is still owed ---------- */
  const ages = await page.$$eval('#dashOwed .age', ns => ns.map(n => ({
    k: n.querySelector('.k').textContent,
    v: n.querySelector('.v').textContent,
    n: n.querySelector('.n').textContent
  })));
  ok('four age buckets', ages.length, 4);
  ok('not yet due', [ages[0].k, ages[0].v, ages[0].n], ['Not yet due', '₹1,180.00', '1 invoice']);
  ok('1-30 days late', [ages[1].k, ages[1].v], ['1–30 days late', '₹1,000.00']);
  ok('31-60 days late', [ages[2].k, ages[2].v], ['31–60 days late', '₹1,180.00']);
  ok('over 60 days late', [ages[3].k, ages[3].v], ['Over 60 days late', '₹0.00']);
  /* A bucket with money in it is coloured by how late it is. An
     empty bucket is left plain: a red box reading ₹0.00 would look
     like an alarm going off. */
  ok('the buckets are coloured by how late they are',
    await page.$$eval('#dashOwed .age', ns => ns.map(n => n.className.replace('age ', ''))),
    ['is-ok', 'is-warn', 'is-warn', 'is-ok']);

  /* ---------- who to chase today ---------- */
  const chase = await page.$$eval('#dashChase .chase-row', ns => ns.map(n => ({
    title: n.querySelector('.chase-title').textContent,
    sub: n.querySelector('.chase-sub').textContent,
    kind: n.querySelector('.badge').textContent
  })));
  ok('five rows to chase', chase.length, 5);
  ok('the order is by how late it is',
    chase.map(r => r.kind),
    ['Overdue invoice', 'Overdue invoice', 'Quotation expired', 'Follow-up', 'Follow-up']);
  ok('the oldest debt is first', chase[0].title, 'Mehta Brothers');
  yes('it says how late', /Was due 45 days ago/.test(chase[0].sub));
  ok('then the five-day-late one', chase[1].title, 'Gupta Store');
  yes('the expired quotation is named', /QTN-001/.test(chase[2].sub));
  ok('then the overdue follow-up', chase[3].title, 'Sharma Mills');
  ok('then today', chase[4].sub.indexOf('Follow up today') > -1, true);

  /* ---------- tapping a row opens it ---------- */
  await page.click('#dashChase button[data-chase="0"]');
  await page.waitForTimeout(350);
  yes('we land on the invoices page', await page.isVisible('#page-invoices'));
  yes('the invoice is open, not the list', await page.isVisible('#invoiceView'));
  const doc = await page.innerHTML('#invoiceDoc');
  yes('it is the invoice we tapped', /INV-003/.test(doc));
  yes('it names the buyer', /Mehta Brothers/.test(doc));

  /* ---------- a follow-up row opens that buyer ---------- */
  await page.evaluate(() => { window.location.hash = '#/dashboard'; });
  await page.waitForTimeout(300);
  await page.click('#dashChase button[data-chase="3"]');
  await page.waitForTimeout(350);
  yes('we land on the buyers page', await page.isVisible('#page-buyers'));
  ok('the search box holds that buyer', await page.inputValue('#buyerSearch'), 'Sharma Mills');
  const buyers = await page.$$eval('#buyerList .record', ns => ns.length);
  ok('and only that buyer is listed', buyers, 1);

  /* ---------- who has gone quiet ---------- */
  await page.evaluate(() => { window.location.hash = '#/dashboard'; });
  await page.waitForTimeout(300);

  yes('the gone-quiet group is on the card', await page.isVisible('#dashChase .quiet-block'));
  yes('and it says what it means',
    /two weeks or more/.test(await page.textContent('#dashChase .quiet-block .hint')));

  const quiet = await page.$$eval('#dashChase .quiet-row', ns => ns.map(n => ({
    title: n.querySelector('.chase-title').textContent,
    sub: n.querySelector('.chase-sub').textContent,
    kind: n.querySelector('.badge').textContent
  })));
  ok('one buyer has gone quiet', quiet.length, 1);
  ok('it is the one nobody wrote to', quiet[0].title, 'Nair Fabrics');
  ok('it says how long the silence is', quiet[0].sub, 'Interested · no note for 5 weeks');
  ok('and how late the follow-up is', quiet[0].kind, '9 days late');

  /* It is drawn above the ordinary rows, not mixed in with them. */
  const order = await page.$$eval('#dashChase .quiet-row, #dashChase .chase-row',
    ns => ns.map(n => n.classList.contains('quiet-row') ? 'quiet' : 'chase'));
  ok('the quiet group sits above the rest', order,
    ['quiet', 'chase', 'chase', 'chase', 'chase', 'chase']);

  /* A buyer with a note written this week is not in it. */
  yes('the buyer written to this week is not called quiet',
    !quiet.some(r => r.title === 'Sharma Mills'));

  /* Tapping one opens that buyer. */
  await page.click('#dashChase button[data-quiet="0"]');
  await page.waitForTimeout(350);
  yes('a quiet row lands on the buyers page', await page.isVisible('#page-buyers'));
  ok('with that buyer in the search box', await page.inputValue('#buyerSearch'), 'Nair Fabrics');

  /* The record itself says why it was flagged. */
  const badges = await page.$$eval('#buyerList .record .badge', ns => ns.map(n => n.textContent));
  yes('the record says how long it has been silent',
    badges.some(t => /No note for 5 weeks/.test(t)));

  /* The Buyers page can list them on their own. */
  await page.click('#buyerPipeline button[data-pipe="quiet"]');
  await page.waitForTimeout(300);
  const quietList = await page.$$eval('#buyerList .record h3', ns => ns.map(n => n.textContent));
  ok('the Gone quiet chip shows only them', quietList, ['Nair Fabrics']);
  ok('and the drop-down agrees with the chip', await page.inputValue('#buyerFilter'), 'quiet');

  /* ---------- the pipeline strip ---------- */
  await page.evaluate(() => { window.location.hash = '#/dashboard'; });
  await page.waitForTimeout(300);
  const pipes = await page.$$eval('#dashPipeline .pipe', ns => ns.map(n => n.textContent));
  ok('all seven stages plus All', pipes.length, 8);
  yes('the strip counts every buyer', /All 3/.test(pipes[0]));
  yes('and counts a stage', /Contacted 1/.test(pipes.join(' ')));

  await page.click('#dashPipeline button[data-status="Contacted"]');
  await page.waitForTimeout(350);
  yes('tapping a stage opens the buyers page', await page.isVisible('#page-buyers'));
  ok('with that stage filtered', await page.inputValue('#buyerFilter'), 'status:Contacted');

  /* ---------- recent activity ---------- */
  await page.evaluate(() => { window.location.hash = '#/dashboard'; });
  await page.waitForTimeout(300);
  const feed = await page.$$eval('#dashActivity .feed li', ns => ns.map(n => n.textContent));
  yes('the feed has entries', feed.length > 0);
  yes('a payment is in the feed', feed.some(t => /Payment received/.test(t)));
  yes('an invoice is in the feed', feed.some(t => /INV-001 raised/.test(t)));
  yes('a draft quotation is not', !feed.some(t => /QTN-003/.test(t)));

  /* ---------- no errors anywhere ---------- */
  ok('no page errors', errors, []);

  await browser.close();
  console.log(pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
