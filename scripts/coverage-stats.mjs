#!/usr/bin/env node
// Coverage in numbers: how many of California's 482 cities, and what share of the state's
// population, the site covers. Census 2020 counts (TIGERweb), cities assigned to counties via
// CDT's city boundaries; unincorporated population = county total − its cities.
//   NODE_USE_ENV_PROXY=1 node scripts/coverage-stats.mjs
import { loadData, loadZoningSources } from './load-data.mjs';
import { getJSON } from '../src/lib/arcgis.js';

const TIGER = 'https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/tigerWMS_Census2020/MapServer';
const fold = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+(city|town)$/, '').replace(/[^a-z]/g, '');
const { sources } = await loadData();
const zs = await loadZoningSources();

const places = (await getJSON(`${TIGER}/26/query`, { where: "STATE='06'", outFields: 'BASENAME,POP100', returnGeometry: 'false', f: 'json' })).features.map((f) => f.attributes);
const counties = (await getJSON(`${TIGER}/82/query`, { where: "STATE='06'", outFields: 'BASENAME,POP100', returnGeometry: 'false', f: 'json' })).features.map((f) => f.attributes);
const b = sources.boundaries.cities;
const cdt = (await getJSON(`${b.url}/query`, { where: '1=1', outFields: `${b.fields.name},${b.fields.county}`, returnDistinctValues: 'true', returnGeometry: 'false', f: 'json', resultRecordCount: 2000 })).features.map((f) => f.attributes);
const cityCounty = new Map(cdt.filter((r) => r[b.fields.name] && !/unincorporated/i.test(r[b.fields.name])).map((r) => [fold(r[b.fields.name]), fold(String(r[b.fields.county]).replace(/ county$/i, ''))]));

const countyCfg = (name) => sources.counties.find((c) => fold(c.name.replace(/ County$/, '')) === fold(name));
const zoningCities = new Set(zs.filter((s) => !s.unincorporatedOf).flatMap((s) => s.jurisdictions || []).map(fold));
const zoningUninc = new Set(zs.filter((s) => s.unincorporatedOf).map((s) => s.unincorporatedOf));

// Census names a few cities differently (e.g. "San Buenaventura (Ventura)").
const placeName = (p) => fold(String(p.BASENAME).replace(/\s*\(.*\)$/, ''));
const statePop = counties.reduce((a, c) => a + c.POP100, 0);
const missing = [];
let parcelPop = 0; let zonedPop = 0; let zonedCities = 0; let parcelCities = 0; const unmatched = [];
const cityPopByCounty = new Map();
for (const p of places) {
  const alias = (String(p.BASENAME).match(/\(([^)]+)\)/) || [])[1];
  const names = [placeName(p), fold(p.BASENAME), ...(alias ? [fold(alias)] : [])];
  const n = names.find((x) => cityCounty.has(x)) || names[0];
  const county = cityCounty.get(n);
  if (!county) unmatched.push(p.BASENAME);
  cityPopByCounty.set(county, (cityPopByCounty.get(county) || 0) + p.POP100);
  const cfg = county ? countyCfg(county) : null;
  if (cfg) { parcelCities++; parcelPop += p.POP100; }
  if (cfg && (names.some((x) => zoningCities.has(x)) || cfg.id === 'san-francisco')) { zonedCities++; zonedPop += p.POP100; } else missing.push([p.BASENAME, p.POP100, cfg ? '' : ' (county not covered)']);
}
let unincPop = 0; let unincZoned = 0; let unincParcel = 0; let countiesZoned = 0;
for (const c of counties) {
  const cfg = countyCfg(c.BASENAME);
  const u = c.POP100 - (cityPopByCounty.get(fold(c.BASENAME)) || 0);
  unincPop += u;
  if (cfg) { unincParcel += u; parcelPop += u; }
  if (cfg && zoningUninc.has(cfg.id)) { unincZoned += u; zonedPop += u; countiesZoned++; }
}
const pct = (a, t) => `${((100 * a) / t).toFixed(1)}%`;
const fmt = (n) => n.toLocaleString('en-US');
console.log(`State population (Census 2020): ${fmt(statePop)}; ${places.length} cities; ${counties.length} counties; unincorporated ${fmt(unincPop)} (${pct(unincPop, statePop)}).`);
console.log(`Parcel lookups (SB 79 where it applies, AB 2011, site exclusions): ${sources.counties.length} of ${counties.length} counties; ${parcelCities} of ${places.length} cities; population ${fmt(parcelPop)} = ${pct(parcelPop, statePop)}.`);
console.log(`Local zoning: ${zonedCities} of ${places.length} cities (${pct(zonedCities, places.length)}), unincorporated land in ${countiesZoned} counties; population ${fmt(zonedPop)} = ${pct(zonedPop, statePop)} of the state (cities ${fmt(zonedPop - unincZoned)}, unincorporated ${fmt(unincZoned)}).`);
if (process.argv.includes('--missing')) console.log(`Largest cities without zoning: ${missing.sort((a, c) => c[1] - a[1]).slice(0, 60).map(([n, p, x]) => `${n} ${fmt(p)}${x}`).join('; ')}`);
if (unmatched.length) console.log(`Cities not matched to a county: ${unmatched.join(', ')}`);
