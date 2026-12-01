// City records: local historic registers (with OHP status codes and per-feature rules) and plan areas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { ohpStatus, ruleHit, cityRecordsFor, titled } from '../src/lib/localrecords.js';
import { historicCriterion, planCriterion } from '../src/lib/ab2011.js';

const sources = JSON.parse(await readFile(new URL('../data/sources.json', import.meta.url), 'utf8'));

test('OHP status codes: which are on the California Register', () => {
  assert.equal(ohpStatus('1S').register, 'state'); // National Register → California Register
  assert.equal(ohpStatus('1CD').register, 'state');
  assert.equal(ohpStatus('2S2').register, 'state'); // formally determined eligible → listed, § 5024.1(d)(1)
  assert.match(ohpStatus('2D2').text, /contributor to a historic district/);
  assert.equal(ohpStatus('2CS').register, null); // eligible for the California Register only
  assert.equal(ohpStatus('2CS').eligible, true);
  assert.equal(ohpStatus('3S').register, null);
  assert.equal(ohpStatus('5S1').register, 'local');
  assert.equal(ohpStatus('6Y').register, null);
  assert.equal(ohpStatus('').register, null);
});

test('per-feature rules: San José inventory flags and Fresno listing status', () => {
  const sj = cityRecordsFor(sources, 'San José').registers.find((r) => r.id === 'sj-hri').rules;
  assert.equal(ruleHit(sj, { CLS: 1, CS: 0 }).register, 'local');
  assert.equal(ruleHit(sj, { CLS: 0, NRS: 1 }).register, 'state');
  const sm = ruleHit(sj, { CLS: 0, SM: 1 });
  assert.equal(sm.register, null);
  assert.equal(sm.eligible, true);
  assert.equal(ruleHit(sj, { CLS: 0, SM: 0, IS_: 0 }), null);
  const fr = cityRecordsFor(sources, 'Fresno').registers.find((r) => r.id === 'fresno-hr').rules;
  assert.equal(ruleHit(fr, { Local_Reg_Hist_District_Stat: 'Contributor' }).register, 'local');
  assert.equal(ruleHit(fr, { Local_Reg_Indiv_Listing_Stat: 'Individually Listed', Potentially_Eligible: 'Demolished' }), null);
  assert.equal(ruleHit(fr, { Local_Reg_Indiv_Listing_Stat: 'Undetermined' }), null);
});

test('records config: city by name, county for unincorporated land', () => {
  assert.equal(cityRecordsFor(sources, 'Los Angeles').city, 'Los Angeles');
  assert.equal(cityRecordsFor(sources, null, 'sonoma').name, 'Sonoma County');
  assert.equal(cityRecordsFor(sources, 'Petaluma', 'sonoma'), null); // a city's own records, not the county's
  assert.equal(titled('WARNER CENTER'), 'Warner Center');
  assert.equal(titled('Arden Road'), 'Arden Road');
});

test('historic criterion: local register entries and districts', () => {
  const layers = [{ name: 'Local landmarks', url: 'https://x/0' }];
  const listed = historicCriterion(null, { properties: [], districts: [] }, { city: 'Fresno', layers, errors: [], hits: [{ register: 'local', district: false, name: 'A House', status: 'individually listed in Fresno’s Local Register', place: '1 Main St' }] });
  assert.equal(listed.status, 'confirm');
  assert.match(listed.detail, /A House \(1 Main St\), individually listed/);
  assert.equal(listed.links[0].url, 'https://x/0');
  const contributor = historicCriterion(null, null, { city: 'Fresno', layers, errors: [], hits: [
    { register: 'local', district: false, name: 'B House', status: 'a contributor to a district' },
    { register: 'local', district: true, name: 'the X Historic District' }] });
  assert.doesNotMatch(contributor.detail, /whether this one contributes/);
  const inDistrict = historicCriterion(null, null, { city: 'Oakland', layers, errors: [], hits: [{ register: 'local', district: true, name: 'the Y API' }] });
  assert.match(inDistrict.detail, /whether this one contributes/);
  const eligibleOnly = historicCriterion({ site: { class: 'commercial', label: 'commercial' }, recorder: 'the assessor' }, { properties: [], districts: [] }, { city: 'San José', layers, errors: [], hits: [{ register: null, eligible: true, name: 'C Bldg', status: 'a Structure of Merit' }] });
  assert.equal(eligibleOnly.status, 'none-mapped');
  assert.match(eligibleOnly.detail, /not a register listing/);
});

test('neighborhood plan criterion (§ 65912.101(t))', () => {
  const layers = [{ kind: 'specific plan', name: 'SP layer', url: 'https://x/1' }];
  assert.equal(planCriterion(null).status, 'confirm');
  assert.equal(planCriterion({ city: 'LA', layers, plans: [], errors: [], complete: true }).status, 'meets');
  assert.equal(planCriterion({ city: 'Fresno', layers, plans: [], errors: [] }).status, 'none-mapped');
  assert.equal(planCriterion({ city: 'X', layers, plans: [{ name: 'Old Plan', kind: 'specific plan', adopted: 1968 }], errors: [] }).status, 'meets'); // > 25 years
  assert.equal(planCriterion({ city: 'X', layers, plans: [{ name: 'New Plan', kind: 'specific plan', adopted: 2025 }], errors: [] }).status, 'meets'); // after 2023
  assert.equal(planCriterion({ city: 'X', layers, plans: [{ name: 'Central City Specific Plan', kind: 'specific plan', adopted: 2018 }], errors: [] }).status, 'confirm');
  assert.equal(planCriterion({ city: 'X', layers, plans: [{ name: 'P', kind: 'specific plan', adopted: null }], errors: [] }).status, 'confirm');
});
