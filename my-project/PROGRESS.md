# Progress

## Current phase

**Phase 1 is done.** The app shell works: side menu, page switching, and company
settings that save in the browser. Phase 2 (HSN and GST lookup) is next.

## Roadmap

| Phase | What we build | Status |
|---|---|---|
| 0 | Plan, research data sources, agree the approach | Done |
| 1 | App shell: sidebar, pages, navigation, saved settings | **Done** |
| 2 | HSN and GST lookup, from the bundled official data file | Next |
| 3 | Buyer discovery: source directory, CSV import, de-duplication | Not started |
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

## Next up — Phase 2

1. Add the official CBIC HSN and GST rate data as `data/hsn.js`.
2. Build the HSN & GST page: search by code or by product name.
3. Show description, GST rate, CGST, SGST, IGST, cess, source and effective date.
4. Let the user override a rate by hand, and say clearly when a rate is a manual entry.
5. Work out the tax on an amount, using the seller's state and the place of supply.

## Open questions for you

1. Nothing blocking. Phase 2 can start when you say go.
