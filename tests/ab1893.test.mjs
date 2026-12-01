// Housing element compliance (HCD) and the builder's remedy (Gov. Code § 65589.5, AB 1893).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadData } from '../scripts/load-data.mjs';
import { hcdJurisdictionName, interpretCompliance, densityFromLimit, builderRemedyFor, opportunityTest } from '../src/lib/ab1893.js';
import { ab1893Card, ab1893TabBadge, housingElementLine } from '../src/ui/report.js';

const data = await loadData();
const text = await readFile(new URL('../data/statute/GOV-65589.5.txt', import.meta.url), 'utf8');
const defaults = data.hcdDefaults;

test('the figures the builder’s remedy uses match the statute text', () => {
  assert.match(text, /“Builder’s remedy project” means/);
  assert.match(text, /\(I\)Fifty percent greater than the minimum density deemed appropriate to accommodate housing for that jurisdiction as specified in subparagraph \(B\) of paragraph \(3\) of subdivision \(c\) of Section 65583\.2/);
  assert.match(text, /\(II\)Three times the density allowed by the general plan, zoning ordinance, or state law, whichever is greater/);
  assert.match(text, /the greatest allowable density shall be 35 units per acre more than the amount allowable pursuant to clause \(i\)/);
  assert.match(text, /One-half mile of a major transit stop/);
  assert.match(text, /high or highest resource census tract/);
  const pcts = [...text.matchAll(/at least (\d+) percent of the total units/g)].map((m) => Number(m[1]));
  assert.deepEqual(pcts.slice(0, 3), [7, 10, 13]);
  assert.match(text, /10 or fewer total units[^.]*smaller than one acre[^.]*minimum density of 10 units per acre/);
  assert.match(text, /shall not be applied to require housing for mixed-income households to dedicate more than 20 percent/);
  assert.match(text, /shall receive two incentives or concessions in addition to those/);
  assert.match(text, /one-half of the minimum density deemed {1,2}appropriate/);
  assert.match(data.sources.housingElement.compliance.api, /^https:\/\/data\.ca\.gov\/api\/3\/action\/datastore_search$/);
});

test('every city in HCD’s list has a default density; the table matches HCD’s memo classes', () => {
  const j = defaults.jurisdictions;
  assert.equal(Object.keys(j).length, 540); // 482 cities + 57 counties + San Francisco
  for (const [n, v] of Object.entries(j)) assert.ok([10, 15, 20, 30].includes(v.density), n);
  // Spot checks against Appendix 1 of HCD's memo of March 21, 2022.
  const expect = { ALAMEDA: 30, ALBANY: 20, BIGGS: 20, BISHOP: 15, 'INYO COUNTY': 10, CLOVIS: 30, 'MARIN COUNTY': 20, 'LOS ANGELES COUNTY': 30, EUREKA: 15, CARMEL: 20, VENTURA: 30, 'SAN FRANCISCO': 30 };
  for (const [n, d] of Object.entries(expect)) assert.equal(j[n]?.density, d, n);
});

test('CDT city and county names map to HCD’s spelling', () => {
  assert.equal(hcdJurisdictionName({ cityName: 'Berkeley' }), 'BERKELEY');
  assert.equal(hcdJurisdictionName({ cityName: 'Carmel-by-the-Sea' }), 'CARMEL');
  assert.equal(hcdJurisdictionName({ cityName: 'La Cañada Flintridge' }), 'LA CANADA FLINTRIDGE');
  assert.equal(hcdJurisdictionName({ cityName: 'St. Helena' }), 'SAINT HELENA');
  assert.equal(hcdJurisdictionName({ cityName: 'California' }), 'CALIFORNIA CITY');
  assert.equal(hcdJurisdictionName({ cityName: null, countyName: 'Monterey County' }), 'MONTEREY COUNTY');
  assert.equal(hcdJurisdictionName({ cityName: null, countyName: 'San Francisco County' }), 'SAN FRANCISCO');
  for (const c of data.sources.counties) {
    if (c.id === 'san-francisco') continue;
    assert.ok(defaults.jurisdictions[hcdJurisdictionName({ countyName: c.name })], c.name);
  }
});

test('HCD statuses: In and Conditional are compliant; Out and Enforcement Out are not', () => {
  const row = (s) => ({ Jurisdiction: 'X', 'Compliance Status': s, 'Reviewed Date': '2024-10-18T00:00:00.000' });
  assert.equal(interpretCompliance(row('In')).compliant, true);
  assert.equal(interpretCompliance(row('Conditional')).compliant, true);
  assert.equal(interpretCompliance(row('Out')).compliant, false);
  assert.equal(interpretCompliance(row('Enforcement Out')).compliant, false);
  assert.equal(interpretCompliance(row('Something new')).compliant, null);
  assert.equal(interpretCompliance(row('In')).reviewed, '2024-10-18');
});

test('zoning densities are read only when they are stated per acre', () => {
  assert.equal(densityFromLimit({ label: 'Density', value: 'up to 30 units per acre' }), 30);
  assert.equal(densityFromLimit({ label: 'Density', value: '20–35 units per acre' }), 35);
  assert.equal(densityFromLimit({ label: 'Density', value: '3' }), null);
  assert.equal(densityFromLimit({ label: 'Lot area per unit', value: '1,452 sq ft' }), 30);
  assert.equal(densityFromLimit({ label: 'Maximum density (housing element site)', value: '55' }), 55);
  assert.equal(densityFromLimit({ label: 'Maximum height', value: '35 ft' }), null);
});

const he = (raw, compliant, name = 'TURLOCK') => ({ name, raw, compliant, label: raw, reviewed: '2026-10-26', reviewStatus: 'Out', recordType: 'Adopted', cycle: '6th Cycle', source: data.sources.housingElement.compliance });
const base = (over = {}) => ({
  jurisdiction: { name: 'Turlock', incorporated: true },
  parcel: { lotSqFt: 43560 },
  regime: { regime: 'not-applicable' },
  zones: [],
  sb79Applies: false,
  zoning: { zones: [{ code: 'RM', limits: [{ label: 'Density', value: 'up to 15 units per acre', from: 'name' }] }] },
  ...over,
});

test('out of compliance: the cap is the greatest of 1.5 × default and 3 × zoning; +35 shown as conditional', () => {
  const r = base({ housingElement: he('Out', false) });
  const b = builderRemedyFor(r, defaults);
  assert.equal(b.status, 'out');
  assert.equal(b.defaultDensity, 20);
  assert.equal(b.density.candidates.find((c) => c.id === 'default').value, 30);
  assert.equal(b.density.candidates.find((c) => c.id === 'zoning').value, 45);
  assert.equal(b.density.cap, 45);
  assert.equal(b.density.bump.status, 'unknown');
  assert.equal(b.density.capIfBump, 80);
  assert.equal(b.lot.units, 45);
  assert.equal(b.lot.underOneAcre, false);
  r.builderRemedy = b;
  const html = ab1893Card(r);
  assert.match(html, /Builder’s remedy available/);
  assert.match(html, /45 du\/ac/);
  assert.match(html, /45 units/);
  assert.match(ab1893TabBadge(r), /Builder’s remedy/);
});

test('in an SB 79 TOD zone the +35 du/ac applies; SB 79 density is shown separately, not folded into the cap', () => {
  const r = base({
    housingElement: he('Enforcement Out', false, 'BRISBANE'),
    zones: [{ tier: 1, band: 'quarter' }],
    sb79Applies: true,
    regime: { regime: 'statute' },
    standards: { max: { densityDuAc: { value: 120 } } },
    zoning: { zones: [] },
    parcel: { lotSqFt: 10000 },
  });
  const b = builderRemedyFor(r, defaults);
  assert.equal(b.density.bump.status, 'yes');
  assert.equal(b.density.cap, 30 + 35);
  assert.equal(b.density.capWithState, 360 + 35);
  assert.equal(b.density.lowerBoundOnly, true);
  assert.equal(b.lot.underOneAcre, true);
});

test('in compliance: no builder’s remedy; the tab explains what the HAA still gives', () => {
  const r = base({ housingElement: he('Conditional', true, 'BERKELEY') });
  r.builderRemedy = builderRemedyFor(r, defaults);
  assert.equal(r.builderRemedy.status, 'compliant');
  const html = ab1893Card(r);
  assert.match(html, /Not available now/);
  assert.match(html, /What .* must approve on this parcel/);
  assert.match(html, /65589\.5\(d\)\(1\)–\(5\)/);
  assert.match(html, /conditional/);
  assert.match(html, /65589\.5\(j\)/);
  assert.match(ab1893TabBadge(r), /Element compliant/);
  assert.match(housingElementLine(r.housingElement), /Conditional|In compliance/);
});

test('HCD unreachable: status unknown, never a guess', () => {
  const r = base({ housingElement: { name: 'TURLOCK', error: 'HCD’s compliance report did not respond (timeout).', source: data.sources.housingElement.compliance } });
  r.builderRemedy = builderRemedyFor(r, defaults);
  assert.equal(r.builderRemedy.status, 'unknown');
  assert.match(ab1893Card(r), /could not be read/);
  assert.match(housingElementLine(r.housingElement), /Unknown/);
});

const opportunity = await data.loadOpportunity();

test('Opportunity Map table: 2026 edition, tracts and rural block groups, matches CTCAC’s tool', () => {
  assert.equal(opportunity.source.edition, 2026);
  assert.match(opportunity.source.file, /^https:\/\/www\.treasurer\.ca\.gov\//);
  assert.ok(Object.keys(opportunity.tracts).length > 7000);
  assert.ok(Object.keys(opportunity.blockGroups).length > 3000);
  assert.equal(opportunity.tracts['06077003111'], 3); // San Joaquin, shown as High Resource in the 2026 mapping tool
  assert.equal(opportunity.tracts['06001400100'], 4); // Alameda: Highest Resource in CTCAC's summary file
  for (const k of Object.keys(opportunity.tracts)) assert.match(k, /^06\d{9}$/);
  for (const k of Object.keys(opportunity.blockGroups)) assert.match(k, /^06\d{10}$/);
});

test('high-resource test: a high tract decides yes; a rural high block group is flagged; low/moderate is no', () => {
  const src = { edition: 2026 };
  const yes = opportunityTest({ source: src, areas: [{ level: 'tract', geoid: '06001422902', code: 3, category: 'High Resource' }] });
  assert.equal(yes.status, 'yes');
  const rural = opportunityTest({ source: src, areas: [{ level: 'block group', geoid: '060090003013', code: 4, category: 'Highest Resource' }] });
  assert.equal(rural.status, 'confirm');
  const no = opportunityTest({ source: src, areas: [{ level: 'tract', geoid: '06099003904', code: 2, category: 'Moderate Resource' }] });
  assert.equal(no.status, 'no');
  assert.equal(opportunityTest(null).status, 'unknown');
  assert.equal(opportunityTest({ error: 'x' }).status, 'unknown');
});

test('a high-resource tract adds 35 du/ac even outside any TOD zone', () => {
  const r = base({ housingElement: he('Out', false), opportunity: { source: { edition: 2026 }, areas: [{ level: 'tract', geoid: '06099000100', code: 4, category: 'Highest Resource' }] } });
  const b = builderRemedyFor(r, defaults);
  assert.equal(b.density.bump.status, 'yes');
  assert.equal(b.density.cap, 45 + 35);
  assert.equal(b.lot.units, 80);
  r.builderRemedy = b;
  assert.match(ab1893Card(r), /Highest Resource/);
});

import { transitTest, vmtTest } from '../src/lib/ab1893.js';

test('major transit stops: Caltrans layer filtered to existing stops, per § 21064.3 as amended', async () => {
  const t = await readFile(new URL('../data/statute/PRC-21064.3.txt', import.meta.url), 'utf8');
  assert.match(t, /intersection of two or more major bus routes with a frequency of service interval of 20 minutes or less/);
  assert.doesNotMatch(t, /regional transportation plan/i); // planned stops no longer count
  const c = data.sources.housingElement.majorTransitStops;
  assert.match(c.where, /major_stop%/);
  assert.match(c.where, /<> 'mpo_rtp_planned_major_stop'/);
  const near = transitTest({ zones: [], transitStops: { source: c, stops: [{ agency: 'City of Fresno', type: 'major_stop_bus', distanceFt: 249 }, { type: 'major_stop_rail', distanceFt: 900 }] } });
  assert.equal(near.status, 'yes');
  assert.match(near.text, /249 ft away, an intersection of frequent bus routes \(City of Fresno\), and 1 more/);
  assert.equal(transitTest({ zones: [], transitStops: { source: c, stops: [] } }).status, 'no');
  assert.equal(transitTest({ zones: [{ tier: 1 }], transitStops: null }).status, 'yes');
  assert.equal(transitTest({ zones: [], transitStops: { error: 'timeout' } }).status, 'unknown');
});

test('very low vehicle travel area: 85% of regional VMT per capita, urban areas only; statute wording', async () => {
  const t = await readFile(new URL('../data/statute/GOV-65589.5.1.txt', import.meta.url), 'utf8');
  assert.match(t, /below 85 percent of either regional vehicle miles traveled per capita or city vehicle miles traveled per capita/);
  assert.match(t, /“area” may include a travel analysis zone, hexagon, or grid/);
  const [la, mtc, sacog] = ['la-city', 'mtc', 'sacog'].map((id) => data.sources.housingElement.vmtAreas.find((x) => x.id === id));
  assert.equal(vmtTest({ config: sacog, urban: true, areas: [{ id: 'DF-140', ratio: 0.7, qualifies: true }] }).status, 'yes');
  const above = vmtTest({ config: mtc, urban: true, areas: [{ id: 208, ratio: 1.16, qualifies: false }] });
  assert.equal(above.status, 'unknown'); // the city-average comparison is not checked
  assert.match(above.text, /116%/);
  assert.equal(vmtTest({ config: sacog, urban: false, areas: [{ id: 'X', ratio: 0.5, qualifies: true }] }).status, 'no');
  assert.equal(vmtTest({ config: la, urban: true, areas: [] }).status, 'no');
  assert.equal(vmtTest({ config: la, urban: true, areas: [{ id: '20411100', qualifies: true }] }).status, 'yes');
  assert.equal(vmtTest(null).status, 'unknown');
  // Each MPO layer covers only its own counties, and every county id exists.
  const ids = new Set(data.sources.counties.map((c) => c.id));
  for (const v of data.sources.housingElement.vmtAreas) for (const c of v.counties || []) assert.ok(ids.has(c) || c === 'butte', `${v.id}: ${c}`); // Butte parcels not covered yet
});

test('any one of the three tests adds 35 du/ac', () => {
  const r = base({ housingElement: he('Out', false), transitStops: { stops: [{ type: 'major_stop_rail', distanceFt: 0 }] } });
  const b = builderRemedyFor(r, defaults);
  assert.equal(b.density.bump.status, 'yes');
  assert.equal(b.density.cap, 45 + 35);
  assert.deepEqual(b.density.bump.tests.map((x) => x.id), ['transit', 'vmt', 'opportunity']);
});

test('VMT layers with a regional average on each row, a city average, or both comparisons', () => {
  const cfg = (id) => data.sources.housingElement.vmtAreas.find((x) => x.id === id);
  // SBCTA: city comparison only (SBCTA is not the MPO), so above 85% of the city stays undecided.
  const sb = cfg('sbcta');
  const yes = vmtTest({ config: sb, urban: true, areas: [{ id: 1, city: 'Ontario', ratio: null, cityRatio: 0.81, qualifies: true }] });
  assert.equal(yes.status, 'yes');
  assert.match(yes.text, /81% of Ontario’s average VMT per capita/);
  const notYet = vmtTest({ config: sb, urban: true, areas: [{ id: 2, city: 'Redlands', ratio: null, cityRatio: 0.92, qualifies: false }] });
  assert.equal(notYet.status, 'unknown');
  assert.match(notYet.text, /92% of Redlands’s average/);
  assert.match(notYet.text, /SCAG region/);
  // A layer giving both comparisons decides "no" when neither is below 85%.
  const both = { ...cfg('fresno-cog'), cityField: 'x' };
  assert.equal(vmtTest({ config: both, urban: true, areas: [{ id: 3, ratio: 1.1, cityRatio: 0.95, qualifies: false }] }).status, 'no');
  // Every configured layer names its source and its year; third-party hosts say so.
  for (const v of data.sources.housingElement.vmtAreas) {
    assert.ok(v.name && v.title && (v.url || v.webmap) && (v.year || v.kind === 'flag'), v.id);
  }
  assert.match(cfg('mcag').publisherNote, /Third-party host/);
  assert.match(cfg('fresno-cog').publisherNote, /LSA/);
});

test('statewide fallback: MPO-sourced rows decide; Caltrans-model rows are flagged, never decided', () => {
  const fb = { ...data.sources.housingElement.vmtStatewide, kind: 'statewide' };
  const scag = { id: 32955100, region: 'the SCAG region', mpo: 'SCAG', ratio: 0.66, regionalAvg: 20.8, qualifies: true, source: 'SCAG', caltransModel: false, year: '2021' };
  const yes = vmtTest({ config: fb, urban: true, areas: [scag] });
  assert.equal(yes.status, 'yes');
  assert.match(yes.text, /66% of the regional average VMT per capita for the SCAG region/);
  assert.match(yes.text, /SCAG’s 2021 data/);
  assert.match(yes.text, /Rincon Consultants/);
  const model = { id: 132, region: 'Shasta Regional Transportation Agency', ratio: 0.22, regionalAvg: 18.8, qualifies: true, caltransModel: true, year: '2020' };
  const flagged = vmtTest({ config: fb, urban: true, areas: [model] });
  assert.equal(flagged.status, 'confirm');
  assert.match(flagged.text, /Caltrans statewide travel model \(2020\)/);
  assert.match(flagged.text, /Not decided/);
  // Nothing listed: at or above the regional average, or no residents; still undecided (city comparison unchecked).
  assert.equal(vmtTest({ config: fb, urban: true, areas: [] }).status, 'unknown');
  // SBCTA city comparison + SCAG regional comparison from the compilation: both "no" decides "no".
  const sb = data.sources.housingElement.vmtAreas.find((x) => x.id === 'sbcta');
  const both = vmtTest({ config: sb, urban: true, areas: [{ id: 1, city: 'Redlands', ratio: null, cityRatio: 0.92, qualifies: false }], statewide: { areas: [{ ...scag, ratio: 0.87, qualifies: false }] }, statewideConfig: fb });
  assert.equal(both.status, 'no');
  assert.match(both.text, /92% of Redlands’s average/);
  assert.match(both.text, /87% of the average for the SCAG region/);
  // A Caltrans-model "yes" does not count toward the +35 du/ac.
  const r = base({ housingElement: he('Out', false), vmt: { config: fb, urban: true, areas: [model] } });
  const b = builderRemedyFor(r, defaults);
  assert.equal(b.density.bump.tests.find((x) => x.id === 'vmt').status, 'confirm');
  assert.notEqual(b.density.bump.status, 'yes');
});

test('housing element sites inventory: density (III) and the lower/moderate-income site protection', () => {
  const inv = (sites) => ({ source: data.sources.housingElement.sitesInventory, sites });
  const site = { table: 'A', jurisdiction: 'TURLOCK', apn: '1', minDensity: 20, maxDensity: 30, lower: 12, moderate: 0, above: 3, total: 15 };
  const r = base({ housingElement: he('Out', false), heSites: inv([site]) });
  const b = builderRemedyFor(r, defaults);
  const c = b.density.candidates.find((x) => x.id === 'housing-element');
  assert.equal(c.value, 30);
  assert.match(c.basis, /housing element sites inventory, TURLOCK/);
  const comp = base({ housingElement: he('In', true, 'BERKELEY'), heSites: inv([site]) });
  comp.builderRemedy = builderRemedyFor(comp, defaults);
  assert.match(ab1893Card(comp), /This parcel is a housing element site/);
  assert.match(ab1893Card(comp), /12 lower-income/);
  const none = base({ housingElement: he('In', true, 'BERKELEY'), heSites: inv([]) });
  none.builderRemedy = builderRemedyFor(none, defaults);
  assert.match(ab1893Card(none), /Not a housing element site/);
  const zero = base({ housingElement: he('In', true, 'BERKELEY'), heSites: inv([{ ...site, lower: 0, above: 0 }]) });
  zero.builderRemedy = builderRemedyFor(zero, defaults);
  assert.match(ab1893Card(zero), /no units counted/);
});
