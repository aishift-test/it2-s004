# Progress

## Current phase

**Phase 2 is done.** The HSN & GST page works: find a code, confirm the rate, and
work out the tax. Phase 3 (buyer discovery) is next.

## Roadmap

| Phase | What we build | Status |
|---|---|---|
| 0 | Plan, research data sources, agree the approach | Done |
| 1 | App shell: sidebar, pages, navigation, saved settings | **Done** |
| 2 | HSN and GST lookup, from the bundled official data file | **Done** |
| 3 | Buyer discovery: source directory, CSV import, de-duplication | Next |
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

## Next up — Phase 3

1. A page that explains where buyer information may legally be found for free.
2. Paste or import a buyer list from a CSV file.
3. De-duplication: warn when the same email, phone or GSTIN is already saved.
4. Mark each record **verified** or **unverified**, and record where it came from.
5. Filter, sort and export to CSV.
6. **No invented buyers.** The app never makes up a company or a phone number. Every
   row must come from you or from a public source you chose.

## Open questions for you

1. Nothing blocking. Phase 3 can start when you say go.
