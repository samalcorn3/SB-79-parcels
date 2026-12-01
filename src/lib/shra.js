// Starter Home Revitalization Act small-lot subdivisions (SB 684, 2023; SB 1123, 2024):
// Gov. Code § 66499.41 (the map) and § 65852.28 (the homes). Up to 10 parcels and 10 homes on a
// multifamily-zoned lot of up to 5 acres, or a vacant single-family-zoned lot of up to 1.5 acres,
// approved ministerially within 60 days.
//
// Every test is decided from data where the site has it: the zoning, the lot, the housing element,
// and the checks shared with AB 2011 (urban surroundings, urbanized area, site exclusions, existing
// and demolished housing). The figures (units, lots, floor area, setbacks, parking) follow from the
// statute and this lot.

const SQFT_PER_ACRE = 43560;
const C = (id, cite, text, status, detail, extra = {}) => ({ id, cite, text, status, detail, ...extra });

const SF = /single[- ]?family|one[- ]family|\bR-?1\b|\bR1[A-Z-]|\bRS\b|\bRS-|\bRE\d*\b|\bRE-|\bRA\b|\bRR\b|rural res|estate|hillside res|very low density res/i;
const TWO = /two[- ]family|duplex|\bR-?2\b|\bR2[A-Z-]/i;
const MF = /multi[- ]?family|multiple[- ]family|multi-unit|apartment|\bR-?[3-5]\b|\bR[3-5][A-Z-]|\bRM\b|\bRM-|\bRM\d|\bRD\d|\bMF\b|medium[- ]density|high[- ]density/i;

/**
 * Whether a zone allows multifamily homes, is a single-family zone, or cannot be told from its name.
 * @returns 'multifamily' | 'single-family' | 'two-family' | 'commercial' | 'none' | 'unknown'
 */
export function residentialType(zone) {
  const t = `${zone.code || ''} ${zone.description || ''} ${zone.category || ''}`;
  if (/mixed/.test(zone.class || '')) return 'multifamily';
  if (MF.test(t)) return 'multifamily';
  if (TWO.test(t)) return 'two-family';
  if (SF.test(t)) return 'single-family';
  if (['commercial', 'office'].includes(zone.class)) return 'commercial';
  if (['industrial', 'parking', 'public', 'open-space', 'agricultural'].includes(zone.class)) return 'none';
  return 'unknown';
}

const A6 = {
  'a6-farmland': '(a)(9)(A)', 'a6-wetlands': '(a)(9)(B)', 'a6-fire': '(a)(9)(C)', 'a6-hazardous': '(a)(9)(D)', 'a6-fault': '(a)(9)(E)',
  'a6-flood': '(a)(9)(F)', 'a6-floodway': '(a)(9)(G)', 'a6-conservation-plan': '(a)(9)(H)', 'a6-habitat': '(a)(9)(I)', 'a6-easement': '(a)(9)(J)',
};

/**
 * The SHRA for a finished report. `ab` is the AB 2011 result (its shared site checks), or undefined
 * while it loads, or null if it failed.
 */
export function shraFor(r, ab) {
  const lotSqFt = r.parcel?.lotSqFt || null;
  const acres = lotSqFt ? lotSqFt / SQFT_PER_ACRE : null;
  const zones = r.zoning?.zones || [];
  const types = zones.map((z) => ({ z, t: residentialType(z) }));
  const mf = types.some((x) => x.t === 'multifamily');
  const sfOnly = types.length > 0 && types.every((x) => x.t === 'single-family');
  const site = ab?.site || {};
  const use = site.use;
  const vacant = use?.class === 'vacant';
  const criteria = [];

  // (a)(2)(A)–(B): zoning, vacancy and lot size.
  const zoneNames = zones.map((z) => `${z.code}${z.description && z.description !== z.code ? ` (${z.description})` : ''}`).join(' / ') || 'no zone found';
  if (!zones.length) {
    criteria.push(C('zone', '§ 66499.41(a)(2)(A)–(B)', 'Zoned for multifamily homes (lot up to 5 acres), or vacant and zoned single-family (up to 1.5 acres)', 'confirm', 'No zoning layer was found for this parcel.'));
  } else if (mf) {
    criteria.push(C('zone', '§ 66499.41(a)(2)(A)(i), (B)(i)', 'Zoned for multifamily homes, on a lot of 5 acres or less', acres <= 5 ? 'meets' : 'fails',
      `Zoned ${zoneNames}, which allows multifamily homes; the lot is ${acres?.toFixed(2)} acres${acres > 5 ? ', over the 5-acre limit' : ''}.`));
  } else if (sfOnly) {
    const status = acres > 1.5 ? 'fails' : use ? (vacant ? 'meets' : 'fails') : 'confirm';
    criteria.push(C('zone', '§ 66499.41(a)(2)(A)(ii), (B)(ii)', 'Zoned single-family: the lot must be vacant and 1.5 acres or less', status,
      `Zoned ${zoneNames} (single-family); the lot is ${acres?.toFixed(2)} acres${acres > 1.5 ? ', over the 1.5-acre limit' : ''}. ${use ? (vacant ? `${cap(site.recorder || 'the assessor')} records it as vacant.` : `${cap(site.recorder || 'the assessor')} records ${use.description || use.label} on it, so it is not vacant.`) : ab === undefined ? 'Whether it is vacant is being checked.' : 'Whether it is vacant is not recorded in a public layer for this county.'} A permanent structure counts unless abandoned and uninhabitable.`));
  } else {
    const kinds = [...new Set(types.map((x) => x.t))];
    const why = kinds.includes('two-family') ? 'a two-family zone; whether it counts as zoned for multifamily use is not settled'
      : kinds.includes('commercial') ? 'a commercial zone; it qualifies if the zone allows multifamily homes, which the use table decides'
        : kinds.includes('none') ? 'a zone that does not allow homes' : 'a zone whose name does not say whether multifamily homes are allowed';
    criteria.push(C('zone', '§ 66499.41(a)(2)(A)', 'Zoned to allow multifamily homes (lot up to 5 acres), or vacant and zoned single-family (up to 1.5 acres)',
      kinds.every((k) => k === 'none') ? 'fails' : 'confirm', `Zoned ${zoneNames}: ${why}. The lot is ${acres?.toFixed(2)} acres.`));
  }

  // (a)(2)(B), (C): shared with AB 2011.
  const crit = Object.fromEntries((ab?.paths?.affordable?.criteria || []).map((c) => [c.id, c]));
  const borrowed = (id, cite, text, from, note = '') => {
    if (ab === undefined) return C(id, cite, text, 'not-evaluated', 'Checking…');
    const c = crit[from];
    if (!c) return C(id, cite, text, 'not-evaluated', 'The shared site check did not run.');
    return C(id, cite, text, c.status, `${c.detail}${note}`, { source: c.source, links: c.links });
  };
  criteria.push(borrowed('urban-uses', '§ 66499.41(a)(2)(B); Pub. Resources Code § 21159.25(a)(2)', 'Substantially surrounded by qualified urban uses (at least 75% of the perimeter)', 'urban-uses',
    ' The test is the same 75% of the perimeter adjoining urban uses that AB 2011 uses.'));
  criteria.push(borrowed('urbanized', '§ 66499.41(a)(2)(C)', 'In a city that includes part of an urbanized area (or, unincorporated, in an urbanized area or urban cluster in a county of over 600,000 people)', 'urbanized',
    r.jurisdiction?.incorporated === false ? ' For unincorporated land the county must also have more than 600,000 people.' : ''));

  // (a)(9): site exclusions (same list as § 65913.4(a)(6) except the coastal zone).
  for (const [id, cite] of Object.entries(A6)) {
    const c = crit[id];
    if (ab === undefined) { criteria.push(C(id, `§ 66499.41${cite}`, id.slice(3), 'not-evaluated', 'Checking…')); continue; }
    if (c) criteria.push(C(id, `§ 66499.41${cite}`, c.text, c.status, c.detail, { source: c.source, links: c.links }));
  }

  // (a)(8): existing and demolished housing.
  criteria.push(housingTest(r, site, ab));

  // (a)(5): the housing element and the minimum number of homes.
  const units = unitFigures(r, acres, mf || !sfOnly ? 600 : 1200);
  criteria.push(C('min-units', '§ 66499.41(a)(5)', 'Enough homes: at least the housing element’s count for the site, or 66% of the maximum density', units.minUnits == null ? 'confirm' : units.minUnits > 10 ? 'fails' : 'meets', units.minText));

  // ZIP codes 91001 and 91003 (Altadena, after the Eaton fire), applications from October 1, 2026.
  const zip = (String(r.parcel?.address || '').match(/\b9\d{4}\b/) || String(r.input?.geocoded?.label || '').match(/\b9\d{4}\b/) || [null])[0];
  if (zip === '91001' || zip === '91003') {
    criteria.push(C('zip', '§ 66499.41(j)', 'Not in ZIP code 91001 or 91003 (applications from October 1, 2026)', 'fails', `The parcel is in ZIP code ${zip}. Only a 100% affordable project by a community land trust or nonprofit can use the SHRA here.`));
  }

  // Not decidable from public data: water and sewer service, an earlier SHRA lot, Ellis Act withdrawals.
  const status = criteria.some((c) => c.status === 'fails') ? 'fails' : criteria.every((c) => ['meets', 'none-mapped'].includes(c.status)) ? 'meets' : 'confirm';
  return { status, criteria, units, acres, zoneType: mf ? 'multifamily' : sfOnly ? 'single-family' : 'unclear', parking: parkingRule(r) };
}

const cap = (s) => String(s).charAt(0).toUpperCase() + String(s).slice(1);

/**
 * Two or more homes on one parcel that is not a condominium or cooperative unit: at most one can
 * be the owner's home, so the others are rental housing. Returns what the record says, or null.
 */
export function rentalHomes(use) {
  if (!use || /condo|co-?op|cooperative|own(er|ership)|time ?share/i.test(use.description || '')) return null;
  const n = Number(use.units) || 0;
  if (n >= 2) return { units: n, what: `${n} homes (${use.description || use.label})` };
  if (use.class === 'residential') return { units: null, what: `${use.description || 'an apartment building'} (5 or more homes)` };
  return null;
}

/** § 66499.41(a)(8): no demolition of rent-restricted, rent-controlled, or recently tenant-occupied housing. */
function housingTest(r, site, ab) {
  const cite = '§ 66499.41(a)(8)';
  const text = 'No demolition of rent-restricted or rent-controlled housing, or housing tenants lived in within 5 years';
  if (ab === undefined) return C('housing', cite, text, 'not-evaluated', 'Checking…');
  if (site.lihtc?.length) return C('housing', cite, text, 'fails', `Rent-restricted housing stands on the site: ${site.lihtc[0].name}, a federal low-income housing tax credit project (HUD).`);
  const since = new Date().getFullYear() - 5;
  const renter = (site.demolitions?.apr?.rows || []).filter((x) => x.tenure === 'renter' && x.year >= since && !/destroy/i.test(x.how || ''));
  if (renter.length) {
    const x = renter[0];
    return C('housing', cite, text, 'fails', `HCD’s Annual Progress Report records ${x.units} renter-occupied unit${x.units === 1 ? '' : 's'} demolished${x.address ? ` at ${x.address}` : ''}, reported in ${x.year}.`);
  }
  const u = site.use;
  const rental = rentalHomes(u);
  if (rental) {
    return C('housing', cite, text, 'fails', `${cap(site.recorder || 'the assessor')} records ${rental.what} on this one parcel. Only one of them can be the owner’s own home, so the rest are rental housing: unless every one has stood empty for five years, the SHRA cannot be used to demolish or alter it. Only a project that leaves the building untouched, on a remainder parcel, avoids this (§ 66499.41(a)(1)(B)).`);
  }
  if (u && ['residential', 'residential-small', 'residential-density', 'mobilehome-park'].includes(u.class)) {
    return C('housing', cite, text, 'confirm', `${cap(site.recorder || 'the assessor')} records ${u.description || u.label} on the site${u.units ? ` (${u.units} unit${u.units === 1 ? '' : 's'})` : ''}. ${u.class === 'mobilehome-park' ? 'Spaces in a mobilehome park are usually rented.' : 'If tenants lived in it within the past five years, or it is rent-controlled, it cannot be demolished for an SHRA project; if it has been the owner’s own home, it can.'}`);
  }
  if (u) return C('housing', cite, text, 'meets', `${cap(site.recorder || 'the assessor')} records ${u.description || u.label} on the site: no housing to demolish. HCD’s reports show no renter-occupied housing demolished here in the past five years.`);
  return C('housing', cite, text, 'confirm', 'The county’s parcel layer does not say what is on the site.');
}

/**
 * The homes: the fewest the project must have (§ 66499.41(a)(5)), the most (10), how many lots the
 * minimum parcel size allows (§ 66499.41(a)(3)), and the floor area the city must allow (§ 65852.28(b)(2)(G)).
 */
export function unitFigures(r, acres, minParcelSqFt) {
  const lotSqFt = r.parcel?.lotSqFt || null;
  const maxLots = lotSqFt ? Math.min(10, Math.floor(lotSqFt / minParcelSqFt)) : null;
  const he = r.housingElement;
  const heCompliant = he && he.compliant === true;
  const site = (r.heSites?.sites || []).filter((s) => s.total).sort((a, b) => b.total - a.total)[0];
  const local = r.localStandards?.max?.densityDuAc;
  const localDensity = local && local.from !== 'housing element' ? local.value : null;
  const dd = r.builderRemedy?.defaultDensity ?? null;
  let minUnits = null;
  let minText;
  if (site && heCompliant) {
    minUnits = site.total;
    minText = `The parcel is a housing element site counted for ${site.total} units${site.lower ? `, ${site.lower} of them lower-income (those must be deed-restricted affordable for 45 years)` : ''}, so the project needs at least ${site.total}.`;
  } else if (acres && (localDensity || dd)) {
    const base = Math.max(localDensity || 0, dd || 0);
    minUnits = Math.ceil(0.66 * base * acres - 1e-9);
    minText = `At least 66% of the greater of the zoning’s maximum density${localDensity ? ` (${fmtN(localDensity)} units/acre)` : ' (not published as data for this zone)'} and HCD’s default density${dd ? ` (${dd} units/acre)` : ''}: ${fmtN(0.66 * base)} units/acre × ${acres.toFixed(3)} acres = at least ${minUnits} home${minUnits === 1 ? '' : 's'}.${minUnits > 10 ? ' That is more than the 10 the SHRA allows, so this lot is too large for it.' : ''}${!localDensity && dd ? ' If the zoning’s maximum density is higher than the default density, the minimum is higher.' : ''}`;
  } else {
    minText = 'HCD’s default density for this jurisdiction was not found, and the zoning publishes no density as data.';
  }
  return {
    minUnits,
    minText,
    maxUnits: maxLots != null ? Math.min(10, Math.max(maxLots, 0)) : 10,
    maxLots,
    minParcelSqFt,
    farFloor: { small: 1.0, large: 1.25 },
    floorAreaAt125: lotSqFt ? Math.round(lotSqFt * 1.25) : null,
    floorAreaAt10: lotSqFt ? Math.round(lotSqFt * 1.0) : null,
    maxAvgUnitSqFt: 1750,
  };
}

const STOP_KIND = { major_stop_rail: 'a rail station', major_stop_brt: 'a bus rapid transit station', major_stop_ferry: 'a ferry terminal', major_stop_bus: 'an intersection of frequent bus routes' };

/** § 65852.28(b)(2)(F) → § 65852.21(c)(1): at most one space per home, none near transit. */
function parkingRule(r) {
  const stops = r.transitStops?.stops || [];
  if (stops.length) return { spaces: 0, text: `No parking may be required: the site is within ½ mile of a major transit stop (${[STOP_KIND[stops[0].type] || 'major transit stop', stops[0].agency].filter(Boolean).join(', ')}${stops[0].distanceFt != null ? `, ${stops[0].distanceFt.toLocaleString('en-US')} ft away` : ''}). Distance here is straight-line; the statute says walking distance.` };
  return { spaces: 1, text: 'At most one space per home may be required, and none within ½ mile walking distance of a high-quality transit corridor or major transit stop, or within one block of a car-share vehicle.' };
}

function fmtN(n) {
  return Number(n).toLocaleString('en-US', { maximumFractionDigits: 1 });
}
