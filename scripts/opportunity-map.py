#!/usr/bin/env python3
"""Transcribe the CTCAC/HCD Opportunity Map's designations into data/opportunity-map.json.

The builder's remedy adds 35 du/ac where any part of the site is in "a high or highest
resource census tract, as identified by the latest edition of the CTCAC/HCD Opportunity
Map" (Gov. Code § 65589.5(h)(11)(C)(ii)(III)). CTCAC publishes each yearly edition as a
summary workbook on its own server (linked from treasurer.ca.gov/ctcac/opportunity.asp and
the mapping tool built for CTCAC and HCD by UC Berkeley's Othering & Belonging Institute).
No live query service exists, so the designations are kept here as GEOID -> category,
regenerated from CTCAC's file by this script. The parcel's tract and block group are found
live from the Census Bureau (TIGERweb, 2020 geographies) on each lookup.

    python3 scripts/opportunity-map.py            # needs openpyxl

Urban regions are designated by census tract; "Rural Areas" by block group.
When CTCAC adopts a new edition, update SUMMARY and EDITION below and rerun.
"""
import io
import json
import os
import urllib.request
import zipfile

import openpyxl

EDITION = 2026
SUMMARY = "https://www.treasurer.ca.gov/sites/default/files/2025-11/summary_file.zip"
TOOL = "https://belonging.berkeley.edu/2026-ctcachcd-affh-mapping-tool"
PAGE = "https://www.treasurer.ca.gov/ctcac/opportunity.asp"
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data", "opportunity-map.json")
CODE = {"Highest Resource": 4, "High Resource": 3, "Moderate Resource": 2, "Low Resource": 1}


def main():
    req = urllib.request.Request(SUMMARY, headers={"User-Agent": "sb79-parcels-opportunity-map"})
    with urllib.request.urlopen(req, timeout=180) as r:
        z = zipfile.ZipFile(io.BytesIO(r.read()))
    name = next(n for n in z.namelist() if n.lower().endswith(".xlsx"))
    wb = openpyxl.load_workbook(io.BytesIO(z.read(name)), read_only=True)
    ws = wb["Statewide"]
    ws.reset_dimensions()
    rows = ws.iter_rows(values_only=True)
    hdr = list(next(rows))
    ti, bi, ci = hdr.index("Census Tract"), hdr.index("Census Block Group"), hdr.index("Opportunity Category")
    tracts, groups = {}, {}
    for r in rows:
        if not r or not r[ti]:
            continue
        code = CODE.get(r[ci], 0)  # 0: insufficient data / not designated
        bg = r[bi]
        if bg and bg != "#N/A":
            groups[str(bg)] = code
        else:
            tracts[str(r[ti])] = code
    doc = {
        "source": {
            "title": f"CTCAC/HCD Opportunity Map, {EDITION} edition (California Tax Credit Allocation Committee and HCD)",
            "edition": EDITION,
            "file": SUMMARY,
            "workbook": name,
            "page": PAGE,
            "tool": TOOL,
        },
        "categories": {"4": "Highest Resource", "3": "High Resource", "2": "Moderate Resource", "1": "Low Resource", "0": "Insufficient data"},
        "note": "Census 2020 geographies. Urban regions are designated by tract (tracts); the Rural Areas region by block group (blockGroups).",
        "tracts": dict(sorted(tracts.items())),
        "blockGroups": dict(sorted(groups.items())),
    }
    with open(OUT, "w") as f:
        json.dump(doc, f, separators=(",", ":"))
        f.write("\n")
    print(f"Wrote {len(tracts)} tracts and {len(groups)} block groups to data/opportunity-map.json")


if __name__ == "__main__":
    main()
