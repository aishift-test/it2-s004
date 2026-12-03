# Notes

- What: my own project — TradeDesk. A free web app for Indian traders: find buyers, set selling prices, make quotations and GST invoices.
- Where: `my-project/` — the current project. Plain HTML, CSS and JavaScript, no server, no database. Your data saves in your own browser. The Day 1 landing page stays in `landing-page/`, untouched.
- Done: Phase 1 — app shell, side menu, 8 pages, saved company settings (GSTIN, PAN, IFSC, PIN and email really checked). Phase 2 — HSN & GST: search 16,825 codes, confirm the GST rate yourself, see CGST + SGST or IGST and the invoice total. No rates shipped, because the free rate files are out of date. Phase 3 — buyers: 17 real public directories to look in, CSV import (paste or file), de-duplication on GSTIN / email / phone / company name, add and edit by hand, verified marks, search, filter, sort and export to CSV. The app never invents a buyer.
- Next: Phase 4 — the buyer CRM: the 7 statuses, notes with dates, follow-up dates, and a count of who is due.
- Live: landing page https://aishift-test.github.io/it2-s004/landing-page/ · TradeDesk https://aishift-test.github.io/it2-s004/my-project/
