/* ============================================================
   pricing.js — the Market & Pricing page.

   Two things live here, and they are kept apart on purpose:

     1. YOUR PRICE. What a unit costs you, what fee you pay, what
        profit you want, and the GST rate you confirmed. The app
        does the arithmetic.

     2. THE MARKET. Prices you went and looked up yourself, each
        one saved with its source and the date you saw it.

   The app does not fetch market prices and never invents one.
   No free and legal price feed exists for Indian trade goods, so
   instead of guessing, the page asks you what you saw and shows
   how old each price is.

   Money is worked out with the same rules a trader would use:

     landed cost  = what one unit costs you, all in
     price        = what the customer pays, before tax
     fee          = a share of that price, taken by a platform
     profit       = price - fee - landed cost
     GST          = charged on top of the price

   Profit can be set two ways, and the page always says which one
   is in use, because "25%" means two different things:
     - a markup on your cost      (25% of what you paid)
     - a margin on the sale price (25% of what they pay)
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

  function money(value) {
    return ui.money(value, store.settings().currency || "INR");
  }

  function newId() {
    return "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  /* Round a price UP to a friendly step: 1, 5, 10, 50 or 100.
     Up, never down — rounding down would quietly eat your profit. */
  var ROUND_STEPS = [0, 1, 5, 10, 50, 100];

  /* The words for one step, in the money you are actually quoting. */
  function roundWords(step) {
    if (!step) return "Do not round";
    return "Round up to the next " + ui.currencySign(store.settings().currency) + step;
  }

  /* ---------- the sum ---------- */

  /* Work out a price.

     input = {
       cost, packing, freight, other,   what one unit costs you
       feePct,                          platform or agent fee, % of the price
       profitBasis,                     "cost" (markup) or "price" (margin)
       profitPct,                       the profit you want
       gstRate,                         the rate you confirmed
       roundTo,                         0, 1, 5, 10, 50 or 100
       quantity,                        how many units, for the totals
       mode,                            "work" (work out a price) or "check"
       price                            only in "check" mode: the price you have in mind
     }

     Returns { ok: true, ...every number } or { ok: false, why: "..." }. */
  function workPrice(input) {
    var in_ = input || {};

    var cost = num(in_.cost);
    var packing = num(in_.packing);
    var freight = num(in_.freight);
    var other = num(in_.other);
    var landed = ui.round2(cost + packing + freight + other);

    if (landed <= 0) {
      return { ok: false, why: "Enter what one unit costs you first." };
    }

    var feePct = num(in_.feePct);
    var gstRate = num(in_.gstRate);
    var quantity = num(in_.quantity);
    if (quantity <= 0) quantity = 1;

    var basis = in_.profitBasis === "price" ? "price" : "cost";
    var profitPct = num(in_.profitPct);

    if (feePct >= 100) {
      return { ok: false, why: "A fee of 100% or more leaves nothing for you." };
    }

    var wanted;   /* the price before rounding */

    if (in_.mode === "check") {
      /* You already have a price in mind. Just work out the profit. */
      wanted = ui.round2(num(in_.price));
      if (wanted <= 0) {
        return { ok: false, why: "Enter the price you have in mind." };
      }
    } else if (basis === "cost") {
      /* Markup on cost: profit is a share of what you paid. */
      wanted = landed * (1 + profitPct / 100) / (1 - feePct / 100);
    } else {
      /* Margin on price: profit is a share of what they pay. */
      if (feePct + profitPct >= 100) {
        return {
          ok: false,
          why: "The fee (" + feePct + "%) and your margin (" + profitPct +
               "%) add up to " + ui.round2(feePct + profitPct) +
               "%. Together they must be under 100%, or there is nothing left to cover your cost."
        };
      }
      wanted = landed / (1 - (feePct + profitPct) / 100);
    }

    wanted = ui.round2(wanted);

    /* Round the price up to a friendly number. */
    var step = num(in_.roundTo);
    var price = wanted;
    if (step > 0) price = Math.ceil(wanted / step) * step;
    price = ui.round2(price);

    /* Every number below is worked out from the FINAL price, so the
       rows on screen always add up. */
    var fee = ui.round2(price * feePct / 100);
    var profit = ui.round2(price - fee - landed);
    var gst = ui.round2(price * gstRate / 100);
    var customerPays = ui.round2(price + gst);

    return {
      ok: true,
      cost: ui.round2(cost),
      packing: ui.round2(packing),
      freight: ui.round2(freight),
      other: ui.round2(other),
      landed: landed,

      feePct: feePct,
      profitBasis: basis,
      profitPct: profitPct,
      gstRate: gstRate,
      roundTo: step,
      unit: String(in_.unit || "").trim(),
      quantity: quantity,
      mode: in_.mode === "check" ? "check" : "work",

      priceBeforeRounding: wanted,
      price: price,
      roundingGain: ui.round2(price - wanted),

      fee: fee,
      profit: profit,
      gst: gst,
      customerPays: customerPays,

      /* The same profit, said the other two ways. */
      markupOnCost: landed > 0 ? ui.round2(profit / landed * 100) : 0,
      marginOnPrice: price > 0 ? ui.round2(profit / price * 100) : 0,

      totalBeforeTax: ui.round2(price * quantity),
      totalGst: ui.round2(gst * quantity),
      totalCustomer: ui.round2(customerPays * quantity),
      totalProfit: ui.round2(profit * quantity),
      totalLanded: ui.round2(landed * quantity)
    };
  }

  /* ---------- the page ---------- */

  var els = {};

  function fieldValue(name) {
    var el = els.form.elements[name];
    return el ? el.value : "";
  }

  function picked(name) {
    var el = els.form.querySelector('input[name="' + name + '"]:checked');
    return el ? el.value : "";
  }

  function currentInput() {
    return {
      cost: fieldValue("cost"),
      packing: fieldValue("packing"),
      freight: fieldValue("freight"),
      other: fieldValue("other"),
      unit: fieldValue("unit"),
      quantity: fieldValue("quantity"),
      feePct: fieldValue("feePct"),
      profitBasis: picked("profitBasis") || "cost",
      profitPct: fieldValue("profitPct"),
      gstRate: fieldValue("gstRate"),
      roundTo: fieldValue("roundTo"),
      mode: picked("mode") || "work",
      price: fieldValue("price")
    };
  }

  var last = null;   /* the last good result, so Save can use it */

  function draw() {
    var input = currentInput();

    /* In "check" mode the profit boxes are not used, so hide them. */
    var checking = input.mode === "check";
    els.workOnly.hidden = checking;
    els.checkOnly.hidden = !checking;

    var result = workPrice(input);

    if (!result.ok) {
      last = null;
      els.out.innerHTML = '<p class="note">' + ui.esc(result.why) + "</p>";
      els.saveBtn.disabled = true;
      drawMarket();
      return;
    }

    last = result;
    els.saveBtn.disabled = false;

    var slab = App.gst.slabFor(result.gstRate);
    var basisWords = result.profitBasis === "cost"
      ? "a markup on your cost"
      : "a margin on the selling price";

    var html = '<table class="sum"><tbody>';

    html += row("Your cost, all in", money(result.landed), "muted");
    html += row("Platform or agent fee" +
      (result.feePct ? " @" + result.feePct + "%" : ""), "− " + money(result.fee), "muted");
    html += row("Your profit", money(result.profit), "muted");

    html += '<tr class="sum-total"><th>Your price, before tax</th><td>' +
            ui.esc(money(result.price)) + "</td></tr>";

    html += row("GST" + (result.gstRate ? " @" + result.gstRate + "%" : " (none)"),
                "+ " + money(result.gst), "muted");

    html += '<tr class="sum-total"><th>What the customer pays</th><td>' +
            ui.esc(money(result.customerPays)) + "</td></tr>";

    html += "</tbody></table>";

    if (result.roundingGain > 0) {
      html += '<p class="hint">Rounding up to the next ' +
              ui.currencySign(store.settings().currency) + result.roundTo +
              " moved the price from " + money(result.priceBeforeRounding) +
              " to " + money(result.price) + ", which is " +
              money(result.roundingGain) + " more profit for you.</p>";
    }

    /* The same profit said the other way, so nothing is hidden. */
    html += '<p class="hint">That is <b>' + result.markupOnCost + "% on your cost</b> " +
            "and <b>" + result.marginOnPrice + "% of the selling price</b>. ";
    if (result.mode === "check") {
      html += "That is what the price you typed leaves you.";
    } else {
      html += "You asked for " + result.profitPct + "% as " + basisWords + ".";
    }
    html += "</p>";

    if (result.gstRate > 0) {
      var half = App.gst.halfOf(result.gstRate);
      html += '<p class="hint">Inside your own state this is CGST ' + half + "% + SGST " +
              half + "%. To another state it is IGST " + result.gstRate + "%.</p>";
    } else {
      html += '<p class="hint">No GST is added. Choose a rate above if you are registered for GST.</p>';
    }

    if (slab) {
      html += '<p class="hint">' + ui.esc(slab.label) + " — " + ui.esc(slab.note) + "</p>";
    }

    /* Totals for the whole order. */
    if (result.quantity > 1) {
      html += '<table class="sum"><tbody>';
      html += row("Units", String(result.quantity), "muted");
      html += row("Your cost, all units", money(result.totalLanded), "muted");
      html += '<tr class="sum-total"><th>Total before tax</th><td>' +
              ui.esc(money(result.totalBeforeTax)) + "</td></tr>";
      html += row("Total GST", "+ " + money(result.totalGst), "muted");
      html += '<tr class="sum-total"><th>Total the customer pays</th><td>' +
              ui.esc(money(result.totalCustomer)) + "</td></tr>";
      html += '<tr class="sum-total"><th>Your profit on the order</th><td>' +
              ui.esc(money(result.totalProfit)) + "</td></tr>";
      html += "</tbody></table>";
    }

    els.out.innerHTML = html;

    /* The market comparison depends on the price, so it moves too. */
    drawMarket();
  }

  function row(label, value, cls) {
    return "<tr" + (cls ? ' class="' + cls + '"' : "") + "><th>" + ui.esc(label) +
           "</th><td>" + ui.esc(value) + "</td></tr>";
  }

  /* ---------- the saved price list ---------- */

  function drawSaved() {
    var list = store.get().prices;
    var currency = store.settings().currency || "INR";

    if (!list.length) {
      els.savedList.innerHTML =
        '<p class="muted">No saved prices yet. Work one out above and press ' +
        "&ldquo;Save this price&rdquo;.</p>";
      return;
    }

    var html = "";
    for (var i = list.length - 1; i >= 0; i--) {
      var item = list[i];
      html += '<article class="record" data-id="' + ui.esc(item.id) + '">' +
        '<div class="record-head"><h3>' + ui.esc(item.name || "Untitled") + "</h3>" +
        (item.unit ? '<span class="badge badge-muted">' + ui.esc(item.unit) + "</span>" : "") +
        (item.hsn ? '<span class="badge badge-muted">HSN ' + ui.esc(item.hsn) + "</span>" : "") +
        "</div>" +
        '<p class="record-line"><b>' + ui.esc(ui.money(item.price, currency)) + "</b> before tax" +
        (item.gstRate ? " · GST " + ui.esc(item.gstRate) + "% · customer pays <b>" +
          ui.esc(ui.money(item.customerPays, currency)) + "</b>" : " · no GST") +
        "</p>" +
        '<p class="record-line muted small">Costs you ' +
        ui.esc(ui.money(item.landed, currency)) + " · profit " +
        ui.esc(ui.money(item.profit, currency)) + " per unit (" +
        ui.esc(item.marginOnPrice) + "% of the price)" +
        (item.savedOn ? " · saved " + ui.esc(ui.readDay(item.savedOn) ? prettyDay(item.savedOn) : item.savedOn) : "") +
        "</p>" +
        '<div class="btn-row">' +
        '<button class="btn btn-ghost btn-sm" type="button" data-act="load">Load into the calculator</button>' +
        '<button class="btn btn-ghost btn-sm" type="button" data-act="del">Delete</button>' +
        "</div></article>";
    }
    els.savedList.innerHTML = html;
  }

  function prettyDay(iso) {
    var day = ui.readDay(iso);
    if (!day) return iso;
    var months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun",
                  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return day.getDate() + " " + months[day.getMonth()] + " " + day.getFullYear();
  }

  function savePrice() {
    if (!last) {
      ui.toast("Work out a price first.", "warn");
      return;
    }

    var name = String(els.saveName.value || "").trim();
    if (!name) {
      ui.toast("Give this price a name, so you can find it later.", "warn");
      els.saveName.focus();
      return;
    }

    store.get().prices.push({
      id: newId(),
      name: name.slice(0, 80),
      hsn: String(fieldValue("hsn") || "").trim().slice(0, 12),
      unit: String(fieldValue("unit") || "").trim().slice(0, 24),
      savedOn: ui.todayISO(),

      landed: last.landed,
      price: last.price,
      gstRate: last.gstRate,
      customerPays: last.customerPays,
      profit: last.profit,
      marginOnPrice: last.marginOnPrice,
      markupOnCost: last.markupOnCost,
      feePct: last.feePct,

      /* Kept so the calculator can be filled in again exactly. */
      input: {
        cost: fieldValue("cost"),
        packing: fieldValue("packing"),
        freight: fieldValue("freight"),
        other: fieldValue("other"),
        quantity: fieldValue("quantity"),
        feePct: fieldValue("feePct"),
        profitPct: fieldValue("profitPct"),
        profitBasis: last.profitBasis,
        gstRate: fieldValue("gstRate"),
        roundTo: fieldValue("roundTo")
      }
    });

    store.save();
    els.saveName.value = "";
    ui.toast("Saved to your price list.", "ok");
    drawSaved();
  }

  function loadSaved(id) {
    var list = store.get().prices;
    var item = null;
    for (var i = 0; i < list.length; i++) if (list[i].id === id) item = list[i];
    if (!item) return;

    var source = item.input || {};
    var names = ["cost", "packing", "freight", "other", "quantity",
                 "feePct", "profitPct", "gstRate", "roundTo"];
    for (var n = 0; n < names.length; n++) {
      var el = els.form.elements[names[n]];
      if (el && source[names[n]] !== undefined) el.value = source[names[n]];
    }

    var basis = els.form.querySelector('input[name="profitBasis"][value="' +
                (item.profitBasis || "cost") + '"]');
    if (basis) basis.checked = true;
    var work = els.form.querySelector('input[name="mode"][value="work"]');
    if (work) work.checked = true;

    if (els.form.elements.unit) els.form.elements.unit.value = item.unit || "";
    if (els.form.elements.hsn) els.form.elements.hsn.value = item.hsn || "";
    els.saveName.value = item.name || "";

    draw();
    ui.toast("Loaded " + (item.name || "that price") + " into the calculator.", "ok");
    els.form.scrollIntoView({ block: "start", behavior: "smooth" });
  }

  function deleteSaved(id) {
    var list = store.get().prices;
    var item = null;
    for (var i = 0; i < list.length; i++) if (list[i].id === id) item = list[i];
    if (!item) return;
    if (!window.confirm("Delete the saved price \"" + (item.name || "Untitled") + "\"?")) return;

    for (var j = 0; j < list.length; j++) {
      if (list[j].id === id) { list.splice(j, 1); break; }
    }
    store.save();
    ui.toast("Deleted.", "ok");
    drawSaved();
  }

  /* ---------- prices seen in the market ---------- */

  /* How old is a price? Old prices are still shown, but the app says
     so plainly rather than pretending they are current. */
  function ageWords(seenOn) {
    var days = ui.daysFromToday(seenOn);
    if (days === null) return { text: "No date given", cls: "badge-warn", days: null };

    var ago = -days;
    if (ago < 0) return { text: "Dated in the future", cls: "badge-warn", days: ago };
    if (ago === 0) return { text: "Seen today", cls: "badge-ok", days: 0 };
    if (ago === 1) return { text: "Seen yesterday", cls: "badge-ok", days: 1 };
    if (ago < 30) return { text: "Seen " + ago + " days ago", cls: "badge-ok", days: ago };

    var months = Math.round(ago / 30);
    return {
      text: "Seen about " + months + (months === 1 ? " month ago" : " months ago"),
      cls: ago > 90 ? "badge-late" : "badge-ok",
      days: ago
    };
  }

  /* Newest sighting first, so a price you wrote down months ago cannot
     sit at the top looking current. Prices with no usable date go last. */
  function byDateSeen(a, b) {
    var da = ui.daysFromToday(a.seenOn);
    var db = ui.daysFromToday(b.seenOn);
    if (da === null && db === null) return 0;
    if (da === null) return 1;
    if (db === null) return -1;
    return db - da;   /* the larger the number, the further in the past */
  }

  function drawMarket() {
    var list = store.get().market.slice().sort(byDateSeen);
    var currency = store.settings().currency || "INR";

    /* Only prices in the same unit can be compared. Per-kg and
       per-piece are not the same thing, and averaging them would
       be a made-up number. */
    var unit = String(fieldValue("unit") || "").trim().toLowerCase();
    var same = [];
    var otherUnits = 0;

    for (var i = 0; i < list.length; i++) {
      var row = list[i];
      if (unit && String(row.unit || "").trim().toLowerCase() === unit) same.push(row);
      else if (unit) otherUnits++;
    }

    var html = "";

    if (!list.length) {
      html += '<p class="muted">No market prices saved yet. When you see a price for a ' +
              "similar product, write it down here with where you saw it.</p>";
    } else {
      for (var j = 0; j < list.length; j++) {
        var item = list[j];
        var age = ageWords(item.seenOn);

        html += '<article class="record" data-id="' + ui.esc(item.id) + '">' +
          '<div class="record-head"><h3>' + ui.esc(item.product || "(no product)") + "</h3>" +
          '<span class="badge ' + age.cls + '">' + ui.esc(age.text) + "</span>" +
          (item.unit ? '<span class="badge badge-muted">' + ui.esc(item.unit) + "</span>" : "") +
          "</div>" +
          '<p class="record-line"><b>' + ui.esc(ui.money(item.price, currency)) + "</b>" +
          (item.unit ? " " + ui.esc(item.unit) : "") + "</p>" +
          '<p class="record-line muted small">From ' +
          (item.url
            ? '<a href="' + ui.esc(item.url) + '" target="_blank" rel="noopener noreferrer">' +
              ui.esc(item.source || item.url) + "</a>"
            : ui.esc(item.source || "no source written down")) +
          (item.seenOn ? " · " + ui.esc(prettyDay(item.seenOn)) : "") + "</p>" +
          (item.note ? '<p class="record-line small">' + ui.esc(item.note) + "</p>" : "") +
          (age.days !== null && age.days > 90
            ? '<p class="record-line small"><b>This price is over three months old.</b> ' +
              "Check it again before you use it.</p>"
            : "") +
          '<div class="btn-row"><button class="btn btn-ghost btn-sm" type="button" data-act="delmarket">Delete</button></div>' +
          "</article>";
      }
    }

    /* The comparison. Only when we have something honest to compare. */
    if (last && same.length) {
      var total = 0;
      for (var k = 0; k < same.length; k++) total += Number(same[k].price) || 0;
      var average = ui.round2(total / same.length);
      var mine = last.price;
      var diff = ui.round2(mine - average);
      var percent = average > 0 ? ui.round2(diff / average * 100) : 0;

      html += '<div class="compare">' +
        "<h3>How your price compares</h3>" +
        '<p>Your price is <b>' + ui.esc(money(mine)) + "</b>" +
        (last.unit ? " " + ui.esc(last.unit) : "") + ". " +
        "The " + same.length + " market price" + (same.length === 1 ? "" : "s") +
        " you saved in the same unit average <b>" + ui.esc(money(average)) + "</b>.</p>" +
        "<p>That is <b>" + (diff > 0 ? money(diff) + " above" : diff < 0 ? money(-diff) + " below" : "the same as") +
        "</b> the average" + (average > 0 ? " (" + (percent > 0 ? "+" : "") + percent + "%)" : "") + ".</p>";

      /* Say plainly which prices were left out, and why. */
      if (otherUnits) {
        html += "<p>" + otherUnits + " saved price" + (otherUnits === 1 ? " is" : "s are") +
                " in a different unit and " + (otherUnits === 1 ? "is" : "are") +
                " not counted above. Per kg and per piece are not the same thing, " +
                "so averaging them would be a made-up number.</p>";
      }

      html += '<p class="hint">A comparison is only as good as what you wrote down. ' +
        "The app did not fetch these prices and cannot check them.</p>" +
        "</div>";
    } else if (last && unit && otherUnits) {
      html += '<p class="hint">You have ' + otherUnits + " saved price" +
              (otherUnits === 1 ? "" : "s") + " in a different unit, so they are not compared. " +
              "Per kg and per piece are not the same thing.</p>";
    } else if (last && !unit) {
      html += '<p class="hint">Write a unit above (per kg, per piece) and the app will compare ' +
              "your price with the market prices in the same unit.</p>";
    }

    els.marketList.innerHTML = html;
  }

  function addMarket() {
    var product = String(els.marketProduct.value || "").trim();
    var price = parseFloat(els.marketPrice.value);
    var seenOn = els.marketSeen.value;

    if (!product) {
      ui.toast("What product is this price for?", "warn");
      els.marketProduct.focus();
      return;
    }
    if (!isFinite(price) || price <= 0) {
      ui.toast("Enter the price you saw.", "warn");
      els.marketPrice.focus();
      return;
    }
    if (seenOn && !ui.readDay(seenOn)) {
      ui.toast("That date does not exist. Check the day and the month.", "bad");
      els.marketSeen.focus();
      return;
    }

    var url = String(els.marketUrl.value || "").trim();
    if (url && !/^https?:\/\//i.test(url)) url = "https://" + url;

    store.get().market.push({
      id: newId(),
      product: product.slice(0, 120),
      price: ui.round2(price),
      unit: String(els.marketUnit.value || "").trim().slice(0, 24),
      source: String(els.marketSource.value || "").trim().slice(0, 120),
      url: url.slice(0, 300),
      seenOn: seenOn || ui.todayISO(),
      note: String(els.marketNote.value || "").trim().slice(0, 300),
      addedOn: ui.todayISO()
    });

    store.save();

    els.marketProduct.value = "";
    els.marketPrice.value = "";
    els.marketSource.value = "";
    els.marketUrl.value = "";
    els.marketNote.value = "";

    ui.toast("Market price saved.", "ok");
    drawMarket();
  }

  function deleteMarket(id) {
    var list = store.get().market;
    var item = null;
    for (var i = 0; i < list.length; i++) if (list[i].id === id) item = list[i];
    if (!item) return;
    if (!window.confirm("Delete the saved price for \"" + (item.product || "this product") + "\"?")) return;

    for (var j = 0; j < list.length; j++) {
      if (list[j].id === id) { list.splice(j, 1); break; }
    }
    store.save();
    ui.toast("Deleted.", "ok");
    drawMarket();
  }

  /* ---------- start ---------- */

  function buildRateList() {
    var html = '<option value="0">0% — no GST (or not registered)</option>';
    for (var i = 0; i < App.gst.SLABS.length; i++) {
      var slab = App.gst.SLABS[i];
      if (slab.rate === 0) continue;   /* already the first option */
      html += '<option value="' + slab.rate + '">' + ui.esc(slab.label) + "</option>";
    }
    els.form.elements.gstRate.innerHTML = html;
  }

  function buildRoundList() {
    var html = "";
    for (var i = 0; i < ROUND_STEPS.length; i++) {
      html += '<option value="' + ROUND_STEPS[i] + '">' +
              ui.esc(roundWords(ROUND_STEPS[i])) + "</option>";
    }
    els.form.elements.roundTo.innerHTML = html;
  }

  function init() {
    var page = document.getElementById("page-pricing");
    if (!page || page.dataset.ready) return;
    page.dataset.ready = "1";

    els.form = document.getElementById("priceForm");
    els.out = document.getElementById("priceOut");
    els.workOnly = document.getElementById("priceWorkOnly");
    els.checkOnly = document.getElementById("priceCheckOnly");
    els.saveBtn = document.getElementById("priceSave");
    els.saveName = document.getElementById("priceName");
    els.savedList = document.getElementById("savedPrices");
    els.marketList = document.getElementById("marketList");

    els.marketProduct = document.getElementById("marketProduct");
    els.marketPrice = document.getElementById("marketPrice");
    els.marketUnit = document.getElementById("marketUnit");
    els.marketSource = document.getElementById("marketSource");
    els.marketUrl = document.getElementById("marketUrl");
    els.marketSeen = document.getElementById("marketSeen");
    els.marketNote = document.getElementById("marketNote");

    buildRateList();
    buildRoundList();

    /* Start from your saved margin and today's date. */
    els.form.elements.profitPct.value = store.settings().defaultMargin || 25;
    els.marketSeen.value = ui.todayISO();
    els.form.elements.quantity.value = 1;

    els.form.addEventListener("input", draw);
    els.form.addEventListener("change", draw);

    /* The page is one big form with no submit button. Pressing Enter
       must not reload the page and lose everything typed. */
    els.form.addEventListener("submit", function (event) { event.preventDefault(); });

    els.saveBtn.addEventListener("click", savePrice);

    els.savedList.addEventListener("click", function (event) {
      var button = event.target.closest("button[data-act]");
      if (!button) return;
      var card = button.closest(".record");
      if (!card) return;
      var id = card.getAttribute("data-id");
      if (button.getAttribute("data-act") === "load") loadSaved(id);
      else if (button.getAttribute("data-act") === "del") deleteSaved(id);
    });

    document.getElementById("marketAdd").addEventListener("click", addMarket);
    document.getElementById("marketForm").addEventListener("keydown", function (event) {
      if (event.key === "Enter" && event.target.tagName !== "TEXTAREA") {
        event.preventDefault();
        addMarket();
      }
    });

    els.marketList.addEventListener("click", function (event) {
      var button = event.target.closest('button[data-act="delmarket"]');
      if (!button) return;
      var card = button.closest(".record");
      if (card) deleteMarket(card.getAttribute("data-id"));
    });

    draw();
    drawSaved();
    drawMarket();
  }

  /* Redraw when something else changes the saved data. */
  function refresh() {
    if (!els.form) return;
    /* The rounding words carry the money you quote in, so they are
       written again whenever the settings change. */
    var wanted = els.form.elements.roundTo.value;
    buildRoundList();
    els.form.elements.roundTo.value = wanted;
    drawSaved();
    drawMarket();
  }

  App.pricing = {
    init: init,
    refresh: refresh,
    workPrice: workPrice,
    ageWords: ageWords,
    ROUND_STEPS: ROUND_STEPS, roundWords: roundWords
  };

})(window.App);
