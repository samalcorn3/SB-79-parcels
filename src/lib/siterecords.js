// Records about what stands on a site, from statewide or national registers, queried live:
//   National Register of Historic Places (National Park Service): listed properties and districts.
//   Low-Income Housing Tax Credit properties (HUD): rent-restricted housing.
import * as turf from '@turf/turf';
import { queryIntersecting, toEsriGeometry } from './arcgis.js';
import { innerGeometry } from './zoning.js';

/** National Register properties on the parcel (any part), and districts that contain it. Never throws. */
export async function nationalRegisterForParcel(sources, parcel) {
  const c = sources.siteRecords?.nationalRegister;
  if (!c) return null;
  const fields = ['RESNAME', 'ResType', 'NRIS_Refnum', 'CertDate', 'Address', 'City', 'IS_EXTANT', 'NARA_URL'];
  try {
    const geom = toEsriGeometry(innerGeometry(parcel));
    const [polys, points] = await Promise.all([
      queryIntersecting(c.polygons, geom, { outFields: fields, request: { timeoutMs: 15000, retries: 1 } }),
      queryIntersecting(c.points, toEsriGeometry(parcel.geometry), { outFields: fields, request: { timeoutMs: 15000, retries: 1 } }),
    ]);
    const seen = new Set();
    const all = [...polys, ...points].filter((r) => r.NRIS_Refnum && !seen.has(r.NRIS_Refnum) && seen.add(r.NRIS_Refnum));
    const isDistrict = (r) => /district/i.test(String(r.ResType || ''));
    const item = (r) => ({ name: r.RESNAME, type: r.ResType, ref: r.NRIS_Refnum, listed: r.CertDate ? String(new Date(r.CertDate).getUTCFullYear()) : null, url: r.NARA_URL || null });
    return { source: c, properties: all.filter((r) => !isDistrict(r)).map(item), districts: all.filter(isDistrict).map(item) };
  } catch (e) {
    return { source: c, error: `National Register did not respond (${e.message}).` };
  }
}

/** HUD LIHTC projects whose location falls on the parcel. Never throws. */
export async function lihtcForParcel(sources, parcel) {
  const c = sources.siteRecords?.lihtc;
  if (!c) return null;
  try {
    // Locations are geocoded to the address; a point can sit just over the front lot line.
    const geom = toEsriGeometry(turf.buffer(parcel, 8, { units: 'meters' }).geometry);
    const rows = await queryIntersecting(c.url, geom, { outFields: ['PROJECT', 'PROJ_ADD', 'PROJ_CTY', 'N_UNITS', 'LI_UNITS', 'LI_UNITR', 'YR_PIS', 'HUD_ID'], request: { timeoutMs: 15000, retries: 1 } });
    return {
      source: c,
      projects: rows.map((r) => ({ name: r.PROJECT, address: [r.PROJ_ADD, r.PROJ_CTY].filter(Boolean).join(', '), units: r.N_UNITS, lowIncomeUnits: r.LI_UNITS ?? r.LI_UNITR, placedInService: /^\d{4}$/.test(String(r.YR_PIS)) && !/^(8888|9999)$/.test(String(r.YR_PIS)) ? r.YR_PIS : null, id: r.HUD_ID })),
    };
  } catch (e) {
    return { source: c, error: `HUD's LIHTC database did not respond (${e.message}).` };
  }
}
