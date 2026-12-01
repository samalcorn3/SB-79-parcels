// Local base zoning as numbers: height, floor area ratio, density, lot coverage, setbacks, and what
// they allow on this lot. Every figure comes from something the city publishes as data:
//   layer — a numeric field in the city's zoning layer (data/zoning/<id>.json → `standards`);
//   name  — a limit stated in the zone's own name ("Residential 20 du/ac");
//   map   — a separate city layer that maps the limit (San Francisco's Height and Bulk Districts);
//   housing element — the maximum density the city reported for this site in its sites inventory.
// A figure the city publishes only in its zoning code's text is not invented: it is left blank and
// the code section is linked.
import * as turf from '@turf/turf';
import { queryIntersecting, toEsriGeometry } from './arcgis.js';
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

const FROM_TEXT = { layer: 'the city’s zoning layer', name: 'the zone’s name', map: 'a city map layer', 'housing element': 'the housing element sites inventory' };

/**
 * Numbers for each zone on the parcel, and what they allow on this lot.
 * @param zoning   result of zoningForParcel
 * @param opts     { lotSqFt, heSites (heSitesForParcel), mapLimits ([{key, value, text, source}]) }
 */
export function localStandards(zoning, { lotSqFt, heSites, mapLimits = [] } = {}) {
  const zones = (zoning?.zones || []).map((z) => {
    const m = {};
    const put = (key, value, from, text, source) => {
      if (value == null || !Number.isFinite(value) || value < 0 || (value === 0 && !/Setback/.test(key))) return;
      if (m[key] && m[key].from === 'layer') return; // the layer's own field wins
      m[key] = { value, from, fromText: FROM_TEXT[from], text, source };
    };
    for (const l of z.limits || []) {
      const x = measureOf(l.label, l.value);
      if (x) put(x.key, x.value, l.from === 'layer' ? 'layer' : 'name', `${l.label}: ${l.value}`);
    }
    for (const x of mapLimits) put(x.key, x.value, 'map', x.text, x.source);
    // Density follows from lot area per unit where only that is published.
    if (!m.densityDuAc && m.lotAreaPerUnit) put('densityDuAc', SQFT_PER_ACRE / m.lotAreaPerUnit.value, m.lotAreaPerUnit.from, `${fmtN(SQFT_PER_ACRE)} ÷ ${fmtN(m.lotAreaPerUnit.value)} sq ft per unit`);
    return { code: z.code, description: z.description, link: z.link, measures: m };
  });
  // The housing element's stated maximum density for this site, where the zoning gives none.
  const he = (heSites?.sites || []).filter((s) => s.maxDensity).sort((a, b) => b.maxDensity - a.maxDensity)[0];
  if (he && zones.length && !zones.some((z) => z.measures.densityDuAc)) {
    zones[0].measures.densityDuAc = { value: he.maxDensity, from: 'housing element', fromText: FROM_TEXT['housing element'], text: `Maximum density ${he.maxDensity} du/ac reported for this site (Table ${he.table})` };
  }
  // A split parcel: each zone's figure is shown; the comparison uses the most permissive.
  const max = {};
  for (const key of Object.keys(MEASURES)) {
    const vals = zones.map((z) => ({ z, v: z.measures[key] })).filter((x) => x.v);
    if (!vals.length) continue;
    const best = vals.reduce((a, b) => (b.v.value > a.v.value ? b : a));
    max[key] = { ...best.v, zone: best.z.code };
  }
  const lot = lotFigures(max, lotSqFt);
  return { zones, max, lot, any: Object.keys(max).length > 0 };
}

/** Units and floor area a set of limits allows on a lot of this size. */
export function lotFigures(max, lotSqFt) {
  if (!lotSqFt) return { units: null, floorAreaSqFt: null };
  let units = null;
  let unitsBasis = null;
  if (max.densityDuAc) {
    // A small tolerance, so 1,800 sq ft per unit on a 5,400 sq ft lot gives 3 units, not 2.999….
    units = Math.floor((max.densityDuAc.value * lotSqFt) / SQFT_PER_ACRE + 1e-9);
    unitsBasis = 'density';
  }
  if (max.unitsPerLot && (units == null || max.unitsPerLot.value < units)) {
    units = max.unitsPerLot.value;
    unitsBasis = 'units per lot';
  }
  return {
    units,
    unitsBasis,
    floorAreaSqFt: max.far ? Math.round(max.far.value * lotSqFt) : null,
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
