/* ============================================================
   dashboard.js — the first page you see.

   It answers three questions and nothing else:

     1. What came in?
     2. What is still owed?
     3. Who should I chase today?

   Every number on this page is worked out from the records you
   already saved on the other pages. Nothing is typed in twice, and
   nothing is invented: if there are no invoices, there is no money
   on this page either.
   ============================================================ */
window.App = window.App || {};

(function (App) {
  "use strict";

  var ui = App.ui;
  var store = App.store;

  /* Six months of money coming in is enough to see a trend. */
  var MONTHS = 6;

  /* How many rows the chase list and the activity feed show. */
  var CHASE_MAX = 10;
  var FEED_MAX = 8;

  var MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun",
                     "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  var els = {};

  /* The chase rows on screen right now. A row is a plain object, so
     the click handler can find it again by its place in the list. */
  var chaseRows = [];

  /* ---------- small helpers ---------- */

  function money(value) {
    return ui.money(value, store.settings().currency || "INR");
  }

  function pad2(n) {
    return (n < 10 ? "0" : "") + n;
  }

  /* "2026-12" for a date. */
  function monthKey(date) {
    return date.getFullYear() + "-" + pad2(date.getMonth() + 1);
  }

  function buyerName(buyer) {
    return String((buyer && buyer.company) || "").trim();
  }

  /* Every invoice that is still doing something. A cancelled invoice
     is not owed and is not counted anywhere on this page. */
  function liveInvoices() {
    var all = store.get().invoices;
    var out = [];
    for (var i = 0; i < all.length; i++) {
      var inv = App.invoices.clean(all[i]);
      if (inv.status === "Cancelled") continue;
      out.push(inv);
    }
    return out;
  }

  /* Only an issued invoice is money you have actually asked for. */
  function issuedInvoices() {
    var live = liveInvoices();
    var out = [];
    for (var i = 0; i < live.length; i++) {
      if (live[i].status === "Issued") out.push(live[i]);
    }
    return out;
  }

  /* ---------- 1. what came in ---------- */

  /* Money received, month by month, read from the payment dates.
     A payment is counted on the day the money arrived, not on the
     day the invoice was raised. */
  function moneyIn() {
    var now = new Date();
    var months = [];
    var at = {};          /* "2026-12" -> the month in the list */
    var back, key, when;

    for (back = MONTHS - 1; back >= 0; back--) {
      when = new Date(now.getFullYear(), now.getMonth() - back, 1);
      key = monthKey(when);
      at[key] = {
        key: key,
        label: MONTH_NAMES[when.getMonth()] + " " + String(when.getFullYear()).slice(2),
        total: 0,
        count: 0
      };
      months.push(at[key]);
    }

    var invoices = liveInvoices();
    var total = 0;
    var payments = 0;
    var highest = 0;

    for (var i = 0; i < invoices.length; i++) {
      var paid = invoices[i].paid || [];
      for (var p = 0; p < paid.length; p++) {
        var on = String(paid[p].on || "").slice(0, 7);
        /* Money that came in before the six months shown is left out
           of the bars, but still counted in the total below them. */
        payments++;
        total = ui.round2(total + Number(paid[p].amount || 0));
        if (!at[on]) continue;
        at[on].total = ui.round2(at[on].total + Number(paid[p].amount || 0));
        at[on].count++;
      }
    }

    for (var m = 0; m < months.length; m++) {
      if (months[m].total > highest) highest = months[m].total;
    }

    return { months: months, highest: highest, total: total, payments: payments };
  }

  /* ---------- 2. what is still owed ---------- */

  /* One walk through the issued invoices gives every money number on
     the page: what you billed, what came in, what is left, and how
     late the late part is. */
  function picture() {
    var invoices = issuedInvoices();

    var out = {
      billed: 0,
      received: 0,
      outstanding: 0,
      unpaid: 0,
      payments: 0,
      overdue: 0,
      overdueCount: 0,
      drafts: 0,
      issued: 0,
      buckets: [
        { key: "Not yet due", cls: "is-ok", amount: 0, count: 0 },
        { key: "1–30 days late", cls: "is-warn", amount: 0, count: 0 },
        { key: "31–60 days late", cls: "is-warn", amount: 0, count: 0 },
        { key: "Over 60 days late", cls: "is-bad", amount: 0, count: 0 }
      ]
    };

    var all = liveInvoices();
    for (var d = 0; d < all.length; d++) if (all[d].status === "Draft") out.drafts++;

    for (var i = 0; i < invoices.length; i++) {
      var inv = invoices[i];
      var left = App.invoices.outstanding(inv);

      out.issued++;
      out.payments += inv.paid.length;
      out.billed = ui.round2(out.billed + App.invoices.totals(inv).total);
      out.received = ui.round2(out.received + App.invoices.paidTotal(inv));
      out.outstanding = ui.round2(out.outstanding + left);

      if (left <= 0) continue;
      out.unpaid++;

      /* How many days past the due date. Zero or less means it is
         not late yet. */
      var days = ui.daysFromToday(inv.dueDate);
      var late = days === null ? 0 : -days;

      var which = 0;
      if (late > 60) which = 3;
      else if (late > 30) which = 2;
      else if (late > 0) which = 1;

      out.buckets[which].amount = ui.round2(out.buckets[which].amount + left);
      out.buckets[which].count++;

      if (late > 0) {
        out.overdue = ui.round2(out.overdue + left);
        out.overdueCount++;
      }
    }

    return out;
  }

  /* ---------- 3. who to chase today ---------- */

  /* Three honest reasons to pick up the phone, in one list:
     a payment that is late, a quotation that has run out of time,
     and a buyer whose follow-up date has arrived. */
  function chase() {
    var rows = [];
    var i;

    var invoices = issuedInvoices();
    for (i = 0; i < invoices.length; i++) {
      var inv = invoices[i];
      if (!App.invoices.isOverdue(inv)) continue;
      rows.push({
        kind: "Overdue invoice",
        cls: "badge-late",
        title: buyerName(inv.buyer) || "Unnamed buyer",
        sub: "Invoice " + inv.number + " · " + App.invoices.dueWords(inv),
        amount: App.invoices.outstanding(inv),
        days: ui.daysFromToday(inv.dueDate),
        page: "invoices",
        id: inv.id
      });
    }

    var quotes = store.get().quotes;
    for (i = 0; i < quotes.length; i++) {
      var quote = App.quotes.clean(quotes[i]);
      /* A draft has not been sent, so there is nothing to chase. */
      if (quote.status !== "Sent" || !App.quotes.isExpired(quote)) continue;
      rows.push({
        kind: "Quotation expired",
        cls: "badge-warn",
        title: buyerName(quote.buyer) || "Unnamed buyer",
        sub: "Quotation " + quote.number + " · " + App.quotes.validWords(quote),
        amount: App.quotes.totals(quote).total,
        days: ui.daysFromToday(quote.validUntil),
        page: "quotes",
        id: quote.id
      });
    }

    var buyers = store.get().buyers;
    for (i = 0; i < buyers.length; i++) {
      var row = App.buyers.normalise(buyers[i]);
      var due = App.buyers.followUpState(row);
      if (!due || due.sort > 0) continue;
      rows.push({
        kind: "Follow-up",
        cls: due.cls,
        title: buyerName(row) || "Unnamed buyer",
        sub: row.status + " · " + due.text,
        amount: null,
        days: due.sort,
        page: "buyers",
        id: row.id,
        who: buyerName(row)
      });
    }

    /* The most overdue comes first. On the same day, a row that is
       worth money comes before a row that is only a phone call. */
    rows.sort(function (a, b) {
      if (a.days !== b.days) return a.days - b.days;
      return (b.amount || 0) - (a.amount || 0);
    });

    return rows;
  }

  /* ---------- 4. recent activity ---------- */

  /* A short feed of what actually happened, built from the dates
     already on your records. There is no separate log to keep. */
  function activity() {
    var events = [];
    var i, j;

    var invoices = issuedInvoices();
    for (i = 0; i < invoices.length; i++) {
      var inv = invoices[i];
      events.push({
        on: inv.date,
        text: "Invoice " + inv.number + " raised for " + (buyerName(inv.buyer) || "a buyer"),
        amount: App.invoices.totals(inv).total
      });
      for (j = 0; j < inv.paid.length; j++) {
        var pay = inv.paid[j];
        events.push({
          on: pay.on,
          text: "Payment received for " + inv.number + (pay.mode ? " · " + pay.mode : ""),
          amount: pay.amount
        });
      }
    }

    var quotes = store.get().quotes;
    for (i = 0; i < quotes.length; i++) {
      var quote = App.quotes.clean(quotes[i]);
      if (quote.status === "Draft") continue;
      events.push({
        on: quote.date,
        text: "Quotation " + quote.number + " " + quote.status.toLowerCase() +
              " to " + (buyerName(quote.buyer) || "a buyer"),
        amount: null
      });
    }

    var buyers = store.get().buyers;
    for (i = 0; i < buyers.length; i++) {
      var row = App.buyers.normalise(buyers[i]);
      for (j = 0; j < row.noteLog.length; j++) {
        var note = row.noteLog[j];
        if (!ui.readDay(note.on) || !String(note.text || "").trim()) continue;
        events.push({
          on: note.on,
          text: (buyerName(row) || "A buyer") + ": " + note.text,
          amount: null
        });
      }
    }

    events.sort(function (a, b) {
      if (a.on === b.on) return 0;
      return a.on < b.on ? 1 : -1;
    });

    return events;
  }

  /* ---------- the page ---------- */

  function drawTiles() {
    if (!els.stats) return;

    var p = picture();
    var tiles = [
      { k: "Invoiced", v: money(p.billed), sub: p.issued + " issued" },
      { k: "Came in", v: money(p.received),
        sub: p.payments + (p.payments === 1 ? " payment" : " payments") },
      { k: "Still owed", v: money(p.outstanding), sub: p.unpaid + " unpaid" },
      { k: "Overdue", v: money(p.overdue), sub: p.overdueCount + " late" }
    ];

    var html = "";
    for (var t = 0; t < tiles.length; t++) {
      html += '<div class="stat"><span class="k">' + ui.esc(tiles[t].k) +
              '</span><span class="v">' + ui.esc(tiles[t].v) +
              ' <small>' + ui.esc(tiles[t].sub) + "</small></span></div>";
    }
    els.stats.innerHTML = html;
  }

  function drawMoneyIn() {
    if (!els.moneyIn) return;

    var data = moneyIn();

    if (!data.payments) {
      els.moneyIn.innerHTML =
        '<p class="pick-empty">Nothing yet. Open an <a href="#/invoices">invoice</a>, ' +
        "mark it <b>Issued</b>, then record each payment as it arrives. " +
        "Those payments are what this page counts.</p>";
      return;
    }

    var html = '<div class="bars">';
    for (var m = 0; m < data.months.length; m++) {
      var month = data.months[m];
      var share = data.highest > 0 ? Math.round((month.total / data.highest) * 100) : 0;
      if (share > 100) share = 100;

      /* The share is handed to the stylesheet as a custom property,
         so the same number can be a height on a wide screen and a
         width on a phone. */
      html += '<div class="bar' + (month.total > 0 ? "" : " is-empty") + '">' +
        '<span class="bar-value">' +
          (month.total > 0 ? ui.esc(money(month.total)) : "&mdash;") + "</span>" +
        '<span class="bar-track"><span class="bar-fill" style="--share:' + share + '%"></span></span>' +
        '<span class="bar-label">' + ui.esc(month.label) + "</span>" +
        "</div>";
    }
    html += "</div>";

    html += '<p class="hint">' + ui.esc(money(data.total)) + " came in over the last " +
      data.months.length + " months, from " + data.payments +
      (data.payments === 1 ? " payment." : " payments.") + "</p>";

    els.moneyIn.innerHTML = html;
  }

  function drawOwed() {
    if (!els.owed) return;

    var p = picture();
    var html = '<div class="aging">';
    for (var b = 0; b < p.buckets.length; b++) {
      var bucket = p.buckets[b];
      /* An empty bucket is not a problem, so it is not coloured. A
         red box reading ₹0.00 looks like an alarm going off. */
      var cls = bucket.amount > 0 ? bucket.cls : "is-ok";
      html += '<div class="age ' + cls + '">' +
        '<span class="k">' + ui.esc(bucket.key) + "</span>" +
        '<span class="v">' + ui.esc(money(bucket.amount)) + "</span>" +
        '<span class="n">' + bucket.count +
          (bucket.count === 1 ? " invoice" : " invoices") + "</span>" +
        "</div>";
    }
    html += "</div>";

    if (!p.unpaid) {
      html = '<p class="pick-empty">Nothing is owed. ' +
        (p.drafts ? p.drafts + " draft invoice" + (p.drafts === 1 ? " has" : "s have") +
          " not been issued yet." : "Every issued invoice is paid.") + "</p>";
    }

    els.owed.innerHTML = html;
  }

  function drawChase() {
    if (!els.chase) return;

    chaseRows = chase();

    if (!chaseRows.length) {
      els.chase.innerHTML = '<p class="pick-empty">Nothing to chase. ' +
        "No late payment, no expired quotation and no follow-up date has arrived.</p>";
      return;
    }

    var html = '<div class="chase">';
    var shown = Math.min(chaseRows.length, CHASE_MAX);

    for (var i = 0; i < shown; i++) {
      var row = chaseRows[i];
      html += '<button class="chase-row" type="button" data-chase="' + i + '">' +
        '<span class="chase-main">' +
          '<span class="chase-title">' + ui.esc(row.title) + "</span>" +
          '<span class="chase-sub">' + ui.esc(row.sub) + "</span>" +
        "</span>" +
        '<span class="badge ' + row.cls + '">' + ui.esc(row.kind) + "</span>" +
        (row.amount === null ? "" :
          '<span class="chase-amt">' + ui.esc(money(row.amount)) + "</span>") +
        "</button>";
    }
    html += "</div>";

    if (chaseRows.length > shown) {
      html += '<p class="hint">' + (chaseRows.length - shown) +
        " more waiting. The <a href=\"#/invoices\">Invoices</a> page can filter by overdue.</p>";
    }

    els.chase.innerHTML = html;
  }

  function drawPipeline() {
    if (!els.pipeline) return;

    var counts = App.buyers.pipeline();
    var total = store.get().buyers.length;

    if (!total) {
      els.pipeline.innerHTML = '<p class="pick-empty">No buyers saved yet. ' +
        'Start on the <a href="#/find">Find Buyers</a> page.</p>';
      return;
    }

    var html = '<div class="pipeline">';
    html += '<button type="button" class="pipe" data-status="all">All <b>' + total + "</b></button>";

    for (var i = 0; i < App.buyers.STATUSES.length; i++) {
      var name = App.buyers.STATUSES[i];
      html += '<button type="button" class="pipe pipe-' +
        (App.buyers.STATUS_CLASS[name] || "muted") + '" data-status="' + ui.esc(name) + '">' +
        ui.esc(name) + " <b>" + (counts[name] || 0) + "</b></button>";
    }
    html += "</div>";

    els.pipeline.innerHTML = html;
  }

  function drawActivity() {
    if (!els.activity) return;

    var events = activity();
    if (!events.length) {
      els.activity.innerHTML = '<p class="pick-empty">Nothing has happened yet. ' +
        "Raise a quotation or an invoice, or write a note on a buyer.</p>";
      return;
    }

    var shown = Math.min(events.length, FEED_MAX);
    var html = '<ul class="feed">';
    for (var i = 0; i < shown; i++) {
      var event = events[i];
      var text = String(event.text || "");
      if (text.length > 110) text = text.slice(0, 107) + "…";

      html += "<li>" +
        '<span class="feed-date">' + ui.esc(App.invoices.prettyDate(event.on)) + "</span>" +
        '<span class="feed-text">' + ui.esc(text) + "</span>" +
        (event.amount === null ? "" :
          '<span class="feed-amt">' + ui.esc(money(event.amount)) + "</span>") +
        "</li>";
    }
    html += "</ul>";

    els.activity.innerHTML = html;
  }

  /* A brand-new install has nothing to show, so it gets a short list
     of what to do first instead of five empty boxes. */
  function drawEmpty() {
    var all = store.get();
    var nothing = !all.buyers.length && !all.quotes.length && !all.invoices.length;

    if (els.empty) els.empty.hidden = !nothing;
    if (els.body) els.body.hidden = nothing;
    return nothing;
  }

  /* ---------- opening a row ---------- */

  function openChaseRow(index) {
    var row = chaseRows[index];
    if (!row) return;

    if (row.page === "invoices" && App.invoices.openId) App.invoices.openId(row.id);
    else if (row.page === "quotes" && App.quotes.openId) App.quotes.openId(row.id);
    else if (row.page === "buyers" && App.buyers.focus) App.buyers.focus(row.who, "");
    else App.go(row.page);
  }

  /* ---------- wiring ---------- */

  function refresh() {
    if (!els.stats) return;
    if (drawEmpty()) {
      drawTiles();
      return;
    }
    drawTiles();
    drawMoneyIn();
    drawOwed();
    drawChase();
    drawPipeline();
    drawActivity();
  }

  function open() {
    refresh();
  }

  function init() {
    var page = document.getElementById("page-dashboard");
    if (!page || page.dataset.ready) return;
    page.dataset.ready = "1";

    els.stats = document.getElementById("dashStats");
    els.empty = document.getElementById("dashEmpty");
    els.body = document.getElementById("dashBody");
    els.moneyIn = document.getElementById("dashMoneyIn");
    els.owed = document.getElementById("dashOwed");
    els.chase = document.getElementById("dashChase");
    els.pipeline = document.getElementById("dashPipeline");
    els.activity = document.getElementById("dashActivity");

    /* Tapping a row takes you to the thing it is talking about. */
    if (els.chase) {
      els.chase.addEventListener("click", function (event) {
        var button = event.target.closest("button[data-chase]");
        if (button) openChaseRow(Number(button.getAttribute("data-chase")));
      });
    }

    if (els.pipeline) {
      els.pipeline.addEventListener("click", function (event) {
        var button = event.target.closest("button[data-status]");
        if (!button || !App.buyers.focus) return;
        var status = button.getAttribute("data-status");
        App.buyers.focus("", status === "all" ? "" : status);
      });
    }

    refresh();
  }

  App.dashboard = {
    init: init,
    open: open,
    refresh: refresh,
    moneyIn: moneyIn,
    picture: picture,
    chase: chase,
    activity: activity
  };

})(window.App);
