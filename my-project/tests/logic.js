/* ============================================================
   logic.js — tests for the parts of the app that have no screen.

   These run in Node, with no browser. Every file is loaded into
   one shared sandbox, exactly like the browser loads them, and
   then the plain functions are called directly.

   Run it with:   node tests/logic.js
   ============================================================ */
const fs = require('fs');
const vm = require('vm');
const path = require('path');

const JS = path.join(__dirname, '..', 'js');
const ctx = { window: {} };
vm.createContext(ctx);

for (const f of ['states.js', 'store.js', 'ui.js', 'csv.js', 'gst.js', 'buyers.js', 'pricing.js', 'quote.js']) {
  vm.runInContext(fs.readFileSync(path.join(JS, f), 'utf8'), ctx, { filename: f });
}

const { ui, store, csv, gst, buyers, pricing } = ctx.window.App;

let pass = 0, fail = 0;
function ok(name, got, want) {
  const a = JSON.stringify(got), b = JSON.stringify(want);
  if (a === b) pass++;
  else { fail++; console.log('FAIL ' + name + '\n  got  ' + a + '\n  want ' + b); }
}
function near(name, got, want) {
  if (Math.abs(Number(got) - want) < 0.005) pass++;
  else { fail++; console.log('FAIL ' + name + '\n  got  ' + got + '\n  want ' + want); }
}

/* ---------- ui: money and rounding ---------- */
ok('money', ui.money(1234.5, 'INR'), '₹1,234.50');
ok('money zero', ui.money(0, 'INR'), '₹0.00');
ok('money lakh', ui.money(105000, 'INR'), '₹1,05,000.00');
ok('money other currency', ui.money(10, 'USD'), 'USD 10.00');
ok('round2', ui.round2(1.005), 1.01);
ok('round2 down', ui.round2(2.344), 2.34);
ok('currencySign rupees', ui.currencySign('INR'), '₹');
ok('currencySign missing means rupees', ui.currencySign(''), '₹');
ok('currencySign dollars', ui.currencySign('USD'), 'USD ');
ok('currencySign dirham', ui.currencySign('aed'), 'AED ');

/* The rounding words follow the money you are quoting in. */
store.load();
store.settings().currency = 'INR';
ok('round words rupees', pricing.roundWords(10), 'Round up to the next ₹10');
ok('round words none', pricing.roundWords(0), 'Do not round');
store.settings().currency = 'USD';
ok('round words dollars', pricing.roundWords(50), 'Round up to the next USD 50');
store.settings().currency = 'INR';

/* ---------- ui: safe text ---------- */
ok('esc script', ui.esc('<script>'), '&lt;script&gt;');
ok('esc quotes', ui.esc('a "b" \'c\''), 'a &quot;b&quot; &#39;c&#39;');
ok('esc null', ui.esc(null), '');

/* ---------- ui: dates ---------- */
ok('readDay good', ui.readDay('2026-12-04') !== null, true);
ok('readDay 31 Feb', ui.readDay('2026-02-31'), null);
ok('readDay 30 Feb', ui.readDay('2026-02-30'), null);
ok('readDay leap 2024', ui.readDay('2024-02-29') !== null, true);
ok('readDay non-leap 2026', ui.readDay('2026-02-29'), null);
ok('readDay rubbish', ui.readDay('4/12/2026'), null);
ok('readDay empty', ui.readDay(''), null);
ok('todayISO shape', /^\d{4}-\d{2}-\d{2}$/.test(ui.todayISO()), true);
ok('daysFromToday today', ui.daysFromToday(ui.todayISO()), 0);
ok('daysFromToday null', ui.daysFromToday('nope'), null);

/* ---------- ui: amount in words (Indian numbering) ---------- */
ok('words 0', ui.amountInWords(0), 'Rupees Zero Only');
ok('words 105', ui.amountInWords(105), 'Rupees One Hundred Five Only');
ok('words 1000', ui.amountInWords(1000), 'Rupees One Thousand Only');
ok('words 1 lakh', ui.amountInWords(100000), 'Rupees One Lakh Only');
ok('words 105000', ui.amountInWords(105000), 'Rupees One Lakh Five Thousand Only');
ok('words 1 crore', ui.amountInWords(10000000), 'Rupees One Crore Only');
ok('words 1.05 crore', ui.amountInWords(10500000), 'Rupees One Crore Five Lakh Only');
ok('words paise', ui.amountInWords(188.8), 'Rupees One Hundred Eighty-Eight and Eighty Paise Only');
ok('words rounds paise up', ui.amountInWords(1.999), 'Rupees Two Only');
ok('words 99 paise', ui.amountInWords(0.99), 'Rupees Zero and Ninety-Nine Paise Only');
ok('words 21', ui.amountInWords(21), 'Rupees Twenty-One Only');
ok('words negative', ui.amountInWords(-5), 'Minus Rupees Five Only');
ok('words not a number', ui.amountInWords('abc'), '');

/* ---------- ui: the format checks ---------- */
ok('gstin check digit', ui.gstinCheckDigit('24AAAAA0000A1Z'), '8');
ok('gstin valid', ui.check.gstin('24AAAAA0000A1Z8').ok, true);
ok('gstin valid lower case', ui.check.gstin('24aaaaa0000a1z8').ok, true);
ok('gstin too short', ui.check.gstin('24AAAAA0000A1Z').ok, false);
ok('gstin wrong check digit', ui.check.gstin('24AAAAA0000A1Z9').ok, false);
ok('gstin bad state code', ui.check.gstin('99AAAAA0000A1Z8').ok, false);
ok('gstin empty is fine', ui.check.gstin('').empty, true);
ok('pan valid', ui.check.pan('AAAAA0000A').ok, true);
ok('pan too short', ui.check.pan('AAAA0000A').ok, false);
ok('ifsc valid', ui.check.ifsc('SBIN0001234').ok, true);
ok('ifsc bad', ui.check.ifsc('SBIN1001234').ok, false);
ok('pincode valid', ui.check.pincode('395003').ok, true);
ok('pincode leading zero', ui.check.pincode('095003').ok, false);
ok('pincode short', ui.check.pincode('39500').ok, false);
ok('email valid', ui.check.email('a@b.co').ok, true);
ok('email no at', ui.check.email('a.b.co').ok, false);
ok('email no dot', ui.check.email('a@b').ok, false);

/* ---------- csv ---------- */
ok('csv parse simple', csv.parse('a,b\n1,2'), [['a', 'b'], ['1', '2']]);
ok('csv quoted comma', csv.parse('a\n"x,y"'), [['a'], ['x,y']]);
ok('csv doubled quote', csv.parse('a\n"he said ""hi"""'), [['a'], ['he said "hi"']]);
ok('csv newline in cell', csv.parse('a\n"one\ntwo"'), [['a'], ['one\ntwo']]);
ok('csv crlf', csv.parse('a,b\r\n1,2'), [['a', 'b'], ['1', '2']]);
ok('csv strips BOM', csv.parse('﻿a\n1'), [['a'], ['1']]);
ok('csv semicolon', csv.parse('a;b\n1;2'), [['a', 'b'], ['1', '2']]);
ok('csv tab', csv.parse('a\tb\n1\t2'), [['a', 'b'], ['1', '2']]);
ok('csv writes quotes', csv.write([['a,b', 'c']]), '"a,b",c');
ok('csv writes crlf', csv.write([['a'], ['1']]), 'a\r\n1');
ok('csv guesses semicolon', csv.guessDelimiter('a;b;c\n1;2;3'), ';');
ok('csv guesses comma', csv.guessDelimiter('a,b,c\n1,2,3'), ',');

/* ---------- gst ---------- */
let t = gst.calculate(100000, 5, true, 0);
ok('gst intra cgst', t.cgst, 2500);
ok('gst intra sgst', t.sgst, 2500);
ok('gst intra total', t.total, 105000);
t = gst.calculate(100000, 5, false, 0);
ok('gst inter igst', t.igst, 5000);
ok('gst inter no cgst', t.cgst, 0);
ok('gst inter total', t.total, 105000);
t = gst.calculate(100000, 5, false, 12);
ok('gst cess', t.cess, 12000);
ok('gst cess total tax', t.totalTax, 17000);
ok('gst cess total', t.total, 117000);
ok('gst nil rated', gst.calculate(500, 0, true, 0).total, 500);
ok('gst negative amount', gst.calculate(-5, 18, true, 0).taxable, 0);
ok('gst junk amount', gst.calculate('abc', 18, true, 0).total, 0);
ok('gst slab list', gst.SLABS.map(s => s.rate), [0, 0.25, 1.5, 3, 5, 12, 18, 40]);
ok('gst state from gstin', gst.stateFromGstin('27AAAAA0000A1Z5'), '27');
ok('gst state from bad gstin', gst.stateFromGstin('99AAAAA0000A1Z5'), '');

/* ---------- buyers: keys and de-duplication ---------- */
ok('nameKey drops legal words',
  buyers.nameKey('Sharma Textiles Pvt Ltd'), buyers.nameKey('SHARMA TEXTILES PRIVATE LIMITED'));
ok('nameKey keeps different firms',
  buyers.nameKey('Sharma Textiles') === buyers.nameKey('Sharma Textile'), false);
ok('phoneKey last ten', buyers.phoneKey('+91 98200 12345'), buyers.phoneKey('09820012345'));
ok('phoneKey with spaces', buyers.phoneKey('98200 12345'), '9820012345');
ok('dupKey prefers gstin',
  buyers.dupKey({ gstin: '24AAAAA0000A1Z5', email: 'a@b.co' }), 'gstin:24AAAAA0000A1Z5');
ok('dupKey falls to email',
  buyers.dupKey({ email: 'A@B.co' }), 'email:a@b.co');
ok('dupKey falls to phone',
  buyers.dupKey({ phone: '09820012345' }), 'phone:9820012345');
ok('dupKey falls to name',
  buyers.dupKey({ company: 'Patel Traders' }), 'name:patel traders');
ok('dupKey nothing', buyers.dupKey({}), '');

/* ---------- buyers: statuses, dates and history ---------- */
ok('statuses count', buyers.STATUSES.length, 7);
ok('readStatus any case', buyers.readStatus('interested'), 'Interested');
ok('readStatus unknown', buyers.readStatus('nonsense'), '');
ok('readDate iso', buyers.readDate('2026-12-04'), '2026-12-04');
ok('readDate day first', buyers.readDate('4/12/2026'), '2026-12-04');
ok('readDate dashed', buyers.readDate('04-12-2026'), '2026-12-04');
ok('readDate impossible', buyers.readDate('31/02/2026'), '');
ok('readYesNo yes', buyers.readYesNo('Yes'), true);
ok('readYesNo 1', buyers.readYesNo('1'), true);
ok('readYesNo no', buyers.readYesNo('no'), false);

const log = buyers.parseHistory('2026-12-01: called | 2026-12-03: sent price');
ok('parseHistory count', log.length, 2);
ok('parseHistory date', log[0].on, '2026-12-01');
ok('parseHistory text', log[0].text, 'called');
ok('parseHistory second', log[1].text, 'sent price');
ok('parseHistory no date uses today', buyers.parseHistory('just a note')[0].on, ui.todayISO());
ok('parseHistory empty', buyers.parseHistory(''), []);
ok('parseHistory skips blanks', buyers.parseHistory('a |  | b').length, 2);

ok('detail counts filled fields', buyers.detail({ company: 'A', city: 'B' }), 2);
ok('detail counts nothing', buyers.detail({}), 0);
ok('detail ignores spaces', buyers.detail({ company: '   ' }), 0);

const late = new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 10);
ok('followUpState overdue',
  buyers.followUpState({ status: 'New Lead', followUp: late }).text, '2 days overdue');
ok('followUpState today',
  buyers.followUpState({ status: 'New Lead', followUp: ui.todayISO() }).text, 'Follow up today');
ok('followUpState none', buyers.followUpState({ status: 'New Lead', followUp: '' }), null);
ok('followUpState closed buyer is not due',
  buyers.followUpState({ status: 'Order Confirmed', followUp: late }), null);

/* ---------- buyers: gone quiet ---------- */

/* A date `n` days ago, as the app writes dates. */
const back = (n) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);

/* A buyer whose follow-up came round `overdue` days ago, last
   written about `quiet` days ago. */
function quietBuyer(overdue, quiet, opts) {
  const row = Object.assign({
    status: 'Contacted',
    followUp: back(overdue),
    addedOn: back(quiet),
    noteLog: []
  }, opts || {});
  return row;
}

ok('quiet: overdue and silent is stale',
  buyers.staleState(quietBuyer(20, 30)).words, '4 weeks');
ok('quiet: exactly a fortnight counts',
  buyers.staleState(quietBuyer(20, 14)).quiet, 14);
ok('quiet: thirteen days is not yet',
  buyers.staleState(quietBuyer(20, 13)), null);
ok('quiet: a note yesterday is not silent',
  buyers.staleState(quietBuyer(20, 30, { noteLog: [{ id: 'n', on: back(1), text: 'called' }] })), null);
ok('quiet: an old note still counts as silence',
  buyers.staleState(quietBuyer(20, 60, { noteLog: [{ id: 'n', on: back(25), text: 'called' }] })).words,
  '3 weeks');
ok('quiet: a follow-up not yet due is never stale',
  buyers.staleState(quietBuyer(-5, 30)), null);
ok('quiet: due today is not stale',
  buyers.staleState(quietBuyer(0, 30)), null);
ok('quiet: a closed buyer is left alone',
  buyers.staleState(quietBuyer(20, 30, { status: 'Order Confirmed' })), null);
ok('quiet: no follow-up date, no nudge',
  buyers.staleState(quietBuyer(20, 30, { followUp: '' })), null);
ok('quiet: no dates at all, no guessing',
  buyers.staleState(quietBuyer(20, 30, { addedOn: '' })), null);
ok('quiet: a record added today is not stale',
  buyers.staleState(quietBuyer(20, 0)), null);
ok('quiet: the newest note is the one that counts',
  buyers.staleState(quietBuyer(20, 40, {
    noteLog: [{ id: 'a', on: back(40), text: 'old' }, { id: 'b', on: back(2), text: 'new' }]
  })), null);
ok('quiet: words in days under a fortnight', buyers.quietWords(9), '9 days');
ok('quiet: words in weeks after', buyers.quietWords(21), '3 weeks');
ok('quiet: last touch reads the newest date',
  buyers.lastTouch(quietBuyer(20, 40, { noteLog: [{ id: 'a', on: back(3), text: 'x' }] })), back(3));
ok('quiet: last touch with no dates', buyers.lastTouch(quietBuyer(20, 30, { addedOn: '' })), null);

/* ---------- pricing ---------- */
let p = pricing.workPrice({ cost: 100, profitPct: 25, profitBasis: 'cost', gstRate: 18, roundTo: 0 });
ok('pricing markup ok', p.ok, true);
near('pricing markup price', p.price, 125);
near('pricing markup profit', p.profit, 25);
near('pricing markup gst', p.gst, 22.5);
near('pricing markup customer pays', p.customerPays, 147.5);
near('pricing markup markupOnCost', p.markupOnCost, 25);
near('pricing markup marginOnPrice', p.marginOnPrice, 20);

p = pricing.workPrice({ cost: 100, profitPct: 20, profitBasis: 'price', gstRate: 18, roundTo: 0 });
near('pricing margin price', p.price, 125);
near('pricing margin profit', p.profit, 25);

p = pricing.workPrice({ cost: 100, profitPct: 25, profitBasis: 'cost', feePct: 10, gstRate: 18, roundTo: 0 });
near('pricing with fee price', p.price, 138.89);
near('pricing with fee profit', p.profit, 25);

p = pricing.workPrice({ cost: 100, profitPct: 15, profitBasis: 'price', feePct: 10, gstRate: 18, roundTo: 0 });
near('pricing fee and margin price', p.price, 133.33);

p = pricing.workPrice({ cost: 115, profitPct: 25, profitBasis: 'cost', gstRate: 18, roundTo: 10 });
near('pricing rounds up', p.price, 150);
ok('pricing rounding never down', p.price >= p.priceBeforeRounding, true);

ok('pricing no cost', pricing.workPrice({ cost: 0 }).ok, false);
ok('pricing 100% fee', pricing.workPrice({ cost: 100, feePct: 100 }).ok, false);
ok('pricing fee plus margin over 100',
  pricing.workPrice({ cost: 100, feePct: 60, profitPct: 50, profitBasis: 'price' }).ok, false);
ok('pricing letters in a number box',
  pricing.workPrice({ cost: 'abc', profitPct: 25 }).ok, false);

p = pricing.workPrice({ cost: 100, mode: 'check', price: 150, gstRate: 18 });
near('pricing check mode profit', p.profit, 50);
ok('pricing check mode needs a price', pricing.workPrice({ cost: 100, mode: 'check' }).ok, false);

console.log(pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
