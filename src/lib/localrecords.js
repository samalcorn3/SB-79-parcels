// City records about a site that no statewide dataset holds, read live from each city's own layers:
//   registers — local historic registers (landmarks, historic districts) and, where a city maps them,
//               California Register resources with OHP status codes (§ 65912.111(f); § 65912.121(h)(3));
//   plans     — specific, area and precise plan areas: "neighborhood plans" (§ 65912.101(t);
//               § 65912.111(g); § 65912.121(i)).
// Configured per city in sources.json → cityRecords.
import * as turf from '@turf/turf';
import { queryIntersecting, toEsriGeometry } from './arcgis.js';
import { socrataAtPoint } from './socrata.js';
import { innerGeometry } from './zoning.js';

const REQ = { timeoutMs: 15000, retries: 1 };

/** A layer's records on the parcel: ArcGIS layers by the parcel's (shrunk) shape; Socrata ones by its interior point. */
async function rowsOnParcel(layer, parcel, geom) {
  if (layer.type === 'socrata') {
    const pt = turf.pointOnFeature(parcel).geometry.coordinates;
    const feats = await socrataAtPoint({ url: layer.url, geometryField: layer.geometryField || 'the_geom', where: layer.where ? `(${layer.where})` : null }, pt);
    return feats.map((f) => f.properties);
  }
  // Point layers (a marker per building) are matched against the whole parcel plus 3 m, since a
  // marker can sit on the lot line; polygon layers against the parcel shrunk inward.
  const g = layer.points ? toEsriGeometry(turf.buffer(parcel, 3, { units: 'meters' }).geometry) : geom;
  return queryIntersecting(layer.url, g, { where: layer.where, outFields: ['*'], request: REQ });
}

/** The jurisdiction's records config: the city's, or the county's for unincorporated land. */
export function cityRecordsFor(sources, cityName, countyId) {
  const list = sources.cityRecords || [];
  if (cityName) return list.find((c) => c.city === cityName || (c.cities || []).includes(cityName)) || null;
  return countyId ? list.find((c) => c.unincorporatedOf === countyId) || null : null;
}

/**
 * A feature's standing under a layer's `rules` (each { on, match, register?, district?, eligible?, skip?, text }):
 * every matching rule contributes its text; a `skip` rule drops the feature (demolished, rescinded).
 */
export function ruleHit(rules, r) {
  const hit = rules.filter((x) => r[x.on] != null && new RegExp(x.match, 'i').test(String(r[x.on]).trim()));
  if (!hit.length || hit.some((x) => x.skip)) return null;
  const reg = hit.filter((x) => x.register);
  const register = reg.some((x) => x.register === 'state') ? 'state' : reg.length ? 'local' : null;
  return {
    register,
    district: register ? reg.every((x) => x.district) : false,
    eligible: !register && hit.some((x) => x.eligible),
    status: [...new Set((register ? reg : hit).map((x) => x.text))].join('; '),
  };
}

const get = (r, f) => (f ? r[f] ?? null : null);
const year = (v) => {
  if (v == null || v === '') return null;
  if (typeof v === 'number') return new Date(v).getUTCFullYear();
  const m = String(v).match(/(1[89]\d\d|20\d\d)/);
  return m ? Number(m[1]) : null;
};
// Names published in capitals read as titles: "WARNER CENTER" → "Warner Center".
export const titled = (s) => {
  const t = String(s ?? '').replace(/\s+/g, ' ').trim();
  if (!t || t !== t.toUpperCase() || !/[A-Z]{3}/.test(t)) return t;
  return t.toLowerCase().replace(/(^|[\s\-/(])([a-z])/g, (m, a, b) => a + b.toUpperCase()).replace(/\b(And|Of|The|At|In|On|To)\b/g, (w, _x, i) => (i ? w.toLowerCase() : w)).replace(/\b(Lax|Noho|Usc|Lmu)\b/g, (w) => w.toUpperCase());
};
const fill = (tpl, r, fields) => tpl.replace(/\{(\w+)\}/g, (_, k) => String(get(r, fields[k]) ?? '').trim());

/**
 * California Historical Resource Status Codes (OHP). Which mean the resource is on the California
 * Register: listed there (1C*), listed in the National Register (1S/1D/1B), or formally determined
 * eligible for it (2*, except 2C*, eligible for the California Register only) — those are listed in
 * the California Register by law (Pub. Resources Code § 5024.1(d)(1)). 5S1/5D1/5B1: listed locally.
 */
export function ohpStatus(code) {
  // Layers write the bare code ("1S") or code and meaning ("1S-Individually listed in the NR …").
  const c = (String(code || '').trim().toUpperCase().match(/^[1-7][A-Z0-9]*/) || [''])[0];
  if (!c) return { register: null, text: 'no status code recorded' };
  const as = /^\dC?D/.test(c) ? 'as a contributor to a historic district ' : '';
  if (/^1C/.test(c)) return { register: 'state', text: `listed in the California Register ${as}(status ${c})` };
  if (/^1/.test(c)) return { register: 'state', text: `listed in the National Register ${as}and so in the California Register (status ${c})` };
  if (/^2C/.test(c)) return { register: null, eligible: true, text: `determined eligible for the California Register but not listed (status ${c})` };
  if (/^2/.test(c)) return { register: 'state', text: `formally determined eligible for the National Register${as.trim() ? ` ${as.trim()}` : ''}, which places it in the California Register (status ${c}; Pub. Resources Code § 5024.1(d)(1))` };
  if (/^5[SDB]1/.test(c)) return { register: 'local', text: `listed or designated locally (status ${c})` };
  if (/^[345]/.test(c)) return { register: null, eligible: true, text: `found to appear eligible, or of local interest, but not listed (status ${c})` };
  if (/^6/.test(c)) return { register: null, text: `found not eligible (status ${c})` };
  return { register: null, text: `not yet evaluated (status ${c})` };
}

/** Register entries on (or, for districts, containing) the parcel. Never throws. */
export async function localRegistersForParcel(sources, parcel, cityName, countyId) {
  const cfg = cityRecordsFor(sources, cityName, countyId);
  if (!cfg?.registers?.length) return null;
  const geom = toEsriGeometry(innerGeometry(parcel));
  const out = { city: cfg.city || cfg.name, layers: cfg.registers, hits: [], errors: [], note: cfg.registersNote || null };
  await Promise.all(cfg.registers.map(async (reg) => {
    try {
      const rows = await rowsOnParcel(reg, parcel, geom);
      for (const r of rows) {
        const f = reg.fields;
        let district = reg.kind === 'district' || !!(reg.districtWhen && new RegExp(reg.districtWhen.match).test(String(get(r, f[reg.districtWhen.on]) ?? '')));
        let register = reg.kind === 'state' ? null : 'local';
        let status = null;
        if (reg.kind === 'state') {
          status = ohpStatus(get(r, f.status));
          register = status.register;
        } else if (reg.rules) {
          status = ruleHit(reg.rules, r);
          if (!status) continue;
          ({ register, district } = status);
          status.text = status.status;
        }
        out.hits.push({
          layer: reg.id, register, district, eligible: !!status?.eligible, status: status?.text || reg.statusText || null,
          name: titled(reg.label ? fill(reg.label, r, f) : get(r, f.name)), place: String(get(r, f.location) ?? '').trim() || null,
          year: year(get(r, f.date)), registerName: reg.name, page: reg.page || reg.url,
        });
      }
    } catch (e) {
      out.errors.push(`${reg.name} did not respond (${e.message}).`);
    }
  }));
  return out;
}

/** Specific, area and precise plan areas containing the parcel. Never throws. */
export async function planAreasForParcel(sources, parcel, cityName, countyId) {
  const cfg = cityRecordsFor(sources, cityName, countyId);
  if (!cfg?.plans?.length) return null;
  const geom = toEsriGeometry(innerGeometry(parcel));
  const out = { city: cfg.city || cfg.name, layers: cfg.plans, plans: [], errors: [], note: cfg.plansNote || null, complete: !!cfg.plansComplete };
  await Promise.all(cfg.plans.map(async (pl) => {
    try {
      const rows = await rowsOnParcel(pl, parcel, geom);
      const seen = new Set();
      for (const r of rows) {
        const name = titled(get(r, pl.fields.name)).replace(pl.strip ? new RegExp(pl.strip, 'i') : /$^/, '').trim();
        if (!name || seen.has(name)) continue;
        seen.add(name);
        const adopted = year(get(r, pl.fields.adopted)) ?? pl.adopted?.[name] ?? null;
        const kind = (pl.fields.kind && pl.kinds?.[get(r, pl.fields.kind)]) || pl.kind;
        out.plans.push({ name, kind, adopted, layer: pl.id, layerName: pl.name, page: get(r, pl.fields.url) || pl.page || pl.url });
      }
    } catch (e) {
      out.errors.push(`${pl.name} did not respond (${e.message}).`);
    }
  }));
  return out;
}
