# Buyer, Pricing and Invoice App

A free web app for Indian manufacturers, wholesalers, exporters, distributors and traders.
It helps you find buyers, set a selling price, make quotations and make GST invoices.

**Status: Phase 11 done — the app shell, saved settings, the HSN & GST lookup with the tax
sum, buyer import and de-duplication, the buyer CRM (statuses, a dated note history,
follow-up dates and a due list), the selling price calculator with a saved price list and
market prices you enter yourself, the quotation generator with a printable PDF, the GST tax
invoice with its own number series and part payments, the dashboard — what came in, what is
still owed and who to chase today — four CSV exports that Excel and Google Sheets can add
up, a date range (this month, this financial year) that the dashboard and the exports both
follow, and a nudge for the buyer who has gone quiet: no note for two weeks, and a
follow-up date that has passed. Those buyers are put in their own group at the top of
"who to chase today", and marked on the Buyers page.
There is also a demo video in `demo/` that walks through the whole app, with a
voice explaining each step.**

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
| A quotation, with the GST split | **Yes** | Built from a saved buyer and a saved price |
| A GST tax invoice, with the GST split | **Yes** | Built from an accepted quotation, in one press |
| A tax invoice number series | **Yes** | Its own series, and the number locks once issued |
| Part payments and the balance | **Yes** | You record what arrived; the app works out the rest |
| Quotation and invoice as PDF | **Yes** | The browser's own "Print to PDF" |
| Reports for Excel or Sheets | **Yes** | Four CSV exports: the invoice register, the lines, the payments and a monthly summary |
| A date range on the reports | **Yes** | This month or this financial year, on the dashboard and in the exports |
| GST filing, e-invoicing, an IRN | **No** | Needs a licensed, paid GST Suvidha Provider |
| Buyer lists | **Partly** | A directory of 17 real public sources, plus a CSV importer |
| Buyer emails and phone numbers | **No** | No free and legal source gives these |
| De-duplication | **Yes** | Matched on GSTIN, email, phone or company name |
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

So the app does **not** invent buyer data. Instead it gives you:

1. A **Source Directory** on the Find Buyers page: 17 real public directories, each with a
   direct link, who runs it, what it holds, and one line of advice. Every link was opened
   and checked before it was written down.
2. A **CSV import**: paste or upload a list you already have. The file is read in your
   browser and never uploaded.
3. **De-duplication** on the way in, and a **Detail** score on every record — how many of
   the ten key fields are filled. (It is not a score of how good a buyer is.)

### Why there is no market price feed either

The pricing page needs to know what similar products sell for. We looked, and the answer
is the same shape as buyer discovery:

- **No free and legal API** returns current Indian trade prices. The data sits behind paid
  subscriptions (Agmarknet's own bulk feeds, commodity exchanges, paid market-research
  platforms), and none of them is free for a student project.
- **Published prices are usually asking prices**, not sale prices, and they go stale in
  weeks.
- The app's rules say **no paid services** and **no fictional data**. So we did not invent
  a feed and we did not ship a hardcoded "typical price" table, which would be worse than
  useless — it would look authoritative and be wrong.

Instead the pricing page asks **you** what you saw, keeps the source and the date with it,
tells you how old each price is, and marks anything over three months old. Averaging is
done **only between prices in the same unit**, because per-kg and per-piece are not the
same thing. The page says plainly that the app did not fetch these prices and cannot check
them.

### Why the PDF is the browser's own print window

A quotation has to leave the app as a PDF you can email. There were three ways to do it,
and we took the plainest one:

- **A PDF library** (jsPDF and friends) is a file the browser must download before it can
  make anything. On a slow connection, or offline, there is no PDF. It is also a
  dependency to keep updating.
- **Writing the PDF by hand** means building the file byte by byte. The rupee sign (₹) is
  not in the standard PDF fonts, so it would come out as a box or a question mark on every
  quotation — a wrong price on a real document.
- **The browser's print window** is already there, needs nothing downloaded, works
  offline, and draws the ₹ sign itself because the browser renders the page.

So the app has a **print stylesheet**: press *Print or save as PDF* and everything except
the quotation is hidden — no menu, no top bar, no buttons, no other pages. What comes out
is one clean A4 page. The same button prints the GST invoice, with the words **TAX
INVOICE** at the top instead of **QUOTATION**.

### Why the app will not guess the tax split

CGST + SGST or IGST depends on two states: yours, and where the goods are going. If either
is missing, the app cannot know which it is, and it says so. The page shows the taxable
value and **no tax rows at all**, and refuses to save the quotation. It does not quietly
assume IGST. Assuming would put a plausible-looking wrong number on a document you send to
a customer, which is worse than showing nothing.

### How a tax invoice is made

Open an **accepted** quotation and press **Make an invoice**. The buyer, the lines, the
HSN codes, the GST rates, the place of supply and your terms all come across — nothing is
typed twice. The invoice gets its own number from its own series and a due date 30 days
on. It also prints the quotation it came from, so the two can be put side by side.

One quotation cannot quietly become two invoices: if an invoice already exists for it, the
app says so and offers to open it. A **declined** quotation is refused outright.

The tax is not worked out a second time. The invoice calls the same `totals()` function the
quotation uses, so a quotation and the invoice made from it can never disagree — and if the
rule ever changes, it changes in one place.

### Why the invoice number locks, and the quotation number does not

A quotation is an offer. An invoice is a tax document your buyer claims input credit on,
and its number has to be unique and stay put. So the number is locked from the moment the
invoice is marked **Issued**: the box is greyed out, and a hand-edited number is ignored on
save. To undo an issued invoice, mark it **Cancelled** — the number stays used — and raise
a new one.

### How the app decides what is paid

You record each payment that actually arrives: date, amount, how it came, and a note. The
app adds them up and compares the total to the invoice, and that gives **Unpaid**, **Part
paid** or **Paid**, plus the balance. You never type the balance, so it cannot be wrong. A
payment of nothing, or one with letters in the amount, is dropped when the data is loaded,
because an empty payment would make the balance lie.

If more came in than the total, the balance reads zero and the extra is printed as
"Received above the total" — swallowing it silently would be wrong.

### How the dashboard adds up

The Dashboard answers three questions and adds nothing up twice. **Invoiced**, **Came in**
and **Still owed** are the same figures the Invoices page shows, read back from the invoices
and their payments every time the page is drawn. Only **Issued** invoices count: a draft has
not been sent, and a cancelled invoice is not owed.

**What came in** is payments as bars. A payment is counted on the day the money arrived, not
the day the invoice was raised, so a March invoice paid in May shows up in May. Under **All
time** the bars are the last six months and money that arrived earlier is named underneath,
so the total is never short; under a chosen range the bars are the months of that range, one
for a month and twelve for a financial year.

**What is still owed** splits the unpaid balance into not yet due, 1–30 days late, 31–60
days late, and over 60 days late. The four buckets always add up to the outstanding total.

**The date range** — All time, This month, This financial year, Last financial year — moves
what you billed and what came in, and the activity feed. It does not move what is owed,
because an invoice that was not paid last year is still not paid today. The line under the
tiles says so in words. The same row of buttons appears on the Invoices page, because it is
one choice and not two.

**Who to chase today** is one list, most overdue first: late invoices, then quotations that
have run out of time, then buyer follow-up dates that have arrived. On the same day a row
worth money comes before a row that is only a phone call. Tapping a row opens the invoice,
the quotation, or the buyer with the list already searched to them.

There is no "amount received" box anywhere on this page. If it is not on an invoice, it is
not on the dashboard.

### How the CSV exports are written

Four buttons under the invoice count write a file each: the **invoice register**, one row
per invoice; the **invoice lines**, one row per line so the HSN codes can be totalled on
their own; the **payments**, one row per payment received; and the **monthly summary**, one
row per month.

Three rules make the file usable in a spreadsheet:

1. **Money is a plain number.** `1180.00`, never `₹1,180.00`. Excel and Google Sheets add up
   a column of plain numbers; a rupee sign or a thousands comma turns the cell into text and
   the column refuses to total. The heading says what the column is.
2. **The file starts with a byte-order mark.** Without it, Excel on Windows reads the file
   in the old code page and the ₹ sign elsewhere in the app comes out as rubbish.
3. **Each table is filtered by the date that matters to it.** The register and the lines by
   the invoice date, the payments by the day the money arrived, the summary by the month.
   Filtering payments by the invoice date would hide money that arrived in April for a March
   invoice.

The export follows the search, the filter and the date range that are on screen. Filter to
**Overdue** and the file holds the overdue invoices. A **cancelled** invoice stays in the
register, because its number has been used — but it has no payment state and is never
counted as late. The range goes into the file name, so an export for the year and an export
for everything do not land on the same name.

**The monthly summary** carries, for each month: the invoices raised, the taxable value, the
CGST, the SGST, the IGST, the cess, the invoiced total, the money that came in, what is
still open on that month's billing, and how much of that is late. A financial year lists all
twelve months, empty ones included — a year with April missing looks like a mistake. A whole
year with nothing in it at all writes no file, and says why.

### How de-duplication works

A row is matched against what you already have, strongest proof first:

| Order | Matched on | How |
|---|---|---|
| 1 | GSTIN | Exact, after capitals and spaces are removed |
| 2 | Email | Lower case, whole address |
| 3 | Phone | The last ten digits, so `+91 98200 12345` = `09820012345` |
| 4 | Company name | After dropping `pvt`, `ltd`, `private`, `limited`, `llp` and punctuation |

Two rows inside one file that name the same company are **joined into one buyer** rather
than one being dropped, because a list often has a company twice — once with a phone
number and once with an email.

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

All 17 live in `js/sources.js` and are shown on the Find Buyers page. The main ones:

**Government**
- [APEDA Exporter Directory](https://apeda.gov.in/exporter-directory) — Ministry of Commerce.
  Registered agri and food exporters.
- [APEDA Farmer Connect](https://farmerconnect.apeda.gov.in) — business type, address, state.
- [DGFT](https://www.dgft.gov.in) — IEC holder records and import-export policy.
- [Government e-Marketplace (GeM)](https://gem.gov.in) — government buyers and sellers.
- [India Trade Portal](https://www.indiantradeportal.in) — which countries buy a product.
- [MSME / Udyam](https://udyamregistration.gov.in) — small business registration.

**Export promotion councils**
- [FIEO](https://fieo.org), [EEPC India](https://www.eepcindia.org),
  [TEXPROCIL](https://www.texprocil.org), [CHEMEXCIL](https://www.chemexcil.in),
  [Pharmexcil](https://www.pharmexcil.com), [GJEPC](https://www.gjepc.org),
  [MPEDA](https://www.mpeda.gov.in), [Spices Board](https://www.indianspices.com),
  [Council for Leather Exports](https://www.leatherindia.org)

**Checking a company**
- [GST portal — Search Taxpayer](https://services.gst.gov.in/services/searchtp)
- [ICEGATE — Indian Customs](https://www.icegate.gov.in)

**Not used:** the ULIP / DGFT exporter-importer API needs written authorisation, and the
Customs Importer Master page did not load when we checked it. Both are out of scope.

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
| PDF | Browser "Print to PDF" + a print stylesheet | Free, no library, and ₹ prints correctly |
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
  js/csv.js         read and write CSV files
  js/sources.js     the directory of public buyer sources
  js/buyers.js      buyer records, de-duplication, the Buyers page
  js/find.js        the Find Buyers page and the CSV importer
  js/pricing.js     selling price calculator, saved prices, market prices
  js/quote.js       quotation generator, the quotation list and editor
  js/doc.js         the shared printable document (quotation and invoice)
  js/invoice.js     GST invoice generator, payments, the balance
  js/dashboard.js   the dashboard: money in, money owed, who to chase
  js/period.js      the date range: this month, this financial year
  js/report.js      the four CSV exports and the file download
  data/hsn.js       the HSN code list (16,825 codes, no rates)
  tests/            checks that run outside the browser (see below)
  tools/            scripts that build the data files, and the demo video
  demo/             a seven-minute video tour of the app, and its script
  README.md
  PROGRESS.md
```

`demo/` holds one recorded walk through the whole app — the real pages being used,
with a caption bar explaining each step and a voice reading the same words. The voice
is a computer voice, made offline; `demo/index.html` says so, and says how to put a
human voice on it instead. It is a file to watch, not part of the app: the app itself
needs nothing from it. `demo/VIDEO-SCRIPT.md` has every line with the time it is said.

## 6. Limitations you should know

1. **Data lives in this browser only.** Clearing browser data erases it. The app will have
   Export and Import buttons so you can keep a backup file.
2. **One user, one device.** A shared company login needs a server, which the project rules
   do not allow.
3. **Not official e-invoicing.** We make a normal GST invoice. IRN generation, e-way bills and
   GST filing need a licensed GSP. The app will say this on the invoice screen.
4. **No market price feed, and no made-up prices.** You enter the prices you observe. The
   app stores the source and the date, shows how old each price is, marks anything over
   three months old, and sorts by the date you saw it. A comparison is only as good as
   what you wrote down — the app did not fetch those prices and cannot check them.
5. **GST rates change, and we do not ship them.** The free rate files are out of date, so
   the app asks you to confirm the rate yourself and stamps the date on it. Always check
   against the official GST portal before you bill a customer.
6. **HSN search uses the official wording.** The tariff says "Telephones for cellular
   networks", not "mobile phone". If a search finds nothing, try another word for the same
   thing, or search by the 4-digit heading.
7. **Buyer discovery is manual, and that is on purpose.** The app shows you where to look
   and imports what you bring back. It does not, and will not, invent a company, an email
   address or a phone number.
8. **"Verified" is your word, not ours.** The app never claims it checked a company. You
   tick the box after checking it yourself, and the record says when.
9. **An import never changes your pipeline.** Status, follow-up dates and the verified
   mark are your own work, so importing a file in "update" mode leaves them alone — it
   only fills in company details and adds history. This means a plain company list cannot
   move a buyer backwards, but it also means you cannot bulk-change statuses by importing
   a file. Change a status on the record, or ask for a bulk edit in a later phase.
10. **The due list is only as good as your dates.** A buyer with no follow-up date never
    appears in the due count, and a buyer marked Order Confirmed or Not Interested is
    treated as finished and drops off it. The app is a reminder list, not a calendar —
    it cannot send you anything.
11. **The price calculator is arithmetic, not advice.** It works out the price that
    follows from the numbers you type. It has no idea whether ₹160 is a price anyone will
    pay. The market prices you enter are the only reality check, and only you can judge
    them.
12. **"Profit" means two different things, and the app always shows both.** 25% on your
    cost and 25% of the selling price are not the same price. Every result shows the
    profit as a markup on your cost *and* as a margin on the selling price, so the two
    can never be confused.
13. **A quotation copies the buyer; it does not follow them.** The buyer's name, address
    and GSTIN are written onto the quotation when you save it. If you change the buyer's
    record later, the quotation you already sent still says what it said — which is what
    you want when a price is being argued about. The buyer's id is kept too, so the
    invoice made from the quotation can still find the record.
14. **The app will not guess the tax split.** If your own state is missing from Settings,
    or the place of supply is not chosen, the page shows no tax rows at all and refuses to
    save. It never quietly assumes IGST. A plausible-looking wrong number on a document you
    send a customer is worse than no number.
15. **The PDF is your browser's print window.** Press *Print or save as PDF*, then choose
    "Save as PDF" as the printer. Every browser words this a little differently, and on a
    phone the option is usually under "Share" or "Print". The app cannot make the file
    itself — that would need a library or a paid service.
16. **A quotation is not a tax invoice, and the app says so on the page.** It shows the tax
    so the buyer knows what they will pay, but it carries no invoice number series and it
    is not a document you can file GST with. The Invoices page makes the tax invoice.
17. **Your number series is yours to keep straight.** The app refuses to save two
    quotations, or two invoices, with the same number and offers the next free one, but it
    cannot know what you have written in a paper book or another system. If you already
    number documents elsewhere, set the starting number in Settings.
18. **The invoice number locks once it is Issued.** A tax invoice number, once used, cannot
    be given to a second invoice. So the box is greyed out from that moment, and the app
    ignores any hand-edited number on save. If an issued invoice must be undone, mark it
    **Cancelled** — the number stays used — and raise a new one. Deleting an issued invoice
    is possible, but the app warns you first, because a buyer may be holding a copy.
19. **"Paid" is worked out, never typed.** It comes from the payments you record against
    the invoice total, so the page cannot claim money that did not arrive. If more came in
    than the total, the balance reads zero and the extra is shown as "Received above the
    total". Recording a payment is your record of what arrived — the app cannot see your
    bank account and does not try to.
20. **A tax invoice is not an e-invoice.** No IRN is generated and no e-way bill is
    attached, because both need a licence from a paid GST Suvidha Provider. The app says
    this on the screen and on the printed page, and it never claims a compliance it cannot
    deliver. If your turnover puts you under e-invoicing rules, use your GSP's portal.
21. **The invoice does not file anything.** It makes a document. Filing GSTR-1, matching
    input credit and paying tax are all outside this app, and always will be.

## 7. The checks

None of this is needed to use the app. It is here so a change can be made without breaking
something quietly. From the `my-project/` folder:

```
node tests/logic.js             # 129 checks — the plain functions of phases 1 to 5
node tests/quote.js             # 108 checks — quotation dates, numbers and the tax sum
node tests/invoice.js           # 133 checks — invoice numbers, payments and the balance
node tests/dashboard.js         #  96 checks — what counts as money in and money owed
node tests/report.js            # 135 checks — the four CSV tables, read back
node tests/period.js            #  69 checks — the date ranges and the financial year
node tests/browser-invoices.js  #  50 checks — the real page in a real browser
node tests/browser-dashboard.js #  59 checks — the dashboard, tapped and read back
node tests/browser-report.js    #  61 checks — the export buttons, and the files they write
node tests/browser-period.js    #  58 checks — the range buttons, and the files they change
node tests/browser-widths.js    #  66 checks — no page slides sideways at 7 widths
node tests/pdf.js               #  31 checks — a real PDF, read back as text
```

**995 checks in total.** The last six need Playwright, and `tests/pdf.js` also needs
`pdftotext` and `pdfinfo` (poppler-utils). Set `QA_DIR` if Playwright is installed somewhere
other than `/tmp/qa`.

## 8. Cost

**Zero.** No paid API, no subscription, no server bill.
