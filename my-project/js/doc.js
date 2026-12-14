/* ============================================================
   doc.js — the printable document.

   A quotation and a tax invoice are the same shape: your company
   block, the buyer's block, a table of lines, the tax split, the
   total in words, and a signature.

   Only the heading, a few rows and the small print differ. So
   there is one builder here, and both pages use it. That way a
   change to the layout cannot fix one page and break the other.

   The print stylesheet in app.css hides everything except this
   document, so what you see here is what comes out of the
   browser's "Save as PDF".
   ============================================================ */
window.App = window.App || {};

(function (App) {
  "use strict";

  var ui = App.ui;

  function num(value) {
    var n = parseFloat(value);
    return isFinite(n) && n > 0 ? n : 0;
  }

  function money(value, currency) {
    return ui.money(value, currency);
  }

  function row(label, value) {
    return "<tr><th>" + ui.esc(label) + "</th><td>" + ui.esc(value) + "</td></tr>";
  }

  function paragraphs(lines) {
    var html = "";
    for (var i = 0; i < lines.length; i++) {
      html += '<p class="doc-line">' + ui.esc(lines[i]) + "</p>";
    }
    return html;
  }

  /* Your own address, built from Settings. */
  function sellerLines(settings) {
    var out = [];
    if (settings.addressLine1) out.push(settings.addressLine1);
    if (settings.addressLine2) out.push(settings.addressLine2);

    var town = [settings.city,
                settings.state ? App.stateName(settings.state) : "",
                settings.pincode].filter(Boolean).join(" ");
    if (town) out.push(town);

    if (settings.phone) out.push("Phone: " + settings.phone);
    if (settings.email) out.push("Email: " + settings.email);
    if (settings.gstin) out.push("GSTIN: " + settings.gstin);
    if (settings.pan) out.push("PAN: " + settings.pan);
    return out;
  }

  /* The buyer's address. It is a copy, taken when the document was
     saved, so it does not change when the buyer record changes. */
  function buyerLines(buyer) {
    var out = [];
    if (!buyer) return out;
    if (buyer.contact) out.push(buyer.contact);
    if (buyer.address1) out.push(buyer.address1);
    if (buyer.address2) out.push(buyer.address2);

    var town = [buyer.city,
                buyer.state ? App.stateName(buyer.state) : "",
                buyer.pincode].filter(Boolean).join(" ");
    if (town) out.push(town);

    if (buyer.phone) out.push("Phone: " + buyer.phone);
    if (buyer.email) out.push("Email: " + buyer.email);
    if (buyer.gstin) out.push("GSTIN: " + buyer.gstin);
    return out;
  }

  /* ---------- the parts ---------- */

  function top(settings, seller, record, o) {
    var meta = "";
    for (var i = 0; i < (o.meta || []).length; i++) {
      var pair = o.meta[i];
      meta += '<p class="doc-line">' + ui.esc(pair[0]) + ": <b>" + ui.esc(pair[1]) + "</b></p>";
    }

    /* The buyer reads this page. A reminder meant for the trader —
       "add your address in Settings" — must never be printed on it,
       so when there is nothing to show, the block is simply empty. */
    return '<div class="doc-top">' +
      "<div>" +
        (settings.companyName
          ? '<p class="doc-seller">' + ui.esc(settings.companyName) + "</p>"
          : "") +
        paragraphs(seller) +
      "</div>" +
      '<div class="doc-meta">' +
        '<p class="doc-kind">' + ui.esc(o.kind || "DOCUMENT") + "</p>" +
        '<p class="doc-line"><b>' + ui.esc(record.number) + "</b></p>" +
        meta +
      "</div>" +
    "</div>";
  }

  function parties(record, sum) {
    return '<div class="doc-parties">' +
      '<div><p class="doc-label">To</p>' +
        '<p class="doc-seller">' + ui.esc(record.buyer.company) + "</p>" +
        paragraphs(buyerLines(record.buyer)) +
      "</div>" +
      '<div><p class="doc-label">Place of supply</p>' +
        '<p class="doc-line">' +
          ui.esc(record.placeOfSupply ? App.stateName(record.placeOfSupply) : "not set") + "</p>" +
        '<p class="doc-line">' +
          (sum.known ? (sum.sameState ? "CGST + SGST" : "IGST") : "tax not worked out") +
        "</p>" +
      "</div>" +
    "</div>";
  }

  function lineTable(record, sum, currency) {
    var html = '<div class="doc-table-wrap"><table class="doc-table"><thead><tr>' +
      "<th>#</th><th>Description</th><th>HSN</th>" +
      '<th class="num">Qty</th><th class="num">Rate</th><th class="num">Amount</th>' +
      "</tr></thead><tbody>";

    for (var i = 0; i < record.lines.length; i++) {
      var line = record.lines[i];
      var lineSum = sum.lines[i];

      html += "<tr>" +
        '<td class="num">' + (i + 1) + "</td>" +
        "<td>" + ui.esc(line.name || "(no description)") +
          (line.unit ? '<span class="doc-unit"> · per ' + ui.esc(line.unit) + "</span>" : "") +
          (num(line.gstRate) ? '<span class="doc-unit"> · GST ' + ui.esc(line.gstRate) + "%</span>" : "") +
        "</td>" +
        '<td class="doc-hsn">' + ui.esc(line.hsn || "—") + "</td>" +
        '<td class="num">' + ui.esc(line.qty) + "</td>" +
        '<td class="num">' + ui.esc(money(num(line.rate), currency)) + "</td>" +
        '<td class="num">' + ui.esc(money(lineSum ? lineSum.amount : 0, currency)) + "</td>" +
      "</tr>";
    }

    return html + "</tbody></table></div>";
  }

  function bottom(record, sum, currency, o) {
    var terms = "";
    if (record.termsDelivery) terms += "<p><b>Delivery:</b> " + ui.esc(record.termsDelivery) + "</p>";
    if (record.termsPayment) terms += "<p><b>Payment:</b> " + ui.esc(record.termsPayment) + "</p>";
    if (record.notes) terms += "<p><b>Notes:</b> " + ui.esc(record.notes) + "</p>";

    var rows = row("Taxable value", money(sum.taxable, currency));

    if (sum.known) {
      if (sum.sameState) {
        rows += row("CGST", money(sum.cgst, currency)) + row("SGST", money(sum.sgst, currency));
      } else {
        rows += row("IGST", money(sum.igst, currency));
      }
      if (sum.cess) rows += row("Compensation cess", money(sum.cess, currency));
      rows += '<tr class="sum-total"><th>Total</th><td>' +
              ui.esc(money(sum.total, currency)) + "</td></tr>";
    }

    /* Amount paid and the balance go inside the same table, under
       the total, so the two numbers can never be read apart. */
    var extra = o.extraTotals || [];
    for (var i = 0; i < extra.length; i++) {
      rows += row(extra[i][0], extra[i][1]);
    }

    return '<div class="doc-bottom">' +
      '<div class="doc-terms">' + terms + "</div>" +
      '<div class="doc-totals"><table class="sum"><tbody>' + rows + "</tbody></table></div>" +
    "</div>";
  }

  function words(sum, o, currency) {
    if (!sum.known) {
      return '<p class="doc-words">Tax not worked out: the place of supply or the ' +
             "seller's state is missing.</p>";
    }
    var label = o.wordsLabel || "";
    return '<p class="doc-words">' +
      (label ? ui.esc(label) + ": " : "") +
      ui.esc(ui.amountInWords(sum.total, currency)) + "</p>";
  }

  function signature(settings) {
    return '<div class="doc-sign">' +
      (settings.companyName ? "<p>For " + ui.esc(settings.companyName) + "</p>" : "") +
      '<p class="doc-sign-line">Authorised signatory</p>' +
    "</div>";
  }

  /* ---------- the whole document ----------

     record : the saved quotation or invoice
     opts   : {
       kind        "QUOTATION" / "TAX INVOICE"
       meta        [[label, value], ...] under the number
       totals      the result of the module's totals()
       extraTotals [[label, value], ...] inside the totals table
       wordsLabel  a word before the amount in words, or ""
       afterWords  raw HTML between the words and the signature
       banner      raw HTML just under the top block
       footer      [plain line, ...] the small print at the bottom
     } */
  function build(record, opts) {
    var settings = App.store.settings();
    var currency = settings.currency || "INR";
    var o = opts || {};
    var sum = o.totals || {
      known: false, sameState: false,
      taxable: 0, cgst: 0, sgst: 0, igst: 0, cess: 0, total: 0, lines: []
    };

    var html = top(settings, sellerLines(settings), record, o);
    if (o.banner) html += o.banner;
    html += parties(record, sum);
    html += lineTable(record, sum, currency);
    html += bottom(record, sum, currency, o);
    html += words(sum, o, currency);
    html += o.afterWords || "";
    html += signature(settings);

    var foot = o.footer || [];
    for (var i = 0; i < foot.length; i++) {
      html += '<p class="doc-foot">' + ui.esc(foot[i]) + "</p>";
    }

    return html;
  }

  App.doc = {
    build: build,
    sellerLines: sellerLines,
    buyerLines: buyerLines,
    row: row
  };

})(window.App);
