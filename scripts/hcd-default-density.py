#!/usr/bin/env python3
"""Transcribe HCD's per-jurisdiction default densities (Gov. Code § 65583.2(c)(3)(B)) into
data/hcd-default-density.json.

Source: HCD, "Default Density Standard Option – 2020 Census Update" (memo of March 21, 2022),
Appendix 1. HCD publishes this list only as a PDF; it changes once a decade (the memo says
seventh-cycle changes take effect with the 2030 Census), so the site keeps a transcription,
regenerated from HCD's PDF by this script, rather than querying it live.

The builder's remedy (§ 65589.5(h)(11)(C)(i)(I)) caps density at 50% above this figure.

    python3 scripts/hcd-default-density.py      # needs pdftotext (poppler-utils)

Names are keyed as HCD's Housing Element Compliance Report (data.ca.gov) spells them, so the
report can join the two HCD sources.
"""
import json
import os
import re
import subprocess
import sys
import tempfile
import urllib.request
import xml.etree.ElementTree as ET

MEMO = "https://www.hcd.ca.gov/community-development/housing-element/housing-element-memos/docs/defaultdensity2020censusupdate.pdf"
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data", "hcd-default-density.json")
NS = "{http://www.w3.org/1999/xhtml}"
# Memo spelling -> HCD compliance-report spelling.
ALIAS = {
    "AMADOR CITY": "AMADOR",
    "ANGELS": "ANGELS CAMP",
    "LA CAÑADA FLINTRIDGE": "LA CANADA FLINTRIDGE",
    "CARMEL-BY-THE-SEA": "CARMEL",
    "ST. HELENA": "SAINT HELENA",
    "CATHEDRAL CITY": "CATHEDRAL",
    "EL PASO DE ROBLES": "PASO ROBLES",
    "SAN BUENAVENTURA (VENTURA)": "VENTURA",
}
# Cities the memo does not list. Their class follows from § 65583.2(e)-(f) and the memo's own
# Table A county classes: Riverside County is in an MSA of 2 million or more (class IV), so a
# city there of 25,000+ is metropolitan; San Joaquin County is class III (suburban), and a city
# there of 100,000 or fewer is suburban.
DERIVED = {
    "EASTVALE": {"density": 30, "basis": "Not in HCD's memo (Appendix 1). Riverside County is class IV (MSA of 2 million or more) in the memo's Table A and Eastvale has more than 25,000 residents, so it is metropolitan under § 65583.2(f)."},
    "JURUPA VALLEY": {"density": 30, "basis": "Not in HCD's memo (Appendix 1). Riverside County is class IV (MSA of 2 million or more) in the memo's Table A and Jurupa Valley has more than 25,000 residents, so it is metropolitan under § 65583.2(f)."},
    "MOUNTAIN HOUSE": {"density": 20, "basis": "Not in HCD's memo (Appendix 1; the city incorporated in 2024). San Joaquin County is class III (MSA under 2 million) in the memo's Table A and Mountain House has fewer than 100,000 residents, so it is suburban under § 65583.2(e)."},
}
# Table B: these moved class in 2022, but their sixth-cycle elements were due before
# January 1, 2022, so HCD let them keep the 2012 figure for the sixth cycle.
TABLE_B_EARLY = {"GALT": 20, "SEAL BEACH": 20, "YOLO COUNTY": 20, "INYO COUNTY": 15}


def parse(bbox_html):
    root = ET.fromstring(re.sub(r"<!DOCTYPE[^>]*>", "", bbox_html))
    rows = []
    for page in root.iter(NS + "page"):
        words = [(float(w.get("xMin")), float(w.get("yMin")), float(w.get("xMax")), w.text) for w in page.iter(NS + "word")]
        du = sorted(w for w in words if w[3] == "du/ac")[:4]
        if len(du) < 4:
            continue
        cols = [(w[0] + w[2]) / 2 for w in du]  # the 10 / 15 / 20 / 30 du/ac columns
        ycut = max(w[1] for w in du)
        jx = [w[0] for w in words if w[3] == "Jurisdiction" and abs(w[1] - ycut) < 60]
        px = [w[0] for w in words if w[3] == "2010" and abs(w[1] - ycut) < 60]
        if not jx or not px:
            continue
        jx, popx = jx[0], min(px) - 2
        lines = {}
        for w in words:
            if w[1] > ycut + 2:
                lines.setdefault(round(w[1] / 3), []).append(w)
        for k in sorted(lines):
            ws = sorted(lines[k])
            xs = [w for w in ws if w[3] == "X" and w[0] > popx + 60]
            nums = [w for w in ws if re.fullmatch(r"[\d,]+", w[3]) and w[0] > popx - 5]
            name = " ".join(w[3] for w in ws if jx - 12 <= w[0] < popx - 5)
            if xs and len(nums) >= 2:
                xc = (xs[0][0] + xs[0][2]) / 2
                density = [10, 15, 20, 30][min(range(4), key=lambda i: abs(cols[i] - xc))]
                rows.append({"name": name, "pop2020": int(nums[1][3].replace(",", "")), "density": density, "y": ws[0][1]})
            elif rows and name and not nums and abs(ws[0][1] - rows[-1]["y"]) < 20:
                rows[-1]["name"] += " " + name  # a name wrapped onto the next line
                rows[-1]["y"] = ws[0][1]
    out = {}
    for r in rows:
        n = re.sub(r"\d+$", "", re.sub(r"\s+", " ", r["name"])).strip().upper().replace("- ", "-")
        out[ALIAS.get(n, n)] = {"density": r["density"], "pop2020": r["pop2020"]}
    return out


def main():
    with tempfile.TemporaryDirectory() as d:
        pdf = os.path.join(d, "memo.pdf")
        req = urllib.request.Request(MEMO, headers={"User-Agent": "sb79-parcels-default-density"})
        with urllib.request.urlopen(req, timeout=120) as r, open(pdf, "wb") as f:
            f.write(r.read())
        html = subprocess.run(["pdftotext", "-bbox", pdf, "-"], capture_output=True, check=True, text=True).stdout
    table = parse(html)
    if len(table) < 530:
        sys.exit(f"Parsed only {len(table)} jurisdictions from the memo; check the PDF layout.")
    for k, v in TABLE_B_EARLY.items():
        table[k]["sixthCycleIfDueBefore2022"] = v
    for k, v in DERIVED.items():
        table.setdefault(k, v)
    doc = {
        "source": {
            "title": "HCD, Default Density Standard Option – 2020 Census Update (Mar. 21, 2022), Appendix 1",
            "url": MEMO,
            "statute": "Gov. Code § 65583.2(c)(3)(B), (d)–(f)",
        },
        "note": "Minimum density HCD deems appropriate to accommodate lower-income housing, by jurisdiction (du/ac). Applies to housing elements due after January 1, 2022; seventh-cycle changes take effect with the 2030 Census (memo, p. 2).",
        "jurisdictions": dict(sorted(table.items())),
    }
    with open(OUT, "w") as f:
        json.dump(doc, f, indent=1, ensure_ascii=False)
        f.write("\n")
    print(f"Wrote {len(table)} jurisdictions to data/hcd-default-density.json")


if __name__ == "__main__":
    main()
