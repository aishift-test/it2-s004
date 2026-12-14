/* ============================================================
   buyers.js — the buyer record, and the Buyers page.

   A buyer record holds only what you put in it, or what came out
   of a file you imported. This app never invents a company, an
   email address or a phone number.

   Two things worth knowing:

     1. "Verified" is a promise you make, not one we make. You
        tick it after you have checked the company yourself.

     2. "Detail" is not a score of how good a buyer is. It is
        simply how many of the ten key fields are filled in.
        A record with no email and no phone is hard to use, and
        the number says so.
   ============================================================ */
window.App = window.App || {};

(function (App) {
  "use strict";

  var ui = App.ui;
  var store = App.store;
  var csv = App.csv;

  /* ---------- what a buyer record holds ---------- */

  var FIELDS = [
    { key: "company", label: "Company name", aliases: ["company", "company name", "firm", "firm name", "business name", "organisation", "organization", "buyer", "buyer name", "party", "party name", "name"], wide: true },
    { key: "contact", label: "Contact person", aliases: ["contact", "contact person", "contact name", "person", "name of contact", "proprietor", "owner", "owner name"] },
    { key: "role", label: "Job title", aliases: ["role", "designation", "title", "job title", "position"] },
    { key: "email", label: "Email", aliases: ["email", "e mail", "email address", "mail", "email id", "e mail address"] },
    { key: "phone", label: "Phone", aliases: ["phone", "mobile", "contact number", "phone number", "tel", "telephone", "whatsapp", "mobile number", "phone no", "mobile no"] },
    { key: "website", label: "Website", aliases: ["website", "web site", "web", "site", "homepage"] },
    { key: "address1", label: "Address", aliases: ["address", "address 1", "address line 1", "street", "addr", "full address"] },
    { key: "address2", label: "Address line 2", aliases: ["address 2", "address line 2", "landmark", "area"] },
    { key: "city", label: "City", aliases: ["city", "town", "district"] },
    { key: "state", label: "State", aliases: ["state", "region", "province"] },
    { key: "pincode", label: "PIN code", aliases: ["pincode", "pin", "pin code", "postal code", "zip", "zip code", "pin no"] },
    { key: "country", label: "Country", aliases: ["country", "nation"] },
    { key: "industry", label: "Industry", aliases: ["industry", "sector", "business type", "segment", "category", "trade"] },
    { key: "products", label: "Products", aliases: ["products", "product", "items", "goods", "requirement", "requirements", "interest", "interests", "deals in"] },
    { key: "gstin", label: "GSTIN", aliases: ["gstin", "gst", "gst no", "gst number", "gstin no", "gstin number", "tax id", "gst id"] },
    { key: "source", label: "Source", aliases: ["source", "where from", "found at", "list", "directory"] },
    { key: "sourceUrl", label: "Source link", aliases: ["source url", "source link", "link to source", "page link"] },
    { key: "retrievedOn", label: "Date found", aliases: ["retrieved", "retrieved on", "date found", "date", "found on"] },
    { key: "notes", label: "Notes", aliases: ["notes", "note", "remarks", "comment", "comments"], wide: true }
  ];

  /* These four are not plain text fields, so they are kept out of
     FIELDS and read in their own way. They still appear in the column
     list, so a file this app exported can be read back in. */
  var EXTRA_FIELDS = [
    { key: "status", label: "Status", aliases: ["status", "stage", "pipeline stage", "lead status"] },
    { key: "followUp", label: "Follow-up date", aliases: ["follow up date", "followup date", "follow up", "next follow up", "follow up on", "reminder date"] },
    { key: "verified", label: "Verified", aliases: ["verified", "is verified", "checked", "verified?"] },
    { key: "history", label: "History (dated notes)", aliases: ["history", "note history", "notes history", "dated notes", "call history"] }
  ];

  /* Every column the importer can fill. */
  var MAP_FIELDS = FIELDS.concat(EXTRA_FIELDS);

  /* The ten fields that decide how usable a record is. */
  var KEY_FIELDS = ["company", "contact", "email", "phone", "website", "city", "state", "industry", "products", "gstin"];

  var STATUSES = ["New Lead", "Contacted", "Interested", "Quotation Sent", "Negotiation", "Order Confirmed", "Not Interested"];

  /* Each status gets its own colour, so the list can be read at a glance. */
  var STATUS_CLASS = {
    "New Lead": "badge-lead",
    "Contacted": "badge-contacted",
    "Interested": "badge-interested",
    "Quotation Sent": "badge-quote",
    "Negotiation": "badge-nego",
    "Order Confirmed": "badge-won",
    "Not Interested": "badge-lost"
  };

  /* The two statuses that mean the work is finished. */
  var CLOSED = { "Order Confirmed": 1, "Not Interested": 1 };

  function blank() {
    var row = {};
    for (var i = 0; i < FIELDS.length; i++) row[FIELDS[i].key] = "";
    row.id = "";
    row.verified = false;
    row.verifiedOn = "";
    row.status = "New Lead";
    row.followUp = "";
    row.noteLog = [];
    row.addedOn = "";
    return row;
  }

  /* A record saved by an older version of the app may be missing
     the newer fields. Fill them in rather than crashing. */
  function normalise(row) {
    if (!row || typeof row !== "object") return blank();
    if (STATUSES.indexOf(row.status) === -1) row.status = "New Lead";
    if (typeof row.followUp !== "string") row.followUp = "";
    if (!Array.isArray(row.noteLog)) row.noteLog = [];
    if (typeof row.verified !== "boolean") row.verified = !!row.verified;
    if (typeof row.verifiedOn !== "string") row.verifiedOn = "";
    if (typeof row.state !== "string") row.state = "";
    row.state = readState(row.state);

    /* Notes written by an older version of the app have no id. */
    for (var i = 0; i < row.noteLog.length; i++) {
      var note = row.noteLog[i];
      if (!note || typeof note !== "object") { row.noteLog[i] = { id: "n" + i, on: "", text: "" }; continue; }
      if (!note.id) note.id = "n" + i + "-" + String(note.on || "").replace(/[^0-9]/g, "");
      if (typeof note.on !== "string") note.on = "";
      if (typeof note.text !== "string") note.text = String(note.text == null ? "" : note.text);
    }
    return row;
  }

  /* Every saved buyer, with the newer fields filled in. */
  function allBuyers() {
    var all = store.get().buyers;
    for (var i = 0; i < all.length; i++) normalise(all[i]);
    return all;
  }

  /* ---------- dates ---------- */

  function todayISO() {
    return ui.todayISO();
  }

  /* "3 Dec 2026" from "2026-12-03". */
  function prettyDate(iso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(iso || ""))) return String(iso || "");
    var parts = iso.split("-");
    var date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  }

  /* Whole days from today. Negative means the date has passed. */
  function daysAway(iso) {
    return ui.daysFromToday(iso);
  }

  /* How to describe a follow-up date in words. */
  function followUpState(row) {
    if (CLOSED[row.status]) return null;
    var days = daysAway(row.followUp);
    if (days === null) return null;
    if (days < 0) {
      var late = -days;
      return { cls: "badge-late", text: late === 1 ? "1 day overdue" : late + " days overdue", sort: days };
    }
    if (days === 0) return { cls: "badge-today", text: "Follow up today", sort: 0 };
    return { cls: "badge-soon", text: days === 1 ? "Follow up tomorrow" : "Follow up in " + days + " days", sort: days };
  }

  /* ---------- gone quiet ---------- */

  /* How long a buyer may go without a note before the silence itself
     is worth pointing out. Two weeks. */
  var QUIET_DAYS = 14;

  /* The last day anything was written about this buyer: the newest
     note, or the day the record was added, whichever is later.

     Null when neither date is known. The app then says nothing,
     because it cannot honestly say how long the silence has been. */
  function lastTouch(row) {
    var newest = "";
    for (var i = 0; i < row.noteLog.length; i++) {
      var on = String(row.noteLog[i].on || "");
      if (ui.readDay(on) && on > newest) newest = on;
    }
    var added = String(row.addedOn || "");
    if (ui.readDay(added) && added > newest) newest = added;
    return newest || null;
  }

  /* "9 days", "5 weeks". Days up to a fortnight, weeks after that. */
  function quietWords(days) {
    if (days < QUIET_DAYS) return days === 1 ? "1 day" : days + " days";
    var weeks = Math.floor(days / 7);
    return weeks + " weeks";
  }

  /* A buyer who has gone quiet: the follow-up date has passed, and
     nothing has been written about them for a fortnight or more.

     This is not the same as a follow-up that has simply come round.
     It is a record you have stopped working on, and it is the one
     most easily forgotten. */
  function staleState(row) {
    if (CLOSED[row.status]) return null;

    var late = daysAway(row.followUp);
    if (late === null || late >= 0) return null;

    var touched = lastTouch(row);
    if (!touched) return null;

    var quiet = -daysAway(touched);
    if (quiet < QUIET_DAYS) return null;

    return {
      quiet: quiet,
      overdue: -late,
      on: touched,
      words: quietWords(quiet),
      since: prettyDate(touched)
    };
  }

  /* ---------- the state ---------- */

  /* A buyer's state is kept as a GST state code ("27"), because that
     is what the tax split and the printed address both need. A file
     may hold the name instead ("Maharashtra"), or "Maharashtra (27)",
     and a record saved before this was a drop-down may hold a name
     too. All of those are read into the code.

     Anything the app does not recognise is kept exactly as typed:
     the trader's own words are never thrown away. */
  function readState(text) {
    var raw = String(text || "").trim();
    if (!raw) return "";

    if (/^[0-9]{2}$/.test(raw) && App.stateName(raw)) return raw;

    var lower = raw.toLowerCase();
    for (var i = 0; i < App.states.length; i++) {
      if (App.states[i].name.toLowerCase() === lower) return App.states[i].code;
    }

    /* "Maharashtra (27)", "27 Maharashtra", "27 - Maharashtra". */
    var found = raw.match(/\b([0-9]{2})\b/);
    if (found && App.stateName(found[1])) return found[1];

    return raw;
  }

  /* The state as it should be read on a page: the name, not the
     code. A value that is not a known code is shown as it was
     typed, so nothing is hidden. */
  function stateWords(value) {
    var raw = String(value || "").trim();
    if (!raw) return "";
    return App.stateName(raw) || raw;
  }

  /* ---------- cleaning a record ---------- */

  function clean(row) {
    var out = blank();
    for (var key in row) {
      if (Object.prototype.hasOwnProperty.call(out, key)) out[key] = row[key];
    }
    for (var i = 0; i < FIELDS.length; i++) {
      out[FIELDS[i].key] = String(out[FIELDS[i].key] == null ? "" : out[FIELDS[i].key]).trim();
    }
    out.gstin = out.gstin.toUpperCase().replace(/\s+/g, "");
    out.email = out.email.replace(/\s+/g, "");
    out.phone = out.phone.replace(/\s+/g, " ");
    return out;
  }

  /* ---------- finding the same buyer twice ---------- */

  /* Company names are written in many ways. "Sharma Textiles Pvt Ltd"
     and "SHARMA TEXTILES PRIVATE LIMITED" are the same firm, so we
     drop the legal words and the punctuation before comparing. */
  var LEGAL_WORDS = ["pvt", "private", "ltd", "limited", "llp", "inc", "incorporated", "corp", "corporation", "co", "company", "and", "the"];

  function nameKey(text) {
    var words = String(text || "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .split(" ")
      .filter(function (word) { return word && LEGAL_WORDS.indexOf(word) === -1; });
    return words.join(" ");
  }

  function digits(text) {
    return String(text || "").replace(/[^0-9]/g, "");
  }

  /* The last ten digits of a phone number, so that +91 and 0
     in front do not make two records look different. */
  function phoneKey(text) {
    var d = digits(text);
    return d.length > 10 ? d.slice(-10) : d;
  }

  /* A short string that stands for "this is the same buyer".
     The strongest proof wins: a GSTIN beats an email, an email
     beats a phone, a phone beats a name. */
  function dupKey(row) {
    var r = clean(row);
    if (r.gstin.length >= 15) return "gstin:" + r.gstin;
    if (r.email && r.email.indexOf("@") !== -1) return "email:" + r.email.toLowerCase();
    var p = phoneKey(r.phone);
    if (p.length >= 8) return "phone:" + p;
    var n = nameKey(r.company);
    if (n) return "name:" + n;
    return "";
  }

  /* Every key a row can be recognised by, not just the strongest one.
     Used to warn about a likely duplicate even when the strongest
     key is different. */
  function allKeys(row) {
    var r = clean(row);
    var keys = [];
    var n = nameKey(r.company);
    if (n) keys.push("name:" + n);
    if (r.email && r.email.indexOf("@") !== -1) keys.push("email:" + r.email.toLowerCase());
    var p = phoneKey(r.phone);
    if (p.length >= 8) keys.push("phone:" + p);
    if (r.gstin.length >= 15) keys.push("gstin:" + r.gstin);
    return keys;
  }

  /* ---------- how complete is a record ---------- */

  function detail(row) {
    var filled = 0;
    for (var i = 0; i < KEY_FIELDS.length; i++) {
      if (String(row[KEY_FIELDS[i]] || "").trim()) filled++;
    }
    return filled;
  }

  function detailLabel(row) {
    return detail(row) + "/" + KEY_FIELDS.length;
  }

  /* ---------- importing a table ---------- */

  /* Work out which of our fields each column is. Returns a list with
     one entry per column: the field key, or "" when we do not know. */
  function guessMap(headings) {
    var map = [];
    var used = {};

    for (var c = 0; c < headings.length; c++) {
      var match = "";
      for (var f = 0; f < MAP_FIELDS.length; f++) {
        if (used[MAP_FIELDS[f].key]) continue;
        if (csv.matches(headings[c], MAP_FIELDS[f].aliases)) { match = MAP_FIELDS[f].key; break; }
      }
      if (match) used[match] = true;
      map.push(match);
    }
    return map;
  }

  /* Read a history cell back into dated notes. The cell looks like
     "2026-12-01: asked for a price list | 2026-12-02: sent it". */
  function parseHistory(text) {
    var parts = String(text || "").split("|");
    var notes = [];

    for (var i = 0; i < parts.length; i++) {
      var piece = parts[i].trim();
      if (!piece) continue;

      var on = "";
      var match = piece.match(/^(\d{4}-\d{2}-\d{2})\s*:\s*(.*)$/);
      if (match) { on = match[1]; piece = match[2].trim(); }
      if (!piece) continue;

      notes.push({ id: newId(), on: on || todayISO(), text: piece.slice(0, 500) });
    }
    return notes;
  }

  /* A status written in a file may be in any case. Match it to one of
     the seven, or give back nothing and keep the default. */
  function readStatus(text) {
    var want = String(text || "").trim().toLowerCase();
    for (var i = 0; i < STATUSES.length; i++) {
      if (STATUSES[i].toLowerCase() === want) return STATUSES[i];
    }
    return "";
  }

  /* A follow-up date. The app writes YYYY-MM-DD, and a hand-made
     sheet often has DD/MM/YYYY. Anything else is refused rather
     than guessed at. */
  function readDate(text) {
    var raw = String(text || "").trim();
    if (!raw) return "";

    var iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (iso) return daysAway(raw) === null ? "" : raw;

    var dmy = raw.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/);
    if (dmy) {
      var day = ("0" + dmy[1]).slice(-2);
      var month = ("0" + dmy[2]).slice(-2);
      var made = dmy[3] + "-" + month + "-" + day;
      return daysAway(made) === null ? "" : made;
    }

    return "";
  }

  /* Yes, y, true and 1 all mean yes. Everything else means no. */
  function readYesNo(text) {
    var raw = String(text || "").trim().toLowerCase();
    return raw === "yes" || raw === "y" || raw === "true" || raw === "1" || raw === "verified";
  }

  /* Turn rows of text into buyer records, using the column map.
     `skipFirst` drops the heading row. */
  function rowsToBuyers(rows, map, skipFirst) {
    var out = [];
    var start = skipFirst ? 1 : 0;

    for (var r = start; r < rows.length; r++) {
      var row = rows[r];
      if (!row) continue;

      var buyer = blank();
      var any = false;
      for (var c = 0; c < row.length; c++) {
        var key = map[c];
        if (!key) continue;
        var value = String(row[c] == null ? "" : row[c]).trim();
        if (!value) continue;

        if (key === "history") {
          buyer.noteLog = parseHistory(value);
          any = true;
          continue;
        }

        /* Status, follow-up date and the verified mark are not plain
           text. Each one is checked before it is believed. */
        if (key === "status") {
          var stage = readStatus(value);
          if (stage) buyer.status = stage;
          any = true;
          continue;
        }
        if (key === "followUp") {
          var when = readDate(value);
          if (when) buyer.followUp = when;
          any = true;
          continue;
        }
        if (key === "verified") {
          buyer.verified = readYesNo(value);
          any = true;
          continue;
        }

        buyer[key] = value;
        any = true;
      }
      if (!any) continue;
      buyer = clean(buyer);
      if (!buyer.company && !buyer.email && !buyer.phone) continue;
      if (!buyer.company) buyer.company = buyer.email || buyer.phone;
      out.push(buyer);
    }
    return out;
  }

  /* Sort incoming rows into three piles:

       fresh    — buyers we do not have yet
       repeats  — rows that match a buyer already saved
       folded   — rows inside the same file that name the same company

     A company often appears twice in one list, once with a phone
     number and once with an email. Those two rows are one buyer,
     so we join them together instead of throwing one away.
     `mode` is "skip" or "update", and it only affects `repeats`. */
  function splitDuplicates(incoming, existing, mode) {
    var known = {};
    var i, k;

    for (i = 0; i < existing.length; i++) {
      var keys = allKeys(existing[i]);
      for (k = 0; k < keys.length; k++) known[keys[k]] = existing[i];
    }

    var fresh = [];
    var pending = {};   /* key -> a row we are about to add */
    var repeats = [];
    var folded = 0;

    for (i = 0; i < incoming.length; i++) {
      var row = incoming[i];
      var rowKeys = allKeys(row);
      var j;

      /* 1. Do we already have this buyer saved? */
      var saved = null;
      for (j = 0; j < rowKeys.length; j++) {
        if (known[rowKeys[j]]) { saved = known[rowKeys[j]]; break; }
      }
      if (saved) {
        repeats.push({ row: row, match: saved, mode: mode });
        for (j = 0; j < rowKeys.length; j++) known[rowKeys[j]] = saved;
        continue;
      }

      /* 2. Is it a second row for a buyer we are about to add? */
      var twin = null;
      for (j = 0; j < rowKeys.length; j++) {
        if (pending[rowKeys[j]]) { twin = pending[rowKeys[j]]; break; }
      }
      if (twin) {
        mergeInto(twin, row);
        folded++;
        for (j = 0; j < rowKeys.length; j++) pending[rowKeys[j]] = twin;
        continue;
      }

      /* 3. Something new. */
      fresh.push(row);
      for (j = 0; j < rowKeys.length; j++) pending[rowKeys[j]] = row;
    }

    return { fresh: fresh, repeats: repeats, folded: folded };
  }

  /* Copy the filled fields of `from` onto `to`. Blanks never win.

     Status, follow-up date and the verified mark are deliberately left
     alone here. Those are your own work on a buyer. A file you import
     fills in company details and adds history; it never drags a buyer
     back down the pipeline or wipes a follow-up date you set. */
  function mergeInto(to, from) {
    for (var i = 0; i < FIELDS.length; i++) {
      var key = FIELDS[i].key;
      var value = String(from[key] || "").trim();
      if (value) to[key] = value;
    }

    /* History is a list, so it is added to rather than replaced.
       A note already on the record is not added twice. */
    normalise(to);
    normalise(from);
    for (var n = 0; n < from.noteLog.length; n++) {
      var note = from.noteLog[n];
      var seen = false;
      for (var m = 0; m < to.noteLog.length; m++) {
        if (to.noteLog[m].on === note.on && to.noteLog[m].text === note.text) { seen = true; break; }
      }
      if (!seen) to.noteLog.push({ id: newId(), on: note.on, text: note.text });
    }

    return to;
  }

  /* ---------- the Buyers page ---------- */

  var els = {};
  var editingId = "";
  var filter = "all";
  var sortBy = "added";
  var query = "";

  function newId() {
    return "b" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  /* Kept as a short name, because other files use it too. */
  function today() {
    return todayISO();
  }

  function buyerById(id) {
    var all = allBuyers();
    for (var i = 0; i < all.length; i++) if (all[i].id === id) return all[i];
    return null;
  }

  /* ---------- the form ---------- */

  function fieldHtml(field) {
    /* The state is a drop-down, not a text box. The rest of the app
       needs the GST state code ("27"), and a code is the one thing a
       text box cannot be relied on to give. */
    if (field.key === "state") {
      var options = '<option value="">Choose a state</option>';
      for (var s = 0; s < App.states.length; s++) {
        options += '<option value="' + ui.esc(App.states[s].code) + '">' +
          ui.esc(App.states[s].name) + " (" + ui.esc(App.states[s].code) + ")</option>";
      }
      return '<label class="field"><span>' + ui.esc(field.label) + "</span>" +
        '<select name="state" id="buyerState">' + options + "</select></label>";
    }

    var tag = field.key === "notes"
      ? '<textarea name="' + field.key + '" rows="3"></textarea>'
      : '<input type="text" name="' + field.key + '" autocomplete="off">';
    return '<label class="field' + (field.wide ? " span-2" : "") + '">' +
             "<span>" + ui.esc(field.label) + "</span>" + tag +
           "</label>";
  }

  function buildForm() {
    var holder = document.getElementById("buyerFields");
    if (!holder) return;

    var html = "";
    for (var i = 0; i < FIELDS.length; i++) html += fieldHtml(FIELDS[i]);
    holder.innerHTML = html;
  }

  function fillForm(row) {
    for (var i = 0; i < FIELDS.length; i++) {
      var input = els.form.querySelector('[name="' + FIELDS[i].key + '"]');
      if (input) input.value = row[FIELDS[i].key] || "";
    }
    fillState(row);

    var verified = document.getElementById("buyerVerified");
    if (verified) verified.checked = !!row.verified;
  }

  /* Put the saved state into the drop-down.

     A state the app does not know — the trader's own spelling,
     say — is added as an extra choice, so that opening the form and
     saving it again cannot quietly wipe what was typed. */
  function fillState(row) {
    var select = els.form.querySelector('[name="state"]');
    if (!select) return;

    var strays = select.querySelectorAll("option[data-extra]");
    for (var s = 0; s < strays.length; s++) strays[s].parentNode.removeChild(strays[s]);

    var value = readState(row.state);
    if (value && !App.stateName(value)) {
      var option = document.createElement("option");
      option.value = value;
      option.textContent = value;
      option.setAttribute("data-extra", "1");
      select.appendChild(option);
    }
    select.value = value;
  }

  function readForm() {
    var row = blank();
    for (var i = 0; i < FIELDS.length; i++) {
      var input = els.form.querySelector('[name="' + FIELDS[i].key + '"]');
      row[FIELDS[i].key] = input ? input.value : "";
    }
    var verified = document.getElementById("buyerVerified");
    row.verified = !!(verified && verified.checked);
    return clean(row);
  }

  function openForm(row) {
    editingId = row ? row.id : "";
    els.formCard.hidden = false;
    els.formTitle.textContent = row ? "Edit this buyer" : "Add a buyer";
    fillForm(row || blank());
    els.formCard.scrollIntoView({ block: "start", behavior: "smooth" });
    var first = els.form.querySelector('[name="company"]');
    if (first) first.focus();
  }

  function closeForm() {
    editingId = "";
    els.formCard.hidden = true;
    els.form.reset();
  }

  function saveForm() {
    var row = readForm();

    if (!row.company && !row.email && !row.phone) {
      ui.toast("Add at least a company name, an email or a phone number.", "bad");
      return;
    }
    if (!row.company) row.company = row.email || row.phone;

    /* The checks give back { ok: true } or { ok: false, why: "…" }. */
    var emailCheck = ui.check.email(row.email);
    if (!emailCheck.ok) {
      ui.toast(emailCheck.why || "That email address does not look right.", "bad");
      return;
    }
    var gstinCheck = ui.check.gstin(row.gstin);
    if (!gstinCheck.ok) {
      ui.toast(gstinCheck.why || "That GSTIN is not valid.", "bad");
      return;
    }

    var all = store.get().buyers;

    /* Warn about a repeat, unless we are editing that very record. */
    var key = dupKey(row);
    if (key) {
      for (var i = 0; i < all.length; i++) {
        if (all[i].id === editingId) continue;
        if (allKeys(all[i]).indexOf(key) !== -1) {
          ui.toast("You already have " + all[i].company + " saved.", "warn");
          return;
        }
      }
    }

    if (editingId) {
      var existing = buyerById(editingId);
      if (existing) {
        for (var k in row) {
          if (Object.prototype.hasOwnProperty.call(row, k)) existing[k] = row[k];
        }
        existing.id = editingId;
        ui.toast("Buyer updated.", "ok");
      }
    } else {
      row.id = newId();
      row.addedOn = today();
      all.push(row);
      ui.toast("Buyer saved.", "ok");
    }

    store.save();
    closeForm();
    refresh();
    if (App.onDataChanged) App.onDataChanged();
  }

  function remove(id) {
    var row = buyerById(id);
    if (!row) return;
    if (!window.confirm("Delete " + row.company + "? This cannot be undone.")) return;

    var all = store.get().buyers;
    for (var i = 0; i < all.length; i++) {
      if (all[i].id === id) { all.splice(i, 1); break; }
    }
    store.save();
    refresh();
    if (App.onDataChanged) App.onDataChanged();
    ui.toast("Buyer deleted.", "ok");
  }

  function toggleVerified(id) {
    var row = buyerById(id);
    if (!row) return;
    row.verified = !row.verified;
    if (row.verified && !row.verifiedOn) row.verifiedOn = today();
    store.save();
    refresh();
    ui.toast(row.verified ? row.company + " marked verified." : row.company + " marked unverified.", "ok");
  }

  /* ---------- the history ---------- */

  function addNote(id, text) {
    var row = buyerById(id);
    if (!row) return;

    var clean = String(text || "").trim();
    if (!clean) {
      ui.toast("Write something first.", "warn");
      return;
    }

    row.noteLog.push({ id: newId(), on: today(), text: clean.slice(0, 500) });
    store.save();
    refresh();
    ui.toast("Note added with today's date.", "ok");
  }

  /* Each note has its own id, so two notes written on the same day
     can be told apart. */
  function dropNote(id, noteId) {
    var row = buyerById(id);
    if (!row) return;

    var at = -1;
    for (var i = 0; i < row.noteLog.length; i++) {
      if (row.noteLog[i].id === noteId) { at = i; break; }
    }
    if (at === -1) return;

    if (!window.confirm("Remove this note?\n\n" + row.noteLog[at].text)) return;

    row.noteLog.splice(at, 1);
    store.save();
    refresh();
    ui.toast("Note removed.", "ok");
  }

  /* ---------- the list ---------- */

  function matchesQuery(row, text) {
    if (!text) return true;
    var hay = "";
    for (var i = 0; i < FIELDS.length; i++) hay += " " + String(row[FIELDS[i].key] || "");
    return hay.toLowerCase().indexOf(text) !== -1;
  }

  /* How many buyers sit in each status. */
  function pipeline() {
    var all = allBuyers();
    var counts = {};
    var i;
    for (i = 0; i < STATUSES.length; i++) counts[STATUSES[i]] = 0;
    for (i = 0; i < all.length; i++) counts[all[i].status] = (counts[all[i].status] || 0) + 1;
    return counts;
  }

  /* Buyers whose follow-up date has arrived or gone past. */
  function dueCount() {
    var all = allBuyers();
    var n = 0;
    for (var i = 0; i < all.length; i++) {
      var due = followUpState(all[i]);
      if (due && due.sort <= 0) n++;
    }
    return n;
  }

  /* Buyers who have gone quiet. A narrower set than the due list. */
  function staleCount() {
    var all = allBuyers();
    var n = 0;
    for (var i = 0; i < all.length; i++) {
      if (staleState(all[i])) n++;
    }
    return n;
  }

  function visibleRows() {
    var all = allBuyers().slice();
    var text = query.trim().toLowerCase();

    var out = [];
    for (var i = 0; i < all.length; i++) {
      var row = all[i];
      if (filter === "verified" && !row.verified) continue;
      if (filter === "unverified" && row.verified) continue;
      if (filter === "due") {
        var due = followUpState(row);
        if (!due || due.sort > 0) continue;
      } else if (filter === "quiet") {
        if (!staleState(row)) continue;
      } else if (filter.indexOf("status:") === 0) {
        if (row.status !== filter.slice(7)) continue;
      }
      if (!matchesQuery(row, text)) continue;
      out.push(row);
    }

    out.sort(function (a, b) {
      if (sortBy === "company") return String(a.company).localeCompare(String(b.company));
      if (sortBy === "detail") return detail(b) - detail(a);
      if (sortBy === "city") return String(a.city).localeCompare(String(b.city));
      if (sortBy === "status") {
        return STATUSES.indexOf(a.status) - STATUSES.indexOf(b.status) ||
               String(a.company).localeCompare(String(b.company));
      }
      if (sortBy === "followup") {
        /* Buyers with no date go to the bottom. */
        var ad = daysAway(a.followUp);
        var bd = daysAway(b.followUp);
        if (ad === null && bd === null) return String(a.company).localeCompare(String(b.company));
        if (ad === null) return 1;
        if (bd === null) return -1;
        return ad - bd;
      }
      /* Newest first. */
      return String(b.addedOn || "").localeCompare(String(a.addedOn || "")) ||
             String(b.id).localeCompare(String(a.id));
    });

    return out;
  }

  /* The strip of status counts above the list. Clicking one filters. */
  function drawPipeline() {
    if (!els.pipeline) return;

    var counts = pipeline();
    var total = allBuyers().length;
    var due = dueCount();
    var html = "";

    html += '<button type="button" class="pipe' + (filter === "all" ? " is-on" : "") +
      '" data-pipe="all">All <b>' + total + "</b></button>";

    for (var i = 0; i < STATUSES.length; i++) {
      var name = STATUSES[i];
      html += '<button type="button" class="pipe pipe-' + (STATUS_CLASS[name] || "muted") +
        (filter === "status:" + name ? " is-on" : "") + '" data-pipe="status:' + ui.esc(name) + '">' +
        ui.esc(name) + " <b>" + counts[name] + "</b></button>";
    }

    if (due) {
      html += '<button type="button" class="pipe pipe-late' + (filter === "due" ? " is-on" : "") +
        '" data-pipe="due">Follow-up due <b>' + due + "</b></button>";
    }

    /* The ones that have gone cold. Shown next to the due count, so
       the two can be told apart at a glance. */
    var quiet = staleCount();
    if (quiet) {
      html += '<button type="button" class="pipe pipe-quiet' + (filter === "quiet" ? " is-on" : "") +
        '" data-pipe="quiet">Gone quiet <b>' + quiet + "</b></button>";
    }

    els.pipeline.innerHTML = html;
  }

  /* The status, the follow-up date and the history. */
  function workHtml(row) {
    var options = "";
    for (var i = 0; i < STATUSES.length; i++) {
      options += '<option value="' + ui.esc(STATUSES[i]) + '"' +
        (row.status === STATUSES[i] ? " selected" : "") + ">" + ui.esc(STATUSES[i]) + "</option>";
    }

    /* The due badge itself sits at the top of the record, next to
       the status. Here we only need the two controls. */
    var html =
      '<div class="work">' +
        '<label class="work-field"><span>Status</span>' +
          '<select data-act="status" aria-label="Status for ' + ui.esc(row.company) + '">' + options + "</select>" +
        "</label>" +
        '<label class="work-field"><span>Follow-up date</span>' +
          '<input type="date" data-act="followup" value="' + ui.esc(row.followUp) + '" ' +
            'aria-label="Follow-up date for ' + ui.esc(row.company) + '">' +
        "</label>" +
      "</div>";

    /* The history, newest first. */
    html += '<div class="history">';
    if (!row.noteLog.length) {
      html += '<p class="hint">No notes yet. Write what was said, and the date is saved with it.</p>';
    } else {
      html += '<ul class="history-list">';
      var list = row.noteLog.slice().sort(function (a, b) {
        return String(b.on || "").localeCompare(String(a.on || ""));
      });
      for (var n = 0; n < list.length; n++) {
        html += '<li><span class="history-date">' + ui.esc(prettyDate(list[n].on)) + "</span>" +
          '<span class="history-text">' + ui.esc(list[n].text) + "</span>" +
          '<button class="history-drop" type="button" data-act="dropnote" data-note="' +
            ui.esc(list[n].id) + '" title="Remove this note" ' +
            'aria-label="Remove the note from ' + ui.esc(prettyDate(list[n].on)) + '">&times;</button></li>';
      }
      html += "</ul>";
    }

    html += '<div class="history-add">' +
        '<label class="visually-hidden" for="note-' + ui.esc(row.id) + '">Add a note</label>' +
        '<input type="text" id="note-' + ui.esc(row.id) + '" data-act="notetext" ' +
          'placeholder="What was said? For example: asked for a price list">' +
        '<button class="btn btn-ghost btn-sm" type="button" data-act="addnote">Add note</button>' +
      "</div></div>";

    return html;
  }

  function rowHtml(row) {
    var bits = [];
    if (row.contact) bits.push(ui.esc(row.contact) + (row.role ? " · " + ui.esc(row.role) : ""));
    if (row.email) bits.push('<a href="mailto:' + ui.esc(row.email) + '">' + ui.esc(row.email) + "</a>");
    if (row.phone) bits.push(ui.esc(row.phone));
    if (row.website) {
      var site = row.website.replace(/^https?:\/\//, "");
      bits.push('<a href="' + ui.esc(/^https?:\/\//.test(row.website) ? row.website : "https://" + site) +
        '" target="_blank" rel="noopener noreferrer">' + ui.esc(site) + "</a>");
    }

    var place = [row.city, stateWords(row.state), row.country]
      .filter(function (v) { return v; }).join(", ");

    var where = [];
    if (row.source) {
      where.push(row.sourceUrl
        ? '<a href="' + ui.esc(row.sourceUrl) + '" target="_blank" rel="noopener noreferrer">' + ui.esc(row.source) + "</a>"
        : ui.esc(row.source));
    }
    if (row.retrievedOn) where.push("found " + ui.esc(row.retrievedOn));

    var due = followUpState(row);
    var stale = staleState(row);

    return '<article class="record" data-id="' + ui.esc(row.id) + '">' +
      '<div class="record-head">' +
        "<h3>" + ui.esc(row.company) + "</h3>" +
        '<span class="badge ' + (STATUS_CLASS[row.status] || "badge-muted") + '">' +
          ui.esc(row.status) + "</span>" +
        '<span class="badge ' + (row.verified ? "badge-ok" : "badge-muted") + '">' +
          (row.verified ? "Verified" : "Not verified") + "</span>" +
        '<span class="badge badge-muted" title="How many of the ten key fields are filled">Detail ' +
          detailLabel(row) + "</span>" +
        (due ? '<span class="badge ' + due.cls + '">' + ui.esc(due.text) + "</span>" : "") +
        (stale ? '<span class="badge badge-quiet" title="Nothing written about this buyer since ' +
          ui.esc(stale.since) + '">No note for ' + ui.esc(stale.words) + "</span>" : "") +
      "</div>" +
      (bits.length ? '<p class="record-line">' + bits.join(" &nbsp;·&nbsp; ") + "</p>" : "") +
      (place ? '<p class="record-line muted">' + ui.esc(place) + "</p>" : "") +
      (row.industry || row.products
        ? '<p class="record-line muted">' +
            (row.industry ? ui.esc(row.industry) : "") +
            (row.industry && row.products ? " · " : "") +
            (row.products ? ui.esc(row.products) : "") +
          "</p>"
        : "") +
      (row.gstin ? '<p class="record-line muted">GSTIN ' + ui.esc(row.gstin) + "</p>" : "") +
      (where.length ? '<p class="record-line muted small">Source: ' + where.join(" · ") + "</p>" : "") +
      (row.notes ? '<p class="record-note">' + ui.esc(row.notes) + "</p>" : "") +
      workHtml(row) +
      '<div class="record-actions">' +
        '<button class="btn btn-ghost btn-sm" data-act="edit">Edit</button>' +
        '<button class="btn btn-ghost btn-sm" data-act="verify">' +
          (row.verified ? "Mark unverified" : "Mark verified") + "</button>" +
        '<button class="btn btn-danger btn-sm" data-act="delete">Delete</button>' +
      "</div>" +
    "</article>";
  }

  function draw() {
    if (!els.list) return;

    var rows = visibleRows();
    var all = allBuyers();
    var verified = 0;
    for (var i = 0; i < all.length; i++) if (all[i].verified) verified++;

    drawPipeline();

    if (!all.length) {
      els.list.innerHTML =
        '<div class="empty">' +
          '<span class="empty-icon" aria-hidden="true">' +
            '<svg viewBox="0 0 24 24"><path d="M17 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/>' +
            '<circle cx="9.5" cy="7" r="4"/></svg>' +
          "</span>" +
          "<h2>No buyers saved yet</h2>" +
          "<p>Add one by hand, or bring in a list from the <a href=\"#/find\">Find Buyers</a> page.</p>" +
        "</div>";
      els.count.textContent = "";
      els.export.disabled = true;
      return;
    }

    els.export.disabled = false;

    if (!rows.length) {
      els.list.innerHTML = '<p class="pick-empty">No buyer matches. Clear the search or change the filter.</p>';
    } else {
      var html = "";
      for (var r = 0; r < rows.length; r++) html += rowHtml(rows[r]);
      els.list.innerHTML = html;
    }

    els.count.textContent = all.length + (all.length === 1 ? " buyer" : " buyers") +
      " · " + verified + " verified" +
      (rows.length === all.length ? "" : " · showing " + rows.length);
  }

  function exportCsv() {
    var rows = visibleRows();
    if (!rows.length) { ui.toast("There is nothing to export.", "warn"); return; }

    var headings = ["Company name", "Contact person", "Job title", "Email", "Phone", "Website",
                    "Address", "Address line 2", "City", "State", "PIN code", "Country",
                    "Industry", "Products", "GSTIN", "Verified", "Status", "Follow-up date",
                    "Source", "Source link", "Date found", "Notes", "History"];

    var table = [headings];
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];

      /* The history becomes one cell, oldest first, like
         "2026-12-03: asked for a price list | 2026-12-05: sent it". */
      var log = row.noteLog.slice().sort(function (a, b) {
        return String(a.on || "").localeCompare(String(b.on || ""));
      }).map(function (note) {
        return (note.on || "") + ": " + note.text;
      }).join(" | ");

      table.push([row.company, row.contact, row.role, row.email, row.phone, row.website,
                  row.address1, row.address2, row.city, stateWords(row.state), row.pincode, row.country,
                  row.industry, row.products, row.gstin, row.verified ? "Yes" : "No",
                  row.status, row.followUp,
                  row.source, row.sourceUrl, row.retrievedOn, row.notes, log]);
    }

    var blob = new Blob(["﻿" + csv.write(table)], { type: "text/csv;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var link = document.createElement("a");
    link.href = url;
    link.download = "buyers-" + today() + ".csv";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 2000);

    ui.toast(rows.length + " buyers exported. Excel opens CSV files.", "ok");
  }

  /* ---------- start ---------- */

  function refresh() {
    draw();
  }

  /* Open the Buyers page looking at one thing: a search word, a
     status, or nothing at all. The dashboard uses this, so tapping
     "follow up today" takes you to that buyer, not to a long list. */
  function focus(text, status) {
    query = String(text || "");
    filter = status ? "status:" + status : "all";

    if (els.search) els.search.value = query;
    if (els.filter) els.filter.value = filter;
    if (els.list) draw();

    if (window.location.hash !== "#/buyers") App.go("buyers");
  }

  function init() {
    var page = document.getElementById("page-buyers");
    if (!page || page.dataset.ready) return;
    page.dataset.ready = "1";

    els.formCard = document.getElementById("buyerFormCard");
    els.form = document.getElementById("buyerForm");
    els.formTitle = document.getElementById("buyerFormTitle");
    els.list = document.getElementById("buyerList");
    els.count = document.getElementById("buyerCount");
    els.export = document.getElementById("buyerExport");
    els.pipeline = document.getElementById("buyerPipeline");
    els.filter = document.getElementById("buyerFilter");

    buildForm();

    document.getElementById("buyerAdd").addEventListener("click", function () { openForm(null); });
    document.getElementById("buyerCancel").addEventListener("click", closeForm);
    els.form.addEventListener("submit", function (event) { event.preventDefault(); saveForm(); });

    var search = document.getElementById("buyerSearch");
    els.search = search;
    search.addEventListener("input", function () { query = search.value; draw(); });

    /* Another page may have asked for one buyer before this page was
       ever opened, so the controls start from what was asked for. */
    search.value = query;
    els.filter.value = filter;

    els.filter.addEventListener("change", function (event) {
      filter = event.target.value; draw();
    });
    document.getElementById("buyerSort").addEventListener("change", function (event) {
      sortBy = event.target.value; draw();
    });
    els.export.addEventListener("click", exportCsv);

    /* The status counts double as a filter. The drop-down is moved
       with them, so the two controls never disagree about what is
       on screen. */
    els.pipeline.addEventListener("click", function (event) {
      var button = event.target.closest("button[data-pipe]");
      if (!button) return;
      filter = button.getAttribute("data-pipe");
      els.filter.value = filter;
      draw();
    });

    /* Changing the status or the date saves straight away. */
    els.list.addEventListener("change", function (event) {
      var field = event.target.closest("[data-act]");
      if (!field) return;
      var card = field.closest(".record");
      if (!card) return;
      var row = buyerById(card.getAttribute("data-id"));
      if (!row) return;

      var act = field.getAttribute("data-act");
      if (act === "status") {
        row.status = field.value;
        store.save();
        refresh();
        ui.toast(row.company + " moved to " + row.status + ".", "ok");
      } else if (act === "followup") {
        row.followUp = field.value;
        store.save();
        refresh();
        var due = followUpState(row);
        ui.toast(due ? row.company + ": " + due.text + "." : "Follow-up date cleared for " + row.company + ".", "ok");
      }
    });

    /* Enter in the note box adds the note. */
    els.list.addEventListener("keydown", function (event) {
      if (event.key !== "Enter") return;
      var field = event.target.closest('[data-act="notetext"]');
      if (!field) return;
      event.preventDefault();
      addNote(field.closest(".record").getAttribute("data-id"), field.value);
    });

    els.list.addEventListener("click", function (event) {
      var button = event.target.closest("button[data-act]");
      if (!button) return;
      var card = button.closest(".record");
      if (!card) return;
      var id = card.getAttribute("data-id");
      var act = button.getAttribute("data-act");

      if (act === "edit") { var row = buyerById(id); if (row) openForm(row); }
      else if (act === "delete") remove(id);
      else if (act === "verify") toggleVerified(id);
      else if (act === "addnote") addNote(id, card.querySelector('[data-act="notetext"]').value);
      else if (act === "dropnote") dropNote(id, button.getAttribute("data-note"));
    });

    draw();
  }

  App.buyers = {
    init: init,
    refresh: refresh,
    focus: focus,
    FIELDS: FIELDS,
    MAP_FIELDS: MAP_FIELDS,
    STATUSES: STATUSES,
    STATUS_CLASS: STATUS_CLASS,
    parseHistory: parseHistory,
    readStatus: readStatus,
    readDate: readDate,
    readYesNo: readYesNo,
    readState: readState,
    stateWords: stateWords,
    blank: blank,
    normalise: normalise,
    clean: clean,
    dupKey: dupKey,
    allKeys: allKeys,
    nameKey: nameKey,
    phoneKey: phoneKey,
    detail: detail,
    todayISO: todayISO,
    prettyDate: prettyDate,
    daysAway: daysAway,
    followUpState: followUpState,
    staleState: staleState,
    lastTouch: lastTouch,
    quietWords: quietWords,
    QUIET_DAYS: QUIET_DAYS,
    pipeline: pipeline,
    dueCount: dueCount,
    staleCount: staleCount,
    guessMap: guessMap,
    rowsToBuyers: rowsToBuyers,
    splitDuplicates: splitDuplicates,
    mergeInto: mergeInto,
    newId: newId,
    today: today
  };

})(window.App);
