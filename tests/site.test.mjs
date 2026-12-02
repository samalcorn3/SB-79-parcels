// Several adjacent parcels for one project, combined into one site (src/lib/lookup.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { combineParcels } from '../src/lib/lookup.js';

const square = (x0, apn, zoning) => ({
  type: 'Feature',
  properties: { apn, id: apn, address: `${apn} Main St`, zoning, countyId: 'x' },
  geometry: { type: 'Polygon', coordinates: [[[x0, 34], [x0 + 0.0005, 34], [x0 + 0.0005, 34.0005], [x0, 34.0005], [x0, 34]]] },
});

test('combineParcels merges adjacent parcels into one outline and keeps each parcel', () => {
  const site = combineParcels([square(-118, 'A', 'EC-MU-G'), square(-117.9995, 'B', 'EC-MU-G'), square(-117.999, 'C', 'EC-MU-N')]);
  assert.equal(site.geometry.type, 'Polygon'); // touching squares become one polygon
  assert.equal(site.properties.site.length, 3);
  assert.equal(site.properties.apn, 'A, B, C');
  assert.equal(site.properties.zoning, 'EC-MU-G|EC-MU-N');
  assert.ok(site.properties.site.every((p) => p.lotSqFt > 20000 && p.lotSqFt < 30000));
});

test('combineParcels drops a parcel picked twice', () => {
  const a = square(-118, 'A');
  assert.equal(combineParcels([a, a]), a);
});
