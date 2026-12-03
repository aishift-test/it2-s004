/* ============================================================
   hsn.js — the HSN & GST page.

   Three jobs:
     1. Find an HSN code from a code or from a product name.
     2. Let you pick and confirm the GST rate.
     3. Work out CGST, SGST or IGST on an amount.

   The big HSN list is loaded only when this page is first opened,
   so the rest of the app stays quick.
   ============================================================ */
window.App = window.App || {};

(function (App) {
  "use strict";

  var ui = App.ui;
  var store = App.store;

  var MAX_RESULTS = 40;
  var dataPromise = null;

  var chosen = null;      /* the HSN row the user picked */
  var lastQuery = "";
  var selectedIndex = -1;

  /* ---------- loading the big list ---------- */

  function loadData() {
    if (dataPromise) return dataPromise;

    dataPromise = new Promise(function (resolve, reject) {
      if (window.HSN_DATA) { resolve(window.HSN_DATA); return; }

      var script = document.createElement("script");
      script.src = "data/hsn.js";
      script.async = true;
      script.onload = function () {
        if (window.HSN_DATA) resolve(window.HSN_DATA);
        else reject(new Error("The HSN file loaded but held no data."));
      };
      script.onerror = function () {
        reject(new Error("The HSN file could not be loaded."));
      };
      document.head.appendChild(script);
    });

    /* If the file cannot be fetched — a flaky connection, for
       example — forget the failed attempt so that trying again
       really does try again. */
    dataPromise.catch(function () {
      dataPromise = null;
      if (window.HSN_DATA) dataPromise = Promise.resolve(window.HSN_DATA);
    });

    return dataPromise;
  }

  /* ---------- searching ---------- */

  function normalise(text) {
    return String(text || "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  }

  /* Words that appear in almost every description and so tell us nothing. */
  var NOISE = { of: 1, and: 1, the: 1, for: 1, with: 1, other: 1, not: 1, or: 1, in: 1, to: 1, a: 1, an: 1, by: 1, as: 1 };

  function search(rows, query) {
    var raw = String(query || "").trim();
    if (!raw) return [];

    /* A pure number is treated as a code. */
    if (/^[0-9]{2,8}$/.test(raw)) {
      var byCode = [];
      for (var i = 0; i < rows.length; i++) {
        if (rows[i][0] === raw) byCode.push({ row: rows[i], rank: 0 });
      }
      for (var j = 0; j < rows.length; j++) {
        if (rows[j][0] !== raw && rows[j][0].indexOf(raw) === 0) {
          byCode.push({ row: rows[j], rank: 1 });
        }
      }
      byCode.sort(function (a, b) {
        if (a.rank !== b.rank) return a.rank - b.rank;
        return a.row[0].localeCompare(b.row[0]);
      });
      return byCode.slice(0, MAX_RESULTS).map(function (item) { return item.row; });
    }

    /* Otherwise treat it as words and score each description.

       Two ideas do the heavy lifting here:

       1. Rare words matter more. "shirts" appears in a handful of
          entries, "cotton" in hundreds. So a match on "shirts"
          must beat a match on "cotton", or "cotton t-shirts"
          would return cotton seed oil.

       2. The whole phrase together is a very strong signal. If a
          description contains "basmati rice" as written, it goes
          to the top. */
    var phrase = normalise(raw);
    var words = phrase.split(" ").filter(function (word) {
      return word.length > 1 && !NOISE[word];
    });
    if (!words.length) return [];

    var haystacks = new Array(rows.length);
    var df = new Array(words.length);
    var w, k;

    for (w = 0; w < words.length; w++) df[w] = 0;

    for (k = 0; k < rows.length; k++) {
      haystacks[k] = " " + normalise(rows[k][1]) + " ";
      for (w = 0; w < words.length; w++) {
        if (haystacks[k].indexOf(words[w]) !== -1) df[w]++;
      }
    }

    /* How much a word tells us. A word nobody has is worth a lot. */
    var weight = new Array(words.length);
    var weightTotal = 0;
    for (w = 0; w < words.length; w++) {
      weight[w] = Math.log(1 + rows.length / (1 + df[w]));
      weightTotal += weight[w];
    }
    if (weightTotal <= 0) return [];

    var scored = [];
    for (k = 0; k < rows.length; k++) {
      var got = 0;
      for (w = 0; w < words.length; w++) {
        if (haystacks[k].indexOf(words[w]) !== -1) got += weight[w];
      }
      if (got <= 0) continue;

      var score = got / weightTotal;
      /* A tidy bonus when the whole phrase appears. */
      if (words.length > 1 && haystacks[k].indexOf(phrase) !== -1) score += 1;

      scored.push({ row: rows[k], score: score, len: rows[k][1].length });
    }

    if (!scored.length) return [];

    scored.sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      /* Same score: the shorter description is usually the plainer match. */
      if (a.len !== b.len) return a.len - b.len;
      return a.row[0].localeCompare(b.row[0]);
    });

    return scored.slice(0, MAX_RESULTS).map(function (item) { return item.row; });
  }

  /* ---------- drawing the results ---------- */

  function drawResults(rows) {
    var box = document.getElementById("hsnResults");
    var count = document.getElementById("hsnCount");
    if (!box) return;

    if (!lastQuery.trim()) {
      box.innerHTML = '<li class="pick-empty">Type a code or a product name above.</li>';
      if (count) count.textContent = "";
      return;
    }

    if (!rows.length) {
      box.innerHTML = '<li class="pick-empty">Nothing found. Try fewer words, or a different spelling.</li>';
      if (count) count.textContent = "";
      return;
    }

    /* Group the matches under their 4-digit heading. The list is far
       easier to scan that way, and the heading tells you the family
       the product belongs to. */
    var groups = [];
    var seen = {};
    var i;

    for (i = 0; i < rows.length; i++) {
      var head = rows[i][0].slice(0, 4);
      if (!seen[head]) {
        seen[head] = { code: head, title: "", items: [] };
        groups.push(seen[head]);
      }
      seen[head].items.push(rows[i]);
    }

    /* Fill in the heading's own wording when we have it. */
    for (i = 0; i < groups.length; i++) {
      for (var k = 0; k < rows.length; k++) {
        if (rows[k][0] === groups[i].code) { groups[i].title = rows[k][1]; break; }
      }
    }

    var html = "";
    for (var g = 0; g < groups.length; g++) {
      var group = groups[g];
      html += '<li class="pick-group">' +
                '<span class="pick-group-code">' + ui.esc(group.code) + "</span>" +
                '<span class="pick-group-title">' + ui.esc(group.title || "Heading " + group.code) + "</span>" +
              "</li>";

      for (var n = 0; n < group.items.length; n++) {
        var code = group.items[n][0];
        var desc = group.items[n][1];
        var kind = code.length <= 4 ? "heading" : (code.length <= 6 ? "sub-heading" : "code");
        html += '<li><button type="button" class="pick" data-code="' + ui.esc(code) + '">' +
                  '<span class="pick-code">' + ui.esc(code) + "</span>" +
                  '<span class="pick-desc">' + ui.esc(desc) + "</span>" +
                  '<span class="pick-kind">' + kind + "</span>" +
                "</button></li>";
      }
    }
    box.innerHTML = html;

    if (count) {
      count.textContent = rows.length === MAX_RESULTS
        ? "Showing the first " + MAX_RESULTS + " matches. Add more words to narrow it down."
        : rows.length + (rows.length === 1 ? " match" : " matches");
    }
  }

  /* ---------- choosing a code ---------- */

  function choose(code, description) {
    chosen = { code: code, description: description };

    var box = document.getElementById("hsnChosen");
    var empty = document.getElementById("hsnChosenEmpty");
    if (box) {
      box.hidden = false;
      document.getElementById("chosenCode").textContent = code;
      document.getElementById("chosenDesc").textContent = description;
      document.getElementById("chosenKind").textContent =
        code.length <= 4 ? "4-digit heading" :
        (code.length <= 6 ? "6-digit sub-heading" : "8-digit code");
    }
    if (empty) empty.hidden = true;

    /* Move the page down to the rate step. */
    var rateStep = document.getElementById("hsnStepRate");
    if (rateStep) rateStep.scrollIntoView({ block: "start", behavior: "smooth" });
  }

  /* ---------- the rate the user confirms ---------- */

  function currentRate() {
    var select = document.getElementById("rateSelect");
    if (!select) return 0;
    var value = parseFloat(select.value);
    return isFinite(value) ? value : 0;
  }

  function refreshRateNote() {
    var note = document.getElementById("rateNote");
    var select = document.getElementById("rateSelect");
    if (!note || !select) return;

    var slab = App.gst.slabFor(currentRate());
    note.textContent = slab ? slab.note : "";
  }

  function confirmRate() {
    var button = document.getElementById("rateConfirm");
    var stamp = document.getElementById("rateConfirmedAt");
    if (!stamp) return;

    if (!chosen) {
      ui.toast("Pick an HSN code first.", "warn");
      return;
    }

    var today = new Date();
    var pretty = today.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

    chosen.rate = currentRate();
    chosen.rateConfirmedOn = today.toISOString().slice(0, 10);

    stamp.hidden = false;
    stamp.className = "confirmed";
    stamp.innerHTML = "Rate confirmed by you: <b>" + ui.esc(currentRate()) +
      "%</b> for HSN " + ui.esc(chosen.code) + " on " + ui.esc(pretty) + ".";

    if (button) button.textContent = "Rate confirmed — change it";

    calculate();
    ui.toast("Rate saved for this code.", "ok");
  }

  /* ---------- the tax sum ---------- */

  function fillSupplyStates() {
    var supply = document.getElementById("supplyState");
    if (!supply || supply.options.length > 1) return;

    for (var i = 0; i < App.states.length; i++) {
      var option = document.createElement("option");
      option.value = App.states[i].code;
      option.textContent = App.states[i].name + " (" + App.states[i].code + ")";
      supply.appendChild(option);
    }
  }

  function calculate() {
    var box = document.getElementById("taxOut");
    if (!box) return;

    var amountEl = document.getElementById("taxAmount");
    var supplyEl = document.getElementById("supplyState");
    var cessEl = document.getElementById("cessRate");
    var sellerState = String(store.settings().state || "");

    var amount = parseFloat(amountEl && amountEl.value);
    if (!isFinite(amount) || amount <= 0) {
      box.innerHTML = '<p class="muted">Enter an amount to see the tax.</p>';
      return;
    }

    /* The place of supply decides CGST + SGST or IGST. */
    var place = (supplyEl && supplyEl.value) || sellerState;
    var sameState = !!place && !!sellerState && place === sellerState;

    var cess = parseFloat(cessEl && cessEl.value);
    if (!isFinite(cess) || cess < 0) cess = 0;

    var result = App.gst.calculate(amount, currentRate(), sameState, cess);
    var currency = store.settings().currency || "INR";

    var rows = [
      ["Taxable value", ui.money(result.taxable, currency)]
    ];

    if (result.sameState) {
      rows.push(["CGST @ " + App.gst.halfOf(result.rate) + "%", ui.money(result.cgst, currency)]);
      rows.push(["SGST @ " + App.gst.halfOf(result.rate) + "%", ui.money(result.sgst, currency)]);
    } else {
      rows.push(["IGST @ " + result.rate + "%", ui.money(result.igst, currency)]);
    }
    if (result.cess > 0) {
      rows.push(["Compensation cess @ " + result.cessRate + "%", ui.money(result.cess, currency)]);
    }
    rows.push(["Total tax", ui.money(result.totalTax, currency)]);

    var html = '<table class="sum"><tbody>';
    for (var i = 0; i < rows.length; i++) {
      html += "<tr><th>" + ui.esc(rows[i][0]) + "</th><td>" + ui.esc(rows[i][1]) + "</td></tr>";
    }
    html += '<tr class="sum-total"><th>Invoice total</th><td>' + ui.esc(ui.money(result.total, currency)) + "</td></tr>";
    html += "</tbody></table>";

    var kind = App.gst.supplyKind(result.sameState);
    if (!sellerState) {
      kind += " — set your state in Settings to get this right";
    }
    html += '<p class="muted small">' + ui.esc(kind) + "</p>";

    box.innerHTML = html;
  }

  /* ---------- start ---------- */

  function init() {
    var input = document.getElementById("hsnSearch");
    if (!input || input.dataset.ready) return;
    input.dataset.ready = "1";

    fillSupplyStates();

    /* Show the rate list straight away. */
    var select = document.getElementById("rateSelect");
    if (select && select.options.length <= 1) {
      for (var i = 0; i < App.gst.SLABS.length; i++) {
        var option = document.createElement("option");
        option.value = String(App.gst.SLABS[i].rate);
        option.textContent = App.gst.SLABS[i].label;
        select.appendChild(option);
      }
      select.value = "18";
    }
    refreshRateNote();

    /* Fill in the seller's own state as the first guess for place of supply. */
    var supply = document.getElementById("supplyState");
    var sellerState = String(store.settings().state || "");
    if (supply && sellerState) supply.value = sellerState;

    /* Search as you type, but not on every single letter. */
    var timer = null;
    input.addEventListener("input", function () {
      window.clearTimeout(timer);
      timer = window.setTimeout(function () {
        lastQuery = input.value;
        loadData().then(function (payload) {
          drawResults(search(payload.rows, lastQuery));
        }).catch(function (problem) {
          document.getElementById("hsnResults").innerHTML =
            '<li class="pick-empty">' + ui.esc(problem.message) + "</li>";
        });
      }, 160);
    });

    /* Clicking a result. */
    document.getElementById("hsnResults").addEventListener("click", function (event) {
      var button = event.target.closest(".pick");
      if (!button) return;
      choose(button.getAttribute("data-code"), button.querySelector(".pick-desc").textContent);
    });

    /* Arrow keys and Enter move through the list. */
    input.addEventListener("keydown", function (event) {
      var buttons = document.querySelectorAll("#hsnResults .pick");
      if (!buttons.length) return;

      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        selectedIndex += (event.key === "ArrowDown" ? 1 : -1);
        if (selectedIndex < 0) selectedIndex = buttons.length - 1;
        if (selectedIndex >= buttons.length) selectedIndex = 0;
        for (var i = 0; i < buttons.length; i++) buttons[i].classList.toggle("is-active", i === selectedIndex);
        buttons[selectedIndex].scrollIntoView({ block: "nearest" });
      } else if (event.key === "Enter" && selectedIndex >= 0 && buttons[selectedIndex]) {
        event.preventDefault();
        buttons[selectedIndex].click();
      }
    });

    /* The rate step. */
    if (select) select.addEventListener("change", function () { refreshRateNote(); calculate(); });
    var confirmBtn = document.getElementById("rateConfirm");
    if (confirmBtn) confirmBtn.addEventListener("click", confirmRate);

    /* The sum. */
    ["taxAmount", "supplyState", "cessRate"].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.addEventListener("input", calculate);
      if (el) el.addEventListener("change", calculate);
    });

    calculate();

    /* Start loading the code list now, and say where it came from. */
    var meta = document.getElementById("hsnMeta");
    if (meta) meta.textContent = "Loading the code list…";

    loadData().then(function (payload) {
      if (!meta) return;
      var info = payload.meta || {};
      meta.innerHTML = "Codes: <b>" + ui.esc(payload.rows.length.toLocaleString("en-IN")) +
        "</b> · Source: " + ui.esc(info.source || "unknown") +
        " · Retrieved: " + ui.esc(info.retrieved || "unknown") +
        " · This file holds <b>no GST rates</b> on purpose.";
    }).catch(function (problem) {
      if (meta) meta.textContent = problem.message;
    });
  }

  App.hsn = { init: init, loadData: loadData, search: search };

})(window.App);
