// Assessor land-use classification and AB 2011's neighbouring-use tests, on synthetic parcels.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { landUseOf, adjoiningParcels, useTests } from '../src/lib/landuse.js';
import { urbanUsesCriterion, industrialCriterion, housingCriterion } from '../src/lib/ab2011.js';

const sources = JSON.parse(await readFile(new URL('../data/sources.json', import.meta.url), 'utf8'));
const la = sources.counties.find((c) => c.id === 'los-angeles').parcels.landUse;
const sac = sources.counties.find((c) => c.id === 'sacramento').parcels.landUse;

// Local planar helper: build a lon/lat rectangle from feet offsets around (lon0, lat0).
const lon0 = -118.3, lat0 = 34.06;
const kx = 111320 * Math.cos((lat0 * Math.PI) / 180) * 3.28084, ky = 110574 * 3.28084;
const rect = (x0, y0, x1, y1, raw = {}) => ({
  type: 'Feature',
  geometry: { type: 'Polygon', coordinates: [[[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]].map(([x, y]) => [lon0 + x / kx, lat0 + y / ky])] },
  properties: { raw, address: raw.addr || null },
});

test('LA assessor uses', () => {
  assert.equal(landUseOf(la, { UseDescription: 'Office Buildings', Roll_ImpValue: 1e6 }).class, 'commercial');
  assert.equal(landUseOf(la, { UseDescription: 'Warehousing, Distribution, Storage', Roll_ImpValue: 1e6 }).class, 'industrial');
  assert.equal(landUseOf(la, { UseDescription: 'Five or more apartments', Units1: 3, Units2: 1, Roll_ImpValue: 1 }).class, 'residential-small'); // unit count wins
  assert.equal(landUseOf(la, { UseDescription: 'Single', Units1: 1, Roll_ImpValue: 1 }).class, 'residential-small');
  assert.equal(landUseOf(la, { UseDescription: 'Stores', Roll_ImpValue: 0 }).class, 'vacant');
  assert.equal(landUseOf(la, { UseDescription: 'Parking Lots (Commercial Use Properties)', Roll_ImpValue: 5 }).class, 'parking');
  assert.equal(landUseOf(la, { UseDescription: 'Mobile Home Parks', Roll_ImpValue: 5 }).class, 'mobilehome-park');
  assert.equal(landUseOf(la, { UseDescription: 'Something new', Roll_ImpValue: 5 }).class, 'unknown');
});

test('Sacramento assessor uses', () => {
  assert.equal(landUseOf(sac, { LU_GENERAL: 'Residential', LU_SPECIF: 'Motel' }).class, 'commercial');
  assert.equal(landUseOf(sac, { LU_GENERAL: 'Residential', LU_SPECIF: 'Two Family' }).class, 'residential-small');
  assert.equal(landUseOf(sac, { LU_GENERAL: 'Residential', LU_SPECIF: 'Low Rise Apartment' }).class, 'residential');
  assert.equal(landUseOf(sac, { LU_GENERAL: 'Industrial', LU_SPECIF: 'Warehouse' }).class, 'industrial');
  assert.equal(landUseOf(sac, { LU_GENERAL: 'Vacant', LU_SPECIF: '' }).class, 'vacant');
});

// Subject 100 × 100 ft. West: touching neighbour (100 ft). North: touching neighbour.
// East: across a 60-ft street. South: across an 80-ft street, an industrial parcel.
const subject = rect(0, 0, 100, 100, { UseDescription: 'Stores', Roll_ImpValue: 9 });
const west = rect(-100, 0, 0, 100, { UseDescription: 'Five or more apartments', Units1: 12, Roll_ImpValue: 9, addr: 'W' });
const north = rect(0, 100, 100, 200, { UseDescription: 'Office Buildings', Roll_ImpValue: 9, addr: 'N' });
const east = rect(160, -50, 260, 150, { UseDescription: 'Stores', Roll_ImpValue: 9, addr: 'E' });
const south = rect(-50, -180, 150, -80, { UseDescription: 'Heavy Manufacturing', Roll_ImpValue: 9, addr: 'S' });

test('perimeter walk finds touching and across-the-street neighbours', () => {
  const r = adjoiningParcels(subject, [subject, west, north, east, south]);
  assert.ok(Math.abs(r.perimeterFt - 400) < 1);
  const by = Object.fromEntries(r.adjoining.map((a) => [a.neighbor.properties.address, a]));
  for (const k of ['W', 'N', 'E', 'S']) assert.ok(Math.abs(by[k].lengthFt - 100) < 6, `${k} ${by[k]?.lengthFt}`);
  assert.equal(by.W.acrossStreet, false);
  assert.equal(by.E.acrossStreet, true);
  assert.equal(by.S.acrossStreet, true);
});

test('75% urban test and industrial neighbour', () => {
  const u = useTests(la, subject, [west, north, east, south]);
  assert.ok(Math.abs(u.share.urban - 0.75) < 0.02, String(u.share.urban));
  assert.equal(u.industrialNeighbors.length, 1);
  assert.equal(u.industrialNeighbors[0].address, 'S');
  assert.equal(industrialCriterion(u, null).status, 'confirm');
  // Replace the factory with shops: no industrial use found, which is not conclusive (general plan test).
  const shops = rect(-50, -180, 150, -80, { UseDescription: 'Stores', Roll_ImpValue: 9, addr: 'S2' });
  const u2 = useTests(la, subject, [west, north, east, shops]);
  assert.equal(urbanUsesCriterion(u2).status, 'meets');
  assert.equal(industrialCriterion(u2, null).status, 'none-mapped');
  // Two industrial sides: at most 50% urban, fails.
  const factoryN = rect(0, 100, 100, 200, { UseDescription: 'Industrial', Roll_ImpValue: 9 });
  assert.equal(urbanUsesCriterion(useTests(la, subject, [west, factoryN, east, south])).status, 'fails');
});

test('existing housing on a mixed-income site', () => {
  const at = (raw) => useTests(la, rect(0, 0, 100, 100, raw), [west]);
  assert.equal(housingCriterion(at({ UseDescription: 'Two Units', Units1: 2, Roll_ImpValue: 9 }), null).status, 'fails'); // (h)(4)
  // 20 apartments on one parcel: at most one is the owner's home, so the rest are rental (h)(1)(C).
  assert.equal(housingCriterion(at({ UseDescription: 'Five or more apartments', Units1: 20, Roll_ImpValue: 9 }), null).status, 'fails');
  assert.equal(housingCriterion(at({ UseDescription: 'Office Buildings', Roll_ImpValue: 9 }), null).status, 'none-mapped');
  assert.equal(housingCriterion(at({ UseDescription: 'Stores', Roll_ImpValue: 0 }), null).status, 'confirm'); // vacant: (h)(5) depends on zoning
  assert.equal(housingCriterion(null, null).status, 'confirm');
});

test('demolitions: HCD Annual Progress Report tenure decides § 65912.121(h)(2)', async () => {
  const { demolitionText } = await import('../src/lib/ab2011.js');
  const src = { publisher: 'HCD APR', page: 'https://data.ca.gov/x', years: '2018–2025' };
  const row = (tenure, how = 'Demolished') => ({ jurisdiction: 'BERKELEY', year: 2024, address: '1 Main St', units: 8, tenure, how, permitted: '2024-09-16' });
  const apr = (...rows) => ({ apr: { source: src, rows }, city: null, years: 10 });
  assert.equal(demolitionText(apr(row('renter'))).status, 'fails');
  assert.match(demolitionText(apr(row('renter'))).text, /8 renter-occupied units demolished at 1 Main St, reported by Berkeley in 2024/);
  assert.equal(demolitionText(apr(row('renter', 'Destroyed'))).status, 'confirm'); // fire, not demolition
  assert.equal(demolitionText(apr(row(null))).status, 'confirm'); // tenure not reported
  assert.equal(demolitionText(apr(row('owner'))).status, null); // owner-occupied: (h)(2) does not reach it
  assert.equal(demolitionText(apr()).status, null); // HCD only covers housing projects: not conclusive alone
  const city = { source: { publisher: 'City permits', page: 'https://x' }, permits: [], residential: [] };
  assert.equal(demolitionText({ apr: { source: src, rows: [] }, city, years: 10 }).status, 'meets');
  // The whole criterion: an office site where renter-occupied housing was demolished fails.
  const at = (raw) => useTests(la, rect(0, 0, 100, 100, raw), [west]);
  const c = housingCriterion(at({ UseDescription: 'Office Buildings', Roll_ImpValue: 9 }), null, null, apr(row('renter')));
  assert.equal(c.status, 'fails');
  assert.equal(c.source.url, 'https://data.ca.gov/x');
});

test('APNs as HCD reports them: county formats, suffixes, lists', async () => {
  const { aprKey, aprApnMatches } = await import('../src/lib/permits.js');
  const alameda = sources.counties.find((c) => c.id === 'alameda');
  const ventura = sources.counties.find((c) => c.id === 'ventura');
  assert.equal(aprKey({ properties: { apn: '56-1928-22' } }, alameda), '0561928022');
  assert.equal(aprKey({ properties: { apn: '680033012', raw: { APN10: '6800330125' } } }, ventura), '6800330125');
  assert.ok(aprApnMatches('056 192802200', '0561928022')); // HCD adds the -00 sub-parcel
  assert.ok(aprApnMatches('003-072-011', '003072011000')); // parcel layer adds -000
  assert.ok(aprApnMatches(' 042-065-06-0', '04206506'));
  assert.ok(aprApnMatches('258-0091-008-0000 & 258-0091-040-0000', '25800910400000'));
  assert.ok(aprApnMatches('258-0091-008-0000, 258-0091-040-0000 258-0091-039-0000,', '25800910390000'));
  assert.ok(!aprApnMatches('1234567891', '12345678')); // two extra digits: a different parcel
  assert.ok(!aprApnMatches('5636007021', '5636007022'));
});

test('former urban uses: a vacant neighbour with a demolition record counts (§ 65912.101(x))', async () => {
  const { formerUseOf } = await import('../src/lib/ab2011.js');
  const src = { publisher: 'HCD APR', page: 'https://data.ca.gov/x' };
  assert.match(formerUseOf({ apr: { source: src, rows: [{ units: 2, how: 'Demolished', jurisdiction: 'LOS ANGELES', year: 2023 }] } }).use, /2 housing units demolished/);
  assert.ok(formerUseOf({ apr: { rows: [] }, city: { source: src, permits: [{ existingUse: 'Retail Sales', number: 'D1', date: '2020-01-01' }] } }));
  assert.equal(formerUseOf({ apr: { rows: [] }, city: { source: src, permits: [{ existingUse: 'Light Manufacturing', number: 'D2', date: '2020-01-01' }] } }), null);
  // Homes west, shops east, vacant lots north and south: 50% urban, the lots undetermined → confirm.
  // The north lot's demolition record makes it a former urban use → 75% → meets.
  const lotN = rect(0, 100, 100, 200, { UseDescription: 'Vacant Land', Roll_ImpValue: 0, addr: 'LOTN' });
  const lotS = rect(-50, -180, 150, -80, { UseDescription: 'Vacant Land', Roll_ImpValue: 0, addr: 'LOTS' });
  const u = useTests(la, subject, [west, lotN, east, lotS]);
  assert.equal(u.vacantNeighbors.length, 2);
  assert.equal(urbanUsesCriterion(u).status, 'confirm');
  const n = u.vacantNeighbors.find((v) => v.neighbor.properties.address === 'LOTN');
  u.former = { checked: 2, of: 2, found: [{ address: 'LOTN', lengthFt: n.lengthFt, use: '1 housing unit demolished' }] };
  assert.equal(urbanUsesCriterion(u).status, 'meets');
  assert.match(urbanUsesCriterion(u).detail, /formerly developed/);
  u.former = { checked: 2, of: 2, found: [] };
  assert.match(urbanUsesCriterion(u).detail, /2 vacant neighbours show no former building/);
});

// A city's own existing-land-use layer stands in where the county's parcel layer has no use (Fresno).
import { landUseParcels } from '../src/lib/landuse.js';
test('city existing-land-use layer: Fresno codes classify, and the site’s own record is separated from its neighbours', async () => {
  const { loadData: load } = await import('../scripts/load-data.mjs');
  const { sources } = await load();
  const lu = sources.landUseLayers.find((l) => l.id === 'fresno-city');
  const cls = (code) => landUseOf(lu, { ExistingLandUse: code, ExistingLandUseText: code })?.class;
  assert.equal(cls('cgh'), 'commercial');
  assert.equal(cls('rm'), 'residential-density');
  assert.equal(cls('rmht'), 'mobilehome-park');
  assert.equal(cls('cp'), 'parking');
  assert.equal(cls('il'), 'industrial');
  assert.equal(cls('v'), 'vacant');
  assert.equal(cls('pse'), 'public');
  assert.equal(cls('fwy'), 'unknown'); // freeways and roads are not urban uses
  const sq = (x0, y0, x1, y1, props) => ({ type: 'Feature', properties: props, geometry: { type: 'Polygon', coordinates: [[[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]] } });
  const site = sq(0, 0, 0.001, 0.001, { APN: '1', ExistingLandUse: 'cgh' });
  const east = sq(0.001, 0, 0.002, 0.001, { APN: '2', ExistingLandUse: 'rm' });
  const { site: own, neighbours } = landUseParcels(site, [east, site], [0.0005, 0.0005]);
  assert.equal(own.properties.raw.APN, '1');
  assert.deepEqual(neighbours.map((n) => n.properties.raw.APN), ['2']);
});
