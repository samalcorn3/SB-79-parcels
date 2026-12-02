# Zone standards: the nightly session's procedure

The Local zoning tab shows what a parcel's base zoning allows: homes, density, height, stories,
floor area ratio, lot coverage, setbacks and minimum lot size. Cities rarely publish these as GIS
data, so a scheduled Claude Code session reads them, one jurisdiction at a time, from each
jurisdiction's **own current published sources** and records them in
`data/zone-standards/<id>.json`, where `<id>` is the jurisdiction's zoning source
(`data/zoning/<id>.json`). The site reads those files next to the live data; the daily monitor
re-fetches every recorded source and opens an issue when one changes.

This file is the session's instructions. Follow it exactly.

## Rules (the repository owner's, non-negotiable)

1. **Primary, authoritative, current sources only.** The jurisdiction's own planning department
   pages, its own zoning-standards tables or summary charts, or its own code pages. Never a
   third party's compilation (zoning atlases, consultants' summaries, real-estate sites, blogs),
   and never your own memory of a code. If a figure is not in a source you fetched in this
   session, it is not recorded.
2. **Do not get around bot protection.** No spoofed or browser-like user agents, no headless
   browsers to pass a challenge, no alternate mirrors of a blocked page. Use the default client
   (curl or Node's fetch) or the project's own user agent. If a source answers with a challenge,
   403, or a "Just a moment…" page, record the jurisdiction as `blocked` with the reason. The code
   publishers (American Legal, Municode, eCode360 / General Code, Quality Code, Code Publishing)
   all do this; look for the city's own pages first. The one exception: a copy of a code page
   the repository owner exported and supplied by hand (e.g. a Municode Word export) may be used,
   recorded as a source with `supplied` (below) and fingerprinted from that file.
3. **Never estimate.** A rule with no single figure ("20% of lot depth, 25 ft max") is recorded
   as `text`, with `value` only for its plain upper or stated figure if the source gives one.
   Leave a measure out rather than guess.
4. **Cite every figure** to the table, section or page it came from.
5. Commit to the branch `claude/ab2011` and push. Do not open pull requests. Do not change
   anything outside `data/zone-standards/` except to fix a bug in the scripts below, and say so in
   the commit message.

## Each night

1. `git fetch origin && git checkout claude/ab2011 && git pull --ff-only`. If that fails, stop and
   report why.
2. `npm ci` if `node_modules` is missing.
3. **Changed sources first.** Run
   `NODE_USE_ENV_PROXY=1 node scripts/check-zone-standards.mjs --sources zs-report.md`.
   For every source it reports as changed, re-read the source and update the file (figures,
   `sha256`, `retrieved`, `checked`). If the figures did not change, update only the fingerprint
   and dates. For every source it reports as unreachable, try once more; if it is still
   unreachable, leave the file alone and mention it in your summary.
4. **Then finish partial files.** For each jurisdiction in `index.json` with status `partial`,
   read its `notes` for what is missing (zones not yet read, inclusionary, section links) and fill
   in what its sources allow, before starting new jurisdictions. Skip any claimed in
   `claims.json` in the last 20 hours, and claim the ones you take as in step 5. Spend no more
   than about a third of the session on this.
5. **Then new jurisdictions.** Run `NODE_USE_ENV_PROXY=1 node scripts/zone-standards-queue.mjs 15`.
   It lists the counties in `data/zone-standards/priority.json` first (the owner's priorities;
   Los Angeles County now), then the rest, largest population first, and leaves out jurisdictions
   another session has claimed. **Claim before you start:** add each jurisdiction you will work on
   to `data/zone-standards/claims.json` (`"<id>": { "at": "<ISO time>" }`), commit
   (`Zone standards: claim …`) and push right away, so a session running at the same time skips
   them. Work down the list until you have finished about 10–20 jurisdictions or are running low
   on session budget. **Commit and push after each jurisdiction** (and remove its claim in that
   commit): run `git pull --rebase` first; if `index.json` or `claims.json` conflicts, keep both
   sides' entries. When every jurisdiction of a priority county has a file, remove the county from
   `priority.json`. For each:
   1. Read `data/zoning/<id>.json` for the zone codes the site sees (its `rules` match patterns,
      and, if needed, a sample of the live layer's distinct codes via its `url`).
   2. Find the jurisdiction's own source: start from its planning department's zoning pages, then
      `codeUrl` in the zoning file. Prefer, in order: a development-standards table or zoning
      summary chart published by the planning department; the jurisdiction's own HTML code pages;
      a PDF of the zoning ordinance on the jurisdiction's own site. Use the most recent edition.
      **If every one of the jurisdiction's own sites blocks automated reading**, use its adopted
      housing element as published by HCD (www.hcd.ca.gov hosts each jurisdiction's adopted
      element): its constraints chapter normally tabulates each residential zone's density,
      height, setbacks, coverage and parking. Title the source with the element's adoption date
      and say in `notes` that zoning adopted since then is not reflected. Use this only when the
      jurisdiction's own pages cannot be read.
   3. Fetch it (curl or Node fetch, default or project user agent) and record its fingerprint with
      `NODE_USE_ENV_PROXY=1 node scripts/check-zone-standards.mjs --fingerprint <url>`.
   4. Extract, for each zone that allows homes (residential, mixed-use, and commercial zones that
      allow residential), whatever the source gives of: `densityDuAc` or `lotAreaPerUnit`,
      `unitsPerLot`, `heightFt`, `stories`, `far`, `lotCoveragePct`, `minLotSqFt`,
      `frontSetbackFt`, `sideSetbackFt`, `rearSetbackFt`. Zones that do not allow homes may be
      skipped.
   5. **No maximum.** Where the source says a zone has no maximum density (common in commercial
      and mixed-use zones, where floor area ratio and height set the number of homes), record
      `densityDuAc` as `{ "noMax": true, "text": "<the source's words>", "source", "cite" }`, with no
      `value`. Do the same for height or FAR only where the source says so. Never infer "no
      maximum" from silence.
   5a. **Set by map, or by lot.** Where a specific plan sets density, FAR or height by a map and no
      city layer maps it, record the plan's lowest and highest figures as `range: [low, high]`,
      with `text` and the map's page as `cite`, and no `value`. A range that depends on something
      else (a lot's width) names it in `rangeBy` ("lot width"). Where the code rounds fractional
      units, add `round` to `densityDuAc` (`nearest`, or `over-0.75` for "fractions exceeding
      0.75 round up"); where it caps small lots with a table of units, add
      `unitsByLot: [{ "under": 4000, "units": 2 }, …]`.
   5b. **Overlays.** If the zoning layer keeps overlays in their own field, map it as `overlay`
      (and `overlay2`) in `data/zoning/<id>.json` `fields`, and write overlay entries with an
      `overlay` regular expression (tested against those fields; `match` may be added to limit it
      to some base zones). Place them after the base zones so their figures replace the base ones.
   6. **Code section links.** For each zone entry, record `section` (the code section that sets the
      zone's standards, short: "LAMC § 12.10", "WHMC ch. 19.10") from your source, and `url`, the
      address of that section on the jurisdiction's code host, so a visitor can click straight to
      it. Code hosts block automated reading, so do not fetch them: find the address with a web
      search (e.g. `site:codelibrary.amlegal.com <city> "<section>"`) and record it only when the
      search result's title or text names that section or zone. Otherwise leave `url` out; the
      site then links the code's front page, recorded once per file as
      `"code": { "name": "…", "url": "…" }`.
   7. **Local inclusionary housing.** Find the jurisdiction's own inclusionary ordinance or program
      page (planning or housing department). Record whether it has a mandatory on-site
      requirement, and if so, for each tenure (rental, ownership or any) the project size it
      starts at and each way of complying, as percentages of homes by income level (`ELI`,
      `VLI`, `LI`, `MOD`). Record `"status": "none"` with a citation where the jurisdiction has
      no mandatory requirement (an in-lieu fee alone, or only an incentive program, counts as
      none). Leave `inclusionary` out if you could not find a readable source.
      For zones whose name does not say whether apartments are allowed (mixed-use, commercial,
      specific-plan districts), read the code's allowed-use table and record its entry for
      multifamily housing on the zone entry as `multifamily` (`permitted`; `conditional` with a
      use permit; `limited` where a note restricts it, e.g. only in a mixed-use project or near a
      station; or `no`), with the table and note cited. An entry with only `multifamily` and empty
      `standards` is fine. The SHRA tab's zoning test uses it ahead of the zone's name.
   8. Write `data/zone-standards/<id>.json` (format below) and add the jurisdiction to
      `data/zone-standards/index.json` with its `status`, `checked` date and number of entries.
   9. Check the `match` patterns against real codes: `node -e` with `codeStandardsFor` from
      `src/lib/localstandards.js` on five or more codes from the live layer, including ones with
      overlay suffixes and prefixes.
   10. If the source is blocked or does not exist, write a `blocked` file instead, with the URL you
      tried and what it answered.
6. Run `npm test`. Fix any validation error in your files.
7. Commit (`Zone standards: <jurisdictions>`; list blocked ones too) and push to `claude/ab2011`.
8. End with a short summary: what was added, what changed, what is blocked and why.

## File format

```json
{
  "id": "la-city",
  "jurisdiction": "Los Angeles",
  "status": "complete | partial | blocked",
  "checked": "YYYY-MM-DD",
  "blocked": "only when status is blocked: the URL tried and what it answered",
  "sources": [
    {
      "id": "summary",
      "title": "Generalized Summary of Zoning Regulations (CP-7150), updated January 2026",
      "publisher": "Los Angeles City Planning",
      "url": "https://… the document itself",
      "page": "https://… the page that links to it (optional)",
      "kind": "bytes | text",
      "sha256": "from --fingerprint",
      "retrieved": "YYYY-MM-DD",
      "supplied": { "by": "the site owner", "file": "… the file name", "exported": "YYYY-MM-DD", "note": "optional (only for a copy supplied by hand; never re-fetched)" }
    }
  ],
  "code": { "name": "Los Angeles Municipal Code, Chapter 1", "url": "https://… the code's front page (linked, never read)" },
  "notes": ["what is and is not covered; anything that changes the figures (overlays, conditions)"],
  "inclusionary": {
    "status": "none | requirement",
    "source": "id of the source",
    "cite": "section or page",
    "rules": [
      { "tenure": "rental | ownership | any", "minUnits": 10,
        "options": [ { "LI": 15 }, { "VLI": 10 } ],
        "text": "optional: the requirement in the source's words" }
    ]
  },
  "densityBonus": {
    "source": "id of the source", "cite": "section",
    "text": "optional: a city's own concession menu or other density bonus rule that goes beyond state law, in one or two sentences; shown in the density bonus columns' notes"
  },
  "zones": [
    {
      "match": "regular expression tested against the zone code (case-insensitive)",
      "label": "R3 Multiple Dwelling",
      "section": "LAMC § 12.10",
      "url": "https://… this section on the code host (optional; see step 6)",
      "multifamily": { "allowed": "permitted | conditional | limited | no", "text": "the use table's entry, e.g. Multi-Family Housing permitted (P)", "source": "id of the source", "cite": "the use table" },
      "standards": {
        "lotAreaPerUnit": { "value": 800, "source": "summary", "cite": "Table 1b" },
        "sideSetbackFt": { "text": "5 ft, or 10% of lot width …", "source": "summary", "cite": "Table 1b" },
        "densityDuAc": { "noMax": true, "text": "only where the source says there is no maximum", "source": "summary", "cite": "…" }
      }
    },
    {
      "match": "^CD-MU-[CGN]$",
      "label": "Central District Specific Plan",
      "standards": {
        "far": { "range": [1.0, 3.0], "text": "1.0–3.0 by location, set by Map 6.1-2", "source": "cdsp", "cite": "Map 6.1-2 (p. 105)" },
        "densityDuAc": { "value": 32.0294, "round": "nearest", "unitsByLot": [{ "under": 4000, "units": 2 }], "text": "1 unit per 1,360 sq ft", "source": "pmc", "cite": "…" }
      }
    },
    {
      "overlay": "(^|\\s)HL-36\\b",
      "label": "HL-36 Height Limit overlay",
      "standards": { "heightFt": { "value": 36, "text": "36 ft", "source": "pmc", "cite": "PMC § 17.28.040" } }
    }
  ]
}
```

- Every entry whose `match` fits a zone code applies, in file order; a later entry's figure for
  the same measure replaces an earlier one. Use this for zone strings that combine parts (Los
  Angeles: a base-zone entry for density and yards, then a height-district entry for height and
  FAR, then a "D limitation" entry that replaces them with text).
- A `range` shows in the comparison table as "low–high by location" (or by its `rangeBy`), with
  the homes and floor area it allows on the lot; `noMax` on `far` shows as "none set"; a measure
  with only `text` shows as a rule to read on the Local zoning tab.
- Anchor patterns at the start and allow the prefixes the layer uses (e.g. `[Q]`, `(T)`).
- `status`: `complete` when every zone that allows homes is covered; `partial` otherwise (say what
  is missing in `notes`); `blocked` when no readable source exists.
- Measures: those in `MEASURES` in `src/lib/localstandards.js`. Units: feet, square feet, units per
  acre, percent.

Inclusionary percentages apply to the homes in the project; each `options` entry is one way to
comply (the site letters them a, b, c in the comparison table). The table applies the local
requirement where each law says it applies: on its own under local zoning and the SHRA; in
place of SB 79's or AB 2011's own when it asks for more or deeper affordability
(§ 65912.157(i)(2); § 65912.122(c)); and alongside a density bonus (the larger at each level).

## How the site uses the files

`src/lib/localstandards.js` merges, for each zone on the parcel, figures from the zoning layer's
own fields (highest priority), a city map layer (`mapLimits`), these files, the zone's name, and
the housing element sites inventory. The Local zoning tab shows each figure with its source and
the date it was checked; the comparison table and the HAA and SHRA tabs use the numbers.
