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
  return (sources.permits || []).find((p) => (p.city && p.city === cityName) || (p.counties || []).includes(countyId)) || null;
}

const esc = (s) => String(s).replace(/'/g, "''");

/** Demolition permits on this parcel in the past 10 years. Never throws. */
export async function demolitionsForParcel(sources, parcel, where) {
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
