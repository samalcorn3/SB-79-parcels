#!/usr/bin/env node
// The nightly zone-standards session's work list: zoning sources (data/zoning/<id>.json) that have
// no data/zone-standards/<id>.json yet, or whose file is blocked or partial and was last checked
// more than 30 days ago — largest population first (Census 2020, TIGERweb, read live).
//   NODE_USE_ENV_PROXY=1 node scripts/zone-standards-queue.mjs [count]
import { loadData, loadZoningSources } from './load-data.mjs';
import { getJSON } from '../src/lib/arcgis.js';

const count = Number(process.argv[2]) || 15;
const TIGER = 'https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/tigerWMS_Census2020/MapServer';
const fold = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z]/g, '');

const { sources, zoning } = await loadData();
const files = await loadZoningSources();
const index = zoning.standardsIndex?.jurisdictions || {};
const places = (await getJSON(`${TIGER}/26/query`, { where: "STATE='06'", outFields: 'BASENAME,POP100', returnGeometry: 'false', f: 'json' })).features.map((f) => f.attributes);
const counties = (await getJSON(`${TIGER}/82/query`, { where: "STATE='06'", outFields: 'BASENAME,POP100', returnGeometry: 'false', f: 'json' })).features.map((f) => f.attributes);
const placePop = new Map(places.map((p) => [fold(String(p.BASENAME).replace(/\s*\(.*\)$/, '')), p.POP100]));
// Unincorporated population = county total − its cities (cities assigned to counties by CDT's boundaries).
const b = sources.boundaries.cities;
const cdt = (await getJSON(`${b.url}/query`, { where: '1=1', outFields: `${b.fields.name},${b.fields.county}`, returnDistinctValues: 'true', returnGeometry: 'false', f: 'json', resultRecordCount: 2000 })).features.map((f) => f.attributes);
const cityCounty = new Map(cdt.filter((r) => r[b.fields.name] && !/unincorporated/i.test(r[b.fields.name])).map((r) => [fold(r[b.fields.name]), fold(String(r[b.fields.county]).replace(/ county$/i, ''))]));
const cityPopByCounty = new Map();
for (const [name, pop] of placePop) {
  const c = cityCounty.get(name);
  if (c) cityPopByCounty.set(c, (cityPopByCounty.get(c) || 0) + pop);
}
const countyPop = new Map(counties.map((c) => [fold(c.BASENAME), c.POP100 - (cityPopByCounty.get(fold(c.BASENAME)) || 0)]));
const countyName = (id) => sources.counties.find((c) => c.id === id)?.name?.replace(/ County$/, '') || id;

const today = new Date();
const stale = (d) => !d || (today - new Date(d)) / 86400000 > 30;
const rows = files.map((f) => {
  const pop = f.unincorporatedOf
    ? countyPop.get(fold(countyName(f.unincorporatedOf))) || 0
    : Math.max(0, ...(f.jurisdictions || [f.name]).map((n) => placePop.get(fold(n)) || 0));
  const st = index[f.id];
  const due = !st ? 'new' : st.status !== 'complete' && stale(st.checked) ? `${st.status}, last checked ${st.checked}` : null;
  return { id: f.id, name: f.name, pop, due, codeUrl: f.codeUrl || null };
}).filter((r) => r.due).sort((a, b) => b.pop - a.pop).slice(0, count);

for (const r of rows) console.log(`${r.id}\t${r.name}\tpop ${r.pop.toLocaleString('en-US')}\t${r.due}${r.codeUrl ? `\tcode: ${r.codeUrl}` : ''}`);
