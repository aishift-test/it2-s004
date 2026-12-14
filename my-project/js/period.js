/* ============================================================
   period.js — the date range: this month, this financial year.

   One choice, made in one place, used in three: the money-in bars
   on the dashboard, the tiles above them, and the CSV exports.

   Why a financial year and not a calendar year? In India a business
   year runs from 1 April to 31 March, and every GST return is filed
   for that year. A report that ran from January to December would
   never match the papers a trader has to file.

   The date range is a view, not data. It is kept in its own small
   place in the browser, so it is never written into your records,
   never put in a backup file, and never sent anywhere.
   ============================================================ */
window.App = window.App || {};

(function (App) {
  "use strict";

  var ui = App.ui;

  /* Where the chosen range is remembered, between visits. */
  var KEY = "tradedesk.period.v1";

  var MONTH_NAMES = ["January", "February", "March", "April", "May", "June",
                     "July", "August", "September", "October", "November", "December"];
  var MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun",
                     "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  /* The four ranges, in the order the buttons show them. */
  var KEYS = ["all", "month", "fy", "lastFy"];

  var LABELS = {
    all: "All time",
    month: "This month",
    fy: "This financial year",
    lastFy: "Last financial year"
  };

  var SHORT = {
    all: "All time",
    month: "This month",
    fy: "This year",
    lastFy: "Last year"
  };

  /* The chosen range, once it has been read. */
  var chosen = "all";

  /* Every place a range bar was drawn, and what to tell when it changes. */
  var mounted = [];
  var listeners = [];

  /* ---------- dates ---------- */

  function pad2(n) {
    return (n < 10 ? "0" : "") + n;
  }

  /* A real date as "YYYY-MM-DD", in your own time zone. Not
     toISOString(), which would shift the day for anyone east of
     Greenwich — and India is five and a half hours east. */
  function iso(date) {
    return date.getFullYear() + "-" + pad2(date.getMonth() + 1) + "-" + pad2(date.getDate());
  }

  function startOfMonth(year, month) {
    return new Date(year, month, 1);
  }

  /* The last day of a month, worked out by asking for day 0 of the
     next one. That gets February right in a leap year. */
  function endOfMonth(year, month) {
    return new Date(year, month + 1, 0);
  }

  function today() {
    var day = ui.readDay(ui.todayISO());
    return day || new Date();
  }

  /* ---------- the ranges ---------- */

  /* The financial year that a date falls in. April starts it, so
     January to March belong to the year that began last April. */
  function fyOf(day) {
    var year = day.getFullYear();
    var start = day.getMonth() >= 3 ? year : year - 1;
    return { startYear: start, endYear: start + 1 };
  }

  function range(key, onISO) {
    var day = ui.readDay(onISO) || today();
    var year = day.getFullYear();
    var month = day.getMonth();

    if (key === "month") {
      return {
        key: "month",
        label: LABELS.month,
        name: MONTH_SHORT[month] + " " + year,
        from: iso(startOfMonth(year, month)),
        to: iso(endOfMonth(year, month))
      };
    }

    if (key === "fy" || key === "lastFy") {
      var fy = fyOf(day);
      if (key === "lastFy") fy = { startYear: fy.startYear - 1, endYear: fy.endYear - 1 };
      return {
        key: key,
        label: LABELS[key],
        /* The name is put on the range itself, so a report can say
           "FY 2026-27" without working the year out a second time. */
        name: "FY " + fy.startYear + "-" + String(fy.endYear).slice(2),
        from: iso(startOfMonth(fy.startYear, 3)),
        to: iso(endOfMonth(fy.endYear, 2))
      };
    }

    return { key: "all", label: LABELS.all, name: "", from: "", to: "" };
  }

  /* A short piece of text for a file name, so an export for this
     month and an export for everything do not land on the same name
     and make the browser rename one of them. Empty for all time. */
  function slug(one) {
    if (!one || !one.from) return "";
    if (one.key === "month") return String(one.from).slice(0, 7);
    return "fy-" + String(one.from).slice(0, 4) + "-" + String(one.to).slice(2, 4);
  }

  /* The range that is chosen right now. */
  function current() {
    return range(chosen, ui.todayISO());
  }

  /* Is that date inside the range? An "all time" range holds every
     real date; a date that does not exist is in nothing. */
  function holds(one, onISO) {
    var day = ui.readDay(onISO);
    if (!day) return false;
    if (!one || !one.from) return true;
    return String(onISO).slice(0, 10) >= one.from && String(onISO).slice(0, 10) <= one.to;
  }

  function pretty(onISO) {
    var day = ui.readDay(onISO);
    if (!day) return String(onISO || "");
    return day.getDate() + " " + MONTH_SHORT[day.getMonth()] + " " + day.getFullYear();
  }

  /* "1 Apr 2026 to 31 Mar 2027", for showing under the buttons so
     there is never a doubt about which days are being counted. */
  function words(one) {
    if (!one || !one.from) return "every date";
    return pretty(one.from) + " to " + pretty(one.to);
  }

  /* The month a date falls in, as "2026-04". Empty for a bad date. */
  function monthOf(onISO) {
    var day = ui.readDay(onISO);
    if (!day) return "";
    return day.getFullYear() + "-" + pad2(day.getMonth() + 1);
  }

  /* "Apr 2026" for "2026-04". */
  function monthLabel(key) {
    var text = String(key || "");
    if (!/^\d{4}-\d{2}$/.test(text)) return text;
    return MONTH_SHORT[Number(text.slice(5, 7)) - 1] + " " + text.slice(0, 4);
  }

  /* Every month in the range, oldest first. A month is
     { key: "2026-04", label: "Apr 2026", from, to }.

     "All time" has no fixed window, so it gives null and the caller
     decides: the dashboard shows the last six months, and the monthly
     summary lists the months that have something in them. */
  function months(one) {
    if (!one || !one.from) return null;

    var first = ui.readDay(one.from);
    var last = ui.readDay(one.to);
    if (!first || !last) return null;

    var out = [];
    var at = startOfMonth(first.getFullYear(), first.getMonth());

    /* Twelve steps and no more: a range is a month or a year. */
    for (var i = 0; i < 12 && at <= last; i++) {
      var key = at.getFullYear() + "-" + pad2(at.getMonth() + 1);
      out.push({
        key: key,
        label: monthLabel(key),
        from: iso(startOfMonth(at.getFullYear(), at.getMonth())),
        to: iso(endOfMonth(at.getFullYear(), at.getMonth()))
      });
      at = startOfMonth(at.getFullYear(), at.getMonth() + 1);
    }

    return out;
  }

  /* ---------- the chosen range, remembered ---------- */

  function known(key) {
    for (var i = 0; i < KEYS.length; i++) if (KEYS[i] === key) return key;
    return "";
  }

  function read() {
    var saved = "";
    try { saved = window.localStorage.getItem(KEY) || ""; } catch (err) { saved = ""; }
    chosen = known(saved) || "all";
    return chosen;
  }

  function write(key) {
    try { window.localStorage.setItem(KEY, key); } catch (err) { /* nothing to do */ }
  }

  /* ---------- the bar of buttons ---------- */

  function draw(record) {
    var now = current();
    var html = "";

    for (var i = 0; i < KEYS.length; i++) {
      var on = KEYS[i] === now.key;
      html += '<button type="button" class="period-btn' + (on ? " is-on" : "") +
        '" data-period="' + ui.esc(KEYS[i]) + '" aria-pressed="' + (on ? "true" : "false") + '">' +
        ui.esc(SHORT[KEYS[i]]) + "</button>";
    }

    record.el.innerHTML = html;

    /* The exact dates, so "this year" is never a guess. */
    if (record.words) {
      record.words.textContent = now.from ? words(now) : "";
      record.words.hidden = !now.from;
    }
  }

  function tell() {
    var now = current();
    for (var i = 0; i < mounted.length; i++) draw(mounted[i]);
    for (var j = 0; j < listeners.length; j++) listeners[j](now);
  }

  /* Put a range bar in a container. `onChange` is called with the new
     range whenever the choice changes. */
  function mount(container, onChange) {
    if (!container) return null;

    var record = { el: container, fn: onChange || null, words: null };

    /* A line under the buttons saying which days are counted. Only
       where the page asks for one. */
    if (container.getAttribute("data-period-words") === "yes") {
      var note = document.createElement("p");
      note.className = "period-words";
      note.hidden = true;
      container.parentNode.insertBefore(note, container.nextSibling);
      record.words = note;
    }

    if (!container.getAttribute("data-period-ready")) {
      container.setAttribute("data-period-ready", "1");
      container.addEventListener("click", function (event) {
        var button = event.target.closest("button[data-period]");
        if (button) set(button.getAttribute("data-period"));
      });
    }

    mounted.push(record);
    draw(record);
    return record;
  }

  /* Be told when the range changes. */
  function watch(fn) {
    if (typeof fn === "function") listeners.push(fn);
    return fn;
  }

  function set(key) {
    var wanted = known(key) || "all";
    if (wanted === chosen) {
      /* Tapping the range you are already on still redraws, so a page
         that was drawn from a stale choice catches up. */
      tell();
      return current();
    }

    chosen = wanted;
    write(chosen);
    tell();
    return current();
  }

  function list() {
    var out = [];
    for (var i = 0; i < KEYS.length; i++) {
      out.push({ key: KEYS[i], label: LABELS[KEYS[i]], short: SHORT[KEYS[i]] });
    }
    return out;
  }

  read();

  App.period = {
    KEYS: KEYS,
    list: list,
    label: function (key) { return LABELS[known(key) || "all"]; },
    short: function (key) { return SHORT[known(key) || "all"]; },
    range: range,
    current: current,
    holds: holds,
    months: months,
    monthOf: monthOf,
    monthLabel: monthLabel,
    words: words,
    pretty: pretty,
    slug: slug,
    get: function () { return chosen; },
    set: set,
    mount: mount,
    watch: watch,
    reset: function () { chosen = "all"; write(chosen); tell(); }
  };

})(window.App);
