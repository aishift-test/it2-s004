/* ============================================================
   report.js — the CSV exports.

   Three tables, all built from the invoices you already saved:

     invoices  one row per invoice — the register
     lines     one row per invoice line — the HSN-wise detail
     payments  one row per payment — the money-in register

   Two rules matter here.

   1. Money is written as a plain number: 1180.00, not ₹1,180.00.
      Excel and Google Sheets add up a column of plain numbers. A
      rupee sign or a thousands comma makes the cell text, and the
      column then refuses to total. The heading says what the
      column is, so nothing is lost.

   2. The file starts with a hidden byte-order mark. Without it
      Excel on Windows reads the file in the old code page and the
      ₹ sign on the invoice page turns into rubbish. The mark is
      invisible in the spreadsheet.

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

  /* ---------- 1. the invoice register ---------- */

  var INVOICE_HEADINGS = [
    "Invoice number", "Date", "Due date", "Status", "Buyer", "Buyer GSTIN",
    "Place of supply", "Supply type", "Taxable value", "CGST", "SGST", "IGST",
    "Cess", "Invoice total", "Received", "Balance", "Payment", "Days late",
    "Quotation", "Notes"
  ];

  function invoiceTable(invoices) {
    var table = [INVOICE_HEADINGS.slice()];

    for (var i = 0; i < invoices.length; i++) {
      var inv = invoices[i];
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

  function lineTable(invoices) {
    var table = [LINE_HEADINGS.slice()];

    for (var i = 0; i < invoices.length; i++) {
      var inv = invoices[i];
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

  function paymentTable(invoices) {
    var table = [PAYMENT_HEADINGS.slice()];

    for (var i = 0; i < invoices.length; i++) {
      var inv = invoices[i];
      for (var p = 0; p < inv.paid.length; p++) {
        var pay = inv.paid[p];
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

  /* ---------- the three kinds ---------- */

  var KINDS = {
    invoices: { table: invoiceTable, stem: "invoices",
                what: "invoice" },
    lines:    { table: lineTable, stem: "invoice-lines",
                what: "invoice line" },
    payments: { table: paymentTable, stem: "payments",
                what: "payment" }
  };

  /* The table for one kind. Used by the download and by the tests. */
  function build(kind, invoices) {
    var which = KINDS[kind];
    if (!which) return [];
    return which.table(invoices || []);
  }

  function count(kind, invoices) {
    return Math.max(0, build(kind, invoices).length - 1);
  }

  function what(kind) {
    return (KINDS[kind] && KINDS[kind].what) || "row";
  }

  /* ---------- the file ---------- */

  function fileName(kind) {
    var stem = (KINDS[kind] && KINDS[kind].stem) || "report";
    return "tradedesk-" + stem + "-" + ui.todayISO() + ".csv";
  }

  /* Write one table out as a file and let the browser save it.
     Calls done(rows) with how many rows were written. */
  function download(kind, invoices, done) {
    var table = build(kind, invoices);
    var rows = Math.max(0, table.length - 1);

    if (!rows) { done(0); return 0; }

    var text = "﻿" + App.csv.write(table);
    var blob = new Blob([text], { type: "text/csv;charset=utf-8" });
    var url = URL.createObjectURL(blob);

    var link = document.createElement("a");
    link.href = url;
    link.download = fileName(kind);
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
    amount: amount,
    place: place,
    lateDays: lateDays,
    INVOICE_HEADINGS: INVOICE_HEADINGS,
    LINE_HEADINGS: LINE_HEADINGS,
    PAYMENT_HEADINGS: PAYMENT_HEADINGS
  };

})(window.App);
