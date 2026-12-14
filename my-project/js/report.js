/* ============================================================
   report.js — the CSV exports.

   Four tables, all built from the invoices you already saved:

     invoices  one row per invoice — the register
     lines     one row per invoice line — the HSN-wise detail
     payments  one row per payment — the money-in register
     summary   one row per month — what was billed and what came in

   Three rules matter here.

   1. Money is written as a plain number: 1180.00, not ₹1,180.00.
      Excel and Google Sheets add up a column of plain numbers. A
      rupee sign or a thousands comma makes the cell text, and the
      column then refuses to total. The heading says what the
      column is, so nothing is lost.

   2. The file starts with a hidden byte-order mark. Without it
      Excel on Windows reads the file in the old code page and the
      ₹ sign on the invoice page turns into rubbish. The mark is
      invisible in the spreadsheet.

   3. A table is filtered by the date that matters to it. The
      register and the lines are filtered by the invoice date, the
      payments by the day the money arrived, and the monthly summary
      by the month. Filtering payments by the invoice date would
      hide money that arrived in April for a March invoice — and
      money that arrived is money that arrived.

   Nothing is worked out here a second time. The tax comes from the
   same totals() the invoice page uses.
   ============================================================ */
window.App = window.App || {};

(function (App) {
  "use strict";

  var ui = App.ui;
  var store = App.store;

  /* ---------- writing values ---------- */

  /* Money as a plain number, always two decimal places, so a column
     of them lines up and adds up. */
  function amount(value) {
    var n = Number(value);
    if (!isFinite(n)) n = 0;
    return ui.round2(n).toFixed(2);
  }

  /* A number the way it was typed, with the trailing zeros left
     alone: 10 stays 10, 2.5 stays 2.5. */
  function plain(value) {
    var text = String(value === null || value === undefined ? "" : value).trim();
    return text;
  }

  /* A date, or nothing at all. A date that does not exist is not
     written out as if it did. */
  function day(iso) {
    return ui.readDay(iso) ? String(iso) : "";
  }

  /* "24 Gujarat", so a spreadsheet column says something a person
     can read. Falls back to the bare code. */
  function place(code) {
    var text = String(code || "").trim();
    if (!text) return "";
    var name = App.stateName ? App.stateName(text) : "";
    return name ? text + " " + name : text;
  }

  /* Intra-state or inter-state, worked out the same way the
     document works it out. */
  function supply(sum) {
    if (!sum.known) return "";
    return sum.sameState ? "Intra-state (CGST + SGST)" : "Inter-state (IGST)";
  }

  /* How many days past the due date, or blank. Blank when the
     invoice is not issued, when nothing is owed, or when the date
     has not arrived. A negative number in a report would be read
     as a credit. */
  function lateDays(inv) {
    if (inv.status !== "Issued") return "";
    if (App.invoices.outstanding(inv) <= 0) return "";
    var days = ui.daysFromToday(inv.dueDate);
    if (days === null || days >= 0) return "";
    return String(-days);
  }

  /* ---------- the date range ----------

     A table is filtered by the date that matters to it. */

  function inRange(range, onISO) {
    if (!range || !range.from) return true;
    return App.period ? App.period.holds(range, onISO) : true;
  }

  /* ---------- 1. the invoice register ---------- */

  var INVOICE_HEADINGS = [
    "Invoice number", "Date", "Due date", "Status", "Buyer", "Buyer GSTIN",
    "Place of supply", "Supply type", "Taxable value", "CGST", "SGST", "IGST",
    "Cess", "Invoice total", "Received", "Balance", "Payment", "Days late",
    "Quotation", "Notes"
  ];

  function invoiceTable(invoices, range) {
    var table = [INVOICE_HEADINGS.slice()];

    for (var i = 0; i < invoices.length; i++) {
      var inv = invoices[i];
      if (!inRange(range, inv.date)) continue;
      var sum = App.invoices.totals(inv);

      table.push([
        plain(inv.number),
        day(inv.date),
        day(inv.dueDate),
        plain(inv.status),
        plain(inv.buyer.company),
        plain(inv.buyer.gstin),
        place(inv.placeOfSupply),
        supply(sum),
        amount(sum.taxable),
        amount(sum.cgst),
        amount(sum.sgst),
        amount(sum.igst),
        amount(sum.cess),
        amount(sum.total),
        amount(App.invoices.paidTotal(inv)),
        amount(App.invoices.outstanding(inv)),
        /* A cancelled invoice has no payment state. "Unpaid" beside
           a cancelled invoice would look like money owed. */
        inv.status === "Issued" ? App.invoices.payState(inv) : "",
        lateDays(inv),
        plain(inv.quoteNumber),
        plain(inv.notes)
      ]);
    }

    return table;
  }

  /* ---------- 2. the invoice lines ---------- */

  var LINE_HEADINGS = [
    "Invoice number", "Date", "Status", "Buyer", "Buyer GSTIN", "Line",
    "Product", "HSN", "Unit", "Quantity", "Rate", "Taxable value", "GST rate %",
    "CGST", "SGST", "IGST", "Line total"
  ];

  function lineTable(invoices, range) {
    var table = [LINE_HEADINGS.slice()];

    for (var i = 0; i < invoices.length; i++) {
      var inv = invoices[i];
      if (!inRange(range, inv.date)) continue;
      var sum = App.invoices.totals(inv);

      for (var l = 0; l < inv.lines.length; l++) {
        var line = inv.lines[l];
        var worked = sum.lines[l] || { amount: 0, tax: {} };
        var tax = worked.tax || {};

        table.push([
          plain(inv.number),
          day(inv.date),
          plain(inv.status),
          plain(inv.buyer.company),
          plain(inv.buyer.gstin),
          String(l + 1),
          plain(line.name),
          plain(line.hsn),
          plain(line.unit),
          plain(line.qty),
          plain(line.rate),
          amount(worked.amount),
          plain(line.gstRate),
          amount(tax.cgst),
          amount(tax.sgst),
          amount(tax.igst),
          amount(tax.total)
        ]);
      }
    }

    return table;
  }

  /* ---------- 3. the payments ---------- */

  var PAYMENT_HEADINGS = [
    "Invoice number", "Invoice date", "Buyer", "Payment date", "Amount",
    "How it came", "Note"
  ];

  function paymentTable(invoices, range) {
    var table = [PAYMENT_HEADINGS.slice()];

    for (var i = 0; i < invoices.length; i++) {
      var inv = invoices[i];
      for (var p = 0; p < inv.paid.length; p++) {
        var pay = inv.paid[p];
        /* Filtered by the day the money arrived, not the day the
           invoice was raised. */
        if (!inRange(range, pay.on)) continue;
        table.push([
          plain(inv.number),
          day(inv.date),
          plain(inv.buyer.company),
          day(pay.on),
          amount(pay.amount),
          plain(pay.mode),
          plain(pay.note)
        ]);
      }
    }

    return table;
  }

  /* ---------- 4. the monthly summary ---------- */

  var SUMMARY_HEADINGS = [
    "Month", "Month name", "Invoices raised", "Taxable value", "CGST", "SGST",
    "IGST", "Cess", "Invoiced total", "Payments received", "Still open", "Late"
  ];

  /* Which months the summary lists.

     A chosen range lists every month in it, empty ones included: a
     financial year summary with April missing because nothing
     happened in April would look like a mistake. "All time" has no
     fixed window, so it lists the months that have something in
     them, oldest first. */
  function summaryMonths(invoices, range) {
    var fixed = App.period ? App.period.months(range) : null;
    if (fixed) return fixed;

    var seen = {};
    var keys = [];
    var i, p;

    function note(onISO) {
      var key = App.period ? App.period.monthOf(onISO) : "";
      if (!key || seen[key]) return;
      seen[key] = true;
      keys.push(key);
    }

    for (i = 0; i < invoices.length; i++) {
      if (invoices[i].status === "Cancelled") continue;
      if (invoices[i].status === "Issued") note(invoices[i].date);
      var paid = invoices[i].paid || [];
      for (p = 0; p < paid.length; p++) note(paid[p].on);
    }

    keys.sort();

    var out = [];
    for (i = 0; i < keys.length; i++) {
      out.push({ key: keys[i], label: App.period ? App.period.monthLabel(keys[i]) : keys[i] });
    }
    return out;
  }

  function summaryTable(invoices, range) {
    var table = [SUMMARY_HEADINGS.slice()];
    var months = summaryMonths(invoices || [], range);
    if (!months.length) return table;

    var at = {};
    var m, i, p;

    for (m = 0; m < months.length; m++) {
      at[months[m].key] = {
        raised: 0, taxable: 0, cgst: 0, sgst: 0, igst: 0, cess: 0, total: 0,
        received: 0, open: 0, late: 0
      };
    }

    for (i = 0; i < invoices.length; i++) {
      var inv = invoices[i];
      /* A cancelled invoice is not money and its number is not
         billing, so it is in no month of this summary. */
      if (inv.status === "Cancelled") continue;

      /* What you billed, in the month you billed it. Only an issued
         invoice has been asked for. */
      if (inv.status === "Issued") {
        var bucket = at[App.period ? App.period.monthOf(inv.date) : ""];
        if (bucket) {
          var sum = App.invoices.totals(inv);
          var left = App.invoices.outstanding(inv);

          bucket.raised++;
          bucket.taxable = ui.round2(bucket.taxable + sum.taxable);
          bucket.cgst = ui.round2(bucket.cgst + sum.cgst);
          bucket.sgst = ui.round2(bucket.sgst + sum.sgst);
          bucket.igst = ui.round2(bucket.igst + sum.igst);
          bucket.cess = ui.round2(bucket.cess + sum.cess);
          bucket.total = ui.round2(bucket.total + sum.total);
          bucket.open = ui.round2(bucket.open + left);
          if (left > 0 && App.invoices.isOverdue(inv)) {
            bucket.late = ui.round2(bucket.late + left);
          }
        }
      }

      /* What came in, in the month it came in — whichever month the
         invoice it pays for was raised. */
      var paid = inv.paid || [];
      for (p = 0; p < paid.length; p++) {
        var into = at[App.period ? App.period.monthOf(paid[p].on) : ""];
        if (into) into.received = ui.round2(into.received + Number(paid[p].amount || 0));
      }
    }

    /* A month with nothing in it is a real answer — an empty April is
       worth knowing about. A whole year with nothing in it is not a
       report, so then there is no file at all. */
    var anything = false;
    for (m = 0; m < months.length; m++) {
      var seen = at[months[m].key];
      if (seen.raised || seen.received) { anything = true; break; }
    }
    if (!anything) return [SUMMARY_HEADINGS.slice()];

    for (m = 0; m < months.length; m++) {
      var row = at[months[m].key];
      table.push([
        months[m].key,
        months[m].label,
        String(row.raised),
        amount(row.taxable),
        amount(row.cgst),
        amount(row.sgst),
        amount(row.igst),
        amount(row.cess),
        amount(row.total),
        amount(row.received),
        amount(row.open),
        amount(row.late)
      ]);
    }

    return table;
  }

  /* ---------- the four kinds ---------- */

  var KINDS = {
    invoices: { table: invoiceTable, stem: "invoices",
                what: "invoice" },
    lines:    { table: lineTable, stem: "invoice-lines",
                what: "invoice line" },
    payments: { table: paymentTable, stem: "payments",
                what: "payment" },
    summary:  { table: summaryTable, stem: "monthly-summary",
                what: "month" }
  };

  /* The table for one kind. Used by the download and by the tests. */
  function build(kind, invoices, range) {
    var which = KINDS[kind];
    if (!which) return [];
    return which.table(invoices || [], range);
  }

  function count(kind, invoices, range) {
    return Math.max(0, build(kind, invoices, range).length - 1);
  }

  function what(kind) {
    return (KINDS[kind] && KINDS[kind].what) || "row";
  }

  /* ---------- the file ---------- */

  /* The date range goes into the file name, so an export for this
     month and an export for everything do not land on the same name
     and make the browser quietly rename one of them. */
  function fileName(kind, range) {
    var stem = (KINDS[kind] && KINDS[kind].stem) || "report";
    var part = (range && App.period) ? App.period.slug(range) : "";
    return "tradedesk-" + stem + "-" + ui.todayISO() +
      (part ? "-" + part : "") + ".csv";
  }

  /* Write one table out as a file and let the browser save it.
     Calls done(rows) with how many rows were written. */
  function download(kind, invoices, range, done) {
    var table = build(kind, invoices, range);
    var rows = Math.max(0, table.length - 1);

    if (!rows) { done(0); return 0; }

    var text = "﻿" + App.csv.write(table);
    var blob = new Blob([text], { type: "text/csv;charset=utf-8" });
    var url = URL.createObjectURL(blob);

    var link = document.createElement("a");
    link.href = url;
    link.download = fileName(kind, range);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    /* Give the browser a moment to start the download first. */
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 2000);

    done(rows);
    return rows;
  }

  App.report = {
    build: build,
    count: count,
    what: what,
    fileName: fileName,
    download: download,
    invoiceTable: invoiceTable,
    lineTable: lineTable,
    paymentTable: paymentTable,
    summaryTable: summaryTable,
    amount: amount,
    place: place,
    lateDays: lateDays,
    INVOICE_HEADINGS: INVOICE_HEADINGS,
    LINE_HEADINGS: LINE_HEADINGS,
    PAYMENT_HEADINGS: PAYMENT_HEADINGS,
    SUMMARY_HEADINGS: SUMMARY_HEADINGS
  };

})(window.App);
