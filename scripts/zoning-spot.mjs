#!/usr/bin/env node
// Spot check: NODE_USE_ENV_PROXY=1 node scripts/zoning-spot.mjs "<zoning id>::<where on the zoning layer>" ...
// For a zoning file: take one feature matching `where`, look up a point inside it, print the zone the report reads.
import * as turf from '@turf/turf';
import { readFile } from 'node:fs/promises';
import { loadData } from './load-data.mjs';
import { reportForPoint } from '../src/lib/lookup.js';
import { getJSON } from '../src/lib/arcgis.js';
const data = await loadData();
for (const arg of process.argv.slice(2)) {
  const [id, where] = arg.split('::');
  const s = JSON.parse(await readFile(new URL(`../data/zoning/${id}.json`, import.meta.url), 'utf8'));
  const fc = await getJSON(`${s.url}/query`, { where, outFields: '*', resultRecordCount: 1, returnGeometry: true, outSR: 4326, f: 'geojson' });
  const f = fc.features?.[0];
  if (!f) { console.log(id, 'no feature'); continue; }
  const pt = turf.pointOnFeature(f).geometry.coordinates;
  const r = await reportForPoint(data, pt);
  console.log(`${id} @ ${pt.map((x) => x.toFixed(5))} -> ${r.ok ? `${r.jurisdiction.name} | ${r.parcel.apn} | ${(r.zoning.zones || []).map((z) => `${z.code} [${z.status}]`).join(' / ') || r.zoning.reason}` : r.message}`);
}
