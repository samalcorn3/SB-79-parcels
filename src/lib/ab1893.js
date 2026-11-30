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
    const q = (layer) => queryIntersecting(layer.url, toEsriGeometry(geom), { outFields: ['GEOID'], request: { timeoutMs: 15000, retries: 1 } })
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
  const zd = zoningDensities(r.zoning);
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
      basis: zd.housingElement ? `Housing element site: maximum ${zd.housingElement.value} du/ac (from the city’s layer)` : 'Only applies if the site is in the housing element’s sites inventory; not checked',
      value: zd.housingElement?.value ?? null,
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
  const inTodZone = (r.zones || []).length > 0;
  const opp = opportunityTest(r.opportunity);
  const reasons = [];
  if (inTodZone) reasons.push('The parcel is in an SB 79 TOD zone, so part of it is within ½ mile of a TOD stop, which is a major transit stop (§ 65912.156(p); Pub. Resources Code § 21064.3).');
  if (opp.status === 'yes') reasons.push(opp.text);
  const unchecked = [
    ...(inTodZone ? [] : [r.sb79Applies ? 'Within ½ mile of a major transit stop (Pub. Resources Code § 21064.3): the parcel is outside every SB 79 TOD zone, but a frequent bus intersection can also be a major transit stop; not checked.' : 'Within ½ mile of a major transit stop (Pub. Resources Code § 21064.3): this county has no SB 79 map of stops; not checked.']),
    'In a very low vehicle travel area (§ 65589.5.1(b)): not checked.',
  ];
  const bump = {
    value: 35,
    cite: '§ 65589.5(h)(11)(C)(ii)',
    status: reasons.length ? 'yes' : 'unknown',
    reasons,
    opportunity: opp,
    unchecked: opp.status === 'yes' ? unchecked : [...unchecked, opp.text],
  };
  const cap = base ? base.value + (bump.status === 'yes' ? bump.value : 0) : null;
  const capIfBump = base && bump.status !== 'yes' ? base.value + bump.value : null;

  // (h)(11)(D)(ii): the floor on sites with a minimum density outside ½ mile of commuter/heavy rail.
  const minFloor = dd ? dd.density / 2 : null;

  return {
    status,
    jurisdiction: name,
    defaultDensity: dd ? dd.density : null,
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

/** § 65589.5(h)(11)(C)(ii)(III): is any part of the site in a high or highest resource tract? */
export function opportunityTest(o) {
  const cite = '§ 65589.5(h)(11)(C)(ii)(III)';
  if (!o) return { status: 'unknown', cite, text: 'In a high or highest resource census tract (CTCAC/HCD Opportunity Map): not checked.' };
  if (o.error) return { status: 'unknown', cite, text: `In a high or highest resource census tract: ${o.error}` };
  if (o.missing) return { status: 'unknown', cite, text: 'In a high or highest resource census tract: the parcel’s tract is not on the CTCAC/HCD Opportunity Map.' };
  const ed = o.source?.edition ? `${o.source.edition} ` : '';
  const desc = (a) => `${a.level} ${a.geoid} (${a.category})`;
  const highTract = o.areas.filter((a) => a.level === 'tract' && a.code >= 3);
  if (highTract.length) return { status: 'yes', cite, areas: o.areas, text: `Part of the site is in census ${highTract.map(desc).join(', ')} on the ${ed}CTCAC/HCD Opportunity Map.` };
  const highGroup = o.areas.filter((a) => a.level === 'block group' && a.code >= 3);
  if (highGroup.length) return { status: 'confirm', cite, areas: o.areas, text: `In a rural area the ${ed}CTCAC/HCD Opportunity Map designates block groups, not tracts: part of the site is in ${highGroup.map(desc).join(', ')}. The statute speaks of a high or highest resource “census tract”, so whether a high-resource rural block group qualifies is not settled.` };
  return { status: 'no', cite, areas: o.areas, text: `Not in a high or highest resource area: the site is in ${o.areas.map(desc).join(', ')} on the ${ed}CTCAC/HCD Opportunity Map.` };
}

function titleCase(s) {
  return String(s || '').toLowerCase().replace(/\b([a-z])/g, (m) => m.toUpperCase());
}
