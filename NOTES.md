# Notes

- What: my own project — TradeDesk. A free web app for Indian traders: find buyers, set selling prices, make quotations and GST invoices.
- Where: `my-project/` — the current project. Plain HTML, CSS and JavaScript, no server, no database. Your data saves in your own browser. The Day 1 landing page stays in `landing-page/`, untouched.
- Done: Phase 1 shell + settings (tax numbers really checked) · Phase 2 HSN & GST lookup, 16,825 codes, you confirm the rate (none shipped — the free files are out of date) · Phase 3 buyers: 17 real directories, CSV import, de-duplication, verified marks, search, filter, sort, export · Phase 4 buyer CRM: 7 statuses, a pipeline count, follow-up dates, a due list and dated notes · Phase 5 pricing: cost sheet, fee, profit shown both ways, the GST rate you choose, rounding up, a saved price list and market prices you enter yourself · Phase 6 quotations: pick a saved buyer and a saved price, the GST split worked out for you, a number, a date, a valid-until date, a printable document and a PDF. The app never invents a buyer, a price or a tax rate. Details in `my-project/PROGRESS.md`.
- Next: Phase 7 — turn an accepted quotation into a GST invoice without typing anything twice, with part payments and a PDF.
- Live: landing page https://aishift-test.github.io/it2-s004/landing-page/ · TradeDesk https://aishift-test.github.io/it2-s004/my-project/
