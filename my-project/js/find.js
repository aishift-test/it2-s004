/* ============================================================
   find.js — the Find Buyers page.

   Two parts:

     1. A directory of real, free, public places where company
        information may be found. Every link was opened and
        checked before it was written down here.

     2. A CSV importer. You paste a list or choose a file. The
        file is read inside your browser — nothing is uploaded
        anywhere.

   There is no button that makes buyers appear. No free and legal
   service hands out buyer names, emails and phone numbers, so
   this app will not pretend that one does.
   ============================================================ */
window.App = window.App || {};

(function (App) {
  "use strict";

  var ui = App.ui;
  var store = App.store;
  var csv = App.csv;
  var buyers = App.buyers;

  var els = {};
  var parsed = null;    /* the rows we read from the file */
  var map = [];         /* which field each column is */

  /* ---------- the directory ---------- */

  function drawSources() {
    if (!els.sources) return;

    var groups = App.sources;
    var html = "";

    /* Seventeen cards is a long wall to scroll past, so each group
       folds away. The first one starts open. */
    for (var g = 0; g < groups.length; g++) {
      html += '<details class="source-fold"' + (g === 0 ? " open" : "") + ">" +
        '<summary><span class="source-group">' + ui.esc(groups[g].group) + "</span>" +
        '<span class="source-tally">' + groups[g].items.length + " places</span></summary>" +
        '<div class="sources">';

      for (var i = 0; i < groups[g].items.length; i++) {
        var item = groups[g].items[i];
        html += '<article class="source">' +
          '<h4><a href="' + ui.esc(item.url) + '" target="_blank" rel="noopener noreferrer">' +
            ui.esc(item.name) + "</a></h4>" +
          '<p class="source-who">' + ui.esc(item.who) + "</p>" +
          "<p>" + ui.esc(item.holds) + "</p>" +
          '<p class="muted small">' + ui.esc(item.note) + "</p>" +
          '<p class="source-url">' + ui.esc(item.url.replace(/^https?:\/\//, "")) + "</p>" +
        "</article>";
      }
      html += "</div></details>";
    }

    els.sources.innerHTML = html;
  }

  /* ---------- reading the file ---------- */

  function readText(text) {
    parsed = csv.parse(text);

    if (!parsed.length) {
      ui.toast("That file looks empty.", "bad");
      return;
    }

    var hasHeader = els.hasHeader.checked;
    var headings = hasHeader
      ? parsed[0].map(function (h) { return String(h || "").trim(); })
      : parsed[0].map(function (h, i) { return "Column " + (i + 1); });

    map = buyers.guessMap(headings);
    drawMap(headings);
    drawPreview();
    els.importCard.hidden = false;
    els.importCard.scrollIntoView({ block: "start", behavior: "smooth" });
  }

  function drawMap(headings) {
    var sample = parsed[els.hasHeader.checked ? 1 : 0] || [];
    var html = '<p class="muted small">Check that each column is going to the right place. ' +
               'Change any of them if the app guessed wrong.</p>';
    html += '<div class="map-wrap"><table class="map"><thead><tr>' +
            "<th>Your column</th><th>First value</th><th>Save it as</th>" +
            "</tr></thead><tbody>";

    for (var c = 0; c < headings.length; c++) {
      html += "<tr>" +
        "<td>" + ui.esc(headings[c] || "Column " + (c + 1)) + "</td>" +
        '<td class="muted">' + ui.esc(String(sample[c] || "").slice(0, 40)) + "</td>" +
        '<td><select data-col="' + c + '" aria-label="Field for column ' + (c + 1) + '">' +
          '<option value="">— ignore this column —</option>';

      for (var f = 0; f < buyers.MAP_FIELDS.length; f++) {
        var field = buyers.MAP_FIELDS[f];
        html += '<option value="' + ui.esc(field.key) + '"' +
          (map[c] === field.key ? " selected" : "") + ">" +
          ui.esc(field.label) + "</option>";
      }

      html += "</select></td></tr>";
    }

    html += "</tbody></table></div>";
    els.mapWrap.innerHTML = html;
  }

  function currentBuyers() {
    return buyers.rowsToBuyers(parsed, map, els.hasHeader.checked);
  }

  function dupMode() {
    var picked = document.querySelector('input[name="dupMode"]:checked');
    return picked ? picked.value : "skip";
  }

  function drawPreview() {
    var incoming = currentBuyers();
    var split = buyers.splitDuplicates(incoming, store.get().buyers, dupMode());

    var html = '<div class="import-sum">' +
      '<span class="badge badge-muted">' + incoming.length + " rows read</span>" +
      '<span class="badge badge-ok">' + split.fresh.length + " new</span>" +
      '<span class="badge badge-warn">' + split.repeats.length + " already saved</span>" +
      (split.folded
        ? '<span class="badge badge-muted">' + split.folded + " rows joined to a row above</span>"
        : "") +
      "</div>";

    if (incoming.length && !incoming[0].company) {
      html += '<p class="note">No company name column was found. Pick one in the table above.</p>';
    }

    if (split.repeats.length) {
      html += '<details class="dupes"><summary>' + split.repeats.length +
        " rows look like buyers you already have</summary><ul class=\"dupe-list\">";
      for (var i = 0; i < Math.min(split.repeats.length, 25); i++) {
        var repeat = split.repeats[i];
        html += "<li><b>" + ui.esc(repeat.row.company || "(no name)") + "</b>" +
          " — already saved as <b>" + ui.esc(repeat.match.company) + "</b></li>";
      }
      if (split.repeats.length > 25) html += "<li>…and " + (split.repeats.length - 25) + " more.</li>";
      html += "</ul></details>";
    }

    if (split.fresh.length) {
      html += '<details class="dupes"><summary>Show the first new rows</summary><ul class="dupe-list">';
      for (var j = 0; j < Math.min(split.fresh.length, 10); j++) {
        var row = split.fresh[j];
        html += "<li><b>" + ui.esc(row.company) + "</b>" +
          (row.email ? " · " + ui.esc(row.email) : "") +
          (row.city ? " · " + ui.esc(row.city) : "") + "</li>";
      }
      if (split.fresh.length > 10) html += "<li>…and " + (split.fresh.length - 10) + " more.</li>";
      html += "</ul></details>";
    }

    els.preview.innerHTML = html;

    var work = split.fresh.length + (dupMode() === "update" ? split.repeats.length : 0);
    els.importGo.disabled = !work;
    els.importGo.textContent = work
      ? "Import " + work + (work === 1 ? " buyer" : " buyers")
      : "Nothing new to import";
  }

  function doImport() {
    var incoming = currentBuyers();
    var mode = dupMode();
    var split = buyers.splitDuplicates(incoming, store.get().buyers, mode);

    var all = store.get().buyers;
    var i;

    for (i = 0; i < split.fresh.length; i++) {
      var row = split.fresh[i];
      row.id = buyers.newId();
      row.addedOn = buyers.today();
      if (!row.retrievedOn) row.retrievedOn = buyers.today();
      all.push(row);
    }

    var updated = 0;
    if (mode === "update") {
      for (i = 0; i < split.repeats.length; i++) {
        buyers.mergeInto(split.repeats[i].match, split.repeats[i].row);
        updated++;
      }
    }

    store.save();

    var message = split.fresh.length + " buyers added";
    if (updated) message += ", " + updated + " updated";
    if (mode === "skip" && split.repeats.length) {
      message += ", " + split.repeats.length + " skipped";
    }
    ui.toast(message + ".", "ok");

    cancelImport();
    if (App.onDataChanged) App.onDataChanged();
    window.location.hash = "#/buyers";
  }

  function cancelImport() {
    parsed = null;
    map = [];
    els.importCard.hidden = true;
    els.paste.value = "";
    els.file.value = "";
    els.preview.innerHTML = "";
    els.mapWrap.innerHTML = "";
  }

  /* ---------- start ---------- */

  function init() {
    var page = document.getElementById("page-find");
    if (!page || page.dataset.ready) return;
    page.dataset.ready = "1";

    els.sources = document.getElementById("sourceList");
    els.paste = document.getElementById("csvPaste");
    els.file = document.getElementById("csvFile");
    els.hasHeader = document.getElementById("csvHeader");
    els.dupField = document.querySelector(".radio-set");
    els.importCard = document.getElementById("importCard");
    els.mapWrap = document.getElementById("mapWrap");
    els.preview = document.getElementById("importPreview");
    els.importGo = document.getElementById("importGo");

    drawSources();

    document.getElementById("csvRead").addEventListener("click", function () {
      var text = els.paste.value.trim();
      if (!text) { ui.toast("Paste a list first, or choose a file.", "warn"); return; }
      readText(text);
    });

    document.getElementById("csvPick").addEventListener("click", function () { els.file.click(); });

    els.file.addEventListener("change", function () {
      var file = els.file.files && els.file.files[0];
      if (!file) return;

      var reader = new FileReader();
      reader.onerror = function () { ui.toast("That file could not be read.", "bad"); };
      reader.onload = function () {
        els.paste.value = String(reader.result || "");
        readText(els.paste.value);
      };
      reader.readAsText(file);
    });

    document.getElementById("csvExample").addEventListener("click", function () {
      els.paste.value =
        "Company name,Contact person,Email,Phone,City,State,Industry,Products,GSTIN,Source\n" +
        "Example Textiles Pvt Ltd,Anil Sharma,anil@example.com,9820012345,Surat,Gujarat,Textiles,Cotton fabric,24AAAAA0000A1Z8,My own list";
      ui.toast("A sample line is in the box. Replace it with your own list.", "ok");
    });

    els.hasHeader.addEventListener("change", function () {
      if (!parsed) return;
      var headings = els.hasHeader.checked
        ? parsed[0].map(function (h) { return String(h || "").trim(); })
        : parsed[0].map(function (h, i) { return "Column " + (i + 1); });
      map = buyers.guessMap(headings);
      drawMap(headings);
      drawPreview();
    });

    els.mapWrap.addEventListener("change", function (event) {
      var select = event.target.closest("select[data-col]");
      if (!select) return;
      map[Number(select.getAttribute("data-col"))] = select.value;
      drawPreview();
    });

    if (els.dupField) els.dupField.addEventListener("change", drawPreview);
    els.importGo.addEventListener("click", doImport);
    document.getElementById("importCancel").addEventListener("click", cancelImport);
  }

  App.find = { init: init };

})(window.App);
