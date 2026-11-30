# Handoff notes (for the next Claude session)

Last updated 2026-11-29 (fifth session). Read this first, then README.md and docs/METHODOLOGY.md.

**Current task (user, 2026-11-29): expand AB 2011 and local zoning to the rest of California, outside the eight SB 79 counties.** Started in the fifth session: the code now handles counties with no SB 79 map, 39 counties' parcels are added (47 counties in all), and 97 zoning files cover 66 cities and unincorporated land in 31 counties there. Coverage: 202+ of 482 cities and about 75% of the state's population have zoning; 98.3% of the population can be looked up (`NODE_USE_ENV_PROXY=1 node scripts/coverage-stats.mjs --missing`). Continue from item 0 under Open work.

## Repository and branches

- `main` — the live site, https://samalcorn3.github.io/SB-79-parcels/. GitHub Pages deploys it on every push (`.github/workflows/pages.yml`: separate build and deploy jobs with one retry, a fix for GitHub's "No artifacts named github-pages" race).
- `claude/sb79-tod-gis-map-suvz1y` — SB 79 work branch. Fully merged into `main` (PRs #8, #9).
- `claude/ab2011` — **all current work**: AB 2011, site exclusions, zoning, land use, the SB 79 / AB 2011 tabs, and the zoning watch. **Not merged into `main`.** Previewed at https://samalcorn3.github.io/SB-79-parcels/preview/ab2011/ (pages.yml on `main` publishes `PREVIEW_BRANCHES`; `preview-trigger.yml` on the branch redeploys on push).
- The user is not experienced with GitHub. Give compare links (e.g. https://github.com/samalcorn3/SB-79-parcels/compare/main...claude/ab2011) and plain instructions. Don't open PRs unless asked. They merge themselves.
- The daily monitor (`monitor.yml`) runs from `main` only. The new zoning watch runs only after `claude/ab2011` is merged.

## The user's standing requirements

- **Primary, authoritative, current sources only.**
  - No regional compilations (SCAG, MTC/ABAG zoning were removed for this reason).
  - No republished copies (CDFW's copy of the USFWS wetlands map was removed).
  - No third-party sites, except local zoning where the city publishes none (labelled; see item 1).
  - Zoning layers last edited before 2023 are used only when the city has nothing newer, and are flagged on the report.
- **Live data, never snapshots.** Every lookup queries the agency's server.
- **Statute text from leginfo, not HCD guidance.** Use the bulk export via `scripts/statute.py`, since leginfo's website blocks automated requests.
- **Fire zones from the State Fire Marshal.** Overlap of 99.5% or more counts as "within"; partial overlap is "unconfirmed", because the statute has no partial-overlap rule.
- **SB 79 and AB 2011 kept clearly separate in the UI** (tabs).
- **Prefer decided answers over "check it yourself".** Where data can't decide a test, say exactly why.

## Things not to do

- Don't bypass bot protection or spoof user agents. Earlier attempts were refused. Leave these sources out instead:
  - Burbank's and leginfo's sites are behind Cloudflare.
  - Sacramento County's own server returns 403 (its zoning is now read from the county's ArcGIS Online organisation instead).
- Don't scrape HCD's Power BI dashboard.
- Don't put model names in commits or PRs.

## Where things live

| Topic | Files |
|---|---|
| SB 79 | `data/sources.json` (MPOs, county parcels, boundaries, fire); `data/standards.json`; `data/jurisdictions.json` (first-hand registry of ordinances, TODAPs, HCD letters); `src/lib/{lookup,policy,standards,zones,fire}.js` |
| Site exclusions, § 65913.4(a)(6) | `src/lib/exclusions.js`; `sources.json` → `siteExclusions`. Applies to SB 79 streamlined approval, and to AB 2011 except clause (A)(iv). |
| AB 2011 | `src/lib/ab2011.js`; `src/lib/row.js` (right-of-way width from parcels); Caltrans functional class; Census urban areas |
| Zoning | `data/zoning/<id>.json` (one file per jurisdiction: layer, fields, rules); `data/zoning.json` (shared classes and description rules, plus the index built by `npm run zoning:index`; 143 jurisdictions); `src/lib/wfs.js` (GeoServer/WFS sources); `scripts/zoning-coverage.mjs` (docs/ZONING-COVERAGE.md); `scripts/zoning-classify.mjs`; `scripts/zoning-discovery/`; `src/lib/zoning.js`; `scripts/check-zoning.mjs` (daily newer-layer watch; `reviewedAlternatives` records reviewed non-replacements) |
| Assessor land use (75% urban perimeter, industrial neighbours, 1–4 units) | `src/lib/landuse.js`; `sources.json` → `counties[].parcels.landUse`. Los Angeles and Sacramento counties only, since San Diego and Alameda publish numeric codes with no legend. |
| Housing element / AB 1893 | `src/lib/ab1893.js` (HCD compliance, live from data.ca.gov; builder's-remedy density); `data/hcd-default-density.json` (from HCD's 2022 memo via `scripts/hcd-default-density.py`); `data/opportunity-map.json` (CTCAC/HCD Opportunity Map via `scripts/opportunity-map.py`); `data/statute/GOV-65589.5.txt`, `GOV-65585.txt`; `tests/ab1893.test.mjs` |
| UI | `src/ui/{app,report,maplayers}.js`, `assets/app.css` |
| Tests | `npm test` (86 pass); `scripts/zoning-spot.mjs` (live spot check of a zoning file); `scripts/browser-smoke.mjs` (Playwright; set `SMOKE_BASE=<url>` to test the published preview); `scripts/check-sources.mjs` |

In this cloud environment, Node scripts need `NODE_USE_ENV_PROXY=1`. Network hosts are allow-listed in the environment settings, so add a host before querying a new city server.

## Open work

- **User directive (seventh session): every statutory requirement that can be checked online is checked automatically, for every municipality. No checklists, no restating the statute; where something truly can't be decided, say what fact is missing.** Progress and the remaining programme:
  - **Neighbouring uses (75% urban perimeter, industrial neighbours, existing housing).** Done: LA and Sacramento (assessor), City of Fresno (city parcel layer `landUseLayers`), and nine counties via the shared description classifier `DEFAULT_RULES` in `src/lib/landuse.js` (Sonoma, Tulare, Solano, Santa Barbara, El Dorado, Colusa, Yolo, Placer, Santa Cruz). Also done: Alameda (Assessor legend in `landUse.legend`), San Diego (SANDAG Land Use 2025, `landUseLayers` join 'point'), Orange/Riverside/San Bernardino/Ventura/Imperial (SCAG Existing Land Use 2024 by code family; legend from SCAG's 2020 Annual Land Use renderer). Also San Francisco (SF Planning land use database on DataSF, Socrata path, unit counts) and Santa Clara/San Mateo/Contra Costa/Marin/Napa (MTC Existing Land Use 2020). Judgement call: MPO land-use inventories (SANDAG, SCAG, MTC) are the MPOs' own products, not copies of city data, so they're used where the county publishes no usable use; flag to the user if they object. To do: counties whose parcel layers carry only use *codes* need each county's legend (assessors rarely publish them online): San Diego (`nucleus_use_cd`, `asr_landuse`), Alameda (`UseCode`; legend at propinfo.acgov.org/UseCodeList), Contra Costa (`USE_CODE`), San Joaquin (`USECODE`), Napa, Madera, Imperial, Siskiyou, Tuolumne, Monterey (`Land_Use_Code`), San Benito, Calaveras, Mendocino (`CLASS_CD`). Counties still without a use source: Kern, Fresno County outside Fresno city, Stanislaus, SLO, Shasta, Yuba, Sutter, Mono, Merced, Lake, Humboldt, Mariposa, Alpine, Lassen, Del Norte (no use field), and the code-only counties without a published legend (San Joaquin, Monterey, Madera, Siskiyou, Tuolumne, San Benito, Calaveras, Mendocino); try SACOG (Sutter, Yuba) and the San Joaquin Valley COGs for land-use inventories: look for separate assessor-use services or city existing-land-use layers (as Fresno's), largest cities first. The network allowlist is at its size limit; swap out unused hosts (grep `data/ src/ scripts/` first).
  - **Vacant land, former urban use, and housing demolished in the past 10 years (§ 65912.111(c) former uses; § 65912.121(h)(2)).** Permit histories: city open-data permit APIs (LA LADBS, SF DBI, San Diego DSD, San José, Oakland, Sacramento, Long Beach, Fresno…). Not started.
  - **Statewide registers.** Done: National Register (NPS `mapservices.nps.gov`) and HUD LIHTC projects (`src/lib/siterecords.js`), whole-parcel-in-urban-area geometry for unincorporated sites. To do: California Register (OHP publishes no GIS; BERD lists by county), local historic registers (city layers, e.g. LA HCM, SF landmarks), CTCAC/HCD covenant lists beyond LIHTC, rent-control cities and rental registries (LA RSO, SF, Oakland), mobilehome parks (HCD's own list; only a CalOES copy found), ~~housing element sites inventories~~ done: DGS's SB 6 inventory (Tables A and B, `housingElement.sitesInventory`), found after the user pointed out it exists.
  - **Neighbourhood/specific plan areas (§ 65912.111(g)).** City plan-area layers (e.g. Fresno `Specific_Plan_Areas`). Not started.
  - **Genuinely not online:** AB 52 tribal cultural resources (confidential consultation) — now decided automatically when the site is developed (the test applies only to vacant sites).

- **AB 1893 tab (sixth session): leads.**
  - **Done: CTCAC/HCD Opportunity Map (2026 edition).** CTCAC's summary workbook (`treasurer.ca.gov/.../2025-11/summary_file.zip`) → `data/opportunity-map.json` via `scripts/opportunity-map.py`; tract/block group live from TIGERweb. The mapping tool's own GeoJSON (belonging.berkeley.edu, 39 MB, no CORS) is not usable live. The 2027 edition is a draft; when CTCAC adopts it, update `SUMMARY`/`EDITION` in the script and rerun. (`www.treasurer.ca.gov` and `belonging.berkeley.edu` are now on the network allowlist.)
  - Housing element sites inventories (for (h)(11)(C)(i)(III) and § 65589.5(f)(8)): HCD's "Housing Element Open Data Project and SB 35 Determination" dataset on data.ca.gov may hold them; not yet examined.
  - **Done: major transit stops** from Caltrans's statewide layer (`caltrans-gis.dot.ca.gov/.../CHrailroad/CA_HQ_Transit_Stops`), and **very low vehicle travel areas** from MTC, SACOG, SANDAG and the City of LA (`sources.json` → `housingElement.vmtAreas`). Both also feed AB 2011's density/height tiers.
  - **Done (seventh session): VMT layers for Fresno COG (LSA-hosted, 2025), Madera CTC (web-map JSON), Merced County (LSA-hosted, 2022, client not named: labelled third-party), BCAG (CSU Chico NSPDC; Butte parcels not covered yet) and SBCTA (city comparison only).** Hosts `gis1.lsa.net`, `nspdcwebsrv.csuchico.edu`, `gis.gosbcta.com` added to the allowlist.
  - **Done (seventh session, later): statewide fallback** from LCI's Site Check compilation (Rincon's ArcGIS Online copy of CBI's Data Basin dataset `4e189c878e094cbfb0a000ae8ad04948`; Data Basin needs a login, its map service points to a private IP). MPO-sourced rows decide (checked against MTC and LA City layers); Caltrans-model rows are shown "?" because they run 2–3x below regional models (Merced comparison). SBCTA gets the SCAG regional comparison from it. SANDAG switched to its 2025 model year. User's instruction: use the most up-to-date authoritative public data per parcel, with the Caltrans-model fallback clearly labelled.
  - VMT leads still open: regional-model VMT for Kern COG, TCAG, StanCOG, SJCOG, Kings CAG, AMBAG (Santa Cruz County has a Kimley-Horn screening map), SBCAG, SLOCOG, Shasta RTA, TRPA and non-MPO counties; city-average comparisons (WRCOG, CVAG, OCTA, VCTC consultant tools may give them). Caltrans's own public CSTDM file is a 2015 spreadsheet (`dot.ca.gov/-/media/.../vmt-analysis-2015-11-19.xlsx`) and its TAZ boundary app is gone. Hosts added: `dot.ca.gov`, `databasin.org`; removed `sitecheck.lci.ca.gov`, `belonging.berkeley.edu` (allowlist is at its size limit).
  - SANDAG's layer also holds model years 2025/2035/2050; the base year (2016) is used as "existing development". If SANDAG publishes a newer base year, switch `where` in `sources.json`.

0. **Statewide expansion (current task; started in the fifth session).**
   - **Done: code.** A county entry with no `mpo` (`sb79Status: "not-applicable"`) skips the SB 79 zone, stop and standards queries (`lookup.js`: `sb79Applies`, `sb79NotApplicable`; `sources.json` → `sb79Applicability` cites HCD's advisory, which names the seven counties). The SB 79 tab says SB 79 does not apply. The report opens on AB 2011 without overwriting the visitor's saved tab. AB 2011's density note says the major-transit-stop test is not checked there. A county not in `sources.json` gets "not covered yet" and the list of covered counties. Tests: `tests/statewide.test.mjs`; `scripts/browser-smoke.mjs` checks a Santa Rosa lookup.
   - **Done: parcels for 36 counties** (README Coverage lists each with its publisher): San Bernardino, Fresno, Sonoma, Stanislaus, Tulare, Solano, Santa Barbara, El Dorado, Imperial, Shasta, Mendocino, Lake, Sutter, San Benito, Colusa, Siskiyou, Tuolumne, Mariposa, Alpine, Lassen, Riverside, Contra Costa, Ventura, San Luis Obispo, Monterey, Marin, Napa, Yolo, Humboldt, Madera, Yuba, Mono, Kern, Placer, Del Norte, San Joaquin.
     - All are the county's own layer (assessor, county GIS or IT), current, with CORS.
     - Riverside uses the Assessor-Clerk-Recorder's layer in the county's ArcGIS Online organisation (last edited 2025-01-31). `gis.countyofriverside.us` is behind a Cloudflare challenge (not bypassed).
     - Kern's Assessor publishes a new layer each year (`Assessor_Parcels_Land_2026_gdb`); update the URL when the 2027 layer appears.
   - **Done (later in the session): Santa Cruz, Merced, Calaveras** after their county servers were allowlisted (47 counties in all).
   - **Not covered yet (11 counties).**
     - Nevada (`gis.nevcounty.net`) and Inyo (`gis.inyoco.com`) did not answer; retry.
     - Kings, Butte, Glenn, Plumas, Modoc, Sierra, Trinity, Tehama, Amador: only others' copies were found (Tehama Transportation Commission, Trinity RCD, Amador Fire Safe Council, university accounts). Try web searches for each county's own GIS server.
   - **Tools.** `scripts/parcel-discovery/by-county.py "<County>"` (ArcGIS Online search with each layer's owning organisation), `profile.py <layer>` (fields, edit date, CORS), `scripts/add-county.py <entries.json>`, `scripts/check-counties.mjs [ids]`. An ArcGIS Online account `GDITAdmin` indexes "Parcels - CA - <County>" items pointing at county servers. It was a good starting list, but many of its links are stale.
   - **Done: zoning (97 files outside the SB 79 counties).** `docs/ZONING-COVERAGE.md` lists them.
     - 66 cities, each from the city's own ArcGIS Online organisation or server, except these labelled third-party copies:
       - Delano: QK Inc., which staffs the city's planning department.
       - Merced and Atwater: County of Merced.
       - Novato: Marin County open data.
       - Hollister: San Benito County.
       - Moorpark and Simi Valley: County of Ventura.
       Each was used only because no layer of the city's own was found.
     - Unincorporated land in 31 counties, from each county's own layer. Several counties publish zoning only on their parcel layer (San Bernardino, Santa Cruz, Lake, Colusa, Calaveras, Sutter, Tuolumne, San Benito, Mono, Humboldt).
     - New zoning-file options: `where` (Fresno County's regional layer holds three agencies; the county file reads `AGENCY_CODE = 'CY'`) and `split` (a field that packs several zones, e.g. `"C-1; PR"`, is classified zone by zone).
     - Zones without a confident rule end in a catch-all `unknown` rule, so they show "check" rather than a decision.
   - **Coverage numbers.** `scripts/coverage-stats.mjs` (Census 2020 via TIGERweb) reports the share of cities and of the population covered, and with `--missing` the largest cities still without zoning.
   - **Sweep.** Searching ArcGIS Online for every item titled zoning/zone with a California extent (`bbox=-124.5,32.4,-114.0,42.1`, about 4,000 items) and matching the owning organisation to missing cities found Apple Valley, Woodland, San Jacinto, Cathedral City, Temecula, Tracy and Pittsburg in one pass.
   - **Method that worked.**
     - `by-name.py` and `by-org.py` (ArcGIS Online) for most cities.
     - Web searches for city GIS servers, which turned up Bakersfield, Oxnard, Thousand Oaks, Tulare, Stockton and San Bernardino.
     - **Always run `scripts/zoning-spot.mjs "<id>::<where>"`** before committing. It looks up a parcel inside a chosen zone. It caught Ripon (Wisconsin), the Bakersfield parking-overlay misread and Napa's "downtown" generic misread. Same-named places rejected: Ripon WI, Auburn AL, Sanger TX, Lodi WI, Ephraim UT ("Eureka"), Arlington TX ("Lake Elsinore").
   - **Zoning still to do (leads):**
     - **Stockton:** `gisportal.stocktonca.gov` (allowlisted) returns 404 pages for every service path; retry later. A CSUS student copy ("Stockton Zoning 2023") exists but is not a source.
     - **Modesto:** the sweep found `gis.modestogov.com/arcgis/rest/services/ExternalServices/Zoning_External/MapServer` (allowlisted), but the server returned 404 pages; retry.
     - **Corona:** its city server has only land-use categories; its ArcGIS Online `Zoning_Designations` covers commercial parcels only.
     - **West Sacramento:** `gis.cityofwestsacramento.org/server/rest/services/Zoning/FeatureServer/0` (allowlisted) is the city's own layer, but it sends no CORS header, so browsers are refused; the city would need to allow the site's origin.
     - **Moreno Valley:** its own `MoVal_Zoning_view` has only general land use; El Monte and Yorba Linda layers are partial.
     - **Orinda, Walnut Creek, Morro Bay:** layers found, but the owner is not identified.
     - **Petaluma:** only Sonoma County's static copy (kept for septic permitting) and M-Group's *proposed* zoning; wait for the city's adopted layer.
     - **Ojai:** the county-hosted layer has no zone field.
     - **ArcGIS Urban models** (Chino Hills, Rialto, Simi Valley): zones carry a `ZoneTypeID` that needs a join to the model's zone-type table, which the site does not support.
     - **Pittsburg:** its server carries a no-redistribution notice; left out.
     - **Ukiah** (partial layer), **Yuba City** (no zone field), **Los Banos** (UC Davis copy), **Madera** (KML-style layer): not used.
     - **No layer found yet:** Santa Rosa, Moreno Valley, Salinas, Concord, Roseville, Temecula, Antioch, Richmond, Simi Valley, Modesto, Jurupa Valley, Rialto, Hesperia, Chino Hills, Upland, Hemet, Indio, Tracy, Turlock, Davis, Woodland, Petaluma and others. `docs/ZONING-COVERAGE.md` lists every city.
     - **Unincorporated still to do:** Riverside County (server behind Cloudflare; its ArcGIS Online organisation has no zoning layer), San Joaquin (its `Zoning_Designation` layer is empty), El Dorado (`Zoning` last edited 2021; check `ZoningAll`), San Luis Obispo, Madera, Del Norte (zoning split into coastal and non-coastal layers, but a file takes one URL), Lassen, Yuba.
   - **Coverage doc.** `npm run zoning:coverage` now lists every city in all 44 counties (several hundred rows). Consider splitting it by county.
   - Excluded compilations, as before: the state's "California Statewide Zoning" datasets (LCI/OPR) and SCAG/MTC zoning are never sources, only discovery aids.
1. **Zoning for the eight SB 79 counties (done as far as public sources allow; reference for the method).**
   - The user asked to finish the eight counties before going statewide, and to keep the site fast by loading only the zoning needed. Zoning is one file per jurisdiction (`data/zoning/<id>.json`), fetched only when a parcel there is looked up.
   - Coverage: 137 of 197 cities, plus unincorporated Los Angeles, Orange, Sacramento, San Diego, San Mateo and Santa Clara counties (143 files). `docs/ZONING-COVERAGE.md` lists every city with its layer date and notes; regenerate it with `NODE_USE_ENV_PROXY=1 npm run zoning:coverage`.
   - **User's source policy for zoning (2026-11-24):** prefer the city's own current layer. If the city's only layer is older (last updated before 2023), use it and flag it on the report. If the city publishes no layer at all, use a copy hosted by an outside party as a last resort, with `thirdParty: {name, note}` so the report labels it. Regional compilations (SCAG, MTC/ABAG) remain excluded.
   - **Every parcel report has a "Local zoning" card** (src/ui/report.js `zoningCard`): zone, office/retail/parking answer, limits from the layer (`standards`) or the zone's name (`limitsFromText`), code-section link (`fields.link`), last update and basis (`layerUpdatedInfo`, `asOf`), provenance (`provenance()`), and caveats (`caveat`; `statusCap: "confirm"` for layers with known gaps).
   - Older city layers in use: Arcadia (2013), Azusa (2022), Fullerton (2017), Laguna Beach (2019), Menlo Park (2018), Monrovia (2018), Palmdale (2018), Tustin (2022), Irwindale (2019 zoning republished in SCAG format by the city).
   - Third-party layers in use: Santa Ana (Houseal Lavigne, the city's zoning-code consultant), Laguna Niguel (Economics Inc. account), Half Moon Bay (M-Group, the city's planning firm), Gilroy (Cal Poly student copy, 2021), San Fernando (CSU Northridge student map; titled "Zoning Parcels 2013"), Berkeley (UC Davis-hosted copy covering only a corridor study area), Colma (hosted by a consultant account), Norwalk (General Code's Maplink copy of the city's 2025-10 zoning shapefile; General Code republishes it under new dated service names, so check its `Maplink_GenCode` account when updating), Hillsborough (Houseal Lavigne's 2022 housing-element parcel layer; every parcel is RD).
   - Added in the fourth session: Westminster, Carson, La Cañada Flintridge (`gis.lcf.ca.gov`, parcel-based layer with no update date), Garden Grove and Imperial Beach (GeoServer), Norwalk and Hillsborough (third-party).
   - Leads worth rechecking: Compton (LA County `Cities/Compton_Viewer`, when the county server isn't rate-limiting); Santa Clarita (needs the city to allow the site's origin, below); Stanton and Redwood City (if they drop the login); El Monte and Lomita (if they publish adopted, citywide zoning).
   - Layers with caveats: Torrance (no H-DA1 district; Del Amo shows as R3, so results never decide the test), Lynwood (zone categories only), Carson (layer still lists pre-2024 districts as current alongside the zoning update’s districts; results always "confirm").
   - Still not covered (60 cities and unincorporated Alameda County; see docs/ZONING-COVERAGE.md): no layer found from anyone (most, including Mission Viejo, Compton, South Gate, Hawthorne, Morgan Hill; Compton's zoning may sit in LA County's `Cities/Compton_Viewer` service, see below); proposed or draft only (Lomita's layer has only a proposed-zoning field; El Monte's covers downtown only with a proposed-zone field; unincorporated Alameda County publishes only a draft); partial (Costa Mesa's consultant layers cover only housing-element sites); not a base zoning layer (Yorba Linda's city server has only an overlay layer); login required (Stanton; Redwood City's `gismapsproxy.redwoodcity.org` layer asks for a token); not for public sharing (San Dimas's layer metadata says so).
   - **LA County's GIS servers rate-limit with an Incapsula bot challenge.** `arcgis.gis.lacounty.gov` (and `public.gis.lacounty.gov`) answer a few requests normally, then return a challenge page to the same address for a while (seen 2026-11-29 from this cloud environment). The configured source is right: the county's own Z-NET app ("Find Your Zoning", updated 2026-11-26) reads the same layer, `DRP/ZNET_Public/MapServer/4`, and the county's open-data zoning download comes from the same server. It sends CORS for the site and carries a `Date_Updated` field. A visitor's lookup makes only a few requests, so it should normally pass; bulk scripts (`check:zoning`, `check:sources`, `zoning:coverage`) may hit the challenge and report the date as missing or the layer as failing. Retry later before acting on such a report. Not bypassed (standing rule). Compton's zoning may sit in the county-hosted `Cities/Compton_Viewer` service on the same server; worth a look when it answers.
   - **Santa Clarita: found but not usable from the site.** The city's own server has a current citywide zoning layer, `https://maps.santa-clarita.com/arcgis/rest/services/Zones/MapServer/30` (fields `NEWCODE`, `TYPE`, `JURIS`; Unified Development Code zones such as UR1–UR5, CC, CN, MX-C, BP, SP). Its ArcGIS Server restricts cross-origin requests to an approved list that does not include `https://samalcorn3.github.io`, so visitors' browsers are refused. Not worked around (it is the city's access setting). The fix is for the city to add the site's origin: the user could ask the city's GIS group (gis@santaclarita.gov). Once it sends `Access-Control-Allow-Origin` for the site, add `data/zoning/santa-clarita.json` with that URL; `maps.santa-clarita.com` is on the environment allowlist.
   - **GeoServer sources.** Garden Grove (`geonode.ggcity.org`) and Imperial Beach (`geonode.imperialbeachca.gov`) publish zoning through GeoNode/GeoServer, not ArcGIS. Their files carry `wfs: {typeName, geometryField}` and are queried as WFS 2.0 GeoJSON with a CQL `INTERSECTS` filter in EPSG:4326 lon/lat (`src/lib/wfs.js`); long shapes go by POST. Both send `Access-Control-Allow-Origin: *`. To find a GeoServer layer, read its `GetCapabilities`. Other cities may use GeoNode too (look for a `geonode.` host on the city's maps page).
   - **Code text.** municode, ecode360, amlegal and berkeley.municipal.codes return Cloudflare bot challenges, so they are not read (standing rule); those hosts were removed from the environment allowlist. codepublishing.com still serves plain pages (Torrance, Covina) but now redirects most cities to ecode360. Where the code can't be read, rules use the city's own zone descriptions from its layer (`generic: true`) and cite the code by title; `codeUrl` links to the official code where known. Where a layer's code and description fields disagree (West Covina, Culver City, Hermosa Beach, Lancaster), rules key on the code (`generic: false`).
   - Data notes: West Covina's parcel layer leaves about 1% of parcels without a 2024 zone. Layers with no edit date are read live from the city's own server (Vista, Dublin, Belmont, Los Altos, Newport Beach, Carlsbad, Foster City, Lancaster, unincorporated Orange County). Carlsbad, Foster City and Lancaster are reached through ArcGIS Online proxy URLs (`utility.arcgis.com/usrsvcs/...`); if a city rotates its proxy, `check:sources` will flag it.
   - Method (tools in the repo):
     - `python3 -I scripts/zoning-discovery/by-name.py "<City>"`, then `by-extent.py` and `by-app.py` for cities the first pass misses. Keep only layers from the city's own organisation (check the owner's other items, e.g. `/sharing/rest/search?q=owner:<name>`) or the city's own host. Watch for same-named places elsewhere (Lancaster OH, Norwalk IA and CT, Dublin OH, Albany Australia): check the extent's spatial reference.
     - Search ArcGIS Online by host account as well as by city: code publishers and consultants host city zoning for many places. Accounts found so far: `Maplink_GenCode` (General Code's Maplink; Norwalk), Houseal Lavigne (`74bZbbuf05Ctvbzv`; Santa Ana, Hillsborough, many others out of state), M-Group (Half Moon Bay). Check every such layer's extent: these accounts hold many cities, including same-named ones elsewhere.
     - `python3 -I scripts/zoning-discovery/by-org.py "<City>"` finds the city's own ArcGIS Online organisation(s) and lists every service there, including ones the search index omits; it found most of the late additions (Alhambra, Bellflower, Brea, Cerritos, Folsom, Saratoga…). Also try web searches for a city GIS server (`/server/rest/services`, `/arcgis/rest/services`), as for Westminster.
     - `python3 -I scripts/zoning-discovery/profile.py <layer url>` lists the zoning fields and values.
     - Check the edit date (2023 or later) and count blank zones. **Spot-check landmarks** (a regional mall, city hall, a downtown block) with a point query; that is how Torrance's gap was found.
     - Write `data/zoning/<id>.json`, run `npm run zoning:classify -- <id>` (every distinct zone under the rules), `npm run zoning:index`, `npm test`, and `ZONING_ONLY=<id> npm run check:zoning`. A city server must send `Access-Control-Allow-Origin` for the site's origin (check with `curl -H "Origin: https://samalcorn3.github.io"`).
     - New city hosts must be added to the environment allowlist first; the allowlist appears to have a size limit, so remove unused hosts when adding.
2. **User actions pending:**
   - Merge `claude/ab2011` into `main` when satisfied.
   - Optionally ask Santa Clarita's GIS group (gis@santaclarita.gov) to allow `https://samalcorn3.github.io` on its ArcGIS Server.
3. **Registry follow-ups needing first-hand documents:**
   - HCD letters for Pasadena, Burlingame, Oceanside, Glendale, Santa Monica, South Pasadena, Culver City, and Palo Alto.
   - Confirm LA Ordinance 188968.
   - Beverly Hills' status after July 2026.
4. **AB 2011 items still "confirm":**
   - Historic registers.
   - Neighborhood/specific plans: could use city specific-plan layers.
   - Tribal consultation.
   - Pre-2022 general plan industrial designation.
5. **Gaps elsewhere:**
   - Sea-level-rise clause (A)(iii) isn't mapped (NOAA layer unsuitable).
   - Water Board GeoTracker sites aren't checked: no public map service.
