/* ============================================================
   gst.js — GST rates and the tax maths.

   IMPORTANT, PLEASE READ:

   This app does NOT guess a GST rate for a product. It cannot.
   Every free HSN dataset we checked still carries the old
   pre-22-September-2025 rates, and those are wrong today
   (for example cement 28% instead of 18%, rice 0% instead of 5%).

   So the app shows the official rate list, you pick the right one
   and confirm it, and then the app does the maths correctly.
   Every saved rate carries the date you confirmed it.
   ============================================================ */
window.App = window.App || {};

(function (App) {
  "use strict";

  var gst = {};

  /* The rate bands that apply to goods since 22 September 2025.
     Source: Notification No. 09/2025-Central Tax (Rate) dated 17 Sep 2025,
     in force from 22 Sep 2025, and later amendments. */
  gst.SLABS = [
    { rate: 0,    label: "0% — Nil rated or exempt", note: "Fresh produce, printed books, UHT milk, life-saving drugs" },
    { rate: 0.25, label: "0.25%", note: "Rough diamonds" },
    { rate: 1.5,  label: "1.5%", note: "Cut and polished diamonds" },
    { rate: 3,    label: "3%", note: "Gold, silver and other precious metals" },
    { rate: 5,    label: "5% — merit rate", note: "Most everyday goods: medicines, packaged food, clothing and footwear up to the limit" },
    { rate: 12,   label: "12%", note: "Only building bricks, fly-ash blocks and earthen roofing tiles" },
    { rate: 18,   label: "18% — standard rate", note: "Most goods and most services" },
    { rate: 40,   label: "40% — demerit rate", note: "Luxury cars, large motorcycles, tobacco, aerated and caffeinated drinks" }
  ];

  /* Where a rate came from. Shown next to every rate the user picks. */
  gst.RATE_BASIS = {
    notification: "Notification No. 09/2025-Central Tax (Rate), in force from 22 September 2025",
    portal: "https://services.gst.gov.in/services/searchtp",
    cbic: "https://www.cbic.gov.in/entities/gst-rates",
    note: "The 28% band was dropped on 22 September 2025. The 12% band is left " +
          "for a few goods only, such as building bricks."
  };

  /* Find a slab by its rate. */
  gst.slabFor = function (rate) {
    for (var i = 0; i < gst.SLABS.length; i++) {
      if (gst.SLABS[i].rate === Number(rate)) return gst.SLABS[i];
    }
    return null;
  };

  /* Split a rate into the two halves used inside a state. */
  gst.halfOf = function (rate) {
    return App.ui.round2(Number(rate) / 2);
  };

  /* Work out the tax on an amount.

     amount   : the taxable value, before tax
     rate     : the GST rate in percent, for example 18
     sameState: true when the seller's state and the place of supply match
     cessRate : compensation cess in percent, usually 0

     Returns every number the invoice needs. */
  gst.calculate = function (amount, rate, sameState, cessRate) {
    var value = Number(amount);
    if (!isFinite(value) || value < 0) value = 0;

    var percent = Number(rate);
    if (!isFinite(percent) || percent < 0) percent = 0;

    var cessPercent = Number(cessRate);
    if (!isFinite(cessPercent) || cessPercent < 0) cessPercent = 0;

    var cgst = 0;
    var sgst = 0;
    var igst = 0;

    if (sameState) {
      /* Inside one state the tax is split in half: CGST + SGST. */
      cgst = App.ui.round2(value * percent / 200);
      sgst = cgst;
    } else {
      /* Across states it is one tax: IGST. */
      igst = App.ui.round2(value * percent / 100);
    }

    var cess = App.ui.round2(value * cessPercent / 100);
    var totalTax = App.ui.round2(cgst + sgst + igst + cess);
    var total = App.ui.round2(value + totalTax);

    return {
      taxable: App.ui.round2(value),
      rate: percent,
      cessRate: cessPercent,
      sameState: !!sameState,
      cgst: cgst,
      sgst: sgst,
      igst: igst,
      cess: cess,
      totalTax: totalTax,
      total: total
    };
  };

  /* What kind of supply is this? Used on quotations and invoices. */
  gst.supplyKind = function (sameState) {
    return sameState ? "Intra-state (CGST + SGST)" : "Inter-state (IGST)";
  };

  /* The first two digits of a GSTIN are the state code. */
  gst.stateFromGstin = function (gstin) {
    var text = String(gstin || "").trim().toUpperCase();
    if (text.length < 2 || !/^[0-9]{2}/.test(text)) return "";
    return App.stateName(text.slice(0, 2)) ? text.slice(0, 2) : "";
  };

  App.gst = gst;

})(window.App);
