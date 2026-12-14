/* ============================================================
   period.js — tests for the date range.

   No browser. Run it with:   node tests/period.js

   The one thing that must be right here is the financial year. In
   India it runs from 1 April to 31 March, so 31 March 2026 and
   1 April 2026 are in different years, and a range that got that
   wrong would put a whole month of invoices in the wrong year.
   ============================================================ */
const fs = require('fs');
const vm = require('vm');
const path = require('path');

const JS = path.join(__dirname, '..', 'js');
const ctx = { window: {} };
vm.createContext(ctx);

for (const f of ['states.js', 'store.js', 'ui.js', 'period.js']) {
  vm.runInContext(fs.readFileSync(path.join(JS, f), 'utf8'), ctx, { filename: f });
}

const { ui, period } = ctx.window.App;

let pass = 0, fail = 0;
function ok(name, got, want) {
  const a = JSON.stringify(got), b = JSON.stringify(want);
  if (a === b) pass++;
  else { fail++; console.log('FAIL ' + name + '\n  got  ' + a + '\n  want ' + b); }
}
function yes(name, got) { ok(name, !!got, true); }

/* ---------- the four ranges ---------- */

ok('the four ranges in order', period.list().map(r => r.key),
  ['all', 'month', 'fy', 'lastFy']);
ok('every range has a name for a button', period.list().map(r => r.short),
  ['All time', 'This month', 'This year', 'Last year']);
ok('a range that is not known falls back to all time',
  period.range('nonsense', '2026-12-14').key, 'all');

/* ---------- all time ---------- */

const all = period.range('all', '2026-12-14');
ok('all time starts nowhere', all.from, '');
ok('all time ends nowhere', all.to, '');
ok('all time is called all time', all.label, 'All time');
yes('all time holds an old date', period.holds(all, '1999-01-01'));
yes('all time holds today', period.holds(all, '2026-12-14'));
ok('all time does not hold rubbish', period.holds(all, 'not a date'), false);
ok('all time does not hold an impossible date', period.holds(all, '2026-13-01'), false);
ok('all time has no months of its own', period.months(all), null);
ok('all time is not in a file name', period.slug(all), '');

/* ---------- this month ---------- */

const month = period.range('month', '2026-12-14');
ok('this month starts on the first', month.from, '2026-12-01');
ok('this month ends on the last', month.to, '2026-12-31');
ok('this month is named', month.name, 'Dec 2026');
ok('this month is one month', period.months(month).length, 1);
ok('and it is December', period.months(month)[0].key, '2026-12');
ok('a month is named for reading', period.months(month)[0].label, 'Dec 2026');
ok('the month goes in a file name', period.slug(month), '2026-12');
ok('this month reads as dates', period.words(month), '1 Dec 2026 to 31 Dec 2026');

/* February is the month that catches a wrong end-of-month. */
ok('a leap February ends on the 29th',
  period.range('month', '2028-02-10').to, '2028-02-29');
ok('a normal February ends on the 28th',
  period.range('month', '2026-02-10').to, '2026-02-28');
ok('a 30 day month ends on the 30th',
  period.range('month', '2026-04-10').to, '2026-04-30');

/* ---------- the financial year ---------- */

const fy = period.range('fy', '2026-12-14');
ok('the year starts in April', fy.from, '2026-04-01');
ok('and ends in March', fy.to, '2027-03-31');
ok('the year is named the Indian way', fy.name, 'FY 2026-27');
ok('the year goes in a file name', period.slug(fy), 'fy-2026-27');
ok('a year has twelve months', period.months(fy).length, 12);
ok('the year starts in April', period.months(fy)[0].key, '2026-04');
ok('the year ends in March', period.months(fy)[11].key, '2027-03');
ok('the months run in order',
  period.months(fy).map(m => m.key).join(' '),
  '2026-04 2026-05 2026-06 2026-07 2026-08 2026-09 2026-10 2026-11 2026-12 ' +
  '2027-01 2027-02 2027-03');

/* The two days either side of the new year are the whole point. */
yes('1 April is in this year', period.holds(fy, '2026-04-01'));
yes('31 March next year is in this year', period.holds(fy, '2027-03-31'));
ok('31 March this year is in the year before', period.holds(fy, '2026-03-31'), false);
ok('1 April next year is in the year after', period.holds(fy, '2027-04-01'), false);

const lastFy = period.range('lastFy', '2026-12-14');
ok('last year starts a year earlier', lastFy.from, '2025-04-01');
ok('last year ends a year earlier', lastFy.to, '2026-03-31');
ok('last year is named', lastFy.name, 'FY 2025-26');
ok('last year goes in a file name', period.slug(lastFy), 'fy-2025-26');
yes('31 March 2026 is in last year', period.holds(lastFy, '2026-03-31'));
ok('and 1 April 2026 is not', period.holds(lastFy, '2026-04-01'), false);

/* January, February and March belong to the year that began last
   April. Getting this wrong moves three months of invoices. */
const january = period.range('fy', '2027-01-15');
ok('January belongs to the year that began last April', january.from, '2026-04-01');
ok('and that year ends in March 2027', january.to, '2027-03-31');
ok('March belongs to the year before it', period.range('fy', '2026-03-15').from, '2025-04-01');
ok('and the 1st of April starts the new one',
  period.range('fy', '2026-04-01').from, '2026-04-01');

/* ---------- months ---------- */

ok('a month from a date', period.monthOf('2026-04-09'), '2026-04');
ok('a month from the first of the month', period.monthOf('2026-04-01'), '2026-04');
ok('no month from rubbish', period.monthOf('9 April'), '');
ok('no month from nothing', period.monthOf(''), '');
ok('a month reads as a name', period.monthLabel('2026-04'), 'Apr 2026');
ok('a month name for December', period.monthLabel('2026-12'), 'Dec 2026');
ok('rubbish is left as it is', period.monthLabel('nonsense'), 'nonsense');

/* ---------- the chosen range ---------- */

ok('a fresh browser shows all time', period.get(), 'all');
ok('choosing a year keeps it', period.set('fy').key, 'fy');
ok('and it is remembered', period.get(), 'fy');
ok('choosing nonsense goes back to all time', period.set('nonsense').key, 'all');
ok('and that is remembered too', period.get(), 'all');
ok('choosing this month', period.set('month').key, 'month');
ok('the current range is the chosen one', period.current().key, 'month');
period.set('all');

/* ---------- watching ---------- */

const seen = [];
const watcher = period.watch(r => seen.push(r.key));
period.set('fy');
ok('a watcher is told', seen, ['fy']);
period.set('month');
ok('and told again', seen, ['fy', 'month']);
period.set('all');

/* ---------- the button row ---------- */

/* The bar needs a real element, so this is the smallest one that
   behaves like the browser's. */
function fakeEl() {
  return {
    innerHTML: "",
    hidden: false,
    attrs: {},
    parentNode: { insertBefore: function () {} },
    getAttribute: function (k) { return this.attrs[k] || null; },
    setAttribute: function (k, v) { this.attrs[k] = v; },
    addEventListener: function () { this.listened = true; }
  };
}

const bar = fakeEl();
const record = period.mount(bar, function () {});
yes('a bar draws buttons', bar.innerHTML.includes('data-period="all"'));
yes('the chosen button is marked', bar.innerHTML.includes('class="period-btn is-on"'));
yes('and says so for a screen reader', bar.innerHTML.includes('aria-pressed="true"'));
yes('every range has a button',
  ['all', 'month', 'fy', 'lastFy'].every(k => bar.innerHTML.includes('data-period="' + k + '"')));
yes('the bar listens for a tap', bar.listened);
ok('mounting hands back a record', !!record, true);
ok('mounting nothing is safe', period.mount(null), null);

period.set('fy');
yes('the marked button moves when the range changes',
  bar.innerHTML.includes('data-period="fy" aria-pressed="true"'));

period.set('all');

console.log(pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
