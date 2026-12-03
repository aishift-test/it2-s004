# Buyer, Pricing and Invoice App

A free web app for Indian manufacturers, wholesalers, exporters, distributors and traders.
It helps you find buyers, set a selling price, make quotations and make GST invoices.

**Status: Phase 2 done — the app shell, saved settings, and the HSN & GST lookup
with the tax sum all work. Phase 3 (buyer discovery) is next.**

---

## 1. How it runs

Plain HTML, CSS and JavaScript. No server. No database. No build step. No paid service.

The whole app runs inside the browser, and your data is saved in your own browser
(`localStorage`). Nothing is sent anywhere.

## 2. What is possible for free, and what is not

| Part | Automate? | How |
|---|---|---|
| HSN code list | **Yes** | 16,825 codes bundled in the app, works offline |
| GST rate for a product | **No, by design** | The free files are out of date. You confirm the rate from the official slab list, and the app does the maths |
| CGST / SGST / IGST maths | **Yes** | Plain arithmetic in the app |
| Three selling price options | **Yes** | Your cost + your margin + your target |
| Quotation and invoice as PDF | **Yes** | The browser's own "Print to PDF" |
| Buyer lists | **Partly** | You import a CSV, or copy from public directories |
| Buyer emails and phone numbers | **No** | No free and legal source gives these |
| GSTIN check | **Partly** | You type it; the app checks the format; link to the official portal |
| Market prices | **No** | You type the prices you see, with source and date |

### Why buyer discovery cannot be automatic

We searched for free, legal sources. The honest answer:

- **No free API** returns real buyer names, emails and phone numbers. The ones that claim to
  are scraping, or selling stale data.
- The official directories are **web pages, not APIs**. You can browse them, a program cannot
  legally pull them.
- The one real API, **ULIP / DGFT "fetch exporter-importer details by IEC number"**, needs
  onboarding and written authorisation. It is not open to the public.

So the app will **not** invent buyer data. Instead it gives you:

1. A **Source Directory** page: a curated list of official public directories, each with a
   direct link and a note on what it holds.
2. A **CSV import**: paste or upload a list you already have.
3. De-duplication and a relevance score for the rows you bring in.

## 3. Data sources we will use

### HSN code list — real, free, official

- [QuantumByteStudios/gst-hsn-sac-codes](https://github.com/QuantumByteStudios/gst-hsn-sac-codes) —
  MIT licence. 16,825 HSN codes + 568 SAC codes, taken from the official CBIC nomenclature.
  **This is our main data file.**
- [chirag127/gst-rates-api](https://github.com/chirag127/gst-rates-api) — static JSON of GST
  slabs by HSN. Code MIT, data CC-BY-4.0. Checked, not used — see below.

Because the file sits inside the app, lookup is instant, works offline, and costs nothing.

### Why we ship codes but not rates

Both free datasets carry GST rates, and **both are out of date**. GST rates were
rationalised on 22 September 2025. The free files still hold the old schedule:

| Product | Dataset says | Correct since 22 Sep 2025 |
|---|---|---|
| Cement | 28% | 18% |
| Medicines | 12% | 5% |
| Rice | 0% | 5% |
| Tobacco | 28% | 40% |

Showing those numbers would put wrong tax on real invoices. So `data/hsn.js` holds
codes and descriptions only, and the HSN page asks you to confirm the rate from the
official slab list (Nil, 0.25%, 1.5%, 3%, 5%, 12%, 18%, 40%). The confirmation is
stamped with the date. This follows the rule: **never assume or invent GST rates**.

Rebuild the file any time with:

```
python3 tools/build-hsn-data.py <source.json> data/hsn.js
```

### Buyer sources — public, browsable, no API

- [APEDA Exporter Directory](https://apeda.gov.in/exporter-directory) — Ministry of Commerce.
  Registered agri and food exporters.
- [APEDA Farmer Connect buyer and exporter directory](https://farmerconnect.apeda.gov.in) —
  business type, address, state.
- [Customs Importer Master](https://www.customsbbm.in/MastImp.aspx) — public importer listing
  with IEC, name, address.
- [ULIP developer docs](https://ulipdocs.nldsl.in) — DGFT/01 exporter-importer by IEC.
  **Needs authorisation. Out of scope unless you get access.**

### GSTIN — manual, with a link

- [GST portal "Search Taxpayer"](https://tutorial.gst.gov.in/userguide/taxpayersdashboard/Search_Taxpayer_manual.htm) —
  free, but a captcha on every single search. Not an API.
- There is **no free official GSTN API**. Access goes through licensed GST Suvidha Providers
  (GSP), and those are paid. Paid services are out of scope.
- So: you type the GSTIN, the app validates the 15-character format and checksum, and gives
  you a button to open the official portal page to confirm by hand.

## 4. Technology stack

| Need | Choice | Why |
|---|---|---|
| Pages and layout | HTML + CSS | No build step, works everywhere |
| Logic | Plain JavaScript files, no modules | Works from a local folder with no server |
| Stored data | `localStorage` + export/import to a JSON file | Free, no server |
| HSN data | One bundled `.js` file, loaded only when needed | Instant, offline, free |
| PDF | Browser "Print to PDF" | Free, no library |
| CSV / Excel | CSV export; Excel opens CSV | Free |
| Hosting | GitHub Pages | Free |

No frameworks. No npm. No paid API.

## 5. Folder plan

```
my-project/
  index.html        the app shell: sidebar + page area
  css/app.css       all styling
  js/app.js         page switching
  js/store.js       save and load data in the browser
  js/ui.js          toasts, money format, tax-number checks
  js/states.js      the 38 Indian states and their GST codes
  js/settings.js    your company details
  js/gst.js         GST slabs and the tax sum
  js/hsn.js         HSN search and the tax page
  js/pricing.js     selling price calculator
  js/crm.js         buyer list and statuses
  js/quote.js       quotation generator
  js/invoice.js     GST invoice generator
  js/dashboard.js   numbers and charts
  data/hsn.js       the HSN code list (16,825 codes, no rates)
  tools/            scripts that build the data files
  README.md
  PROGRESS.md
```

## 6. Limitations you should know

1. **Data lives in this browser only.** Clearing browser data erases it. The app will have
   Export and Import buttons so you can keep a backup file.
2. **One user, one device.** A shared company login needs a server, which the project rules
   do not allow.
3. **Not official e-invoicing.** We make a normal GST invoice. IRN generation, e-way bills and
   GST filing need a licensed GSP. The app will say this on the invoice screen.
4. **No market price feed.** You enter the prices you observe. The app stores the source and
   the date, and shows how old each price is.
5. **GST rates change, and we do not ship them.** The free rate files are out of date, so
   the app asks you to confirm the rate yourself and stamps the date on it. Always check
   against the official GST portal before you bill a customer.
6. **HSN search uses the official wording.** The tariff says "Telephones for cellular
   networks", not "mobile phone". If a search finds nothing, try another word for the same
   thing, or search by the 4-digit heading.

## 7. Cost

**Zero.** No paid API, no subscription, no server bill.
