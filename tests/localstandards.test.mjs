// Local base zoning as numbers, and the comparison table's highlighting.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { measureOf, localStandards, lotFigures } from '../src/lib/localstandards.js';
import { compareColumns, bestCells, compareCard } from '../src/ui/compare.js';

test('published limits are read as numbers, prose is not', () => {
  assert.deepEqual(measureOf('Maximum height', '33 feet, see Zoning Code for additional policies'), { key: 'heightFt', value: 33 });
  assert.deepEqual(measureOf('Maximum floor area ratio', 'Commercial projects: 1.00 FAR, Mixed use projects: 1.50 FAR, Floor Area Ratio devoted to Commercial use shall be a minimum of 0.35'), { key: 'far', value: 1.5 });
  assert.deepEqual(measureOf('Maximum dwellings per lot', 'One dwelling unit per 1,800 square feet of net lot area'), { key: 'lotAreaPerUnit', value: 1800 });
  assert.deepEqual(measureOf('Maximum dwellings per net lot area', '24 units per acre'), { key: 'densityDuAc', value: 24 });
  assert.deepEqual(measureOf('Density', '20.1-30 du/ac'), { key: 'densityDuAc', value: 30 });
  assert.deepEqual(measureOf('Maximum lot coverage', '0.6'), { key: 'lotCoveragePct', value: 60 });
  assert.deepEqual(measureOf('Front setback', '0 feet'), { key: 'frontSetbackFt', value: 0 });
  assert.equal(measureOf('Maximum height', 'See zoning code for height limits in each district'), null);
  assert.equal(measureOf('Height designator', 'G'), null);
  assert.equal(measureOf('Minimum density (housing element site)', '20'), null);
});

const zoning = (limits) => ({ zones: [{ code: 'MU', limits }] });

test('lot figures: units from density or lot area per unit; floor area from FAR', () => {
  const ls = localStandards(zoning([{ label: 'Lot area per unit', value: '1,000 sq ft', from: 'layer' }, { label: 'Maximum floor area ratio', value: '2', from: 'layer' }]), { lotSqFt: 10000 });
  assert.equal(ls.max.densityDuAc.value, 43.56);
  assert.equal(ls.lot.units, 10);
  assert.equal(localStandards(zoning([{ label: 'Lot area per unit', value: '1,800 sq ft', from: 'layer' }]), { lotSqFt: 5400 }).lot.units, 3);
  assert.equal(ls.lot.floorAreaSqFt, 20000);
  assert.deepEqual(lotFigures({ densityDuAc: { value: 100 }, unitsPerLot: { value: 3 } }, 10000).units, 3);
  // A height map layer and the housing element fill gaps; the zoning layer's own figure wins.
  const withMap = localStandards(zoning([{ label: 'Maximum height', value: '35 ft', from: 'layer' }]), { lotSqFt: 5000, mapLimits: [{ key: 'heightFt', value: 65, text: 'Height and bulk district: 65-X' }], heSites: { sites: [{ table: 'A', maxDensity: 30 }] } });
  assert.equal(withMap.max.heightFt.value, 35);
  assert.equal(withMap.max.densityDuAc.value, 30);
  assert.equal(withMap.max.densityDuAc.from, 'housing element');
  assert.equal(localStandards({ zones: [{ code: 'C2', limits: [] }] }, { lotSqFt: 5000 }).any, false);
});

test('comparison: routes, highlights, affordability, builder’s remedy only when not compliant', () => {
  const r = {
    parcel: { lotSqFt: 43560 },
    county: { id: 'los-angeles' },
    mpo: { name: 'SCAG' },
    regime: { regime: 'statute' },
    zones: [{ tier: 2, band: 'adjacent' }, { tier: 2, band: 'quarter' }],
    transitStops: { stops: [] },
    localStandards: { any: true, max: { heightFt: { value: 45 }, densityDuAc: { value: 40 } }, lot: { units: 40, floorAreaSqFt: null } },
    standards: { max: { heightFt: { value: 65 }, far: { value: 3.5 }, densityDuAc: { value: 100 } }, lot: { maxUnits: 100, floorAreaSqFt: 152460 } },
    builderRemedy: { status: 'compliant', defaultDensity: 30, density: { cap: 155 }, lot: { units: 155 } },
  };
  const ab = { standards: { density: { metropolitan: 80, other: 60 }, heightFt: { value: 65 } }, paths: { mixed: { status: 'confirm' }, affordable: { status: 'confirm', criteria: [] } }, site: {} };
  const cols = compareColumns(r, ab);
  assert.deepEqual(cols.map((c) => c.id), ['local', 'dbl', 'dbl100', 'sb79', 'sb79dbl', 'ab2011', 'ab2011aff', 'shra']); // no builder's remedy: compliant
  const by = Object.fromEntries(cols.map((c) => [c.id, c]));
  assert.equal(by.dbl.values.units, 80); // 40 base + 100%
  assert.equal(by.dbl.afford.options[0].VLI, 6); // 15% of 40
  assert.equal(by.dbl.afford.options[0].MOD, 6);
  assert.equal(by.dbl100.values.units, 72); // 40 + 80%
  assert.equal(by.sb79dbl.values.units, 200);
  assert.deepEqual(by.sb79.afford.options.map((o) => [o.ELI, o.VLI, o.LI]), [[7, 0, 0], [0, 10, 0], [0, 0, 13]]);
  assert.deepEqual(by.ab2011.afford.options.map((o) => [o.ELI, o.VLI, o.LI]), [[4, 7, 0], [0, 0, 12]]); // 80 homes: 5%+8% or 15%
  assert.equal(by.sb79.status.text, 'Within 200 ft of a Tier 2 stop');
  const best = bestCells(cols);
  assert.deepEqual([...best.units], ['sb79dbl']);
  assert.deepEqual([...best.heightFt].sort(), ['ab2011', 'sb79', 'sb79dbl']);
  // Near a major transit stop, a 100% affordable density bonus project has no density limit and 33 ft more height.
  const near = Object.fromEntries(compareColumns({ ...r, transitStops: { stops: [{ distanceFt: 500 }] } }, ab).map((c) => [c.id, c]));
  assert.equal(near.dbl100.values.units.text, 'no limit');
  assert.equal(near.dbl100.values.heightFt, 78);
  // "No limit" is the highest figure, above any number.
  const nearBest = bestCells(Object.values(near));
  assert.deepEqual([...nearBest.units], ['dbl100']);
  assert.deepEqual([...nearBest.densityDuAc], ['dbl100']);
  // A single-family lot near transit: the base allows fewer than 5 homes, so no density bonus at all,
  // the 100% affordable one included (§ 65915(b)(1), (i)).
  const sf = { ...r, transitStops: { stops: [{ distanceFt: 500 }] }, localStandards: { any: true, max: { heightFt: { value: 32 }, unitsPerLot: { value: 1 } }, lot: { units: 1, unitsBasis: 'units per lot', floorAreaSqFt: null } } };
  const sfBy = Object.fromEntries(compareColumns(sf, ab).map((c) => [c.id, c]));
  assert.equal(sfBy.dbl.status.kind, 'none');
  assert.equal(sfBy.dbl100.status.kind, 'none');
  assert.match(sfBy.dbl100.why, /base density allows 1 home/);
  // Out of compliance: the builder's remedy appears, last.
  const out = compareColumns({ ...r, builderRemedy: { ...r.builderRemedy, status: 'out' } }, ab);
  assert.equal(out.at(-1).id, 'br');
  // A local inclusionary requirement that asks for more replaces SB 79's.
  const withIz = { ...r, zoning: { zoneStandards: { sources: [{ id: 's', title: 'IZ', url: 'u' }], inclusionary: { status: 'requirement', source: 's', rules: [{ minUnits: 10, tenure: 'any', options: [{ LI: 20 }] }] } } } };
  const sb = compareColumns(withIz, ab).find((c) => c.id === 'sb79');
  assert.deepEqual(sb.afford.options.map((o) => o.LI), [20]);
  const html = compareCard(r, ab);
  assert.match(html, /class="num best">200</);
  assert.match(html, /Very low income/);
  assert.match(compareCard(r, undefined), /Checking…/);
});

test('zone standards from a city’s published source: entries merge in order; the layer still wins', async () => {
  const { codeStandardsFor } = await import('../src/lib/localstandards.js');
  const { readFile } = await import('node:fs/promises');
  const la = JSON.parse(await readFile(new URL('../data/zone-standards/la-city.json', import.meta.url), 'utf8'));
  const c2 = codeStandardsFor(la, '(Q)C2-1VL-O').standards;
  assert.equal(c2.lotAreaPerUnit.value, 400);
  assert.equal(c2.heightFt.value, 45);
  assert.equal(c2.far.value, 1.5);
  const d = codeStandardsFor(la, 'R4-2D').standards; // the D limitation replaces the district's FAR with text
  assert.equal(d.far.value, undefined);
  assert.match(d.far.text, /D \(development\) limitation/);
  const r1 = codeStandardsFor(la, 'R1-1').standards; // base zone, then its height district
  assert.equal(r1.minLotSqFt.value, 5000);
  assert.equal(r1.heightFt.value, 33);
  const ls = localStandards({ zones: [{ code: 'R3-1', limits: [] }] }, { lotSqFt: 7500, zoneStandards: la });
  assert.equal(ls.max.lotAreaPerUnit.value, 800);
  assert.equal(ls.lot.units, 9); // 7,500 / 800 = 9.4
  assert.equal(ls.max.heightFt.value, 45);
  assert.equal(ls.lot.floorAreaSqFt, 22500); // FAR 3
  assert.equal(ls.max.lotAreaPerUnit.from, 'code');
  assert.match(ls.max.lotAreaPerUnit.source.name, /checked \d{4}-\d{2}-\d{2}/);
  // A figure in the city's own zoning layer outranks the published standards.
  const both = localStandards({ zones: [{ code: 'R3-1', limits: [{ label: 'Maximum height', value: '40 ft', from: 'layer' }] }] }, { lotSqFt: 7500, zoneStandards: la });
  assert.equal(both.max.heightFt.value, 40);
});

test('affordable homes: requirements combine cumulatively (a deeper home counts toward a shallower requirement)', async () => {
  const { maxPerLevel, localInclusionary } = await import('../src/lib/routes.js');
  const dbl = { ELI: 0, VLI: 178, LI: 0, MOD: 178 };
  const iz = { ELI: 0, VLI: 0, LI: 99, MOD: 99 };
  const both = maxPerLevel(dbl, iz);
  assert.deepEqual([both.ELI, both.VLI, both.LI, both.MOD], [0, 178, 0, 178]); // the VLI homes cover the LI requirement
  const ab = maxPerLevel({ ELI: 34, VLI: 55, LI: 0, MOD: 0 }, { ELI: 0, VLI: 0, LI: 57, MOD: 56 });
  assert.deepEqual([ab.ELI, ab.VLI, ab.LI, ab.MOD], [34, 55, 0, 24]); // higher share (113), deeper level kept
  // West Hollywood: 20% of the market-rate homes, lower and moderate alternately.
  const r = { zoning: { zoneStandards: { sources: [{ id: 'he', title: 'HE', url: 'u' }], inclusionary: { status: 'requirement', source: 'he', cite: 'T46', rules: [{ tenure: 'any', minUnits: 11, basis: 'market-rate', split: 'alternate', options: [{ LI: 10, MOD: 10 }] }] } } } };
  const x = localInclusionary(r, 12);
  assert.deepEqual([x.options[0].LI, x.options[0].MOD], [1, 1]); // 12 × 20/120 = 2
  assert.equal(localInclusionary(r, 9).status, 'below-threshold');
  // No fixed number of homes: the requirement as percentages.
  const pct = localInclusionary(r, null);
  assert.equal(pct.status, 'percent');
  assert.deepEqual([pct.options[0].LI, pct.options[0].MOD], [10, 10]);
  assert.equal(Math.round(pct.totalPct[0].LI * 100) / 100, 8.33); // 10% of market-rate = 10/120 of all homes
});

test('a commercial zone with no density maximum (West Hollywood CC2): figures, IZ as percentages, code link, ineligible routes hidden', async () => {
  const { readFile } = await import('node:fs/promises');
  const weho = JSON.parse(await readFile(new URL('../data/zone-standards/west-hollywood.json', import.meta.url), 'utf8'));
  const zoning = { zones: [{ code: 'CC2', limits: [] }], zoneStandards: weho };
  const ls = localStandards(zoning, { lotSqFt: 5054, zoneStandards: weho });
  assert.equal(ls.max.densityDuAc.noMax, true);
  assert.equal(ls.lot.noMax, true);
  assert.equal(ls.lot.units, null);
  assert.equal(ls.lot.floorAreaSqFt, 10108);
  assert.match(ls.codeLink.section, /19\.10/);
  assert.match(ls.codeLink.url, /^https:/);
  // An inventory figure does not override "no maximum".
  const inv = localStandards(zoning, { lotSqFt: 5054, zoneStandards: weho, zoneDensities: [{ zone: 'CC2', value: 120, text: 'x' }] });
  assert.equal(inv.max.densityDuAc.noMax, true);
  const r = {
    parcel: { lotSqFt: 5054 }, county: { id: 'los-angeles' }, mpo: { name: 'SCAG' }, regime: { regime: 'statute' },
    zones: [{ tier: 2, band: 'adjacent' }], transitStops: { stops: [] }, zoning, localStandards: ls,
    standards: { max: { heightFt: { value: 85 }, far: { value: 4 }, densityDuAc: { value: 140 } }, lot: { maxUnits: 16, floorAreaSqFt: 20216 } },
    builderRemedy: { status: 'compliant', defaultDensity: 30 },
  };
  const ab = { standards: { density: { metropolitan: 80, other: 60 }, heightFt: { value: 45 } }, paths: { mixed: { status: 'confirm' }, affordable: { status: 'confirm', criteria: [] } }, site: { use: { class: 'residential', units: 12 } } };
  const cols = compareColumns(r, ab);
  const by = Object.fromEntries(cols.map((c) => [c.id, c]));
  assert.equal(by.local.values.densityDuAc.text, 'no maximum');
  assert.match(by.local.subtitle, /CC2/);
  assert.ok(by.local.link);
  assert.equal(by.local.afford.pct, true);
  assert.deepEqual([by.local.afford.options[0].LI, by.local.afford.options[0].MOD], [10, 10]);
  assert.equal(by.dbl.status.kind, 'applies'); // base density from a base-density study, § 65915(o)(6)
  assert.deepEqual([by.dbl.afford.options[0].VLI, by.dbl.afford.options[0].LI, by.dbl.afford.options[0].MOD], [15, 0, 15]); // covers the local 20% of market-rate
  // SB 79's 16 homes: West Hollywood's 20% of market-rate (3 homes) asks for more than SB 79's 2, so it applies instead.
  assert.equal(by.sb79.afford.options.reduce((a, o) => a + o.LI + o.MOD, 0), 3);
  const html = compareCard(r, ab);
  assert.match(html, /Not shown — does not apply here/); // SHRA: an apartment building on the lot
  assert.doesNotMatch(html, /<span class="ch">SHRA<\/span>/);
  assert.match(html, /10%/);
});

test('Pasadena: code rounding, the small-lot table, overlays and plans that set figures by map', async () => {
  const { readFile } = await import('node:fs/promises');
  const pas = JSON.parse(await readFile(new URL('../data/zone-standards/pasadena.json', import.meta.url), 'utf8'));
  const at = (code, lotSqFt, overlay = '', overlay2 = '') => localStandards({ zones: [{ code, overlay, overlay2, limits: [] }] }, { lotSqFt, zoneStandards: pas });
  // RM-48: 1 unit per 910 sq ft, rounded to the nearest unit; lots under 10,000 sq ft use § 17.22.070.A.2.
  assert.equal(at('RM-48', 12000).lot.units, 13); // 13.19
  assert.equal(at('RM-48', 12300).lot.units, 14); // 13.52 rounds up
  assert.equal(at('RM-48', 7500).lot.units, 5); // table: 7,000–8,499 sq ft
  assert.equal(at('RM-48', 7500).lot.unitsBasis, 'lot size table');
  // RM-16: 1 unit per 2,750 sq ft; only fractions over 0.75 round up.
  assert.equal(at('RM-16', 13000).lot.units, 4); // 4.73
  assert.equal(at('RM-16', 13500).lot.units, 5); // 4.91
  // Height and FAR: base table, height-limit overlays (more restrictive), hillside overlay.
  assert.equal(at('CO', 10000).max.heightFt.value, 45);
  assert.equal(at('CO', 10000).max.far.value, 0.8);
  assert.equal(at('CL', 10000, 'HL-28').max.heightFt.value, 28);
  assert.equal(at('RM-48', 10000, 'HL-36').max.heightFt.value, 36);
  assert.equal(at('RM-32', 10000, 'OC-HL-1').max.heightFt.value, 32);
  assert.equal(at('RS-6', 10000, 'HL-1').max.heightFt.range.join(), '28,32'); // HL-1 is for multi-family districts only
  assert.equal(at('RS-4', 10000, 'HD LD-12').max.heightFt.value, 28);
  assert.equal(at('RS-4', 10000, 'HD-1').max.heightFt.value, 25);
  assert.equal(at('RM-32', 10000).max.far.noMax, true);
  // A plan that maps its figures: the range, and what it allows on the lot.
  const cd = at('CD-MU-G', 10000);
  assert.deepEqual(cd.max.densityDuAc.range, [48, 87]);
  assert.deepEqual(cd.lot.unitsRange, [11, 20]); // 11.02 and 19.97, rounded to the nearest unit (§ 17.30.060.A.1.a)
  assert.deepEqual(cd.lot.floorAreaRange, [10000, 30000]);
  // HL-56 caps South Fair Oaks' mapped height.
  assert.deepEqual(at('SFO-MU-C', 10000, 'SFO-MU-C', 'HL-56').max.heightFt.range, [35, 56]);
  // North Lake: the layer still shows CO with an SP-1 overlay; the 2025 plan's figures apply.
  const nl = at('CO', 10000, 'SP-1a LD-4');
  assert.deepEqual(nl.max.far.range, [1, 2.25]);
  assert.equal(nl.max.heightFt.value, null);
  assert.deepEqual(nl.max.heightFt.range, [39, 51]);
  // The comparison table shows ranges, "none set" and rules as text.
  const cols = (ls) => compareColumns({ parcel: { lotSqFt: 10000 }, county: { id: 'los-angeles' }, mpo: { name: 'SCAG' }, regime: { regime: 'statute' }, zones: [], transitStops: { stops: [] }, zoning: { zones: [{ code: 'X' }], zoneStandards: pas }, localStandards: ls }, null);
  const local = (ls) => cols(ls).find((c) => c.id === 'local').values;
  assert.equal(local(cd).densityDuAc.text, '48–87 by location');
  assert.equal(local(cd).units.text, '11–20 by location');
  assert.equal(local(at('RM-32', 10000)).far.text, 'none set');
  assert.match(local(at('RS-6', 7200)).far.text, /rule/);
  assert.equal(local(at('RS-6', 7200)).heightFt.text, '28–32 ft by lot width');
  // West Gateway and East Colorado 2003 (Article 3).
  assert.equal(at('WGSP-1A', 20000).max.heightFt.value, 72);
  assert.deepEqual(at('WGSP-1C', 20000).max.heightFt.range, [40, 85]);
  assert.equal(at('WGSP-1B', 20000).lot.units, 6); // 6.67: only fractions over 0.75 round up
  assert.equal(at('ECSP-CG-5', 20000, 'HL-1').max.heightFt.value, 45);
  assert.equal(at('ECSP-CG-6', 20000).max.far.noMax, true);
  // Central District and East Colorado 2022 (chs. 17.30–17.31).
  assert.equal(at('CD-CL', 10000).max.densityDuAc.value, null);
  assert.equal(at('CD-RM-87', 7500).lot.units, 15); // 14.98 rounds to the nearest unit
  assert.equal(at('CD-RM-48', 10000).max.heightFt.value, 38); // citywide RM-48 rules, as the plan directs
  assert.equal(at('EC-MU-G', 10000).max.far.value, 1);
  assert.equal(at('EC-MU-G', 10000).zones[0].multifamily.allowed, 'permitted'); // Table ECSP-2
  assert.equal(at('EC-MU-N', 10000).zones[0].multifamily.cite, 'PMC § 17.31.040, Table ECSP-2');
  // Use tables (Article 2 and each specific plan): whether multifamily housing is allowed.
  const mf = (code, overlay = '') => at(code, 10000, overlay).zones[0].multifamily;
  assert.equal(mf('CO').allowed, 'permitted'); // Table 2-5
  assert.equal(mf('CL-2').allowed, 'permitted');
  assert.equal(mf('CG').allowed, 'no');
  assert.equal(mf('PS-1').allowed, 'conditional'); // accessory only, Table 2-7
  assert.equal(mf('CD-CL').allowed, 'no'); // Table CDSP-1
  assert.equal(mf('CD-RM-32').cite, 'PMC § 17.22.030, Table 2-2'); // citywide RM rules
  assert.equal(mf('EPSP-d3-CG-E-1').allowed, 'permitted'); // Table 3-6
  assert.equal(mf('FGSP-C-3A').allowed, 'limited'); // only in a mixed-use project
  assert.equal(mf('FGSP-C-3D').allowed, 'permitted'); // note 12
  assert.equal(mf('ECSP-CG-6').allowed, 'limited'); // within ¼ mile of light rail
  assert.equal(mf('LA-RM-16').cite, 'PMC § 17.37.040, Table LASP-2');
  assert.equal(mf('CO', 'SP-1a').cite, 'PMC § 17.34.030, Table NLSP-1'); // North Lake, rezoned NL-MU
  assert.equal(mf('RS-6'), null); // left to the zone's name (SB 9 two-unit developments only)
  assert.equal(mf('PD-12'), null); // its own ordinance
  // A use-table entry adds no figures, so it is not listed as a source of them.
  assert.deepEqual(at('CO', 10000).max.far && at('CO', 10000).zones[0].codeLink.section, 'PMC § 17.24.040');
  assert.deepEqual(at('EC-MU-N', 10000).max.heightFt.range, [39, 63]);
  // Fair Oaks/Orange Grove (ch. 17.33): no housing in C-3c; no FAR in Table 3-15.
  assert.equal(at('FGSP-C-3C', 20000).max.densityDuAc.value, null);
  assert.equal(at('FGSP-C-3A', 20000).max.densityDuAc.value, 40);
  assert.equal(at('FGSP-C-3A', 20000).max.far.noMax, true);
  // East Pasadena (ch. 17.32): 48 units per acre, 60 near the rail station.
  const ep = at('EPSP-d2-CO-D', 20000);
  assert.deepEqual(ep.max.densityDuAc.range, [48, 60]);
  assert.equal(local(ep).densityDuAc.text, '48–60 by distance from the rail station');
  assert.equal(ep.max.far.value, 1.2);
  // The density bonus builds on the code's small-lot cap, not the density alone (5 homes, not 9).
  const small = cols(at('RM-48', 7500));
  assert.equal(small.find((c) => c.id === 'dbl').values.units, 10);
  assert.equal(small.find((c) => c.id === 'dbl100').values.units, 9);
  // Pasadena's own concession menu shows in the density bonus notes (§ 17.43.055).
  assert.match(small.find((c) => c.id === 'dbl').affordNote, /Local menu \(PMC § 17\.43\.055\): .*0\.5 more floor area ratio/);
  assert.match(small.find((c) => c.id === 'dbl100').affordNote, /17\.43\.055/);
  // A 100% affordable project still meets Pasadena's inclusionary very low income share (§ 65915(j)(2)).
  const d100 = small.find((c) => c.id === 'dbl100');
  assert.deepEqual(d100.afford.floors, [{ label: 'a', ELI: 0, VLI: 5 }]);
  assert.match(d100.affordNote, /65915\(j\)\(2\)/);
});
