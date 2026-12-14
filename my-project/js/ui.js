/* ============================================================
   ui.js — small shared helpers.
   Toasts, safe text, and the format checks for tax numbers.
   ============================================================ */
window.App = window.App || {};

(function (App) {
  "use strict";

  var ui = {};

  /* ---------- Toasts ---------- */

  ui.toast = function (message, kind) {
    var holder = document.getElementById("toasts");
    if (!holder) return;

    var box = document.createElement("div");
    box.className = "toast" + (kind ? " is-" + kind : "");
    box.textContent = message;
    holder.appendChild(box);

    window.setTimeout(function () {
      box.style.transition = "opacity .2s ease";
      box.style.opacity = "0";
      window.setTimeout(function () {
        if (box.parentNode) box.parentNode.removeChild(box);
      }, 220);
    }, kind === "bad" ? 6000 : 3200);
  };

  /* ---------- Safe text ---------- */

  /* Use this before putting user text into HTML. */
  ui.esc = function (value) {
    return String(value === null || value === undefined ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  };

  /* ---------- Numbers and money ---------- */

  ui.money = function (amount, currency) {
    var value = Number(amount);
    if (!isFinite(value)) value = 0;
    var text = value.toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
    return (currency === "INR" || !currency ? "₹" : currency + " ") + text;
  };

  /* Just the sign, for a sentence that talks about money without
     showing a figure. Rupees get the ₹ sign; anything else gets its
     code, because "$" alone would be wrong for the UAE dirham. */
  ui.currencySign = function (currency) {
    var code = String(currency || "INR").toUpperCase();
    return code === "INR" ? "₹" : code + " ";
  };

  /* Round to 2 decimal places without floating point surprises. */
  ui.round2 = function (value) {
    return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
  };

  /* ---------- Amount in words ---------- */

  /* Indian numbering: crore, lakh, thousand, hundred. Not million —
     an Indian quotation that says "one million" looks wrong. */
  var WORDS_ONES = ["", "one", "two", "three", "four", "five", "six", "seven",
    "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen",
    "sixteen", "seventeen", "eighteen", "nineteen"];
  var WORDS_TENS = ["", "", "twenty", "thirty", "forty", "fifty",
    "sixty", "seventy", "eighty", "ninety"];

  function under100(n) {
    if (n < 20) return WORDS_ONES[n];
    var ten = WORDS_TENS[Math.floor(n / 10)];
    var one = WORDS_ONES[n % 10];
    return one ? ten + "-" + one : ten;
  }

  function inIndianWords(n) {
    if (n === 0) return "zero";

    var parts = [];
    var crore = Math.floor(n / 10000000);
    var lakh = Math.floor((n % 10000000) / 100000);
    var thousand = Math.floor((n % 100000) / 1000);
    var hundred = Math.floor((n % 1000) / 100);
    var rest = n % 100;

    if (crore) parts.push(inIndianWords(crore) + " crore");
    if (lakh) parts.push(under100(lakh) + " lakh");
    if (thousand) parts.push(under100(thousand) + " thousand");
    if (hundred) parts.push(WORDS_ONES[hundred] + " hundred");
    if (rest) parts.push(under100(rest));

    return parts.join(" ");
  }

  /* The rest of the world groups in threes: thousand, million,
     billion. A dollar invoice that says "one lakh" would be read as
     a mistake, so a currency that is not the rupee gets these. */
  function inWorldWords(n) {
    if (n === 0) return "zero";

    var parts = [];
    var billion = Math.floor(n / 1000000000);
    var million = Math.floor((n % 1000000000) / 1000000);
    var thousand = Math.floor((n % 1000000) / 1000);
    var rest = n % 1000;

    if (billion) parts.push(inWorldWords(billion) + " billion");
    if (million) parts.push(inWorldWords(million) + " million");
    if (thousand) parts.push(inWorldWords(thousand) + " thousand");
    if (rest >= 100) {
      parts.push(WORDS_ONES[Math.floor(rest / 100)] + " hundred");
      if (rest % 100) parts.push(under100(rest % 100));
    } else if (rest) {
      parts.push(under100(rest));
    }

    return parts.join(" ");
  }

  function capitalise(text) {
    return String(text).replace(/(^|[\s-])([a-z])/g, function (all, before, letter) {
      return before + letter.toUpperCase();
    });
  }

  /* What each currency is called in words, and how its small change
     is written. The rupee is the one this app is built for; the
     others are here because Settings offers them. */
  var CURRENCY_WORDS = {
    INR: { one: "Rupees", sub: "Paise", indian: true },
    USD: { one: "US Dollars", sub: "Cents" },
    EUR: { one: "Euros", sub: "Cents" },
    AED: { one: "UAE Dirhams", sub: "Fils" },
    GBP: { one: "Pounds", sub: "Pence" }
  };

  /* "Rupees One Lakh Five Thousand and Fifty Paise Only"
     "US Dollars One Hundred Thousand and Fifty Cents Only" */
  ui.amountInWords = function (amount, currency) {
    var value = Number(amount);
    if (!isFinite(value)) return "";

    var words = CURRENCY_WORDS[String(currency || "INR").toUpperCase()] || CURRENCY_WORDS.INR;
    var group = words.indian ? inIndianWords : inWorldWords;

    var negative = value < 0;
    value = Math.abs(value);

    /* Work in the smallest unit so that rounding is done once, on
       whole numbers. */
    var totalSmall = Math.round(value * 100);
    var whole = Math.floor(totalSmall / 100);
    var small = totalSmall % 100;

    var text = words.one + " " + capitalise(group(whole));
    if (small) text += " and " + capitalise(under100(small)) + " " + words.sub;
    if (negative) text = "Minus " + text;

    return text + " Only";
  };

  /* ---------- Dates ---------- */

  /* Read "YYYY-MM-DD" into a real date, or null.

     JavaScript turns 31 February into 3 March without complaining, so
     the date is read back and checked. A date that does not exist
     counts as no date at all. */
  ui.readDay = function (iso) {
    var text = String(iso || "").trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return null;

    var parts = text.split("-");
    var year = Number(parts[0]);
    var month = Number(parts[1]);
    var date = Number(parts[2]);
    var day = new Date(year, month - 1, date);

    if (day.getFullYear() !== year || day.getMonth() !== month - 1 || day.getDate() !== date) {
      return null;
    }
    return day;
  };

  /* Whole days from today to that date. A date in the past gives a
     negative number. Null when the text is not a real date. */
  ui.daysFromToday = function (iso) {
    var day = ui.readDay(iso);
    if (!day) return null;

    var now = new Date();
    var midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.round((day - midnight) / 86400000);
  };

  /* Today as "YYYY-MM-DD", in your own time zone. */
  ui.todayISO = function () {
    var now = new Date();
    return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  };

  /* ---------- Format checks ---------- */

  var CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";

  /* The 15th character of a GSTIN is a check digit.
     This works out what it should be for the first 14. */
  ui.gstinCheckDigit = function (first14) {
    var sum = 0;
    for (var i = 0; i < 14; i++) {
      var value = CHARS.indexOf(first14.charAt(i));
      if (value < 0) return "";
      var factor = (i % 2 === 0) ? 1 : 2;
      var product = value * factor;
      sum += Math.floor(product / 36) + (product % 36);
    }
    return CHARS.charAt((36 - (sum % 36)) % 36);
  };

  var GSTIN_SHAPE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
  var PAN_SHAPE = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
  var IFSC_SHAPE = /^[A-Z]{4}0[A-Z0-9]{6}$/;

  /* Every check returns { ok: true } or { ok: false, why: "..." }. */
  ui.check = {};

  ui.check.gstin = function (raw) {
    var text = String(raw || "").toUpperCase().replace(/\s/g, "");
    if (!text) return { ok: true, empty: true };
    if (text.length !== 15) {
      return { ok: false, why: "A GSTIN has 15 characters. This one has " + text.length + "." };
    }
    if (!GSTIN_SHAPE.test(text)) {
      return { ok: false, why: "The shape looks wrong. It should be like 24AAAAA0000A1Z8." };
    }
    if (App.states && !App.stateName(text.slice(0, 2))) {
      return { ok: false, why: "The first two digits are not a known state code." };
    }
    var wanted = ui.gstinCheckDigit(text.slice(0, 14));
    if (wanted && wanted !== text.charAt(14)) {
      return { ok: false, why: "The check digit is wrong. It should end with " + wanted + "." };
    }
    return { ok: true };
  };

  ui.check.pan = function (raw) {
    var text = String(raw || "").toUpperCase().replace(/\s/g, "");
    if (!text) return { ok: true, empty: true };
    if (!PAN_SHAPE.test(text)) {
      return { ok: false, why: "A PAN is 5 letters, 4 digits and 1 letter, like AAAAA0000A." };
    }
    return { ok: true };
  };

  ui.check.ifsc = function (raw) {
    var text = String(raw || "").toUpperCase().replace(/\s/g, "");
    if (!text) return { ok: true, empty: true };
    if (!IFSC_SHAPE.test(text)) {
      return { ok: false, why: "An IFSC is 4 letters, a zero, then 6 letters or digits." };
    }
    return { ok: true };
  };

  ui.check.pincode = function (raw) {
    var text = String(raw || "").replace(/\s/g, "");
    if (!text) return { ok: true, empty: true };
    if (!/^[1-9][0-9]{5}$/.test(text)) {
      return { ok: false, why: "A PIN code is 6 digits and does not start with 0." };
    }
    return { ok: true };
  };

  ui.check.email = function (raw) {
    var text = String(raw || "").trim();
    if (!text) return { ok: true, empty: true };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(text)) {
      return { ok: false, why: "That email address does not look complete." };
    }
    return { ok: true };
  };

  /* Show the result of a check under a field. */
  ui.showCheck = function (hintEl, result, okText) {
    if (!hintEl) return;
    hintEl.classList.remove("is-bad", "is-ok");
    if (result.empty) {
      hintEl.textContent = hintEl.getAttribute("data-rest") || "";
      return;
    }
    if (result.ok) {
      hintEl.classList.add("is-ok");
      hintEl.textContent = okText || "Looks right.";
    } else {
      hintEl.classList.add("is-bad");
      hintEl.textContent = result.why;
    }
  };

  /* ---------- document numbers ---------- */

  /* A number written as 001, 012, 123. */
  function pad3(n) {
    var text = String(Math.max(1, Math.round(Number(n) || 1)));
    while (text.length < 3) text = "0" + text;
    return text;
  }

  /* A document number that is not already used.

     `records` is a list of saved quotations or invoices, each with an
     id and a number. If `wanted` is free it is kept as it is. If it
     is taken, the number on the end is moved up until a free one is
     found. So two documents can never share a number, which matters
     most for tax invoices: an invoice number, once used, cannot be
     given to a second invoice. */
  ui.freeNumber = function (wanted, records, ignoreId, stem) {
    var taken = {};
    for (var i = 0; i < records.length; i++) {
      if (records[i].id !== ignoreId) {
        taken[String(records[i].number || "").toUpperCase()] = true;
      }
    }

    var text = String(wanted || "").trim();
    if (text && !taken[text.toUpperCase()]) return text;

    var match = text.match(/^(.*?)(\d+)$/);
    var head = match ? match[1] : (String(stem || "").trim() || "DOC") + "-";
    var start = match ? Number(match[2]) : 1;

    for (var n = start; n < start + 5000; n++) {
      var candidate = head + pad3(n);
      if (!taken[candidate.toUpperCase()]) return candidate;
    }
    return text || head + pad3(1);
  };

  ui.pad3 = pad3;

  App.ui = ui;

})(window.App);
