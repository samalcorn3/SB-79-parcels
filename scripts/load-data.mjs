// Loads the data documents from disk (Node scripts and tests).
import { readFile, readdir } from 'node:fs/promises';

const root = new URL('../data/', import.meta.url);
const read = async (name) => JSON.parse(await readFile(new URL(name, root), 'utf8'));

export async function loadData() {
  const [sources, standards, registry, zoning, hcdDefaults] = await Promise.all([read('sources.json'), read('standards.json'), read('jurisdictions.json'), read('zoning.json'), read('hcd-default-density.json')]);
  zoning.loadSource = (id) => read(`zoning/${id}.json`);
  zoning.standardsIndex = await read('zone-standards/index.json').catch(() => null);
  zoning.loadStandards = (id) => read(`zone-standards/${id}.json`);
  const loadOpportunity = () => read('opportunity-map.json');
  return { sources, standards, registry, zoning, hcdDefaults, loadOpportunity };
}

/** Every jurisdiction's zoning file (data/zoning/*.json), for checks and tests. */
export async function loadZoningSources() {
  const files = (await readdir(new URL('zoning/', root))).filter((f) => f.endsWith('.json')).sort();
  return Promise.all(files.map((f) => read(`zoning/${f}`)));
}

/** Every jurisdiction's zone-standards file (data/zone-standards/*.json except index, priority and claims). */
export async function loadZoneStandards() {
  const files = (await readdir(new URL('zone-standards/', root))).filter((f) => f.endsWith('.json') && !['index.json', 'priority.json', 'claims.json'].includes(f)).sort();
  return Promise.all(files.map((f) => read(`zone-standards/${f}`)));
}
