# Progress

## Current phase

**Phase 3 is done.** You can now bring buyers in from a CSV file, save them, mark them
verified, search, sort and export. Phase 4 (the CRM: statuses, notes, follow-ups) is next.

## Roadmap

| Phase | What we build | Status |
|---|---|---|
| 0 | Plan, research data sources, agree the approach | Done |
| 1 | App shell: sidebar, pages, navigation, saved settings | **Done** |
| 2 | HSN and GST lookup, from the bundled official data file | **Done** |
| 3 | Buyer discovery: source directory, CSV import, de-duplication | **Done** |
| 4 | Buyer management (CRM): statuses, notes, follow-ups | Not started |
| 5 | Market research and selling price calculator | Not started |
| 6 | Quotation generator and PDF export | Not started |
| 7 | GST invoice generator | Not started |
| 8 | Dashboard and reports | Not started |
| 9 | Testing, security, speed, deploy | Not started |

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

## Next up — Phase 4

1. Seven statuses on each buyer: New Lead, Contacted, Interested, Quotation Sent,
   Negotiation, Order Confirmed, Not Interested.
2. Change the status from the list, and see how many buyers sit in each one.
3. Notes with a date, so you can keep a short history of what was said.
4. A follow-up date, and a count of buyers who are due or overdue.
5. Filter by status.

## Open questions for you

1. Nothing blocking. Phase 4 can start when you say go.
