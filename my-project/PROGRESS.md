# Progress

## Current phase

**Planning.** No application code yet. Waiting for your approval of the approach in `README.md`.

## Roadmap

| Phase | What we build | Status |
|---|---|---|
| 0 | Plan, research data sources, agree the approach | **In review** |
| 1 | App shell: sidebar, pages, navigation, saved settings | Not started |
| 2 | HSN and GST lookup, from the bundled official data file | Not started |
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

## Decisions made

- **No server, no database.** Project rules for this hackathon allow a static site only.
  Data is saved in the browser and can be exported to a file.
- **No paid API.** Everything is free and open source.
- **No invented buyer data.** Ever. If we cannot get a real record, the app says so.
- **HSN and GST data** comes from the MIT-licensed CBIC dataset, bundled as a local JSON file.
- **GSTIN** is typed by hand, format-checked in the app, and confirmed on the official portal.
- **PDF** is made with the browser's own Print to PDF. No library.

## Open questions for you

1. Do you approve the browser-only approach? (No server. Data stays in your browser.)
2. Where should we start: the app shell, or straight to HSN and GST lookup?

## Notes

- Nothing here is committed to the live site yet.
- No keys, passwords or personal data are stored in any file.
