// Demolition permits on a parcel, from the city's own permit records, queried live.
//   § 65912.121(h)(2): a site whose tenant-occupied permanent housing was demolished in the past
//   10 years is excluded from AB 2011's mixed-income path.
import { getJSON, queryIntersecting, toEsriGeometry } from './arcgis.js';
import { innerGeometry } from './zoning.js';

const YEARS = 10;
const since = () => {
  const d = new Date();
  d.setFullYear(d.getFullYear() - YEARS);
  return d.toISOString().slice(0, 10);
};

/** The permit source for a parcel's jurisdiction, if any. */
export function permitSourceFor(sources, { cityName, countyId }) {
  return (sources.permits?.cities || []).find((p) => (p.city && p.city === cityName) || (p.counties || []).includes(countyId)) || null;
}

const esc = (s) => String(s).replace(/'/g, "''");

/**
 * Demolitions on this parcel in the past 10 years, from two sources read together:
 *   city — the city's own building-permit records, where it publishes them (any demolition);
 *   apr  — HCD's Annual Progress Report Table A2, statewide: every city and county reports the
 *          units demolished for each housing project it permits, with the APN and whether the
 *          demolished units were owner- or renter-occupied.
 * Never throws.
 */
export async function demolitionsForParcel(sources, parcel, where) {
  const [city, apr] = await Promise.all([cityDemolitions(sources, parcel, where), aprDemolitions(sources, parcel, where)]);
  return { city, apr, years: YEARS };
}

/** HCD APR Table A2 rows reporting units demolished or destroyed on this APN. */
export async function aprDemolitions(sources, parcel, { countyName, county } = {}) {
  const c = sources.permits?.statewide;
  if (!c || !countyName) return null;
  const apn = aprKey(parcel, county);
  if (apn.length < 7) return { source: c, rows: [], note: 'no APN on the parcel record' };
  const cnty = String(countyName).replace(/\s+County$/i, '');
  const fromYear = new Date().getFullYear() - YEARS;
  const cols = ['JURIS_NAME', 'APN', 'YEAR', 'STREET_ADDRESS', 'PROJECT_NAME', 'JURS_TRACKING_ID', 'DEM_DES_UNITS', 'DEM_DES_UNITS_OWN_RENT', 'DEM_OR_DES_UNITS', 'BP_ISSUE_DT1', 'ENT_APPROVE_DT1'];
  const sql = `SELECT ${cols.map((k) => `"${k}"`).join(',')} FROM "${c.resource}" WHERE "CNTY_NAME" = '${esc(cnty)}' AND "DEM_DES_UNITS" > 0 AND "YEAR" >= ${fromYear} AND (upper(regexp_replace("APN", '[^0-9A-Za-z]', '', 'g')) LIKE '%${apn}%' OR (length(regexp_replace("APN", '[^0-9A-Za-z]', '', 'g')) >= 8 AND '${apn}' LIKE upper(regexp_replace("APN", '[^0-9A-Za-z]', '', 'g')) || '%')) LIMIT 100`;
  try {
    const res = await getJSON(c.url, { sql }, { timeoutMs: 15000, retries: 1 });
    if (!res?.success) throw new Error('query refused');
    // A project is reported again each year until it is finished: keep one row per project.
    const byProject = new Map();
    for (const r of res.result.records.filter((x) => aprApnMatches(x.APN, apn))) {
      const k = `${r.JURIS_NAME}|${r.STREET_ADDRESS ? norm(r.STREET_ADDRESS).slice(0, 12) : r.JURS_TRACKING_ID || r.APN}`;
      const prev = byProject.get(k);
      if (!prev || Number(r.YEAR) > Number(prev.year)) {
        byProject.set(k, {
          jurisdiction: r.JURIS_NAME, apn: r.APN, year: Number(r.YEAR), address: r.STREET_ADDRESS ? String(r.STREET_ADDRESS).split(/\n/)[0].replace(/\s+/g, ' ').trim() : null,
          project: r.PROJECT_NAME || null, tracking: r.JURS_TRACKING_ID || null, units: Number(r.DEM_DES_UNITS) || 0,
          tenure: r.DEM_DES_UNITS_OWN_RENT === 'R' ? 'renter' : r.DEM_DES_UNITS_OWN_RENT === 'O' ? 'owner' : null,
          how: r.DEM_OR_DES_UNITS || null, permitted: r.BP_ISSUE_DT1 || r.ENT_APPROVE_DT1 || null,
        });
      }
    }
    return { source: c, rows: [...byProject.values()] };
  } catch (e) {
    return { source: c, error: `HCD's Annual Progress Report data did not respond (${e.message}).` };
  }
}

/**
 * The parcel's APN as HCD's reports write it: digits and letters only. Counties publish APNs in
 * their own formats; `parcels.aprApn` on a county says how to rebuild the full number —
 * `field` (another attribute holds it, e.g. Ventura's 10-digit APN10) or `pad` (zero-pad each
 * dash-separated segment, e.g. Alameda's 56-1928-22 → 056192802200's leading part).
 */
export function aprKey(parcel, county) {
  const cfg = county?.parcels?.aprApn || {};
  let raw = cfg.field ? parcel.properties.raw?.[cfg.field] ?? parcel.properties.apn : parcel.properties.apn;
  if (cfg.pad) {
    const segs = String(raw || '').split(/[^0-9A-Za-z]+/).filter(Boolean);
    if (segs.length > 1) raw = segs.map((x, i) => x.padStart(cfg.pad[i] || 0, '0')).join('');
  }
  return String(raw || '').replace(/[^0-9A-Z]/gi, '').toUpperCase();
}

const norm = (x) => String(x || '').replace(/[^0-9A-Z]/gi, '').toUpperCase();

/**
 * Whether a reported APN field (which may list several parcels) names this parcel. Cities add or
 * drop trailing zero suffixes (-000, -0000), a check digit or a one-letter suffix; those are
 * allowed, nothing else.
 */
export function aprApnMatches(reported, key) {
  if (!reported || !key) return false;
  let tokens = String(reported).split(/[,;&/+]|\band\b/i).map((t) => t.trim()).filter(Boolean);
  tokens = tokens.flatMap((t) => (norm(t).length > 14 ? t.split(/\s+/) : [t]));
  return tokens.map(norm).some((t) => {
    if (t === key) return true;
    if (t.startsWith(key)) return /^(0+|[0-9A-Z])$/.test(t.slice(key.length));
    if (key.startsWith(t) && t.length >= 8) return /^(0+|[0-9A-Z])$/.test(key.slice(t.length));
    return false;
  });
}

async function cityDemolitions(sources, parcel, where) {
  const c = permitSourceFor(sources, where);
  if (!c) return null;
  try {
    let rows = [];
    if (c.type === 'socrata' && c.match === 'blocklot') {
      const apn = String(parcel.properties.apn || '').replace(/[^0-9A-Z]/gi, '');
      const block = apn.slice(0, 4);
      const lot = apn.slice(4);
      if (!block || !lot) return { source: c, permits: [], note: 'no block/lot on the parcel record' };
      rows = await getJSON(c.url, { $where: `${c.fields.block} = '${esc(block)}' AND ${c.fields.lot} = '${esc(lot)}' AND ${c.demolitionWhere} AND ${c.fields.date} >= '${since()}'`, $limit: 50 });
    } else if (c.type === 'socrata' && c.match === 'apn') {
      const apn = String(parcel.properties.apn || '').replace(/[^0-9]/g, '');
      if (!apn) return { source: c, permits: [], note: 'no APN on the parcel record' };
      const urls = c.urls || [c.url];
      const sets = await Promise.all(urls.map((u) => getJSON(u, { $where: `${c.fields.apn} = '${esc(apn)}' AND ${c.demolitionWhere} AND ${c.fields.date} >= '${since()}'`, $limit: 50 })));
      rows = sets.flat();
    } else if (c.type === 'arcgis') {
      rows = await queryIntersecting(c.url, toEsriGeometry(innerGeometry(parcel)), { where: `${c.demolitionWhere}`, outFields: ['*'], request: { timeoutMs: 15000, retries: 1 } });
      rows = rows.filter((r) => { const d = r[c.fields.date]; return d && new Date(typeof d === 'number' ? d : String(d)).toISOString().slice(0, 10) >= since(); });
    }
    const f = c.fields;
    const permits = rows.map((r) => ({
      number: r[f.number] ?? null,
      date: r[f.date] ? new Date(typeof r[f.date] === 'number' ? r[f.date] : String(r[f.date])).toISOString().slice(0, 10) : null,
      status: r[f.status] ?? null,
      existingUse: r[f.existingUse] ?? null,
      existingUnits: f.unitsChanged && r[f.unitsChanged] != null && r[f.unitsChanged] !== '' ? Math.max(0, -Number(r[f.unitsChanged])) || null
        : r[f.existingUnits] != null && r[f.existingUnits] !== '' ? Number(r[f.existingUnits]) : null,
      description: r[f.description] ? String(r[f.description]).slice(0, 160) : null,
      subType: f.subType ? r[f.subType] ?? null : null,
    }));
    const residential = permits.filter((p) => (p.existingUnits || 0) > 0 || /resid|dwelling|apartment|family|house|duplex|flat|condo/i.test(`${p.existingUse} ${p.subType || ''}`) && !/garage|accessory|shed|carport|pool|fence|wall|sign/i.test(String(p.existingUse || '')));
    return { source: c, permits, residential, years: YEARS };
  } catch (e) {
    return { source: c, error: `${c.publisher} did not respond (${e.message}).` };
  }
}
