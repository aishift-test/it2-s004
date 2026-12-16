# Progress

## Current phase

**Phase 10 is done.** There is now a date range — **All time**, **This month**, **This
financial year**, **Last financial year** — shown as one row of buttons on the dashboard and
on the Invoices page, because it is one choice and not two. The money-in bars, the two money
tiles and the activity feed follow it; what is owed and what is late do not, because an
invoice that was not paid last year is still not paid today. The exports follow it too, and
there is a fourth export: a **monthly summary**, one row per month.

## Roadmap

| Phase | What we build | Status |
|---|---|---|
| 0 | Plan, research data sources, agree the approach | Done |
| 1 | App shell: sidebar, pages, navigation, saved settings | **Done** |
| 2 | HSN and GST lookup, from the bundled official data file | **Done** |
| 3 | Buyer discovery: source directory, CSV import, de-duplication | **Done** |
| 4 | Buyer management (CRM): statuses, notes, follow-ups | **Done** |
| 5 | Market research and selling price calculator | **Done** |
| 6 | Quotation generator and PDF export | **Done** |
| 7 | GST invoice generator | **Done** |
| 8 | Dashboard: what came in, what is owed, who to chase | **Done** |
| 9 | CSV reports: the invoice register, the lines and the payments | **Done** |
| 10 | Date ranges and a monthly summary export | **Done** |
| 11 | The final polish: a nudge for a stale buyer, and a last pass over every page | Not started |

### Why phase 2 and 3 swapped places

Your plan had buyer discovery at phase 2. We moved HSN and GST lookup up instead.
Reason: the HSN and GST data is **real and free**, so phase 2 gives you something that
truly works. Buyer discovery needs a person to browse official sites, so it comes after
the lookup tool is done.

---

## Phase 1 — done

### Files added

| File | What it does |
|---|---|
| `index.html` | The shell: side menu, top bar, and one block per page |
| `css/app.css` | All the styling |
| `js/states.js` | The 38 Indian states and their GST state codes |
| `js/store.js` | Saves and loads everything in this browser |
| `js/ui.js` | Toasts, safe text, money format, and the tax-number checks |
| `js/settings.js` | The Settings page |
| `js/app.js` | Page switching and the side menu |

### What works

- Side menu with 8 pages. On a phone it slides in; on a wide screen it stays open.
- Page switching by address, so `#/settings` opens Settings directly.
- A bad address falls back to the Dashboard instead of breaking.
- Settings page: company, logo, address, contact, GSTIN, PAN, bank details,
  defaults and numbering.
- The logo is shrunk to 400 px before it is saved, so the app stays fast.
- **GSTIN is really checked**: 15 characters, correct shape, known state code, and the
  check digit is worked out and compared. PAN, IFSC, PIN code and email are checked too.
  Wrong numbers turn the field red and the save is refused.
- Tax numbers are forced to capital letters as you type.
- **Download a backup** and **Restore from a backup** buttons.
- **Erase everything** button, with a confirm box.
- Empty states on every page that is not built yet, each saying which phase it arrives in.
- A friendly message if the browser blocks saved data (private windows).

### How it was tested

Tested in a real browser at 320, 375, 390, 430, 768, 1000 and 1440 px.

- No sideways scrolling at any width.
- No console errors and no failed requests.
- Menu opens with the button, closes with Escape, with the X, and by tapping outside.
- Deep link `#/hsn` opens the right page. `#/nonsense` falls back to the Dashboard.
- A wrong GSTIN check digit is caught. The correct one is accepted.
- Settings survive a page reload.

### Decisions made in this phase

- **No server, no database.** Data is saved in the browser and can be exported to a file.
- **No paid API.** Everything is free and open source.
- **No invented buyer data.** Ever. If we cannot get a real record, the app says so.
- Plain JavaScript files, not modules, so the app also works when you open
  `index.html` straight from the folder, with no server.
- The HSN data file in phase 2 will be a `.js` file, not a `.json` file, for the same
  reason: browsers block `fetch()` on a local file.

---

## Phase 2 — done

### Files added

| File | What it does |
|---|---|
| `data/hsn.js` | The HSN code list: 16,825 codes and descriptions. 914 KB. Loaded only when the HSN page opens. |
| `js/gst.js` | The GST rate slabs, and the tax sum (CGST, SGST, IGST, cess). |
| `js/hsn.js` | The HSN & GST page: search, pick a code, confirm the rate, work out the tax. |
| `tools/build-hsn-data.py` | The script that builds `data/hsn.js` from the source list. |

`index.html` gained the HSN page (three steps) and `css/app.css` gained the styles
for the result list, the chosen-code box and the tax table.

### What works

- **Search by code.** Type `1006` and you get the code and everything under it.
- **Search by product name.** Type `cement` or `cotton shirts`. Matches are ranked,
  and rare words count for more than common ones, so "cotton shirts" does not return
  cotton seed oil.
- Results are grouped under their 4-digit heading, so the list is easy to scan.
- Arrow keys and Enter move through the list; clicking works too.
- The chosen code shows its description and whether it is a heading, a sub-heading
  or a code.
- **The rate is confirmed by you, not guessed by the app.** You pick from the official
  slab list (Nil, 0.25%, 1.5%, 3%, 5%, 12%, 18%, 40%), the app explains that slab, and
  the confirmation is stamped with the date.
- **The tax sum.** Enter an amount and a place of supply. Same state gives CGST + SGST.
  A different state gives IGST. Compensation cess is optional. The invoice total is
  worked out. If your own state is not set, the app says so instead of guessing.

### The one big decision: no GST rates are shipped

The plan said "bundled official data file with rates". We checked two free datasets
against the real rules and **both are out of date**:

| Product | Dataset says | Correct since 22 Sep 2025 |
|---|---|---|
| Cement | 28% | 18% |
| Medicines | 12% | 5% |
| Rice | 0% | 5% |
| Tobacco | 28% | 40% |

The rates changed on 22 September 2025. The free files still hold the old schedule.
Shipping them would have put wrong tax numbers on real invoices.

So `data/hsn.js` holds **codes and descriptions only**, and the app asks you to confirm
the rate from the official slab list. Your instruction was "never assume or invent GST
rates" — this is that rule, built into the code. The page says so at the top, and the
"About this data" box says the file holds no rates on purpose.

### How it was tested

- Real browser at 320, 375, 390, 430, 768, 1000 and 1440 px: no sideways scrolling,
  no console errors, no failed requests.
- Tax maths checked by hand:
  ₹1,00,000 at 5% within one state → CGST ₹2,500 + SGST ₹2,500 = **₹1,05,000**.
  ₹1,00,000 at 5% to another state → IGST ₹5,000 = **₹1,05,000**.
  Add 12% cess → total tax ₹17,000, invoice **₹1,17,000**.
- Place of supply follows your own state from Settings. Change it and the split changes
  from CGST + SGST to IGST.
- Search quality measured with a 30-case test: the right answer was first 12 times,
  in the top 5 17 times, in the top 10 21 times.
- Code search, no-results message and the "confirm rate" stamp all checked.

### Honest limits of the search

The official wording is old-fashioned. "Mobile phone" is filed as "Telephones for
cellular networks or other wireless networks", so searching "mobile phone" will not
find it. The page tells you this and suggests trying another word. A 4-digit heading
search is usually the quickest way in.

---

## Phase 3 — done

### Files added

| File | What it does |
|---|---|
| `js/csv.js` | Reads and writes CSV files, the plain table format Excel saves. |
| `js/sources.js` | The directory of real, free, public places to look for buyers. |
| `js/buyers.js` | The buyer record, duplicate detection, and the Buyers page. |
| `js/find.js` | The Find Buyers page: the directory and the CSV importer. |

`index.html` gained the two pages, and `css/app.css` gained the styles for the source
cards, the column-mapping table, the badges and the buyer records.

### The rule we built to

**The app never invents a buyer.** There is no button that makes companies appear.
No free and legal service hands out buyer names, emails and phone numbers in bulk —
we checked, and the ones that claim to are scraping or selling stale data. So instead
of faking it, the app gives you two honest things.

### What works — the Find Buyers page

- **17 real directories**, in three groups: government, export promotion councils, and
  checking a company. Every link was opened and checked before it was written down.
  Each one says who runs it, what it holds, and one line of advice.
  - One link we first wrote down, FIEO, was wrong (`fiieo.in` no longer exists).
    The correct address is `fieo.org`. That is why we check.
  - The groups fold away, so the page is not a wall of cards.
- **Import a CSV.** Paste a list, or choose a file. The file is read inside the browser;
  nothing is uploaded.
  - The app reads the column names and guesses where each one goes. You can correct
    any column, or tell it to ignore one.
  - It handles the awkward parts of CSV: commas inside a cell, quote marks, line breaks,
    a hidden mark at the start of an Excel file, and semicolon or tab separators.
  - Tell it your file has no heading row and it names the columns for you.

### What works — de-duplication

The app works out whether a row is a buyer you already have. The strongest proof wins:
**GSTIN, then email, then phone, then company name.**

- Company names are compared after dropping the legal words, so
  "Sharma Textiles Pvt Ltd" and "SHARMA TEXTILES PRIVATE LIMITED" are the same firm.
- Phone numbers are compared on the last ten digits, so `+91 98200 12345`,
  `09820012345` and `9820012345` are the same number.
- Before importing you see: how many rows were read, how many are new, how many you
  already have, and how many rows in the file were the same company as another row.
- **Rows inside one file that name the same company are joined together**, not thrown
  away. A list often has a company twice, once with a phone number and once with an
  email. Those two rows become one buyer with both.
- You choose what happens to a buyer you already have: **skip it**, or **update it**
  — fill in only the empty fields. A blank never wipes something you already saved.

### What works — the Buyers page

- Add a buyer by hand, or edit one you already have.
- Email and GSTIN are really checked. A wrong GSTIN check digit is refused.
- Adding a buyer you already have gives a warning instead of a second copy.
- **Verified** is a promise you make, not one the app makes. You tick it after checking
  the company yourself. The badge says "Verified" or "Not verified".
- **Detail 7/10** is not a score of how good a buyer is. It is how many of the ten key
  fields are filled. A record with no email and no phone is hard to use, and the number
  says so.
- Search, filter (all / verified / not verified) and sort (newest, company, city, most detail).
- **Export CSV** — the rows you can see, ready for Excel. It opens with the right
  characters for Indian text.
- Each record shows where it came from and when, with the source as a clickable link.

### How it was tested

- **43 logic tests** on the CSV reader and the duplicate finder, run outside the browser:
  quoted commas, escaped quotes, line breaks inside a cell, Windows line endings, a
  hidden Excel mark, semicolon and tab files, the company-name rules, the phone rules,
  and the joining of rows inside one file.
- **In a real browser:** importing from a paste, importing from a file, correcting a
  column, a file with no heading row, skip mode, update mode, adding by hand, every
  validation message, editing, the verified toggle, search, all three filters, all four
  sorts, the CSV export, and deleting.
- **At 320, 375, 390, 430, 768, 1000 and 1440 px** on both new pages: no sideways
  scrolling of the page, no console errors, no failed requests.
- All 8 pages re-checked after the change, so Phase 1 and Phase 2 still work.
- The dashboard tiles update when buyers are added.

### Bugs found and fixed while testing

1. The email and GSTIN checks were written as if they returned true or false. They
   return `{ ok: true }` or `{ ok: false, why: "…" }`, so **a bad email was being
   saved**. Fixed, and the real reason is now shown to you.
2. A company listed twice in one file lost its second row's phone number. Fixed by
   joining the two rows.
3. Choosing "update it" did nothing, because the app read the first radio button
   instead of the one you picked. Fixed.
4. The website column was imported and saved but never shown on the record. Fixed.
5. The "first row holds the column names" tick box was hidden inside a card that only
   appears after you read the file. It now sits next to the paste box, where you need it.
6. A failed HSN data load was remembered forever, so trying again never worked. It now
   really does try again.

---

## Phase 4 — done

### Files changed

| File | What changed |
|---|---|
| `js/buyers.js` | Statuses, follow-up dates, the dated note history, the pipeline count, the new filters and sorts, and a wider CSV export. |
| `index.html` | The Buyers page gained the pipeline strip, a status filter, two more sorts, and a status box, a follow-up date box and a note box on every record. |
| `css/app.css` | Colours for the seven statuses, the due badges, the pipeline strip and the history list. |
| `js/find.js` | No new code, but it now fills status, follow-up and verified from a file too. |

No new files. This phase is all in the buyer record you already had.

### What works

- **Seven statuses** on every buyer: New Lead, Contacted, Interested, Quotation Sent,
  Negotiation, Order Confirmed, Not Interested. Each one has its own colour, so the list
  can be read at a glance.
- **The pipeline strip** at the top of the Buyers page counts how many buyers sit in each
  status. Tap one to see only those buyers. Tap "All" to come back.
- **A follow-up date** on each buyer. The app turns it into words: "2 days overdue",
  "Follow up today", "Follow up tomorrow", "Follow up in 17 days". Overdue is red,
  today is amber, later is blue.
- **A count of who is due.** The "Follow-up due" pill counts everyone whose date has
  arrived or passed. Tap it and you get exactly that list — your to-do list for the day.
- **Notes with a date.** Type what was said, press Enter or the button, and the note is
  saved with today's date. The history shows newest first. A note can be removed with
  the small ×.
- **Filter by status**, and sort by status or by follow-up date, as well as the sorts
  you already had.
- Closed buyers drop off the due list. Once a buyer is **Order Confirmed** or
  **Not Interested**, they stop counting as due — the deal is over, one way or the other.
- **The export is wider.** It now carries Verified, Status, Follow-up date and the whole
  history, so a file you export can be read back in.

### One rule worth knowing

**An import never drags a buyer back down the pipeline.** When you import a file in
"update" mode, the app fills in company details and adds history, but it leaves your
status, your follow-up dates and your verified marks exactly as they are. Those are your
own work, and a list of company names should not be able to undo them. The import card
says so on screen. On a *new* buyer, status, follow-up and verified are read from the
file if the columns are there — that is what makes a backup restore work.

### How it was tested

- **64 logic tests** on the dates, statuses and history, run outside the browser:
  "3 Dec 2026" formatting, whole-day differences, a bad date counting as no date at all,
  each of the seven statuses, the pipeline count, the due count, reading a status in any
  case, reading a date written day-first, and a full export-then-import round trip.
- **43 earlier logic tests** on CSV and duplicates still pass.
- **In a real browser:** changing a status, setting a follow-up date, adding a note by
  button and by Enter, the empty-note warning, the pipeline filter, the status dropdown
  filter, the due filter, every sort, removing a note, the export, and everything still
  being there after a reload.
- **A round trip through a file:** a buyer with a status, a follow-up date, a verified
  mark, notes holding commas and quote marks, and two history entries was exported,
  the saved data was wiped, and the file was imported again. Everything came back.
- **At 320, 375, 390, 430, 768, 1000 and 1440 px:** no sideways scrolling on any of the
  8 pages. Screenshots checked by eye at desktop and phone width.
- All 8 pages re-checked, so Phases 1 to 3 still work.

### Bugs found and fixed while testing

1. The due badge was shown twice on a record — once at the top, once beside the date
   box. Removed the second one.
2. **A file the app exported could not be read back in.** Verified, Status and
   Follow-up date were written out but had no matching column on the way in, so all
   three were dropped. Fixed, and the round-trip test above now guards it.
3. **An impossible date was being accepted.** JavaScript quietly turns 31 February into
   3 March, so a typed or imported date that does not exist was stored and then shown as
   a different day. The app now reads the date back and checks it is the one asked for.
   A date that does not exist counts as no date at all.
4. On a phone the "Add note" button was a small target on its own line. It now grows to
   the full width when it wraps.

---

## Phase 5 — done

### Files changed

| File | What changed |
|---|---|
| `js/pricing.js` | New. The price sum, the page, your saved price list, and market prices you have seen. |
| `index.html` | The Market & Pricing page was an empty placeholder. It now has three steps and two lists. |
| `css/app.css` | Styles for the profit-basis choice, the save row and the comparison box. |
| `js/store.js` | A new saved list for market prices. |
| `js/ui.js` | The date helpers moved here, so the buyers page and this page share one copy. |
| `js/buyers.js` | Uses the shared date helpers. No behaviour change. |
| `js/app.js` | Refreshes the pricing page when settings or data change. |

### What works

**Step 1 — what one unit costs you.** What you pay for a unit, packing, transport, and
anything else, all per unit. They add up to your landed cost. You can also give the unit
you sell in (per piece, per kg) and how many units are in the order.

**Step 2 — what to charge.** The fee a platform or agent takes, the profit you want, the
rounding, and the GST rate you choose from the official list.

**Step 3 — your price.** A table that adds up:

```
What one unit costs you          ₹115.00
Platform or agent fee @10%       − ₹16.00
Your profit                      ₹29.00
Your price, before tax           ₹160.00
GST @18%                         + ₹28.80
What the customer pays           ₹188.80
```

Then the totals for the whole order, and two things worth knowing:

- **Rounding always goes up.** Rounding down would quietly eat your profit. The app says
  how much rounding added.
- **The same profit is shown both ways.** "25% on your cost" and "18.13% of the selling
  price" are the same ₹29, but they are not the same number, and people mix them up
  constantly. The app never shows only one.

**You can also work backwards.** Choose "Check a price I already have in mind", type the
price, and the app tells you what profit it leaves. If that is a loss, it says so.

**Your saved prices.** Save a price with a name and an HSN code. Load one back into the
calculator later and change one number. Delete ones you no longer use.

**Prices you have seen in the market.** Write down a price, the unit, where you saw it and
the date. The app:

- shows how old each price is — "Seen today", "Seen 5 days ago", "Seen about 6 months ago";
- **marks anything over three months old** and tells you to check it again;
- **sorts by the date you saw it**, newest first, so a stale price cannot sit at the top
  looking current;
- compares your price with the ones you saved **in the same unit only**. Per kg and per
  piece are not the same thing, so averaging them would be a made-up number. The app says
  how many prices it left out and why.

### The rule we built to

**The app does not fetch market prices and never invents one.** There is no free and legal
price feed for Indian trade goods. So the page asks you what you saw, keeps the source and
the date with it, and says plainly that a comparison is only as good as what you wrote
down. Your instruction was "never generate fictional buyer information" and "do not use
hardcoded or fictional data" — this is those rules, built into the page.

The GST rate is the same rule as Phase 2: **you** choose it from the official slab list.
The app does not pick one for you, and the page says GST is added on top of your price and
is not your money.

### How it was tested

- **83 logic tests** on the price sum, run outside the browser. Every one of them checks
  that `price − fee − cost = profit` and `price + GST = what the customer pays`, so the
  rows on screen can never disagree with each other.
  - Markup on cost: ₹100 cost + 25% = **₹125**.
  - Margin on price: ₹100 cost ÷ (1 − 20%) = **₹125** — the same price, a different sum.
  - Platform fee: ₹100 cost, 25% markup, 10% fee → price **₹138.89**, fee ₹13.89, profit
    still exactly ₹25.
  - Fee **and** margin together: 10% + 15% → **₹133.33**, and the margin is still the 15%
    that was asked for.
  - GST is added on top and **does not change your profit**.
  - Rounding: ₹143.75 up to the next ₹10 is ₹150, which is ₹6.25 more profit. Checked
    across all five steps that rounding never rounds down.
  - Refused, with a reason: no cost, a 100% fee, a fee and margin that add to 100% or more.
  - A loss is worked out and shown, not hidden.
  - Letters in a number box, and negative numbers, are ignored rather than turning into NaN.
- **In a real browser:** the whole calculation changing as you type, both profit bases,
  switching to check mode and back, saving a price, saving with no name, loading one back,
  deleting one, adding a market price with the button and with Enter, every refusal
  message, and everything still there after a reload.
- **The date guard, twice over:** the browser's own date box refuses 30 February, and the
  shared date reader refuses it too, so a bad date cannot get in by any route.
- **Market ordering:** four prices added out of order come back newest-first, with the
  undated one last.
- **At 320, 375, 390, 430, 768, 1000 and 1440 px:** all 8 pages, no sideways scrolling,
  no console errors. Screenshots checked by eye at desktop and phone width.
- All 8 pages re-checked, so Phases 1 to 4 still work.

### Bugs found and fixed while testing

1. In "check a price" mode the page still said "you asked for 25% as a markup on your
   cost", when you had not asked for any profit. It now says what the price you typed
   leaves you.
2. **Prices in a different unit were quietly left out of the average.** With two per-piece
   prices and one per-kg price, the average used only the two and said nothing about the
   third. The app now says how many prices it left out and why.
3. The market list was in the order you typed the prices in, so a price you wrote down six
   months ago could sit at the top looking current. It now sorts by the date you saw it.

---

## Phase 6 — done

### Files added or changed

| File | What changed |
|---|---|
| `js/quote.js` | New. The quotation record, the tax sum, the list, the editor, the printable document and the PDF button. |
| `index.html` | The Quotations page was an empty placeholder. It now has three views — the list, the editor and the document — and the page is in three steps. |
| `css/app.css` | Styles for the product lines and the whole document, plus a **print stylesheet** that hides everything except the quotation. |
| `js/app.js` | Refreshes the quotations page when settings or data change. |
| `js/ui.js` | Nothing new in this phase, but the amount-in-words and date helpers added for it are used here. |

### What works

**The list.** Every quotation you have made, newest first, with its number, its buyer,
the total, the status and how long the price still holds. Search by number, buyer or
product. Filter by status, or by "ran out". A quotation whose "price holds until" date
has passed is marked **Ran out** and says how many days ago.

**Step 1 — who it is for.** Pick a saved buyer and the boxes fill in: company, contact,
email, phone, address, PIN code and GSTIN. You can type over any of it. The buyer's state
is read from the first two digits of their GSTIN, and that sets the place of supply, which
decides CGST + SGST or IGST.

**Step 2 — what you are selling.** Add a line from your saved price list and it brings its
own HSN code, unit and **GST rate** with it, so the rate on the quotation is the rate the
price was worked out at. Add as many lines as you like. **Each line carries its own rate**,
because different products have different rates, and each line is taxed on its own before
the lines are added up.

**Step 3 — number, dates and terms.** A quotation number, a date, a "price holds until"
date (15 days by default), the place of supply, and your delivery and payment terms from
Settings. Underneath, the tax adds up live as you type, with the total in words —
"Rupees Seven Thousand Thirty Only".

**The document.** Press **Save and preview** and you get the quotation as it will print:
your company block, the buyer block, the place of supply, the line table, the tax split,
the total in words, the terms, a signature line, and a plain line saying it is a quotation
and not a tax invoice.

**The PDF.** Press **Print or save as PDF** and your own browser opens its print window.
Choose "Save as PDF" as the printer. That is the whole thing — free, no library, no
upload, and the ₹ sign prints correctly because the browser draws the page itself.

**Where it stands.** Draft, Sent, Accepted or Declined. That is your own record; the app
never changes it by itself.

### Four decisions worth knowing

1. **The buyer is copied onto the quotation, not linked to it.** If you rename a buyer or
   move them to another city next month, a quotation you already sent still says what it
   said. That matters when a price is being argued about. The buyer's id is kept as well,
   so Phase 7 can still find the record.
2. **Two quotations can never share a number.** If the number you typed is already used,
   the app saves under the next free one and tells you which.
3. **The app will not guess the tax split.** If your own state is not set in Settings, or
   the place of supply is not chosen, the page shows the taxable value and **no tax rows at
   all** — no CGST, no IGST, no total that pretends to include tax — and says what is
   missing. The quotation cannot be saved until it is known. Quietly assuming IGST would
   have been the easy thing to do, and it would have been wrong.
4. **The PDF is the browser's print window, not a PDF library.** A library would mean
   either a paid service or a file downloaded from the internet every time, and a
   hand-written PDF would garble the ₹ sign, which is not in the standard PDF fonts.

### How it was tested

- **108 logic tests** on the quotation itself, run outside the browser: adding days across
  month ends, a leap year and a year end; an impossible date counting as no date; the
  number padding and the next-free-number search (including a gap in the middle); the tax
  sum for one line, for two lines at different rates, with cess, with a fractional
  quantity and at 0%; the buyer's state read from a GSTIN; expiry; and a full round trip
  through save-and-reload.
  - 25 × ₹160 at 18% to another state → taxable ₹4,000, IGST ₹720, total **₹4,720**.
  - 40 × ₹55 at 5% on the same quotation → ₹2,200 + ₹110. Together: taxable ₹6,200,
    IGST ₹830, total **₹7,030**.
  - Within one state the same ₹1,600 becomes CGST ₹144 + SGST ₹144.
  - **No seller state and no place of supply → no tax at all, and `total` equals the
    taxable value**, so a missing state can never turn into a wrong IGST figure.
- **111 browser tests** on the whole page: the empty list, opening the editor, picking a
  buyer and a price, a second line at a different rate, saving, the document, the number
  clash, every refusal, editing an old quotation, statuses, the expiry badge, both filters,
  search, deleting, the dashboard tile, and the print view.
- **44 more browser tests** at 320, 375, 390, 430, 768, 1000 and 1440 px: no sideways
  scrolling in the list, the editor or the document, with a long product name and a long
  note; no tap target under 32 px; and a fresh install with nothing set up at all.
- **The printed page checked as a real PDF.** The document comes out as **one A4 page**,
  with the ₹ sign, the words and the signature line all correct, and the menu, the top bar,
  the buttons and the other pages left out.
- The earlier **93 logic tests** on Phases 1 to 5 still pass.

### Bugs found and fixed while testing

1. **The Quotations page never opened at all.** The module was registered as `App.quote`
   while the page is called `quotes`, so the app never called its start-up code. The page
   was blank and nothing on it worked. The browser test caught it on the first run.
2. **Changing the place of supply did not change the tax.** The CGST + SGST / IGST split
   only caught up when you next touched another box. It now redraws the moment the place
   of supply changes.

---

## Phase 7 — done

### Files added or changed

| File | What changed |
|---|---|
| `js/invoice.js` | New. The invoice record, the payment record, the list, the editor, the document and the PDF button. |
| `js/doc.js` | New. The shared printable document. A quotation and a tax invoice are the same shape, so there is **one** builder and both pages use it. A change to the layout cannot fix one page and break the other. |
| `js/quote.js` | The quotation document now goes through `js/doc.js`, and the quotation view has a **Make an invoice** button. |
| `index.html` | The Invoices page was an empty placeholder. It now has three views, a three-step editor, and a payment section. |
| `css/app.css` | Styles for the cancelled and warning banners, the payments list and the payment rows, plus a print rule so an ordinary invoice stays on one sheet. |
| `js/ui.js` | The "next free number" search moved here, so quotations and invoices share one rule. Also found and fixed a wrong GSTIN example in an error message. |
| `js/app.js` | The money tiles on the dashboard are now worked out from the invoices themselves. Pages with more than one view open on their list every time. |

### What works

**Making an invoice.** Open an **accepted** quotation and press **Make an invoice**. The
buyer, the lines, the HSN codes, the GST rates, the place of supply and your terms all come
across. Nothing is typed twice. The invoice gets its own number from its own series
(`INV-001`, `INV-002`, …), today's date, and a due date 30 days on that you can change.

**The tax invoice document.** Your company block, the buyer's block, the place of supply,
the line table with an HSN code on every line, the CGST + SGST or IGST split, the total in
words, the terms, a signature line, and the words **TAX INVOICE** at the top. It also
prints the quotation it came from, so the buyer can put the two side by side.

**Money received.** Record each payment that actually arrives — date, amount, how it came,
and a note. The app then shows **Unpaid**, **Part paid** or **Paid**, and the balance, on
the page, in the list and on the printed document. The payments appear on the document
under the amount in words, so a part payment is visible on the paper too.

**The number is fixed once issued.** While an invoice is a **Draft** you can change
anything. Mark it **Issued** when it goes to the buyer, and from then on the number is
locked — the box is greyed out, and even a hand-edited box is ignored on save. If it must
be undone, mark it **Cancelled** and raise a new one: the cancelled number stays used, so
it can never be given to a second invoice. That is how a tax invoice number is meant to
work.

**The list.** Every invoice with its number, buyer, total, status and payment state.
Search by number, buyer, product or the quotation it came from. Filter by status, by
"still owed", or by "overdue".

**The PDF.** The same free route: your browser's print window, then "Save as PDF".

### Five decisions worth knowing

1. **"Paid" is never typed.** It is worked out from the payments you record, against the
   invoice total. So the page can never claim money that did not arrive. A payment of
   nothing, or one with letters in the amount, is dropped when the data is loaded.
2. **The tax maths is not written a second time.** The invoice calls the same `totals()`
   function the quotation uses. A quotation and the invoice made from it can therefore
   never disagree about the tax, and if the rule changes it changes in one place.
3. **The invoice number is locked, the quotation number is not.** A quotation is an offer;
   an invoice is a tax document the buyer claims input credit on.
4. **An overpayment is shown, not hidden.** If more came in than the total, the balance
   reads zero and the extra is printed as "Received above the total". Silently swallowing
   it would have been wrong.
5. **It says plainly that it is not e-invoicing.** No IRN is generated and no e-way bill is
   attached, because both need a paid licence. The screen and the printed page both say so.
   The app never claims a compliance it cannot deliver.

### How it was tested

- **133 logic tests** on the invoice itself: its own number series and the next-free-number
  search; a quotation carried across field by field; the tax sum for one state, two states,
  and no place of supply at all; part payments, full payment, an overpayment, a one-paise
  shortfall and a junk amount; overdue and not-overdue; the number lock; the money summary;
  and the printed document, including that **no tax row is printed when the tax is not
  known**.
- **50 browser tests** driving the real page: a quotation becomes an invoice, the number
  reads `INV-001`, the document says TAX INVOICE and carries the buyer's GSTIN, the
  inter-state split is IGST with no CGST row, the payment box is hidden on a draft, the
  number box is locked once issued **and a hand-edited box is ignored on save**, a part
  payment of ₹500 leaves ₹1,388 due, filling the balance reads "paid in full", the list and
  the dashboard follow, a second invoice gets `INV-002`, the same quotation cannot become
  two invoices, a declined quotation is refused, and with no seller state **no tax row is
  printed at all**.
- **66 browser tests** at 320, 375, 390, 430, 768, 1000 and 1440 px: no sideways scrolling
  on any of the eight pages, in either editor, in either document, or with the side menu
  open.
- **31 checks on a real PDF**, made headlessly and read back with `pdftotext`: the invoice
  and the quotation each come out as **one A4 page**, with the ₹ sign, the HSN code, the
  buyer's GSTIN, the IGST row, the amount in words, the amount received, the balance due
  and the signature line all correct — and with the menu, the top bar and the buttons left
  out.
- The earlier **237 logic tests** on Phases 1 to 6 still pass.

### Bugs found and fixed while testing

1. **The payments summary was being written into the payment note box.** Two different
   things on the invoice page shared one variable name, so the sentence "This invoice is
   still a draft" appeared inside a text box instead of beside it. Caught by the browser
   test.
2. **The signature block fell onto a second page.** A one-page invoice came out as two
   pages, with only the last line of small print on page 2. The print stylesheet now
   tightens the gaps, and a test reads the page count back out of the PDF.
3. **The app's own GSTIN example was rejected by the app.** The placeholder
   `24AAAAA0000A1Z5` shown as an example in three places fails the app's own check-digit
   test; the correct one is `24AAAAA0000A1Z8`. Found by working the checksum out by hand.
4. **Coming back to a page showed the last document, not the list.** Tapping "Quotations"
   in the menu could drop you back on a document you had opened ten minutes earlier. Pages
   with more than one view now open on their list every time.

---

## Phase 8 — done

### Files added or changed

| File | What changed |
|---|---|
| `js/dashboard.js` | New. The whole page: the tiles, the month bars, the age buckets, the chase list, the buyer stages and the activity feed. |
| `index.html` | The Dashboard page was four tiles and a welcome note. It now has a first-run to-do list and five working cards. |
| `css/app.css` | Styles for the month bars, the age buckets, the chase rows and the activity feed. The bars stand up on a wide screen and lie down on a phone. |
| `js/app.js` | The dashboard draws itself now, so the tiles moved out of the shell. The shell only asks it to redraw when something changes. |
| `js/invoice.js` | New `openId(id)`, so another page can open one invoice. |
| `js/quote.js` | New `openId(id)`, and the page can now be asked to open one quotation. |
| `js/buyers.js` | New `focus(text, status)`, so another page can open the buyer list already searched or filtered. |

### What works

**The tiles.** Invoiced, Came in, Still owed and Overdue, each with a count beside it.
They are worked out from the invoices every time the page is drawn, so recording a payment
changes them straight away.

**What came in.** Six months of payments as bars, tallest month first, with the amount on
each bar and the six-month total underneath. A payment counts on the day the money arrived,
not the day the invoice was raised — so a March invoice paid in May shows up in May.

**What is still owed.** Four buckets: not yet due, 1–30 days late, 31–60 days late, over 60
days late. Each shows the money and how many invoices are in it. A bucket with nothing in it
is left plain; a red box reading ₹0.00 would look like an alarm going off.

**Who to chase today.** One list, most overdue first: late invoices, then quotations that
have run out of time, then follow-up dates that have arrived. On the same day, a row worth
money comes before a row that is only a phone call. Tap a row and it opens — the invoice,
the quotation, or the buyer with the list already searched to them.

**Where your buyers stand** and **Recent activity.** The stage strip works like the one on
the Buyers page and filters when tapped. The activity feed is built from dates that are
already on your records, so there is no second log to keep up to date.

### Four decisions worth knowing

1. **Only issued invoices count as money.** A draft has not been sent, so it is not billed.
   A cancelled invoice is not owed. Both are left out of every figure on the page, and the
   draft count is shown in words instead of being hidden.
2. **Nothing on this page is typed in twice.** There is no "monthly target" box and no
   "amount received" box to fill in. Every number is read back from the invoices, the
   payments, the quotations and the buyer notes.
3. **A payment is counted once, on its own date.** The bars come from the payment dates, not
   the invoice dates. Money that arrived before the six months shown is still counted in the
   total under the bars, so the total is never wrong — only the bars are windowed.
4. **The bars change shape, not meaning.** On a wide screen they stand up; on a phone they
   lie down as a label, a bar and an amount on one line. The share of the tallest bar is
   worked out once in JavaScript and handed to the stylesheet, so both shapes come from one
   number.

### How it was tested

- `node tests/dashboard.js` — **52 checks**. Which invoices count and which do not, the
  bucket boundaries, a payment older than the six months shown, the order of the chase list,
  and the activity feed. Every bucket is checked to add up to the outstanding total.
- `node tests/browser-dashboard.js` — **59 checks** in a real browser. A fresh install sees
  the to-do list and no empty boxes. With records loaded, the tiles read ₹4,720.00 invoiced,
  ₹1,560.00 in, ₹3,160.00 owed and ₹1,980.00 overdue. Tapping the first chase row opens
  INV-003; tapping a follow-up row lands on the Buyers page with that buyer already in the
  search box. Also checks that the bars lie down on a 390 px phone and that nothing slides
  sideways.
- The earlier **370 logic tests** and the three earlier browser suites still pass, at
  **628 checks in total**.

### Bugs found and fixed while testing

1. **Tapping a chase row filtered the buyer list but never went there.** `focus()` set the
   search box and the filter, then stopped. The browser test caught it: the Buyers page was
   still hidden. It now navigates as well.
2. **The buyer filter showed "All buyers" while the list was filtered.** Asking for one
   buyer before the Buyers page had ever been opened set the filter in memory, but the
   dropdown had no way to know. The controls now start from whatever was asked for.
3. **The month amounts were cut off on a phone.** Six columns of rupee amounts do not fit in
   390 px, so the last bar read "₹1,3…". The bars lie down on a narrow screen instead.
4. **The dashboard test asserted a tile label that had been renamed.** An older browser test
   looked for "Still to come in", which became "Still owed". The test was updated, not the
   label.

---

## Phase 9 — done

### Files added or changed

| File | What changed |
|---|---|
| `js/report.js` | New. The three CSV tables and the file download. |
| `js/invoice.js` | Three export buttons under the invoice count, and the message that says how many rows were written. |
| `index.html` | The export row in the invoice list, and the new script. |
| `css/app.css` | The export row: a labelled strip of three small buttons. |

### What works

Three buttons sit under the invoice count: **Invoices**, **Invoice lines** and **Payments**.
Each one writes a CSV file and the browser saves it. Excel and Google Sheets open a CSV
without being asked twice.

**Invoices** — one row per invoice: the number, the dates, the status, the buyer and their
GSTIN, the place of supply, the tax split, the total, what came in, the balance, the payment
state, and how many days late it is.

**Invoice lines** — one row per line, so the HSN codes can be totalled on their own. Each
row carries the product, the HSN, the unit, the quantity, the rate, the taxable value, the
GST rate and the tax on that line.

**Payments** — one row per payment received: which invoice it belongs to, when it arrived,
how much, how it came and the note.

### Four decisions worth knowing

1. **Money is written as a plain number.** `1180.00`, never `₹1,180.00`. A spreadsheet adds
   up a column of plain numbers; a rupee sign or a thousands comma turns the cell into text
   and the column then refuses to total. The heading says what the column is, so nothing is
   lost. The tests check for both the sign and the comma.
2. **The file starts with a byte-order mark.** Without it, Excel on Windows reads the file
   in the old code page and the ₹ sign comes out as rubbish. The mark is invisible in the
   spreadsheet.
3. **The export follows what is on screen.** Filter to **Overdue** and the file holds the
   overdue invoices. Search for a buyer and the file holds that buyer. What you can see is
   what you get, and the message afterwards says so.
4. **A cancelled invoice is in the register, but it is not money.** It is a real document
   with a number that has been used, so it belongs in the list. But it has no payment state
   and it is never counted as late — "Unpaid" beside a cancelled invoice would look like
   money you are owed.

### How it was tested

- `node tests/report.js` — **77 checks**. The headings, the column count, the tax landing in
  the right column for a one-state and a two-state invoice, the day counts, and the four
  kinds of invoice that must not be called late. Every table is written out and read back
  through the app's own CSV reader, and the result must be identical — including a company
  name with a comma and a quote mark in it, and a note with a line break.
- `node tests/browser-report.js` — **61 checks** in a real browser. It presses each button,
  catches the file the browser saves, and reads it back. It checks the file name, the
  byte-order mark, that no cell holds a ₹ or a thousands comma, that filtering to Overdue
  writes only the two late invoices, and that searching for a buyer narrows the file too.
  It also checks that an empty result says so instead of writing a file with only headings.
- The earlier suites still pass: **766 checks in total**.

### Bugs found and fixed while testing

1. **The first version of the test expected the wrong number.** It asked for ₹560.00 of IGST
   on an invoice whose IGST is ₹60.00 — 2 × ₹250 is ₹500, and 12% of that is ₹60. The code
   was right and the test was wrong, so the test was corrected.

---

## Phase 10 — done

### Files added or changed

| File | What changed |
|---|---|
| `js/period.js` | New. The four date ranges, the financial year maths, the button row, and the choice saved in the browser. |
| `js/dashboard.js` | The money-in bars, the two money tiles and the activity feed now follow the range. What is owed does not. |
| `js/report.js` | A fourth table — the monthly summary — and every table now filtered by the date that matters to it. |
| `js/invoice.js` | The range row above the exports, a fourth export button, and the message that says which range a file is for. |
| `index.html` | The range row on the dashboard and on the Invoices page, the note under the tiles, the fourth export button, and the new script. |
| `css/app.css` | The range row: a labelled strip of pill buttons with the chosen one filled in. |

### What works

One row of buttons, in the same place on both pages:

**All time** · **This month** · **This year** · **Last year**

The chosen one is filled in, and the exact days are written underneath — "1 Apr 2026 to
31 Mar 2027" — so "this year" is never a guess. The choice is remembered between visits, so
coming back to the app tomorrow still shows the year you were working in.

**On the dashboard** the bars become the months of the range: one bar for a month, twelve
for a financial year, April to March. The **Invoiced** and **Came in** tiles follow the
range, and a line under the tiles says so: "Invoiced and Came in are for FY 2026-27. Still
owed and Overdue are as they stand today." The activity feed follows the range too.

**On the invoices page** the list is narrowed to the range, and the export writes what the
list shows. The file name carries the range — `tradedesk-invoices-2026-12-14-fy-2026-27.csv`
— so an export for the year and an export for everything do not land on the same name.

**The monthly summary** is a fourth export: one row per month, with the invoices raised, the
taxable value, the CGST, the SGST, the IGST, the cess, the invoiced total, the money that
came in, what is still open on that month's billing, and how much of it is late.

### Five decisions worth knowing

1. **A financial year, not a calendar year.** In India the business year runs from 1 April
   to 31 March and every GST return is filed for that year. A report running from January to
   December would never match the papers a trader has to file. The tests check the two days
   either side of 1 April, and that January, February and March belong to the year that
   began the April before.
2. **What is owed does not follow the range.** An invoice that was not paid last year is
   still not paid today. So the age buckets, the "Still owed" and "Overdue" tiles, and the
   chase list are as they stand now, whatever range is chosen. The line under the tiles says
   this in words, because a page that silently mixes a range and a snapshot misleads.
3. **Each table is filtered by the date that matters to it.** The register and the lines by
   the invoice date; the payments by the day the money arrived; the summary by the month.
   Filtering payments by the invoice date would hide money that arrived in April for a March
   invoice — and money that arrived is money that arrived.
4. **A year summary lists all twelve months, empty ones included.** A financial year with
   April missing because nothing happened in April looks like a mistake. But a whole year
   with nothing in it at all is not a report, so then no file is written and the message
   says why.
5. **The range is a view, not data.** It is kept in its own small place in the browser, so
   it is never written into your records, never put in a backup file, and never sent
   anywhere. Restoring a backup does not change which range you were looking at.

### How it was tested

- `node tests/period.js` — **69 checks**. The four ranges, the first and last day of each,
  a leap February, the twelve months of a year in order, and the financial year boundary:
  31 March 2026 is in the year before, 1 April 2026 is in the year after, and January
  belongs to the year that began the previous April.
- `node tests/report.js` — **135 checks** (was 77). The new ones cover the range filtering
  per table, the file names, and the monthly summary: a year of twelve rows, an empty month
  still being a row, what a month row adds up, a cancelled invoice and a draft being in no
  month, and all time listing only the months that happened.
- `node tests/dashboard.js` — **96 checks** (was 52). Ranges in the far past, so nothing
  seeded can be inside them and the checks mean the same thing in April as in December. They
  prove the range moves what was billed and what came in, and does not move what is owed,
  what is late, the age buckets or the chase list.
- `node tests/browser-period.js` — **58 checks** in a real browser. It presses the buttons,
  reads the tiles before and after, checks the exact dates appear, reloads the page to prove
  the choice is remembered, checks the Invoices page shows the same range, and reads back
  both the register and the monthly summary to see the rows change. It also checks that a
  fresh install has no range row, because there is nothing to narrow.
- **995 checks in total**, all passing.

### Bugs found and fixed while testing

1. **The range name crowded the money.** The invoice count line first read "3 of 3 invoices ·
   FY 2026-27 · ₹40,380.00 still to come in", which invites reading the money as the year's
   figure when it is what is owed today. The range was taken out of that line; the row of
   buttons sits directly under it and says the same thing without the ambiguity.
2. **A test that only passed in some months.** The first version seeded an invoice "three
   months ago" and then asked for last financial year, which is empty in December but not in
   May. It was rewritten to build its dates from the financial year itself, so the check
   means the same thing whenever it runs.

---

## The demo video

`demo/tradedesk-tour.mp4` — 6 minutes 45 seconds, 1280 × 800, 12 MB. It is one
recorded walk through the whole app: the real pages, driven by a script, with a
caption bar and a voice saying the same words.

Re-recorded in Phase 12, so it now matches the app: it shows the buyer who has
gone quiet being marked on the Buyers page, and the "Gone quiet" group sitting
at the top of "who to chase today" on the dashboard.

The voice is a computer voice, made offline with Piper (`en_US-lessac-medium`).
Before the recording, the script speaks every line on its own and measures it;
the recording then holds each line on screen for exactly that long, so the voice
and the caption always start together. Afterwards the clips are laid onto a silent
track at the moments the lines appeared, and joined to the picture. `demo/index.html`
plays it, and `demo/VIDEO-SCRIPT.md` lists every line with its time.

Nothing in the video is real data. The tour opens a fresh, empty browser and types
in a made-up cloth business, so the app's own records are never touched.

The three scripts that build it are in `tools/demo/`, with a README. They are kept
in the repository on purpose: the app will change in Phase 11, and the video will
need re-recording. The voice file itself (63 MB) is downloaded, not kept here.

---

## Phase 11 — the nudge, and a reading pass

### 1. A nudge for a buyer who has gone quiet

A buyer whose follow-up date has passed **and** whose last note is a fortnight old is a
different problem from a buyer who is merely overdue: the first has been forgotten, the
second has only been left a day too long. So the quiet ones are lifted out of the chase
list and shown above it, under their own heading, longest silence first.

The rule never invents a fact. It needs an overdue follow-up date **and** a known last
touch (the newest note, or the day the buyer was added). With no dates to go on it says
nothing at all. A closed buyer is left alone, and the two lists never overlap — the same
buyer is never in both.

- On the dashboard: a **Gone quiet** block above "Who to chase today", each row saying how
  long it has been and how late the follow-up is. Tapping a row opens the buyer.
- On the Buyers page: a **Gone quiet** chip beside "Follow-up due", and a red badge on the
  record itself — "No note for 5 weeks".
- A buyer with a note written this week stays in the ordinary list, where they belong.

### 2. A last pass over every page

Every page was read at 390px and at 1280px, as a trader would read it.

**Bugs found and fixed in the pass:**

1. **The buyer's state was collected as free text and stored as a code.** The record showed
   "Kochi, 32" — a state code in the middle of an address — and the printed document had no
   state in it at all, which can change the place of supply and therefore the tax. The box is
   now a drop-down of the 37 states and union territories, and anything typed is read back to
   a code on the way in. The CSV export writes the name, so a backup still opens in Excel.
2. **The tax-split warning was printed on the buyer's document.** A quotation or invoice with
   no place of supply told the *buyer* that the tax was missing. That note now sits on the
   screen, outside the document, where only the trader sees it.
3. **The invoice line table was clipped at 390px.** Rate and Amount were cut off inside a
   sideways-scrolling box. On a phone each line now stacks: the description on one line, the
   HSN, quantity, rate and amount under it. The print and PDF layout is untouched — the new
   rules are scoped to `@media screen`.
4. **The rounding words were fixed to the rupee.** "Round up to the next ₹10" stayed on
   screen after the currency was changed to dollars. The words now follow the currency, and
   they are written again whenever the settings change.
5. **Two hints said the same thing** on the invoice screen, one under the other. The status
   hint now explains the three choices; the payment hint stays about payments.
6. **"Default profit margin"** on the Settings page named a margin, but the box it fills is a
   markup on cost. It is now "Default profit", with a line saying where it goes.
7. **Wording, sentence by sentence.** "still to come in" → "still owed" (3 places, so the
   list, the row and the dashboard all use the same words). "outstanding" → "still owed".
   "we" → "the app". "The 12% and 28% bands no longer apply to most goods" → the 28% band was
   dropped and the 12% band is left for a few goods only, such as building bricks, which is
   what the rate list above it actually offers. The cancelled-invoice note now says the
   number stays used and can never be given to another invoice, instead of telling the trader
   to raise a new one, which they had already done. The buyer's-state hint says the state
   comes from the saved buyer out of their GSTIN or their record, which is what the code does.

### Tests

- **1,045 checks in total**, all passing (was 995).
- New: 16 checks for the gone-quiet rule, a gone-quiet section in the dashboard tests and in
  the dashboard browser tests, the tax-split warning moved to the screen, the rounding words
  following the currency, and `ui.currencySign`.

---

## Next up — Phase 12

1. **Re-record the demo video.** — done, see below.
2. Anything you want to add next.

## Phase 12 — done

**The demo video, re-recorded.** The app changed in Phase 11, so the old recording was
wrong in one place: it said the dashboard put late invoices first, and the quiet buyer now
comes before them.

- Two beats added to `tools/demo/tour.js`. The Buyers page now shows the "gone quiet" mark
  being found through the filter; the dashboard beat that used to say "late invoices first"
  is now two beats — the quiet group first, then the most overdue.
- The demo data already contained a buyer who goes quiet (*Devi Handlooms*, added 19 days
  ago, nothing written since), so no new seed data was needed. Checked before recording,
  rather than assuming.
- Re-recorded: **53 spoken lines**, 6 minutes 45 seconds, 12 MB, 1280 × 800.
  `steps that did not work: none`, no page errors.
- `demo/VIDEO-SCRIPT.md` and `demo/index.html` updated with the new lines, the new times and
  the new length.

## Open questions for you

1. Nothing blocking.
2. Worth knowing: the app makes a **normal** GST invoice. It cannot file GST or generate an
   IRN, because that needs a licensed paid service. Both the invoice screen and the printed
   page say so in plain words.
