// What each route to building homes allows on a parcel, side by side: local zoning, the State
// Density Bonus Law (§ 65915), SB 79 alone and with a density bonus, AB 2011's two paths, the SHRA,
// and the builder's remedy. Each route gives the same figures (height, FAR, density, homes, floor
// area) and the affordable homes it requires, by income level, including a local inclusionary
// requirement where the jurisdiction's published standards give one.
import { shraFor } from './shra.js';
import { vmtTest } from './ab1893.js';

const SQFT_PER_ACRE = 43560;
export const LEVELS = ['ELI', 'VLI', 'LI', 'MOD'];
export const LEVEL_LABEL = { ELI: 'Extremely low income', VLI: 'Very low income', LI: 'Lower income', MOD: 'Moderate income' };

// § 65915(f): bonus by share of base units. Tables as enacted (AB 2345, AB 1287).
const LI_TABLE = { 10: 20, 11: 21.5, 12: 23, 13: 24.5, 14: 26, 15: 27.5, 16: 29, 17: 30.5, 18: 32, 19: 33.5, 20: 35, 21: 38.75, 22: 42.5, 23: 46.25, 24: 50 };
const VLI_TABLE = { 5: 20, 6: 22.5, 7: 25, 8: 27.5, 9: 30, 10: 32.5, 11: 35, 12: 38.75, 13: 42.5, 14: 46.25, 15: 50 };
// § 65915(v)(2): the additional bonus for further very low or moderate income units.
const ADD_VLI = { 5: 20, 6: 23.75, 7: 27.5, 8: 31.25, 9: 35, 10: 38.75 };
const ADD_MOD = { 5: 20, 6: 22.5, 7: 25, 8: 27.5, 9: 30, 10: 32.5, 11: 35, 12: 38.75, 13: 42.5, 14: 46.25, 15: 50 };
export const DBL_TABLES = { LI_TABLE, VLI_TABLE, ADD_VLI, ADD_MOD };

// § 65915(o)(1)... "designated county" for the very low vehicle travel area rules ((d)(2)(D), (f)(3)(D)(iii)).
const DESIGNATED = new Set(['alameda', 'contra-costa', 'los-angeles', 'marin', 'napa', 'orange', 'riverside', 'sacramento', 'san-bernardino', 'san-diego', 'san-mateo', 'santa-barbara', 'santa-clara', 'solano', 'sonoma', 'ventura', 'san-francisco']);

const ceil = (x) => Math.ceil(x - 1e-9);
const units = (duAc, lotSqFt) => (duAc && lotSqFt ? Math.floor((duAc * lotSqFt) / SQFT_PER_ACRE + 1e-9) : null);
const pctOf = (pct, n) => (n == null ? null : ceil((pct / 100) * n));

/** Affordable homes for each option (an option is one way to comply: { ELI, VLI, LI, MOD } counts). */
const option = (counts, label) => ({ label, ...counts });

/**
 * A local inclusionary requirement from the jurisdiction's published standards
 * (data/zone-standards/<id>.json → inclusionary), applied to a number of homes.
 * @returns { status: 'none'|'applies'|'below-threshold'|'unknown', options, text, source }
 */

// A figure a plan sets by map (density, floor area ratio, height): its lowest and highest, as text.
const fmt = (v) => Number(v).toLocaleString('en-US', { maximumFractionDigits: 2 });
const spanText = (r, f, by = 'location', unit = '') => (Array.isArray(r) ? { text: r[0] === r[1] ? `${f(r[0])}${unit} by ${by}` : `${f(r[0])}–${f(r[1])}${unit} by ${by}` } : null);
// A limit the code states as a rule rather than a figure (e.g. floor area by neighborhood median).
const rule = (x) => (x && x.value == null && x.text && !x.range && !x.noMax ? { text: 'a rule: see the Local zoning tab' } : null);
const byMap = (x, f, unit = '') => (x?.value == null ? spanText(x?.range, f, x?.rangeBy || 'location', unit) : null);

export function localInclusionary(r, homes, { tenure = 'rental' } = {}) {
  const iz = r.zoning?.zoneStandards?.inclusionary;
  if (!iz) return { status: 'unknown', text: 'Local inclusionary requirement: not yet read for this jurisdiction.' };
  const src = (r.zoning.zoneStandards.sources || []).find((s) => s.id === iz.source);
  const source = src ? { name: src.title, url: src.url } : null;
  if (iz.status === 'none') return { status: 'none', text: `No local inclusionary requirement${iz.cite ? ` (${iz.cite})` : ''}.`, source };
  const rules = (iz.rules || []).filter((x) => !x.tenure || x.tenure === 'any' || x.tenure === tenure);
  const rule = rules.filter((x) => homes == null || homes >= (x.minUnits || 0)).sort((a, b) => (b.minUnits || 0) - (a.minUnits || 0))[0];
  if (homes == null) {
    // The number of homes is not fixed (no density maximum, or not known): give the requirement as
    // percentages, from the smallest project it applies to.
    const first = [...rules].sort((a, b) => (a.minUnits || 0) - (b.minUnits || 0))[0];
    if (!first) return { status: 'no-count', text: 'The local inclusionary requirement depends on the number of homes, which is not known here.', source };
    return {
      status: 'percent',
      options: (first.options || []).map((o, i) => option(Object.fromEntries(LEVELS.map((l) => [l, o[l] || 0])), String.fromCharCode(97 + i))),
      totalPct: (first.options || []).map((o) => totalBasis(o, first)),
      basis: first.basis || 'total',
      minUnits: first.minUnits || 0,
      text: first.text || `Local inclusionary requirement${first.minUnits ? `, for projects of ${first.minUnits} or more homes` : ''}.`,
      source,
    };
  }
  if (!rule) return { status: 'below-threshold', text: `The local inclusionary requirement applies only above ${Math.min(...rules.map((x) => x.minUnits || 0))} homes.`, source };
  // Percentages of all homes, or (basis "market-rate") of the market-rate homes: A = P% × (T − A).
  // "alternate" splits the total between levels in turn, starting with the deepest listed.
  const countsFor = (o) => {
    const P = LEVELS.reduce((a, l) => a + (o[l] || 0), 0);
    if (homes == null) return Object.fromEntries(LEVELS.map((l) => [l, null]));
    if (rule.basis !== 'market-rate' && rule.split !== 'alternate') return Object.fromEntries(LEVELS.map((l) => [l, o[l] ? pctOf(o[l], homes) : 0]));
    const total = rule.basis === 'market-rate' ? ceil((homes * P) / (100 + P)) : pctOf(P, homes);
    const levels = LEVELS.filter((l) => o[l] > 0);
    const out = Object.fromEntries(LEVELS.map((l) => [l, 0]));
    if (rule.split === 'alternate') for (let k = 0; k < total; k++) out[levels[k % levels.length]] += 1;
    else { let left = total; levels.forEach((l, i) => { const n = i === levels.length - 1 ? left : ceil((total * o[l]) / P); out[l] = Math.min(n, left); left -= out[l]; }); }
    return out;
  };
  return {
    status: 'applies',
    options: (rule.options || []).map((o, i) => option(countsFor(o), String.fromCharCode(97 + i))),
    pcts: rule.options,
    text: rule.text || null,
    source,
  };
}

/** Inclusionary requirements of several projects, added up option by option. */
function sumInclusionary(list) {
  const applying = list.filter((x) => x.status === 'applies');
  if (!applying.length) return list[0] || { status: 'unknown' };
  if (list.some((x) => !['applies', 'below-threshold'].includes(x.status))) return list.find((x) => !['applies', 'below-threshold'].includes(x.status));
  const n = Math.min(...applying.map((x) => x.options.length));
  return { ...applying[0], options: Array.from({ length: n }, (_, i) => option(Object.fromEntries(LEVELS.map((l) => [l, applying.reduce((a, x) => a + (x.options[i][l] || 0), 0)])), applying[0].options[i].label)) };
}

const roundPct = (o) => option(Object.fromEntries(LEVELS.map((l) => [l, Math.round((o[l] || 0) * 10) / 10])), o.label);
const sum = (o) => LEVELS.reduce((a, l) => a + (o[l] || 0), 0);

/** A local option's percentages as shares of all homes (a share P of market-rate homes is P/(100+P) of all). */
function totalBasis(o, rule) {
  const P = sum(o);
  if (rule.basis !== 'market-rate' || !P) return option(Object.fromEntries(LEVELS.map((l) => [l, o[l] || 0])));
  const k = 100 / (100 + P);
  return option(Object.fromEntries(LEVELS.map((l) => [l, (o[l] || 0) * k])));
}
const deepest = (o) => LEVELS.find((l) => o[l] > 0);

/**
 * A state law's affordability, or the local requirement in its place where the law says the local
 * one applies if it requires more or deeper affordability (§ 65912.157(i)(2); § 65912.122(c)).
 */
function stateOrLocal(stateOptions, local) {
  if (local?.status !== 'applies' || !local.options?.length) return { options: stateOptions, local };
  if (!stateOptions.length) return { options: local.options, local, usesLocal: true };
  const s = stateOptions[0];
  const l = local.options[0];
  const more = sum(l) > sum(s);
  const deeper = LEVELS.indexOf(deepest(l)) < LEVELS.indexOf(deepest(s));
  return more || deeper ? { options: local.options, local, usesLocal: true } : { options: stateOptions, local };
}

/** All routes for a report. `ab` is the AB 2011 result (undefined while loading, null if it failed). */
export function routesFor(r, ab) {
  const lotSqFt = r.parcel?.lotSqFt || null;
  const acres = lotSqFt ? lotSqFt / SQFT_PER_ACRE : null;
  const ls = r.localStandards;
  const m = ls?.max || {};
  const localDensity = m.densityDuAc?.value ?? null;
  const localUnits = ls?.lot?.units ?? null;
  const localHeight = m.heightFt?.value ?? null;
  const nearTransit = (r.transitStops?.stops || []).length > 0;
  const vlvta = vmtTest(r.vmt).status === 'yes' && DESIGNATED.has(r.county?.id);
  const out = [];

  // Local zoning.
  const noMax = !!ls?.lot?.noMax;
  const zoneCodes = (r.zoning?.zones || []).map((z) => z.code).filter(Boolean).join(' / ');
  const izLocal = localInclusionary(r, noMax ? null : localUnits);
  const izAfford = (iz) => (iz.status === 'applies' ? { options: iz.options } : iz.status === 'percent' ? { options: iz.options, pct: true } : iz.status === 'none' || iz.status === 'below-threshold' ? { none: true } : null);
  out.push({
    id: 'local', title: 'Local zoning',
    subtitle: zoneCodes ? `Zone ${zoneCodes}${ls?.codeLink?.section ? ` · ${ls.codeLink.section}` : ''}` : null,
    link: ls?.codeLink?.url || null,
    status: ls?.any ? { kind: 'applies', text: 'Base zoning' } : { kind: 'unknown', text: 'Limits not yet read' },
    values: {
      heightFt: localHeight ?? byMap(m.heightFt, fmt, ' ft') ?? rule(m.heightFt),
      far: m.far?.value ?? (m.far?.noMax ? { text: 'none set', unbounded: true } : byMap(m.far, fmt) ?? rule(m.far)),
      densityDuAc: noMax ? { text: 'no maximum', unbounded: true } : localDensity ?? byMap(m.densityDuAc, fmt),
      units: noMax ? { text: 'set by floor area and height' } : localUnits ?? spanText(ls?.lot?.unitsRange, fmt),
      floorAreaSqFt: ls?.lot?.floorAreaSqFt ?? spanText(ls?.lot?.floorAreaRange, fmt, 'location', ' sq ft'),
    },
    afford: izAfford(izLocal),
    affordNote: `${izLocal.text}${izLocal.status === 'percent' ? ` Shown as percentages${izLocal.basis === 'market-rate' ? ' of the market-rate homes' : ' of all homes'}, since the zone sets no number of homes.` : ''}${noMax ? ' The zone has no density maximum: the number of homes is whatever fits the floor area, height and other standards.' : ''}${['heightFt', 'far', 'densityDuAc'].some((k) => m[k]?.value == null && m[k]?.range && !m[k]?.rangeBy) ? ' Where a figure is a range, the plan sets it by map and no city layer maps it, so the lowest and highest the plan allows are shown; the plan’s map gives this parcel’s figure.' : ''}`,
  });

  // Density Bonus Law, mostly market-rate: the largest bonus, 50% for 15% very low income
  // (§ 65915(f)(2)) plus 50% more for 15% moderate income (§ 65915(v)), i.e. twice the base.
  // Where the zone has no density maximum, the base is the capacity a base-density study shows
  // under the zone's other standards (§ 65915(o)(6)), so the bonus is given as a share of it.
  // Where the code caps the lot by a table or a per-lot limit below its density, that cap is the
  // maximum allowable density on this lot, so it is the base.
  const capped = ['lot size table', 'units per lot'].includes(ls?.lot?.unitsBasis) && localUnits != null;
  const base = capped ? localUnits : localDensity && acres ? ceil(localDensity * acres) : null; // fractional units round up, (f)(5)
  const perAcre = (n) => (capped && acres ? n / acres : null);
  const studyNote = 'The zone sets no density in units per acre, so base density is the realistic capacity under its floor area, height and other standards, shown by a base-density study the city must accept (§ 65915(o)(6)).';
  // A city's own concession menu for density bonus projects (zone-standards `densityBonus`).
  const menu = r.zoning?.zoneStandards?.densityBonus?.text ? ` Local menu (${r.zoning.zoneStandards.densityBonus.cite}): ${r.zoning.zoneStandards.densityBonus.text}` : '';
  const dbl = (() => {
    const col = { id: 'dbl', title: 'Density bonus', subtitle: 'Mostly market-rate' };
    if (noMax) {
      const own = option({ ELI: 0, VLI: 15, LI: 0, MOD: 15 }, 'a');
      return {
        ...col,
        status: { kind: 'applies', text: '+100% on a base-density study' },
        values: { heightFt: localHeight, far: m.far?.value ?? null, densityDuAc: { text: '2 × study' }, units: { text: '2 × study' }, floorAreaSqFt: null },
        afford: { options: [izLocal.status === 'percent' ? roundPct(maxPerLevel(own, izLocal.totalPct[0])) : own], pct: true },
        affordNote: `${studyNote} 15% very low and 15% moderate income of the base homes give +100%; 15% very low income alone gives +50% (§ 65915(f)(2), (v)). Waivers can relax height and floor area to fit the bonus (§ 65915(e)).${izLocal.status === 'percent' ? ' Includes the local inclusionary requirement (the larger at each level, as shares of all homes).' : ''}${menu}`,
      };
    }
    if (base == null) return { ...col, status: { kind: 'unknown', text: 'Needs the zoning’s density' }, values: {} };
    if (base < 5) return { ...col, status: { kind: 'none', text: 'Base under 5 homes' }, why: `The base density allows ${base} home${base === 1 ? '' : 's'}; a density bonus needs at least 5 (§ 65915(i)).`, values: {} };
    const bonus = ceil(base * 1.0);
    const iz = localInclusionary(r, base);
    const own = option({ ELI: 0, VLI: pctOf(15, base), LI: 0, MOD: pctOf(15, base) }, 'a');
    const options = iz.status === 'applies' ? [maxPerLevel(own, iz.options[0])] : [own];
    return {
      ...col,
      status: { kind: 'applies', text: '+100%: 15% very low and 15% moderate income' },
      values: { heightFt: localHeight, far: m.far?.value ?? null, densityDuAc: perAcre(base + bonus) ?? localDensity * 2, units: base + bonus, floorAreaSqFt: null },
      afford: { options },
      affordNote: `Of the ${base} base homes; a 50% bonus needs only the 15% very low income homes (§ 65915(f)(2), (v)). Waivers can relax height and floor area where needed to fit the bonus (§ 65915(e)).${iz.status === 'applies' ? ' Includes the local inclusionary requirement (the larger at each level).' : ''}${menu}`,
    };
  })();
  out.push(dbl);

  // Density Bonus Law, 100% affordable (§ 65915(b)(1)(G), (f)(3)(D), (d)(2)(D)).
  out.push((() => {
    const col = { id: 'dbl100', title: 'Density bonus', subtitle: '100% affordable' };
    const unlimited = nearTransit || vlvta;
    const why = nearTransit ? 'within ½ mile of a major transit stop' : vlvta ? 'in a very low vehicle travel area in a designated county' : null;
    if (!unlimited && base == null && !noMax) return { ...col, status: { kind: 'unknown', text: 'Needs the zoning’s density' }, values: {} };
    // Every category of § 65915(b)(1), the 100% affordable one included, is for "a housing
    // development, excluding any units permitted by the density bonus": at least 5 homes the zoning
    // already allows (§ 65915(i)). No limit on density near transit applies only once a project qualifies.
    if (!noMax && base != null && base < 5) {
      return { ...col, status: { kind: 'none', text: 'Base under 5 homes' }, why: `The base density allows ${base} home${base === 1 ? '' : 's'}; a density bonus, the 100% affordable one included, is only for a project of at least 5 homes not counting bonus homes (§ 65915(b)(1), (i)). The rule against density limits near transit (§ 65915(f)(3)(D)(ii)) applies only once a project qualifies.`, values: {} };
    }
    const total = unlimited || noMax ? null : base + ceil(base * 0.8);
    // A density bonus does not waive local rules other than development standards (§ 65915(j)(2)),
    // so a local inclusionary requirement's extremely and very low income shares still apply: they
    // are met by making that share of the lower income homes deeper. Shown as percentages, since a
    // 100% affordable project's size is its own choice.
    const izp = localInclusionary(r, null);
    const floors = izp.status === 'percent'
      ? izp.options.map((o) => ({ label: o.label, ELI: o.ELI || 0, VLI: o.VLI || 0 })).filter((o) => o.ELI || o.VLI)
      : [];
    const floorNote = floors.length ? ` The local inclusionary requirement still applies${izp.minUnits ? ` to projects of ${izp.minUnits} or more homes` : ''}: a density bonus does not waive local rules other than development standards (§ 65915(j)(2)), so at least the extremely and very low income shares shown must be among the lower income homes.` : '';
    return {
      ...col,
      status: { kind: 'applies', text: unlimited ? `No density limit: ${why}` : noMax ? '+80% on a base-density study' : '+80%' },
      values: {
        heightFt: unlimited && localHeight != null ? localHeight + 33 : localHeight,
        far: null,
        densityDuAc: unlimited ? { text: 'no limit', unbounded: true } : noMax ? { text: '1.8 × study' } : perAcre(total) ?? localDensity * 1.8,
        units: unlimited ? { text: 'no limit', unbounded: true } : noMax ? { text: '1.8 × study' } : total,
        floorAreaSqFt: null,
      },
      afford: { all: 'LI', text: floors.length ? 'the rest, up to 20% moderate' : 'all, up to 20% moderate', ...(floors.length ? { floors } : {}) },
      affordNote: `Every home for lower income households (up to 20% may be moderate income) (§ 65915(b)(1)(G)).${floorNote}${unlimited ? ' Height: up to three more stories or 33 ft above the local limit (§ 65915(d)(2)(D)).' : noMax ? ` ${studyNote}` : ''}${menu}`,
    };
  })());

  // SB 79, and SB 79 with a density bonus on SB 79's density (§ 65912.157(d)).
  const s = r.standards;
  const sbBinding = ['statute', 'statute-unless-excluded'].includes(r.regime?.regime);
  const sbStatus = !r.mpo ? { kind: 'none', text: 'Not in this county' } : r.regime?.regime === 'error' ? { kind: 'unknown', text: 'TOD-zone map did not answer' } : !s ? { kind: 'none', text: 'Not in a TOD zone' } : sbBinding ? { kind: 'applies', text: zoneText(r) } : { kind: 'maybe', text: `${zoneText(r)}; a local plan may govern` };
  const sbUnits = s?.lot?.maxUnits ?? null;
  const sbIz = localInclusionary(r, sbUnits);
  const sbState = sbUnits != null && sbUnits > 10
    ? [option({ ELI: pctOf(7, sbUnits), VLI: 0, LI: 0, MOD: 0 }, 'a'), option({ ELI: 0, VLI: pctOf(10, sbUnits), LI: 0, MOD: 0 }, 'b'), option({ ELI: 0, VLI: 0, LI: pctOf(13, sbUnits), MOD: 0 }, 'c')]
    : [];
  const sbAff = stateOrLocal(sbState, sbIz);
  out.push({
    id: 'sb79', title: 'SB 79', status: sbStatus,
    values: s ? { heightFt: s.max.heightFt?.value ?? null, far: s.max.far?.value ?? null, densityDuAc: s.max.densityDuAc?.value ?? null, units: sbUnits, floorAreaSqFt: s.lot?.floorAreaSqFt ?? null } : {},
    afford: s ? (sbAff.options.length ? { options: sbAff.options } : { none: true }) : null,
    affordNote: s ? (sbUnits != null && sbUnits <= 10 ? 'No affordable homes required for 10 or fewer (§ 65912.157(i)(1)(B)).' : sbAff.usesLocal ? 'The local inclusionary requirement, which asks for more, applies in place of SB 79’s (§ 65912.157(i)(2)).' : `One of: 7% extremely low, 10% very low, or 13% lower income (§ 65912.157(i)).${sbIz.status === 'unknown' ? ' A higher local inclusionary requirement would apply instead.' : ''}`) : null,
  });
  out.push((() => {
    const col = { id: 'sb79dbl', title: 'SB 79 + density bonus', subtitle: 'Mostly market-rate' };
    if (!s || sbStatus.kind === 'none' || sbStatus.kind === 'unknown') return { ...col, status: sbStatus, values: {} };
    const b = sbUnits;
    const iz = localInclusionary(r, b);
    const own = option({ ELI: 0, VLI: pctOf(15, b), LI: 0, MOD: pctOf(15, b) }, 'a');
    return {
      ...col,
      status: { kind: sbStatus.kind, text: '+100% on SB 79’s density' },
      values: { heightFt: s.max.heightFt?.value ?? null, far: s.max.far?.value ?? null, densityDuAc: (s.max.densityDuAc?.value ?? 0) * 2, units: b + ceil(b * 1.0), floorAreaSqFt: s.lot?.floorAreaSqFt ?? null },
      afford: { options: [iz.status === 'applies' ? maxPerLevel(own, iz.options[0]) : own] },
      affordNote: `Bonus calculated on SB 79’s density as the base (§ 65912.157(d)); 15% very low and 15% moderate income of the ${b} base homes. No waiver or concession for height beyond SB 79’s, except for a 100% affordable project (§ 65912.157(d)).`,
    };
  })());

  // AB 2011: mixed-income (§ 65912.122, .123) and 100% affordable (§ 65912.112, .113).
  const failing = (p) => (p?.criteria || []).find((c) => c.status === 'fails');
  const whyFails = (p) => { const c = failing(p); return c ? `${c.text}${c.cite ? ` (${c.cite})` : ''}${c.detail ? `: ${c.detail}` : ''}` : null; };
  const abStatus = (p) => (ab === undefined ? { kind: 'loading', text: 'Checking…' } : !p ? { kind: 'unknown', text: 'Not evaluated' } : p.status === 'fails' ? { kind: 'none', text: 'Not eligible' } : p.status === 'meets' ? { kind: 'applies', text: 'Eligible' } : { kind: 'maybe', text: 'Possibly eligible' });
  const metro = r.builderRemedy?.defaultDensity === 30;
  const st = ab?.standards;
  const abDensity = st ? (metro ? st.density.metropolitan : st.density.other) : null;
  const abUnits = abDensity && lotSqFt ? units(Math.max(abDensity, localDensity || 0), lotSqFt) : null;
  const abIz = localInclusionary(r, abUnits);
  const abState = abUnits != null ? [option({ ELI: pctOf(5, abUnits), VLI: pctOf(8, abUnits), LI: 0, MOD: 0 }, 'a'), option({ ELI: 0, VLI: 0, LI: pctOf(15, abUnits), MOD: 0 }, 'b')] : [];
  const abAff = { options: combineEach(abState, abIz), usesLocal: abIz.status === 'applies' };
  out.push({
    id: 'ab2011', title: 'AB 2011', subtitle: 'Mixed-income', status: abStatus(ab?.paths?.mixed), why: whyFails(ab?.paths?.mixed),
    values: st ? { heightFt: Math.max(st.heightFt?.value ?? 0, localHeight || 0) || null, far: null, densityDuAc: Math.max(abDensity, localDensity || 0), units: abUnits, floorAreaSqFt: null } : {},
    afford: st ? { options: abAff.options } : null,
    affordNote: st ? `Rental: 5% extremely low plus 8% very low income, or 15% lower income (§ 65912.122(a)); ownership: 30% moderate or 15% lower income (§ 65912.122(b)). ${abAff.usesLocal ? 'Combined with the local inclusionary requirement: the higher share and the deeper level of the two (§ 65912.122(c)).' : 'A higher or deeper local requirement would also apply (§ 65912.122(c)).'}` : 'Shown once the commercial-corridor frontage is measured.',
    note: metro ? 'Metropolitan jurisdiction figures.' : 'Non-metropolitan jurisdiction figures.',
  });
  const dd = r.builderRemedy?.defaultDensity ?? null;
  out.push({
    id: 'ab2011aff', title: 'AB 2011', subtitle: '100% affordable', status: abStatus(ab?.paths?.affordable), why: whyFails(ab?.paths?.affordable),
    values: { heightFt: localHeight, far: null, densityDuAc: dd ? { text: `≥ ${dd} (no cap)` } : null, units: dd && lotSqFt ? { text: `≥ ${units(dd, lotSqFt)}` } : null, floorAreaSqFt: null },
    afford: { all: 'LI', text: 'all' },
    affordNote: 'Every home for lower income households (§ 65912.112(a)). Density at least HCD’s default density, with the standards of the closest zone allowing it (§ 65912.113(b), (e)); a density bonus can add more.',
  });

  // SHRA.
  out.push((() => {
    const col = { id: 'shra', title: 'SHRA', subtitle: 'Small-lot subdivision' };
    if (ab === undefined) return { ...col, status: { kind: 'loading', text: 'Checking…' }, values: {} };
    const x = shraFor(r, ab);
    const p = x.plan;
    const u = p.homes || null;
    const each = p.mode === 'each';
    // Kept as separate lots, each parcel's project meets the inclusionary ordinance on its own homes.
    const iz = each ? sumInclusionary(x.parts.filter((q) => q.homes > 0).map((q) => localInclusionary(r, q.homes, { tenure: 'ownership' }))) : localInclusionary(r, u, { tenure: 'ownership' });
    const far = each ? (p.floorAreaSqFt && lotSqFt ? Math.round((p.floorAreaSqFt / lotSqFt) * 100) / 100 : null) : p.far;
    return {
      ...col,
      subtitle: each ? `Each of ${p.parcels} parcels subdivided` : col.subtitle,
      status: x.status === 'fails' ? { kind: 'none', text: 'Not eligible' } : x.status === 'meets' ? { kind: 'applies', text: 'Eligible' } : { kind: 'maybe', text: 'Possibly eligible' },
      why: whyFails(x),
      values: { heightFt: null, far, densityDuAc: u != null && acres ? u / acres : null, units: u, floorAreaSqFt: p.floorAreaSqFt },
      afford: iz.status === 'applies' ? { options: iz.options } : { none: true },
      affordNote: `No affordable homes required by the SHRA itself; a local inclusionary ordinance applies (§ 66499.41(a)(7)).${iz.status === 'unknown' ? ' Not yet read for this jurisdiction.' : ''}${each ? ` Each original parcel kept as its own lot and subdivided separately, up to 10 homes each (§ 66499.41(a)(1)(A)); merged, the site would allow ${x.one.homes || 'no'} home${x.one.homes === 1 ? '' : 's'}. Inclusionary homes counted parcel by parcel.` : ''} FAR is the lowest the city may impose, not a cap.`,
    };
  })());

  // Builder's remedy: shown only where the housing element is not found compliant.
  const br = r.builderRemedy;
  if (br && br.status !== 'compliant') {
    const cap = br.density?.cap ?? null;
    out.push({
      id: 'br', title: 'Builder’s remedy', status: br.status === 'out' ? { kind: 'applies', text: 'Housing element out of compliance' } : { kind: 'unknown', text: 'Housing element status unknown' },
      values: { heightFt: null, far: null, densityDuAc: cap, units: br.lot?.units ?? null, floorAreaSqFt: null },
      afford: { options: [option({ ELI: pctOf(7, br.lot?.units), VLI: 0, LI: 0, MOD: 0 }, 'a'), option({ ELI: 0, VLI: pctOf(10, br.lot?.units), LI: 0, MOD: 0 }, 'b'), option({ ELI: 0, VLI: 0, LI: pctOf(13, br.lot?.units), MOD: 0 }, 'c')] },
      affordNote: 'One of: 7% extremely low, 10% very low or 13% lower income (mixed income), or all lower or all moderate income (§ 65589.5(h)(3)). Sets density only; other standards apply unless they would prevent it.',
    });
  }
  return out;
}

/**
 * The fewest affordable homes that satisfy two requirements at once. A home at a deeper income level
 * also counts toward a shallower requirement, so the requirements are compared cumulatively from
 * the deepest level (extremely low income) down.
 */
export function maxPerLevel(a, b, label = 'a') {
  const out = {};
  let ca = 0; let cb = 0; let have = 0;
  for (const l of LEVELS) {
    ca += a?.[l] || 0;
    cb += b?.[l] || 0;
    out[l] = Math.max(ca, cb) - have;
    have += out[l];
  }
  return option(out, label);
}

/** Every state option combined with the local requirement (§ 65912.122(c): the higher share, the deeper level). */
function combineEach(stateOptions, local) {
  if (local?.status !== 'applies' || !local.options?.length) return stateOptions;
  if (!stateOptions.length) return local.options;
  return stateOptions.map((o) => maxPerLevel(o, local.options[0], o.label));
}

/** "Within 200 ft of a Tier 2 stop": the parcel's best SB 79 zone, in words. */
export function zoneText(r) {
  const zs = r.zones || [];
  if (!zs.length) return 'Not in a TOD zone';
  const rank = { adjacent: 0, quarter: 1, half: 2 };
  const z = [...zs].sort((a, b) => (a.tier || 9) - (b.tier || 9) || (rank[a.band] ?? 3) - (rank[b.band] ?? 3))[0];
  const dist = { adjacent: '200 ft', quarter: '¼ mile', half: '½ mile' }[z.band] || 'a TOD zone';
  return `Within ${dist} of a Tier ${z.tier} stop`;
}
