#!/usr/bin/env python3
"""Pull the current text of Gov. Code §§ 65912.155–65912.162 (SB 79, as amended)
from the Legislative Counsel's official leginfo database export and compare it
with the copy the site's standards were built from.

leginfo.legislature.ca.gov blocks scripted access, but the Legislative Counsel
publishes the same database at https://downloads.leginfo.legislature.ca.gov/.
Only the needed members of the 1.2 GB session archive are read, using HTTP
range requests.

    python3 scripts/statute.py            # check: exit 0 if unchanged, 3 if amended
    python3 scripts/statute.py --update   # rewrite data/statute/* from leginfo

Standard library only.
"""
import hashlib
import html
import io
import json
import os
import re
import sys
import urllib.request
import zipfile
from datetime import datetime, timezone

ARCHIVE = "https://downloads.leginfo.legislature.ca.gov/pubinfo_2025.zip"
# Each session export holds only the sections enacted or amended in that session. A section
# last amended earlier is read from the previous session's export (sections found in the
# current export always win, so a later amendment is never missed).
OLDER_ARCHIVES = ["https://downloads.leginfo.legislature.ca.gov/pubinfo_2023.zip"]
SECTIONS = [f"65912.{n}" for n in range(155, 163)]
# Sections SB 79 incorporates by reference, kept so the site can quote them.
#   § 65913.4  streamlined ministerial approval (SB 79 § 65912.159 points to it)
#   § 51178 / § 51179  very high fire hazard severity zones (cited in § 65912.161)
#   Pub. Resources Code § 4102  state responsibility area (cited in § 65912.161)
#   § 65583.2  "metropolitan jurisdiction" (cited in AB 2011 § 65912.123)
#   § 65589.5  Housing Accountability Act, including the builder's remedy (AB 1893 report panel)
#   § 65585  HCD review of housing elements; when an element is in substantial compliance (AB 1886)
#   § 65589.5.1  "very low vehicle travel area" (builder's remedy +35 du/ac)
#   Pub. Resources Code § 21064.3  "major transit stop"
#   §§ 66499.40–66499.41  Starter Home Revitalization Act small-lot subdivisions (SB 684, SB 1123)
#   § 65941.1  SB 330 preliminary application (locks the standards a project is judged by)
#   § 65852.28  standards a local agency may apply to an SHRA small-lot subdivision (SB 684)
#   § 65852.21  SB 9 setbacks and parking, which § 65852.28 applies to SHRA projects
#   § 65915  State Density Bonus Law (comparison table: density bonus columns)
#   § 66411.7  SB 9 urban lot split (its adjacent-parcel bar, which the SHRA does not have)
RELATED = [("GOV", "65913.4"), ("GOV", "51178"), ("GOV", "51179"), ("PRC", "4102"), ("GOV", "65583.2"), ("GOV", "65589.5"), ("GOV", "65585"), ("GOV", "65589.5.1"), ("PRC", "21064.3"), ("GOV", "66499.40"), ("GOV", "66499.41"), ("GOV", "65941.1"), ("GOV", "65852.28"), ("GOV", "65852.21"), ("GOV", "65915"), ("GOV", "66411.7")]
WANTED = {("GOV", s) for s in SECTIONS} | set(RELATED)


def wanted(code, sec):
    """SB 79 sections, the sections they cite, and AB 2011's chapter (§§ 65912.100–65912.140)."""
    if (code, sec) in WANTED:
        return True
    if code == "GOV" and sec.startswith("65912.1"):
        try:
            return 100 <= float(sec.split(".", 1)[1]) <= 140
        except ValueError:
            return False
    return False


def key(code, sec):
    return sec if code == "GOV" and sec.startswith("65912.") else f"{code}-{sec}"
OUT_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data", "statute")
UA = {"User-Agent": "sb79-parcels-statute-check"}


class HttpRangeFile(io.RawIOBase):
    def __init__(self, url):
        self.url, self.pos = url, 0
        req = urllib.request.Request(url, method="HEAD", headers=UA)
        with urllib.request.urlopen(req, timeout=60) as r:
            self.size = int(r.headers["Content-Length"])
            self.modified = r.headers.get("Last-Modified")

    def readable(self):
        return True

    def seekable(self):
        return True

    def tell(self):
        return self.pos

    def seek(self, off, whence=0):
        self.pos = off if whence == 0 else self.pos + off if whence == 1 else self.size + off
        return self.pos

    def readinto(self, b):
        if not len(b) or self.pos >= self.size:
            return 0
        end = min(self.pos + len(b), self.size) - 1
        req = urllib.request.Request(self.url, headers={**UA, "Range": f"bytes={self.pos}-{end}"})
        with urllib.request.urlopen(req, timeout=180) as r:
            data = r.read()
        b[: len(data)] = data
        self.pos += len(data)
        return len(data)


def lob_to_text(raw):
    t = raw.decode("utf-8", "ignore")
    t = re.sub(r"<(/p|br)[^>]*>", "\n", t)
    t = re.sub(r"<[^>]+>", "", t)
    t = html.unescape(t)
    t = re.sub(r"[ \t]+", " ", t)
    # leginfo wraps long paragraphs; rejoin lines that do not start a new subdivision
    t = re.sub(r"\n(?!\()", " ", t)
    return "\n".join(line.strip() for line in t.split("\n") if line.strip())


def read_archive(url, out, only=None):
    src = HttpRangeFile(url)
    zf = zipfile.ZipFile(io.BufferedReader(src, buffer_size=1 << 20))
    table = zf.read("LAW_SECTION_TBL.dat").decode("utf-8", "ignore")
    for row in table.split("\n"):
        cols = [c.strip("`") for c in row.split("\t")]
        if len(cols) < 15 or not wanted(cols[1], cols[2].rstrip(".")):
            continue
        code, sec = cols[1], cols[2].rstrip(".")
        if only is not None and key(code, sec) not in only:
            continue
        # Some sections have two versions in force on different dates (e.g. one
        # "operative December 31, 2028"). Keep the version operative today.
        op = re.search(r"(?<![A-Za-z])[Oo]perative ([A-Z][a-z]+ \d{1,2}, \d{4})", cols[13])  # not "Inoperative …"
        if op and datetime.strptime(op.group(1), "%B %d, %Y").date() > datetime.now(timezone.utc).date():
            continue
        text = lob_to_text(zf.read(cols[14]))
        out[key(code, sec)] = {
            "code": code,
            "section": sec,
            "history": cols[13],
            "effective": cols[6][:10],
            "sha256": hashlib.sha256(text.encode()).hexdigest(),
            "text": text,
            "archive": url.rsplit("/", 1)[-1],
        }
    return src.modified


def fetch():
    out = {}
    modified = read_archive(ARCHIVE, out)
    for url in OLDER_ARCHIVES:
        missing = {key(c, s) for c, s in WANTED if key(c, s) not in out}
        if missing:
            read_archive(url, out, only=missing)
    missing = [key(c, s) for c, s in WANTED if key(c, s) not in out]
    if not any(k.startswith("65912.1") and k.split(".")[1][:3] in ("100", "101") for k in out):
        missing.append("AB 2011 chapter (65912.100+)")
    if missing:
        raise SystemExit(f"Sections not found in leginfo export: {missing}")
    return out, modified


def main():
    update = "--update" in sys.argv
    current, modified = fetch()
    manifest_path = os.path.join(OUT_DIR, "manifest.json")
    if update:
        os.makedirs(OUT_DIR, exist_ok=True)
        for sec, d in current.items():
            with open(os.path.join(OUT_DIR, f"{sec}.txt"), "w") as f:
                name = "Government Code" if d["code"] == "GOV" else "Public Resources Code"
                f.write(f"{name} § {d['section']}\n{d['history']}\n\n{d['text']}\n")
        manifest = {
            "source": "Legislative Counsel of California — leginfo database export",
            "archive": ARCHIVE,
            "archiveLastModified": modified,
            "retrieved": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            "web": "https://leginfo.legislature.ca.gov/faces/codes_displayText.xhtml?lawCode=GOV&division=1.&title=7.&part=&chapter=4.1.5.&article=",
            "sections": {s: {k: v for k, v in d.items() if k != "text"} for s, d in current.items()},
        }
        with open(manifest_path, "w") as f:
            json.dump(manifest, f, indent=2)
            f.write("\n")
        print(f"Wrote {len(current)} sections to data/statute/ (archive last modified {modified})")
        return 0
    with open(manifest_path) as f:
        known = json.load(f)["sections"]
    changed = [s for s in current if known.get(s, {}).get("sha256") != current[s]["sha256"]]
    report = [f"## Statute check — Gov. Code §§ 65912.155–65912.162 and sections they cite (leginfo export, {modified})", ""]
    if changed:
        report.append("**Amended since the site's standards were built:**")
        report += [f"- § {s}: {current[s]['history']}" for s in changed]
        report += ["", "Review data/standards.json against the new text, then run `python3 scripts/statute.py --update`."]
    else:
        report.append("No change. All sections match data/statute/manifest.json.")
    text = "\n".join(report)
    print(text)
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a") as f:
            f.write(text + "\n")
    if os.environ.get("STATUTE_REPORT_FILE"):
        with open(os.environ["STATUTE_REPORT_FILE"], "w") as f:
            f.write(text)
    return 3 if changed else 0


if __name__ == "__main__":
    sys.exit(main())
