/* ============================================================
   store.js — save and load your data in this browser.

   There is no server and no database. Everything lives in
   localStorage, inside this browser, on this device.

   Use Settings -> Your data to download a backup file.
   ============================================================ */
window.App = window.App || {};

(function (App) {
  "use strict";

  var KEY = "tradedesk.data.v1";

  /* What a fresh install looks like. */
  var DEFAULT_SETTINGS = {
    companyName: "",
    logoDataUrl: "",
    website: "",
    addressLine1: "",
    addressLine2: "",
    city: "",
    state: "",          /* GST state code, for example "24" */
    pincode: "",
    phone: "",
    email: "",
    gstin: "",
    pan: "",
    bankName: "",
    accountName: "",
    accountNumber: "",
    ifsc: "",
    upi: "",
    paymentTerms: "50% advance, 50% before dispatch",
    deliveryTerms: "Ex-works, 7 days",
    defaultMargin: 25,
    currency: "INR",
    quotePrefix: "QTN",
    invoicePrefix: "INV",
    nextQuote: 1,
    nextInvoice: 1
  };

  /* prices = the prices you worked out and saved.
     market = the prices you saw in the market, with the source and date. */
  var LIST_KEYS = ["buyers", "prices", "market", "quotes", "invoices", "activity"];

  var data = null;
  var canStore = true;

  /* ---------- helpers ---------- */

  function copy(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function blank() {
    var fresh = { version: 1, settings: copy(DEFAULT_SETTINGS) };
    for (var i = 0; i < LIST_KEYS.length; i++) fresh[LIST_KEYS[i]] = [];
    return fresh;
  }

  function testStorage() {
    try {
      var probe = "__tradedesk_test__";
      window.localStorage.setItem(probe, "1");
      window.localStorage.removeItem(probe);
      return true;
    } catch (err) {
      return false;
    }
  }

  /* ---------- public API ---------- */

  var store = {

    /* Read everything from the browser. Call this once at start-up. */
    load: function () {
      canStore = testStorage();
      var raw = null;
      if (canStore) {
        try { raw = window.localStorage.getItem(KEY); } catch (err) { raw = null; }
      }
      if (!raw) { data = blank(); return data; }

      var saved = null;
      try { saved = JSON.parse(raw); } catch (err) { saved = null; }
      if (!saved || typeof saved !== "object") { data = blank(); return data; }

      /* Start from a blank shape, then copy in what was saved.
         This way a new setting always has a value, even for
         people who used an older version of the app. */
      data = blank();
      if (saved.settings && typeof saved.settings === "object") {
        for (var key in saved.settings) {
          if (Object.prototype.hasOwnProperty.call(saved.settings, key)) {
            data.settings[key] = saved.settings[key];
          }
        }
      }
      for (var i = 0; i < LIST_KEYS.length; i++) {
        var name = LIST_KEYS[i];
        if (Array.isArray(saved[name])) data[name] = saved[name];
      }
      if (typeof saved.version === "number") data.version = saved.version;
      return data;
    },

    /* The whole data object. */
    get: function () {
      if (!data) store.load();
      return data;
    },

    settings: function () {
      return store.get().settings;
    },

    /* Write everything back to the browser. */
    save: function () {
      if (!canStore) {
        canStore = testStorage();
        if (!canStore) return false;
      }
      try {
        window.localStorage.setItem(KEY, JSON.stringify(store.get()));
        return true;
      } catch (err) {
        return false;
      }
    },

    /* Is saving possible at all? False in some private windows. */
    canSave: function () {
      return canStore;
    },

    /* Add a row to one of the lists: buyers, quotes, invoices, prices. */
    add: function (listName, row) {
      var all = store.get();
      if (!Array.isArray(all[listName])) all[listName] = [];
      all[listName].push(row);
      store.save();
      return row;
    },

    /* Rough size of the saved data, in kilobytes. */
    usageKB: function () {
      try {
        var raw = window.localStorage.getItem(KEY) || "";
        return Math.round((raw.length / 1024) * 10) / 10;
      } catch (err) {
        return 0;
      }
    },

    /* Erase everything and start fresh. */
    reset: function () {
      data = blank();
      try { window.localStorage.removeItem(KEY); } catch (err) { /* nothing to do */ }
      return store.save();
    },

    /* Download a backup file. */
    download: function () {
      var text = JSON.stringify(store.get(), null, 2);
      var blob = new Blob([text], { type: "application/json" });
      var url = URL.createObjectURL(blob);
      var stamp = new Date().toISOString().slice(0, 10);

      var link = document.createElement("a");
      link.href = url;
      link.download = "tradedesk-backup-" + stamp + ".json";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      /* Give the browser a moment to start the download first. */
      window.setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
    },

    /* Read a backup file back in. Calls done(ok, message). */
    restore: function (file, done) {
      var reader = new FileReader();

      reader.onerror = function () {
        done(false, "That file could not be read.");
      };

      reader.onload = function () {
        var parsed = null;
        try { parsed = JSON.parse(String(reader.result)); } catch (err) { parsed = null; }

        if (!parsed || typeof parsed !== "object" || !parsed.settings) {
          done(false, "That does not look like a TradeDesk backup file.");
          return;
        }

        data = blank();
        for (var key in parsed.settings) {
          if (Object.prototype.hasOwnProperty.call(parsed.settings, key)) {
            data.settings[key] = parsed.settings[key];
          }
        }
        for (var i = 0; i < LIST_KEYS.length; i++) {
          var name = LIST_KEYS[i];
          if (Array.isArray(parsed[name])) data[name] = parsed[name];
        }

        done(store.save(), "Backup restored.");
      };

      reader.readAsText(file);
    }
  };

  App.store = store;

})(window.App);
