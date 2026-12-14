/* ============================================================
   invoice.js — the Invoices page.

   A quotation is an offer. An invoice is a demand for money, and
   it is a tax document: the buyer uses it to claim input credit.
   So this page is stricter than the quotations page in three ways.

     1. The invoice number is locked once the invoice is Issued.
        A tax invoice number, once used, cannot be given to a second
        invoice. If you must undo one, mark it Cancelled and raise a
        new one — the cancelled number stays on record.

     2. "Paid" is never typed. It is worked out from the payments
        you record, against the invoice total. So the page can never
        claim money that did not arrive.

     3. The tax maths is not written again here. It calls the same
        function the quotation uses, so a quotation and an invoice
        built from it can never disagree about the tax.

   The PDF is your own browser's Print window. Nothing is uploaded,
   and no paid service is used.
   ============================================================ */
window.App = window.App || {};

(function (App) {
  "use strict";

  var ui = App.ui;
  var store = App.store;

  var STATUSES = ["Draft", "Issued", "Cancelled"];

  var STATUS_CLASS = {
    "Draft": "badge-muted",
    "Issued": "badge-quote",
    "Cancelled": "badge-lost"
  };

  var MODES = ["Bank transfer", "UPI", "Cash", "Cheque", "Card", "Other"];

  /* How long a buyer usually gets to pay. Change it on the invoice. */
  var DUE_DAYS = 30;

  /* ---------- small helpers ---------- */

  function num(value) {
    var n = parseFloat(value);
    return isFinite(n) && n > 0 ? n : 0;
  }

  function newId() {
    return "i" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function pad3(n) {
    return ui.pad3(n);
  }

  function addDays(iso, days) {
    return App.quotes.addDays(iso, days);
  }

  function money(value) {
    return ui.money(value, store.settings().currency || "INR");
  }

  function prettyDate(iso) {
    var day = ui.readDay(iso);
    if (!day) return iso;
    var months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun",
                  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return day.getDate() + " " + months[day.getMonth()] + " " + day.getFullYear();
  }

  /* The buyer's fields, copied from the quotation or a saved buyer. */
  function blankBuyer() {
    return {
      company: "", contact: "", email: "", phone: "", gstin: "",
      address1: "", address2: "", city: "", state: "", pincode: ""
    };
  }

  function blankLine() {
    return { name: "", hsn: "", unit: "", qty: "1", rate: "", gstRate: "18", cessRate: "" };
  }

  /* ---------- the invoice ---------- */

  function nextNumber() {
    var settings = store.settings();
    var prefix = String(settings.invoicePrefix || "INV").trim() || "INV";
    return prefix + "-" + pad3(settings.nextInvoice);
  }

  function freeNumber(wanted, invoices, ignoreId) {
    var prefix = String(store.settings().invoicePrefix || "INV").trim() || "INV";
    return ui.freeNumber(wanted, invoices, ignoreId, prefix);
  }

  function blank() {
    var settings = store.settings();
    var today = ui.todayISO();

    return {
      id: "",
      number: nextNumber(),
      date: today,
      dueDate: addDays(today, DUE_DAYS),
      quoteId: "",
      quoteNumber: "",
      buyerId: "",
      buyer: blankBuyer(),
      lines: [blankLine()],
      placeOfSupply: String(settings.state || ""),
      termsDelivery: String(settings.deliveryTerms || ""),
      termsPayment: String(settings.paymentTerms || ""),
      notes: "",
      paid: [],
      status: "Draft"
    };
  }

  /* Build an invoice from an accepted quotation. Nothing is typed
     twice: the buyer, the lines, the tax place and the terms all
     come across. The buyer's details are copied, not linked. */
  function fromQuote(quote) {
    var q = App.quotes.clean(quote);
    var inv = blank();

    inv.quoteId = String(q.id || "");
    inv.quoteNumber = String(q.number || "");
    inv.buyerId = String(q.buyerId || "");
    inv.placeOfSupply = q.placeOfSupply;
    inv.termsDelivery = q.termsDelivery;
    inv.termsPayment = q.termsPayment;
    inv.notes = q.notes;

    var key;
    for (key in inv.buyer) {
      if (Object.prototype.hasOwnProperty.call(inv.buyer, key)) {
        inv.buyer[key] = String(q.buyer[key] || "");
      }
    }

    inv.lines = [];
    for (var i = 0; i < q.lines.length; i++) {
      var line = q.lines[i];
      inv.lines.push({
        name: line.name, hsn: line.hsn, unit: line.unit,
        qty: line.qty, rate: line.rate,
        gstRate: line.gstRate, cessRate: line.cessRate
      });
    }
    if (!inv.lines.length) inv.lines = [blankLine()];

    return inv;
  }

  /* The invoice already raised from this quotation, or null. One
     quotation should not quietly become two invoices. */
  function forQuote(quoteId) {
    if (!quoteId) return null;
    var all = store.get().invoices;
    for (var i = 0; i < all.length; i++) {
      if (all[i].quoteId === quoteId) return clean(all[i]);
    }
    return null;
  }

  /* Fill in anything missing, so an older saved invoice still opens. */
  function clean(invoice) {
    var fresh = blank();
    var out = {};
    var key;

    for (key in fresh) {
      if (Object.prototype.hasOwnProperty.call(fresh, key)) out[key] = fresh[key];
    }
    for (key in invoice) {
      if (Object.prototype.hasOwnProperty.call(invoice, key)) out[key] = invoice[key];
    }

    out.buyer = blankBuyer();
    for (key in fresh.buyer) {
      if (Object.prototype.hasOwnProperty.call(fresh.buyer, key)) {
        out.buyer[key] = String((invoice.buyer && invoice.buyer[key]) || "").slice(0, 200);
      }
    }

    if (!Array.isArray(out.lines) || !out.lines.length) out.lines = [blankLine()];
    var lines = [];
    for (var i = 0; i < out.lines.length; i++) {
      var line = out.lines[i] || {};
      lines.push({
        name: String(line.name || "").slice(0, 200),
        hsn: String(line.hsn || "").slice(0, 12),
        unit: String(line.unit || "").slice(0, 24),
        qty: String(line.qty === undefined || line.qty === "" ? "1" : line.qty).slice(0, 12),
        rate: String(line.rate === undefined ? "" : line.rate).slice(0, 16),
        gstRate: String(line.gstRate === undefined ? "18" : line.gstRate).slice(0, 8),
        cessRate: String(line.cessRate === undefined ? "" : line.cessRate).slice(0, 8)
      });
    }
    out.lines = lines;

    /* Payments are cleaned one by one, and a payment with no amount
       is dropped: an empty payment would make the balance wrong. */
    out.paid = [];
    if (Array.isArray(invoice.paid)) {
      for (var p = 0; p < invoice.paid.length && p < 200; p++) {
        var pay = invoice.paid[p] || {};
        var amount = ui.round2(num(pay.amount));
        if (amount <= 0) continue;
        out.paid.push({
          on: ui.readDay(pay.on) ? pay.on : ui.todayISO(),
          amount: amount,
          mode: String(pay.mode || "").slice(0, 24),
          note: String(pay.note || "").slice(0, 80)
        });
      }
    }

    out.number = String(out.number || "").slice(0, 24);
    out.date = ui.readDay(out.date) ? out.date : ui.todayISO();
    out.dueDate = ui.readDay(out.dueDate) ? out.dueDate : addDays(out.date, DUE_DAYS);
    out.placeOfSupply = String(out.placeOfSupply || "").slice(0, 2);
    out.status = STATUSES.indexOf(out.status) === -1 ? "Draft" : out.status;
    out.quoteId = String(out.quoteId || "").slice(0, 40);
    out.quoteNumber = String(out.quoteNumber || "").slice(0, 24);
    out.buyerId = String(out.buyerId || "").slice(0, 40);
    out.notes = String(out.notes || "").slice(0, 1000);
    out.termsDelivery = String(out.termsDelivery || "").slice(0, 300);
    out.termsPayment = String(out.termsPayment || "").slice(0, 300);

    return out;
  }

  /* The tax on an invoice is the tax on a quotation: same lines,
     same rates, same CGST + SGST or IGST rule. So there is one
     function, in quote.js, and this page calls it. If the rule ever
     changes, it changes in one place and both pages follow. */
  function totals(invoice) {
    return App.quotes.totals(invoice);
  }

  /* ---------- money received ---------- */

  function paidTotal(invoice) {
    var sum = 0;
    for (var i = 0; i < (invoice.paid || []).length; i++) {
      sum += num(invoice.paid[i].amount);
    }
    return ui.round2(sum);
  }

  /* What is still owed. Never below zero: if the buyer paid too
     much, that is shown separately as an overpayment. */
  function outstanding(invoice) {
    var left = ui.round2(totals(invoice).total - paidTotal(invoice));
    return left > 0 ? left : 0;
  }

  /* Money received above the total. Zero in the normal case. */
  function overpaid(invoice) {
    var over = ui.round2(paidTotal(invoice) - totals(invoice).total);
    return over > 0 ? over : 0;
  }

  /* Paid, part paid or unpaid — worked out, never typed. */
  function payState(invoice) {
    var paid = paidTotal(invoice);
    if (paid <= 0) return "Unpaid";
    if (paid + 0.005 >= totals(invoice).total) return "Paid";
    return "Part paid";
  }

  function isOverdue(invoice) {
    if (invoice.status !== "Issued") return false;
    if (outstanding(invoice) <= 0) return false;
    var days = ui.daysFromToday(invoice.dueDate);
    return days !== null && days < 0;
  }

  function dueWords(invoice) {
    var days = ui.daysFromToday(invoice.dueDate);
    if (days === null) return "";
    if (invoice.status === "Cancelled") return "Cancelled";
    if (outstanding(invoice) <= 0) return "Nothing left to pay";
    if (days < 0) return "Was due " + (-days) + " day" + (days === -1 ? "" : "s") + " ago";
    if (days === 0) return "Due today";
    if (days === 1) return "Due tomorrow";
    return "Due in " + days + " days";
  }

  /* The number on a tax invoice is fixed once it is issued. */
  function numberLocked(invoice) {
    return !!invoice.id && (invoice.status === "Issued" || invoice.status === "Cancelled");
  }

  /* ---------- the money picture ----------

     Only Issued invoices count as money you have asked for. A draft
     has not been sent, and a cancelled invoice is not owed. */
  function summary() {
    var all = store.get().invoices;
    var out = { count: 0, drafts: 0, issued: 0, billed: 0, paid: 0, outstanding: 0, overdue: 0 };

    for (var i = 0; i < all.length; i++) {
      var inv = clean(all[i]);
      if (inv.status === "Cancelled") continue;
      out.count++;
      if (inv.status !== "Issued") { out.drafts++; continue; }

      out.issued++;
      out.billed += totals(inv).total;
      out.paid += paidTotal(inv);
      out.outstanding += outstanding(inv);
      if (isOverdue(inv)) out.overdue++;
    }

    out.billed = ui.round2(out.billed);
    out.paid = ui.round2(out.paid);
    out.outstanding = ui.round2(out.outstanding);
    return out;
  }

  /* ---------- the page ---------- */

  var els = {};
  var editing = null;   /* the invoice being written */
  var viewing = null;   /* the invoice on screen */
  var pending = "";     /* an invoice waiting to be opened on this page */

  function showView(which) {
    els.list.hidden = which !== "list";
    els.editor.hidden = which !== "editor";
    els.view.hidden = which !== "view";
  }

  /* ---------- the list ---------- */

  /* The invoices on screen.

     `usePeriod` is true for the list you look at, so the list and the
     register you export are the same rows. The payments export and
     the monthly summary ask for the list without the date range,
     because money that arrived this month belongs in this month even
     when the invoice it pays for is older. */
  function invoiceRows(usePeriod) {
    var all = store.get().invoices;
    var search = String(els.search.value || "").trim().toLowerCase();
    var filter = els.filter.value;
    var one = App.period.current();
    var byDate = usePeriod === false ? null : one;

    var out = [];
    for (var i = 0; i < all.length; i++) {
      var inv = clean(all[i]);

      if (byDate && !App.period.holds(byDate, inv.date)) continue;

      if (filter === "overdue") {
        if (!isOverdue(inv)) continue;
      } else if (filter === "unpaid") {
        if (inv.status !== "Issued" || outstanding(inv) <= 0) continue;
      } else if (filter !== "all" && inv.status !== filter) {
        continue;
      }

      if (search) {
        var hay = (inv.number + " " + inv.quoteNumber + " " + inv.buyer.company + " " +
                   inv.lines.map(function (l) { return l.name; }).join(" ")).toLowerCase();
        if (hay.indexOf(search) === -1) continue;
      }
      out.push(inv);
    }

    out.sort(function (a, b) {
      if (a.date === b.date) return String(b.number).localeCompare(String(a.number));
      return a.date < b.date ? 1 : -1;
    });
    return out;
  }

  function drawList() {
    var rows = invoiceRows();
    var all = store.get().invoices;
    var sum = summary();

    els.count.textContent = all.length
      ? rows.length + " of " + all.length + " invoice" + (all.length === 1 ? "" : "s") +
        " · " + money(sum.outstanding) + " still owed"
      : "";

    if (!all.length) {
      els.records.innerHTML =
        '<p class="muted">No invoices yet. The easiest way to make one is to open an ' +
        '<b>accepted quotation</b> and press <b>Make an invoice</b>. You can also press ' +
        '<b>New invoice</b> to start from nothing.</p>';
      return;
    }
    if (!rows.length) {
      els.records.innerHTML = '<p class="muted">No invoice matches that.</p>';
      return;
    }

    var html = "";
    for (var i = 0; i < rows.length; i++) {
      var inv = rows[i];
      var sum = totals(inv);
      var total = sum.total;
      var state = payState(inv);
      var split = sum.known ? (sum.sameState ? " (CGST + SGST)" : " (IGST)") : "";

      html += '<article class="record" data-id="' + ui.esc(inv.id) + '">' +
        '<div class="record-head">' +
          "<h3>" + ui.esc(inv.buyer.company || "No buyer named") + "</h3>" +
          '<span class="badge ' + (STATUS_CLASS[inv.status] || "badge-muted") + '">' +
            ui.esc(inv.status) + "</span>" +
          (inv.status === "Issued"
            ? '<span class="badge ' + (state === "Paid" ? "badge-ok" :
                                       state === "Part paid" ? "badge-soon" : "badge-warn") + '">' +
              ui.esc(state) + "</span>"
            : "") +
          (isOverdue(inv) ? '<span class="badge badge-late">Overdue</span>' : "") +
        "</div>" +
        '<p class="record-line"><b>' + ui.esc(inv.number) + "</b> · " +
          ui.esc(prettyDate(inv.date)) +
          " · <b>" + ui.esc(money(total)) + "</b>" +
          ui.esc(split) + "</p>" +
        '<p class="record-line muted small">' +
          ui.esc(dueWords(inv) || "no due date") +
          (inv.quoteNumber ? " · from quotation " + ui.esc(inv.quoteNumber) : "") +
          (inv.status === "Issued" && outstanding(inv) > 0
            ? " · " + ui.esc(money(outstanding(inv))) + " outstanding"
            : "") +
        "</p>" +
        '<div class="btn-row">' +
          '<button class="btn btn-ghost btn-sm" type="button" data-act="open">Open</button>' +
          '<button class="btn btn-ghost btn-sm" type="button" data-act="edit">Edit</button>' +
          '<button class="btn btn-ghost btn-sm" type="button" data-act="del">Delete</button>' +
        "</div></article>";
    }
    els.records.innerHTML = html;
  }

  /* ---------- the editor ---------- */

  function fillBuyerPicker() {
    var buyers = store.get().buyers;
    var html = '<option value="">— type the details below —</option>';

    for (var i = 0; i < buyers.length; i++) {
      var buyer = App.buyers ? App.buyers.normalise(buyers[i]) : buyers[i];
      html += '<option value="' + ui.esc(buyer.id) + '">' +
              ui.esc(buyer.company || buyer.email || "(no name)") + "</option>";
    }
    els.buyerPick.innerHTML = html;
  }

  function rateOptions(chosen) {
    var html = "";
    for (var i = 0; i < App.gst.SLABS.length; i++) {
      var slab = App.gst.SLABS[i];
      html += '<option value="' + slab.rate + '"' +
        (String(chosen) === String(slab.rate) ? " selected" : "") + ">" +
        ui.esc(slab.label) + "</option>";
    }
    return html;
  }

  /* The line boxes. They look like the ones on the quotations page
     on purpose, so the two pages feel the same to use. */
  function drawLines() {
    var html = "";

    for (var i = 0; i < editing.lines.length; i++) {
      var line = editing.lines[i];

      html += '<div class="line" data-i="' + i + '">' +
        '<div class="line-head">' +
          '<span class="line-no">' + (i + 1) + "</span>" +
          '<span class="line-sum" data-sum="' + i + '"></span>' +
          (editing.lines.length > 1
            ? '<button class="line-drop" type="button" data-act="dropline" ' +
              'aria-label="Remove line ' + (i + 1) + '">&times;</button>'
            : "") +
        "</div>" +

        '<label class="field"><span>Product or description</span>' +
          '<input type="text" data-f="name" value="' + ui.esc(line.name) + '" ' +
          'placeholder="For example: Cotton bedsheet, 400 thread, double bed"></label>' +

        '<div class="grid grid-2">' +
          '<label class="field"><span>HSN code</span>' +
            '<input type="text" data-f="hsn" maxlength="12" value="' + ui.esc(line.hsn) + '" placeholder="6302"></label>' +
          '<label class="field"><span>Unit</span>' +
            '<input type="text" data-f="unit" value="' + ui.esc(line.unit) + '" placeholder="piece, kg"></label>' +
        "</div>" +

        '<div class="grid grid-4">' +
          '<label class="field"><span>Quantity</span>' +
            '<input type="number" data-f="qty" min="0" step="0.01" value="' + ui.esc(line.qty) + '"></label>' +
          '<label class="field"><span>Rate before tax</span>' +
            '<input type="number" data-f="rate" min="0" step="0.01" value="' + ui.esc(line.rate) + '" placeholder="160"></label>' +
          '<label class="field"><span>GST rate</span>' +
            '<select data-f="gstRate">' + rateOptions(line.gstRate) + "</select></label>" +
          '<label class="field"><span>Cess % <em>(usually 0)</em></span>' +
            '<input type="number" data-f="cessRate" min="0" max="100" step="0.5" value="' +
            ui.esc(line.cessRate) + '" placeholder="0"></label>' +
        "</div>" +
      "</div>";
    }

    els.lines.innerHTML = html;
    drawTotals();
  }

  function row(label, value) {
    return "<tr><th>" + ui.esc(label) + "</th><td>" + ui.esc(value) + "</td></tr>";
  }

  function drawTotals() {
    var sum = totals(editing);

    var slots = els.lines.querySelectorAll("[data-sum]");
    for (var i = 0; i < slots.length; i++) {
      var index = Number(slots[i].getAttribute("data-sum"));
      var line = sum.lines[index];
      slots[i].textContent = line && line.amount ? money(line.amount) : "";
    }

    if (sum.taxable <= 0) {
      els.totals.innerHTML =
        '<table class="sum"><tbody></tbody></table>' +
        '<p class="muted">Put a quantity and a rate on a line to see the total.</p>';
      return;
    }

    var html = '<table class="sum"><tbody>' + row("Taxable value", money(sum.taxable));

    if (sum.known) {
      if (sum.sameState) {
        html += row("CGST", money(sum.cgst));
        html += row("SGST", money(sum.sgst));
      } else {
        html += row("IGST", money(sum.igst));
      }
      if (sum.cess) html += row("Compensation cess", money(sum.cess));
      html += '<tr class="sum-total"><th>Total</th><td>' + ui.esc(money(sum.total)) + "</td></tr>";
    }

    html += "</tbody></table>";

    if (!sum.known) {
      html += '<p class="hint is-bad">' +
        (String(store.settings().state || "")
          ? "Choose the <b>place of supply</b> in step 3. The app will not guess the tax."
          : "Set your own <b>state</b> in Settings first. Without it the app cannot tell " +
            "CGST + SGST from IGST, and it will not guess.") +
        "</p>";
    } else {
      html += '<p class="hint">' + ui.esc(ui.amountInWords(sum.total)) + "</p>";
      html += '<p class="hint">' + (sum.sameState
        ? "This is an <b>intra-state</b> supply, so it is CGST + SGST."
        : "This is an <b>inter-state</b> supply, so it is IGST.") + "</p>";
    }

    els.totals.innerHTML = html;
  }

  function readForm() {
    var form = els.form;

    /* The number is not read back once the invoice is issued: it is
       fixed, and the box is disabled anyway. */
    if (!numberLocked(editing)) {
      editing.number = String(form.elements.i_number.value || "").trim();
    }
    editing.date = form.elements.i_date.value || ui.todayISO();
    editing.dueDate = form.elements.i_due.value || "";
    editing.placeOfSupply = form.elements.i_place.value || "";
    editing.termsDelivery = String(form.elements.i_delivery.value || "").trim();
    editing.termsPayment = String(form.elements.i_payment.value || "").trim();
    editing.notes = String(form.elements.i_notes.value || "").trim();
    editing.buyerId = els.buyerPick.value || "";

    var names = ["company", "contact", "email", "phone", "gstin",
                 "address1", "address2", "city", "pincode"];
    for (var i = 0; i < names.length; i++) {
      editing.buyer[names[i]] = String(form.elements["b_" + names[i]].value || "").trim();
    }

    var blocks = els.lines.querySelectorAll(".line");
    var lines = [];
    for (var b = 0; b < blocks.length; b++) {
      var line = blankLine();
      var fields = blocks[b].querySelectorAll("[data-f]");
      for (var f = 0; f < fields.length; f++) {
        line[fields[f].getAttribute("data-f")] = String(fields[f].value || "").trim();
      }
      lines.push(line);
    }
    if (lines.length) editing.lines = lines;
  }

  function useBuyer(id) {
    var buyers = store.get().buyers;
    var buyer = null;
    for (var i = 0; i < buyers.length; i++) if (buyers[i].id === id) buyer = buyers[i];
    if (!buyer) return;

    var row = App.buyers ? App.buyers.normalise(buyer) : buyer;
    var form = els.form;
    var names = ["company", "contact", "email", "phone", "gstin",
                 "address1", "address2", "city", "pincode"];
    for (var n = 0; n < names.length; n++) {
      var el = form.elements["b_" + names[n]];
      if (el) el.value = row[names[n]] || "";
    }

    var code = App.quotes.buyerStateCode(row);
    if (code) form.elements.i_place.value = code;

    readForm();
    editing.buyer.state = String(row.state || "");

    drawTotals();
    ui.toast("Filled in from " + (row.company || "that buyer") + ".", "ok");
  }

  function fillPlaceList() {
    var select = els.form.elements.i_place;
    if (select.options.length > 1) return;

    for (var i = 0; i < App.states.length; i++) {
      var option = document.createElement("option");
      option.value = App.states[i].code;
      option.textContent = App.states[i].name;
      select.appendChild(option);
    }
  }

  function openEditor(invoice) {
    editing = invoice ? clean(invoice) : blank();

    var form = els.form;
    form.elements.i_number.value = editing.number;
    form.elements.i_number.disabled = numberLocked(editing);
    form.elements.i_date.value = editing.date;
    form.elements.i_due.value = editing.dueDate;
    form.elements.i_delivery.value = editing.termsDelivery;
    form.elements.i_payment.value = editing.termsPayment;
    form.elements.i_notes.value = editing.notes;

    els.numberNote.textContent = numberLocked(editing)
      ? "This invoice is " + editing.status.toLowerCase() + ", so its number cannot change. " +
        "The number stays used, and no other invoice can take it."
      : "The prefix comes from Settings. If the number is already used, the app saves it " +
        "under the next free one and tells you.";

    els.quoteNote.hidden = !editing.quoteNumber;
    els.quoteNote.textContent = editing.quoteNumber
      ? "This invoice came from quotation " + editing.quoteNumber + ". Its lines and tax place came with it."
      : "";

    fillPlaceList();
    form.elements.i_place.value = editing.placeOfSupply;

    fillBuyerPicker();
    els.buyerPick.value = editing.buyerId;

    var names = ["company", "contact", "email", "phone", "gstin",
                 "address1", "address2", "city", "pincode"];
    for (var i = 0; i < names.length; i++) {
      form.elements["b_" + names[i]].value = editing.buyer[names[i]] || "";
    }

    drawLines();
    showView("editor");
    window.scrollTo(0, 0);
  }

  function saveInvoice() {
    readForm();

    if (!editing.buyer.company) {
      ui.toast("Who is this invoice for? Fill in the buyer's name.", "warn");
      return;
    }

    var worth = 0;
    for (var i = 0; i < editing.lines.length; i++) {
      worth += num(editing.lines[i].qty) * num(editing.lines[i].rate);
    }
    if (worth <= 0) {
      ui.toast("Put a quantity and a rate on at least one line.", "warn");
      return;
    }

    if (!ui.readDay(editing.date)) {
      ui.toast("That invoice date does not exist. Check the day and the month.", "bad");
      return;
    }
    if (!ui.readDay(editing.dueDate)) {
      ui.toast("That due date does not exist. Check the day and the month.", "bad");
      return;
    }
    if (editing.dueDate < editing.date) {
      ui.toast("The due date is before the invoice date.", "warn");
      return;
    }

    if (!String(store.settings().state || "")) {
      ui.toast("Set your own state in Settings first. Without it the tax split cannot be worked out.", "bad");
      return;
    }
    if (!editing.placeOfSupply) {
      ui.toast("Choose the place of supply in step 3. The tax depends on it.", "warn");
      return;
    }

    var invoices = store.get().invoices;
    var wanted = String(editing.number || "").trim() || nextNumber();
    var free = freeNumber(wanted, invoices, editing.id);
    if (free !== wanted) {
      ui.toast("Number " + wanted + " is already used. Saved as " + free + " instead.", "warn");
      editing.number = free;
    }

    var saved = clean(editing);

    if (editing.id) {
      for (var n = 0; n < invoices.length; n++) {
        if (invoices[n].id === editing.id) {
          saved.id = editing.id;
          /* An issued invoice keeps the number it was issued under,
             whatever the box said. */
          if (numberLocked(clean(invoices[n]))) saved.number = invoices[n].number;
          saved.paid = clean(invoices[n]).paid;
          invoices[n] = saved;
          break;
        }
      }
      ui.toast("Invoice " + saved.number + " updated.", "ok");
    } else {
      saved.id = newId();
      invoices.push(saved);
      var settings = store.settings();
      settings.nextInvoice = Math.max(1, Math.round(Number(settings.nextInvoice) || 1)) + 1;
      ui.toast("Invoice " + saved.number + " saved.", "ok");
    }

    store.save();
    if (App.onDataChanged) App.onDataChanged();

    openView(saved.id);
  }

  function deleteInvoice(id) {
    var invoices = store.get().invoices;
    var invoice = null;
    for (var i = 0; i < invoices.length; i++) if (invoices[i].id === id) invoice = invoices[i];
    if (!invoice) return;

    var inv = clean(invoice);
    var warning = "Delete invoice " + (inv.number || "") + "?";
    if (inv.status === "Issued") {
      warning += "\n\nThis invoice is Issued. A tax invoice that has gone to a buyer should " +
                 "be marked Cancelled, not deleted. Delete it only if it was never sent.";
    }
    if (!window.confirm(warning)) return;

    for (var j = 0; j < invoices.length; j++) {
      if (invoices[j].id === id) { invoices.splice(j, 1); break; }
    }
    store.save();
    if (App.onDataChanged) App.onDataChanged();
    ui.toast("Deleted.", "ok");
    drawList();
  }

  /* ---------- the document ---------- */

  function openView(id) {
    var invoices = store.get().invoices;
    var invoice = null;
    for (var i = 0; i < invoices.length; i++) if (invoices[i].id === id) invoice = invoices[i];
    if (!invoice) { showView("list"); return; }

    viewing = clean(invoice);
    drawDoc();
    showView("view");
    window.scrollTo(0, 0);
  }

  /* The payments, listed under the amount in words, so a part
     payment is visible on the printed page. */
  function paymentsHtml(inv) {
    if (!inv.paid.length) return "";

    var html = '<div class="doc-pays"><p class="doc-label">Money received</p><table class="sum"><tbody>';
    for (var i = 0; i < inv.paid.length; i++) {
      var pay = inv.paid[i];
      html += row(prettyDate(pay.on) + (pay.mode ? " · " + pay.mode : "") +
                  (pay.note ? " · " + pay.note : ""),
                  money(pay.amount));
    }
    html += "</tbody></table></div>";
    return html;
  }

  function drawDoc() {
    var inv = viewing;
    var sum = totals(inv);
    var paid = paidTotal(inv);
    var left = outstanding(inv);
    var over = overpaid(inv);

    var extra = [];
    if (inv.status !== "Cancelled") {
      if (paid > 0) {
        extra.push(["Amount received", money(paid)]);
        extra.push([left > 0 ? "Balance due" : "Balance", money(left)]);
        if (over > 0) extra.push(["Received above the total", money(over)]);
      }
    }

    /* The buyer reads this page, so the only banner on it is one the
       buyer needs to see. The warning about the tax split is for the
       trader and is shown above the document instead. */
    var banner = "";
    if (inv.status === "Cancelled") {
      banner = '<p class="doc-cancelled">CANCELLED — this invoice is not to be paid.</p>';
    }

    var footer = [
      "This is a tax invoice raised under GST by the seller named above.",
      "It is not an e-invoice: no IRN has been generated, and no e-way bill is attached."
    ];

    var meta = [
      ["Date", prettyDate(inv.date)],
      ["Due date", prettyDate(inv.dueDate)]
    ];
    /* The quotation it came from is printed on the invoice, so the
       buyer can put the two side by side. */
    if (inv.quoteNumber) meta.push(["Against quotation", inv.quoteNumber]);

    els.doc.innerHTML = App.doc.build(inv, {
      kind: "TAX INVOICE",
      totals: sum,
      meta: meta,
      extraTotals: extra,
      wordsLabel: "Total in words",
      afterWords: paymentsHtml(inv),
      banner: banner,
      footer: footer
    });

    /* Without a place of supply the tax cannot be worked out, and
       this invoice must not go out. Say so here, where the trader is
       looking, rather than on the paper the buyer receives. */
    if (els.taxWarn) {
      els.taxWarn.hidden = sum.known;
      els.taxWarn.innerHTML = sum.known ? "" :
        "<b>The tax split is missing.</b> Choose the place of supply on this invoice, " +
        "or set your own state in Settings, before it is sent. " +
        "Until then the total on this page has no tax in it.";
    }

    els.viewStatus.value = inv.status;
    els.viewNote.textContent = dueWords(inv);
    els.viewNote.className = isOverdue(inv) ? "hint is-bad" : "hint";

    drawPayments();
  }

  /* ---------- payments on the view page ---------- */

  function drawPayments() {
    if (!viewing) return;

    var inv = viewing;
    var sum = totals(inv);
    var paid = paidTotal(inv);
    var left = outstanding(inv);

    if (inv.status !== "Issued") {
      els.paySummary.innerHTML = inv.status === "Cancelled"
        ? "This invoice is <b>Cancelled</b>. Payments are not counted on a cancelled invoice."
        : "This invoice is still a <b>draft</b>. Mark it <b>Issued</b> when you send it to the " +
          "buyer — then the number is fixed and payments can be recorded.";
    } else {
      els.paySummary.innerHTML =
        ui.esc(money(paid)) + " of " + ui.esc(money(sum.total)) + " received · " +
        (left > 0 ? "<b>" + ui.esc(money(left)) + " still owed</b>" : "<b>paid in full</b>") +
        (overpaid(inv) > 0 ? " · " + ui.esc(money(overpaid(inv))) + " over the total" : "");
    }

    els.payBox.hidden = inv.status !== "Issued";
    els.payList.hidden = inv.status !== "Issued";

    if (inv.status !== "Issued") { els.payList.innerHTML = ""; return; }

    if (!inv.paid.length) {
      els.payList.innerHTML = '<p class="muted">No payment recorded yet.</p>';
      return;
    }

    var html = "";
    for (var i = 0; i < inv.paid.length; i++) {
      var pay = inv.paid[i];
      html += '<div class="record-line pay-line" data-p="' + i + '">' +
        "<span><b>" + ui.esc(money(pay.amount)) + "</b> · " + ui.esc(prettyDate(pay.on)) +
        (pay.mode ? " · " + ui.esc(pay.mode) : "") +
        (pay.note ? " · " + ui.esc(pay.note) : "") + "</span>" +
        '<button class="btn btn-ghost btn-sm" type="button" data-act="delpay">Remove</button>' +
      "</div>";
    }
    els.payList.innerHTML = html;
  }

  function addPayment() {
    if (!viewing || viewing.status !== "Issued") return;

    var on = els.payDate.value || ui.todayISO();
    var amount = ui.round2(num(els.payAmount.value));

    if (!ui.readDay(on)) {
      ui.toast("That payment date does not exist. Check the day and the month.", "bad");
      return;
    }
    if (amount <= 0) {
      ui.toast("How much came in? Put an amount bigger than zero.", "warn");
      return;
    }
    if (on < viewing.date) {
      ui.toast("The payment date is before the invoice date.", "warn");
      return;
    }

    var invoices = store.get().invoices;
    for (var i = 0; i < invoices.length; i++) {
      if (invoices[i].id !== viewing.id) continue;
      var stored = clean(invoices[i]);
      stored.paid.push({
        on: on,
        amount: amount,
        mode: String(els.payMode.value || "").slice(0, 24),
        note: String(els.payNote.value || "").trim().slice(0, 80)
      });
      invoices[i] = stored;
      viewing = stored;
      break;
    }

    store.save();
    if (App.onDataChanged) App.onDataChanged();

    els.payAmount.value = "";
    els.payNote.value = "";
    drawDoc();
    ui.toast("Payment of " + money(amount) + " recorded.", "ok");
  }

  function removePayment(index) {
    if (!viewing) return;

    var invoices = store.get().invoices;
    for (var i = 0; i < invoices.length; i++) {
      if (invoices[i].id !== viewing.id) continue;
      var stored = clean(invoices[i]);
      var pay = stored.paid[index];
      if (!pay) return;
      if (!window.confirm("Remove the payment of " + money(pay.amount) + " on " +
                          prettyDate(pay.on) + "?")) return;
      stored.paid.splice(index, 1);
      invoices[i] = stored;
      viewing = stored;
      break;
    }

    store.save();
    if (App.onDataChanged) App.onDataChanged();
    drawDoc();
    ui.toast("Payment removed.", "ok");
  }

  /* ---------- the CSV exports ---------- */

  /* One button, one table. The export follows the search, the filter
     and the date range that are on screen, so what you can see is
     what you get: filter to Overdue, and the file holds the overdue
     ones.

     The payments and the monthly summary are read from the whole
     list and then filtered by their own dates inside the report, so
     a payment that arrived this month is in this month's file even
     when the invoice it pays for was raised last year. */
  function exportReport(kind) {
    var whole = kind === "payments" || kind === "summary";
    var rows = invoiceRows(!whole);
    var one = App.period.current();
    var n = App.report.count(kind, rows, one);

    if (!n) {
      ui.toast(nothingToSay(kind, one, els.filter.value !== "all" ||
                           !!String(els.search.value || "").trim()), "warn");
      return 0;
    }

    var onScreen = els.filter.value !== "all" || String(els.search.value || "").trim();
    var where = [];
    if (one.from) where.push(one.name || one.label);
    if (onScreen) where.push("what is on screen");

    return App.report.download(kind, rows, one, function (written) {
      ui.toast(written + " " + App.report.what(kind) + (written === 1 ? "" : "s") +
               " exported" + (where.length ? " for " + where.join(", ") : "") +
               ". Excel opens CSV files.", "ok");
    });
  }

  /* Why there is no file. Say the true reason, not a guess. */
  function nothingToSay(kind, one, onScreen) {
    if (kind === "payments") {
      return one.from
        ? "No payment arrived in " + (one.name || one.label) +
          ". Choose All time to export every payment."
        : "No payments recorded yet, so there is nothing to export.";
    }
    if (kind === "summary") {
      return onScreen
        ? "No invoice matches this search and filter, so there is no month to summarise."
        : "Nothing has been billed or paid yet, so there is no month to summarise.";
    }
    return one.from
      ? "No invoice in " + (one.name || one.label) +
        (onScreen ? " matches this search and filter." : ".")
      : "Nothing to export with this search and filter.";
  }

  /* ---------- opening one invoice from another page ---------- */

  /* The dashboard uses this, so tapping a late payment takes you
     straight to that invoice instead of the list. */
  function openId(id) {
    var found = null;
    var invoices = store.get().invoices;
    for (var i = 0; i < invoices.length; i++) if (invoices[i].id === id) found = invoices[i];
    if (!found) return false;

    pending = id;
    if (window.location.hash === "#/invoices") open();
    else App.go("invoices");
    return true;
  }

  /* ---------- an invoice from a quotation ---------- */

  function makeFromQuote(quote) {
    var q = App.quotes.clean(quote);

    if (q.status === "Declined") {
      ui.toast("That quotation was declined. An invoice is not raised on a declined offer.", "bad");
      return false;
    }

    var already = forQuote(q.id);
    if (already) {
      if (window.confirm("Quotation " + q.number + " already has invoice " +
                         already.number + ".\n\nOpen that invoice?")) {
        pending = already.id;
        if (window.location.hash === "#/invoices") open();
        else App.go("invoices");
      }
      return false;
    }

    if (q.status !== "Accepted") {
      if (!window.confirm("Quotation " + q.number + " is still " + q.status + ".\n\n" +
                          "Raise a tax invoice from it anyway?")) return false;
    }

    var inv = fromQuote(q);
    inv.id = newId();

    var invoices = store.get().invoices;
    invoices.push(clean(inv));

    var settings = store.settings();
    settings.nextInvoice = Math.max(1, Math.round(Number(settings.nextInvoice) || 1)) + 1;

    store.save();
    if (App.onDataChanged) App.onDataChanged();

    /* The invoices page opens the new invoice. Setting the hash
       fires its own event a moment later, so the invoice is left
       here and picked up by open() — otherwise that event would
       put the list back on screen and hide what we just made. */
    pending = inv.id;
    if (window.location.hash === "#/invoices") open();
    else App.go("invoices");

    ui.toast("Invoice " + inv.number + " made from quotation " + q.number +
             ". Mark it Issued when you send it.", "ok");
    return true;
  }

  /* ---------- start ---------- */

  function init() {
    var page = document.getElementById("page-invoices");
    if (!page || page.dataset.ready) return;
    page.dataset.ready = "1";

    els.list = document.getElementById("invoiceList");
    els.editor = document.getElementById("invoiceEditor");
    els.view = document.getElementById("invoiceView");
    els.form = document.getElementById("invoiceForm");
    els.search = document.getElementById("invoiceSearch");
    els.filter = document.getElementById("invoiceFilter");
    els.count = document.getElementById("invoiceCount");
    els.records = document.getElementById("invoiceRecords");
    els.lines = document.getElementById("invoiceLines");
    els.totals = document.getElementById("invoiceTotals");
    els.buyerPick = document.getElementById("invoiceBuyerPick");
    els.doc = document.getElementById("invoiceDoc");
    els.taxWarn = document.getElementById("invoiceTaxWarn");
    els.viewStatus = document.getElementById("invoiceStatus");
    els.viewNote = document.getElementById("invoiceDueNote");
    els.numberNote = document.getElementById("invoiceNumberNote");
    els.quoteNote = document.getElementById("invoiceQuoteNote");
    /* Careful: the summary line and the note box on a payment are two
       different things. They used to share a name, and the summary
       was written into the payment box. */
    els.paySummary = document.getElementById("invoicePayNote");
    els.payBox = document.getElementById("invoicePayBox");
    els.payList = document.getElementById("invoicePayList");
    els.payDate = document.getElementById("payDate");
    els.payAmount = document.getElementById("payAmount");
    els.payMode = document.getElementById("payMode");
    els.payNote = document.getElementById("payNote");

    for (var s = 0; s < STATUSES.length; s++) {
      var option = document.createElement("option");
      option.value = STATUSES[s];
      option.textContent = STATUSES[s];
      els.viewStatus.appendChild(option);
    }

    for (var m = 0; m < MODES.length; m++) {
      var mode = document.createElement("option");
      mode.value = MODES[m];
      mode.textContent = MODES[m];
      els.payMode.appendChild(mode);
    }

    document.getElementById("invoiceNew").addEventListener("click", function () { openEditor(null); });

    document.getElementById("exportInvoices").addEventListener("click", function () { exportReport("invoices"); });
    document.getElementById("exportLines").addEventListener("click", function () { exportReport("lines"); });
    document.getElementById("exportPayments").addEventListener("click", function () { exportReport("payments"); });
    document.getElementById("exportSummary").addEventListener("click", function () { exportReport("summary"); });

    /* The date range. The same choice as the dashboard, so a report
       and the dashboard can never disagree. */
    els.periodRow = document.getElementById("invoicePeriodRow");
    App.period.mount(document.getElementById("invoicePeriod"));
    App.period.watch(function () { drawList(); });
    document.getElementById("invoiceCancel").addEventListener("click", function () {
      showView("list");
      drawList();
    });
    document.getElementById("invoiceSave").addEventListener("click", saveInvoice);
    document.getElementById("invoiceAddLine").addEventListener("click", function () {
      readForm();
      editing.lines.push(blankLine());
      drawLines();
    });

    document.getElementById("invoicePrint").addEventListener("click", function () { window.print(); });
    document.getElementById("invoiceBack").addEventListener("click", function () {
      showView("list");
      drawList();
    });
    document.getElementById("invoiceEdit").addEventListener("click", function () {
      if (viewing) openEditor(viewing);
    });

    /* The status is your own record. Marking it Issued is what fixes
       the number and lets payments be recorded. */
    els.viewStatus.addEventListener("change", function () {
      if (!viewing) return;
      var wanted = els.viewStatus.value;

      if (wanted === "Issued" && viewing.status === "Draft") {
        var sum = totals(viewing);
        if (!sum.known) {
          ui.toast("The tax split is not worked out yet. Choose the place of supply first.", "bad");
          els.viewStatus.value = viewing.status;
          return;
        }
        if (!window.confirm("Mark invoice " + viewing.number + " as Issued?\n\n" +
                            "From then on its number is fixed and cannot be changed. " +
                            "That is how a tax invoice number is meant to work.")) {
          els.viewStatus.value = viewing.status;
          return;
        }
      }

      if (wanted === "Cancelled" && viewing.status === "Issued") {
        if (!window.confirm("Mark invoice " + viewing.number + " as Cancelled?\n\n" +
                            "The number stays used, so it can never be given to another " +
                            "invoice. Payments stop counting.")) {
          els.viewStatus.value = viewing.status;
          return;
        }
      }

      var invoices = store.get().invoices;
      for (var i = 0; i < invoices.length; i++) {
        if (invoices[i].id === viewing.id) {
          invoices[i].status = wanted;
          viewing.status = wanted;
          break;
        }
      }
      store.save();
      if (App.onDataChanged) App.onDataChanged();
      drawDoc();
      ui.toast("Marked as " + viewing.status + ".", "ok");
    });

    els.buyerPick.addEventListener("change", function () {
      if (els.buyerPick.value) useBuyer(els.buyerPick.value);
      else { readForm(); editing.buyerId = ""; }
    });

    els.lines.addEventListener("input", function () { readForm(); drawTotals(); });
    els.lines.addEventListener("change", function () { readForm(); drawTotals(); });

    els.lines.addEventListener("click", function (event) {
      var button = event.target.closest('button[data-act="dropline"]');
      if (!button) return;
      var block = button.closest(".line");
      readForm();
      editing.lines.splice(Number(block.getAttribute("data-i")), 1);
      if (!editing.lines.length) editing.lines.push(blankLine());
      drawLines();
    });

    els.form.addEventListener("submit", function (event) { event.preventDefault(); });

    els.form.elements.i_date.addEventListener("change", function () {
      var was = addDays(editing.date, DUE_DAYS);
      if (!editing.dueDate || editing.dueDate === was) {
        els.form.elements.i_due.value = addDays(els.form.elements.i_date.value, DUE_DAYS);
      }
      readForm();
    });

    els.form.elements.i_place.addEventListener("change", function () {
      readForm();
      drawTotals();
    });

    els.search.addEventListener("input", drawList);
    els.filter.addEventListener("change", drawList);

    els.records.addEventListener("click", function (event) {
      var button = event.target.closest("button[data-act]");
      if (!button) return;
      var card = button.closest(".record");
      if (!card) return;
      var id = card.getAttribute("data-id");
      var act = button.getAttribute("data-act");

      if (act === "open") openView(id);
      else if (act === "edit") {
        var invoices = store.get().invoices;
        for (var i = 0; i < invoices.length; i++) if (invoices[i].id === id) openEditor(invoices[i]);
      } else if (act === "del") deleteInvoice(id);
    });

    document.getElementById("payAdd").addEventListener("click", addPayment);
    document.getElementById("payFull").addEventListener("click", function () {
      if (!viewing) return;
      els.payAmount.value = outstanding(viewing) || "";
      els.payDate.value = ui.todayISO();
    });

    els.payList.addEventListener("click", function (event) {
      var button = event.target.closest('button[data-act="delpay"]');
      if (!button) return;
      var line = button.closest(".pay-line");
      if (line) removePayment(Number(line.getAttribute("data-p")));
    });

    els.payDate.value = ui.todayISO();

    showView("list");
    drawList();
  }

  function refresh() {
    if (!els.list) return;
    drawList();
    if (viewing && !els.view.hidden) drawDoc();
  }

  /* Coming back to this page starts on the list — unless an invoice
     was just made from a quotation, which is waiting to be shown. */
  function open() {
    if (!els.list) return;
    if (pending) {
      var id = pending;
      pending = "";
      openView(id);
      return;
    }
    showView("list");
    drawList();
  }

  App.invoices = {
    init: init,
    open: open,
    openId: openId,
    refresh: refresh,
    blank: blank,
    clean: clean,
    blankLine: blankLine,
    fromQuote: fromQuote,
    forQuote: forQuote,
    makeFromQuote: makeFromQuote,
    totals: totals,
    paidTotal: paidTotal,
    outstanding: outstanding,
    overpaid: overpaid,
    payState: payState,
    isOverdue: isOverdue,
    dueWords: dueWords,
    numberLocked: numberLocked,
    summary: summary,
    nextNumber: nextNumber,
    freeNumber: freeNumber,
    addDays: addDays,
    prettyDate: prettyDate,
    STATUSES: STATUSES,
    MODES: MODES
  };

})(window.App);
