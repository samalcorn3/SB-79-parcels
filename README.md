# SB 79 Parcel Lookup

> **Not legal advice.** The site reads public data automatically, and it can be wrong, incomplete, or out of date. Nothing on it is legal, financial, or real-estate advice, or a determination by any government agency. Before buying land or spending money on a project, have a California land-use attorney review the site and confirm zoning, eligibility, and site conditions in writing with the city or county planning department.

A map and address lookup for every parcel in California's SB 79 urban transit counties, and for AB 2011 and local zoning in 39 more counties (see Coverage). For any address or lot in an SB 79 county it reports:

- **TOD zone**: Tier 1 or Tier 2, and whether the parcel is adjacent (within 200 ft), within ¼ mile, or within ½ mile of a TOD stop.
- **Local delay or exclusion ordinance**: whether one covers the parcel, and HCD's review status.
- **Local TOD Alternative Plan (TODAP)**: whether one covers the parcel, and whether HCD has approved it.
- **Which rules govern**: Gov. Code § 65912.157, the local ordinance, or the TODAP.
- **Development standards**: guaranteed minimum height, density, and residential FAR, the units and floor area those allow on the actual lot, plus setback, demolition, affordability, and labor rules with citations.

**The data is live.** Nothing is downloaded into this repository. Each lookup and each map view queries the authoritative servers at that moment:

| Layer | Authority | How it is used |
|---|---|---|
| TOD stops and zones | Each MPO's SB 79 map: **SCAG**, **MTC/ABAG**, **SANDAG**, **SACOG** | Parcel-to-zone intersection (Gov. Code § 65912.160(f) gives these maps a rebuttable presumption of validity) |
| Parcels | Each **county assessor or GIS** parcel service | Parcel polygon, APN, and situs address |
| City and county limits | **California Department of Technology** | Jurisdiction, and incorporated vs. unincorporated |
| Local exclusion parcels | City-published layers (San Francisco, Los Angeles) | Whether an ordinance covers this exact parcel |
| Fire hazard severity zones | **CAL FIRE — Office of the State Fire Marshal** (LRA 2025 maps; SRA v23.3) | VHFHSZ / State Responsibility Area status and the fire-zone exclusions cities adopt |
| Housing element compliance | **HCD** Housing Element Compliance Report (data.ca.gov, refreshed by HCD as reviews finish) | Whether the city or county has a compliant housing element, and so whether the builder's remedy (AB 1893) is available |
| Site exclusions, § 65913.4(a)(6) | **Coastal Commission** (coastal zone, LCP certification); **Dept. of Conservation** (Important Farmland, newest survey found live; ag easements); **California Geological Survey** (Alquist-Priolo fault zones); **FEMA** (National Flood Hazard Layer); **USFWS** (National Wetlands Inventory; critical habitat); **DTSC** (EnviroStor, updated daily); **CDFW** (NCCP/HCP plan areas) | Whether the site clears the exclusions that apply to SB 79 streamlining and to AB 2011 |
| Ordinances, TODAPs, HCD findings | [`data/jurisdictions.json`](data/jurisdictions.json), a curated registry citing HCD letters | Which instrument governs |

## Coverage

| County | MPO | SB 79 status | Parcel source |
|---|---|---|---|
| Los Angeles | SCAG | In effect since July 1, 2026 | LA County Assessor parcels (hosted), with LA County DRP as fallback |
| Orange | SCAG | **Pending.** Not yet an urban transit county: HCD counts only stations in operation, and SCAG says OC qualifies when the OC Streetcar opens (OCTA: "service starting early 2027"). Zones appear automatically once SCAG maps them | OC Public Works / OC Survey |
| San Diego | SANDAG (draft map) | In effect | SanGIS/SANDAG parcels |
| Sacramento | SACOG | In effect | Sacramento County GIS parcels (hosted), with the county map server as fallback |
| Alameda | MTC | In effect | Alameda County parcels |
| San Francisco | MTC | In effect | DataSF parcels (includes zoning) |
| San Mateo | MTC | In effect | San Mateo County "Active Parcels" (**last edited 2022**; the county publishes no current parcel REST service) |
| Santa Clara | MTC | In effect | Santa Clara County Planning parcels |

### Counties outside SB 79: AB 2011, site exclusions and local zoning

AB 2011 applies statewide, but SB 79 applies only in urban transit counties: those with more than 15 passenger rail stations in operation (Gov. Code § 65912.156(q)). HCD's [SB 79 advisory](https://www.hcd.ca.gov/sites/default/files/docs/planning-and-community/sb-79-mpo-advisory.pdf) (Mar. 20, 2026) names the seven where § 65912.157 took effect: Alameda, Los Angeles, Sacramento, San Francisco, San Mateo, Santa Clara and San Diego. In the counties below, a lookup reports that SB 79 does not apply and opens on the AB 2011 tab. AB 2011, the § 65913.4(a)(6) site exclusions and local zoning are checked as in the SB 79 counties. Major transit stops come from Caltrans's statewide layer (see the AB 1893 section), so AB 2011's higher transit density and height (§ 65912.123(b)(1)(E), (2)(E), (c)(4)) are decided here too.

Each parcel layer is published by the county itself (assessor, county GIS or IT), is current, and sends CORS for the site; copies held by others are not used.

| County | Parcel source |
|---|---|
| Alpine | County of Alpine — Parcels (2022–23 roll, updated) |
| Calaveras | County of Calaveras GIS — Parcels |
| Colusa | Colusa County Public Works — Tax Parcels |
| Contra Costa | Contra Costa County DoIT — Assessment Parcels (CCMAP) |
| Del Norte | Del Norte County Assessor / IT — Parcels |
| El Dorado | County of El Dorado — Parcels |
| Fresno | County of Fresno — Regional Parcels (Information Services) |
| Humboldt | County of Humboldt — Parcels |
| Imperial | Imperial County — Parcels |
| Kern | Kern County Assessor (Mapping Section) — Assessor Parcels, Land, 2026 |
| Lake | County of Lake — Parcels |
| Lassen | Lassen County Planning & Building Services — Parcels |
| Madera | County of Madera Assessor — Parcels |
| Marin | Marin County GIS (MarinMap) — Parcels |
| Mariposa | Mariposa County — Parcels Public View |
| Mendocino | Mendocino County GIS — Parcels Public |
| Merced | County of Merced GIS — Site Address Parcels |
| Mono | Mono County — Tax Parcels |
| Monterey | County of Monterey — Parcels (Parcel Report) |
| Napa | County of Napa — Parcels |
| Placer | Placer County GIS Services — County Parcels (Public View) |
| Riverside | Riverside County Assessor-County Clerk-Recorder — Parcels |
| San Benito | San Benito County — Open Data Parcels |
| San Bernardino | County of San Bernardino — Parcels with Redacted Owner Name |
| San Joaquin | San Joaquin County GIS (Public Works) — Parcels |
| San Luis Obispo | County of San Luis Obispo — Parcels |
| Santa Barbara | County of Santa Barbara — Assessor Parcels Public |
| Santa Cruz | County of Santa Cruz GIS — Assessor Parcels |
| Shasta | Shasta County IT — Parcel Situs Address |
| Siskiyou | Siskiyou County GIS — Parcels Public |
| Solano | Solano County DoIT GIS — Parcels Public (Aumentum) |
| Sonoma | County of Sonoma — Parcels Public |
| Stanislaus | Stanislaus County — Public Parcels |
| Sutter | Sutter County — Tax Parcels |
| Tulare | Tulare County — Current Parcels (Public View) |
| Tuolumne | Tuolumne County — Parcels with Site Address |
| Ventura | County of Ventura — Parcels |
| Yolo | Yolo County — Parcels |
| Yuba | Yuba County — Parcels Public |

**Not yet covered (11 counties).** Nevada and Inyo counties' servers did not answer. Kings, Butte, Glenn, Plumas, Modoc, Sierra, Trinity, Tehama and Amador: no current parcel layer from the county itself was found; the layers found were copies held by others (Trinity's resource conservation district and a tax vendor, Tehama's transportation commission, Amador's fire safe council, Butte's 2021 copies, university accounts). Placer's own server has an expired certificate, but its ArcGIS Online layer is used. A lookup there says the county is not covered yet.

To add a county, add an entry to [`data/sources.json`](data/sources.json) (no `mpo`, `sb79Status: "not-applicable"`; `scripts/add-county.py` writes it) and check it with `NODE_USE_ENV_PROXY=1 node scripts/check-counties.mjs <id>`. `scripts/parcel-discovery/` finds and profiles candidate layers.

## SB 79 standards — from the statute text

All standards come from **Gov. Code § 65912.157** as it currently reads in the Legislative Counsel's leginfo database. That is SB 79 (Stats. 2025, ch. 512) as amended by **SB 722** (Stats. 2026, ch. 100, effective July 16, 2026). SB 722 added only § 65912.157(h)(3), which bars sites governed by mobilehome and RV-park laws.

leginfo.legislature.ca.gov blocks scripted access, so `scripts/statute.py` reads the same database from the Legislative Counsel's official export (`downloads.leginfo.legislature.ca.gov`). It pulls only the needed rows via HTTP range requests and writes §§ 65912.155–65912.162 to [`data/statute/`](data/statute/). [`tests/statute.test.mjs`](tests/statute.test.mjs) parses that text and fails if any number in [`data/standards.json`](data/standards.json) doesn't match. The daily monitor re-pulls the statute and opens a `statute-watch` issue if any section is amended.

The table shows what a local government may not go below:

| | Adjacent (≤ 200 ft) — ¼-mile standard + § 65912.157(e) intensifier | ≤ ¼ mile | ¼–½ mile, city of 35,000+ |
|---|---|---|---|
| **Tier 1**: heavy rail, very high frequency commuter rail | 95 ft · 160 du/ac · FAR 4.5 | 75 ft · 120 du/ac · FAR 3.5 — (a)(3) | 65 ft · 100 du/ac · FAR 3.0 — (a)(4) |
| **Tier 2**: light rail, high frequency commuter rail, dedicated-lane bus | 85 ft · 140 du/ac · FAR 4.0 | 65 ft · 100 du/ac · FAR 3.0 — (a)(5) | 55 ft · 80 du/ac · FAR 2.5 — (a)(6) |

Project requirements, also from § 65912.157:
- At least 5 units, and at least 30 du/ac or the local minimum density if greater — (a)(1).
- Average unit size no more than 1,750 net habitable sq ft — (a)(2).
- Additional density-bonus concessions at 90 / 75 / 75 / 60 du/ac, by tier and band — (a)(3)–(6)(D), (d).
- Projects over 10 units must set aside 7% extremely low, 10% very low, or 13% lower income units, for 55 years (rental) or 45 years (ownership) — (i).
- Labor standards apply to any building over 85 ft — (k).
- Setbacks and other local standards apply only if they do not, alone or in concert, prevent achieving these standards — (a)(3)–(6)(C), (c).

## Fire hazard severity zones

SB 79 does **not** remove fire zones from TOD zones on its own, so the MPO maps' smooth buffers are correct as published. The statute uses fire zones in three ways:

- **§ 65912.161(b)(1)(D)** — a city *may* adopt an ordinance temporarily excluding "sites within a very high fire hazard severity zone, as determined by [CAL FIRE] pursuant to Section 51178, or within the state responsibility area."
- **§ 65912.161(a)(2)(A)** — a TOD Alternative Plan may cut density on those sites by more than 50%.
- **§ 65912.159(a)(3)** — the streamlined ministerial path (§ 65913.4) is unavailable on a site in a very high fire hazard severity zone.

The site queries the State Fire Marshal's maps live for every parcel and reports the share of the lot in a VHFHSZ or the SRA. Where a city's ordinance in force excludes fire-zone sites, those parcels are excluded on the map and in the report, so the city's effective TOD zone takes on the fire zone's jagged edge. Currently that's San Diego (O-22099 § 4, very high FHSZ only) and Los Angeles (from the City's own layer).

**Partly covered sites.** Neither SB 79 ("sites within", § 65912.161) nor § 65913.4(a)(6)(D) ("located on a site that is … within") says how to treat a site only partly inside a fire zone, so the site doesn't decide for the city. A parcel ≥ 99.5% inside counts as within. One partly inside is shown as "partly within (X%)", and the city's exclusion is marked *unconfirmed* rather than applied.

**Streamlining.** § 65913.4(a)(6)(D) excludes sites in a VHFHSZ *or the State Responsibility Area*, but "does not apply to sites that have adopted fire hazard mitigation measures pursuant to existing building standards or state fire mitigation measures applicable to the development" (Pub. Resources Code §§ 4290–4291, Gov. Code § 51182, Building Code ch. 7A). The text is in [`data/statute/GOV-65913.4.txt`](data/statute/GOV-65913.4.txt).

## Site exclusions — § 65913.4(a)(6)

Each report checks the eleven site exclusions of Gov. Code § 65913.4(a)(6)(A)–(K), each against the map of the agency the statute names or the closest authoritative one ([`src/lib/exclusions.js`](src/lib/exclusions.js)).

**Which laws apply them.**
- **SB 79:** only if the project uses streamlined ministerial approval. § 65912.159(a)(3) requires such projects to "comply with all other requirements of Section 65913.4". A project reviewed through the city's ordinary process (§ 65912.159(b)) is not subject to them.
- **AB 2011:** both paths, "exclusive of clause (iv) of subparagraph (A)" (§§ 65912.111(e), 65912.121(g)).

| | Exclusion | Source | How it's decided |
|---|---|---|---|
| (A) | Coastal zone (appeal area, uncertified LCP, 5 ft sea-level rise, not zoned multifamily, near wetlands/prime ag) | Coastal Commission boundary and LCP segments | Outside the zone: ✓. Inside: clause (ii) is decided from the LCP's certification; the other clauses are flagged ? |
| (B) | Prime farmland / farmland of statewide importance | DOC Farmland Mapping and Monitoring Program | ✓ / ✗ (? if partly covered) |
| (C) | Wetlands | USFWS National Wetlands Inventory | ? if mapped; ○ if not, since the legal test is the USFWS definition, not the map |
| (D) | Very high fire hazard zone or State Responsibility Area | State Fire Marshal | ✓, or ? because of the fire-mitigation exception |
| (E) | Hazardous waste site (Cortese list, H&S Code § 25356) | DTSC EnviroStor | ? if a site is on the parcel; ○ otherwise, since the Water Board's GeoTracker part of the Cortese list has no public map service |
| (F) | Earthquake fault zone | California Geological Survey (Alquist-Priolo) | ✓, or ? because of the seismic-code exception |
| (G) | 100-year flood zone | FEMA National Flood Hazard Layer | ✓, or ? (Letter of Map Revision / NFIP criteria exception) |
| (H) | Regulatory floodway | FEMA National Flood Hazard Layer | ✓, or ? (no-rise certification exception) |
| (I) | Lands identified for conservation in an NCCP, HCP, or other plan | CDFW plan boundaries | ? inside a plan area (only its reserve lands are excluded); ○ otherwise |
| (J) | Protected-species habitat | USFWS designated critical habitat | ? if mapped; ○ otherwise (the legal test is broader than critical habitat) |
| (K) | Conservation easement | DOC agricultural conservation easements | ✗ / ? if mapped; ○ otherwise (easements are recorded with the county; check a title report) |

Marks: ✓ not excluded, per the map the statute names · ○ nothing on the agency's map, but the map isn't conclusive · ? a mapped constraint that an exception or a site-specific fact decides · ✗ excluded. `tests/exclusions.test.mjs` checks each check against the text of its subparagraph and checks which laws apply them.

## Keeping zoning current

- **Live reads.** Each lookup queries the city's or county's zoning layer at that moment, with no copy kept here. When a city edits its layer, the next lookup reflects it. The report shows the date the agency last updated the layer.
- **A layer that stops changing.** Some cities publish revised zoning as a *new* layer rather than editing the old one. Oakland publishes a new service per zoning ordinance; Pomona and Whittier name theirs by year. The site would keep reading the old layer until that city's file in `data/zoning/` is updated. [`scripts/check-zoning.mjs`](scripts/check-zoning.mjs) runs daily in the monitor workflow. It lists each publisher's other zoning layers and opens a `zoning-watch` issue when one changed after the layer in use. A layer reviewed and found not to supersede it is recorded under `reviewedAlternatives`, and flagged again only if it changes after that review.
- **A layer that disappears or changes shape.** The daily source check (`check:sources`) opens a `source-health` issue if a zoning layer stops answering or loses a field the site reads.
- **Updating one city.** Each jurisdiction's layer and rules are a single file, `data/zoning/<id>.json`. To follow a city that publishes a new layer, change its `url` (and `fields`, if they differ) there. To add a city, add a file and run `npm run zoning:index`, which rebuilds the index in `data/zoning.json`; `npm test` fails if the index is stale.
- **Finding and checking a layer.** `scripts/zoning-discovery/` searches ArcGIS Online for a city's own zoning layers (by name, by the city's extent, through the city's map apps, and by listing every service in the city's own organisation) and profiles a layer's fields. A few cities (Garden Grove, Imperial Beach) publish through GeoServer instead; those files carry a `wfs` block and are queried as OGC WFS. `npm run zoning:classify -- <id>` classifies every zone in a configured layer under its rules, so gaps show up before a change is committed.
- **On each parcel report.** A "Local zoning" card, shown above the SB 79 and AB 2011 tabs, gives the zone (code and the city's description); whether office, retail or parking is principally permitted; what the zoning allows, using the limits the city's layer publishes (Hermosa Beach, San Clemente, Newport Beach and others publish height, FAR, density or setbacks) or limits stated in the zone's own name (such as "20 du/ac"), with a link to the code section where the layer gives one; when the layer was last updated (flagged if before 2023); and how it was obtained (the city's own server or ArcGIS Online organisation, or a named third party).
- **Loading.** The browser loads only the index (names and file ids) up front. A jurisdiction's file is fetched when a parcel there is looked up, so zoning for cities outside the lookup is never downloaded.
- **What it can't see.** A council can adopt a rezoning before the city updates its GIS layer. In the gap, the report reflects the layer, not the ordinance. Recent zoning changes should be confirmed with the city.

## Which rules govern a parcel

From [HCD's SB 79 page](https://www.hcd.ca.gov/planning-and-research/sb79-tod), "TOD Project Compliance":

1. **TOD Alternative Plan**: governs only if **HCD has approved it** (Gov. Code § 65912.161(d)).
2. **Implementing, exemption, or temporary-exclusion ordinance**: governs **unless HCD has found it out of compliance**. This is HCD's position. Under § 65912.160(d)(5)–(6) the city may instead amend the ordinance or re-enact it with findings, and HCD may then notify the Attorney General. If HCD issues no findings within 90 days (120 with an extension), the ordinance is deemed compliant for penalty purposes (§ 65912.160(d)(3)).
3. **Otherwise**: § 65912.157 governs.
4. **Unincorporated areas**: SB 79 does not apply until the county's 7th-cycle housing element is due.

The site implements these rules in [`src/lib/policy.js`](src/lib/policy.js). If a city has an ordinance in force but has not published which parcels it covers, the site says so instead of guessing.

## The jurisdiction registry, and keeping it current

[`data/jurisdictions.json`](data/jurisdictions.json) lists local SB 79 instruments and HCD's review of each. **It uses first-hand sources only**: HCD's own letters, the jurisdiction's adopted ordinance or official page, or the jurisdiction's own GIS layer. Every document cited was read for the registry, and `npm test` rejects entries without primary documents, entries citing news or law-firm sites, and any HCD status not backed by HCD's letter.

Each entry records:
- the instrument type, local adoption status, date, and link
- HCD's status (`compliant`, `noncompliant`, `pending`, `unknown`, …), with the letter date, link, and any conditions
- coverage: `jurisdiction-wide`, `unknown`, `arcgis` (a live city layer showing which parcels are covered, and why), or `criteria` (a statutory criterion computed live, e.g. San Diego O-22099 § 4's very high FHSZ phase-in)
- `documents`: the primary sources
- `verification`: `primary` means every document was read; `located` means a cited primary document exists but couldn't be downloaded by script and should be confirmed by hand

As of the last review: San Francisco, San Jose, Beverly Hills, San Diego and Oakland are `primary`. Los Angeles is `located`: HCD's letter and the City's GIS layer were read, but the City Clerk's server won't serve Ordinance No. 188968 to scripts.

Jurisdictions reported elsewhere to have instruments or HCD letters (Pasadena, Burlingame, Oceanside, Glendale, Santa Monica, South Pasadena, Culver City, Palo Alto) are **left out** until their primary documents are obtained. HCD posts its letters only through a [Power BI dashboard](https://www.hcd.ca.gov/hau/enforcement-letters) that can't be read by script, so new letters must be added by hand.

**Daily monitoring** ([`.github/workflows/monitor.yml`](.github/workflows/monitor.yml)) does three things:

- `npm run check:sources` verifies every endpoint and every mapped field. If one breaks, it opens a `source-health` issue.
- `python3 scripts/statute.py` re-reads §§ 65912.155–65912.162 and §§ 65912.100–65912.140 from the leginfo export, along with the sections they cite (§ 65913.4, §§ 51178–51179, § 65583.2, Pub. Res. Code § 4102). If any section was amended, it opens a `statute-watch` issue.
- `npm run check:hcd` fingerprints HCD's SB 79 and letters pages, checks every registry link, and flags the registry once it is 30+ days old. Any of these opens an `hcd-watch` issue.

To update the registry: edit `data/jurisdictions.json` and set `lastReviewed`. Run `npm test`, which validates the schema. Then run `npm run check:hcd -- --update` and commit both files.

## Running locally

```bash
npm install
npm test                       # offline unit tests (zone parsing, standards, governing rules)
npm run check:sources          # live check of every endpoint
npm run lookup -- "1221 Broadway, Oakland, CA"   # full JSON report from the command line
npm run serve                  # then open http://localhost:8080
```

`scripts/browser-smoke.mjs` runs the real site in headless Chromium against the live sources.
The USFWS wetlands server's firewall blocks headless browsers (HTTP 500 “Web Page Blocked”, no CORS header), while visitors' browsers get through. A headless run detects this and reports the wetlands source as blocked rather than failing. To check it too, run a real browser: `SMOKE_HEADED=1 xvfb-run -a node scripts/browser-smoke.mjs`.

## Deploying

The site is static: `index.html`, `assets/`, `src/`, and `data/`. [`.github/workflows/pages.yml`](.github/workflows/pages.yml) runs the tests and publishes to GitHub Pages on every push to `main`. One-time setup: **Settings → Pages → Source: GitHub Actions**.

## AB 2011 (preview branch)

Each parcel report also checks **AB 2011**, the Affordable Housing and High Road Jobs Act (Gov. Code §§ 65912.100–65912.140, as amended by AB 2243 and AB 893). It covers both paths: 100% affordable (§ 65912.111) and mixed-income (§ 65912.121). Each requirement is marked:

The report shows SB 79 and AB 2011 on separate tabs.

| Mark | Meaning |
|---|---|
| ✓ / ✗ | Decided from authoritative data |
| ? | Depends on facts no public layer holds; confirm with the city |
| ○ | Nothing on the agency's map, but the map isn't conclusive |
| – | Not evaluated (the source didn't answer) |

What it computes:
- **Commercial corridor (§ 65912.101(c), § 65912.121(c)).** The right-of-way is measured property line to property line from the county assessor's parcels: perpendicular to each street frontage, sampled every 10 ft, ignoring samples near corners ([`src/lib/row.js`](src/lib/row.js)). Per HCD's draft AB 2011 guidelines (May 5, 2026), a site qualifies if any portion of the right-of-way fronting it is 70–150 ft wide. At least two adjacent samples must be in range, and the frontage must be at least 50 ft. Measured frontages are drawn on the map, green where they qualify.
- **Not a freeway (§ 65912.101(g); Veh. Code § 332).** Uses Caltrans's Public Road Functional Classification. Class 1 (Interstate) is a freeway. Class 2 ("other freeway or expressway") is flagged to confirm, since expressways aren't freeways. Caltrans publishes no live layer of access control; its State Highway Network lines carry only route type.
- **Urbanized area (§ 65912.121(b)).** Uses Census Bureau 2020 Urban Areas (TIGERweb).
- **Zoning: office, retail, or parking principally permitted (§§ 65912.111(a), 65912.121(a); § 65912.101(u)).** From each city's own zoning layer, queried live, with rules in one file per jurisdiction, [`data/zoning/<id>.json`](data/zoning/), that map zone codes (or the city's own zone categories) to a class, cited to the zoning code. Covered so far: 137 of the 197 cities in the eight SB 79 counties, plus unincorporated Los Angeles, Orange, Sacramento, San Diego, San Mateo and Santa Clara counties; outside them, 66 cities so far (including Fresno, Bakersfield, Riverside, San Bernardino, Fontana, Oxnard, Ontario, Rancho Cucamonga, Roseville, Temecula, Thousand Oaks, Ventura, Vallejo, Visalia, Santa Maria, Redding and Palm Springs) and unincorporated land in 31 of the 39 other counties ([docs/ZONING-COVERAGE.md](docs/ZONING-COVERAGE.md) lists every city). AB 2011 itself applies statewide; the site checks it wherever it can load parcels, which today means 47 counties (see Coverage). In all, the counties covered hold 98.3% of Californians (Census 2020), and the cities and unincorporated areas with zoning about 75%; `scripts/coverage-stats.mjs` recomputes these figures. The city's or county's own layer is preferred. Where the city's only layer was last updated before 2023, it is used but the report says so, because it may predate the 2023–24 housing-element rezonings. Where the city publishes no layer at all, a copy hosted by someone else (a planning consultant or a university account) is used as a last resort and labelled as third-party. Regional compilations (MTC/ABAG, SCAG) are not used. Where a city’s layer isn’t wired in yet, the test is shown as not evaluated. Each result shows the date the agency last updated its layer. Commercial, office, parking, and commercial mixed-use zones meet the test. Residential, open-space, and agricultural zones fail it. Residential mixed-use, industrial, public, and planned districts are flagged with the reason, as are Los Angeles [Q] conditions and split-zoned parcels.
- **Neighbouring uses (§§ 65912.111(c)–(d), 65912.121(e)–(f)).** From the county assessor's use on each parcel record (Los Angeles and Sacramento counties, which publish readable use descriptions), or, where the county's parcel layer has no use, from a city's own parcel-level existing-land-use layer (`sources.json` → `landUseLayers`; so far the City of Fresno's parcel layer, which the city updates every week or so) ([`src/lib/landuse.js`](src/lib/landuse.js)). Nine more counties publish the assessor's use description in words (Sonoma, Tulare, Solano, Santa Barbara, El Dorado, Colusa, Yolo, Placer, Santa Cruz), read by one shared classifier; Alameda publishes codes, read with the Assessor's published use-code list. San Diego County uses SANDAG's 2025 land use inventory (SanGIS calls the assessor codes on its parcel layer unreliable), Orange, Riverside, San Bernardino, Ventura and Imperial use SCAG's 2024 parcel-level existing land use, San Francisco uses SF Planning's land use database (units and floor area by use on every parcel), and Santa Clara, San Mateo, Contra Costa, Marin and Napa use MTC's 2020 existing land use inventory, each county parcel taking the use of the inventory shape it sits in. Streets mapped as right-of-way parcels are looked through, so the parcel across the street counts as adjoining, as the statute says. Elsewhere the test is left open, because the county layer gives no use to read.
- **Housing demolished in the past 10 years, and former uses of vacant neighbours (§ 65912.121(h)(2); § 65912.101(x)).** Every parcel is checked live against HCD's Housing Element Annual Progress Reports (Table A2, 2018–2025, all cities and counties), which record units demolished for each housing project by APN and whether they were renter-occupied; renter-occupied units demolished there exclude the site from the mixed-income path. San Francisco's and Los Angeles's own building-permit records are read too, which also catch demolitions for non-housing projects. The same records, read for each vacant neighbour, show former urban uses, which count toward the 75% perimeter test.
- **Tabs: Local zoning, SB 79, AB 2011, HAA, SHRA, and a comparison table.** Above the tabs, a table (scrollable, or full width) compares local zoning; the State Density Bonus Law for a mostly market-rate project (the largest bonus: 15% very low and 15% moderate income) and for a 100% affordable one (80%, or no density limit and 33 ft more height near a major transit stop); SB 79 alone and with a density bonus on its density; AB 2011's mixed-income and 100% affordable paths; the SHRA; and, only where the housing element is not compliant, the builder's remedy. Rows: height, FAR, density, homes and floor area on the lot (the highest of each highlighted among routes that apply), then the affordable homes each route requires by income level — extremely low, very low, lower, moderate — including the jurisdiction's own inclusionary requirement where its published standards give one, applied as each law says (on its own; in place of SB 79's when it asks for more; combined with AB 2011's or a density bonus's, the higher share at the deeper level). A route that does not apply to the parcel is left out of the table and listed under it with the reason. The local column names the zone and links it to its section of the zoning code. Where the code sets no density maximum (common in commercial zones), the table says so, gives the inclusionary requirement as percentages, and works the density bonus on a base-density study (§ 65915(o)(6)).
  - **Local zoning** shows what the city's own base zoning allows with no state housing law: homes on the lot, density, height, stories, FAR, floor area, lot coverage, setbacks and minimum lot size, each with its source, or marked "not published as data" with the code linked. Figures come only from data cities publish: their zoning layers, zone names, San Francisco's Height and Bulk map, and the maximum density each jurisdiction reported to HCD for sites in the same zone in its housing element sites inventory. Height, FAR, setbacks and the rest come from each jurisdiction's own published standards — planning department summary charts, standards tables or its own code pages — read nightly by a scheduled Claude Code session and re-checked daily for changes ([docs/ZONE-STANDARDS.md](docs/ZONE-STANDARDS.md); `data/zone-standards/`). Los Angeles is the first (City Planning's Generalized Summary of Zoning Regulations, January 2026); the rest are added largest first.
  - **HAA** (Housing Accountability Act, § 65589.5): what the city must approve on the parcel — a project meeting the objective standards (the Local zoning figures) at that density unless a specific adverse health or safety impact is found (§ 65589.5(j)); the stronger protection for affordable and small projects (§ 65589.5(d), including 10 or fewer homes on a site under an acre at 10+ du/ac with no affordable units); housing element sites; the builder's remedy (AB 1893), with what it would allow; and locking in the rules with a preliminary application (§ 65589.5(o); § 65941.1).
  - **SHRA** (Starter Home Revitalization Act, §§ 66499.41, 65852.28): up to 10 homes on up to 10 small lots, ministerial within 60 days. Eligibility from the zoning (multifamily, or vacant single-family), lot size, the 75% urban perimeter and urbanized-area tests, the site exclusions, rent-restricted and recently tenant-occupied housing (HUD, HCD's progress reports), the minimum number of homes (66% of the greater of the zoning's and HCD's default density, or the housing element's count), and ZIP codes 91001/91003. Figures: homes, lots (600 or 1,200 sq ft minimum), 1,750 sq ft average home size, the FAR the city must allow (1.0 / 1.25), 4 ft side and rear setbacks, and parking (none near a major transit stop).
- **Local historic registers and neighbourhood plans (§ 65912.111(f)–(g); § 65912.101(t)).** In cities that publish them, the city's own landmark, historic-district and (Los Angeles) State historic-resource layers are read live, and so are its specific-plan and urban-village-plan boundaries: historic registers in Los Angeles, San Diego, San José, San Francisco (Article 10 landmarks; Article 10/11, California and National Register districts), Sacramento, Fresno, Long Beach, Pasadena, Glendale, Riverside, Santa Monica, Oakland, Palm Springs, West Hollywood, South Pasadena, Placentia, Los Altos, Saratoga, Dana Point, San Juan Capistrano, San Luis Obispo and unincorporated Sonoma and Santa Barbara counties; plan areas in 42 cities (San Diego's specific, precise and master plans; San Francisco's General Plan area plans) and unincorporated Kern, Sonoma, Mono and Mariposa counties. `scripts/check-cityrecords.mjs` checks every configured layer.
- **Historic register and rent-restricted housing.** Every parcel is checked live against the National Park Service's National Register of Historic Places (listed properties and districts) and HUD's database of low-income housing tax credit projects; a tax-credit project on the site fails the existing-housing test outright. The site's perimeter is walked every 5 ft and each stretch matched to the parcel touching it or straight across the street. The report gives the share adjoining urban uses (§ 65912.101(x)) and lists any industrial or utility use on or next to the site.
- **Existing housing (§ 65912.121(h)(4)–(6)).** The assessor's use and unit count: one to four units fails; five or more is flagged for the tenancy rules; a mobilehome park fails.
- **Site size (§ 65912.121(d)).**
- **Site exclusions (§§ 65912.111(e), 65912.121(g)).** All of § 65913.4(a)(6) except clause (A)(iv), from the same checks as the Site exclusions card (see above).
- **Density and height (§ 65912.123).** Shown from the measured corridor width, whether the parcel is within ½ mile of a major transit stop (an SB 79 TOD stop, § 65912.156(p), or a stop on Caltrans's statewide layer) and whether it is in a very low vehicle travel area (the MPO's VMT layer; see the AB 1893 section).

`tests/ab2011.test.mjs` checks every AB 2011 figure against the statute text.

## Housing element compliance and AB 1893 (builder's remedy)

Every parcel report lists **whether HCD has found the jurisdiction's housing element in compliance**, read live on each lookup from HCD's own [Housing Element Compliance Report](https://data.ca.gov/dataset/housing-element-compliance-report) on the state open data portal. It has one row per city and county, HCD refreshes it as reviews are completed, and data.ca.gov's API is open to browsers. HCD's Power BI dashboard shows the same report and is not used. For unincorporated land the county's element is reported; the seven places where the state's city-limit names differ from HCD's spelling (for example Carmel-by-the-Sea / "CARMEL") are mapped in [`src/lib/ab1893.js`](src/lib/ab1893.js).

A third tab, **AB 1893**, applies the builder's remedy (Gov. Code § 65589.5 as amended by AB 1893, Stats. 2024 ch. 268; current text, amended by SB 838 in 2025, is in [`data/statute/GOV-65589.5.txt`](data/statute/GOV-65589.5.txt)):

- **Out of compliance** (HCD: "Out" or "Enforcement Out"): the tab computes the builder's-remedy density for the parcel: the greatest of 50% above the jurisdiction's default density (§ 65583.2(c)(3)(B)), three times the density the zoning allows (where the city's layer publishes it), and the density the housing element gives the site (where the layer publishes it), plus 35 du/ac near a major transit stop, in a very low vehicle travel area or in a high-resource tract (§ 65589.5(h)(11)(C)). It turns that into units on the lot, then lists the affordability options (§ 65589.5(h)(3)), how the city must treat the project (§ 65589.5(f)(6)) and the remaining conditions.
- **In compliance** ("In" or "Conditional"): the builder's remedy is not available, so AB 1893 adds no density beyond zoning. The tab lists what the Housing Accountability Act still protects: housing element sites (§ 65589.5(f)(8)), affordable projects (§ 65589.5(d)), code-compliant projects (§ 65589.5(j)) and vesting by preliminary application (§ 65589.5(o)).

**Default densities** come from Appendix 1 of HCD's memo [*Default Density Standard Option – 2020 Census Update*](https://www.hcd.ca.gov/community-development/housing-element/housing-element-memos/docs/defaultdensity2020censusupdate.pdf) (Mar. 21, 2022). HCD publishes that list only as a PDF and it changes once a decade (with the 2030 Census), so it is transcribed into [`data/hcd-default-density.json`](data/hcd-default-density.json) by `python3 scripts/hcd-default-density.py`, which reads the PDF's word positions to tell the 10 / 15 / 20 / 30 du/ac columns apart. The memo omits Eastvale, Jurupa Valley and Mountain House; their class follows from the memo's county table and § 65583.2(e)–(f), and the report says so.

**High-resource areas** (one of the three ways to the +35 du/ac) come from the **CTCAC/HCD Opportunity Map, 2026 edition**. CTCAC publishes it as a summary workbook on its own server (linked from [treasurer.ca.gov/ctcac/opportunity.asp](https://www.treasurer.ca.gov/ctcac/opportunity.asp) and from the [mapping tool](https://belonging.berkeley.edu/2026-ctcachcd-affh-mapping-tool) UC Berkeley's Othering & Belonging Institute built for CTCAC and HCD), with no query service, so its designations are transcribed into [`data/opportunity-map.json`](data/opportunity-map.json) by `python3 scripts/opportunity-map.py`. On each lookup the parcel's 2020 census tracts and block groups are found live from the Census Bureau (TIGERweb), using the parcel shrunk 1.5 m so a tract that only touches its edge doesn't count. A High or Highest Resource tract decides the +35 du/ac. In rural areas the map designates block groups rather than tracts; a high-resource rural block group is flagged rather than decided, because the statute says "census tract". When CTCAC adopts the 2027 edition (a draft as of November 2026), update the URL in the script and rerun it.

**Major transit stops** (the second way to the +35 du/ac, and AB 2011's 80/70 du/ac tier) come live from **Caltrans's statewide [High Quality Transit Stops](https://www.arcgis.com/home/item.html?id=f6c30480f0e84be699383192c099a6a4)** layer, built by Caltrans (Cal-ITP) from every transit agency's GTFS schedule. Only existing major stops count: rail, bus rapid transit and ferry stations, and intersections of two or more bus routes running every 20 minutes or better at peak. The roughly 4,000 planned stops Caltrans takes from MPO regional plans are left out, because Pub. Resources Code § 21064.3, as amended by AB 2553 (2024), no longer counts them. Any stop within ½ mile of any part of the parcel qualifies; the report gives the nearest one and its distance.

**Very low vehicle travel areas** (the third way, and also AB 2011's 80/70 du/ac tier) are urbanized areas where residents' VMT per capita is below 85% of the regional *or* the city average, measured by travel analysis zone, hexagon or grid (§ 65589.5.1(b)(6); the density bonus law uses the same definition, § 65915(o)). "Region" means the MPO's area, or the county where there is no MPO. Each is read live from the agency's own layer, and the parcel must also be in a Census Bureau urban area:

| Region | Source | Geography, year | Comparison |
|---|---|---|---|
| Bay Area | MTC, Plan Bay Area 2050+ | TAZ, 2023 | regional (mean computed live from all 1,454 zones) |
| Sacramento region | SACOG | grid, 2020 | regional (SACOG's ratio field) |
| San Diego | SANDAG, 2021 Regional Plan model | TAZ, 2025 model year (the latest not in the future) | regional (SANDAG's % of mean) |
| Fresno County | Fresno COG's 2025 VMT screening tool, hosted by its consultant LSA (credited "LSA, FCOG") | TAZ, 2025 | regional (county mean on each row) |
| Madera County | Madera CTC's web map (layer stored in the map; no feature service) | TAZ | regional (mean computed from the map, 10.0) |
| Merced County | LSA's 2022 VMT screening tool for Merced County (client not named; **third-party host**, no MCAG layer found) | TAZ, 2022 | regional (county mean 12.70) |
| Butte County | BCAG's SB 743 tool, hosted by CSU Chico's NSPDC | TAZ, 2020 | regional (applies once Butte parcels are covered) |
| San Bernardino County | SBCTA's VMT screening tool (SBTAM), plus SCAG's data from the statewide compilation below | TAZ, 2019 (city); 2021 (SCAG region) | both: city from SBCTA, regional from SCAG |
| City of Los Angeles | Department of City Planning, AB 2334 map | SCAG TAZ | the City's own determination |
| Rest of the SCAG region (LA, Orange, Riverside, Ventura, Imperial counties) | SCAG's data, from the statewide compilation below | SCAG TAZ, 2021 | regional (SCAG-wide average, 20.8 miles) |
| Kern, Tulare, Stanislaus, San Joaquin, Kings, AMBAG, Santa Barbara, San Luis Obispo, Shasta, Tahoe, and counties with no MPO | **Fallback:** the Caltrans statewide travel model (2020), from the statewide compilation below | statewide-model zones | shown with **?**, never decided (see below) |

Where a layer gives only one comparison and the site is above 85% on it, the test stays undecided, because the other comparison could still qualify it. A zone with no residents in the travel model has no figure.

**The statewide compilation.** Where no MPO publishes its own layer, the site uses the compilation built for the Governor's Office of Land Use and Climate Innovation's (LCI) Site Check tool: *Below Regional Average VMT Per Capita, California, Version 2.1* (Conservation Biology Institute, May 2023, CC BY-NC 3.0), made from Caltrans's statewide model and data from BCAG, Fresno COG, MCTC, MTC, SACOG, SANDAG and SCAG. The original is on Data Basin behind a login, and LCI's tool sits behind reCAPTCHA, so the site reads the identical copy Rincon Consultants published on ArcGIS Online, and says so on the report. It lists only zones below their regional average. Its MPO-sourced rows agree with the MPOs' own layers (for example Berkeley, 4.71 vs MTC's 4.64 miles), so they decide the test; they are used for the SCAG region, where SCAG publishes nothing itself. **Its Caltrans-model rows do not agree:** where a regional model also exists they run two to three times lower (in Merced, 46% against 104% of the county average for the same place), so they would mark most of Redding or Ukiah as very low VMT. They are shown with "?" and the reason, and never add the 35 du/ac. Caltrans's own public download is a 2015 spreadsheet without zone boundaries (its boundary viewer no longer exists), so it can't be used either. For each region, the newest public source is used: an MPO's own layer wherever it is as new as or newer than the compilation.

**Housing element sites** come live from the statewide inventory the Department of General Services maintains for HCD under SB 6 (Gov. Code § 65583.3), built from every jurisdiction's electronic sites inventory: Table A (sites the element relies on, 274,000 parcels) and Table B (sites to be rezoned, 251,000). Where the element is out of compliance, the site's density in the inventory is the third builder's-remedy density (§ 65589.5(h)(11)(C)(i)(III)). Where it is compliant, the tab says whether the parcel is an inventory site for lower- or moderate-income housing, which keeps builder's-remedy-like treatment (§ 65589.5(d)(5)(A), (f)(8)).

**Not checked yet:** very low vehicle travel areas decided from regional-model data in the areas of Kern COG, TCAG, StanCOG, SJCOG, Kings CAG, AMBAG, SBCAG, SLOCOG, Shasta RTA, TRPA and the counties with no MPO (only the Caltrans-model fallback exists there, shown as "?"); the city-average comparison wherever the source gives only the regional one;. Each is listed on the tab as not checked, and the cap is shown both with and without the bump. `tests/ab1893.test.mjs` checks each figure against the statute text.

## Previews, merging, and undoing

- **The live site is always the `main` branch.** Nothing on another branch changes it.
- **Work in progress lives on its own branch** and is published as a preview next to the live site. For example, `claude/ab2011` appears at `https://samalcorn3.github.io/SB-79-parcels/preview/ab2011/`. Branches to preview are listed in `PREVIEW_BRANCHES` in [`.github/workflows/pages.yml`](.github/workflows/pages.yml).
- **To adopt a branch:** open a pull request from it into `main` and merge it.
- **To drop a branch:** close its pull request, or never open one. The live site is unaffected.
- **To undo something already merged:** open the merged pull request on GitHub and click **Revert**. GitHub creates a new pull request that reverses it; merge that. Nothing is lost, since every past version stays in the history.

## Known limitations

- **Not a zoning determination.** Confirm with the local planning department.
- **SANDAG's map is a draft.** It also has no 200-ft layer, so San Diego adjacency is computed live from SANDAG's stop points.
- **SACOG's zone layer has no tier field.** All SACOG stops are treated as Tier 2, since SacRT is light rail per HCD's March 2026 advisory and the region has no heavy rail.
- **SCAG commuter-rail zones** follow HCD's advisory method, which counts all services at a station. They are flagged in the report.
- **Setbacks and lot coverage.** SB 79 sets no numeric values for these. Local objective standards apply as long as they don't physically preclude the SB 79 density and FAR. The report shows local zoning where a county or city publishes it (San Francisco, Sacramento County, City of San Diego, and unincorporated LA County).
- **Partial registry.** Most cities have not published parcel-level exclusion layers. See [docs/METHODOLOGY.md](docs/METHODOLOGY.md).

## Layout

```
data/sources.json        endpoints and field mappings (MPOs, counties, boundaries, geocoder)
data/standards.json      § 65912.157 standards and provisions, transcribed from the statute and tested against it
data/statute/            current text of §§ 65912.155–65912.162 from the leginfo export, plus manifest
data/jurisdictions.json  local ordinances / TODAPs and HCD findings
src/lib/                 browser + Node library (ArcGIS/Socrata clients, zones, standards, policy, lookup)
src/ui/                  Leaflet map and report rendering
scripts/                 CLI lookup, source checker, HCD watcher, statute puller, browser smoke test,
                         parcel-discovery/ and zoning-discovery/ (finding county parcel and city zoning layers)
tests/                   node:test unit tests
```
