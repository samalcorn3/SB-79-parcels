// Counties outside SB 79 (not urban transit counties): AB 2011, site exclusions and local
// zoning run; the SB 79 zone and standards queries do not.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadData } from '../scripts/load-data.mjs';
import { sb79Applies, sb79NotApplicable, outOfCoverageMessage, matchCounty } from '../src/lib/lookup.js';
import { renderReport } from '../src/ui/report.js';
import { summarizeInstruments } from '../src/lib/policy.js';

const data = await loadData();
const { sources, standards } = data;
const mpoIds = new Set(sources.mpos.map((m) => m.id));
const noMpo = sources.counties.filter((c) => !c.mpo);

test('every county either has an MPO SB 79 map or is marked not-applicable', () => {
  const ids = new Set();
  for (const c of sources.counties) {
    assert.ok(!ids.has(c.id), `${c.id}: duplicate county`);
    ids.add(c.id);
    if (c.mpo) {
      assert.ok(mpoIds.has(c.mpo), `${c.id}: unknown MPO ${c.mpo}`);
      assert.ok(['in-effect', 'pending'].includes(c.sb79Status), `${c.id}: sb79Status`);
    } else {
      assert.equal(c.sb79Status, 'not-applicable', `${c.id}: a county with no MPO map must be not-applicable`);
    }
    assert.match(c.parcels.url, /^https:\/\//, `${c.id}: parcel url`);
    assert.ok(c.parcels.fields.apn, `${c.id}: parcel APN field`);
    assert.ok(Array.isArray(c.parcels.fields.address), `${c.id}: address fields list`);
    assert.ok(c.match.length && c.match.every((m) => typeof m === 'string'), `${c.id}: match names`);
    assert.equal(matchCounty(sources, c.match[0]), c, `${c.id}: matched by its own name`);
  }
  assert.ok(noMpo.length > 0, 'at least one county outside SB 79');
});

test('the seven urban transit counties are the ones HCD names; SB 79 applies only there (and Orange, pending)', () => {
  const inEffect = sources.counties.filter((c) => c.sb79Status === 'in-effect').map((c) => c.id).sort();
  assert.deepEqual(inEffect, ['alameda', 'los-angeles', 'sacramento', 'san-diego', 'san-francisco', 'san-mateo', 'santa-clara']);
  const a = sources.sb79Applicability;
  assert.match(a.note, /more than 15 passenger rail stations/);
  assert.match(a.note, /65912\.156\(q\)/);
  for (const n of ['Alameda', 'Los Angeles', 'Sacramento', 'San Francisco', 'San Mateo', 'Santa Clara', 'San Diego']) assert.match(a.note, new RegExp(n));
  assert.match(a.source.url, /^https:\/\/www\.hcd\.ca\.gov\//, 'cites HCD’s own advisory');
});

test('sb79Applies: only counties with an MPO map that is not marked not-applicable', () => {
  assert.equal(sb79Applies(sources.counties.find((c) => c.id === 'los-angeles')), true);
  assert.equal(sb79Applies(sources.counties.find((c) => c.id === 'orange')), true); // pending: zones appear once SCAG maps them
  for (const c of noMpo) assert.equal(sb79Applies(c), false, c.id);
  assert.equal(sb79Applies({ mpo: 'scag', sb79Status: 'not-applicable' }), false);
  assert.equal(sb79Applies(null), false);
});

test('a county outside coverage is named, and the covered counties are listed', () => {
  const m = outOfCoverageMessage(sources, 'Modoc');
  assert.match(m, /^Modoc County is not covered yet/);
  assert.match(m, /Los Angeles/);
  assert.match(outOfCoverageMessage(sources, 'Modoc County'), /^Modoc County is not/);
  assert.match(outOfCoverageMessage(sources, null), /^This location/);
});

/** A finished report for a parcel in a county with no SB 79 map, as reportForPoint builds it. */
function report(county) {
  const regime = sb79NotApplicable(sources, county);
  return {
    ok: true,
    generatedAt: '2026-11-29T00:00:00Z',
    input: { lon: -122.7, lat: 38.4 },
    county: { id: county.id, name: county.name, sb79Status: county.sb79Status },
    sb79Applies: false,
    mpo: null,
    parcel: { apn: '009-191-021', address: '100 SANTA ROSA AVE', lotSqFt: 20000, publisher: county.parcels.publisher, sourceUrl: county.parcels.url, stale: false, sourceNotes: [] },
    jurisdiction: { name: 'Santa Rosa', population: null, incorporated: true },
    zones: [],
    zonesRemovedByPopulation: [],
    nearbyStops: [],
    fire: null,
    regime,
    instrumentSummary: summarizeInstruments(regime),
    standards: null,
    zoning: { status: 'not-evaluated', reason: 'No zoning layer.', code: null },
    provisions: standards.provisions,
    registryReviewed: '2026-11-01',
    errors: [],
  };
}

test('the SB 79 tab says SB 79 does not apply and shows no TOD zone, standards or instruments', () => {
  const html = renderReport(report(noMpo[0]), { standardsDoc: standards });
  assert.match(html, /SB 79 does not apply in this county/);
  assert.match(html, /Does not apply in this county/); // tab subtitle
  assert.match(html, /hcd\.ca\.gov/);
  assert.doesNotMatch(html, /<h2>TOD zone<\/h2>/);
  assert.doesNotMatch(html, /Height · Density · FAR/);
  assert.doesNotMatch(html, /Local instruments &amp; HCD review/);
  assert.match(html, /data-law="ab2011"/, 'the AB 2011 tab is still there');
  assert.match(html, /ab2011-slot/, 'AB 2011 still runs');
});

test('a county with an MPO map still renders the full SB 79 tab', () => {
  const la = sources.counties.find((c) => c.id === 'los-angeles');
  const mpo = sources.mpos.find((m) => m.id === la.mpo);
  const r = { ...report(la), sb79Applies: true, mpo: { id: mpo.id, name: mpo.name, mapPage: mpo.mapPage, draft: false, notes: [] }, regime: { regime: 'not-in-zone', headline: 'Not in an SB 79 TOD zone', detail: '', instruments: [], notes: [] } };
  r.instrumentSummary = summarizeInstruments(r.regime);
  const html = renderReport(r, { standardsDoc: standards });
  assert.match(html, /<h2>TOD zone<\/h2>/);
  assert.match(html, /Local instruments &amp; HCD review/);
});

test('zoning in the new counties: each file serves the right place; Fresno County reads only its own features', async () => {
  const { pickZoningSource, loadZoningSource } = await import('../src/lib/zoning.js');
  const z = data.zoning;
  assert.equal(pickZoningSource(z, { countyId: 'fresno', cityName: 'Fresno' })?.id, 'fresno-city');
  assert.equal(pickZoningSource(z, { countyId: 'fresno', cityName: null })?.id, 'fresno-county');
  assert.equal(pickZoningSource(z, { countyId: 'kern', cityName: null })?.id, 'kern-county');
  assert.equal(pickZoningSource(z, { countyId: 'stanislaus', cityName: null })?.id, 'stanislaus-county');
  assert.equal(pickZoningSource(z, { countyId: 'solano', cityName: 'Vacaville' })?.id, 'vacaville');
  const fc = await loadZoningSource(z, 'fresno-county');
  assert.equal(fc.where, "AGENCY_CODE = 'CY'", 'the regional layer also holds the City of Fresno and Clovis');
  const countyIds = new Set(sources.counties.map((c) => c.id));
  for (const id of ['fresno-county', 'kern-county', 'stanislaus-county', 'solano-county']) {
    assert.ok(countyIds.has((await loadZoningSource(z, id)).unincorporatedOf), `${id}: county exists`);
  }
});
