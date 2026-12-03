/* ============================================================
   csv.js — read and write CSV files.

   A CSV file is a plain text table. Each line is a row, and
   commas separate the cells. That sounds easy, but there are
   traps:

     - A cell may hold a comma, like "Surat, Gujarat".
       Those cells are wrapped in double quotes.
     - A cell may hold a quote mark, written twice: "".
     - A cell may hold a line break.

   So we cannot just split on commas. We walk through the text
   one character at a time instead.
   ============================================================ */
window.App = window.App || {};

(function (App) {
  "use strict";

  /* Which character separates the cells? Excel in some countries
     uses a semicolon. Some files use a tab. Guess from the first line. */
  function guessDelimiter(text) {
    var firstLine = String(text || "").split(/\r?\n/)[0] || "";
    var options = [",", ";", "\t", "|"];
    var best = ",";
    var bestCount = 0;

    for (var i = 0; i < options.length; i++) {
      var count = firstLine.split(options[i]).length - 1;
      if (count > bestCount) { bestCount = count; best = options[i]; }
    }
    return best;
  }

  /* Turn CSV text into a list of rows. Each row is a list of cells. */
  function parse(text, delimiter) {
    var src = String(text == null ? "" : text);

    /* Excel sometimes puts a hidden mark at the very start. Drop it. */
    if (src.charCodeAt(0) === 0xfeff) src = src.slice(1);

    var sep = delimiter || guessDelimiter(src);
    var rows = [];
    var row = [];
    var cell = "";
    var inQuotes = false;
    var i = 0;

    while (i < src.length) {
      var ch = src.charAt(i);

      if (inQuotes) {
        if (ch === '"') {
          if (src.charAt(i + 1) === '"') { cell += '"'; i += 2; continue; }
          inQuotes = false; i++; continue;
        }
        cell += ch; i++; continue;
      }

      if (ch === '"') { inQuotes = true; i++; continue; }
      if (ch === sep) { row.push(cell); cell = ""; i++; continue; }
      if (ch === "\r") { i++; continue; }
      if (ch === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; i++; continue; }

      cell += ch; i++;
    }

    row.push(cell);
    rows.push(row);

    /* A blank line at the end of the file is not a row. */
    while (rows.length && rows[rows.length - 1].join("").trim() === "") rows.pop();

    return rows;
  }

  /* Wrap one cell for writing. */
  function cell(value) {
    var text = value == null ? "" : String(value);
    if (/[",\n\r]/.test(text)) return '"' + text.replace(/"/g, '""') + '"';
    return text;
  }

  /* Turn a list of rows back into CSV text. */
  function write(rows) {
    var lines = [];
    for (var r = 0; r < rows.length; r++) {
      var out = [];
      for (var c = 0; c < rows[r].length; c++) out.push(cell(rows[r][c]));
      lines.push(out.join(","));
    }
    return lines.join("\r\n");
  }

  /* ---------- column names ---------- */

  /* Make a heading easy to compare: lower case, no punctuation. */
  function key(text) {
    return String(text == null ? "" : text)
      .toLowerCase()
      .replace(/^﻿/, "")
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  }

  /* Does this column heading mean any of these names? */
  function matches(heading, names) {
    var k = key(heading);
    if (!k) return false;
    for (var i = 0; i < names.length; i++) {
      if (k === key(names[i])) return true;
    }
    return false;
  }

  App.csv = { parse: parse, write: write, guessDelimiter: guessDelimiter, key: key, matches: matches };

})(window.App);
