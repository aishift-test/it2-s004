# Notes

- What: my own project — TradeDesk. A free web app for Indian traders: find buyers, set selling prices, make quotations and GST invoices.
- Where: `my-project/` — the current project. Plain HTML, CSS and JavaScript, no server, no database. Your data saves in your own browser. The Day 1 landing page stays in `landing-page/`, untouched.
- Done: Phase 1 shell + settings (tax numbers really checked) · Phase 2 HSN & GST lookup, 16,825 codes, you confirm the rate (none shipped — the free files are out of date) · Phase 3 buyers: 17 real directories, CSV import, de-duplication, verified marks, search, filter, sort, export · Phase 4 buyer CRM: 7 statuses, pipeline count you can tap, follow-up dates that say "2 days overdue", a due list, and dated notes · Phase 5 pricing: cost sheet, fee, profit (shown both as a markup on cost and a margin on price), the GST rate you choose, rounding up, a price list you can keep, and market prices you enter yourself with source and date. The app never invents a buyer and never invents a price. Details in `my-project/PROGRESS.md`.
- Next: Phase 6 — quotations: make one for a saved buyer from a saved price, with the GST split, a number, a date and a PDF to send.
- Live: landing page https://aishift-test.github.io/it2-s004/landing-page/ · TradeDesk https://aishift-test.github.io/it2-s004/my-project/
