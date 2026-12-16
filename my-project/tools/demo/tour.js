/* ============================================================
   tour.js — record a guided tour of TradeDesk, with a voice.

   It opens the real app in a real browser, puts demo records in
   the browser's own storage, then drives the app the way a person
   would: it moves a cursor, clicks, types, and shows a caption at
   the bottom of the screen while a voice reads the same words out
   loud.

   The voice is made before the recording, one clip per line, so
   each line is held on screen for exactly as long as it takes to
   say. That is why the captions and the voice stay together.

   Nothing here touches the student's own data. The browser it
   opens is a fresh, empty one.

   Run:   node /tmp/tour/tour.js          (then node /tmp/tour/voice.js)
   Out:   /tmp/tour/out/*.webm  +  marks.json
   ============================================================ */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const QA = process.env.QA_DIR || '/tmp/qa';
const { chromium } = require(path.join(QA, 'node_modules', 'playwright'));

const OUT = process.env.OUT || '/tmp/tour/out';
const SITE = process.env.SITE || 'http://127.0.0.1:8899/index.html';
const SIZE = { width: 1280, height: 800 };

const PIPER = process.env.PIPER || '/tmp/tts/piper/piper';
const VOICE = process.env.VOICE || '/tmp/tts/en_US-lessac-medium.onnx';
const LENGTH = process.env.LENGTH_SCALE || '1.35';
const CLIPS = path.join(OUT, 'clips');

/* A smoke test: no voice, short holds, so a run takes a minute. */
const SKIP = !!process.env.SKIP_VOICE;
const PAD = 620;            /* a breath after each line, in ms */
const FADE = 240;           /* how long the caption takes to change */

const wait = (page, ms) => page.waitForTimeout(Math.round(ms));

/* ============================================================
   1. the voice
   ============================================================ */

function speak(key, text) {
  if (SKIP) return { wav: null, dur: 1.2 };
  fs.mkdirSync(CLIPS, { recursive: true });
  const wav = path.join(CLIPS, key + '.wav');
  if (!fs.existsSync(wav)) {
    execFileSync(PIPER, ['-q', '-m', VOICE, '--length_scale', LENGTH,
                         '--sentence_silence', '0.35', '-f', wav],
                 { input: text, stdio: ['pipe', 'ignore', 'inherit'] });
  }
  const out = execFileSync('ffprobe', ['-v', 'error', '-show_entries',
    'format=duration', '-of', 'csv=p=0', wav]);
  return { wav, dur: parseFloat(String(out)) };
}

/* ============================================================
   2. the demo records
   ------------------------------------------------------------
   A small cloth business in Surat. Every date is worked out from
   today, so the demo is never stale.
   ============================================================ */

const SEED = `(() => {
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const day = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };
  const mon = (back, on) => {
    const d = new Date();
    return iso(new Date(d.getFullYear(), d.getMonth() - back, on));
  };

  const line = (name, hsn, qty, rate, gst, unit) => ([
    { name: name, hsn: hsn, unit: unit || 'piece', qty: String(qty),
      rate: String(rate), gstRate: String(gst), cessRate: '' }
  ]);

  const buyer = (o) => Object.assign({
    company: '', contact: '', role: '', email: '', phone: '', website: '',
    address1: '', address2: '', city: '', state: '24', pincode: '',
    country: 'India', industry: '', products: '', gstin: '',
    source: '', sourceUrl: '', retrievedOn: '', notes: ''
  }, o);

  const people = [
    buyer({ company: 'Patel Traders', contact: 'Rakesh Patel', role: 'Owner',
      email: 'rakesh@example.com', phone: '+91 98250 00001',
      address1: 'Shop 4, Ring Road', city: 'Ahmedabad', state: '24', pincode: '380001',
      industry: 'Wholesale cloth', products: 'Bedsheets, pillow covers',
      gstin: '24AAAAA0000A1Z8', source: 'IndiaMART', sourceUrl: 'https://www.indiamart.com/',
      retrievedOn: day(-40), notes: 'Buys 200 to 400 pieces a month.' }),
    buyer({ company: 'Gupta Store', contact: 'Sunil Gupta', role: 'Purchase manager',
      email: 'sunil@example.com', phone: '+91 98110 00002',
      address1: '12 Sadar Bazaar', city: 'Delhi', state: '07', pincode: '110006',
      industry: 'Retail shop', products: 'Home linen',
      gstin: '07AAAAA0000A1Z5', source: 'Trade fair, Pragati Maidan',
      retrievedOn: day(-30), notes: 'Wants 30 day credit.' }),
    buyer({ company: 'Mehta Brothers', contact: 'Nilesh Mehta',
      phone: '+91 98200 00003', address1: '8 Bhuleshwar Road',
      city: 'Mumbai', state: '27', pincode: '400002',
      industry: 'Wholesale cloth', products: 'Cotton bedsheets',
      gstin: '27BBBBB0000B1Z9', source: 'Reference from Patel Traders',
      retrievedOn: day(-60), notes: 'Regular buyer since last year.' }),
    buyer({ company: 'Rao Exports', contact: 'Lakshmi Rao',
      email: 'lakshmi@example.com', phone: '+91 90000 00004',
      address1: 'Plot 22, Kukatpally', city: 'Hyderabad', state: '36', pincode: '500072',
      industry: 'Exporter', products: 'Made-ups',
      gstin: '36CCCCC0000C1Z3', source: 'Google search',
      retrievedOn: day(-25), notes: 'Asked for an export price list.' }),
    buyer({ company: 'Sharma Mills', contact: 'Vijay Sharma',
      phone: '+91 94140 00005', address1: 'Industrial Area, Sanganer',
      city: 'Jaipur', state: '08', pincode: '302029',
      industry: 'Mill', products: 'Grey cloth',
      source: 'WhatsApp group', retrievedOn: day(-9) }),
    buyer({ company: 'Krishna Fabrics', contact: 'Anita Desai',
      email: 'anita@example.com', phone: '+91 99040 00006',
      address1: '21 Salabatpura', city: 'Surat', state: '24', pincode: '395003',
      industry: 'Fabric shop', products: 'Bed sheets, table linen',
      gstin: '24DDDDD0000D1Z1', source: 'Walked into the shop',
      retrievedOn: day(-12), notes: 'Same city, so CGST + SGST.' }),
    buyer({ company: 'Anand Textiles', contact: 'Bimal Anand',
      phone: '+91 98300 00007', address1: '45 Burrabazar',
      city: 'Kolkata', state: '19', pincode: '700007',
      industry: 'Wholesale cloth', products: 'Bed linen',
      source: 'IndiaMART', retrievedOn: day(-70) }),
    buyer({ company: 'Devi Handlooms', contact: 'Kamla Devi',
      phone: '+91 94500 00008', address1: 'Near Vishwanath Gali',
      city: 'Varanasi', state: '09', pincode: '221001',
      industry: 'Handloom', products: 'Handloom bedsheets',
      source: 'Trade directory', retrievedOn: day(-80) })
  ];

  const status = ['Contacted', 'Interested', 'Order Confirmed', 'Negotiation',
                  'New Lead', 'Quotation Sent', 'Not Interested', 'Contacted'];
  const followUp = [day(-2), day(0), day(12), day(-5), '', day(2), '', day(-20)];

  const buyers = people.map((b, i) => ({
    id: 'b' + i, status: status[i], followUp: followUp[i],
    verified: i < 3, addedOn: day(-40 + i * 3),
    noteLog: i === 0
      ? [{ id: 'n1', on: day(-9), text: 'Called. Wants 400 pieces of the 400-thread sheet.' },
         { id: 'n2', on: day(-2), text: 'Asked for a fresh quotation. Sending today.' }]
      : (i === 3
        ? [{ id: 'n3', on: day(-5), text: 'Negotiating on 800 pieces. Price is the sticking point.' }]
        : []),
    ...b
  }));

  const prices = [
    { id: 'p1', name: 'Cotton bedsheet, 400 thread', hsn: '6302', unit: 'per piece',
      savedOn: day(-30), landed: 335, price: 420, gstRate: 5, customerPays: 441,
      profit: 85, marginOnPrice: 20.2, markupOnCost: 25.4, feePct: 0,
      input: { cost: '300', packing: '20', freight: '15', other: '0',
               quantity: '100', feePct: '0', unit: 'per piece' } },
    { id: 'p2', name: 'Pillow cover, pair', hsn: '6304', unit: 'per pair',
      savedOn: day(-22), landed: 210, price: 265, gstRate: 12, customerPays: 296.8,
      profit: 55, marginOnPrice: 20.8, markupOnCost: 26.2, feePct: 0,
      input: { cost: '190', packing: '10', freight: '10', other: '0',
               quantity: '50', feePct: '0', unit: 'per pair' } }
  ];

  const market = [
    { id: 'm1', product: 'Cotton bedsheet, double', price: 450, unit: 'per piece',
      source: 'IndiaMART listing', url: 'https://www.indiamart.com/',
      seenOn: day(-6), note: 'Wholesale rate for 100 pieces or more.', addedOn: day(-6) },
    { id: 'm2', product: 'Pillow cover, pair', price: 240, unit: 'per pair',
      source: 'Shop in Surat market', url: '', seenOn: day(-3),
      note: 'Retail rate, single piece.', addedOn: day(-3) },
    { id: 'm3', product: 'Cotton bedsheet, single', price: 390, unit: 'per piece',
      source: 'WhatsApp price list', url: '', seenOn: day(-95),
      note: 'Old rate. Check again before quoting.', addedOn: day(-95) }
  ];

  const quotes = [
    { id: 'q1', number: 'QTN-001', date: day(-40), validUntil: day(-10),
      status: 'Declined', buyer: people[6], buyerId: 'b6',
      lines: line('Cotton bedsheet, 400 thread', '6302', 200, 420, 5),
      placeOfSupply: '19', termsDelivery: 'Ex-works, 7 days',
      termsPayment: '50% advance', notes: '' },
    { id: 'q2', number: 'QTN-002', date: day(-20), validUntil: day(10),
      status: 'Sent', buyer: people[1], buyerId: 'b1',
      lines: line('Pillow cover, pair', '6304', 100, 265, 12),
      placeOfSupply: '07', termsDelivery: 'Ex-works, 7 days',
      termsPayment: '50% advance, 50% before dispatch', notes: 'Freight extra.' },
    { id: 'q3', number: 'QTN-003', date: day(-14), validUntil: day(16),
      status: 'Accepted', buyer: people[5], buyerId: 'b5',
      lines: line('Cotton bedsheet, 400 thread', '6302', 150, 420, 5),
      placeOfSupply: '24', termsDelivery: 'Ex-works, 7 days',
      termsPayment: '50% advance, 50% before dispatch',
      notes: 'Goods once sold are not taken back.' },
    { id: 'q4', number: 'QTN-004', date: day(-4), validUntil: day(26),
      status: 'Draft', buyer: people[3], buyerId: 'b3',
      lines: line('Cotton bedsheet, 400 thread', '6302', 300, 415, 5),
      placeOfSupply: '36', termsDelivery: 'Ex-works, 10 days',
      termsPayment: '30 days from invoice', notes: '' }
  ];

  const inv = (id, number, date, dueDate, status, who, buyerId, lines, paid, quoteNumber) => ({
    id: id, number: number, date: date, dueDate: dueDate, status: status,
    buyer: who, buyerId: buyerId, lines: lines, paid: paid || [],
    placeOfSupply: who.state, termsDelivery: 'Ex-works, 7 days',
    termsPayment: '50% advance, 50% before dispatch', notes: '',
    quoteNumber: quoteNumber || ''
  });

  const invoices = [
    inv('i1', 'INV-001', mon(0, 2), day(27), 'Issued', people[0], 'b0',
      line('Cotton bedsheet, 400 thread', '6302', 100, 420, 5),
      [{ on: mon(0, 6), amount: 20000, mode: 'UPI', note: 'Advance, UPI ref 8821' }], 'QTN-002'),
    inv('i2', 'INV-002', mon(1, 4), day(-5), 'Issued', people[1], 'b1',
      line('Pillow cover, pair', '6304', 100, 265, 12), [], 'QTN-002'),
    inv('i3', 'INV-003', mon(2, 6), mon(2, 6), 'Issued', people[2], 'b2',
      line('Cotton bedsheet, 400 thread', '6302', 200, 420, 5),
      [{ on: mon(2, 20), amount: 44100, mode: 'Bank transfer', note: 'NEFT' },
       { on: mon(1, 10), amount: 44100, mode: 'Bank transfer', note: 'NEFT balance' }], ''),
    inv('i4', 'INV-004', mon(0, 1), day(29), 'Draft', people[5], 'b5',
      line('Cotton bedsheet, 400 thread', '6302', 150, 420, 5), [], 'QTN-003'),
    inv('i5', 'INV-005', mon(4, 10), mon(3, 10), 'Issued', people[3], 'b3',
      line('Cotton bedsheet, 400 thread', '6302', 300, 415, 5),
      [{ on: mon(3, 15), amount: 30000, mode: 'Cheque', note: 'Part payment' }], 'QTN-004'),
    inv('i6', 'INV-006', mon(8, 12), mon(8, 26), 'Issued', people[4], 'b4',
      line('Cotton bedsheet, single', '6302', 100, 390, 5),
      [{ on: mon(8, 25), amount: 40950, mode: 'Bank transfer', note: 'Paid in full' }], '')
  ];

  localStorage.clear();
  localStorage.setItem('tradedesk.data.v1', JSON.stringify({
    version: 1,
    settings: {
      companyName: 'Sharma Textiles Pvt Ltd',
      logoDataUrl: '', website: 'www.sharmatextiles.example',
      addressLine1: '12 Ring Road', addressLine2: 'Near Railway Station',
      city: 'Surat', state: '24', pincode: '395003',
      phone: '+91 261 000 0000', email: 'sales@example.com',
      gstin: '24AAAAA0000A1Z8', pan: 'AAAAA0000A',
      bankName: 'State Bank of India', accountName: 'Sharma Textiles Pvt Ltd',
      accountNumber: '0000 0000 0000', ifsc: 'SBIN0000000',
      upi: 'sharmatextiles@example',
      paymentTerms: '50% advance, 50% before dispatch',
      deliveryTerms: 'Ex-works, 7 days',
      defaultMargin: 25, currency: 'INR',
      quotePrefix: 'QTN', invoicePrefix: 'INV',
      nextQuote: 5, nextInvoice: 7
    },
    buyers: buyers, prices: prices, market: market,
    quotes: quotes, invoices: invoices, activity: []
  }));
})()`;

/* ============================================================
   3. what is drawn on top of the app
   ============================================================ */

const OVERLAY = `(() => {
  if (window.__tourReady) return;
  window.__tourReady = true;

  const style = document.createElement('style');
  style.id = 'tourStyle';
  style.textContent = \`
    #tourCap, #tourChip, #tourCard, #tourCursor, .tour-ring { font-family: -apple-system, "Segoe UI", Roboto, Arial, sans-serif; }
    #tourCap {
      position: fixed; left: 50%; bottom: 26px; transform: translate(-50%, 12px);
      max-width: min(940px, calc(100vw - 48px));
      background: rgba(15, 23, 42, .95); color: #fff;
      border: 1px solid rgba(255,255,255,.14); border-radius: 16px;
      padding: 20px 30px; font-size: 23px; line-height: 1.45; text-align: center;
      letter-spacing: .1px; box-shadow: 0 18px 44px rgba(0,0,0,.34);
      opacity: 0; transition: opacity .3s ease, transform .3s ease;
      z-index: 2147483000; pointer-events: none;
    }
    #tourCap.on { opacity: 1; transform: translate(-50%, 0); }
    #tourChip {
      position: fixed; left: 22px; top: 18px;
      background: rgba(15, 23, 42, .9); color: #e2e8f0;
      border: 1px solid rgba(255,255,255,.14); border-radius: 999px;
      padding: 8px 16px; font-size: 14px; font-weight: 600; letter-spacing: .3px;
      z-index: 2147483000; opacity: 0; transition: opacity .35s ease;
      pointer-events: none; box-shadow: 0 8px 20px rgba(0,0,0,.22);
    }
    #tourChip.on { opacity: 1; }
    #tourCursor {
      position: fixed; left: 0; top: 0; width: 22px; height: 22px; margin: -4px 0 0 -3px;
      z-index: 2147483600; pointer-events: none; opacity: 0;
      transition: opacity .25s ease;
    }
    #tourCursor.on { opacity: 1; }
    #tourCursor svg { display: block; filter: drop-shadow(0 2px 4px rgba(0,0,0,.45)); }
    .tour-ring {
      position: fixed; left: 0; top: 0; width: 22px; height: 22px; margin: -4px 0 0 -3px;
      border-radius: 50%; border: 3px solid #2563eb; z-index: 2147483500;
      pointer-events: none; animation: tourRing .62s ease-out forwards;
    }
    @keyframes tourRing {
      from { transform: scale(.5); opacity: .95; }
      to   { transform: scale(3.4); opacity: 0; }
    }
    .tour-spot {
      outline: 3px solid #2563eb !important; outline-offset: 3px;
      border-radius: 10px; animation: tourSpot 1.7s ease-in-out infinite;
      position: relative; z-index: 3;
    }
    @keyframes tourSpot {
      0%, 100% { outline-color: rgba(37, 99, 235, .95); }
      50%      { outline-color: rgba(37, 99, 235, .3); }
    }
    #tourCard {
      position: fixed; inset: 0; z-index: 2147483200;
      background: radial-gradient(1200px 600px at 50% 30%, #1e293b 0%, #0b1220 70%);
      color: #fff; display: flex; align-items: center; justify-content: center;
      text-align: center; opacity: 0; transition: opacity .7s ease;
      pointer-events: none;
    }
    #tourCard.on { opacity: 1; }
    #tourCard .in { padding: 0 40px; max-width: 900px; }
    #tourCard .kick {
      font-size: 17px; letter-spacing: 2.4px; text-transform: uppercase;
      color: #7dd3fc; margin: 0 0 22px;
    }
    #tourCard h1 { font-size: 78px; line-height: 1; margin: 0 0 20px; letter-spacing: -1.5px; }
    #tourCard .sub { font-size: 25px; color: #cbd5e1; margin: 0 0 34px; line-height: 1.5; }
    #tourCard .foot { font-size: 18px; color: #94a3b8; margin: 0; }
    #tourCard .rule { width: 74px; height: 4px; background: #2563eb; margin: 0 auto 30px; border-radius: 2px; }
    .toasts { bottom: 132px !important; }
  \`;
  document.head.appendChild(style);

  const cursor = document.createElement('div');
  cursor.id = 'tourCursor';
  cursor.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22">' +
    '<path d="M4 2 L4 20 L9.2 15.2 L12.4 21.6 L15.6 20 L12.4 13.8 L19 13.6 Z" ' +
    'fill="#fff" stroke="#0f172a" stroke-width="1.5" stroke-linejoin="round"/></svg>';
  document.body.appendChild(cursor);

  const chip = document.createElement('div');
  chip.id = 'tourChip';
  document.body.appendChild(chip);

  const cap = document.createElement('div');
  cap.id = 'tourCap';
  document.body.appendChild(cap);

  const card = document.createElement('div');
  card.id = 'tourCard';
  card.innerHTML = '<div class="in">' +
    '<p class="kick">A free web app for small traders in India</p>' +
    '<h1>TradeDesk</h1>' +
    '<div class="rule"></div>' +
    '<p class="sub">Find buyers &middot; Work out a selling price &middot; ' +
    'Make GST quotations and invoices &middot; Get paid</p>' +
    '<p class="foot">No server &middot; No account &middot; Nothing leaves this computer</p>' +
    '</div>';
  document.body.appendChild(card);

  document.addEventListener('mousemove', (e) => {
    cursor.style.transform = 'translate(' + (e.clientX + 1) + 'px,' + (e.clientY + 1) + 'px)';
    cursor.classList.add('on');
  }, true);
  document.addEventListener('mousedown', () => {
    const ring = document.createElement('div');
    ring.className = 'tour-ring';
    ring.style.transform = cursor.style.transform;
    document.body.appendChild(ring);
    setTimeout(() => ring.remove(), 640);
  }, true);
})()`;

/* ============================================================
   4. small helpers that drive the page
   ============================================================ */

const broken = [];
let LIVE = null;   /* the page being driven, so a failure can be looked at */
async function soft(what, fn) {
  try { await fn(); }
  catch (err) {
    broken.push(what + ' — ' + String(err).split('\n')[0]);
    console.log('STEP FAILED: ' + what);
    if (LIVE) {
      const name = 'failed-' + broken.length + '.png';
      await LIVE.screenshot({ path: path.join(OUT, name) }).catch(() => {});
      const where = await LIVE.evaluate(() => {
        const el = document.elementFromPoint(window.innerWidth / 2, window.innerHeight / 2);
        return { hash: location.hash, scrollY: Math.round(window.scrollY),
                 middle: el ? (el.id || el.className || el.tagName) : 'none' };
      }).catch(() => null);
      console.log('  at ' + name + ' ' + JSON.stringify(where));
    }
  }
}

async function inject(page) {
  await page.evaluate(OVERLAY);
  await page.evaluate(() => {
    const c = document.getElementById('tourCursor');
    if (c) c.classList.add('on');
  });
}

async function chip(page, text) {
  await page.evaluate((t) => {
    const c = document.getElementById('tourChip');
    if (!c) return;
    c.textContent = t;
    c.classList.add('on');
  }, text);
}

async function capOn(page, text) {
  await page.evaluate((t) => {
    const c = document.getElementById('tourCap');
    if (!c) return;
    c.textContent = t;
    c.classList.add('on');
  }, text);
}

async function capOff(page) {
  await page.evaluate(() => {
    const c = document.getElementById('tourCap');
    if (c) c.classList.remove('on');
  });
}

async function spot(page, selector) {
  await page.evaluate((sel) => {
    document.querySelectorAll('.tour-spot').forEach((e) => e.classList.remove('tour-spot'));
    const el = document.querySelector(sel);
    if (el) el.classList.add('tour-spot');
  }, selector);
}

async function unspot(page) {
  await page.evaluate(() => {
    document.querySelectorAll('.tour-spot').forEach((e) => e.classList.remove('tour-spot'));
  });
}

async function click(page, selector, pause = 700, vanish = null) {
  await soft('click ' + selector, async () => {
    const el = page.locator(selector).first();
    await el.scrollIntoViewIfNeeded({ timeout: 4000 }).catch(() => {});
    await wait(page, 300);
    const box = await el.boundingBox().catch(() => null);
    if (box) {
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 14 });
      await wait(page, 240);
    }
    /* A "Back" button takes itself off the screen the moment it is
       pressed. Playwright would then spend eight seconds saying it
       cannot click a button that has gone. So for those, press the
       mouse where the button is, and then wait for it to disappear. */
    if (vanish && box) {
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      const gone = await page.locator(vanish)
        .waitFor({ state: 'hidden', timeout: 5000 }).then(() => true).catch(() => false);
      if (!gone) throw new Error('the page stayed on ' + vanish);
    } else {
      await el.click({ timeout: 8000 });
    }
  });
  await wait(page, pause);
}

async function type(page, selector, text, delay = 70) {
  await soft('type into ' + selector, async () => {
    const el = page.locator(selector).first();
    await el.scrollIntoViewIfNeeded().catch(() => {});
    await wait(page, 260);
    const box = await el.boundingBox().catch(() => null);
    if (box) {
      await page.mouse.move(box.x + Math.min(box.width / 2, 180), box.y + box.height / 2, { steps: 12 });
      await wait(page, 180);
    }
    await el.click({ timeout: 8000 });
    await el.fill('');
    if (text) await el.pressSequentially(text, { delay });
  });
  await wait(page, 420);
}

async function select(page, selector, value) {
  await soft('choose ' + value + ' in ' + selector, async () => {
    const el = page.locator(selector).first();
    await el.scrollIntoViewIfNeeded().catch(() => {});
    await wait(page, 240);
    const box = await el.boundingBox().catch(() => null);
    if (box) {
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 12 });
      await wait(page, 200);
    }
    await el.selectOption(value, { timeout: 8000 });
  });
  await wait(page, 560);
}

async function scroll(page, by, pause = 700) {
  const steps = 6;
  for (let i = 0; i < steps; i++) {
    await page.mouse.wheel(0, by / steps);
    await wait(page, 80);
  }
  await wait(page, pause);
}

/* Put an element in the middle of the screen. Scrolling by a number
   of pixels is fine when the page is a known height, but on the
   dashboard the height changes as the list grows, so a fixed number
   of pixels can land in the wrong place. Asking for the element
   itself always lands right. */
async function bring(page, selector, pause = 700) {
  await soft('bring ' + selector + ' into view', async () => {
    const el = page.locator(selector).first();
    await el.scrollIntoViewIfNeeded({ timeout: 4000 });
    await el.evaluate((node) => node.scrollIntoView({ block: 'center' }));
  });
  await wait(page, pause);
}

/* ============================================================
   5. the tour
   ------------------------------------------------------------
   `line` is both what the voice says and what the caption shows,
   so the two can never drift apart.
   ============================================================ */

const scenes = [
  {
    name: 'What this is',
    beats: [
      { line: 'TradeDesk. A free web app for a small trader in India.',
        quiet: true,
        run: async (page) => { await page.evaluate(() => document.getElementById('tourCard').classList.add('on')); } },
      { hold: 900, run: async (page) => { await page.evaluate(() => document.getElementById('tourCard').classList.remove('on')); await wait(page, 900); } }
    ]
  },

  {
    name: 'The problem',
    beats: [
      { line: 'A trader sells cloth to a shop.',
        run: async (page) => { await page.evaluate(() => { location.hash = '#/dashboard'; }); await wait(page, 700); } },
      { line: 'The shop needs a bill with tax on it, because the shop claims that tax back.' },
      { line: 'Written by hand, that bill is slow, and one wrong number spoils the tax return.',
        run: async (page) => { await scroll(page, 240); } },
      { line: 'This is what a month of trading looks like inside TradeDesk.' }
    ]
  },

  {
    name: 'Your details, once',
    beats: [
      { line: 'Everything starts with your own details, and you type them once.',
        run: async (page) => { await click(page, 'a[data-page="settings"]', 800); } },
      { line: 'Your state decides the tax split. Same state, CGST and SGST. Another state, IGST.',
        run: async (page) => { await spot(page, '#stateSelect'); } },
      { line: 'Everything is kept in this browser. There is no server to send it to.',
        run: async (page) => { await unspot(page); await scroll(page, 400); } }
    ]
  },

  {
    name: 'Find buyers',
    beats: [
      { line: 'TradeDesk will not invent a buyer. A made-up name wastes your day.',
        run: async (page) => { await click(page, 'a[data-page="find"]', 800); } },
      { line: 'So it gives you seventeen real places to look, with a note on each one.',
        run: async (page) => { await spot(page, '#sourceList'); } },
      { line: 'Already have a list? Paste it in, and the app matches your columns by name.',
        run: async (page) => { await unspot(page); await scroll(page, 900); await spot(page, '#csvPaste'); } }
    ]
  },

  {
    name: 'Your buyer list',
    beats: [
      { line: 'Every buyer gets a stage, so you can see who is warm and who is cold.',
        run: async (page) => { await unspot(page); await click(page, 'a[data-page="buyers"]', 800); await spot(page, '#buyerPipeline'); } },
      { line: 'You can search by name, city, or product.',
        run: async (page) => { await unspot(page); await type(page, '#buyerSearch', 'rao', 90); } },
      { line: 'Each buyer has a follow-up date, and notes with the date saved with them.',
        run: async (page) => { await type(page, '#buyerSearch', '', 40); await wait(page, 500); await scroll(page, 320); await spot(page, '#buyerList .record .work'); } },
      { line: 'The app tells you who is due for a call, so nothing is forgotten.',
        run: async (page) => { await unspot(page); await scroll(page, 200); } },
      { line: 'And a buyer that nothing has been written about for two weeks is marked, so silence is not mistaken for calm.',
        run: async (page) => {
          await unspot(page);
          await page.evaluate(() => window.scrollTo(0, 0));
          await wait(page, 500);
          await select(page, '#buyerFilter', 'quiet');
          await spot(page, '#buyerList .record .badge-quiet');
        } }
    ]
  },

  {
    name: 'Code and tax rate',
    beats: [
      { line: 'Every product needs a code called HSN, and a tax rate.',
        run: async (page) => { await click(page, 'a[data-page="hsn"]', 900); } },
      { line: 'Type what you are selling.',
        run: async (page) => { await type(page, '#hsnSearch', 'bedsheet', 80); await wait(page, 1300); } },
      { line: 'Sixteen thousand eight hundred and twenty-five codes are inside the app.',
        run: async (page) => { await spot(page, '#hsnResults'); } },
      { line: 'But it never guesses your tax rate. It shows you the slabs, and you confirm one.',
        run: async (page) => { await unspot(page); await click(page, '#hsnResults .pick', 1100); await spot(page, '#hsnStepRate'); } },
      { line: 'Confirmed. The app writes down that you confirmed it.',
        run: async (page) => { await unspot(page); await select(page, '#rateSelect', '5'); await click(page, '#rateConfirm', 1200); } }
    ]
  },

  {
    name: 'What to charge',
    beats: [
      { line: 'Now the hard part. What do you charge? Type what one unit costs you.',
        run: async (page) => { await click(page, 'a[data-page="pricing"]', 900); await type(page, 'input[name="cost"]', '300', 90); } },
      { line: 'Add packing and transport, so the price is the real cost.',
        run: async (page) => { await type(page, 'input[name="packing"]', '20', 90); await type(page, 'input[name="freight"]', '15', 90); } },
      { line: 'Say how much profit you want, and the app works out the price.',
        run: async (page) => { await type(page, 'input[name="profitPct"]', '25', 90); await wait(page, 700); await spot(page, '#priceOut'); } },
      { line: 'It always rounds up, so rounding can add to your profit, never take from it.',
        run: async (page) => { await unspot(page); await scroll(page, 280); } },
      { line: 'Save it with a name, and that price is there for every quotation after this.',
        run: async (page) => { await type(page, '#priceName', 'Cotton bedsheet, 400 thread', 50); await click(page, '#priceSave', 1200); } }
    ]
  },

  {
    name: 'Market prices',
    beats: [
      { line: 'For market prices there is no free feed, so the app asks you what you saw.',
        run: async (page) => { await scroll(page, 1100); await spot(page, '#marketList'); } },
      { line: 'It tells you how old each price is, so an old price cannot look current.',
        run: async (page) => { await unspot(page); await scroll(page, 240); } }
    ]
  },

  {
    name: 'A quotation',
    beats: [
      { line: 'A quotation picks a saved buyer and a saved price. Nothing is typed twice.',
        run: async (page) => { await click(page, 'a[data-page="quotes"]', 900); } },
      { line: 'The tax split is worked out from your state and the buyer’s state.',
        run: async (page) => { await spot(page, '#quoteRecords .record'); } },
      { line: 'Every quotation has a number, a date, and a date it is valid until.',
        run: async (page) => {
          await unspot(page);
          const accepted = page.locator('#quoteRecords .record', { hasText: 'Accepted' }).first();
          const box = await accepted.boundingBox().catch(() => null);
          if (box) { await page.mouse.move(box.x + 120, box.y + 40, { steps: 14 }); await wait(page, 300); }
          await accepted.locator('button[data-act="open"]').click({ timeout: 8000 });
          await wait(page, 1200);
        } },
      { line: 'When the buyer says yes, one button turns it into a tax invoice.',
        run: async (page) => { await spot(page, '#quoteInvoice'); await click(page, '#quoteInvoice', 1600); } }
    ]
  },

  {
    name: 'The invoice',
    beats: [
      { line: 'The invoice arrives filled in from the quotation. Nothing to retype.',
        run: async (page) => { await unspot(page); await wait(page, 700); } },
      { line: 'Mark it Issued, and the number is fixed from then on. The app asks you to confirm.',
        run: async (page) => { await scroll(page, 520); await select(page, '#invoiceStatus', 'Issued'); } },
      { line: 'Now record the money that actually arrived.',
        run: async (page) => { await spot(page, '#invoicePayBox'); await type(page, '#payAmount', '33075', 90); } },
      { line: 'You never type the balance. The app works it out from the payments.',
        run: async (page) => { await select(page, '#payMode', 'UPI'); await click(page, '#payAdd', 1600); await unspot(page); } },
      { line: 'Part paid, and the balance is worked out for you.',
        run: async (page) => { await scroll(page, 300); } }
    ]
  },

  {
    name: 'An invoice that is late',
    beats: [
      { line: 'Not every invoice gets paid on time.',
        run: async (page) => { await click(page, '#invoiceBack', 1000, '#invoiceView'); await page.evaluate(() => window.scrollTo(0, 0)); await wait(page, 400); } },
      { line: 'Ask for the late ones, and the list shows only those.',
        run: async (page) => { await select(page, '#invoiceFilter', 'overdue'); } },
      { line: 'Each one says how late it is, and how much is still to come in.',
        run: async (page) => { await spot(page, '#invoiceRecords .record'); } },
      { line: 'Put the filter back, and every invoice is there again.',
        run: async (page) => { await unspot(page); await select(page, '#invoiceFilter', 'all'); } }
    ]
  },

  {
    name: 'The dashboard',
    beats: [
      { line: 'The dashboard answers three questions every morning. What came in?',
        run: async (page) => { await page.evaluate(() => window.scrollTo(0, 0)); await wait(page, 400); await click(page, 'a[data-page="dashboard"]', 1000); await bring(page, '#dashMoneyIn'); await spot(page, '#dashMoneyIn'); } },
      { line: 'What is still owed, and how late it is.',
        run: async (page) => { await unspot(page); await bring(page, '#dashOwed'); await spot(page, '#dashOwed'); } },
      { line: 'And who to chase today. A buyer who has gone quiet comes first.',
        run: async (page) => { await unspot(page); await bring(page, '#dashChase .quiet-block'); await spot(page, '#dashChase .quiet-block'); } },
      { line: 'The follow-up date has passed and nothing has been written for two weeks. After them, the most overdue comes first.',
        run: async (page) => { await unspot(page); await bring(page, '#dashChase > .chase .chase-row'); await spot(page, '#dashChase > .chase .chase-row'); } },
      { line: 'Every line here is built from a date you already typed. There is no second list to keep.',
        run: async (page) => { await unspot(page); await bring(page, '#dashActivity'); await spot(page, '#dashActivity'); } }
    ]
  },

  {
    name: 'A period, and Excel',
    beats: [
      { line: 'One row of buttons changes the period everywhere.',
        run: async (page) => { await unspot(page); await page.evaluate(() => window.scrollTo(0, 0)); await wait(page, 500); await click(page, '#dashPeriod button[data-period="fy"]', 1400); } },
      { line: 'This financial year runs from April to March, the way a GST return is filed.',
        run: async (page) => { await spot(page, '#dashMoneyIn'); } },
      { line: 'What is still owed stays as it stands today, and the app says so.',
        run: async (page) => { await unspot(page); await scroll(page, 560); await spot(page, '#dashNote'); } },
      { line: 'Every table exports to Excel, and the file matches what is on screen.',
        run: async (page) => {
          await unspot(page);
          await click(page, 'a[data-page="invoices"]', 1000);
          await page.evaluate(() => window.scrollTo(0, 0));
          await wait(page, 400);
          await spot(page, '.export-bar');
          await click(page, '#exportInvoices', 1500);
        } }
    ]
  },

  {
    name: 'That is TradeDesk',
    beats: [
      { line: 'Free. No account. Works on a phone. Your records stay in your browser.',
        run: async (page) => { await unspot(page); await page.evaluate(() => window.scrollTo(0, 0)); } },
      { line: 'It makes the documents. It does not file your return, and it says so.' },
      { line: 'TradeDesk. Find buyers, price the work, get paid.' }
    ]
  }
];

/* ============================================================
   6. run it
   ============================================================ */

(async () => {
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });

  /* First: every line is spoken, so we know how long each one takes. */
  let k = 0;
  const all = [];
  for (let s = 0; s < scenes.length; s++) {
    for (let b = 0; b < scenes[s].beats.length; b++) {
      const beat = scenes[s].beats[b];
      if (!beat.line) continue;
      const key = 's' + (s + 1) + 'b' + (b + 1);
      const spoken = speak(key, beat.line);
      beat.key = key;
      beat.audio = spoken.dur;
      beat.wav = spoken.wav;
      k++;
      all.push(beat);
    }
  }
  const speech = all.reduce((n, b) => n + b.audio, 0);
  console.log(k + ' spoken lines, ' + Math.round(speech) + 's of speech');

  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: SIZE,
    deviceScaleFactor: 1,
    recordVideo: { dir: path.join(OUT, 'raw'), size: SIZE }
  });
  const page = await context.newPage();
  const T0 = Date.now();

  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  /* The app asks before it locks an invoice number. A real person
     would press OK, so the tour presses OK too. */
  page.on('dialog', (d) => { d.accept().catch(() => {}); });

  await page.goto(SITE, { waitUntil: 'load' });
  await page.evaluate(SEED);
  await page.reload({ waitUntil: 'load' });
  await wait(page, 900);
  await inject(page);
  await capOff(page);
  LIVE = page;

  const at = () => {
    const s = Math.round((Date.now() - T0) / 1000);
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  };

  const marks = [];
  const script = [];
  for (let n = 0; n < scenes.length; n++) {
    const scene = scenes[n];
    const start = at();
    const lines = [];
    let first = true;
    for (const beat of scene.beats) {
      let ran = false;
      /* The first beat usually moves to another page. It runs
         before the name of the scene is shown, so the chip is never
         naming a page that has already gone. */
      if (first) {
        first = false;
        if (beat.run) { await beat.run(page, beat); ran = true; }
        await chip(page, (n + 1) + ' / ' + scenes.length + '  ·  ' + scene.name);
      }
      if (beat.line) {
        lines.push(beat.line);
        if (beat.quiet) {
          await capOff(page);
        } else {
          await capOff(page);
          await wait(page, FADE);
        }
        marks.push({ key: beat.key, at: Date.now() - T0, line: beat.line });
        if (!beat.quiet) await capOn(page, beat.line);
        await wait(page, beat.audio * 1000 + PAD);
      } else if (beat.hold) {
        await wait(page, beat.hold);
      }
      /* Every action runs exactly once. */
      if (beat.run && !ran) await beat.run(page, beat);
      if (process.env.DEBUG) {
        const st = await page.evaluate(() => {
          const v = document.getElementById('invoiceView');
          const l = document.getElementById('invoiceList');
          return (location.hash || '#') + ' view:' + (v ? !v.hidden : '-') +
                 ' list:' + (l ? !l.hidden : '-');
        }).catch(() => '?');
        console.log('    ' + at() + ' after ' + (n + 1) + '.' + (scene.beats.indexOf(beat) + 1) + ' ' + st);
      }
    }
    script.push({ n: n + 1, name: scene.name, start, end: at(), lines });
    console.log('scene ' + (n + 1) + ' (' + start + '–' + at() + ') ' + scene.name);
  }

  /* Hold the last caption for a moment, then stop. */
  await wait(page, 1500);
  const tClose = Date.now() - T0;

  await context.close();
  await browser.close();

  const raw = fs.readdirSync(path.join(OUT, 'raw')).filter((f) => f.endsWith('.webm'));
  const video = path.join(OUT, 'raw', raw[0]);

  fs.writeFileSync(path.join(OUT, 'marks.json'), JSON.stringify({
    video, tClose, marks, script, errors, broken
  }, null, 1));

  console.log('video  ' + video);
  console.log('length ' + at());
  console.log('errors ' + JSON.stringify(errors));
  console.log('steps that did not work: ' + (broken.length ? '\n  ' + broken.join('\n  ') : 'none'));
})();
