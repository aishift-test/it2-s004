#!/usr/bin/env python3
"""Turn the CBIC-derived HSN list into data/hsn.js for the app.

Usage:  python3 tools/build-hsn-data.py <source.json> <output.js>

The source is the MIT-licensed list from
https://github.com/QuantumByteStudios/gst-hsn-sac-codes

GST RATES ARE DELIBERATELY DROPPED. The rates in that file are the
pre-September-2025 schedule and are wrong today. The app asks the user
to confirm the rate instead of showing a wrong number.
"""
import json, re, sys, datetime

def clean(text):
    text = str(text or "")
    text = re.sub(r"<[^>]{0,40}>", " ", text)      # some rows carry stray HTML tags
    text = text.replace("&amp;", "&").replace("&nbsp;", " ")
    text = re.sub(r"\s+", " ", text).strip()
    text = text.rstrip(" .;,")
    if len(text) > 240:
        text = text[:237].rstrip() + "..."
    return text

def main(src, out):
    rows = json.load(open(src, encoding="utf-8"))
    seen = {}
    for r in rows:
        code = str(r.get("code", "")).strip()
        desc = clean(r.get("description"))
        if not code or not desc or not code.isdigit():
            continue
        if code not in seen or len(desc) > len(seen[code]):
            seen[code] = desc
    codes = sorted(seen)
    pairs = [[c, seen[c]] for c in codes]

    payload = {
        "meta": {
            "name": "Indian HSN code list",
            "source": "QuantumByteStudios/gst-hsn-sac-codes (MIT licence)",
            "sourceUrl": "https://github.com/QuantumByteStudios/gst-hsn-sac-codes",
            "basis": "CBIC HSN nomenclature",
            "retrieved": datetime.date.today().isoformat(),
            "containsRates": False,
            "note": ("Codes and descriptions only. This file has NO GST rates. "
                     "The rates in the original file are the old pre-22-Sep-2025 "
                     "schedule, so they are not shipped.")
        },
        "rows": pairs
    }

    body = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
    header = ("/* HSN code list for TradeDesk. Generated file - do not edit by hand.\n"
              "   Rebuild with: python3 tools/build-hsn-data.py <source.json> data/hsn.js\n"
              "   Source: QuantumByteStudios/gst-hsn-sac-codes, MIT licence.\n"
              "   Codes and descriptions only. No GST rates: see README.md. */\n")
    open(out, "w", encoding="utf-8").write(header + "window.HSN_DATA = " + body + ";\n")
    print("codes written:", len(pairs))
    print("size: %.0f KB" % (len(body) / 1024))

if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
