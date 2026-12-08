/* ============================================================
   app.js — the shell.
   Page switching, the side menu, and the top bar.
   ============================================================ */
window.App = window.App || {};

(function (App) {
  "use strict";

  var ui = App.ui;
  var store = App.store;

  /* Every page in the app. The key is the part after #/ */
  var PAGES = {
    dashboard: { title: "Dashboard", sub: "A quick look at your business." },
    find:      { title: "Find Buyers", sub: "Search public directories for potential buyers." },
    buyers:    { title: "Buyers", sub: "Your saved buyers and where each one stands." },
    pricing:   { title: "Market & Pricing", sub: "Work out what to charge." },
    hsn:       { title: "HSN & GST", sub: "Find the tax rate for a product." },
    quotes:    { title: "Quotations", sub: "Price offers you have sent." },
    invoices:  { title: "Invoices", sub: "GST invoices you have raised." },
    settings:  { title: "Settings", sub: "Your company details and defaults." }
  };

  var START_PAGE = "dashboard";

  var appEl, navEl, titleEl, subEl, chipEl, scrimEl, burgerEl;
  var current = "";

  /* ---------- the side menu ---------- */

  function menuIsOpen() {
    return appEl.classList.contains("nav-open");
  }

  function setMenu(open) {
    if (open) {
      appEl.classList.add("nav-open");
      scrimEl.hidden = false;
    } else {
      appEl.classList.remove("nav-open");
      scrimEl.hidden = true;
    }
    burgerEl.setAttribute("aria-expanded", open ? "true" : "false");
    burgerEl.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  }

  /* ---------- page switching ---------- */

  function pageFromHash() {
    var name = String(window.location.hash || "").replace(/^#\/?/, "").trim();
    if (!name) return START_PAGE;
    return Object.prototype.hasOwnProperty.call(PAGES, name) ? name : START_PAGE;
  }

  function show(name) {
    if (current === name) {
      /* Still make sure the menu closes when you tap the same link. */
      setMenu(false);
      return;
    }
    current = name;

    /* Hide every page, then show the one we want. */
    var sections = document.querySelectorAll(".page");
    for (var i = 0; i < sections.length; i++) {
      sections[i].hidden = (sections[i].id !== "page-" + name);
    }

    /* Mark the menu link. */
    var links = navEl.querySelectorAll("a[data-page]");
    for (var j = 0; j < links.length; j++) {
      if (links[j].getAttribute("data-page") === name) {
        links[j].setAttribute("aria-current", "page");
      } else {
        links[j].removeAttribute("aria-current");
      }
    }

    titleEl.textContent = PAGES[name].title;
    subEl.textContent = PAGES[name].sub;
    document.title = PAGES[name].title + " — TradeDesk";

    /* Some pages need to get themselves ready when first opened. */
    if (App[name] && typeof App[name].init === "function") App[name].init();

    /* Pages that have more than one view start on their main view
       every time you come back to them. So tapping "Quotations" in
       the menu always shows your list, not the last document you
       happened to be looking at. */
    if (App[name] && typeof App[name].open === "function") App[name].open();

    setMenu(false);
    window.scrollTo(0, 0);
  }

  /* ---------- the top bar chip ---------- */

  function refreshChip() {
    var name = String(store.settings().companyName || "").trim();
    chipEl.textContent = name || "No company set";
    chipEl.title = name ? name : "Add your company name in Settings";
  }

  /* ---------- the dashboard tiles ---------- */

  function drawDashboard() {
    var holder = document.getElementById("dashStats");
    if (!holder) return;

    var all = store.get();
    var currency = store.settings().currency || "INR";

    /* The money tiles are worked out from the invoices themselves,
       not from a number saved beside them. So a part payment, or an
       edit to an invoice, shows up here straight away. */
    var money = App.invoices ? App.invoices.summary() : { issued: 0, billed: 0, outstanding: 0 };

    var tiles = [
      { k: "Saved buyers", v: all.buyers.length },
      { k: "Quotations", v: all.quotes.length },
      { k: "Invoiced", v: ui.money(money.billed, currency), sub: money.issued + " issued" },
      { k: "Still to come in", v: ui.money(money.outstanding, currency) }
    ];

    var html = "";
    for (var t = 0; t < tiles.length; t++) {
      html += '<div class="stat"><span class="k">' + ui.esc(tiles[t].k) +
              '</span><span class="v">' + ui.esc(tiles[t].v) +
              (tiles[t].sub ? " <small>" + ui.esc(tiles[t].sub) + "</small>" : "") +
              "</span></div>";
    }
    holder.innerHTML = html;
  }

  /* ---------- start ---------- */

  function init() {
    appEl = document.getElementById("app");
    navEl = document.getElementById("nav");
    titleEl = document.getElementById("pageTitle");
    subEl = document.getElementById("pageSub");
    chipEl = document.getElementById("companyChip");
    scrimEl = document.getElementById("scrim");
    burgerEl = document.getElementById("burger");

    store.load();

    /* Settings page first, so the form is ready. */
    if (App.settings) App.settings.init();

    /* The menu button. */
    burgerEl.addEventListener("click", function () { setMenu(!menuIsOpen()); });
    scrimEl.addEventListener("click", function () { setMenu(false); });
    document.getElementById("sidebarClose").addEventListener("click", function () { setMenu(false); });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") setMenu(false);
    });

    /* A wide window never needs the drawer. */
    window.addEventListener("resize", function () {
      if (window.innerWidth >= 1000 && menuIsOpen()) setMenu(false);
    });

    /* Follow the address bar. */
    window.addEventListener("hashchange", function () { show(pageFromHash()); });

    /* Tapping the link for the page you are already on does not change
       the address, so nothing would happen. Close the menu anyway, so
       a drawer does not stay open over the page on a phone. */
    navEl.addEventListener("click", function (event) {
      if (event.target.closest("a[data-page]")) setMenu(false);
    });

    /* Settings were saved somewhere: refresh what they change. */
    App.onSettingsChanged = function () {
      refreshChip();
      drawDashboard();
      if (App.settings) App.settings.showStorage();
      if (App.pricing && App.pricing.refresh) App.pricing.refresh();
      if (App.quotes && App.quotes.refresh) App.quotes.refresh();
      if (App.invoices && App.invoices.refresh) App.invoices.refresh();
    };

    /* Buyers, prices, quotes or invoices changed: refresh what they change. */
    App.onDataChanged = function () {
      drawDashboard();
      if (App.buyers && App.buyers.refresh) App.buyers.refresh();
      if (App.pricing && App.pricing.refresh) App.pricing.refresh();
      if (App.quotes && App.quotes.refresh) App.quotes.refresh();
      if (App.invoices && App.invoices.refresh) App.invoices.refresh();
    };

    refreshChip();
    drawDashboard();

    if (!store.canSave()) {
      ui.toast("This browser is blocking saved data. Use a normal window, not a private one.", "bad");
    }

    show(pageFromHash());
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  App.go = function (name) { window.location.hash = "#/" + name; };

})(window.App);
