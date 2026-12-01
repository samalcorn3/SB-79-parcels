# Methodology

## 1. Locating the parcel

1. **Address → point.** Addresses are geocoded with Esri's World Geocoding Service, restricted to California. Map clicks skip this step.
2. **Point → county.** The point is intersected with CDT's California county boundaries. If the county is not in `data/sources.json` (no live parcel layer from that county yet), the lookup stops and says so, naming the counties covered.
3. **Point → parcel.** The point is intersected with that county's parcel service. Where several parcels stack (condos, multi-level parcels), the largest parcel with an APN is used.
4. **Parcel → jurisdiction.** An interior point of the parcel (`turf.pointOnFeature`) is intersected with CDT's city boundaries. No match means the parcel is in an unincorporated area.

### Counties outside SB 79

SB 79 applies only in an urban transit county, one with more than 15 passenger rail stations in operation (§ 65912.156(q)). HCD's SB 79 advisory (Mar. 20, 2026) names the seven where § 65912.157 took effect; Orange is pending. Every other county in `data/sources.json` has no `mpo` and `sb79Status: "not-applicable"`. For those, the lookup skips the MPO zone, stop and standards queries. The SB 79 tab shows only that SB 79 does not apply, citing the advisory and § 65912.156(q), and the report opens on the AB 2011 tab without changing the visitor's saved tab. AB 2011, the § 65913.4(a)(6) site exclusions, the fire check and local zoning run as in the SB 79 counties.

One AB 2011 input changes. Inside an SB 79 county, a parcel in a TOD zone is within ½ mile of a major transit stop, which raises AB 2011's density to 80/70 du/ac and its height to 65 ft (§ 65912.123(b)(1)(E), (2)(E), (c)(4)). Outside, no layer here maps major transit stops (Pub. Resources Code § 21064.3). The report therefore gives the corridor-based figures and says the transit test was not checked; it does not treat the site as far from transit.

**Parcel sources.** Each county's layer must come from the county itself (assessor, county GIS or IT, including the county's own ArcGIS Online organisation), be current, and send CORS for the site. Copies held by others (consultants, special districts, universities, state agencies) are not used. `scripts/parcel-discovery/by-county.py` searches ArcGIS Online for a county's parcel layers and names each layer's owning organisation; `profile.py` reports a layer's fields, edit date and CORS; `scripts/check-counties.mjs` looks up one parcel per county the way the site does. A layer with no situs address is still used, and the report shows the geocoded address instead.

## 2. TOD zone

SB 79 measures distance "in a straight line from the nearest edge of the parcel… to a pedestrian access point" (Gov. Code § 65912.157(b)). A parcel is therefore in a zone exactly when its polygon **intersects** the MPO's buffer polygon. The lookup sends the parcel polygon to each MPO zone layer as a server-side `esriSpatialRelIntersects` query. The MPO's own server answers the question.

| MPO | Zone attributes | Adjacency (200 ft) |
|---|---|---|
| SCAG | `TIER`, `BUFFER` (200 Feet / 0.25 Miles / 0.5 Miles); "(Commuter Rail)" variants flagged | Published |
| MTC | `zone_label` ("Tier 1 - 200ft", "… Quarter Mile", "… Half Mile") | Published |
| SANDAG (draft) | Separate ¼- and ½-mile layers with a `Tier` field | **Computed:** a 200-ft distance query against SANDAG's stop points |
| SACOG | `buff_dist` (0.0378788 mi = 200 ft, 0.25, 0.5); no tier field | Published; every stop treated as Tier 2 |

A parcel can sit in several zones at once, such as Tier 2 adjacent and Tier 1 ¼ mile. The report lists them all. Each standard (height, density, FAR) is shown as the most permissive value among the applicable zones, along with the zone it came from.

If a city's population is known to be under 35,000, the ¼–½ mile band is removed (§ 65912.157(a)). SCAG's map already applies this rule. CDT's population field is often empty, so the rule rarely fires on its own.

### Map view

At zoom 17 and above, the map loads parcels in view from each county service. It classifies them in the browser against the same MPO zone polygons, which are fetched at full precision and clipped to the view. You can download the parcels in view as GeoJSON or CSV.

## 3. Local instruments and HCD

Each instrument in `data/jurisdictions.json` is evaluated with HCD's rules:

- `todap`: in force only if `local.status` is enacted or adopted **and** `hcd.status == compliant`.
- `exclusion-ordinance` / `implementing-ordinance`: in force if enacted or adopted **and** `hcd.status != noncompliant`.

Coverage is then checked:

- `jurisdiction-wide`: covers every parcel in the city.
- `arcgis`: the parcel's interior point is queried live against the city's published layer. San Francisco's exclusion layer gives the reason (`Exclusions_June122026`). The Los Angeles layer gives exemption and phasing flags, with field definitions taken from the layer's own aliases.
- `unknown`: the city has an instrument in force but no queryable parcel list. The report says "applies unless the parcel is on the city's exclusion list."

Precedence: an in-force ordinance that covers the parcel → **excluded**. Otherwise, an in-force TODAP that covers it → **TODAP**. Otherwise, an in-force ordinance with unknown coverage → **statute unless excluded**. Otherwise → **statute**.

## 3a. Fire hazard severity zones

Sources: CAL FIRE — Office of the State Fire Marshal, `FHSZLRA25_v1_All` (Local Responsibility Area, map of March 24, 2025, all phases; `FHSZ = 3` is Very High) and `FHSZSRA_23_3` (State Responsibility Area; every polygon is SRA land). The statute's criterion (§ 65912.161(b)(1)(D)) is "very high fire hazard severity zone … or within the state responsibility area", so either qualifies.

For each parcel, the overlapping fire polygons are fetched and the intersected area is computed in the browser. Overlaps under 1 m² are ignored, so lot lines that coincide with zone boundaries don't count. A registry instrument with `coverage.type = "criteria"` and `criteria: ["fire-hazard"]` covers any qualifying parcel. If the ordinance also has criteria that can't be computed (historic resources, low-resource areas), a non-fire parcel is reported as "unconfirmed" rather than "not covered".

## 3b. Site exclusions (§ 65913.4(a)(6))

All eleven checks run in parallel after the SB 79 report renders, each with a 15-second limit, so a slow agency server shows as "not evaluated" instead of holding up the page. Each layer is queried with the parcel polygon. Two queries per polygon layer tell "whole parcel inside" (`esriSpatialRelWithin`) from "partly inside" (`esriSpatialRelIntersects`). The statute doesn't say how a partly covered site is treated, so partial coverage is never marked ✗.

- **Farmland:** the Department of Conservation publishes each biennial survey as a separate service (`CaliforniaImportantFarmland_YYYY`). The newest year is read from the server's folder listing at query time, so a new survey is used as soon as it's published. `polygon_ty` P = Prime, S = Statewide Importance.
- **Coastal zone:** the Coastal Commission's digital boundary represents its adopted 1977 maps, which remain the legal boundary. Clause (A)(ii) is decided from the Commission's LCP segments: a certified LCP (`LCPCert` or `Effec_Cert` = Y) or a certified Land Use Plan (`LUPDate` set) means it doesn't apply. Areas of deferred certification and federal or tribal land are flagged ?.
- **Wetlands:** USFWS's own National Wetlands Inventory server only. Its firewall rejects some automated clients; if it doesn't answer, the check is shown as not evaluated rather than filled from a copy.
- **Hazardous sites:** DTSC's EnviroStor cleanup sites and hazardous waste facilities whose location point falls on the parcel. Points are approximate. EnviroStor is only part of the Cortese list; GeoTracker leaking-tank sites and Water Board orders have no public map service.

## 3c. AB 2011: zoning and neighbouring uses

**Zoning.** `src/lib/zoning.js` picks the city's own layer from the index in `data/zoning.json`, then the county's for unincorporated land, and fetches only that jurisdiction's file (`data/zoning/<id>.json`). Regional compilations are never used. It queries with the parcel shrunk by 1.5 m, so slivers along a shared boundary don't count as a second zone, and falls back to an interior point if a server refuses the shape. Most layers are ArcGIS services; a source with a `where` clause is limited to that jurisdiction's features (Fresno County's regional layer also holds the City of Fresno's and Clovis's zoning, so the county file reads only `AGENCY_CODE = 'CY'`); a source with `split` names a separator for layers that pack a split parcel's zones into one field (Santa Cruz County's `"C-1; PR"`), and each zone is classified separately; a source with a `wfs` block (Garden Grove, Imperial Beach) is a GeoServer layer, queried as OGC WFS with a CQL `INTERSECTS` filter (`src/lib/wfs.js`), and its update date comes from the latest value of its `updatedField`. Each zone is classified by the first matching rule. A rule matches either the zone code or, where the city publishes one (Los Angeles), the city's own zone category. Each report shows the zoning in its own card: the zone, the AB 2011 use answer, limits published in the city's layer (a source file's `standards` list maps those fields) or stated in the zone's name (`limitsFromText`), the code-section link (`fields.link`), the layer's last update with its basis (edit record, a date field, or a recorded `asOf` date), and its provenance (`provenance()`: the agency's own server or ArcGIS Online organisation, or a named `thirdParty`). Layers last updated before 2023 are flagged as older; a `thirdParty` layer is used only where the city publishes none; a layer with known gaps (`statusCap: "confirm"`, e.g. Torrance) never decides the test outright. Statutory test: "principally permitted" means the use may occupy more than one-third of the floor area without a conditional use permit, and parking counts even with one (§ 65912.101(u)).

**Neighbouring uses.** `src/lib/landuse.js` classifies each parcel from the county assessor's record. Los Angeles County gives use descriptions, dwelling units, and improvement value (no improvements = vacant). Sacramento County gives general and specific land use. It then walks the subject's perimeter in 5-ft steps. A point 3 ft outside each step that falls in a parcel is a touching neighbour. Otherwise a ray perpendicular to the edge finds the first parcel across the street, within 250 ft. Vacant, unclassified, and unmatched stretches are reported as undetermined. The 75% test is met if urban uses reach 75%, fails if they can't even counting undetermined stretches, and is flagged otherwise. San Diego and Alameda counties publish only numeric use codes without a legend, so those tests stay unflagged there.


**Demolitions and former uses.** `src/lib/permits.js` reads two kinds of record live. Statewide, HCD's Housing Element Annual Progress Reports (Table A2 on data.ca.gov, queried by SQL): every city and county reports each housing project it entitles or permits, with its APN and the units demolished or destroyed there, marked owner- or renter-occupied. Rows in the past 10 years are matched to the parcel's APN, allowing for trailing zero suffixes, a check digit, and lists of several APNs; a project reported in several years is counted once. Renter-occupied units *demolished* exclude the site from AB 2011's mixed-income path (§ 65912.121(h)(2)); units *destroyed* (by fire, for instance) or with tenure unreported are flagged; owner-occupied units are not reached. HCD's reports cover only demolitions for housing projects, so where a city publishes its building permits as an open-data API (San Francisco DBI, Los Angeles LADBS) every demolition permit on the parcel is read as well; those records do not say whether tenants lived there. The same records, read for each vacant neighbour, show what stood there before: a demolished housing unit, or a demolished building whose recorded use is urban, makes that stretch of perimeter a former urban use, which counts toward the 75% test on both paths (§ 65912.101(x): "current or former"). An empty record does not show a lot was never developed, so it leaves the stretch undetermined.

**Local base zoning as numbers, and the comparison.** `src/lib/localstandards.js` turns each zone's published limits into numbers (`measureOf`): a figure with its unit at the start of a value is the limit even if prose follows ("33 feet, see Zoning Code …"); figures tagged "FAR" are floor area ratios, and where several project types are listed the largest is used; "one unit per 1,800 sq ft" is lot area per unit, converted to units per acre; a value that is mostly words is a rule and gives no number; designator letters give none. A zoning file's `mapLimits` names a separate city layer for a limit (San Francisco's Height and Bulk Districts; for a "130/400" district the general 130 ft is used and the tower height noted). Where the zoning gives no density, the maximum density the city reported for the site in its housing element sites inventory is used, labelled. Units on the lot are the density times the lot area (rounded down, with a small tolerance so 1,800 sq ft per unit on 5,400 sq ft gives 3) or a per-lot cap if lower; floor area is the FAR times the lot area. On a split parcel the most permissive zone's figure is compared. `src/ui/compare.js` builds the table: local zoning; SB 79's § 65912.157 standards (greyed out where the parcel is in no TOD zone); AB 2011's mixed-income density and height (§ 65912.123; metropolitan figures where HCD assigns the jurisdiction the 30 du/ac default density, otherwise the non-metropolitan ones; greyed out where the path fails); and AB 1893's density cap (greyed out where the housing element is compliant). The highest figure among the remaining columns is highlighted in each row. The cities' zoning codes themselves could not be read: American Legal Publishing and Municode, which host most California codes, answer automated requests with a bot challenge, and the site does not get around it.

**HAA and SHRA tabs.** The Housing Accountability Act tab (`ab1893Card` in `src/ui/report.js`, tab id `ab1893` kept for saved preferences) leads with § 65589.5(j): the Local zoning figures are what a code-compliant project is entitled to. It then gives § 65589.5(d) (qualifying affordable and small projects; in a compliant jurisdiction, denial only on (d)(1)–(5), including inconsistency with both zoning and the general plan), housing element sites ((d)(5)(A), (f)(8)), the builder's remedy (shown in full when the element is out of compliance, folded otherwise), and § 65589.5(o) / § 65941.1. The SHRA tab (`src/lib/shra.js`) classifies each zone as multifamily, single-family, two-family or commercial from its code and description (`residentialType`; mixed-use zones count as multifamily, commercial and two-family zones are flagged), reuses AB 2011's urban-perimeter, urbanized-area, § 65913.4(a)(6) and existing-housing checks (the SHRA's § 66499.41(a)(9) list matches § 65913.4(a)(6) apart from the coastal zone), and computes the minimum homes as 66% of the greater of the zoning's maximum density and HCD's default density times the lot area, rounded up; more than 10 means the lot is too large. § 66499.41 as amended by SB 1090 (2026) is in force until January 1, 2027, when a second version takes over; re-run `scripts/statute.py --update` after that date.

**Zone densities from the housing element sites inventory.** Each jurisdiction's inventory (DGS's SB 6 Table A) lists sites with their current zone and the maximum density that zone allows, as the jurisdiction reported it. `inventoryZoneDensities` reads the figures for the parcel's zone from other sites in the same jurisdiction (the most common figure, with the range shown when they differ) and the Local zoning tab uses it where the zoning layer gives no density, labelled as such.

**Local historic registers and neighbourhood plans.** `src/lib/localrecords.js` reads each city's own layers, configured in `sources.json` → `cityRecords` (a city by name, or a county's for unincorporated land through `unincorporatedOf`). Registers come in four shapes: a layer whose every feature is listed (`kind: local`, e.g. LA's Historic-Cultural Monuments), a layer of designated districts (`kind: district`, e.g. HPOZs), a layer with OHP California Historical Resource Status Codes (`kind: state`; codes 1\* and 2\* other than 2C\* mean the resource is in the California Register, by listing or because it was formally determined eligible for the National Register, Pub. Resources Code § 5024.1(d)(1)), and a layer whose fields say which features are designated (`rules`, e.g. San José's inventory flags, Fresno's listing status, Riverside's designation type), where inventory-only entries (structures of merit, candidates) are noted as not a bar. A registered structure on the site makes the test conditional: demolishing it is barred, keeping it is not. Inside a district, the site's own contributor status is used where the city publishes it, and otherwise said to be unpublished. Plans: § 65912.101(t) counts specific, area, precise, urban village and master plans adopted before 2024 and within 25 years, and excludes community plans that together cover more than half the jurisdiction (Los Angeles, Sacramento and Fresno). A site in no mapped plan meets the test only where the city's layers cover every kind of plan it has (`plansComplete`, Los Angeles); elsewhere it is reported as none found. A site inside a plan is flagged with the plan's name and adoption year where the layer gives one; a plan adopted more than 25 years ago or in 2024 or later does not count, so the test is met.

**City land-use layers.** Where the county's parcel layer publishes no use, `sources.json` → `landUseLayers` names a city's own parcel-level existing-land-use layer (City of Fresno: its Parcels GIS Hub layer, updated weekly or so, `ExistingLandUse` codes). Its polygons around the site are read live and used as the neighbours for the 75% perimeter and industrial tests; the polygon containing the site's interior point gives the site's own use. Fresno's residential codes are density categories, so they count as urban uses but leave the site's 1–4-unit test (§ 65912.121(h)(4)) open. Freeways, roads, trails and open space are left unclassified. Neighbours outside the city (no record in the city's layer) count as undetermined.
## 3d. Housing element compliance and the builder's remedy (AB 1893)

- **Compliance.** HCD's Housing Element Compliance Report, queried live through data.ca.gov's datastore API (`datastore_search` filtered on `Jurisdiction`), plus `resource_show` for the date HCD last updated it. "In" and "Conditional" count as compliant; "Out" and "Enforcement Out" (an element whose finding HCD revoked, § 65585(i)(1)(C)) do not. Any other value, a missing row or an unreachable server gives "unknown"; the site never guesses.
- **Which jurisdiction.** The city from the state's city-limit layer, or the county for unincorporated land. Seven city names differ between that layer and HCD's report and are mapped in `src/lib/ab1893.js`.
- **Builder's remedy density (§ 65589.5(h)(11)(C)).** Greatest of: (I) 1.5 × HCD's default density for the jurisdiction (`data/hcd-default-density.json`, transcribed from HCD's March 2022 memo); (II) 3 × the zoning's density, used only where the city's layer states a density per acre or a lot area per unit; (III) the housing element's density for the site, where the layer publishes it. Where the zoning density is unknown the cap is reported as "at least". SB 79's density is shown separately as a possible "density allowed by … state law", not folded into the cap, since SB 79's density belongs to projects that meet SB 79's own conditions.
- **+35 du/ac (§ 65589.5(h)(11)(C)(ii)).** Three tests; any one decides "yes".
  - *Major transit stop within ½ mile* of any part of the site: an SB 79 TOD zone, or Caltrans's High Quality Transit Stops layer queried within 2,640 ft of the parcel polygon, filtered to `hqta_type LIKE 'major_stop%'` and excluding `mpo_rtp_planned_major_stop` (planned stops dropped from § 21064.3 by AB 2553). Distance is from the parcel edge.
  - *Very low vehicle travel area* (§ 65589.5.1(b)(6)): the parcel (shrunk 1.5 m) must touch a Census 2020 urban area and a zone whose residential VMT per capita is below 85% of the regional or the city figure. Layers and fields are configured in `sources.json` → `housingElement.vmtAreas`: `ratioField` (SACOG `VMTVAVG20`, SANDAG `pctmean`), `regionalField` (Fresno COG `vmt_mn`, Merced `VMT_CAP_MN`, BCAG `region_hb_vmt_pop_2020`), `regional: "computed"` (population-weighted mean of the whole layer: MTC; Madera CTC, whose layer is read from its web map's JSON and converted from Web Mercator), `cityField` (SBCTA `city_pavmt_pop_2019`, skipped for unincorporated zones), or `kind: "flag"` (City of Los Angeles, AB 2334). A zone with no population or no figure gives no answer. "No" needs both comparisons; with only one available, a site above 85% stays undecided.
    - *Fallback / regional supplement:* `sources.json` → `housingElement.vmtStatewide`, the LCI Site Check compilation (Version 2.1, layer 215 of Rincon Consultants' ArcGIS Online copy; only below-average zones). Queried when the parcel's region has no MPO layer, or when the MPO-area layer lacks a regional comparison (SBCTA). Rows with `Source_D_1` = "CalTrans Statewide Model" are flagged "?" and never decide; other rows (MPO data) decide. SCAG rows are reported against the SCAG region (their `MPO_Name` is the county subregion but `Reg_Averag` is SCAG-wide, 20.8). A zone absent from the layer is at or above its average or unmodelled, so it stays undecided.
    - *Newest source per region:* MTC 2023 (own) vs compilation 2021; SACOG 2020 (own, same as the compilation); SANDAG 2025 model year (own) vs compilation 2019; Fresno COG 2025 (own) vs 2020; Madera (own map) vs 2021; Merced 2022 (LSA tool) vs Caltrans model 2020; BCAG 2020 (own, same); SCAG 2021 (compilation only); LA City 2022 (own AB 2334 map).
  - *High or highest resource tract* on the 2026 CTCAC/HCD Opportunity Map: designations in `data/opportunity-map.json` (from CTCAC's summary workbook via `scripts/opportunity-map.py`); the parcel's 2020 tracts and block groups come live from TIGERweb (layers 6 and 8 of `tigerWMS_Census2020`). A high-resource rural block group is flagged "?" since the statute says "census tract".
  - AB 2011's 80/70 du/ac tier (§ 65912.123(b)(1)(E), (2)(E)) uses the same transit and VMT tests; its 65 ft height (§ 65912.123(c)(4)) only the transit test.
- **Units.** ⌊density × lot acres⌋, before any density bonus. The density bonus is then calculated on this density as the base (§ 65589.5(f)(6)(C)(ii)).

## 4. Sources for the legal rules

**Development standards and project requirements** come from the statute: Gov. Code §§ 65912.155–65912.162, current text, read from the Legislative Counsel's leginfo database export (`downloads.leginfo.legislature.ca.gov/pubinfo_2025.zip`, `LAW_SECTION_TBL`). The copy in `data/statute/` records each section's history line. § 65912.157 reads "Amended … by Stats. 2026, Ch. 100, Sec. 2 (SB 722), effective July 16, 2026". A diff against SB 79's chaptered text (`BILL_VERSION_TBL`, version `20250SB7984CHP`) shows the only substantive change is new paragraph (h)(3).

How the statute is applied:
- **Adjacency.** "Adjacent" means within 200 ft of a pedestrian access point (§ 65912.156(a)). Subdivision (e) adds +20 ft, +40 du/ac, and +1 FAR "prior to the application of Section 65915." Every adjacent parcel is within ¼ mile, so the intensifier is added to the tier's ¼-mile standards, (a)(3) or (a)(5).
- **FAR.** The statute bars local standards that "would physically preclude achieving a residential floor area ratio of up to" the figure. FAR is net habitable residential square footage divided by lot area (§ 65912.156(i), (l)).
- **Lot figures.** Minimum units = max(5, ⌈30 du/ac × acres⌉). Maximum units = ⌊density × acres⌋. Lot area is computed from the parcel polygon.

**Which instrument governs**:
- **TOD Alternative Plans**: the statute requires HCD approval, § 65912.161(d).
- **Ordinances**: HCD's SB 79 page holds that an ordinance it finds out of compliance stops governing. The statutory process is § 65912.160(d)(3)–(6): a 90-day review, deemed compliant for penalty purposes if HCD is silent, and amend, re-enact with findings, or Attorney General referral.

**HCD guidance** (advisory) is used for definitions the statute leaves open, such as "pedestrian access point" and how to count commuter-rail frequency. These are the definitions the MPOs used to build their maps:
- HCD, *SB 79 Advisory Clarifications on Definitions for MPOs* (Mar. 20, 2026).
- HCD, Letter of Technical Assistance to the City of Los Angeles (June 22, 2026).
- HCD, City of San Francisco Enacted SB 79 Ordinance Review Letter (July 1, 2026).
- SCAG, SB 79 TOD Map FAQs (Aug. 2026).

## 5. Freshness

Each report states which publisher's server answered and when. `npm run check:sources` prints each layer's `lastEditDate`. As of 2026-11-15:

| Layer | Last edited |
|---|---|
| LA County parcels | 2026-11-12 |
| San Diego parcels | 2026-11-03 |
| Alameda parcels | 2026-11-01 |
| Santa Clara parcels | 2026-10-14 |
| MTC zones | 2026-06-02 |
| SANDAG draft zones | 2026-07-09 |
| San Mateo parcels | **2022-08-29** |
