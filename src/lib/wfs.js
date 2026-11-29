// OGC Web Feature Service (GeoServer / GeoNode) queries, for cities that publish
// their zoning through GeoServer instead of ArcGIS (Garden Grove, Imperial Beach).
// A source using it carries `wfs: { typeName, geometryField }` and its `url` is
// the WFS endpoint (…/geoserver/<workspace>/ows). Coordinates are sent in
// EPSG:4326 as lon/lat; GeoServer reprojects to the layer's own system.
import { getJSON } from './arcgis.js';

const r7 = (n) => Math.round(n * 1e7) / 1e7;
const ring = (pts) => `(${pts.map(([x, y]) => `${r7(x)} ${r7(y)}`).join(', ')})`;

/** WKT for a GeoJSON Point, Polygon or MultiPolygon geometry. */
export function toWKT(g) {
  switch (g.type) {
    case 'Point': return `POINT(${r7(g.coordinates[0])} ${r7(g.coordinates[1])})`;
    case 'Polygon': return `POLYGON(${g.coordinates.map(ring).join(', ')})`;
    case 'MultiPolygon': return `MULTIPOLYGON(${g.coordinates.map((p) => `(${p.map(ring).join(', ')})`).join(', ')})`;
    default: throw new Error(`Unsupported geometry type ${g.type}`);
  }
}

const base = (wfs) => ({ service: 'WFS', version: '2.0.0', request: 'GetFeature', typeNames: wfs.typeName, outputFormat: 'application/json' });

/** Attribute objects of the features intersecting a GeoJSON geometry. */
export async function wfsIntersecting(url, wfs, geometry, { outFields = [], request } = {}) {
  const json = await getJSON(url, {
    ...base(wfs),
    propertyName: outFields.length ? outFields.join(',') : undefined,
    CQL_FILTER: `INTERSECTS(${wfs.geometryField || 'geom'}, SRID=4326;${toWKT(geometry)})`,
  }, request);
  return (json.features || []).map((f) => f.properties || {});
}

/** Attribute objects of every feature (for rule review and checks), without geometry where the server allows. */
export async function wfsAll(url, wfs, outFields = [], request, { count } = {}) {
  const json = await getJSON(url, { ...base(wfs), propertyName: outFields.length ? outFields.join(',') : undefined, count }, request);
  return (json.features || []).map((f) => f.properties || {});
}

/** Latest value of a date field (ISO string), or null. */
export async function wfsMax(url, wfs, field, request) {
  const json = await getJSON(url, { ...base(wfs), propertyName: field, sortBy: `${field} D`, count: 1 }, request);
  return json.features?.[0]?.properties?.[field] ?? null;
}

/** Number of features in the layer. */
export async function wfsCount(url, wfs, request) {
  // resultType=hits answers in XML only, so ask for one feature and read the match count.
  const json = await getJSON(url, { ...base(wfs), count: 1 }, request);
  return json.numberMatched ?? json.totalFeatures ?? null;
}
