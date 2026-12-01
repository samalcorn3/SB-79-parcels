#!/usr/bin/env node
// Checks every layer in sources.json → cityRecords: reachable, its `where` valid, the fields it
// names present, records returned, and CORS sent for the site.
//   NODE_USE_ENV_PROXY=1 node scripts/check-cityrecords.mjs [name ...]
import { loadData } from './load-data.mjs';

const { sources } = await loadData();
const only = process.argv.slice(2);
const ORIGIN = 'https://samalcorn3.github.io';
const layers = (sources.cityRecords || [])
  .filter((c) => !only.length || only.includes(c.city || c.name))
  .flatMap((c) => [...(c.registers || []), ...(c.plans || [])].map((l) => ({ who: c.city || c.name, l })));
let bad = 0;
await Promise.all(layers.map(async ({ who, l }) => {
  const problems = [];
  try {
    if (l.type === 'socrata') {
      const where = l.where ? `&$where=${encodeURIComponent(l.where)}` : '';
      const res = await fetch(`${l.url}?$select=count(*)${where}`, { headers: { Origin: ORIGIN } });
      const [row] = await res.json();
      const sample = (await (await fetch(`${l.url}?$limit=1${where}`)).json())[0] || {};
      const want = [...Object.values(l.fields || {}), ...(l.rules || []).map((r) => r.on)];
      for (const f of want) if (!(f in sample) && f !== l.fields?.date && f !== l.fields?.url) problems.push(`no field ${f}`);
      const n = Number(row?.count ?? row?.count_1 ?? 0);
      if (!n) problems.push('no records');
      if (!res.headers.get('access-control-allow-origin')) problems.push('no CORS');
      console.log(`${problems.length ? 'FAIL' : 'ok  '} ${who.padEnd(20)} ${l.id.padEnd(18)} n=${n} ${problems.join('; ')}`);
      if (problems.length) bad++;
      return;
    }
    const info = await (await fetch(`${l.url}?f=json`)).json();
    const names = new Set((info.fields || []).map((f) => f.name));
    const want = [...Object.values(l.fields || {}), ...(l.rules || []).map((r) => r.on)];
    for (const f of want) if (!names.has(f)) problems.push(`no field ${f}`);
    const q = new URLSearchParams({ where: l.where || '1=1', returnCountOnly: 'true', f: 'json' });
    const res = await fetch(`${l.url}/query?${q}`, { headers: { Origin: ORIGIN } });
    const n = await res.json();
    if (n.error) problems.push(`query error: ${n.error.message}`);
    else if (!n.count) problems.push('no records');
    if (!res.headers.get('access-control-allow-origin')) problems.push('no CORS');
    console.log(`${problems.length ? 'FAIL' : 'ok  '} ${who.padEnd(20)} ${l.id.padEnd(18)} n=${n.count ?? '?'} ${problems.join('; ')}`);
  } catch (e) {
    problems.push(e.message);
    console.log(`FAIL ${who.padEnd(20)} ${l.id.padEnd(18)} ${e.message}`);
  }
  if (problems.length) bad++;
}));
process.exit(bad ? 1 : 0);
