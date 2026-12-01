// Housing element compliance (HCD, live) and the builder's remedy, Gov. Code § 65589.5 as
// amended by AB 1893 (Stats. 2024, ch. 268) and later bills; current text in
// data/statute/GOV-65589.5.txt.
import * as turf from '@turf/turf';
import { getJSON, queryIntersecting, toEsriGeometry } from './arcgis.js';
import { innerGeometry } from './zoning.js';

const SQFT_PER_ACRE = 43560;

// California Department of Technology city names that HCD's Compliance Report spells differently.
const CDT_TO_HCD = {
  'AMADOR CITY': 'AMADOR',
  ANGELS: 'ANGELS CAMP',
  CALIFORNIA: 'CALIFORNIA CITY',
  'CARMEL-BY-THE-SEA': 'CARMEL',
  'CATHEDRAL CITY': 'CATHEDRAL',
  'LA CAÑADA FLINTRIDGE': 'LA CANADA FLINTRIDGE',
  'ST. HELENA': 'SAINT HELENA',
};

/** The jurisdiction's name as HCD's Housing Element Compliance Report spells it. */
export function hcdJurisdictionName({ cityName, countyName }) {
  if (cityName) {
    const n = String(cityName).trim().toUpperCase();
    return CDT_TO_HCD[n] || n;
  }
  const c = String(countyName || '').trim().toUpperCase().replace(/(?<!COUNTY)$/, ' COUNTY').replace(/\s+COUNTY COUNTY$/, ' COUNTY');
  return c === 'SAN FRANCISCO COUNTY' ? 'SAN FRANCISCO' : c;
}

// HCD's "Compliance Status" values (data dictionary: In, Conditional, Out; the report also uses
// "Enforcement Out" for an element whose compliance finding HCD has revoked, § 65585(i)(1)(C)).
const STATUS = {
  in: { compliant: true, label: 'In compliance' },
  conditional: { compliant: true, label: 'In compliance, conditionally' },
  out: { compliant: false, label: 'Out of compliance' },
  'enforcement out': { compliant: false, label: 'Out of compliance (HCD enforcement)' },
};

export function interpretCompliance(row) {
  if (!row) return null;
  const raw = String(row['Compliance Status'] ?? '').trim();
  const s = STATUS[raw.toLowerCase()];
  const day = (v) => (v ? String(v).slice(0, 10) : null);
  return {
    jurisdiction: row.Jurisdiction,
    raw,
    compliant: s ? s.compliant : null,
    label: s ? s.label : `HCD status “${raw}”`,
    reviewStatus: row['Review Status'] || null,
    recordType: row['Record Type'] || null,
    received: day(row['Date Received']),
    reviewed: day(row['Reviewed Date']),
    cycle: row.CYCLE || null,
    planningPeriod: row['Planning Period'] || null,
  };
}

/** HCD's current finding for one jurisdiction, read live from data.ca.gov. Never throws. */
export async function complianceFor(sources, name) {
  const c = sources.housingElement?.compliance;
  if (!c) return { error: 'No housing element source configured.' };
  try {
    const [rows, meta] = await Promise.all([
      getJSON(c.api, { resource_id: c.resourceId, filters: { Jurisdiction: name }, limit: 5 }, { retries: 1, timeoutMs: 15000 }),
      getJSON(c.resourceShow, { id: c.resourceId }, { retries: 0, timeoutMs: 15000 }).catch(() => null),
    ]);
    const records = rows?.result?.records || [];
    const updated = meta?.result?.last_modified ? String(meta.result.last_modified).slice(0, 10) : null;
    if (!records.length) return { name, missing: true, updated, source: c };
    return { name, ...interpretCompliance(records[0]), updated, source: c };
  } catch (e) {
    return { name, error: `HCD’s compliance report did not respond (${e.message}).`, source: c };
  }
}

/** Highest density (du/ac) stated in a zoning limit, or null. */
export function densityFromLimit(l) {
  const v = String(l?.value ?? '');
  const label = String(l?.label ?? '');
  if (/lot area per unit/i.test(label)) {
    const sq = Number(v.replace(/[^\d.]/g, ''));
    return sq > 0 ? Math.round((SQFT_PER_ACRE / sq) * 10) / 10 : null;
  }
  if (!/density/i.test(label)) return null;
  // Only figures that say they are units per acre (or a layer field labelled as a maximum density).
  if (!/acre|du\/ac/i.test(v) && !/maximum density/i.test(label)) return null;
  const nums = (v.match(/\d+(?:\.\d+)?/g) || []).map(Number).filter((n) => n > 0 && n < 1000);
  return nums.length ? Math.max(...nums) : null;
}

function zoningDensities(zoning) {
  const zones = zoning?.zones || [];
  const general = [];
  const housingElement = [];
  for (const z of zones) {
    for (const l of z.limits || []) {
      const d = densityFromLimit(l);
      if (d == null) continue;
      if (/housing element/i.test(l.label)) {
        if (/maximum/i.test(l.label)) housingElement.push({ value: d, zone: z.code });
      } else if (!/minimum/i.test(l.label)) general.push({ value: d, zone: z.code, label: l.label });
    }
  }
  const top = (a) => (a.length ? a.reduce((m, x) => (x.value > m.value ? x : m)) : null);
  return { general: top(general), housingElement: top(housingElement) };
}

/**
 * CTCAC/HCD Opportunity Map designations for every 2020 tract and block group the parcel lies in
 * (any portion, so a boundary merely touching the parcel's edge does not count). Never throws.
 * @param loadOpportunity  () => Promise<data/opportunity-map.json>
 */
export async function opportunityForParcel(sources, parcel, loadOpportunity) {
  const c = sources.census || {};
  if (!c.tracts2020 || !c.blockGroups2020 || !loadOpportunity) return null;
  try {
    const geom = innerGeometry(parcel);
    // TIGERweb now and then stalls on a single request; short timeouts with retries beat one long wait.
    const q = (layer) => queryIntersecting(layer.url, toEsriGeometry(geom), { outFields: ['GEOID'], request: { timeoutMs: 5000, retries: 2 } })
      .catch(() => queryIntersecting(layer.url, toEsriGeometry(turf.pointOnFeature(parcel).geometry), { outFields: ['GEOID'] }));
    const [map, tracts, groups] = await Promise.all([loadOpportunity(), q(c.tracts2020), q(c.blockGroups2020)]);
    const areas = [];
    for (const t of tracts) {
      const id = String(t.attributes?.GEOID ?? t.GEOID ?? '');
      if (id in map.tracts) areas.push({ level: 'tract', geoid: id, code: map.tracts[id] });
    }
    for (const g of groups) {
      const id = String(g.attributes?.GEOID ?? g.GEOID ?? '');
      if (id in map.blockGroups) areas.push({ level: 'block group', geoid: id, code: map.blockGroups[id] });
    }
    for (const a of areas) a.category = map.categories[String(a.code)];
    return { areas, source: map.source, missing: !areas.length };
  } catch (e) {
    return { error: `Census tract lookup or Opportunity Map failed (${e.message}).` };
  }
}

const FT_PER_MILE = 5280;

/**
 * Existing major transit stops (Pub. Resources Code § 21064.3) within ½ mile of any part of the
 * parcel, from Caltrans's statewide layer. Never throws.
 */
export async function majorTransitStopsNear(sources, parcel) {
  const c = sources.housingElement?.majorTransitStops;
  if (!c) return null;
  try {
    const rows = await queryIntersecting(c.url, toEsriGeometry(parcel.geometry), {
      where: c.where,
      outFields: ['agency_primary', 'hqta_type', 'hqta_details', 'stop_id'],
      distanceFeet: FT_PER_MILE / 2,
      returnGeometry: true,
      request: { timeoutMs: 15000, retries: 1 },
    });
    const edge = turf.polygonToLine(parcel);
    const lines = edge.type === 'FeatureCollection' ? edge.features : [edge];
    const stops = rows.map((f) => {
      const p = f.geometry;
      const inside = p && turf.booleanPointInPolygon(p, parcel);
      const ft = !p ? null : inside ? 0 : Math.round(Math.min(...lines.map((l) => turf.pointToLineDistance(p, l, { units: 'feet' }))));
      const a = f.properties || {};
      return { agency: a.agency_primary, type: a.hqta_type, details: a.hqta_details, stopId: a.stop_id, distanceFt: ft };
    }).filter((s) => s.distanceFt == null || s.distanceFt <= FT_PER_MILE / 2)
      .sort((a, b) => (a.distanceFt ?? 1e9) - (b.distanceFt ?? 1e9));
    return { stops, source: c };
  } catch (e) {
    return { error: `Caltrans major transit stops did not respond (${e.message}).`, source: c };
  }
}

// ---- very low vehicle travel areas ----
// Each entry of sources.housingElement.vmtAreas describes one MPO's (or city's) layer:
//   valueField      residential VMT per capita of the zone
//   ratioField      the zone's ratio to the regional average (SACOG, SANDAG), or
//   regionalField   the regional average, repeated on every row (Fresno COG, BCAG, Merced), or
//   regional: 'computed'  population-weighted mean of valueField over the whole layer (MTC, Madera)
//   cityField       the city's average, on every row (SBCTA); cityNameField names the city
//   webmap {item, layerTitle}  for a layer stored inside an ArcGIS Online web map (Madera)
//   kind: 'flag'    a layer of qualifying zones only (City of Los Angeles)
const num = (v) => {
  const n = typeof v === 'number' ? v : Number(String(v ?? '').replace(/[^\d.-]/g, ''));
  return v == null || v === '' || !Number.isFinite(n) ? null : n;
};

function weightedMean(rows, c) {
  let vmt = 0;
  let pop = 0;
  for (const a of rows) {
    const v = num(a[c.valueField]);
    const n = num(a[c.popField]);
    if (v != null && n > 0) { vmt += v * n; pop += n; }
  }
  if (!pop) throw new Error('no population in the layer');
  return vmt / pop;
}

const layerCache = new Map(); // key -> Promise
const cached = (key, make) => {
  if (!layerCache.has(key)) layerCache.set(key, make().catch((e) => { layerCache.delete(key); throw e; }));
  return layerCache.get(key);
};

/** Esri JSON rings (Web Mercator) -> GeoJSON MultiPolygon in WGS84: clockwise rings are outer, others holes. */
function ringsToGeoJSON(rings, wkid) {
  const polys = [];
  for (const ring of rings || []) {
    const outer = turf.booleanClockwise(ring);
    if (outer || !polys.length) polys.push([ring]);
    else polys[polys.length - 1].push(ring);
  }
  const g = { type: 'MultiPolygon', coordinates: polys };
  return wkid === 102100 || wkid === 3857 ? turf.toWgs84(g) : g;
}

/** A layer stored in an ArcGIS Online web map, as GeoJSON features (cached per page). */
function webmapLayer(c) {
  return cached(`webmap:${c.webmap.item}:${c.webmap.layerTitle}`, async () => {
    const d = await getJSON(`https://www.arcgis.com/sharing/rest/content/items/${c.webmap.item}/data`, { f: 'json' }, { timeoutMs: 30000, retries: 1 });
    const op = (d.operationalLayers || []).find((l) => l.title === c.webmap.layerTitle);
    const sub = op?.featureCollection?.layers?.[0];
    if (!sub) throw new Error(`layer “${c.webmap.layerTitle}” not found in the web map`);
    const wkid = sub.featureSet?.spatialReference?.wkid || sub.layerDefinition?.spatialReference?.wkid;
    return sub.featureSet.features.map((f) => ({ type: 'Feature', properties: f.attributes, geometry: ringsToGeoJSON(f.geometry?.rings, wkid) }));
  });
}

async function vmtRows(c, parcel) {
  const inner = innerGeometry(parcel);
  if (c.webmap) {
    const feats = await webmapLayer(c);
    const site = { type: 'Feature', geometry: inner, properties: {} };
    const rows = feats.filter((f) => turf.booleanIntersects(f, site)).map((f) => f.properties);
    return { rows, regional: c.regional === 'computed' ? weightedMean(feats.map((f) => f.properties), c) : null };
  }
  const fields = [c.idField, c.valueField, c.ratioField, c.regionalField, c.cityField, c.cityNameField, c.popField, c.flagField].filter(Boolean);
  const [rows, regional] = await Promise.all([
    queryIntersecting(c.url, toEsriGeometry(inner), { where: c.where || '1=1', outFields: fields, request: { timeoutMs: 15000, retries: 1 } }),
    c.regional === 'computed'
      ? cached(`regional:${c.url}`, () => getJSON(`${c.url}/query`, { where: c.where || '1=1', outFields: `${c.valueField},${c.popField}`, returnGeometry: false, resultRecordCount: 5000, f: 'json' })
        .then((j) => weightedMean((j.features || []).map((f) => f.attributes), c)))
      : null,
  ]);
  return { rows, regional };
}

const round3 = (x) => (x == null ? null : Math.round(x * 1000) / 1000);

/**
 * Very low vehicle travel area (§ 65589.5.1(b)(6)): an urbanized area whose existing residential
 * VMT per capita is below 85% of the regional or the city figure, by travel analysis zone,
 * hexagon or grid, from the MPO's (or city's) own layer. Never throws.
 */
export async function vmtForParcel(sources, parcel, { countyId, cityName } = {}) {
  const list = sources.housingElement?.vmtAreas || [];
  const fb = sources.housingElement?.vmtStatewide;
  const c = list.find((x) => x.city && x.city === cityName) || list.find((x) => (x.counties || []).includes(countyId));
  // The statewide compilation fills in where no MPO layer exists, or supplies the regional
  // comparison a city-only layer (SBCTA) lacks.
  const hasRegional = c && (c.kind === 'flag' || c.ratioField || c.regionalField || c.regional);
  const useFallback = fb && !hasRegional;
  if (!c && !useFallback) return null;
  const ua = sources.census?.urbanAreas;
  const [urban, primary, statewide] = await Promise.all([
    ua ? queryIntersecting(ua.url, toEsriGeometry(innerGeometry(parcel)), { outFields: ua.fields }).catch(() => null) : null,
    c ? primaryVmt(c, parcel) : null,
    useFallback ? statewideVmt(fb, parcel) : null,
  ]);
  const base = primary || { config: { ...fb, kind: 'statewide' }, ...statewide };
  return { ...base, urban: urban == null ? null : urban.length > 0, statewide: primary ? statewide : null, statewideConfig: fb };
}

async function primaryVmt(c, parcel) {
  try {
    const { rows, regional } = await vmtRows(c, parcel);
    const areas = rows.map((a) => {
      const id = a[c.idField];
      if (c.kind === 'flag') return { id, qualifies: String(a[c.flagField]) === c.flagYes };
      const value = num(a[c.valueField]);
      const pop = c.popField ? num(a[c.popField]) : null;
      const usable = value != null && value > 0 && (pop == null || pop > 0);
      const reg = c.ratioField ? null : c.regionalField ? num(a[c.regionalField]) : regional;
      const ratio = c.ratioField ? (usable || value == null ? num(a[c.ratioField]) : null) : usable && reg ? value / reg : null;
      const cityAvg = c.cityField ? num(a[c.cityField]) : null;
      const cityName = String(a[c.cityNameField] ?? '').trim();
      const inCity = c.cityNameField ? !!cityName && !/unincorporated/i.test(cityName) : true;
      const cityRatio = usable && cityAvg && inCity ? value / cityAvg : null;
      const okRatio = ratio != null && ratio > 0 ? ratio : null;
      return {
        id,
        value,
        city: c.cityNameField ? a[c.cityNameField] : null,
        ratio: round3(okRatio),
        cityRatio: round3(cityRatio),
        qualifies: (okRatio != null && okRatio < 0.85) || (cityRatio != null && cityRatio < 0.85),
      };
    });
    return { config: c, areas, regional };
  } catch (e) {
    return { config: c, error: `${c.name} VMT layer did not respond (${e.message}).` };
  }
}

/** LCI Site Check's statewide compilation: only zones below their regional average are listed. */
async function statewideVmt(fb, parcel) {
  try {
    const rows = await queryIntersecting(fb.url, toEsriGeometry(innerGeometry(parcel)), {
      outFields: ['TAZ', 'TAZ_Zone', 'MPO_Code', 'MPO_Name', 'Per_VMT', 'Reg_Averag', 'VMT_percap', 'Source_Dat', 'Source_D_1', 'Rep_Type'],
      request: { timeoutMs: 15000, retries: 1 },
    });
    const areas = rows.map((a) => {
      const ratio = num(a.Per_VMT) == null ? null : num(a.Per_VMT) / 100;
      const model = /statewide model/i.test(String(a.Source_D_1 || ''));
      return {
        id: a.TAZ ?? (String(a.TAZ_Zone ?? '').trim() || '(unnumbered)'),
        // SCAG rows carry the county subregion's name but the SCAG-wide average.
        region: a.MPO_Code === 'SCAG' ? 'the SCAG region' : String(a.MPO_Name || '').trim() || `${a.Rep_Type === 'County Average' ? 'the county' : 'the region'} (no MPO)`,
        mpo: a.MPO_Code || null,
        value: num(a.VMT_percap),
        regionalAvg: num(a.Reg_Averag),
        ratio: round3(ratio),
        qualifies: ratio != null && ratio < 0.85,
        source: model ? 'Caltrans statewide travel model' : String(a.Source_D_1 || '').replace(/ Data Request.*$/, ''),
        caltransModel: model,
        year: a.Source_Dat || null,
      };
    });
    return { areas };
  } catch (e) {
    return { error: `The statewide VMT compilation did not respond (${e.message}).` };
  }
}

/** The parcel's entries in the housing element sites inventory (SB 6; Tables A and B). Never throws. */
export async function heSitesForParcel(sources, parcel) {
  const c = sources.housingElement?.sitesInventory;
  if (!c) return null;
  const geom = toEsriGeometry(innerGeometry(parcel));
  const n = (v) => num(v);
  try {
    const [a, b] = await Promise.all([
      queryIntersecting(c.tableA, geom, { outFields: ['jurisdiction_name', 'AssessorParcelNumber', 'Minimum_Density_Allowed_units_p', 'Max_Density_Allowed_units_per_a', 'Lower_Income_Capacity', 'Moderate_Income_Capacity', 'Above_Moderate_Income_Capacity', 'Total_Capacity', 'Existing_Use_Vacancy', 'Site_Status', 'Zoning_Designation_Current'], request: { timeoutMs: 15000, retries: 1 } }),
      queryIntersecting(c.tableB, geom, { outFields: ['jurisdiction_name', 'AssessorParcelNumber', 'Minimum_Density_Allowed', 'Maximum_Density_Allowed', 'Very_Low_Income', 'Low_Income', 'Moderate_Income', 'Above_Moderate_Income', 'Total_Capacity', 'Description_of_Existing_Uses', 'Proposed_Zoning'], request: { timeoutMs: 15000, retries: 1 } }),
    ]);
    const sites = [
      ...a.map((r) => ({ table: 'A', jurisdiction: r.jurisdiction_name, apn: r.AssessorParcelNumber, minDensity: n(r.Minimum_Density_Allowed_units_p), maxDensity: n(r.Max_Density_Allowed_units_per_a), lower: n(r.Lower_Income_Capacity) || 0, moderate: n(r.Moderate_Income_Capacity) || 0, above: n(r.Above_Moderate_Income_Capacity) || 0, total: n(r.Total_Capacity), existingUse: r.Existing_Use_Vacancy || null, status: r.Site_Status || null, zoning: r.Zoning_Designation_Current || null })),
      ...b.map((r) => ({ table: 'B', jurisdiction: r.jurisdiction_name, apn: r.AssessorParcelNumber, minDensity: n(r.Minimum_Density_Allowed), maxDensity: n(r.Maximum_Density_Allowed), lower: (n(r.Very_Low_Income) || 0) + (n(r.Low_Income) || 0), moderate: n(r.Moderate_Income) || 0, above: n(r.Above_Moderate_Income) || 0, total: n(r.Total_Capacity), existingUse: r.Description_of_Existing_Uses || null, zoning: r.Proposed_Zoning || null })),
    ];
    const seen = new Set();
    return { source: c, sites: sites.filter((s) => { const k = JSON.stringify(s); return !seen.has(k) && seen.add(k); }) };
  } catch (e) {
    return { source: c, error: `The housing element sites inventory did not respond (${e.message}).` };
  }
}

const units = (duAc, lotSqFt) => (duAc && lotSqFt ? Math.floor((duAc * lotSqFt) / SQFT_PER_ACRE) : null);

/**
 * The builder's remedy for a finished parcel report.
 * @param r  the report from reportForPoint (needs housingElement, zoning, standards, regime, zones, parcel)
 * @param defaults  data/hcd-default-density.json
 */
export function builderRemedyFor(r, defaults) {
  const he = r.housingElement;
  const lotSqFt = r.parcel?.lotSqFt || null;
  const acres = lotSqFt ? lotSqFt / SQFT_PER_ACRE : null;
  const name = he?.name;
  const dd = name ? defaults?.jurisdictions?.[name] : null;
  const status = !he || he.error || he.missing || he.compliant == null ? 'unknown' : he.compliant ? 'compliant' : 'out';

  // (h)(11)(C)(i): the greatest of three densities.
  const heSite = (r.heSites?.sites || []).filter((x) => x.maxDensity).sort((x, y) => y.maxDensity - x.maxDensity)[0] || null;
  const zd = zoningDensities(r.zoning);
  // The local-standards calculation also reads densities stated as lot area per unit.
  const ls = r.localStandards?.max?.densityDuAc;
  if (!zd.general && ls && ls.from !== 'housing element') zd.general = { value: ls.value, zone: ls.zone, label: ls.text.split(':')[0] };
  const sb79Binding = ['statute', 'statute-unless-excluded'].includes(r.regime?.regime);
  const sb79Density = sb79Binding ? r.standards?.max?.densityDuAc?.value ?? null : null;
  const candidates = [
    {
      id: 'default',
      label: '50% above the jurisdiction’s default density',
      basis: dd ? `HCD lists ${dd.density} du/ac for ${titleCase(name)} (§ 65583.2(c)(3)(B)); × 1.5` : 'Jurisdiction not found in HCD’s default-density list',
      value: dd ? dd.density * 1.5 : null,
      cite: '§ 65589.5(h)(11)(C)(i)(I)',
      source: defaults?.source,
      note: dd?.basis || (dd?.sixthCycleIfDueBefore2022 ? `HCD let this jurisdiction keep ${dd.sixthCycleIfDueBefore2022} du/ac for its sixth-cycle element (due before 2022); on that figure the cap is ${dd.sixthCycleIfDueBefore2022 * 1.5} du/ac.` : null),
    },
    {
      id: 'zoning',
      label: 'Three times the density the zoning or general plan allows',
      basis: zd.general ? `${zd.general.label} ${zd.general.value} du/ac in ${zd.general.zone} (from the zoning layer) × 3` : 'The zoning layer does not publish a density for this zone; the zoning code or general plan sets it',
      value: zd.general ? zd.general.value * 3 : null,
      cite: '§ 65589.5(h)(11)(C)(i)(II)',
    },
    ...(sb79Density
      ? [{
          id: 'state',
          label: 'Three times the density state law allows (SB 79)',
          basis: `SB 79 requires the city to allow ${sb79Density} du/ac on this parcel (§ 65912.157) × 3`,
          value: sb79Density * 3,
          cite: '§ 65589.5(h)(11)(C)(i)(II)',
          note: 'SB 79’s density is for projects that meet SB 79’s own conditions; whether it counts as the density “allowed by … state law” for every project is not settled.',
          conditional: true,
        }]
      : []),
    {
      id: 'housing-element',
      label: 'The density the housing element specifies for the site',
      basis: heSite?.maxDensity ? `${heLabel(heSite)}: maximum ${heSite.maxDensity} du/ac (housing element sites inventory, ${heSite.jurisdiction})` : zd.housingElement ? `Housing element site: maximum ${zd.housingElement.value} du/ac (from the city’s layer)` : r.heSites?.error ? r.heSites.error : r.heSites ? 'Not in the housing element sites inventory' : 'Housing element sites inventory not checked',
      value: heSite?.maxDensity ?? zd.housingElement?.value ?? null,
      cite: '§ 65589.5(h)(11)(C)(i)(III)',
    },
  ];
  const firm = candidates.filter((c) => c.value != null && !c.conditional);
  const withState = candidates.filter((c) => c.value != null);
  const best = (list) => (list.length ? list.reduce((m, c) => (c.value > m.value ? c : m)) : null);
  const base = best(firm);
  const baseWithState = best(withState);

  // (h)(11)(C)(ii): +35 du/ac if any portion is within ½ mile of a major transit stop, in a very
  // low vehicle travel area, or in a high/highest resource tract.
  const tests = [transitTest(r), vmtTest(r.vmt), opportunityTest(r.opportunity)];
  const met = tests.filter((x) => x.status === 'yes');
  const bump = {
    value: 35,
    cite: '§ 65589.5(h)(11)(C)(ii)',
    status: met.length ? 'yes' : 'unknown',
    reasons: met.map((x) => x.text),
    tests,
    opportunity: tests[2],
  };
  const cap = base ? base.value + (bump.status === 'yes' ? bump.value : 0) : null;
  const capIfBump = base && bump.status !== 'yes' ? base.value + bump.value : null;

  // (h)(11)(D)(ii): the floor on sites with a minimum density outside ½ mile of commuter/heavy rail.
  const minFloor = dd ? dd.density / 2 : null;

  return {
    status,
    jurisdiction: name,
    defaultDensity: dd ? dd.density : null,
    heSites: r.heSites || null,
    density: {
      candidates,
      base,
      baseWithState: baseWithState && baseWithState !== base ? baseWithState : null,
      bump,
      cap,
      capIfBump,
      capWithState: baseWithState && baseWithState !== base ? baseWithState.value + (bump.status === 'yes' ? bump.value : 0) : null,
      lowerBoundOnly: !candidates.find((c) => c.id === 'zoning').value,
      minFloor,
    },
    lot: {
      sqFt: lotSqFt,
      acres: acres == null ? null : Math.round(acres * 1000) / 1000,
      units: units(cap, lotSqFt),
      unitsIfBump: units(capIfBump, lotSqFt),
      unitsWithState: baseWithState && baseWithState !== base ? units(baseWithState.value + (bump.status === 'yes' ? bump.value : 0), lotSqFt) : null,
      underOneAcre: acres != null && acres < 1,
      smallProjectMinUnits: acres != null && acres < 1 ? Math.max(1, Math.ceil(acres * 10)) : null,
    },
  };
}

const MTS_LABEL = {
  major_stop_rail: 'rail station',
  major_stop_brt: 'bus rapid transit station',
  major_stop_ferry: 'ferry terminal',
  major_stop_bus: 'intersection of frequent bus routes',
};

/** § 65589.5(h)(11)(C)(ii)(I): any part of the site within ½ mile of a major transit stop. */
export function transitTest(r) {
  const cite = '§ 65589.5(h)(11)(C)(ii)(I)';
  const m = r.transitStops;
  if ((r.zones || []).length) {
    return { id: 'transit', status: 'yes', cite, text: 'Within ½ mile of a major transit stop: the parcel is in an SB 79 TOD zone, and every TOD stop is a major transit stop (§ 65912.156(p); Pub. Resources Code § 21064.3).' };
  }
  if (!m) return { id: 'transit', status: 'unknown', cite, text: 'Within ½ mile of a major transit stop (Pub. Resources Code § 21064.3): not checked.' };
  if (m.error) return { id: 'transit', status: 'unknown', cite, text: `Within ½ mile of a major transit stop: ${m.error}`, source: m.source };
  if (m.stops.length) {
    const s = m.stops[0];
    const what = `${MTS_LABEL[s.type] || 'major transit stop'}${s.agency ? ` (${s.agency})` : ''}`;
    return { id: 'transit', status: 'yes', cite, source: m.source, stops: m.stops, text: `Within ½ mile of a major transit stop: ${s.distanceFt === 0 ? 'on the site' : `${s.distanceFt.toLocaleString('en-US')} ft away`}, ${/^[aeiou]/i.test(what) ? 'an' : 'a'} ${what}${m.stops.length > 1 ? `, and ${m.stops.length - 1} more within ½ mile` : ''}.` };
  }
  return { id: 'transit', status: 'no', cite, source: m.source, text: 'No existing major transit stop within ½ mile of any part of the site on Caltrans’s statewide map (rail, bus rapid transit and ferry stations, and intersections of bus routes running every 20 minutes or better at peak).' };
}

/** § 65589.5(h)(11)(C)(ii)(II): any part of the site in a very low vehicle travel area. */
const pct = (x) => `${Math.round(x * 100)}%`;

/** Wording for a zone from the statewide compilation, naming where its figure came from. */
function statewideNote(a, fb) {
  const where = a.caltransModel
    ? `Fallback: the Caltrans statewide travel model (${a.year}), which no MPO layer replaces here; its zones are coarser than a regional model’s.`
    : `From ${a.source}’s ${a.year} data, as compiled for LCI’s Site Check.`;
  return `${where} ${fb?.hostNote || ''}`.trim();
}

/** The statewide compilation's answer on its own: yes, a regional "no", or nothing listed. */
function statewideVerdict(s, fb) {
  if (!s || s.error) return { status: 'unknown', text: s?.error || '' };
  const avg = (a) => (a.regionalAvg ? `, ${Math.round(a.regionalAvg * 10) / 10} miles a day,` : '');
  const hit = s.areas.find((a) => a.qualifies && !a.caltransModel);
  if (hit) return { status: 'yes', area: hit, text: `In a very low vehicle travel area: residents of zone ${hit.id} drive ${pct(hit.ratio)} of the regional average VMT per capita for ${hit.region}${avg(hit)}, below the 85% threshold. ${statewideNote(hit, fb)}` };
  // The Caltrans statewide model's zone figures run two to three times below the regional
  // models' where both exist (e.g. Merced: 46% vs 104% of the county average), so they are
  // shown, flagged, but never decide the test.
  const model = s.areas.find((a) => a.qualifies && a.caltransModel);
  if (model) {
    return { status: 'confirm', area: model, text: `Possibly a very low vehicle travel area: the Caltrans statewide travel model (${model.year}) puts zone ${model.id} at ${pct(model.ratio)} of the regional average for ${model.region}${avg(model).replace(/,$/, '')}. Not decided: where a regional model also exists, this model’s zone figures run two to three times lower (in Merced, 46% against 104% of the county average for the same place), so it is shown for reference only. ${fb?.hostNote || ''}`.trim() };
  }
  const listed = s.areas.filter((a) => a.ratio != null && !a.caltransModel);
  if (listed.length) {
    const a = listed[0];
    return { status: 'regional-no', area: a, text: `Not below 85% of the regional average: residents of zone ${a.id} drive ${pct(a.ratio)} of the average for ${a.region}. ${statewideNote(a, fb)}` };
  }
  return { status: 'unlisted', text: `The site’s zone is not among those below the regional average in LCI’s Site Check compilation (it is at or above the average, or has no residents in the model). ${fb?.hostNote || ''}`.trim() };
}

export function vmtTest(v) {
  const cite = '§ 65589.5(h)(11)(C)(ii)(II); § 65589.5.1(b)(6)';
  if (!v) return { id: 'vmt', status: 'unknown', cite, text: 'In a very low vehicle travel area (§ 65589.5.1(b)(6)): not checked. No VMT layer from this region’s MPO (or the city) has been added.' };
  const c = v.config;
  if (v.urban === false) return { id: 'vmt', status: 'no', cite, source: c, text: 'Not in a very low vehicle travel area: the site is outside every Census Bureau urban area, and the definition covers only urbanized areas.' };
  if (c.kind === 'statewide') {
    const s = statewideVerdict(v, c);
    if (s.status === 'yes' || s.status === 'confirm') return { id: 'vmt', status: s.status, cite, source: c, text: s.text };
    const tail = ' The statute also allows comparison with the city’s own average, which this compilation does not give.';
    return { id: 'vmt', status: 'unknown', cite, source: c, text: `${s.text}${s.status === 'unknown' ? '' : tail}` };
  }
  if (v.error) return { id: 'vmt', status: 'unknown', cite, source: c, text: `In a very low vehicle travel area: ${v.error}` };
  const hit = v.areas.filter((a) => a.qualifies);
  const zone = c.zoneLabel || 'travel analysis zone';
  const by = c.publisherNote ? ` ${c.publisherNote}` : '';
  if (c.kind === 'flag') {
    return hit.length
      ? { id: 'vmt', status: 'yes', cite, source: c, text: `In a very low vehicle travel area: ${c.name} maps ${zone} ${hit.map((a) => a.id).join(', ')} as one.` }
      : { id: 'vmt', status: 'no', cite, source: c, text: `Not in a very low vehicle travel area on ${c.name}’s map.` };
  }
  const src = `${c.short || c.name}, ${c.year}`;
  const sw = v.statewide ? statewideVerdict(v.statewide, v.statewideConfig) : null;
  if (hit.length) {
    const a = hit[0];
    const regional = a.ratio != null && a.ratio < 0.85;
    return { id: 'vmt', status: 'yes', cite, source: c, text: `In a very low vehicle travel area: residents of ${zone} ${a.id} drive ${pct(regional ? a.ratio : a.cityRatio)} of ${regional ? 'the regional' : a.city ? `${a.city}’s` : 'the city’s'} average VMT per capita (${src}), below the 85% threshold.${by}` };
  }
  if (sw?.status === 'yes') return { id: 'vmt', status: 'yes', cite, source: c, text: sw.text };
  if (sw?.status === 'confirm') return { id: 'vmt', status: 'confirm', cite, source: c, text: sw.text };
  const listed = v.areas.filter((a) => a.ratio != null || a.cityRatio != null);
  if (!listed.length) return { id: 'vmt', status: 'unknown', cite, source: c, text: `In a very low vehicle travel area: ${c.short || c.name}’s layer has no residential VMT figure for this site’s ${zone} (often a zone with no residents in the travel model).${by}${sw ? ` ${sw.text}` : ''}` };
  const hasRegional = !!(c.ratioField || c.regionalField || c.regional);
  const desc = (a) => [a.ratio != null ? `${pct(a.ratio)} of the regional average` : null, a.cityRatio != null ? `${pct(a.cityRatio)} of ${a.city ? `${a.city}’s` : 'the city’s'} average` : null].filter(Boolean).join(', ');
  const figures = `residents of ${zone} ${listed.map((a) => `${a.id} drive ${desc(a)}`).join('; ')} (${src})`;
  const cityAllNo = listed.length === v.areas.length && listed.every((a) => a.cityRatio != null);
  const bothChecked = hasRegional && listed.every((a) => a.ratio != null) && cityAllNo;
  if (bothChecked) return { id: 'vmt', status: 'no', cite, source: c, text: `Not in a very low vehicle travel area: ${figures}, neither below 85%.${by}` };
  // City comparison from the MPO-area layer, regional comparison from the statewide compilation.
  if (!hasRegional && cityAllNo && sw?.status === 'regional-no') {
    return { id: 'vmt', status: 'no', cite, source: c, text: `Not in a very low vehicle travel area: ${figures}; ${sw.text.replace(/^Not below 85% of the regional average: /, '')}` };
  }
  const missing = !hasRegional
    ? sw ? sw.text : `The regional comparison (${c.regionName || 'the MPO region'}) is not available from this layer.`
    : 'The statute also allows comparison with the city’s own average, which this layer does not give.';
  return { id: 'vmt', status: 'unknown', cite, source: c, text: `Not below 85%: ${figures}. ${missing}${by}` };
}

/** § 65589.5(h)(11)(C)(ii)(III): is any part of the site in a high or highest resource tract? */
export function opportunityTest(o) {
  const cite = '§ 65589.5(h)(11)(C)(ii)(III)';
  if (!o) return { id: 'opportunity', status: 'unknown', cite, text: 'In a high or highest resource census tract (CTCAC/HCD Opportunity Map): not checked.' };
  if (o.error) return { id: 'opportunity', status: 'unknown', cite, text: `In a high or highest resource census tract: ${o.error}` };
  if (o.missing) return { id: 'opportunity', status: 'unknown', cite, text: 'In a high or highest resource census tract: the parcel’s tract is not on the CTCAC/HCD Opportunity Map.' };
  const ed = o.source?.edition ? `${o.source.edition} ` : '';
  const desc = (a) => `${a.level} ${a.geoid} (${a.category})`;
  const highTract = o.areas.filter((a) => a.level === 'tract' && a.code >= 3);
  if (highTract.length) return { id: 'opportunity', status: 'yes', cite, areas: o.areas, text: `Part of the site is in census ${highTract.map(desc).join(', ')} on the ${ed}CTCAC/HCD Opportunity Map.` };
  const highGroup = o.areas.filter((a) => a.level === 'block group' && a.code >= 3);
  if (highGroup.length) return { id: 'opportunity', status: 'confirm', cite, areas: o.areas, text: `In a rural area the ${ed}CTCAC/HCD Opportunity Map designates block groups, not tracts: part of the site is in ${highGroup.map(desc).join(', ')}. The statute speaks of a high or highest resource “census tract”, so whether a high-resource rural block group qualifies is not settled.` };
  return { id: 'opportunity', status: 'no', cite, areas: o.areas, text: `Not in a high or highest resource area: the site is in ${o.areas.map(desc).join(', ')} on the ${ed}CTCAC/HCD Opportunity Map.` };
}

function heLabel(s) {
  return s.table === 'B' ? 'Housing element site to be rezoned' : 'Housing element site';
}

function titleCase(s) {
  return String(s || '').toLowerCase().replace(/\b([a-z])/g, (m) => m.toUpperCase());
}
