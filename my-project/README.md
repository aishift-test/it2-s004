# Buyer, Pricing and Invoice App

A free web app for Indian manufacturers, wholesalers, exporters, distributors and traders.
It helps you find buyers, set a selling price, make quotations and make GST invoices.

**Status: Phase 1 done — the app shell, navigation and saved settings work.
Phase 2 (HSN and GST lookup) is next.**

---

## 1. How it runs

Plain HTML, CSS and JavaScript. No server. No database. No build step. No paid service.

The whole app runs inside the browser, and your data is saved in your own browser
(`localStorage`). Nothing is sent anywhere.

## 2. What is possible for free, and what is not

| Part | Automate? | How |
|---|---|---|
| HSN code and GST rate | **Yes** | Official CBIC data, bundled as one JSON file in the app |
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

### HSN code and GST rate — real, free, official

- [QuantumByteStudios/gst-hsn-sac-codes](https://github.com/QuantumByteStudios/gst-hsn-sac-codes) —
  MIT licence. 16,825 HSN codes + 568 SAC codes, with rates, taken from official CBIC
  notifications. Shipped as JSON. **This is our main data file.**
- [chirag127/gst-rates-api](https://github.com/chirag127/gst-rates-api) — static JSON of GST
  slabs by HSN. Code MIT, data CC-BY-4.0. Backup source.

Because the file sits inside the app, lookup is instant, works offline, and costs nothing.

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
| Logic | JavaScript modules | Built into the browser |
| Stored data | `localStorage` + export/import to a JSON file | Free, no server |
| HSN and GST data | One bundled JSON file | Instant, offline, free |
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
  js/settings.js    your company details
  js/hsn.js         HSN and GST lookup
  js/pricing.js     selling price calculator
  js/crm.js         buyer list and statuses
  js/quote.js       quotation generator
  js/invoice.js     GST invoice generator
  js/dashboard.js   numbers and charts
  data/hsn.json     official HSN + GST rate table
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
5. **GST rates change.** Every rate in the app shows its effective date and source
   notification. You can override any rate by hand.

## 7. Cost

**Zero.** No paid API, no subscription, no server bill.
