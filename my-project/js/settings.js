/* ============================================================
   settings.js — the Settings page.

   Loads your company details into the form, checks the tax
   numbers as you type, and saves everything to the browser.
   ============================================================ */
window.App = window.App || {};

(function (App) {
  "use strict";

  var store = App.store;
  var ui = App.ui;

  var form = null;

  /* Every text field on the form, by name. */
  var TEXT_FIELDS = [
    "companyName", "website", "addressLine1", "addressLine2", "city",
    "pincode", "phone", "email", "gstin", "pan",
    "bankName", "accountName", "accountNumber", "ifsc", "upi",
    "paymentTerms", "deliveryTerms", "quotePrefix", "invoicePrefix"
  ];

  var NUMBER_FIELDS = ["defaultMargin", "nextQuote", "nextInvoice"];

  /* ---------- the state dropdown ---------- */

  function buildStateList() {
    var select = document.getElementById("stateSelect");
    if (!select || !App.states) return;

    for (var i = 0; i < App.states.length; i++) {
      var option = document.createElement("option");
      option.value = App.states[i].code;
      option.textContent = App.states[i].name + " (" + App.states[i].code + ")";
      select.appendChild(option);
    }
  }

  /* ---------- fill the form from saved data ---------- */

  function fill() {
    if (!form) return;
    var saved = store.settings();

    for (var i = 0; i < TEXT_FIELDS.length; i++) {
      var name = TEXT_FIELDS[i];
      if (form.elements[name]) form.elements[name].value = saved[name] || "";
    }
    for (var j = 0; j < NUMBER_FIELDS.length; j++) {
      var key = NUMBER_FIELDS[j];
      if (form.elements[key]) form.elements[key].value = saved[key];
    }
    if (form.elements.currency) form.elements.currency.value = saved.currency || "INR";
    if (form.elements.state) form.elements.state.value = saved.state || "";

    showLogo(saved.logoDataUrl);
    checkAll();
    showStorage();
  }

  /* ---------- the logo ---------- */

  function showLogo(dataUrl) {
    var preview = document.getElementById("logoPreview");
    var clearBtn = document.getElementById("logoClear");
    if (!preview || !clearBtn) return;

    if (dataUrl) {
      preview.src = dataUrl;
      preview.hidden = false;
      clearBtn.hidden = false;
    } else {
      preview.removeAttribute("src");
      preview.hidden = true;
      clearBtn.hidden = true;
    }
  }

  /* Shrink a big picture so the app stays fast and fits in the browser store. */
  function shrink(file, done) {
    var reader = new FileReader();

    reader.onerror = function () { done(null, "That picture could not be read."); };

    reader.onload = function () {
      var raw = String(reader.result);

      /* SVG is a drawing, not a photo. Keep it as it is. */
      if (file.type === "image/svg+xml") {
        if (raw.length > 400000) { done(null, "That SVG file is too big. Please use one under 400 KB."); return; }
        done(raw, null);
        return;
      }

      var image = new Image();
      image.onerror = function () { done(null, "That picture could not be opened."); };

      image.onload = function () {
        var limit = 400;
        var scale = Math.min(1, limit / image.width, limit / image.height);
        var width = Math.max(1, Math.round(image.width * scale));
        var height = Math.max(1, Math.round(image.height * scale));

        var canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        canvas.getContext("2d").drawImage(image, 0, 0, width, height);

        var small = canvas.toDataURL("image/png");
        done(small, null);
      };

      image.src = raw;
    };

    reader.readAsDataURL(file);
  }

  /* ---------- checks as you type ---------- */

  function checkField(input, hint, result, okText) {
    if (!input) return true;
    var value = input.value;
    var outcome = result(value);
    input.setAttribute("aria-invalid", outcome.ok ? "false" : "true");
    ui.showCheck(hint, outcome, okText);
    return outcome.ok;
  }

  function checkAll() {
    if (!form) return true;
    var good = true;

    good = checkField(form.elements.gstin, document.getElementById("gstinHint"), ui.check.gstin, "Format and check digit look right.") && good;
    good = checkField(form.elements.pan, document.getElementById("panHint"), ui.check.pan, "Looks right.") && good;
    good = checkField(form.elements.ifsc, document.getElementById("ifscHint"), ui.check.ifsc, "Looks right.") && good;

    var pin = form.elements.pincode;
    if (pin) pin.setAttribute("aria-invalid", ui.check.pincode(pin.value).ok ? "false" : "true");
    var mail = form.elements.email;
    if (mail) mail.setAttribute("aria-invalid", ui.check.email(mail.value).ok ? "false" : "true");

    return good;
  }

  /* ---------- save ---------- */

  function save(event) {
    if (event) event.preventDefault();

    var state = document.getElementById("saveState");

    if (!checkAll()) {
      if (state) { state.className = "save-state is-bad"; state.textContent = "Please fix the red fields."; }
      ui.toast("Some numbers look wrong. Check the red fields.", "bad");
      var bad = form.querySelector('[aria-invalid="true"]');
      if (bad) bad.focus();
      return;
    }

    var saved = store.settings();
    var i, name;

    for (i = 0; i < TEXT_FIELDS.length; i++) {
      name = TEXT_FIELDS[i];
      if (form.elements[name]) {
        var text = form.elements[name].value.trim();
        /* Tax numbers are always written in capital letters. */
        if (name === "gstin" || name === "pan" || name === "ifsc" || name === "quotePrefix" || name === "invoicePrefix") {
          text = text.toUpperCase().replace(/\s/g, "");
        }
        saved[name] = text;
      }
    }

    for (i = 0; i < NUMBER_FIELDS.length; i++) {
      name = NUMBER_FIELDS[i];
      if (form.elements[name]) {
        var number = parseFloat(form.elements[name].value);
        if (!isFinite(number) || number < 0) number = (name === "defaultMargin") ? 0 : 1;
        if (name !== "defaultMargin") number = Math.max(1, Math.round(number));
        saved[name] = number;
      }
    }

    if (form.elements.currency) saved.currency = form.elements.currency.value;
    if (form.elements.state) saved.state = form.elements.state.value;

    /* Keep the form showing the cleaned-up values. */
    fill();

    if (store.save()) {
      if (state) { state.className = "save-state is-ok"; state.textContent = "Saved."; }
      ui.toast("Settings saved in this browser.", "ok");
      if (App.onSettingsChanged) App.onSettingsChanged();
      window.setTimeout(function () {
        if (state) { state.className = "save-state"; state.textContent = ""; }
      }, 4000);
    } else {
      if (state) { state.className = "save-state is-bad"; state.textContent = "Could not save."; }
      ui.toast("This browser will not let the app save. Private windows often block it.", "bad");
    }
  }

  /* ---------- storage size ---------- */

  function showStorage() {
    var line = document.getElementById("storageInfo");
    if (!line) return;

    if (!store.canSave()) {
      line.textContent = "This browser is blocking saved data. Use a normal window, not a private one.";
      line.classList.add("is-bad");
      return;
    }
    line.classList.remove("is-bad");
    line.textContent = "Using about " + store.usageKB() + " KB of space.";
  }

  /* ---------- wire it all up ---------- */

  function init() {
    form = document.getElementById("settingsForm");
    if (!form || form.dataset.ready) return;
    form.dataset.ready = "1";

    buildStateList();
    fill();

    form.addEventListener("submit", save);

    /* Check the tax numbers while typing. */
    var live = [
      ["gstin", "gstinHint", ui.check.gstin, "Format and check digit look right."],
      ["pan", "panHint", ui.check.pan, "Looks right."],
      ["ifsc", "ifscHint", ui.check.ifsc, "Looks right."]
    ];

    live.forEach(function (item) {
      var input = form.elements[item[0]];
      var hint = document.getElementById(item[1]);
      if (!input || !hint) return;
      hint.setAttribute("data-rest", hint.textContent);
      input.addEventListener("input", function () {
        input.value = input.value.toUpperCase().replace(/\s/g, "");
        checkField(input, hint, item[2], item[3]);
      });
    });

    /* The logo buttons. */
    var logoFile = document.getElementById("logoFile");
    var logoPick = document.getElementById("logoPick");
    var logoClear = document.getElementById("logoClear");

    if (logoPick && logoFile) {
      logoPick.addEventListener("click", function () { logoFile.click(); });
    }

    if (logoFile) {
      logoFile.addEventListener("change", function () {
        var file = logoFile.files && logoFile.files[0];
        if (!file) return;
        if (file.size > 4000000) {
          ui.toast("That picture is larger than 4 MB. Please pick a smaller one.", "bad");
          logoFile.value = "";
          return;
        }
        shrink(file, function (dataUrl, problem) {
          if (problem) { ui.toast(problem, "bad"); logoFile.value = ""; return; }
          store.settings().logoDataUrl = dataUrl;
          store.save();
          showLogo(dataUrl);
          showStorage();
          ui.toast("Logo added. Press Save settings to keep it.", "ok");
          if (App.onSettingsChanged) App.onSettingsChanged();
        });
        logoFile.value = "";
      });
    }

    if (logoClear) {
      logoClear.addEventListener("click", function () {
        store.settings().logoDataUrl = "";
        store.save();
        showLogo("");
        showStorage();
        ui.toast("Logo removed.", "ok");
        if (App.onSettingsChanged) App.onSettingsChanged();
      });
    }

    /* Your data: backup, restore, erase. */
    var exportBtn = document.getElementById("exportBtn");
    var importBtn = document.getElementById("importBtn");
    var importFile = document.getElementById("importFile");
    var resetBtn = document.getElementById("resetBtn");

    if (exportBtn) {
      exportBtn.addEventListener("click", function () {
        store.download();
        ui.toast("Backup file downloaded.", "ok");
      });
    }

    if (importBtn && importFile) {
      importBtn.addEventListener("click", function () { importFile.click(); });
      importFile.addEventListener("change", function () {
        var file = importFile.files && importFile.files[0];
        if (!file) return;
        store.restore(file, function (ok, message) {
          importFile.value = "";
          if (!ok) { ui.toast(message, "bad"); return; }
          fill();
          ui.toast(message, "ok");
          if (App.onSettingsChanged) App.onSettingsChanged();
        });
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        var sure = window.confirm(
          "Erase everything?\n\nAll buyers, quotations, invoices and settings in this browser will be deleted.\n\nIf you are not sure, press Cancel and download a backup first."
        );
        if (!sure) return;
        store.reset();
        fill();
        ui.toast("Everything erased. You are back to a fresh start.", "ok");
        if (App.onSettingsChanged) App.onSettingsChanged();
      });
    }
  }

  App.settings = { init: init, fill: fill, showStorage: showStorage };

})(window.App);
