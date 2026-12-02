// Starter Home Revitalization Act small-lot subdivisions (§§ 66499.41, 65852.28).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { residentialType, shraFor, unitFigures } from '../src/lib/shra.js';
import { localStandards } from '../src/lib/localstandards.js';

test('zone types: multifamily, single-family, two-family, commercial', () => {
  assert.equal(residentialType({ code: 'R3A', class: 'residential' }), 'multifamily');
  assert.equal(residentialType({ code: 'RM-1', class: 'residential' }), 'multifamily');
  assert.equal(residentialType({ code: 'RD1.5-1', class: 'residential' }), 'multifamily');
  assert.equal(residentialType({ code: 'R1-1', class: 'residential' }), 'single-family');
  assert.equal(residentialType({ code: 'RS-7', description: 'Single-Family Residential', class: 'residential' }), 'single-family');
  assert.equal(residentialType({ code: 'R2', class: 'residential' }), 'two-family');
  assert.equal(residentialType({ code: 'MU-2', class: 'mixed-residential' }), 'multifamily');
  assert.equal(residentialType({ code: 'C-2', class: 'commercial' }), 'commercial');
});

const report = (over = {}) => ({
  parcel: { lotSqFt: 8712, address: '1 Main St, Somewhere CA 90046' }, // 0.2 acres
  jurisdiction: { incorporated: true },
  zoning: { zones: [{ code: 'R3', class: 'residential' }] },
  housingElement: { compliant: true },
  builderRemedy: { defaultDensity: 30 },
  localStandards: { max: { densityDuAc: { value: 50, from: 'layer' } } },
  transitStops: { stops: [] },
  heSites: { sites: [] },
  ...over,
});
const ok = (id) => ({ id, status: 'meets', text: id, detail: 'ok' });
const ab = (over = {}) => ({
  paths: { affordable: { criteria: [ok('urban-uses'), ok('urbanized'), ...['farmland', 'wetlands', 'fire', 'hazardous', 'fault', 'flood', 'floodway', 'conservation-plan', 'habitat', 'easement'].map((x) => ok(`a6-${x}`))] } },
  site: { use: { class: 'commercial', label: 'commercial', description: 'Stores' }, recorder: 'the assessor', lihtc: [], demolitions: { apr: { rows: [] } } },
  ...over,
});

test('units: 66% of the greater of local and default density, at most 10; lots by 600 sq ft', () => {
  const u = unitFigures(report(), 0.2, 600);
  assert.equal(u.minUnits, 7); // ceil(0.66 × 50 × 0.2) = ceil(6.6)
  assert.equal(u.maxLots, 10); // min(10, 8712 / 600 = 14)
  assert.equal(u.maxUnits, 10);
  // A housing element site's projected units are the minimum instead.
  const he = unitFigures(report({ heSites: { sites: [{ total: 4, lower: 2 }] } }), 0.2, 600);
  assert.equal(he.minUnits, 4);
});

test('eligibility: a multifamily lot passes; too large to reach 66% fails; single-family needs vacancy', () => {
  assert.equal(shraFor(report(), ab()).status, 'meets');
  const big = shraFor(report({ parcel: { lotSqFt: 43560 } }), ab()); // 1 acre: needs 33 homes
  assert.equal(big.criteria.find((c) => c.id === 'min-units').status, 'fails');
  assert.equal(big.status, 'fails');
  const sf = { zoning: { zones: [{ code: 'R1', class: 'residential' }] } };
  assert.equal(shraFor(report(sf), ab()).criteria.find((c) => c.id === 'zone').status, 'fails'); // stores on it: not vacant
  assert.equal(shraFor(report(sf), ab({ site: { ...ab().site, use: { class: 'vacant', label: 'vacant' } } })).criteria.find((c) => c.id === 'zone').status, 'meets');
  assert.equal(shraFor(report(sf), ab()).units.minParcelSqFt, 1200);
  // Renter-occupied homes demolished in the past five years.
  const demo = ab({ site: { ...ab().site, demolitions: { apr: { rows: [{ tenure: 'renter', year: new Date().getFullYear() - 1, units: 2, how: 'Demolished' }] } } } });
  assert.equal(shraFor(report(), demo).criteria.find((c) => c.id === 'housing').status, 'fails');
  // Altadena ZIP codes are excluded.
  assert.equal(shraFor(report({ parcel: { lotSqFt: 8712, address: '1 Lake Ave, Altadena CA 91001' } }), ab()).status, 'fails');
  // Parking: none near a major transit stop.
  assert.equal(shraFor(report({ transitStops: { stops: [{ agency: 'Metro', distanceFt: 900 }] } }), ab()).parking.spaces, 0);
  assert.equal(shraFor(report(), undefined).criteria.find((c) => c.id === 'urban-uses').status, 'not-evaluated');
});

test('zone density from the housing element sites inventory fills a gap, labelled', () => {
  const ls = localStandards({ zones: [{ code: 'R4B', limits: [] }] }, { lotSqFt: 9353, zoneDensities: [{ zone: 'R4B', value: 45, text: 'Maximum density 45 du/ac reported for 4 sites zoned R4B' }] });
  assert.equal(ls.max.densityDuAc.value, 45);
  assert.equal(ls.max.densityDuAc.from, 'inventory');
  assert.equal(ls.lot.units, 9);
});

test('existing homes: two or more on one parcel are rental housing; a condo or single home is not decided', async () => {
  const { rentalHomes } = await import('../src/lib/shra.js');
  assert.equal(rentalHomes({ class: 'residential', description: 'Five or more apartments', units: 12 }).units, 12);
  assert.ok(rentalHomes({ class: 'residential', description: 'Five or more apartments' })); // count not recorded, but 5+
  assert.ok(rentalHomes({ class: 'residential-small', description: 'Two units', units: 2 }));
  assert.equal(rentalHomes({ class: 'residential-small', description: 'Single', units: 1 }), null);
  assert.equal(rentalHomes({ class: 'residential', description: 'Condominium', units: 1 }), null);
  const twelve = ab({ site: { ...ab().site, use: { class: 'residential', label: 'residential', description: 'Five or more apartments', units: 12 } } });
  const c = shraFor(report(), twelve).criteria.find((x) => x.id === 'housing');
  assert.equal(c.status, 'fails');
  assert.match(c.detail, /12 homes/);
  const single = ab({ site: { ...ab().site, use: { class: 'residential-small', label: 'residential', description: 'Single', units: 1 } } });
  assert.equal(shraFor(report(), single).criteria.find((x) => x.id === 'housing').status, 'confirm');
});

test('a site of several parcels: each original parcel subdivided on its own, up to 10 homes each', () => {
  // Four parcels of 10,000 sq ft (0.23 acres each, 0.92 together) zoned for 50 du/ac.
  const site = ['1', '2', '3', '4'].map((n, i) => ({ pointIndex: i, apn: `5000-00${n}`, address: `${n}0 Main St`, lotSqFt: 10000 }));
  const r = report({ parcel: { lotSqFt: 40000, address: '10 Main St, Somewhere CA 90046', site } });
  const parts = site.map((p) => ({ apn: p.apn, use: { class: 'commercial', label: 'commercial', description: 'Stores' } }));
  const x = shraFor(r, ab({ site: { ...ab().site, parts } }));
  // Merged, the site needs ceil(0.66 × 50 × 0.918) = 31 homes, more than 10: it cannot use the SHRA.
  assert.equal(x.one.homes, 0);
  // Separately, each needs ceil(0.66 × 50 × 0.2296) = 8 and allows 10, on lots of at least 600 sq ft.
  assert.deepEqual(x.parts.map((p) => [p.minUnits, p.homes, p.far, p.floorAreaSqFt]), Array(4).fill([8, 10, 1.25, 12500]));
  assert.equal(x.plan.mode, 'each');
  assert.equal(x.plan.homes, 40);
  assert.equal(x.plan.floorAreaSqFt, 50000);
  assert.equal(x.criteria.find((c) => c.id === 'min-units').status, 'meets');
  assert.equal(x.status, 'meets');

  // Two houses on two of the parcels are not two homes on one parcel; four on one parcel are rental housing.
  const homes = parts.map((p, i) => (i === 0 ? { ...p, use: { class: 'residential', description: 'Four units', units: 4 } } : i === 1 ? { ...p, use: { class: 'residential-small', description: 'Single family residence', units: 1 } } : p));
  const y = shraFor(r, ab({ site: { ...ab().site, use: { class: 'residential-small', units: 5, description: 'Four units; Single family residence' }, parts: homes } }));
  assert.equal(y.criteria.find((c) => c.id === 'housing').status, 'confirm'); // the other parcels can go ahead
  assert.deepEqual(y.parts.map((p) => p.homes), [0, 10, 10, 10]);
  assert.equal(y.plan.homes, 30);
});

test('zoning test: the code’s use table decides before the zone’s name', () => {
  const named = report({ zoning: { zones: [{ code: 'XYZ-1', class: 'other' }] } });
  assert.equal(shraFor(named, ab()).criteria.find((c) => c.id === 'zone').status, 'confirm'); // the name says nothing
  const table = (allowed) => report({ zoning: { zones: [{ code: 'XYZ-1', class: 'other' }] }, localStandards: { ...report().localStandards, zones: [{ code: 'XYZ-1', multifamily: { allowed, text: `Multi-Family Housing ${allowed}`, cite: 'Table 9', source: { name: 'Code', url: 'https://example.org' } } }] } });
  const yes = shraFor(table('permitted'), ab()).criteria.find((c) => c.id === 'zone');
  assert.equal(yes.status, 'meets');
  assert.match(yes.detail, /Table 9/);
  assert.equal(shraFor(table('conditional'), ab()).criteria.find((c) => c.id === 'zone').status, 'confirm');
  assert.equal(shraFor(table('no'), ab()).criteria.find((c) => c.id === 'zone').status, 'fails');
  assert.equal(shraFor(table('limited'), ab()).criteria.find((c) => c.id === 'zone').status, 'confirm');
  assert.doesNotMatch(shraFor(table('limited'), ab()).criteria.find((c) => c.id === 'zone').detail, /which allows multifamily homes/);
});
