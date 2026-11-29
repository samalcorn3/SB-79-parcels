#!/usr/bin/env node
// Checks each county's parcel source end to end: takes one parcel from the layer, looks it up by
// an interior point the way the site does, and reports the APN, address and use it reads.
//   NODE_USE_ENV_PROXY=1 node scripts/check-counties.mjs [county-id ...]
import * as turf from '@turf/turf';
import { loadData } from './load-data.mjs';
import { getJSON } from '../src/lib/arcgis.js';
import { parcelsAtPoint } from '../src/lib/parcels.js';

const { sources } = await loadData();
const only = process.argv.slice(2);
const counties = sources.counties.filter((c) => (only.length ? only.includes(c.id) : !c.mpo));
let bad = 0;
await Promise.all(counties.map(async (c) => {
  const src = c.parcels;
  try {
    const one = await getJSON(`${src.url}/query`, { where: src.where || '1=1', outFields: '*', resultRecordCount: 1, resultOffset: 1000, returnGeometry: true, outSR: 4326, f: 'geojson' });
    const f = one.features?.[0];
    if (!f) throw new Error('no feature returned');
    const pt = turf.pointOnFeature(f).geometry.coordinates;
    const got = await parcelsAtPoint(c, pt);
    const p = got[0]?.properties;
    if (!p?.apn) throw new Error(`no APN at ${pt.map((x) => x.toFixed(5))}`);
    console.log(`ok   ${c.id.padEnd(16)} ${String(p.apn).padEnd(18)} ${(p.address || '—').slice(0, 45).padEnd(46)} ${p.use || ''}`);
  } catch (e) {
    bad++;
    console.log(`FAIL ${c.id.padEnd(16)} ${e.message}`);
  }
}));
process.exit(bad ? 1 : 0);
