// Local base zoning as numbers: height, floor area ratio, density, lot coverage, setbacks, and what
// they allow on this lot. Every figure comes from something the city publishes as data:
//   layer — a numeric field in the city's zoning layer (data/zoning/<id>.json → `standards`);
//   name  — a limit stated in the zone's own name ("Residential 20 du/ac");
//   map   — a separate city layer that maps the limit (San Francisco's Height and Bulk Districts);
//   housing element — the maximum density the city reported for this site in its sites inventory.
// A figure the city publishes only in its zoning code's text is not invented: it is left blank and
// the code section is linked.
import * as turf from '@turf/turf';
import { queryIntersecting, toEsriGeometry, getJSON } from './arcgis.js';
import { socrataAtPoint } from './socrata.js';

const SQFT_PER_ACRE = 43560;

export const MEASURES = {
  heightFt: { label: 'Height', unit: 'ft' },
  stories: { label: 'Stories', unit: '' },
  far: { label: 'Floor area ratio', unit: '' },
  densityDuAc: { label: 'Density', unit: 'units/acre' },
  lotAreaPerUnit: { label: 'Lot area per unit', unit: 'sq ft' },
  unitsPerLot: { label: 'Units per lot', unit: '' },
  lotCoveragePct: { label: 'Lot coverage', unit: '%' },
  minLotSqFt: { label: 'Minimum lot size', unit: 'sq ft' },
  frontSetbackFt: { label: 'Front setback', unit: 'ft' },
  sideSetbackFt: { label: 'Side setback', unit: 'ft' },
  rearSetbackFt: { label: 'Rear setback', unit: 'ft' },
};

const nums = (v) => (String(v ?? '').replace(/,/g, '').match(/\d+(?:\.\d+)?/g) || []).map(Number);

/**
 * Which measure a published limit is, and its number. Only plain figures are read: a designator
 * letter or a sentence of rules gives no number. A range ("12–20") gives its upper end, and a pair
 * such as "32/50" (flat/sloped roof heights) its larger figure.
 */
export function measureOf(label, value) {
  const l = String(label || '');
  const v = String(value ?? '').replace(/\s+/g, ' ').trim();
  if (!v || /designator|overlay|note|permitted uses|designation|district in|specific plan|minimum density|density.*minimum/i.test(l)) return null;
  const n = nums(v);
  if (!n.length) return null;
  const top = Math.max(...n);
  // A figure with its unit at the start ("33 feet, see Zoning Code …") is the limit; prose after it is commentary.
  const lead = v.replace(/,(?=\d{3})/g, '').match(/^(?:up to |max(?:imum)?\.? )?(\d+(?:\.\d+)?)\s*(feet|ft\.?|'|%|percent|stor(?:y|ies)|floors?|sq\.? ?ft\.?|square feet|s\.f\.|units?|du|far)?\b/i);
  // Otherwise a value that is mostly words is a rule, not a figure.
  const words = (v.match(/[a-z]{3,}/gi) || []).filter((w) => !/^(ft|feet|sq|square|units?|per|acre|ac|du|max|maximum|up|to|stories|story|percent|net|lot|area|dwellings?|one|and|or)$/i.test(w)).length;
  const prose = words > 2 && !lead;
  // "One dwelling unit per 1,800 square feet": lot area per unit, whatever the label calls it.
  const perUnit = v.replace(/,(?=\d{3})/g, '').match(/(?:one|1)?\s*(?:dwelling )?units? (?:per|for each|\/)\s*(\d+(?:\.\d+)?)\s*(?:sq|square|s\.f)/i)
    || (/lot area per|per (dwelling|unit)/i.test(l) && !/acre/i.test(v) ? [null, String(Math.min(...(n.filter((x) => x >= 100).length ? n.filter((x) => x >= 100) : n)))] : null);
  if (perUnit) return { key: 'lotAreaPerUnit', value: Number(perUnit[1]) };
  // Floor area ratio: every figure tagged "FAR" (several project types: take the largest).
  const tagged = [...v.matchAll(/(\d+(?:\.\d+)?)\s*(?::\s*1\s*)?FAR\b/gi)].map((m) => Number(m[1]));
  if (/floor area ratio|\bFAR\b/i.test(l) || (/density|intensity/i.test(l) && tagged.length)) {
    const far = tagged.length ? Math.max(...tagged) : !prose ? (lead ? Number(lead[1]) : top) : null;
    return far != null && far <= 30 ? { key: 'far', value: far } : null;
  }
  if (prose) return null;
  const first = lead ? Number(lead[1]) : top;
  if (/dwellings? per (net )?lot area/i.test(l)) return /acre/i.test(v) ? { key: 'densityDuAc', value: top } : null;
  if (/dwellings? per lot|units? per lot|unit limit/i.test(l)) return { key: 'unitsPerLot', value: first };
  if (/height/i.test(l)) return /stor|floor/i.test(lead?.[2] || v) && !/ft|feet|'/i.test(lead?.[2] || '') ? { key: 'stories', value: first } : { key: 'heightFt', value: /\//.test(v) && !lead ? top : first };
  if (/floors|stories/i.test(l)) return { key: 'stories', value: first };
  if (/density/i.test(l)) return /sq/i.test(v) ? { key: 'lotAreaPerUnit', value: top } : { key: 'densityDuAc', value: top };
  if (/coverage/i.test(l)) return { key: 'lotCoveragePct', value: first <= 1 ? first * 100 : first };
  if (/minimum lot|lot (size|area) min|min(imum)? lot/i.test(l)) return { key: 'minLotSqFt', value: first };
  if (/front setback/i.test(l)) return { key: 'frontSetbackFt', value: Math.min(...n) };
  if (/side setback/i.test(l)) return { key: 'sideSetbackFt', value: Math.min(...n) };
  if (/rear setback/i.test(l)) return { key: 'rearSetbackFt', value: Math.min(...n) };
  return null;
}

const FROM_TEXT = { layer: 'the city’s zoning layer', name: 'the zone’s name', map: 'a city map layer', code: 'the city’s published zoning standards', 'housing element': 'the housing element sites inventory', inventory: 'the city’s housing element sites inventory, for other sites in this zone' };
// Where two sources give a figure, the higher rank wins: the city's live layers first, then its
// published standards (data/zone-standards), then figures inferred from names or the inventory.
const RANK = { layer: 6, map: 5, code: 4, name: 3, inventory: 2, 'housing element': 1 };

/**
 * The entries of a jurisdiction's zone-standards file that apply to a zone code, merged in file
 * order (a base-zone entry, then e.g. a height-district or overlay entry that refines it).
 * Each entry: { match?: regex tested against the zone code, overlay?: regex tested against the
 * parcel's overlay codes (both must hold when both are given), label, standards: { key: { value?,
 * text?, range?, noMax?, source, cite } }, multifamily?: { allowed: 'permitted'|'conditional'|'limited'|'no',
 * text, source, cite } (whether the zone's use table allows multifamily housing) }.
 */
export function codeStandardsFor(file, zoneCode, overlay = '') {
  if (!file?.zones?.length || !zoneCode) return null;
  const code = String(zoneCode).trim();
  const ov = String(overlay || '').trim();
  const out = {};
  const labels = [];
  const refs = [];
  let multifamily = null;
  const test = (src, s) => { try { return new RegExp(src, 'i').test(s); } catch { return false; } };
  for (const e of file.zones) {
    if (!e.match && !e.overlay) continue;
    if (e.match && !test(e.match, code)) continue;
    if (e.overlay && !(ov && test(e.overlay, ov))) continue;
    if (e.multifamily) multifamily = { ...e.multifamily, entry: e.label || e.match };
    // An entry with only a use-table reading adds no figures, so it is not listed as a source of them.
    if (!Object.keys(e.standards || {}).length) continue;
    labels.push(e.label || e.match);
    if (e.section && !e.overlay) refs.push({ label: e.label || e.match, section: e.section, url: e.url || file.code?.url || null });
    for (const [k, v] of Object.entries(e.standards || {})) out[k] = { ...v, entry: e.label || e.match };
  }
  return labels.length || multifamily ? { labels, refs, standards: out, multifamily } : null;
}

/**
 * Numbers for each zone on the parcel, and what they allow on this lot.
 * @param zoning   result of zoningForParcel
 * @param opts     { lotSqFt, heSites (heSitesForParcel), mapLimits ([{key, value, text, source}]) }
 */
export function localStandards(zoning, { lotSqFt, heSites, mapLimits = [], zoneDensities = [], zoneStandards = null } = {}) {
  const zones = (zoning?.zones || []).map((z) => {
    const m = {};
    const put = (key, value, from, text, source, extra = {}) => {
      // A rule with no single figure ("20% of lot depth, 25 ft max"), or no maximum at all.
      const textOnly = value == null && from === 'code' && text;
      if (!textOnly && (value == null || !Number.isFinite(value) || value < 0 || (value === 0 && !/Setback/.test(key)))) return;
      if (m[key] && RANK[m[key].from] >= RANK[from] && !(m[key].value == null && value != null)) return;
      m[key] = { value: textOnly ? null : value, from, fromText: FROM_TEXT[from], text, source, ...extra };
    };
    for (const l of z.limits || []) {
      const x = measureOf(l.label, l.value);
      if (x) put(x.key, x.value, l.from === 'layer' ? 'layer' : 'name', `${l.label}: ${l.value}`);
    }
    for (const x of mapLimits) put(x.key, x.value, 'map', x.text, x.source);
    const cs = codeStandardsFor(zoneStandards, z.code, [z.overlay, z.overlay2].filter(Boolean).join(' '));
    if (cs) {
      for (const [k, v] of Object.entries(cs.standards)) {
        if (!MEASURES[k]) continue;
        const src = (zoneStandards.sources || []).find((x) => x.id === v.source);
        put(k, v.value ?? null, 'code', [v.text, v.cite ? `${v.cite}` : null].filter(Boolean).join(' — ') || `${v.entry}`,
          src ? { name: `${src.title}${zoneStandards.checked ? `, checked ${zoneStandards.checked}` : ''}`, url: src.url } : null,
          { ...(v.noMax ? { noMax: true } : {}), ...(Array.isArray(v.range) ? { range: v.range, rangeBy: v.rangeBy || null } : {}), ...(v.round ? { round: v.round } : {}), ...(Array.isArray(v.unitsByLot) ? { unitsByLot: v.unitsByLot } : {}) });
      }
    }
    // Density follows from lot area per unit where only that is published.
    if (m.lotAreaPerUnit?.value) put('densityDuAc', SQFT_PER_ACRE / m.lotAreaPerUnit.value, m.lotAreaPerUnit.from, `${fmtN(SQFT_PER_ACRE)} ÷ ${fmtN(m.lotAreaPerUnit.value)} sq ft per unit`, m.lotAreaPerUnit.source);
    const inv = zoneDensities.find((d) => d.zone === String(z.code || '').trim().toUpperCase());
    if (inv && !m.densityDuAc?.noMax && !m.densityDuAc?.range) put('densityDuAc', inv.value, 'inventory', inv.text, inv.source);
    // Where to read this zone's rules: the zoning layer's own link, else the code section the
    // published standards name, else the code itself.
    const ref = cs?.refs?.[0] || null; // the base zone's section, not a height district's
    const codeLink = z.link
      ? { url: z.link, section: ref?.section || null }
      : ref ? { url: ref.url, section: ref.section } : zoneStandards?.code?.url ? { url: zoneStandards.code.url, section: null } : null;
    // Whether the code's use table allows multifamily housing in this zone (the SHRA's zoning test).
    const mfSrc = cs?.multifamily ? (zoneStandards.sources || []).find((x) => x.id === cs.multifamily.source) : null;
    const multifamily = cs?.multifamily ? { allowed: cs.multifamily.allowed, text: cs.multifamily.text, cite: cs.multifamily.cite, source: mfSrc ? { name: mfSrc.title, url: mfSrc.url } : null } : null;
    return { code: z.code, description: z.description, link: z.link, codeLink, measures: m, multifamily };
  });
  // The housing element's stated maximum density for this site, where the zoning gives none.
  const he = (heSites?.sites || []).filter((s) => s.maxDensity).sort((a, b) => b.maxDensity - a.maxDensity)[0];
  // A plan that sets density by map (a range here) gives way to the figure reported for this site.
  const heFor = (z) => !z.measures.densityDuAc || (z.measures.densityDuAc.range && z.measures.densityDuAc.value == null);
  if (he && zones.length && (!zones.some((z) => z.measures.densityDuAc) || zones.every(heFor))) {
    zones[0].measures.densityDuAc = { value: he.maxDensity, from: 'housing element', fromText: FROM_TEXT['housing element'], text: `Maximum density ${he.maxDensity} du/ac reported for this site (Table ${he.table})` };
  }
  // A split parcel: each zone's figure is shown; the comparison uses the most permissive.
  const max = {};
  for (const key of Object.keys(MEASURES)) {
    const vals = zones.map((z) => ({ z, v: z.measures[key] })).filter((x) => x.v);
    if (!vals.length) continue;
    // "No maximum" is the most permissive.
    const rank = (x) => (x.v.noMax ? Infinity : x.v.value ?? x.v.range?.[1] ?? -1);
    const best = vals.reduce((a, b) => (rank(b) > rank(a) ? b : a));
    max[key] = { ...best.v, zone: best.z.code };
  }
  const lot = lotFigures(max, lotSqFt);
  return { zones, max, lot, any: Object.keys(max).length > 0, codeLink: zones.find((z) => z.codeLink)?.codeLink || null };
}

/** Units and floor area a set of limits allows on a lot of this size. */
export function lotFigures(max, lotSqFt) {
  if (!lotSqFt) return { units: null, floorAreaSqFt: null, unitsRange: null, floorAreaRange: null };
  let units = null;
  let unitsBasis = null;
  // No density maximum: the number of homes is whatever fits the floor area, height and other limits.
  const noMax = !!max.densityDuAc?.noMax && max.unitsPerLot?.value == null;
  // A small tolerance, so 1,800 sq ft per unit on a 5,400 sq ft lot gives 3 units, not 2.999….
  // Some codes round fractions: to the nearest whole unit, or up only past 0.75.
  const r = max.densityDuAc?.round;
  const toUnits = (exact) => (r === 'nearest' ? Math.floor(exact + 0.5 + 1e-9)
    : r === 'over-0.75' ? (exact - Math.floor(exact + 1e-9) > 0.75 ? Math.ceil(exact) : Math.floor(exact + 1e-9))
    : Math.floor(exact + 1e-9));
  if (max.densityDuAc?.value != null) {
    units = toUnits((max.densityDuAc.value * lotSqFt) / SQFT_PER_ACRE);
    unitsBasis = r ? `density, ${r === 'nearest' ? 'rounded to the nearest unit' : 'fractions over 0.75 rounded up'}` : 'density';
    // A code's table of the most units allowed on small lots caps the density there.
    const small = (max.densityDuAc.unitsByLot || []).slice().sort((a, b) => a.under - b.under).find((x) => lotSqFt < x.under);
    if (small && small.units < units) { units = small.units; unitsBasis = 'lot size table'; }
  }
  if (max.unitsPerLot?.value != null && (units == null || max.unitsPerLot.value < units)) {
    units = max.unitsPerLot.value;
    unitsBasis = 'units per lot';
  }
  // A plan that maps density or floor area ratio by location: what the lowest and highest figures allow.
  const span = (m, f) => (m?.value == null && Array.isArray(m?.range) ? m.range.map(f) : null);
  let unitsRange = units == null ? span(max.densityDuAc, (d) => toUnits((d * lotSqFt) / SQFT_PER_ACRE)) : null;
  if (unitsRange && max.unitsPerLot?.value != null) unitsRange = unitsRange.map((u) => Math.min(u, max.unitsPerLot.value));
  return {
    units,
    unitsBasis,
    unitsRange,
    noMax,
    floorAreaSqFt: max.far?.value != null ? Math.round(max.far.value * lotSqFt) : null,
    floorAreaRange: span(max.far, (f) => Math.round(f * lotSqFt)),
  };
}

function fmtN(n) {
  return Number(n).toLocaleString('en-US', { maximumFractionDigits: 1 });
}

/**
 * Limits a city maps in their own layer rather than in the zoning layer (zoning file → `mapLimits`),
 * e.g. San Francisco's Height and Bulk Districts. Never throws.
 */
export async function mapLimitsForParcel(source, parcel) {
  const list = source?.mapLimits || [];
  const out = [];
  await Promise.all(list.map(async (ml) => {
    try {
      let rows;
      if (ml.type === 'socrata') {
        const pt = turf.pointOnFeature(parcel).geometry.coordinates;
        rows = (await socrataAtPoint({ url: ml.url, geometryField: ml.geometryField || 'the_geom' }, pt)).map((f) => f.properties);
      } else {
        rows = await queryIntersecting(ml.url, toEsriGeometry(turf.pointOnFeature(parcel).geometry), { outFields: ['*'], request: { timeoutMs: 12000, retries: 1 } });
      }
      for (const r of rows) {
        const shown = String(r[ml.displayField || ml.field] ?? '');
        let v = Number(String(r[ml.field] ?? '').replace(/[^0-9.]/g, ''));
        let extra = '';
        // San Francisco's "130/400-R-3": 130 ft generally, 400 ft only where the district's tower rules allow.
        const two = ml.parse === 'sf-height' && shown.match(/^(\d+)\/(\d+)/);
        if (two) {
          v = Number(two[1]);
          extra = `; up to ${two[2]} ft only where the district’s tower provisions allow`;
        }
        if (!(v > 0)) continue;
        out.push({ key: ml.key, value: v, text: `${ml.label}: ${shown}${extra}`, source: { name: ml.publisher, url: ml.page || ml.url } });
      }
    } catch { /* the zoning layer's own figures still stand */ }
  }));
  return out;
}

/**
 * A zone's maximum density as the jurisdiction itself reported it to HCD: its housing element sites
 * inventory lists each site's current zone and the maximum density that zone allows. Sites elsewhere
 * in the same zone give the zone's figure for this parcel. The most common figure is used (sites
 * under an overlay can differ). Never throws.
 */
export async function inventoryZoneDensities(sources, jurisdictionName, zoneCodes) {
  const c = sources.housingElement?.sitesInventory;
  const codes = [...new Set((zoneCodes || []).map((x) => String(x || '').trim().toUpperCase()).filter(Boolean))];
  if (!c?.tableA || !jurisdictionName || !codes.length) return [];
  const q = (v) => `'${String(v).replace(/'/g, "''")}'`;
  try {
    const res = await getJSON(`${c.tableA}/query`, {
      where: `UPPER(jurisdiction_name) = ${q(String(jurisdictionName).toUpperCase())} AND UPPER(Zoning_Designation_Current) IN (${codes.map(q).join(',')}) AND Max_Density_Allowed_units_per_a > 0`,
      outFields: 'Zoning_Designation_Current,Max_Density_Allowed_units_per_a',
      returnGeometry: false,
      resultRecordCount: 2000,
      f: 'json',
    }, { timeoutMs: 10000, retries: 1 });
    const by = {};
    for (const f of res.features || []) {
      const z = String(f.attributes.Zoning_Designation_Current || '').trim().toUpperCase();
      const v = Number(f.attributes.Max_Density_Allowed_units_per_a);
      if (!(v > 0) || v > 2000) continue;
      (by[z] ||= []).push(v);
    }
    return Object.entries(by).map(([zone, vals]) => {
      const counts = vals.reduce((m, v) => m.set(v, (m.get(v) || 0) + 1), new Map());
      const [value] = [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0];
      const lo = Math.min(...vals);
      const hi = Math.max(...vals);
      return {
        zone,
        value,
        n: vals.length,
        text: `Maximum density ${fmtN(value)} du/ac reported for ${vals.length === 1 ? 'one other site' : `${vals.length} sites`} zoned ${zone} in the housing element sites inventory${lo !== hi ? ` (figures range ${fmtN(lo)}–${fmtN(hi)}; the most common is used)` : ''}`,
        source: { name: 'Housing element sites inventory (DGS / HCD, SB 6)', url: c.page },
      };
    });
  } catch {
    return [];
  }
}
