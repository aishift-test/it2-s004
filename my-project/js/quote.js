/* ============================================================
   quote.js — the Quotations page.

   A quotation is an offer: this is what I will sell you, at this
   price, until this date. It is not a tax document, so it does not
   need a tax invoice number — but it does need the tax shown, so
   the buyer knows what they will pay.

   Three things this page is careful about:

     1. The buyer's details are COPIED onto the quotation when you
        save it. If you change the buyer's address next month, the
        quotation you already sent still says what it said. That
        matters when a price is being argued about.

     2. Every line carries its own GST rate, because different
        products have different rates. CGST + SGST or IGST is
        decided by the place of supply against your own state.

     3. The PDF is made by your own browser: Print, then "Save as
        PDF". No library, no upload, no paid service. The rupee
        sign prints correctly because your browser draws it.
   ============================================================ */
window.App = window.App || {};

(function (App) {
  "use strict";

  var ui = App.ui;
  var store = App.store;

  /* ---------- small helpers ---------- */

  function num(value) {
    var n = parseFloat(value);
    return isFinite(n) && n > 0 ? n : 0;
  }

  function newId() {
    return "q" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function pad3(n) {
    var text = String(Math.max(1, Math.round(Number(n) || 1)));
    while (text.length < 3) text = "0" + text;
    return text;
  }

  /* Add days to a date written as YYYY-MM-DD. */
  function addDays(iso, days) {
    var day = ui.readDay(iso);
    if (!day) return iso;
    day.setDate(day.getDate() + days);
    return new Date(day.getTime() - day.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  }

  var STATUSES = ["Draft", "Sent", "Accepted", "Declined"];

  var STATUS_CLASS = {
    "Draft": "badge-muted",
    "Sent": "badge-quote",
    "Accepted": "badge-won",
    "Declined": "badge-lost"
  };

  /* ---------- the quotation ---------- */

  function blankLine() {
    return { name: "", hsn: "", unit: "", qty: "1", rate: "", gstRate: "18", cessRate: "" };
  }

  /* The next number to offer. Your prefix comes from Settings. */
  function nextNumber() {
    var settings = store.settings();
    var prefix = String(settings.quotePrefix || "QTN").trim() || "QTN";
    return prefix + "-" + pad3(settings.nextQuote);
  }

  /* A number that is not already used. Used when the one you typed
     is taken, so two quotations can never share a number. */
  function freeNumber(wanted, quotes, ignoreId) {
    var taken = {};
    for (var i = 0; i < quotes.length; i++) {
      if (quotes[i].id !== ignoreId) taken[String(quotes[i].number || "").toUpperCase()] = true;
    }

    var text = String(wanted || "").trim();
    if (text && !taken[text.toUpperCase()]) return text;

    /* Bump the number on the end until we find a free one. */
    var match = text.match(/^(.*?)(\d+)$/);
    var stem = match ? match[1] : (String(store.settings().quotePrefix || "QTN").trim() || "QTN") + "-";
    var start = match ? Number(match[2]) : 1;

    for (var n = start; n < start + 5000; n++) {
      var candidate = stem + pad3(n);
      if (!taken[candidate.toUpperCase()]) return candidate;
    }
    return text || "QTN-001";
  }

  /* A fresh quotation, with your own terms filled in. */
  function blank() {
    var settings = store.settings();
    var today = ui.todayISO();

    return {
      id: "",
      number: nextNumber(),
      date: today,
      validUntil: addDays(today, 15),
      buyerId: "",
      buyer: {
        company: "", contact: "", email: "", phone: "", gstin: "",
        address1: "", address2: "", city: "", state: "", pincode: ""
      },
      lines: [blankLine()],
      placeOfSupply: String(settings.state || ""),
      termsDelivery: String(settings.deliveryTerms || ""),
      termsPayment: String(settings.paymentTerms || ""),
      notes: "",
      status: "Draft"
    };
  }

  /* Fill in anything missing, so an older saved quotation still opens. */
  function clean(quote) {
    var fresh = blank();
    var out = {};
    var key;

    for (key in fresh) {
      if (Object.prototype.hasOwnProperty.call(fresh, key)) out[key] = fresh[key];
    }
    for (key in quote) {
      if (Object.prototype.hasOwnProperty.call(quote, key)) out[key] = quote[key];
    }

    /* The buyer is a copy, so it is rebuilt field by field. */
    out.buyer = {};
    for (key in fresh.buyer) {
      if (Object.prototype.hasOwnProperty.call(fresh.buyer, key)) {
        out.buyer[key] = String((quote.buyer && quote.buyer[key]) || "").slice(0, 200);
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

    out.number = String(out.number || "").slice(0, 24);
    out.date = ui.readDay(out.date) ? out.date : ui.todayISO();
    out.validUntil = ui.readDay(out.validUntil) ? out.validUntil : addDays(out.date, 15);
    out.placeOfSupply = String(out.placeOfSupply || "").slice(0, 2);
    out.status = STATUSES.indexOf(out.status) === -1 ? "Draft" : out.status;
    out.notes = String(out.notes || "").slice(0, 1000);
    out.termsDelivery = String(out.termsDelivery || "").slice(0, 300);
    out.termsPayment = String(out.termsPayment || "").slice(0, 300);

    return out;
  }

  /* Is this quotation inside one state, or across two? */
  function sameStateFor(quote) {
    var seller = String(store.settings().state || "");
    var place = String(quote.placeOfSupply || "");
    return !!seller && !!place && seller === place;
  }

  /* The state a buyer is in. A GSTIN starts with the state code, and
     that is more reliable than anything typed by hand. */
  function buyerStateCode(buyer) {
    var gstin = String((buyer && buyer.gstin) || "").trim().toUpperCase();
    if (gstin.length >= 2 && /^[0-9]{2}$/.test(gstin.slice(0, 2)) && App.stateName(gstin.slice(0, 2))) {
      return gstin.slice(0, 2);
    }
    return String((buyer && buyer.state) || "").slice(0, 2);
  }

  /* Work out every number on the quotation.

     Each line is taxed on its own, because each line has its own
     rate. The line results are then added up, which is what an
     Indian invoice does.

     When either state is missing the tax CANNOT be worked out, and
     the app says so instead of guessing. It does not quietly
     assume IGST. `known` tells the page which of the two it is. */
  function totals(quote) {
    var seller = String(store.settings().state || "");
    var place = String(quote.placeOfSupply || "");
    var known = !!seller && !!place;
    var same = known && seller === place;

    var out = {
      known: known,
      sameState: same,
      taxable: 0, cgst: 0, sgst: 0, igst: 0, cess: 0, totalTax: 0, total: 0,
      lines: []
    };

    for (var i = 0; i < quote.lines.length; i++) {
      var line = quote.lines[i];
      var amount = ui.round2(num(line.qty) * num(line.rate));
      var tax = App.gst.calculate(amount, num(line.gstRate), same, num(line.cessRate));

      out.lines.push({ amount: amount, tax: tax });

      out.taxable += tax.taxable;
      out.cgst += tax.cgst;
      out.sgst += tax.sgst;
      out.igst += tax.igst;
      out.cess += tax.cess;
      out.totalTax += tax.totalTax;
      out.total += tax.total;
    }

    if (!known) {
      /* No tax rows at all, and no total that pretends to include tax. */
      out.cgst = 0; out.sgst = 0; out.igst = 0; out.cess = 0;
      out.totalTax = 0;
      out.total = out.taxable;
    }

    out.taxable = ui.round2(out.taxable);
    out.cgst = ui.round2(out.cgst);
    out.sgst = ui.round2(out.sgst);
    out.igst = ui.round2(out.igst);
    out.cess = ui.round2(out.cess);
    out.totalTax = ui.round2(out.totalTax);
    out.total = ui.round2(out.total);

    return out;
  }

  /* Has the offer run out? */
  function isExpired(quote) {
    if (quote.status === "Accepted" || quote.status === "Declined") return false;
    var days = ui.daysFromToday(quote.validUntil);
    return days !== null && days < 0;
  }

  function validWords(quote) {
    var days = ui.daysFromToday(quote.validUntil);
    if (days === null) return "";
    if (days < 0) return "Ran out " + (-days) + " day" + (days === -1 ? "" : "s") + " ago";
    if (days === 0) return "Last day today";
    if (days === 1) return "Valid until tomorrow";
    return "Valid for " + days + " more days";
  }

  /* ---------- the page ---------- */

  var els = {};
  var editing = null;    /* the quotation being written */
  var viewing = null;    /* the quotation on screen */

  function money(value) {
    return ui.money(value, store.settings().currency || "INR");
  }

  function showView(which) {
    els.list.hidden = which !== "list";
    els.editor.hidden = which !== "editor";
    els.view.hidden = which !== "view";
  }

  /* ---------- the list ---------- */

  function quoteRows() {
    var all = store.get().quotes.slice();
    var search = String(els.search.value || "").trim().toLowerCase();
    var filter = els.filter.value;

    var out = [];
    for (var i = 0; i < all.length; i++) {
      var quote = clean(all[i]);

      if (filter === "expired") {
        if (!isExpired(quote)) continue;
      } else if (filter !== "all" && quote.status !== filter) {
        continue;
      }

      if (search) {
        var hay = (quote.number + " " + quote.buyer.company + " " +
                   quote.lines.map(function (l) { return l.name; }).join(" ")).toLowerCase();
        if (hay.indexOf(search) === -1) continue;
      }
      out.push(quote);
    }

    out.sort(function (a, b) {
      if (a.date === b.date) return String(b.number).localeCompare(String(a.number));
      return a.date < b.date ? 1 : -1;
    });
    return out;
  }

  function drawList() {
    var rows = quoteRows();
    var all = store.get().quotes;

    els.count.textContent = all.length
      ? rows.length + " of " + all.length + " quotation" + (all.length === 1 ? "" : "s")
      : "";

    if (!all.length) {
      els.records.innerHTML =
        '<p class="muted">No quotations yet. Press <b>New quotation</b> to make your first one.</p>';
      return;
    }
    if (!rows.length) {
      els.records.innerHTML = '<p class="muted">No quotation matches that.</p>';
      return;
    }

    var html = "";
    for (var i = 0; i < rows.length; i++) {
      var quote = rows[i];
      var sum = totals(quote);
      var expired = isExpired(quote);

      html += '<article class="record" data-id="' + ui.esc(quote.id) + '">' +
        '<div class="record-head">' +
          "<h3>" + ui.esc(quote.buyer.company || "No buyer named") + "</h3>" +
          '<span class="badge ' + (STATUS_CLASS[quote.status] || "badge-muted") + '">' +
            ui.esc(quote.status) + "</span>" +
          (expired ? '<span class="badge badge-late">Ran out</span>' : "") +
        "</div>" +
        '<p class="record-line"><b>' + ui.esc(quote.number) + "</b> · " +
          ui.esc(ui.readDay(quote.date) ? prettyDate(quote.date) : quote.date) +
          " · <b>" + ui.esc(money(sum.total)) + "</b>" +
          (sum.sameState ? " (CGST + SGST)" : " (IGST)") + "</p>" +
        '<p class="record-line muted small">' +
          ui.esc(quote.lines.length + " line" + (quote.lines.length === 1 ? "" : "s")) +
          " · " + ui.esc(validWords(quote) || "no valid-until date") + "</p>" +
        '<div class="btn-row">' +
          '<button class="btn btn-ghost btn-sm" type="button" data-act="open">Open</button>' +
          '<button class="btn btn-ghost btn-sm" type="button" data-act="edit">Edit</button>' +
          '<button class="btn btn-ghost btn-sm" type="button" data-act="del">Delete</button>' +
        "</div></article>";
    }
    els.records.innerHTML = html;
  }

  function prettyDate(iso) {
    var day = ui.readDay(iso);
    if (!day) return iso;
    var months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun",
                  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return day.getDate() + " " + months[day.getMonth()] + " " + day.getFullYear();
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

  function fillPricePicker() {
    var prices = store.get().prices;
    var html = '<option value="">Add a line from your price list…</option>';

    for (var i = 0; i < prices.length; i++) {
      html += '<option value="' + ui.esc(prices[i].id) + '">' +
              ui.esc(prices[i].name || "Untitled") +
              (prices[i].unit ? " — " + ui.esc(prices[i].unit) : "") + "</option>";
    }
    els.pricePick.innerHTML = html;
    els.pricePick.disabled = !prices.length;
  }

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

  /* Every line result, then the whole quotation. */
  function drawTotals() {
    var sum = totals(editing);

    /* The small "₹1,600.00" beside each line. */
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

  function row(label, value) {
    return "<tr><th>" + ui.esc(label) + "</th><td>" + ui.esc(value) + "</td></tr>";
  }

  /* Read the boxes back into the quotation being written. */
  function readForm() {
    var form = els.form;

    editing.number = String(form.elements.q_number.value || "").trim();
    editing.date = form.elements.q_date.value || ui.todayISO();
    editing.validUntil = form.elements.q_valid.value || "";
    editing.placeOfSupply = form.elements.q_place.value || "";
    editing.termsDelivery = String(form.elements.q_delivery.value || "").trim();
    editing.termsPayment = String(form.elements.q_payment.value || "").trim();
    editing.notes = String(form.elements.q_notes.value || "").trim();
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

  /* Copy a saved buyer onto the quotation. */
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

    /* The GSTIN's first two digits are the state, and that decides
       CGST + SGST or IGST. So it sets the place of supply. */
    var code = buyerStateCode(row);
    if (code) form.elements.q_place.value = code;

    readForm();

    /* The state is kept on the quotation so the printed address is
       complete. There is no box for it — it comes from the record. */
    editing.buyer.state = String(row.state || "");

    drawTotals();
    ui.toast("Filled in from " + (row.company || "that buyer") + ".", "ok");
  }

  /* Add a line from a saved price. */
  function usePrice(id) {
    var prices = store.get().prices;
    var price = null;
    for (var i = 0; i < prices.length; i++) if (prices[i].id === id) price = prices[i];
    if (!price) return;

    readForm();

    /* Use the first empty line, or add a new one. */
    var target = null;
    for (var l = 0; l < editing.lines.length; l++) {
      if (!editing.lines[l].name && !num(editing.lines[l].rate)) { target = editing.lines[l]; break; }
    }
    if (!target) { target = blankLine(); editing.lines.push(target); }

    target.name = price.name || "";
    target.hsn = price.hsn || "";
    target.unit = price.unit || "";
    target.rate = String(price.price === undefined ? "" : price.price);
    target.gstRate = String(price.gstRate === undefined ? "18" : price.gstRate);
    target.qty = target.qty || "1";

    drawLines();
    ui.toast("Added " + (price.name || "that price") +
             " at the GST rate it was worked out at.", "ok");
  }

  function openEditor(quote) {
    editing = quote ? clean(quote) : blank();

    var form = els.form;
    form.elements.q_number.value = editing.number;
    form.elements.q_date.value = editing.date;
    form.elements.q_valid.value = editing.validUntil;
    form.elements.q_delivery.value = editing.termsDelivery;
    form.elements.q_payment.value = editing.termsPayment;
    form.elements.q_notes.value = editing.notes;

    fillPlaceList();
    form.elements.q_place.value = editing.placeOfSupply;

    fillBuyerPicker();
    els.buyerPick.value = editing.buyerId;

    var names = ["company", "contact", "email", "phone", "gstin",
                 "address1", "address2", "city", "pincode"];
    for (var i = 0; i < names.length; i++) {
      form.elements["b_" + names[i]].value = editing.buyer[names[i]] || "";
    }

    fillPricePicker();
    drawLines();
    showView("editor");
    window.scrollTo(0, 0);
  }

  function fillPlaceList() {
    var select = els.form.elements.q_place;
    if (select.options.length > 1) return;

    for (var i = 0; i < App.states.length; i++) {
      var option = document.createElement("option");
      option.value = App.states[i].code;
      option.textContent = App.states[i].name;
      select.appendChild(option);
    }
  }

  function saveQuote() {
    readForm();

    if (!editing.buyer.company) {
      ui.toast("Who is this quotation for? Fill in the buyer's name.", "warn");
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
      ui.toast("That quotation date does not exist. Check the day and the month.", "bad");
      return;
    }
    if (!ui.readDay(editing.validUntil)) {
      ui.toast("That valid-until date does not exist. Check the day and the month.", "bad");
      return;
    }
    if (editing.validUntil < editing.date) {
      ui.toast("The valid-until date is before the quotation date.", "warn");
      return;
    }

    /* The tax cannot be worked out without both states, and the app
       will not guess one. So the quotation is not saved until the
       place of supply is chosen. */
    if (!String(store.settings().state || "")) {
      ui.toast("Set your own state in Settings first. Without it the tax split cannot be worked out.", "bad");
      return;
    }
    if (!editing.placeOfSupply) {
      ui.toast("Choose the place of supply in step 3. The tax depends on it.", "warn");
      return;
    }

    /* Two quotations must never share a number. */
    var quotes = store.get().quotes;
    var wanted = String(editing.number || "").trim() || nextNumber();
    var free = freeNumber(wanted, quotes, editing.id);
    if (free !== wanted) {
      ui.toast("Number " + wanted + " is already used. Saved as " + free + " instead.", "warn");
      editing.number = free;
    }

    var saved = clean(editing);

    if (editing.id) {
      for (var q = 0; q < quotes.length; q++) {
        if (quotes[q].id === editing.id) { saved.id = editing.id; quotes[q] = saved; break; }
      }
      ui.toast("Quotation " + saved.number + " updated.", "ok");
    } else {
      saved.id = newId();
      quotes.push(saved);
      /* Move the counter on, so the next new quotation has a new number. */
      var settings = store.settings();
      settings.nextQuote = Math.max(1, Math.round(Number(settings.nextQuote) || 1)) + 1;
      ui.toast("Quotation " + saved.number + " saved.", "ok");
    }

    store.save();
    if (App.onDataChanged) App.onDataChanged();

    openView(saved.id);
  }

  function deleteQuote(id) {
    var quotes = store.get().quotes;
    var quote = null;
    for (var i = 0; i < quotes.length; i++) if (quotes[i].id === id) quote = quotes[i];
    if (!quote) return;
    if (!window.confirm("Delete quotation " + (quote.number || "") + "?")) return;

    for (var j = 0; j < quotes.length; j++) {
      if (quotes[j].id === id) { quotes.splice(j, 1); break; }
    }
    store.save();
    if (App.onDataChanged) App.onDataChanged();
    ui.toast("Deleted.", "ok");
    drawList();
  }

  /* ---------- the document ---------- */

  function openView(id) {
    var quotes = store.get().quotes;
    var quote = null;
    for (var i = 0; i < quotes.length; i++) if (quotes[i].id === id) quote = quotes[i];
    if (!quote) { showView("list"); return; }

    viewing = clean(quote);
    drawDoc();
    showView("view");
    window.scrollTo(0, 0);
  }

  function drawDoc() {
    var quote = viewing;
    var settings = store.settings();
    var sum = totals(quote);
    var currency = settings.currency || "INR";

    var seller = [];
    if (settings.addressLine1) seller.push(settings.addressLine1);
    if (settings.addressLine2) seller.push(settings.addressLine2);
    var town = [settings.city, settings.state ? App.stateName(settings.state) : "", settings.pincode]
      .filter(Boolean).join(" ");
    if (town) seller.push(town);
    if (settings.phone) seller.push("Phone: " + settings.phone);
    if (settings.email) seller.push("Email: " + settings.email);
    if (settings.gstin) seller.push("GSTIN: " + settings.gstin);
    if (settings.pan) seller.push("PAN: " + settings.pan);

    var buyer = [];
    if (quote.buyer.contact) buyer.push(quote.buyer.contact);
    if (quote.buyer.address1) buyer.push(quote.buyer.address1);
    if (quote.buyer.address2) buyer.push(quote.buyer.address2);
    var btown = [quote.buyer.city,
                 quote.buyer.state ? App.stateName(quote.buyer.state) : "",
                 quote.buyer.pincode].filter(Boolean).join(" ");
    if (btown) buyer.push(btown);
    if (quote.buyer.phone) buyer.push("Phone: " + quote.buyer.phone);
    if (quote.buyer.email) buyer.push("Email: " + quote.buyer.email);
    if (quote.buyer.gstin) buyer.push("GSTIN: " + quote.buyer.gstin);

    var html = "";

    html += '<div class="doc-top">' +
      "<div>" +
        '<p class="doc-seller">' + ui.esc(settings.companyName || "Your company name") + "</p>" +
        seller.map(function (line) { return '<p class="doc-line">' + ui.esc(line) + "</p>"; }).join("") +
        (!seller.length ? '<p class="doc-line muted">Add your address in Settings.</p>' : "") +
      "</div>" +
      '<div class="doc-meta">' +
        '<p class="doc-kind">QUOTATION</p>' +
        '<p class="doc-line"><b>' + ui.esc(quote.number) + "</b></p>" +
        '<p class="doc-line">Date: ' + ui.esc(prettyDate(quote.date)) + "</p>" +
        '<p class="doc-line">Valid until: ' + ui.esc(prettyDate(quote.validUntil)) + "</p>" +
      "</div>" +
    "</div>";

    html += '<div class="doc-parties">' +
      '<div><p class="doc-label">To</p>' +
        '<p class="doc-seller">' + ui.esc(quote.buyer.company) + "</p>" +
        buyer.map(function (line) { return '<p class="doc-line">' + ui.esc(line) + "</p>"; }).join("") +
      "</div>" +
      '<div><p class="doc-label">Place of supply</p>' +
        '<p class="doc-line">' +
          ui.esc(quote.placeOfSupply ? App.stateName(quote.placeOfSupply) : "not set") + "</p>" +
        '<p class="doc-line">' +
          (sum.known ? (sum.sameState ? "CGST + SGST" : "IGST") : "tax not worked out") +
        "</p>" +
      "</div>" +
    "</div>";

    html += '<div class="doc-table-wrap"><table class="doc-table"><thead><tr>' +
      "<th>#</th><th>Description</th><th>HSN</th>" +
      '<th class="num">Qty</th><th class="num">Rate</th><th class="num">Amount</th>' +
      "</tr></thead><tbody>";

    for (var i = 0; i < quote.lines.length; i++) {
      var line = quote.lines[i];
      var lineSum = sum.lines[i];
      html += "<tr>" +
        '<td class="num">' + (i + 1) + "</td>" +
        "<td>" + ui.esc(line.name || "(no description)") +
          (line.unit ? '<span class="doc-unit"> · per ' + ui.esc(line.unit) + "</span>" : "") +
          (num(line.gstRate) ? '<span class="doc-unit"> · GST ' + ui.esc(line.gstRate) + "%</span>" : "") +
        "</td>" +
        '<td class="doc-hsn">' + ui.esc(line.hsn || "—") + "</td>" +
        '<td class="num">' + ui.esc(line.qty) + "</td>" +
        '<td class="num">' + ui.esc(ui.money(num(line.rate), currency)) + "</td>" +
        '<td class="num">' + ui.esc(ui.money(lineSum ? lineSum.amount : 0, currency)) + "</td>" +
      "</tr>";
    }

    html += "</tbody></table></div>";

    html += '<div class="doc-bottom">' +
      '<div class="doc-terms">' +
        (quote.termsDelivery ? "<p><b>Delivery:</b> " + ui.esc(quote.termsDelivery) + "</p>" : "") +
        (quote.termsPayment ? "<p><b>Payment:</b> " + ui.esc(quote.termsPayment) + "</p>" : "") +
        (quote.notes ? "<p><b>Notes:</b> " + ui.esc(quote.notes) + "</p>" : "") +
      "</div>" +
      '<div class="doc-totals"><table class="sum"><tbody>' +
        row("Taxable value", ui.money(sum.taxable, currency)) +
        (sum.known
          ? (sum.sameState
              ? row("CGST", ui.money(sum.cgst, currency)) + row("SGST", ui.money(sum.sgst, currency))
              : row("IGST", ui.money(sum.igst, currency))) +
            (sum.cess ? row("Compensation cess", ui.money(sum.cess, currency)) : "") +
            '<tr class="sum-total"><th>Total</th><td>' + ui.esc(ui.money(sum.total, currency)) + "</td></tr>"
          : "") +
      "</tbody></table></div>" +
    "</div>";

    html += sum.known
      ? '<p class="doc-words">' + ui.esc(ui.amountInWords(sum.total)) + "</p>"
      : '<p class="doc-words">Tax not worked out: the place of supply or your own state is missing.</p>';

    html += '<div class="doc-sign">' +
      "<p>For " + ui.esc(settings.companyName || "us") + "</p>" +
      '<p class="doc-sign-line">Authorised signatory</p>' +
    "</div>";

    html += '<p class="doc-foot">This is a quotation, not a tax invoice. ' +
      "Prices hold until " + ui.esc(prettyDate(quote.validUntil)) + ".</p>";

    els.doc.innerHTML = html;
    els.viewStatus.value = quote.status;
    els.viewNote.textContent = validWords(quote);
    els.viewNote.className = isExpired(quote) ? "hint is-bad" : "hint";
  }

  function printDoc() {
    /* Give the browser a moment, then open its print window. The
       print stylesheet hides everything except the document. */
    window.print();
  }

  /* ---------- start ---------- */

  function init() {
    var page = document.getElementById("page-quotes");
    if (!page || page.dataset.ready) return;
    page.dataset.ready = "1";

    els.list = document.getElementById("quoteList");
    els.editor = document.getElementById("quoteEditor");
    els.view = document.getElementById("quoteView");
    els.form = document.getElementById("quoteForm");
    els.search = document.getElementById("quoteSearch");
    els.filter = document.getElementById("quoteFilter");
    els.count = document.getElementById("quoteCount");
    els.records = document.getElementById("quoteRecords");
    els.lines = document.getElementById("quoteLines");
    els.totals = document.getElementById("quoteTotals");
    els.buyerPick = document.getElementById("quoteBuyerPick");
    els.pricePick = document.getElementById("quotePricePick");
    els.doc = document.getElementById("quoteDoc");
    els.viewStatus = document.getElementById("quoteStatus");
    els.viewNote = document.getElementById("quoteValidNote");

    /* The status list is built here so the two lists can never drift apart. */
    for (var s = 0; s < STATUSES.length; s++) {
      var option = document.createElement("option");
      option.value = STATUSES[s];
      option.textContent = STATUSES[s];
      els.viewStatus.appendChild(option);
    }

    document.getElementById("quoteNew").addEventListener("click", function () { openEditor(null); });
    document.getElementById("quoteCancel").addEventListener("click", function () {
      showView("list");
      drawList();
    });
    document.getElementById("quoteSave").addEventListener("click", saveQuote);
    document.getElementById("quoteAddLine").addEventListener("click", function () {
      readForm();
      editing.lines.push(blankLine());
      drawLines();
    });

    document.getElementById("quotePrint").addEventListener("click", printDoc);
    document.getElementById("quoteBack").addEventListener("click", function () {
      showView("list");
      drawList();
    });
    document.getElementById("quoteEdit").addEventListener("click", function () {
      if (viewing) openEditor(viewing);
    });

    els.viewStatus.addEventListener("change", function () {
      if (!viewing) return;
      var quotes = store.get().quotes;
      for (var i = 0; i < quotes.length; i++) {
        if (quotes[i].id === viewing.id) {
          quotes[i].status = els.viewStatus.value;
          viewing.status = els.viewStatus.value;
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

    els.pricePick.addEventListener("change", function () {
      if (!els.pricePick.value) return;
      usePrice(els.pricePick.value);
      els.pricePick.value = "";
    });

    /* Typing in a line updates the line total and the whole total. */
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

    /* Changing the date moves the valid-until date with it, unless
       the valid-until date was set by hand. */
    els.form.elements.q_date.addEventListener("change", function () {
      var was = addDays(editing.date, 15);
      if (!editing.validUntil || editing.validUntil === was) {
        els.form.elements.q_valid.value = addDays(els.form.elements.q_date.value, 15);
      }
      readForm();
    });

    /* The place of supply decides CGST + SGST or IGST, so changing it
       must redraw the tax straight away. */
    els.form.elements.q_place.addEventListener("change", function () {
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
        var quotes = store.get().quotes;
        for (var i = 0; i < quotes.length; i++) if (quotes[i].id === id) openEditor(quotes[i]);
      } else if (act === "del") deleteQuote(id);
    });

    showView("list");
    drawList();
  }

  /* Redraw when a buyer, a price or a setting changes somewhere else.
     The tax depends on your own state, so an open editor is redrawn too. */
  function refresh() {
    if (!els.list) return;
    drawList();
    if (editing && !els.editor.hidden) drawTotals();
  }

  App.quotes = {
    init: init,
    refresh: refresh,
    blank: blank,
    clean: clean,
    blankLine: blankLine,
    totals: totals,
    isExpired: isExpired,
    validWords: validWords,
    sameStateFor: sameStateFor,
    buyerStateCode: buyerStateCode,
    nextNumber: nextNumber,
    freeNumber: freeNumber,
    addDays: addDays,
    STATUSES: STATUSES
  };

})(window.App);
