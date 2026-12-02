// Current use of a parcel and its neighbours, from the county assessor's
// parcel records, for AB 2011's site tests:
//   § 65912.111(c) / § 65912.121(e)  at least 75% of the site perimeter adjoins
//       parcels developed with urban uses; parcels separated only by a street,
//       pedestrian path, or bicycle path count as adjoining.
//   § 65912.111(d) / § 65912.121(f)  not on or adjoining (including across a
//       street) a site where more than one-third of the square footage is
//       dedicated to industrial use.
//   § 65912.121(h)(4)–(6)  not a property with one to four dwelling units; not
//       vacant land zoned for housing but not multifamily; not a mobilehome park.
//
// Uses are classified by the rules in sources.json → counties[].parcels.landUse.
import { projector, rings, pointInRings, rayHit } from './row.js';
import { getField } from './spec.js';

/** "Urban uses" (§ 65912.101(x)): residential, commercial, public institutional, park surrounded by urban uses, parking, transit, retail. */
export const URBAN = new Set(['residential', 'residential-small', 'residential-density', 'mobilehome-park', 'commercial', 'parking', 'public', 'park', 'transit']);
/** Not urban uses, and decisive: they count against the 75% test. */
export const NON_URBAN = new Set(['industrial', 'utility', 'agricultural']);
export const CLASS_LABEL = {
  residential: 'residential (5+ units)', 'residential-small': 'residential (1–4 units)', 'residential-density': 'residential', 'mobilehome-park': 'mobilehome park', commercial: 'commercial',
  parking: 'parking', public: 'public or institutional', park: 'park', transit: 'transit', industrial: 'industrial', utility: 'utility',
  agricultural: 'agricultural', vacant: 'vacant', other: 'other', unknown: 'unclassified',
};

/**
 * Shared rules for assessor use descriptions written out in words (most California counties
 * that publish one). Order matters: the first match wins. Used when a config sets rules: "default".
 */
export const DEFAULT_RULES = [
  ['mobilehome-park', /\bM\/?H IN A PARK|IN M ?H PARK|TRAVEL PARK|OVERNITE PARK|MOBILE ?HOME PA?R?K|M\/?H PARK|TRAILER PARK|\bRV PARK|MOBILEHOME PARK|SPECIAL OCCUPANCY PARK|MANUFACTURED HOME (PARK|PK)|\bMHP\b/],
  ['vacant', /\bVAC(ANT)?\b|UNDEVEL|\bUNDEV\b|UNBUILDABLE|NO IMPROVEMENTS|\bLOT\/(RURAL|RESIDENTIAL|COMMERCIAL|INDUSTRIAL)|RAW (SUBDIVISION )?LAND|WILDCAT SUBDIVISION/],
  ['parking', /PARKING/],
  ['other', /UNASSIGNED|ASSESSED WITH|TOKEN VALUE|BELOW MINIMUM VALUE|I?N?DENTIFIER|TEMPORARY USE CODE|NO RESIDENCE|NON-?RES|OPEN SPACE CONTRACT|BUILDING IN PROGRESS|MISC IMPS|DUCK CLUB|HUNTING|GUN CLUB|SLOUGH|LEVEE|WETLAND|VERNAL|\bWASTE ?LAND\b|^\W*\bWASTE\b|- WASTE|\/WASTE|CONSERVATION EASEMENT|CLCA RESTRICTION|BOAT BERTH|LANDSCAPE OPEN SPACE|FREEWAY|BAY OR LAGOON|^\W*WATER\W*$|OTHER TRANSPORTATION/],
  ['vacant', /ACRES?\/RURAL|\bLOT\/RURAL/],
  ['residential-small', /MOBILE HOME OUTSIDE|\bMH\/LAND|MANUF\.? HOMES|\(MOBILES\)|MODULAR|\bSFRS?\b|TRI-?PLEX|FOUR-?PLEX|HALF-?PLEX/],
  ['residential', /LABOR CAMP/],
  ['public', /MILITARY/],
  ['transit', /BUS (TERMINAL|STATION|DEPOT)/],
  ['other', /GOLF COURSE|COUNTRY CLUB|RIGHT[- _]OF[- _]WAY|\bROADS?\b|STREETS?\b|HIGHWAY|COMMON AREA|RIVER|LAKE|TIDELAND|BEACH|WASTELAND|WATER RIGHTS|STEAM RIGHTS|MINING RIGHTS/],
  ['commercial', /MOTEL|HOTEL|AUTO (SALES|REPAIR)|AUTOMOBILE|CAR SERVICE|CONVENIENCE|GAS PUMPS|PUMPS ONLY|RESEARCH|CONFERENCE|COMM'L|STAGE - LIVE|WHOLESALE TRADE|CASINO|TOURIST|CONVENTION CENTER|NIGHTCLUB|FINANCIAL|PROF(ESSIONAL|\.)? (BLDG|BUILDING)|BED (AND|&) BREAKFAST/],
  ['residential-small', /RECREATIONAL (2 )?HOMES?|MOUNTAIN\/RECREATIONAL|RURAL HOME/],
  ['residential-small', /\b(2|TWO)[- ]?(TO|-)[- ]?(3|4|THREE|FOUR)\b|2-4 UNITS|2 OR 3|\b[2-4] UNITS\b(?! OR MORE)|DUPLEX|TRIPLEX|FOURPLEX|4-?PLEX|3-?PLEX|HALF ?PLEX|\bDUET\b/],
  ['residential', /APARTMENT|\b(5|FIVE) OR MORE|(5|FIVE)\+ ?UNITS|\b(5|FIVE)\+|\b([5-9]|\d{2,}) ?- ?\d+ (RES\.? )?UNITS?|OVER \d+ (RES\.? )?UNITS|(5|FIVE) OR OVER|\b\d{2,} UNITS|ROOMING|BOARDING|DORMITOR|GROUP QUARTERS|RESIDENTIAL CARE|SENIOR HOUSING|\bAPTS?\b|ASSISTED (CARE|LIVING)|REST HOME|RESIDENTIAL HIGH-?RISE|FRATERNIT|SINGLE ROOM OCCUPANCY|\bSRO|SORORIT|HOME FOR (THE )?(AGED|HANDICAP)|CONVENT\b|DORMITORY|BARRACKS/],
  ['agricultural', /AGRICULT|\bAG\b|FARM(?! OR CONST| MACH|\/CONST)|ORCHARD|VINEY|PASTURE|GRAZING|DAIRY|\bCROPS?\b|ROW CROP|\bRICE\b|\bNUTS\b|CITRUS|NAVEL|VALENCIA|GRAPE|TIMBER|\bRANGE\b(?! [A-Z]*SHOP)|FALLOW|WILLIAMSON|LIVESTOCK|POULTRY|FEED ?LOT|NURSER|GREENHOUSE|\(R\/A\)|IRRIGATED|DRY ?LAND|FIELD CROP|\bRANCH\b|BUSH FRUITS|FRUITS AND VEGETABLES|HARDWOODS|CHAPARRAL|REDWOOD|DAIR|FLOWERS|HORSES|STABLES|ALMOND|WALNUT|PRUNE|\bPEARS?\b|APRICOT|PISTACH|OLIVE|CHARDONNAY|SAUVIGNON|SAVIGNON|CABERNET|ZINFANDEL|SIRAH|CHENIN|SYMPHONY|APIARY|ROLLING LAND|\bCLASS (I|II|III|IV)\b|\bTPZ\b/],
  ['industrial', /INDUSTR|MANUFACT(?!URED HOME|URED HM)|\bMFG\b|MANUF(TG|CTRG)|WAREHOUS|STORAGE|PROCESSING|PROCESS PLANT|LUMBER|MINING|MINERAL|QUARR|GRAVEL|PETROLEUM|REFINER|JUNK|SALVAGE|PACKING|WINERY|CANNER|\bMILLS?\b|TRUCK TERMINAL|DISTRIBUTION|AUTO WRECK|CONTRACTOR.?S? YARD|HEAVY|BULK PLANT|MEAT PRODUCTS|FOOD PROCESS|SHELL|BATCH PLANT|DEHYDRAT|WRECKING|DATA CENTER|SALT PONDS|CHEMICAL|SLAUGHTER|\bGINS?\b|WHOLESALE LAUNDRY|TERMINAL|BULK FUEL/],
  ['utility', /UTILIT|PIPELINE|CANAL|SEWER|SUBSTATION|POWER PLANT|WATER (COMPANY|DISTRICT|TREATMENT|TANK)|WELL SITE|PUMP STATION|LANDFILL|\bDUMP\b|TANK SITE|CABLE TV|CELLULAR|TOWER SITE|BROADCAST|RADIO OR TV|TELEPHONE|FLOOD CONTROL|WATER CO\b|WASTE ?WATER|WASTE (DISPOSAL|TRANSFER)/],
  ['transit', /PARK AND RIDE|AIRPORT|\bTRANSIT\b|BUS (STATION|TERMINAL|DEPOT)|RAIL(ROAD)? STATION|DEPOT/],
  ['commercial', /VETERINAR|BUS(INESS)? (PK|PARK)|OFFICE PARK|PROF'?L|\bOFF\b|COM'?L|COMMERC/],
  ['public', /CHURCH|RELIGIOUS|SCHOOL|COLLEGE|UNIVERSIT|HOSPITAL|GOVERN|PUBLIC|INSTITUTION|CEMETER|LIBRARY|FIRE (STATION|DEP|DIST)|POLICE|POST OFFICE|CONVALESC|NURSING|FRATERNAL|LODGE|CLUB ?HOUSE|COMMUNITY CENTER|MUSEUM|DAY ?CARE|CHILD CARE|(CITY|COUNTY|STATE|FEDERAL|MUNICIPAL) (SHOP|YARD|BUILDING|OFFICE)|MILITARY|AUDITORIUM|STADIUM|CIVIC|CHARITABLE|REHABILITATION|WORSHIP|SYNAGOGUE|TEMPLE|COMMUNITY ORIENTED|FIRE SUPPRESS|HEALTH CARE|JAIL|PRISON|MONASTER|\bMISSION\b|SDSU|\bCSU\b|UCSD/],
  ['commercial', /RETAIL|\bSTORES?\b|SHOP|OFFICE|RESTAURANT|HOTEL|MOTEL|\bINN\b|\bBANKS?\b|SAVINGS|SERVICE STA|GAS STATION|\bAUTO\b|CAR (WASH|LOT)|THEAT(ER|RE)|BOWLING|MEDICAL|DENTAL|CLINIC|\bBAR\b|TAVERN|MARKET|SUPERMARKET|\bMALL\b|SHOPPING|DEPARTMENT|FAST[- ]FOOD|FOOD PREP|DRIVE[- ]IN|MORTUAR|FUNERAL|KENNEL|HEALTH (CLUB|SPA)|FITNESS|SKATING|AMUSEMENT|ARCADE|DANCE HALL|RACE ?TRACK|MARINA|CAMPGROUND|RESORT|SALES|LIVE.?WORK|MIXED USE|MIXTURE/],
  ['park', /\bPARKS?\b(?! ?(SITE|SPACE))|\bPK\b|PLAYGROUND|OPEN SPACE|GREEN ?BELT|RECREATION|SWIM CENTER/],
  ['residential-small', /SINGLE ?FAM|\bS\.?F\.?R\b|\bSFD\b|\bSF RES|TOWN ?HOUSE|CONDO|\bPUD\b|P\.U\.D|ATTACHED UNIT|DETACHED UNIT|RURAL RES|ESTATE HOME|\bRESIDENCE\b|MOBILE ?HOME|MANUFACTURED (HOME|HM)|MANUF\.? HMS|\bM\/H\b|SECOND UNIT|GRANNY|HOME ?SITE|\b(1|ONE) (SF |RES\.? |SINGLE )?UNIT|COOP/],
  ['residential-density', /RESID|DWELLING|\bRES\b|HOUSING|MULTI|\bHOMES?\b/],
];

/** San Francisco Planning's land use database: units and floor area by use on each parcel. */
function classifySF(raw) {
  const n = (k) => Number(raw?.[k]) || 0;
  const units = n('resunits');
  const sq = { public: n('cie') + n('med'), office: n('mips'), retail: n('retail'), industrial: n('pdr'), visitor: n('visitor') };
  const comm = Object.values(sq).reduce((a, b) => a + b, 0);
  const flag = (k) => /^true$/i.test(String(raw?.[k] ?? ''));
  const parts = [units ? 'housing' : null, ...Object.entries({ retail: 'retail', office: 'office', visitor: 'hotel', public: 'institutional/medical', industrial: 'PDR (industrial)' }).filter(([k]) => sq[k] > 0).map(([k, l]) => `${Math.round(sq[k]).toLocaleString('en-US')} sq ft ${l}`)].filter(Boolean);
  let cls;
  if (units > 0) cls = units <= 4 && comm === 0 ? 'residential-small' : 'residential';
  else if (comm > 0) {
    const top = Object.entries(sq).sort((a, b) => b[1] - a[1])[0][0];
    cls = top === 'industrial' ? 'industrial' : top === 'public' ? 'public' : 'commercial';
  } else if (flag('parking_lo') || flag('garage')) cls = 'parking';
  else if (flag('open_space')) cls = 'park';
  else cls = 'vacant';
  if (units > 0 && units <= 4 && comm > 0) cls = 'residential-small';
  return { class: cls, label: CLASS_LABEL[cls], description: parts.join(', ') || (cls === 'parking' ? 'parking' : cls === 'park' ? 'open space' : 'no recorded floor area'), units: units || null, industrialShare: comm + units ? sq.industrial / Math.max(1, comm) : 0 };
}

/** Classify one parcel's assessor record. Returns null when the county publishes no usable land-use field. */
export function landUseOf(cfg, raw) {
  if (!cfg || !raw) return null;
  if (cfg.classify === 'sf-ludb') return classifySF(raw);
  const v = Object.fromEntries(Object.entries(cfg.fields).map(([k, f]) => [k, Array.isArray(f) ? f.map((x) => getField(raw, x)) : getField(raw, f)]));
  // A county that publishes only codes: its published legend supplies the description.
  if (cfg.legend && v.code != null && v.description == null) v.description = cfg.legend[String(v.code).trim().padStart(cfg.legendPad || 0, '0')] ?? null;
  const units = Array.isArray(v.units) ? v.units.reduce((s, x) => s + (Number(x) || 0), 0) : null;
  const text = [v.description, v.general, v.specific].filter((x) => x != null && String(x).trim() && String(x) !== 'None').join(' / ');
  let cls;
  if (cfg.vacantWhenNoImprovements && v.improvementValue != null && Number(v.improvementValue) === 0) cls = 'vacant';
  else {
    if (cfg.rules === 'default') {
      // "Residential Imps on Commercial Land": the improvements are the use, not the land's class.
      const d = String(v.description ?? '').toUpperCase().replace(/\bIMP(?:S|ROVEMENTS?)? ON [A-Z ]*LAND\b/, '').trim();
      cls = (d.trim() && DEFAULT_RULES.find(([, re]) => re.test(d))?.[0]) || 'unknown';
    } else {
      const rule = cfg.rules.find((r) => v[r.on] != null && new RegExp(r.match).test(String(v[r.on]).trim()));
      cls = rule ? rule.class : 'unknown';
    }
  }
  // The unit count, where published, settles 1–4 units vs. 5 or more.
  if (units != null && units > 0 && (cls === 'residential' || cls === 'residential-small')) cls = units <= 4 ? 'residential-small' : 'residential';
  return { class: cls, label: CLASS_LABEL[cls], description: text || (v.code != null && String(v.code).trim() ? `${CLASS_LABEL[cls]}, land use code ${String(v.code).trim()}` : null), units };
}

/**
 * Walk the subject's perimeter and find, for each stretch, the parcel it adjoins:
 * the parcel immediately outside it, or the first parcel straight across the street.
 * @returns [{ neighbor (Feature), lengthFt, acrossStreet }] plus `unmatchedFt` for stretches facing nothing within reach.
 */
export function adjoiningParcels(parcel, neighbors, { step = 5, probeFt = 3, maxFt = 250 } = {}) {
  const pr = rings(parcel.geometry);
  if (!pr.length) return { adjoining: [], unmatchedFt: 0, perimeterFt: 0 };
  const P = projector(pr[0][0]);
  const subj = pr.map((r) => r.map(P.fwd));
  const xs = subj.flat().map((p) => p[0]);
  const ys = subj.flat().map((p) => p[1]);
  const reach = [Math.min(...xs) - maxFt, Math.min(...ys) - maxFt, Math.max(...xs) + maxFt, Math.max(...ys) + maxFt];
  const subjKey = JSON.stringify(parcel.geometry.coordinates[0]?.[0]);
  const others = [];
  for (const n of neighbors) {
    if (n === parcel || !n.geometry || JSON.stringify(n.geometry.coordinates[0]?.[0]) === subjKey) continue;
    const rs = rings(n.geometry).map((r) => r.map(P.fwd));
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const r of rs) for (const [x, y] of r) { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; }
    if (x1 < reach[0] || x0 > reach[2] || y1 < reach[1] || y0 > reach[3]) continue;
    others.push({ feature: n, rs, bbox: [x0, y0, x1, y1] });
  }
  const segs = others.flatMap((o, i) => o.rs.flatMap((r) => r.slice(1).map((p, k) => [r[k], p, i])));

  const outer = subj[0];
  let area2 = 0;
  for (let i = 0; i < outer.length - 1; i++) area2 += outer[i][0] * outer[i + 1][1] - outer[i + 1][0] * outer[i][1];
  const ccw = area2 > 0;

  const byNeighbor = new Map();
  let unmatchedFt = 0;
  let perimeterFt = 0;
  for (let i = 0; i < outer.length - 1; i++) {
    const a = outer[i];
    const b = outer[i + 1];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 0.5) continue;
    perimeterFt += len;
    const t = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
    const n = ccw ? [t[1], -t[0]] : [-t[1], t[0]];
    const count = Math.max(1, Math.round(len / step));
    for (let k = 0; k < count; k++) {
      const s = ((k + 0.5) / count) * len;
      const o = [a[0] + t[0] * s, a[1] + t[1] * s];
      const probe = [o[0] + n[0] * probeFt, o[1] + n[1] * probeFt];
      let hit = others.findIndex((x) => probe[0] >= x.bbox[0] && probe[0] <= x.bbox[2] && probe[1] >= x.bbox[1] && probe[1] <= x.bbox[3] && pointInRings(probe, x.rs));
      let across = false;
      if (hit < 0) {
        let best = maxFt;
        for (const [p, q, idx] of segs) {
          const d = rayHit(o, n, p, q);
          if (d > 1 && d < best) { best = d; hit = idx; }
        }
        across = hit >= 0;
      }
      const piece = len / count;
      if (hit < 0) { unmatchedFt += piece; continue; }
      const e = byNeighbor.get(hit) || { neighbor: others[hit].feature, lengthFt: 0, acrossStreet: across };
      e.lengthFt += piece;
      e.acrossStreet = e.acrossStreet && across;
      byNeighbor.set(hit, e);
    }
  }
  return { adjoining: [...byNeighbor.values()], unmatchedFt, perimeterFt };
}

/**
 * Uses from a city's (or county's) own existing-land-use layer of parcel polygons, for counties whose
 * assessor layer publishes no use. Returns { site, neighbours } as parcel-like Features whose
 * properties.raw is the land-use record, ready for useTests(cfg, …).
 * @param features  the land-use layer's polygons around the site (GeoJSON)
 */
export function landUseParcels(parcel, features, interiorPoint) {
  let own = null;
  const neighbours = [];
  for (const f of features) {
    if (!f.geometry) continue;
    const pf = { type: 'Feature', geometry: f.geometry, properties: { raw: f.properties, apn: f.properties?.APN ?? null, address: null } };
    if (!own && pointInRings(interiorPoint, rings(f.geometry))) own = pf;
    else neighbours.push(pf);
  }
  return { site: own, neighbours };
}

/** The record of the land-use polygon containing a point, or null. */
export function landUseAt(features, point) {
  const f = features.find((x) => x.geometry && pointInRings(point, rings(x.geometry)));
  return f ? f.properties : null;
}

/**
 * AB 2011 use tests for a parcel.
 * @param cfg        the county's parcels.landUse config (or null)
 * @param parcel     subject Feature (properties.raw = assessor record)
 * @param neighbors  nearby parcel Features with land-use fields
 */
export function useTests(cfg, parcel, neighbors, { parts = null } = {}) {
  if (!cfg) return null;
  let site = landUseOf(cfg, parcel.properties.raw);
  let partUses = null;
  // A site of several parcels: the use of each, combined. Homes on any of them make the site
  // residential (with their units added up); otherwise the first parcel that is not vacant.
  if (parts?.length > 1) {
    partUses = parts.map((x) => ({ apn: x.properties.apn, use: landUseOf(cfg, x.properties.raw) || null }));
    const us = partUses.map((x) => x.use).filter(Boolean);
    if (us.length) {
      const pick = us.find((u) => /^residential/.test(u.class)) || us.find((u) => u.class !== 'vacant') || us[0];
      const units = us.some((u) => u.units != null) ? us.reduce((a, u) => a + (u.units || 0), 0) : null;
      let cls = pick.class;
      if (units > 0 && /^residential/.test(cls)) cls = units <= 4 ? 'residential-small' : 'residential';
      site = { ...pick, class: cls, label: CLASS_LABEL[cls], units, description: [...new Set(us.map((u) => u.description).filter(Boolean))].join('; ') || pick.description };
    }
  }
  // Streets mapped as right-of-way parcels are looked through: a parcel across a street adjoins
  // (§ 65912.111(c); § 65912.121(e)), so the ray continues to the parcel on the other side.
  const isStreet = (n) => {
    const u = landUseOf(cfg, n.properties.raw);
    return u?.class === 'other' && /ROAD|RIGHT[- _]OF[- _]WAY|STREET|FREEWAY|HIGHWAY|\bROW\b/i.test(String(u.description || ''));
  };
  const { adjoining, unmatchedFt, perimeterFt } = adjoiningParcels(parcel, neighbors.filter((n) => !isStreet(n)));
  // Stacked parcels (condominiums) share one footprint: count each footprint once, by its first record.
  const lengths = { urban: 0, nonUrban: 0, undetermined: unmatchedFt };
  const byClass = {};
  const industrial = [];
  const vacant = new Map();
  for (const a of adjoining) {
    const u = landUseOf(cfg, a.neighbor.properties.raw) || { class: 'unknown', label: CLASS_LABEL.unknown };
    a.use = u;
    byClass[u.class] = (byClass[u.class] || 0) + a.lengthFt;
    if (URBAN.has(u.class)) lengths.urban += a.lengthFt;
    else if (NON_URBAN.has(u.class)) lengths.nonUrban += a.lengthFt;
    else lengths.undetermined += a.lengthFt;
    if (u.class === 'vacant') {
      const v = vacant.get(a.neighbor) || { neighbor: a.neighbor, lengthFt: 0, acrossStreet: a.acrossStreet };
      v.lengthFt += a.lengthFt;
      vacant.set(a.neighbor, v);
    }
    if (u.class === 'industrial' || u.class === 'utility') industrial.push({ address: a.neighbor.properties.address, apn: a.neighbor.properties.apn, use: u, acrossStreet: a.acrossStreet });
  }
  const total = lengths.urban + lengths.nonUrban + lengths.undetermined || 1;
  return {
    lengths,
    publisher: cfg.publisher,
    site,
    partUses,
    perimeterFt: Math.round(perimeterFt),
    share: { urban: lengths.urban / total, nonUrban: lengths.nonUrban / total, undetermined: lengths.undetermined / total },
    byClass: Object.fromEntries(Object.entries(byClass).map(([k, v]) => [k, v / total])),
    industrialNeighbors: industrial,
    vacantNeighbors: [...vacant.values()].sort((x, y) => y.lengthFt - x.lengthFt),
    totalFt: total,
    adjoiningCount: adjoining.length,
  };
}
