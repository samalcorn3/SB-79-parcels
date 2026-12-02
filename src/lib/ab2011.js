// AB 2011 — Affordable Housing and High Road Jobs Act of 2022
// (Gov. Code §§ 65912.100–65912.140, as amended by AB 2243 (2024) and AB 893 (2025)).
// Current text: data/statute/65912.1*.txt.
//
// Two paths:
//   Article 2 (§ 65912.111): 100% affordable projects — no corridor requirement.
//   Article 3 (§ 65912.121): mixed-income projects — must abut a commercial
//     corridor (70–150 ft right-of-way, not a freeway) with ≥ 50 ft of frontage.
//
// Each criterion is reported with a status:
//   'meets' | 'fails'     decided from authoritative data
//   'confirm'             depends on facts no authoritative layer holds (zoning
//                         permissions, building use, tenancy, historic register…)
//   'none-mapped'         the agency's map shows nothing, but the statutory test is
//                         broader than the map (see exclusions.js)
//   'not-evaluated'       the source could not be queried
import { vmtTest } from './ab1893.js';
import * as turf from '@turf/turf';
import { queryIntersecting, toEsriGeometry, getJSON, queryGeoJSONInBBox } from './arcgis.js';
import { socrataInBBox } from './socrata.js';
import { measureFrontages, corridorTest } from './row.js';
import { parcelsInBBox } from './parcels.js';
import { useTests, landUseParcels, landUseAt, landUseOf, CLASS_LABEL, URBAN } from './landuse.js';
import { getField } from './spec.js';
import { nationalRegisterForParcel, lihtcForParcel } from './siterecords.js';
import { demolitionsForParcel } from './permits.js';
import { localRegistersForParcel, planAreasForParcel } from './localrecords.js';
import { rentalHomes } from './shra.js';

export const AB2011 = {
  corridor: { minFt: 70, maxFt: 150, minFrontageFt: 50, wideFt: 100, cite: '§ 65912.101(c); § 65912.121(c)(1)' },
  maxAcres: 20,
  maxAcresRegionalMall: 100,
  freewayBufferFt: 500,
  // § 65912.123(b)(1) metropolitan jurisdictions / (b)(2) other jurisdictions, du/ac
  density: {
    metropolitan: { smallSite: 30, narrowCorridor: 40, wideCorridor: 60, transitOrCampus: 80, cite: '§ 65912.123(b)(1)' },
    other: { smallSite: 20, narrowCorridor: 30, wideCorridor: 50, transitOrCampus: 70, cite: '§ 65912.123(b)(2)' },
  },
  // § 65912.123(c), feet
  height: { narrowCorridor: 35, wideCorridor: 45, transit: 65, transitMinCityPop: 100000, cite: '§ 65912.123(c)' },
};

const C = (id, cite, text, status, detail) => ({ id, cite, text, status, detail });
// Caltrans and Census servers are sometimes slow; give up after 8 s rather than hold the report.
const SLOW_OK = { timeoutMs: 8000, retries: 1 };

/**
 * § 65912.111(a) / § 65912.121(a): "located in a zone where office, retail, or parking are a principally
 * permitted use", decided from the jurisdiction's zoning layer and the rules in data/zoning/<id>.json.
 */
export function zoningCriterion(zoning) {
  const cite = '§ 65912.111(a); § 65912.121(a)';
  const text = 'In a zone where office, retail, or parking is a principally permitted use';
  if (!zoning || !zoning.zones?.length) {
    return { ...C('zoning', cite, text, 'not-evaluated', `${zoning?.reason || 'No zoning layer for this jurisdiction.'} “Principally permitted” means the use may occupy more than one-third of the square footage without a conditional use permit; parking counts even with one (§ 65912.101(u)).`), links: [] };
  }
  const src = zoning.source;
  const parts = zoning.zones.map((z) => {
    const name = `${z.code}${z.description && z.description !== z.code ? ` (${z.description})` : z.category && !/^\d+$/.test(z.category) ? ` (${z.category})` : ''}`;
    return `${name}: ${z.label}. ${z.why}${z.cite ? ` [${z.cite}]` : ''}${z.notes?.length ? ` ${z.notes.join(' ')}` : ''}`;
  });
  const split = zoning.zones.length > 1 ? 'The parcel is split between zones. ' : '';
  const caveats = [
    src.provenance?.kind === 'third-party' ? `Third-party source: ${src.provenance.text}` : '',
    src.stale ? `The zoning layer was last updated ${src.updated}, before the 2023–24 housing-element rezonings; confirm the current zoning with the city.` : '',
  ].filter(Boolean).join(' ');
  const detail = `${split}${parts.join(' ')}${caveats ? ` ${caveats}` : ''}`;
  return {
    ...C('zoning', cite, text, zoning.status, detail),
    source: { name: `${src.publisher}${src.updated ? ` (updated ${src.updated})` : ''}`, url: src.url },
    links: src.codeUrl ? [{ label: src.codeName || 'Zoning code', url: src.codeUrl }] : [],
  };
}

/** Caltrans federal functional class (F_System) of roads near a point: 1 Interstate, 2 other freeway/expressway, 3+ not a freeway. */
async function roadClassesNear(sources, [lon, lat], radiusFt) {
  const rows = await queryIntersecting(sources.caltrans.functionalClass.url, toEsriGeometry({ type: 'Point', coordinates: [lon, lat] }), {
    outFields: ['RouteID', 'F_System'],
    distanceFeet: radiusFt,
    request: SLOW_OK,
  });
  return rows.map((r) => ({ route: getField(r, 'RouteID'), fSystem: Number(getField(r, 'F_System')) }));
}

/** Is the street a frontage faces a freeway (§ 65912.101(g); Veh. Code § 332)? Checked at the street's centreline. */
async function frontageFreeway(sources, frontage) {
  const mid = frontage.samples[Math.floor(frontage.samples.length / 2)];
  if (!mid || !frontage.widthFt) return { status: 'unknown' };
  // Step half the measured right-of-way outward from the frontage to the street's centreline.
  const half = frontage.widthFt.median / 2;
  const rad = (frontage.facing * Math.PI) / 180;
  const dLat = (half * Math.cos(rad)) / 364000;
  const dLon = (half * Math.sin(rad)) / (364000 * Math.cos((mid.at[1] * Math.PI) / 180));
  const centre = [mid.at[0] + dLon, mid.at[1] + dLat];
  const roads = await roadClassesNear(sources, centre, Math.max(25, half));
  if (!roads.length) return { status: 'unknown', roads };
  const min = Math.min(...roads.map((r) => r.fSystem));
  return { status: min === 1 ? 'freeway' : min === 2 ? 'freeway-or-expressway' : 'not-freeway', roads, fSystem: min };
}

async function urbanArea(sources, point) {
  const u = sources.census.urbanAreas;
  const rows = await queryIntersecting(u.url, toEsriGeometry({ type: 'Point', coordinates: point }), { outFields: ['NAME', 'GEOID'] });
  return rows[0] ? getField(rows[0], 'NAME') : null;
}

/** Is the whole parcel inside one urban area? (§ 65912.111(b)(2): "wholly within the boundaries of an urbanized area") */
async function parcelWithinUrbanArea(sources, parcel) {
  const u = sources.census.urbanAreas;
  const rows = await queryIntersecting(u.url, toEsriGeometry(parcel.geometry), { outFields: ['NAME'], extra: { spatialRel: 'esriSpatialRelWithin' } });
  return rows.length > 0;
}

async function cityInUrbanArea(sources, cityName) {
  const b = sources.boundaries.cities;
  const json = await getJSON(`${b.url}/query`, {
    where: `${b.fields.name} = '${cityName.replace(/'/g, "''")}'`, returnGeometry: true, outSR: 4326, f: 'geojson', maxAllowableOffset: 0.0005,
  });
  const city = json.features?.[0];
  if (!city) return null;
  const u = sources.census.urbanAreas;
  const rows = await queryIntersecting(u.url, toEsriGeometry(city.geometry), { outFields: ['NAME'] });
  return rows.length ? getField(rows[0], 'NAME') : false;
}

const pct = (x) => `${Math.round(x * 100)}%`;
const cap = (s) => { const x = String(s || 'the assessor'); return x[0].toUpperCase() + x.slice(1); };
const withSrc = (c, uses) => ({ ...c, source: uses ? { name: uses.publisher, url: uses.url } : undefined });

const DESC_ONLY = { rules: 'default', fields: { description: 'd' } };

/**
 * "Urban uses" include former ones (§ 65912.101(x)). For each vacant neighbour, the demolition
 * records say what stood there: HCD's reports (housing) and the city's permits (any building, with
 * its use). Only positive evidence counts; an empty record leaves the stretch undetermined.
 */
export async function formerUrbanUses(sources, vacantNeighbors, where, max = 10) {
  const list = vacantNeighbors.slice(0, max);
  const checked = await Promise.all(list.map(async (v) => ({ v, d: await demolitionsForParcel(sources, v.neighbor, where) })));
  const found = [];
  for (const { v, d } of checked) {
    const what = formerUseOf(d);
    if (what) found.push({ apn: v.neighbor.properties.apn, address: v.neighbor.properties.address, lengthFt: v.lengthFt, ...what });
  }
  return { checked: list.length, of: vacantNeighbors.length, found };
}

/** What a demolition record says stood on a parcel, if it was an urban use. */
export function formerUseOf(d) {
  const apr = d?.apr?.rows?.[0];
  if (apr) return { use: `${plural(apr.units, 'housing unit')} ${(apr.how || 'demolished').toLowerCase()} (reported by ${titleCase(apr.jurisdiction)} to HCD, ${apr.year})`, source: d.apr.source };
  for (const p of d?.city?.permits || []) {
    const u = p.existingUse && landUseOf(DESC_ONLY, { d: p.existingUse });
    if (u && URBAN.has(u.class)) return { use: `${p.existingUse} (demolition permit ${p.number || ''} filed ${p.date})`, source: d.city.source };
  }
  return null;
}

/** § 65912.111(c) / § 65912.121(e): 75% of the perimeter adjoins urban uses. */
export function urbanUsesCriterion(uses) {
  const cite = '§ 65912.111(c); § 65912.121(e)';
  const text = 'At least 75% of the site perimeter adjoins parcels developed with urban uses (parcels across a street count as adjoining)';
  if (!uses) return C('urban-uses', cite, text, 'confirm', 'This county\'s parcel layer does not publish land-use descriptions, so the neighbouring uses cannot be read from it.');
  const { share, byClass } = uses;
  const found = uses.former?.found || [];
  const formerFt = found.reduce((a, f) => a + f.lengthFt, 0);
  const formerShare = uses.totalFt ? Math.min(formerFt / uses.totalFt, share.undetermined) : 0;
  const urban = share.urban + formerShare;
  const undetermined = share.undetermined - formerShare;
  const mix = Object.entries(byClass).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${CLASS_LABEL[k]} ${pct(v)}`).join(', ');
  const status = urban >= 0.75 ? 'meets' : urban + undetermined < 0.75 ? 'fails' : 'confirm';
  const formerText = found.length
    ? ` Vacant now but formerly developed, which counts (“current or former” urban uses, § 65912.101(x)): ${found.map((f) => `${f.address || f.apn || 'a parcel'}, ${f.use}`).join('; ')} — ${pct(formerShare)} of the perimeter, for ${pct(urban)} in all.`
    : '';
  const vacantNote = uses.former && !found.length && share.undetermined > 0.005
    ? ` The demolition records for the ${uses.former.checked === uses.former.of ? '' : `first ${uses.former.checked} of `}${uses.former.of} vacant neighbour${uses.former.of === 1 ? '' : 's'} show no former building.`
    : '';
  const detail = `${pct(share.urban)} of the ${uses.perimeterFt}-ft perimeter adjoins urban uses in ${uses.roll || 'the assessor roll'} (${mix || 'no neighbours found'})${share.undetermined > 0.005 ? `; ${pct(share.undetermined)} adjoins vacant, unclassified, or no parcels within 250 ft` : ''}.${formerText}${vacantNote} Urban uses are current or former residential, commercial, public institutional, parking, transit, retail, and parks surrounded by urban uses (§ 65912.101(x)).${status === 'confirm' ? ' The undetermined stretches decide it.' : ''}`;
  return withSrc(C('urban-uses', cite, text, status, detail), uses);
}

/** § 65912.111(d) / § 65912.121(f): no industrial use on or adjoining the site. */
export function industrialCriterion(uses, zoning) {
  const cite = '§ 65912.111(d); § 65912.121(f)';
  const text = 'Not on or adjoining (including across a street) a site where more than one-third of the square footage is dedicated to industrial use';
  const gp = 'A site also counts as industrial if its pre-2022 general plan designation was industrial and residential uses are not principally permitted there; general plan maps are not checked here.';
  if (!uses) return C('industrial', cite, text, 'confirm', `This county's parcel layer does not publish land-use descriptions. ${gp}`);
  const siteInd = uses.site && (uses.site.class === 'industrial' || uses.site.class === 'utility');
  const list = uses.industrialNeighbors.map((n) => `${n.address || n.apn || 'a parcel'}${n.acrossStreet ? ' (across the street)' : ''}: ${n.use.description || n.use.label}`);
  if (siteInd || list.length) {
    return withSrc(C('industrial', cite, text, 'confirm',
      `${siteInd ? `${cap(uses.recorder)} records this parcel itself as ${uses.site.description || uses.site.label}. ` : ''}${list.length ? `Adjoining parcels recorded with industrial or utility uses: ${list.join('; ')}. ` : ''}The site fails if more than one-third of the square footage on any of these is actively in industrial use (manufacturing, warehousing, transportation storage and maintenance, utilities other than substations and conveyances, or air-district-permitted sources; § 65912.101(j)), or was so used and permitted within the past three years. ${gp}`), uses);
  }
  const zoneNote = zoning?.zones?.some((z) => z.class === 'industrial') ? ' The parcel is zoned industrial; check its current use.' : '';
  return withSrc(C('industrial', cite, text, 'none-mapped',
    `No industrial or utility use is recorded in ${uses.roll || 'the assessor roll'} for this parcel or the ${uses.adjoiningCount} parcels adjoining it (including across the street).${zoneNote} ${gp}`), uses);
}

const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

/**
 * § 65912.121(h)(2) from the demolition records: HCD's statewide Annual Progress Reports (which say
 * whether demolished units were renter-occupied) and the city's own permits (which do not).
 * status: 'fails' (renter-occupied units demolished), 'confirm' (housing demolished, tenancy unknown),
 * 'meets' (the city's full permit record shows none), null (only HCD's reports read, none found).
 */
export function demolitionText(demo) {
  const city = demo?.city;
  const apr = demo?.apr;
  const years = demo?.years || 10;
  const aprRows = apr && !apr.error ? apr.rows || [] : null;
  const aprLine = (r) => `${plural(r.units, `${r.tenure ? `${r.tenure}-occupied ` : ''}unit`)} ${r.how ? r.how.toLowerCase() : 'demolished'}${r.address ? ` at ${r.address}` : ''}${r.project ? ` (${r.project})` : ''}, reported by ${titleCase(r.jurisdiction)} in ${r.year}${r.permitted ? `, project approved or permitted ${r.permitted}` : ''}`;
  const aprSrc = apr?.source ? { name: apr.source.publisher, url: apr.source.page } : undefined;
  // "Destroyed" units (fire, flood) were not demolished; (h)(2) speaks of demolition.
  const renter = (aprRows || []).filter((r) => r.tenure === 'renter' && !/destroy/i.test(r.how || ''));
  const renterLost = (aprRows || []).filter((r) => r.tenure === 'renter' && /destroy/i.test(r.how || ''));
  if (renter.length) {
    return { status: 'fails', source: aprSrc, text: ` HCD's Annual Progress Report records ${renter.map(aprLine).join('; ')}. A site whose tenant-occupied housing was demolished within 10 years is excluded (§ 65912.121(h)(2)).` };
  }
  const parts = [];
  let status = null;
  const unknownTenure = (aprRows || []).filter((r) => !r.tenure);
  const owner = (aprRows || []).filter((r) => r.tenure === 'owner');
  if (unknownTenure.length) { status = 'confirm'; parts.push(`HCD's Annual Progress Report records ${unknownTenure.map(aprLine).join('; ')}; the report does not say whether they were rented, and if they were the site is excluded (§ 65912.121(h)(2)).`); }
  if (renterLost.length) { status = 'confirm'; parts.push(`HCD's Annual Progress Report records ${renterLost.map(aprLine).join('; ')}: destroyed (by fire or disaster, for instance) rather than demolished, which § 65912.121(h)(2) does not plainly reach.`); }
  if (owner.length) parts.push(`HCD's Annual Progress Report records ${owner.map(aprLine).join('; ')}: owner-occupied, which § 65912.121(h)(2) does not reach.`);
  if (aprRows && !aprRows.length) parts.push(`No units demolished on this parcel are reported in HCD's Annual Progress Reports (${apr.source.years}), which cover demolitions for housing projects.`);
  if (apr?.error) parts.push(apr.error);
  const cityRes = city && !city.error ? city.residential || [] : null;
  if (cityRes?.length) {
    status = 'confirm';
    parts.push(`City permit records show housing demolished on this site: ${cityRes.slice(0, 3).map((x) => `permit ${x.number || ''} filed ${x.date}${x.existingUse ? ` (${x.existingUse}${x.existingUnits ? `, ${plural(x.existingUnits, 'unit')}` : ''})` : ''}`).join('; ')}${cityRes.length > 3 ? `; and ${cityRes.length - 3} more` : ''}. If tenants lived there, the site is excluded (§ 65912.121(h)(2)); tenancy is not in the permit record${owner.length ? ' (HCD’s report above says owner-occupied)' : ''}.`);
  } else if (cityRes) {
    parts.push(`No demolition of housing on this site in the past ${years} years in ${city.source.publisher}.`);
    if (status == null) status = 'meets';
  } else if (city?.error) {
    parts.push(city.error);
  } else {
    parts.push('No city permit feed is read for this jurisdiction, so a demolition for a non-housing project is not checked.');
  }
  return { status, source: aprSrc, text: ` ${parts.join(' ')}` };
}

const titleCase = (s) => String(s || '').toLowerCase().replace(/\b([a-z])/g, (m) => m.toUpperCase());

/** § 65912.121(h)(1)–(2), (4)–(5): existing housing on a mixed-income site. */
export function housingCriterion(uses, zoning, lihtc, demo) {
  const c = housingCriterionOnly(uses, zoning, lihtc, demo);
  const links = [demo?.apr?.source, demo?.city?.source].filter(Boolean)
    .filter((x) => x.page !== c.source?.url)
    .map((x) => ({ url: x.page, label: x.publisher }));
  return links.length ? { ...c, links } : c;
}

function housingCriterionOnly(uses, zoning, lihtc, demo) {
  const cite = '§ 65912.121(h)(1)–(2), (4)–(5)';
  const text = 'No demolition of rent-restricted, rent-controlled, or recently tenant-occupied housing; not a property with 1–4 units; not vacant land zoned for housing but not multifamily';
  const lihtcSrc = lihtc?.source ? { name: lihtc.source.publisher, url: lihtc.source.page } : undefined;
  // Rent-restricted housing on the site (HUD's LIHTC database): demolition is barred outright.
  if (lihtc?.projects?.length) {
    const p = lihtc.projects[0];
    return { ...C('existing-housing', cite, text, 'fails', `Rent-restricted housing stands on this site: ${p.name} (${p.address}${p.lowIncomeUnits ? `, ${p.lowIncomeUnits} low-income units` : ''}${p.placedInService ? `, in service since ${p.placedInService}` : ''}), a federal low-income housing tax credit project. Demolishing rent-restricted housing is barred (§ 65912.121(h)(1)).`), source: lihtcSrc };
  }
  const restricted = lihtc && !lihtc.error ? ' No tax-credit (rent-restricted) project is recorded on the site (HUD).' : '';
  // § 65912.121(h)(2): tenant-occupied housing demolished on the site in the past 10 years.
  const d = demolitionText(demo);
  if (d.status === 'fails') return { ...C('existing-housing', cite, text, 'fails', d.text.trim()), source: d.source };
  const demoText = d.text;
  const tenancy = ' Whether units were rent-controlled or tenant-occupied in the past 10 years is not in any public statewide record.';
  const site = uses?.site;
  if (!site) return { ...C('existing-housing', cite, text, 'confirm', `No public record of what is on this site was found: the county's parcel layer publishes no use.${restricted}`), source: lihtcSrc };
  const units = site.units ? ` (${site.units} unit${site.units === 1 ? '' : 's'})` : '';
  if (site.class === 'residential-small') {
    return withSrc(C('existing-housing', cite, text, 'fails', `${cap(uses.recorder)} records ${site.description || 'housing'}${units} on this parcel; a property with one to four dwelling units is excluded (§ 65912.121(h)(4)).`), uses);
  }
  if (site.class === 'residential-density') {
    return withSrc(C('existing-housing', cite, text, 'confirm', `${cap(uses.recorder)} records ${site.description || 'housing'} on this parcel, a density category rather than a unit count, so whether it has one to four units (excluded, § 65912.121(h)(4)) is not recorded.${restricted}${tenancy}`), uses);
  }
  if (site.class === 'residential') {
    const rental = rentalHomes(site);
    if (rental) {
      return withSrc(C('existing-housing', cite, text, 'fails', `${cap(uses.recorder)} records ${rental.what} on this one parcel. Only one of them can be the owner’s own home, so the rest are rental housing: unless every one has stood empty for ten years (a manager’s unit aside), a project that demolishes it is excluded (§ 65912.121(h)(1)(C)). A project that keeps the building is not.${restricted}`), uses);
    }
    return withSrc(C('existing-housing', cite, text, 'confirm', `${cap(uses.recorder)} records ${site.description || 'housing'}${units} on this parcel: existing apartments.${restricted}${tenancy}${d.status === 'confirm' ? demoText : ''}`), uses);
  }
  if (site.class === 'vacant') {
    const zoned = zoning?.zones?.length ? ` It is zoned ${zoning.zones.map((z) => z.code).join(' / ')}.` : '';
    return withSrc(C('existing-housing', cite, text, 'confirm', `${cap(uses.recorder)} records ${uses.recorder === 'the assessor' ? 'no improvements' : 'it as vacant'} on this parcel.${zoned} Vacant land zoned for housing but not multifamily is excluded (§ 65912.121(h)(5)).${demoText}`), uses);
  }
  if (site.class === 'unknown' || site.class === 'other') {
    return withSrc(C('existing-housing', cite, text, 'confirm', `${cap(uses.recorder)} records ${site.description || site.label} on this parcel, which does not say whether there is housing on it.${restricted}`), uses);
  }
  return withSrc(C('existing-housing', cite, text, d.status === 'confirm' ? 'confirm' : d.status === 'meets' ? 'meets' : 'none-mapped',
    `${cap(uses.recorder)} records ${site.description || site.label} on this parcel${site.units ? `, with ${site.units} dwelling unit${site.units === 1 ? '' : 's'}` : uses.recorder === 'the assessor' || !uses.recorder ? ', with no dwelling units' : ''}: no housing to demolish.${restricted}${demoText}`), uses);
}

/** § 65912.111(f) / § 65912.121(h)(3), (6): no demolition of a registered historic structure; not a mobilehome or RV park. */
export function historicCriterion(uses, nr, local) {
  const cite = '§ 65912.111(f); § 65912.121(h)(3), (6)';
  const text = 'Does not demolish a historic structure on a national, state, or local register; not a mobilehome or RV park';
  const nrSrc = nr?.source ? { name: nr.source.publisher, url: nr.source.page } : undefined;
  const localLinks = (local?.layers || []).map((l) => ({ url: l.page || l.url, label: l.name }));
  const withLinks = (c) => (localLinks.length ? { ...c, links: localLinks } : c);
  if (uses?.site?.class === 'mobilehome-park') return withSrc(C('historic-mobilehome', cite, text, 'fails', `${cap(uses.recorder)} records this parcel as a mobilehome park (${uses.site.description}).`), uses);
  const use = uses?.site ? `Not a mobilehome park (${uses.recorder === 'the assessor' || !uses.recorder ? 'assessor use' : 'recorded use'}: ${uses.site.description || uses.site.label}). ` : '';
  const hits = local?.hits || [];
  const listed = [];
  const districts = [];
  const eligible = [];
  if (nr?.properties?.length) listed.push(...nr.properties.map((p) => `${p.name}, on the National Register${p.listed ? ` (listed ${p.listed})` : ''}`));
  if (nr?.districts?.length) districts.push(...nr.districts.map((d) => `the ${d.name}, a National Register historic district${d.listed ? ` (listed ${d.listed})` : ''}`));
  for (const h of hits) {
    const where = h.place ? ` (${h.place})` : '';
    if (h.register && h.district) districts.push(`${h.name}${where}, ${h.status || (h.register === 'state' ? '' : 'a local historic district')}`);
    else if (h.register === 'state') listed.push(`${h.name}${where}, ${h.status}`);
    else if (h.register === 'local') listed.push(`${h.name}${where}, ${h.status || `on ${local.city}'s local register`}${h.year ? ` (designated ${h.year})` : ''}`);
    else if (h.eligible) eligible.push(`${h.name}${where}, ${h.status}`);
  }
  const uniq = (a) => [...new Set(a)];
  const parts = [];
  if (listed.length) parts.push(`On the site: ${uniq(listed).slice(0, 4).join('; ')}. A project that demolishes a registered structure is barred; one that keeps it is not.`);
  // Where the city's own parcel record already says the building contributes, the district needs no caveat.
  const knownContributor = hits.some((h) => h.register && !h.district && /contribut/i.test(h.status || ''));
  if (districts.length) parts.push(`The site is in ${uniq(districts).slice(0, 3).join('; ')}.${knownContributor ? '' : ' A building that contributes to a registered district counts as registered; whether this one contributes is in the district\'s survey, which is not published as data.'}`);
  if (eligible.length) parts.push(`Also recorded: ${uniq(eligible).slice(0, 3).join('; ')} — not a register listing, so not a bar.`);
  const errs = [nr?.error, ...(local?.errors || [])].filter(Boolean);
  if (listed.length || districts.length) return withLinks({ ...C('historic-mobilehome', cite, text, 'confirm', `${use}${parts.join(' ')}${errs.length ? ` ${errs.join(' ')}` : ''}`), source: nrSrc });
  const checked = [nr && !nr.error ? 'National Register (National Park Service)' : null, ...(local?.layers || []).filter((l) => !local.errors.some((e) => e.startsWith(l.name))).map((l) => l.name)].filter(Boolean);
  const none = checked.length ? `No registered historic resource on the site in: ${checked.join('; ')}.` : '';
  const gap = local ? (local.note ? ` ${local.note}` : '') : ' The California Register and local registers are not published as statewide data, and this city’s are not yet read.';
  return withLinks({ ...C('historic-mobilehome', cite, text, uses?.site ? 'none-mapped' : 'confirm', `${use}${none}${parts.length ? ` ${parts.join(' ')}` : ''}${errs.length ? ` ${errs.join(' ')}` : ''}${gap}`), source: nrSrc });
}

/** § 65912.111(g); § 65912.121(i): if in a neighborhood plan area, that plan permits multifamily housing on the site. */
export function planCriterion(plans) {
  const cite = '§ 65912.111(g); § 65912.121(i); § 65912.101(t)';
  const text = 'If in a neighborhood plan area, the plan permits multifamily housing on the site';
  if (!plans) return C('neighborhood-plan', cite, text, 'confirm', 'This city’s specific, area and precise plan boundaries are not yet read. Only a plan adopted before 2024 and within 25 years counts (§ 65912.101(t)).');
  const links = plans.layers.map((l) => ({ url: l.page || l.url, label: l.name }));
  const note = plans.note ? ` ${plans.note}` : '';
  if (plans.errors.length && !plans.plans.length) return { ...C('neighborhood-plan', cite, text, 'confirm', `${plans.errors.join(' ')}${note}`), links };
  if (!plans.plans.length) {
    const kinds = plans.layers.map((l) => l.kind).filter((k, i, a) => a.indexOf(k) === i).join(' or ');
    return plans.complete
      ? { ...C('neighborhood-plan', cite, text, 'meets', `The site is outside every ${kinds} mapped by ${plans.city}, so no neighborhood plan applies.${note}`), links }
      : { ...C('neighborhood-plan', cite, text, 'none-mapped', `The site is outside every ${kinds} in ${plans.city}'s layer${plans.layers.length > 1 ? 's' : ''}. Area, precise and master plans the city has not mapped there would also count (§ 65912.101(t)).${note}`), links };
  }
  const now = new Date().getFullYear();
  const counts = (p) => (p.adopted == null ? null : p.adopted < 2024 && p.adopted >= now - 25);
  const list = plans.plans.map((p) => `the ${p.name}${/plan$/i.test(p.name) ? '' : ` ${p.kind}`}${p.adopted ? ` (adopted ${p.adopted})` : ''}`);
  if (plans.plans.every((p) => counts(p) === false)) {
    return { ...C('neighborhood-plan', cite, text, 'meets', `The site is in ${list.join(' and ')}, adopted ${plans.plans.some((p) => p.adopted >= 2024) ? 'in 2024 or later' : 'more than 25 years ago'}, so it is not a neighborhood plan (§ 65912.101(t)).${note}`), links };
  }
  return { ...C('neighborhood-plan', cite, text, 'confirm', `The site is in ${list.join(' and ')}. AB 2011 applies here only if that plan permits multifamily housing on the site, and it counts only if adopted before 2024 and within 25 years (§ 65912.101(t)); a plan that does not regulate use (a scenic corridor or traffic plan, say) leaves the zoning to decide.${note}`), links };
}

/**
 * Evaluate AB 2011 for a parcel already resolved by the SB 79 lookup.
 * @param data  { sources }
 * @param ctx   { parcel (GeoJSON Feature), county (config), city ({name, population}|null), zones (SB 79 zones), zoning, lotSqFt,
 *               exclusions (exclusionsFor('ab2011', …) items, or null) }
 */
/** Demolition records looked up by APN: for a site of several parcels, each parcel's, together. */
async function siteDemolitions(sources, parcel, parts, where) {
  if (!parts || parts.length < 2) return demolitionsForParcel(sources, parcel, where);
  const each = await Promise.all(parts.map((p) => demolitionsForParcel(sources, p, where)));
  const merge = (k, list) => {
    const xs = each.map((e) => e[k]).filter(Boolean);
    if (!xs.length) return null;
    const ok = xs.filter((x) => !x.error);
    return ok.length ? { ...ok[0], [list]: ok.flatMap((x) => x[list] || []), note: undefined } : xs[0];
  };
  return { city: merge('city', 'permits'), apr: merge('apr', 'rows'), years: each[0].years };
}

export async function ab2011ForParcel(data, ctx) {
  const { sources } = data;
  const { parcel, county, city, zones, zoning, lotSqFt, exclusions } = ctx;
  const errors = [];
  const soft = (label, p) => p.catch((e) => {
    errors.push(`${label}: ${e.message}`);
    return null;
  });

  // Parcels around the site, for frontage measurement and neighbour uses.
  const [x0, y0, x1, y1] = turf.bbox(parcel);
  const pad = 0.00075; // ~270 ft: corridors are at most 150 ft wide; rays stop at 250 ft
  const around = await soft('Neighbouring parcels', parcelsInBBox(county, [x0 - pad, y0 - pad, x1 + pad, y1 + pad], { maxFeatures: 3000, withLandUse: true }));
  // A site of several parcels: its own parcels are not neighbours; their uses make up the site's.
  const siteApns = new Set((parcel.properties.site || []).map((x) => x.apn).filter(Boolean));
  const all = around?.features || [];
  const parts = siteApns.size ? all.filter((n) => siteApns.has(n.properties.apn)) : null;
  const neighbours = siteApns.size ? all.filter((n) => !siteApns.has(n.properties.apn)) : all;
  const frontages = neighbours.length ? measureFrontages(parcel, neighbours) : [];
  let uses = neighbours.length ? useTests(county.parcels.landUse, parcel, neighbours, { parts }) : null;
  if (uses) Object.assign(uses, { url: county.parcels.url, recorder: 'the assessor', roll: 'the assessor roll' });
  // Where the county's parcel layer carries no use, a city's own existing-land-use layer can.
  const lu = !uses && (sources.landUseLayers || []).find((l) => (l.city && l.city === city?.name) || (!l.city && (l.counties || []).includes(county.id) && (l.allJurisdictions || !city)));
  if (lu?.join === 'point' && neighbours.length) {
    // A land-use inventory whose shapes merge neighbouring parcels (SANDAG): keep the county's parcels and
    // give each the use of the land-use shape its interior point falls in.
    const bbox = [x0 - pad, y0 - pad, x1 + pad, y1 + pad];
    const got = await soft(`Existing land use (${lu.publisher})`, lu.type === 'socrata' ? socrataInBBox(lu, bbox, { maxFeatures: 3000 }) : queryGeoJSONInBBox(lu.url, bbox, { outFields: lu.outFields, maxFeatures: 3000 }));
    if (got?.features?.length) {
      const rawAt = (f) => landUseAt(got.features, turf.pointOnFeature(f).geometry.coordinates);
      const withRaw = (f) => ({ ...f, properties: { ...f.properties, raw: rawAt(f) } });
      uses = useTests(lu, withRaw(parcel), neighbours.map(withRaw));
      if (uses) Object.assign(uses, { url: lu.url, recorder: lu.recorder, roll: lu.roll });
    }
  } else if (lu) {
    const bbox = [x0 - pad, y0 - pad, x1 + pad, y1 + pad];
    const got = await soft(`Existing land use (${lu.publisher})`, queryGeoJSONInBBox(lu.url, bbox, { outFields: lu.outFields, maxFeatures: 3000 }));
    if (got?.features?.length) {
      const { site, neighbours: luNeighbours } = landUseParcels(parcel, got.features, turf.pointOnFeature(parcel).geometry.coordinates);
      const subject = { ...parcel, properties: { ...parcel.properties, raw: site?.properties.raw ?? null } };
      uses = useTests(lu, subject, luNeighbours);
      if (uses) Object.assign(uses, { url: lu.url, recorder: lu.recorder, roll: lu.roll, asOf: lu.asOf });
    }
  }
  await Promise.all(frontages.map(async (f) => {
    f.test = corridorTest(f, { min: AB2011.corridor.minFt, max: AB2011.corridor.maxFt, minFrontageFt: AB2011.corridor.minFrontageFt });
    f.freeway = f.test.rowInRange ? await soft('Caltrans road class', frontageFreeway(sources, f)) : null;
  }));

  const where = { cityName: city?.name, countyId: county.id, countyName: county.name, county };
  const [nr, lihtc, demo, former, localReg, plans] = await Promise.all([
    nationalRegisterForParcel(sources, parcel), lihtcForParcel(sources, parcel), siteDemolitions(sources, parcel, parts, where),
    uses?.vacantNeighbors?.length ? formerUrbanUses(sources, uses.vacantNeighbors, where) : null,
    localRegistersForParcel(sources, parcel, city?.name, county.id), planAreasForParcel(sources, parcel, city?.name, county.id),
  ]);
  if (uses && former) uses.former = former;
  const interior = turf.pointOnFeature(parcel).geometry.coordinates;
  const ua = await soft('Census urban areas', urbanArea(sources, interior));
  const wholly = !city && ua ? await soft('Census urban areas (whole parcel)', parcelWithinUrbanArea(sources, parcel)) : null;
  const [cityUa, nearFreeway] = await Promise.all([
    // If the parcel itself is in an urban area, its city's boundaries necessarily include part of one.
    city ? (ua ? Promise.resolve(ua) : soft('Census urban areas', cityInUrbanArea(sources, city.name))) : null,
    soft('Caltrans road class', (async () => {
      const rows = await queryIntersecting(sources.caltrans.functionalClass.url, toEsriGeometry(parcel.geometry), {
        where: 'F_System IN (1, 2)', outFields: ['RouteID', 'F_System'], distanceFeet: AB2011.freewayBufferFt, request: SLOW_OK,
      });
      return rows.map((r) => Number(getField(r, 'F_System')));
    })()),
  ]);

  const acres = lotSqFt / 43560;
  const corridorFrontages = frontages.filter((f) => f.test?.qualifies && f.freeway?.status !== 'freeway');
  const firm = corridorFrontages.filter((f) => f.freeway?.status === 'not-freeway');
  const width = corridorFrontages.length ? Math.max(...corridorFrontages.map((f) => f.widthFt.median)) : null;

  // ---- criteria shared by both paths ----
  const shared = [
    zoningCriterion(zoning),
    (() => {
      if (city) {
        return cityUa
          ? C('urbanized', '§ 65912.111(b)(1); § 65912.121(b)(1)', 'City boundaries include some portion of an urbanized area', 'meets', `${ua ? `The parcel is in the ${ua}, so ${city.name}'s boundaries include part of it` : `${city.name} overlaps the ${cityUa}`} (U.S. Census Bureau 2020 Urban Areas). The statute says “urbanized area”; since 2020 the Census Bureau designates “Urban Areas”.`)
          : C('urbanized', '§ 65912.111(b)(1); § 65912.121(b)(1)', 'City boundaries include some portion of an urbanized area', cityUa === false ? 'fails' : 'not-evaluated', cityUa === false ? `${city.name} does not overlap any 2020 Census Urban Area.` : 'Census urban-area check unavailable.');
      }
      return C('urbanized', '§ 65912.111(b)(2); § 65912.121(b)(2)', 'Unincorporated parcel wholly within an urbanized area', ua ? (wholly === true ? 'meets' : wholly === false ? 'fails' : 'not-evaluated') : 'fails',
        ua ? (wholly === true ? `The whole parcel lies within the ${ua} (U.S. Census Bureau 2020 Urban Areas).` : wholly === false ? `Part of the parcel lies outside the ${ua}; the statute requires the whole site to be within it.` : 'The Census Bureau did not answer the whole-parcel check.') : 'Parcel is not in a 2020 Census Urban Area.');
    })(),
    urbanUsesCriterion(uses),
    industrialCriterion(uses, zoning),
    // § 65912.111(e) / § 65912.121(g): all of § 65913.4(a)(6) except clause (A)(iv), checked map by map.
    ...(exclusions?.length
      ? exclusions.map((x) => ({
        ...C(`a6-${x.id}`, x.cite, x.title, x.status, x.id === 'fire' && x.status === 'confirm'
          ? `${x.detail} If the site is vacant, § 65912.111(h)(2) / § 65912.121(j)(2) bar VHFHSZ sites outright.`
          : x.detail),
        source: x.source,
        links: x.links,
      }))
      : [C('a6', '§ 65912.111(e); § 65912.121(g) → § 65913.4(a)(6)', 'Site exclusions: coastal zone, farmland, wetlands, fire, hazardous waste, fault zone, flood, conservation lands, habitat, easements', 'not-evaluated', 'Site-exclusion check unavailable.')]),
    historicCriterion(uses, nr, localReg),
    planCriterion(plans),
    uses?.site && uses.site.class !== 'vacant'
      ? withSrc(C('tribal', '§ 65912.111(h)(1); § 65912.121(j)(1)', 'If vacant, no tribal cultural resources identified through AB 52 consultation that cannot be mitigated', 'meets', `Applies only to vacant sites; ${uses.recorder} records ${uses.site.description || uses.site.label} on this one.`), uses)
      : C('tribal', '§ 65912.111(h)(1); § 65912.121(j)(1)', 'If vacant, no tribal cultural resources identified through AB 52 consultation that cannot be mitigated', 'confirm', 'Tribal cultural resources are identified in confidential consultation with tribes (AB 52), not published.'),
  ];

  // ---- Article 3 only ----
  const corridor = (() => {
    if (!frontages.length) return C('corridor', AB2011.corridor.cite, 'Abuts a commercial corridor (right-of-way 70–150 ft, not a freeway) with ≥ 50 ft of frontage — or is in a campus development zone', 'not-evaluated', 'Could not measure the street frontage from neighbouring parcels.');
    if (firm.length) {
      const list = firm.map((f) => `${f.lengthFt} ft on a ${f.widthFt.median}-ft right-of-way (${f.widthFt.min}–${f.widthFt.max} ft)`).join('; ');
      return C('corridor', AB2011.corridor.cite, 'Abuts a commercial corridor (right-of-way 70–150 ft, not a freeway) with ≥ 50 ft of frontage', 'meets',
        `Qualifying frontage: ${list}. Widths measured property line to property line from county parcels; Caltrans classifies ${firm.length > 1 ? 'these streets' : 'the street'} as not a freeway.`);
    }
    if (corridorFrontages.length) {
      return C('corridor', AB2011.corridor.cite, 'Abuts a commercial corridor (right-of-way 70–150 ft, not a freeway) with ≥ 50 ft of frontage', 'confirm',
        `Frontage on a ${corridorFrontages[0].widthFt.median}-ft right-of-way, but Caltrans's road class there is ${corridorFrontages[0].freeway?.status === 'freeway-or-expressway' ? '“other freeway or expressway” — confirm it is not a freeway (Veh. Code § 332)' : 'not available — confirm it is not a freeway'}.`);
    }
    const desc = frontages.map((f) => (f.widthFt ? `${f.lengthFt} ft on a ${f.widthFt.median}-ft right-of-way` : `${f.lengthFt} ft (width not measurable)`)).join('; ');
    return C('corridor', AB2011.corridor.cite, 'Abuts a commercial corridor (right-of-way 70–150 ft, not a freeway) with ≥ 50 ft of frontage — or is in a campus development zone', 'fails',
      `Street frontages: ${desc}. None is 70–150 ft wide with ≥ 50 ft of frontage. (Campus development zones, § 65912.101(b), are not yet evaluated.)`);
  })();
  const size = C('size', '§ 65912.121(d)', `Site not greater than ${AB2011.maxAcres} acres (${AB2011.maxAcresRegionalMall} for a regional mall)`, acres <= AB2011.maxAcres ? 'meets' : acres <= AB2011.maxAcresRegionalMall ? 'confirm' : 'fails',
    `This parcel is ${acres.toFixed(2)} acres${acres > AB2011.maxAcres && acres <= AB2011.maxAcresRegionalMall ? ' — eligible only if the site is a regional mall (§ 65912.101(v))' : ''}. A project site combining several parcels is measured as a whole.`);
  const housing = housingCriterion(uses, zoning, lihtc, demo);

  const statusOf = (list) => (list.some((c) => c.status === 'fails') ? 'fails' : list.every((c) => c.status === 'meets') ? 'meets' : 'confirm');
  const affordable = { title: '100% affordable (Article 2, § 65912.110–65912.114)', criteria: shared };
  const mixed = { title: 'Mixed-income (Article 3, § 65912.120–65912.124)', criteria: [corridor, size, ...shared, housing] };
  affordable.status = statusOf(affordable.criteria);
  mixed.status = statusOf(mixed.criteria);

  // ---- standards (§ 65912.123), shown when the corridor is known ----
  const coastalItem = exclusions?.find((x) => x.id === 'coastal' && x.inCoastalZone != null);
  // Within ½ mile of a major transit stop: an SB 79 TOD zone (every TOD stop is one, § 65912.156(p)) or
  // Caltrans's statewide layer of existing major transit stops (Pub. Resources Code § 21064.3).
  const mts = (zones || []).length > 0 || (ctx.transitStops?.stops?.length ?? 0) > 0;
  const vlvta = vmtTest(ctx.vmt).status === 'yes';
  const nearTransit = mts || vlvta; // § 65912.123(b)(1)(E), (2)(E); the height rule (c)(4) needs the transit stop
  const unchecked = [
    !mts && (!ctx.transitStops || ctx.transitStops.error) ? 'whether the site is within ½ mile of a major transit stop (Pub. Resources Code § 21064.3)' : null,
    !vlvta && vmtTest(ctx.vmt).status === 'unknown' ? 'whether it is in a very low vehicle travel area (§ 65589.5.1(b)(6))' : null,
  ].filter(Boolean);
  const transitUnknown = !nearTransit && unchecked.length
    ? ` Not checked: ${unchecked.join('; ')}. If either applies, density rises to 80 du/ac (metropolitan) or 70 du/ac (§ 65912.123(b)(1)(E), (2)(E)); near a major transit stop, height can rise to 65 ft in a city of over 100,000 outside the coastal zone (§ 65912.123(c)(4)).`
    : '';
  const d = AB2011.density;
  const pick = (t) => (nearTransit ? t.transitOrCampus : acres < 1 ? t.smallSite : width != null && width >= AB2011.corridor.wideFt ? t.wideCorridor : t.narrowCorridor);
  const standards = width == null ? null : {
    corridorWidthFt: width,
    density: {
      metropolitan: pick(d.metropolitan),
      other: pick(d.other),
      basis: mts ? 'within ½ mile of a major transit stop' : vlvta ? 'in a very low vehicle travel area' : acres < 1 ? 'site under one acre' : `corridor ${width >= AB2011.corridor.wideFt ? '≥' : '<'} 100 ft`,
      note: `Or the local maximum density, if greater. “Metropolitan” jurisdictions (§ 65583.2(f): in a metropolitan statistical area of 2,000,000+, unless under 25,000 residents) use the first figure; others the second. Before 2027 projects must reach 50% of it (75% near rail/BRT or in a campus zone); from 2027, 75% (§ 65912.123(b)(3)).${transitUnknown}`,
      cite: '§ 65912.123(b)',
    },
    heightFt: {
      value: width >= AB2011.corridor.wideFt ? AB2011.height.wideCorridor : AB2011.height.narrowCorridor,
      transitValue: mts ? AB2011.height.transit : null,
      note: mts
        ? `65 ft applies instead if the city has more than 100,000 residents${city?.population ? ` (${city.name}: ${city.population.toLocaleString('en-US')})` : ''} and the site is not in the coastal zone${coastalItem ? (coastalItem.inCoastalZone ? ' (this site is in it)' : ' (this site is outside it)') : ''} (§ 65912.123(c)(4)). Or the local height limit, if greater.`
        : 'Or the local height limit, if greater.',
      cite: '§ 65912.123(c)',
    },
    freewayWithin500Ft: nearFreeway?.includes(1) ? 'yes' : nearFreeway?.includes(2) ? 'possibly' : nearFreeway ? 'no' : null,
  };

  return {
    statute: 'Gov. Code §§ 65912.100–65912.140 (AB 2011, as amended by AB 2243 and AB 893)',
    paths: { affordable, mixed },
    frontages: frontages.map((f) => ({ lengthFt: f.lengthFt, facing: f.facing, widthFt: f.widthFt, corridor: f.test, freeway: f.freeway?.status ?? null, line: f.samples.map((s) => s.at) })),
    standards,
    // Shared with other laws' tests (the SHRA small-lot subdivision tab).
    site: {
      use: uses?.site || null,
      // Each parcel of a site of several, with its own use (the SHRA can subdivide each separately).
      parts: uses?.partUses || null,
      recorder: uses?.recorder || null,
      urbanShare: uses?.share || null,
      lihtc: lihtc?.projects || null,
      demolitions: demo || null,
    },
    errors,
  };
}
