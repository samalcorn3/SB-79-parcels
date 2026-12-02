#!/usr/bin/env node
// Checks data/zone-standards/*.json.
//   node scripts/check-zone-standards.mjs                 validate every file (schema, sources, index)
//   NODE_USE_ENV_PROXY=1 node scripts/check-zone-standards.mjs --sources [report.md] [id ...]
//       also re-fetch every recorded source and compare its fingerprint; exit 1 if any changed or
//       could not be fetched, and write a Markdown report (used by the daily monitor workflow).
//   NODE_USE_ENV_PROXY=1 node scripts/check-zone-standards.mjs --fingerprint <url>
//       print the fingerprint (kind, sha256) to record for a new source.
// Fingerprints: PDFs and other binaries by their bytes; HTML by its visible text, so page
// furniture (scripts, styles, tags) does not count as a change.
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { loadZoneStandards } from './load-data.mjs';
import { MEASURES } from '../src/lib/localstandards.js';

const args = process.argv.slice(2);
const checkSources = args.includes('--sources');
const reportFile = args.find((a) => a.endsWith('.md'));
const only = args.filter((a) => !a.startsWith('--') && !a.endsWith('.md'));
const UA = 'sb79-parcels zone-standards check (https://github.com/samalcorn3/SB-79-parcels)';
const STATUSES = new Set(['complete', 'partial', 'blocked']);

function fingerprint(buf, contentType = '') {
  if (/html/i.test(contentType)) {
    const text = buf.toString('utf8')
      .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&[a-z#0-9]+;/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    return { kind: 'text', sha256: createHash('sha256').update(text).digest('hex') };
  }
  return { kind: 'bytes', sha256: createHash('sha256').update(buf).digest('hex') };
}

async function fetchFingerprint(url) {
  const res = await fetch(url, { headers: { 'User-Agent': UA }, redirect: 'follow', signal: AbortSignal.timeout(60000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  return { ...fingerprint(buf, res.headers.get('content-type') || ''), contentType: res.headers.get('content-type') || '', bytes: buf.length };
}

function validate(file, index) {
  const errs = [];
  const id = file.id;
  if (!id) errs.push('missing id');
  if (!STATUSES.has(file.status)) errs.push(`status must be one of ${[...STATUSES].join(', ')}`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(file.checked || '')) errs.push('checked must be YYYY-MM-DD');
  if (!index?.jurisdictions?.[id]) errs.push('not listed in data/zone-standards/index.json');
  if (file.status === 'blocked') {
    if (!file.blocked) errs.push('a blocked file must say why (blocked)');
    return errs;
  }
  const srcIds = new Set();
  for (const s of file.sources || []) {
    if (!s.id || !s.url || !s.title || !s.sha256 || !s.retrieved) errs.push(`source ${s.id || '?'}: needs id, url, title, sha256, retrieved`);
    // A code publisher's page can be used only as a copy the user exported and supplied (`supplied`),
    // fingerprinted from that copy; the site never fetches it.
    if (/amlegal|municode|ecode360|qcode|codepublishing/i.test(s.url || '') && !s.directlyReadable && !s.supplied) errs.push(`source ${s.id}: ${s.url} is a code publisher that blocks automated reading; use the city's own page`);
    if (s.supplied && (!s.supplied.file || !/^\d{4}-\d{2}-\d{2}$/.test(s.supplied.exported || ''))) errs.push(`source ${s.id}: supplied needs file and exported (YYYY-MM-DD)`);
    srcIds.add(s.id);
  }
  if (!srcIds.size) errs.push('no sources');
  if (!file.zones?.length) errs.push('no zones');
  const isUrl = (u) => /^https:\/\/[^\s]+$/.test(u || '');
  if (file.code && (!file.code.name || !isUrl(file.code.url))) errs.push('code: needs name and an https url (the zoning code itself, for links)');
  for (const z of file.zones || []) {
    if (!z.match && !z.overlay) errs.push(`zone ${z.label}: needs match (zone code) or overlay`);
    for (const k of ['match', 'overlay']) if (z[k] != null) { try { new RegExp(z[k], 'i'); } catch { errs.push(`zone ${z.label}: bad ${k} regex ${z[k]}`); } }
    if (z.url && !isUrl(z.url)) errs.push(`zone ${z.label}: url must be https`);
    if (z.url && !z.section) errs.push(`zone ${z.label}: a url needs the section it links to (section)`);
    if (z.multifamily) {
      const mf = z.multifamily;
      if (!['permitted', 'conditional', 'limited', 'no'].includes(mf.allowed)) errs.push(`zone ${z.label} multifamily: allowed is permitted, conditional, limited or no`);
      if (!srcIds.has(mf.source)) errs.push(`zone ${z.label} multifamily: unknown source ${mf.source}`);
      if (!mf.cite || !mf.text) errs.push(`zone ${z.label} multifamily: needs cite and text`);
    }
    for (const [k, v] of Object.entries(z.standards || {})) {
      if (!MEASURES[k]) errs.push(`zone ${z.label}: unknown measure ${k}`);
      if (v.value == null && !v.text) errs.push(`zone ${z.label} ${k}: needs value or text`);
      if (v.value != null && !(typeof v.value === 'number' && v.value >= 0)) errs.push(`zone ${z.label} ${k}: value must be a non-negative number`);
      if (v.noMax && (v.value != null || !['densityDuAc', 'heightFt', 'far', 'unitsPerLot'].includes(k))) errs.push(`zone ${z.label} ${k}: noMax is for density, height, FAR or units per lot, with text and no value`);
      if (v.range != null && !(Array.isArray(v.range) && v.range.length === 2 && v.range.every((x) => typeof x === 'number' && x >= 0) && v.range[0] <= v.range[1] && v.value == null && v.text)) errs.push(`zone ${z.label} ${k}: range is [lowest, highest] for a figure set by map, with text and no value`);
      if (v.rangeBy != null && (typeof v.rangeBy !== 'string' || !v.range)) errs.push(`zone ${z.label} ${k}: rangeBy names what a range depends on (e.g. "lot width"), with range`);
      if (v.round != null && !(k === 'densityDuAc' && ['nearest', 'over-0.75'].includes(v.round))) errs.push(`zone ${z.label} ${k}: round is nearest or over-0.75, on densityDuAc`);
      if (v.unitsByLot != null && !(k === 'densityDuAc' && Array.isArray(v.unitsByLot) && v.unitsByLot.every((x) => x.under > 0 && Number.isInteger(x.units) && x.units >= 0))) errs.push(`zone ${z.label} ${k}: unitsByLot is [{under: sq ft, units}] on densityDuAc`);
      if (!srcIds.has(v.source)) errs.push(`zone ${z.label} ${k}: unknown source ${v.source}`);
      if (!v.cite) errs.push(`zone ${z.label} ${k}: needs cite (table, section or page)`);
    }
  }
  const db = file.densityBonus;
  if (db) {
    if (!srcIds.has(db.source)) errs.push(`densityBonus: unknown source ${db.source}`);
    if (!db.cite || !db.text) errs.push('densityBonus: needs cite and text');
  }
  const iz = file.inclusionary;
  if (iz) {
    if (!['none', 'requirement'].includes(iz.status)) errs.push('inclusionary.status must be none or requirement');
    if (!srcIds.has(iz.source)) errs.push(`inclusionary: unknown source ${iz.source}`);
    if (!iz.cite) errs.push('inclusionary: needs cite');
    if (iz.status === 'requirement') {
      if (!iz.rules?.length) errs.push('inclusionary: a requirement needs rules');
      for (const r of iz.rules || []) {
        if (!['rental', 'ownership', 'any'].includes(r.tenure || 'any')) errs.push('inclusionary rule: tenure must be rental, ownership or any');
        if (r.basis && !['total', 'market-rate'].includes(r.basis)) errs.push('inclusionary rule: basis must be total or market-rate');
        if (r.split && !['proportional', 'alternate'].includes(r.split)) errs.push('inclusionary rule: split must be proportional or alternate');
        if (!r.options?.length) errs.push('inclusionary rule: needs options');
        for (const o of r.options || []) for (const [k, v] of Object.entries(o)) {
          if (!['ELI', 'VLI', 'LI', 'MOD'].includes(k)) errs.push(`inclusionary option: unknown level ${k}`);
          else if (!(typeof v === 'number' && v >= 0 && v <= 100)) errs.push(`inclusionary option ${k}: percent 0–100`);
        }
      }
    }
  }
  return errs;
}

if (args[0] === '--fingerprint') {
  const f = await fetchFingerprint(args[1]);
  console.log(JSON.stringify({ url: args[1], ...f, retrieved: new Date().toISOString().slice(0, 10) }, null, 2));
  process.exit(0);
}

const index = JSON.parse(await readFile(new URL('../data/zone-standards/index.json', import.meta.url), 'utf8'));
const files = (await loadZoneStandards()).filter((f) => !only.length || only.includes(f.id));
let bad = 0;
const lines = [];
const notes = []; // sources supplied by hand: listed, not re-fetched
for (const id of Object.keys(index.jurisdictions || {})) {
  if (!files.find((f) => f.id === id) && !only.length) { console.log(`FAIL ${id}: listed in the index but has no file`); bad++; }
}
for (const f of files) {
  const errs = validate(f, index);
  if (errs.length) { bad++; console.log(`FAIL ${f.id}: ${errs.join('; ')}`); } else console.log(`ok   ${f.id} (${f.status}, ${f.zones?.length || 0} zone entries, checked ${f.checked})`);
  if (!checkSources) continue;
  for (const s of f.sources || []) {
    if (s.supplied) {
      notes.push(`- **${f.id}** — [${s.title}](${s.url}) is a copy supplied by hand (exported ${s.supplied.exported}); it cannot be re-read automatically. Ask for a fresh export when the code is amended.`);
      console.log(`SUPPLIED ${f.id} ${s.id} (exported ${s.supplied.exported}): not re-fetched`);
      continue;
    }
    try {
      const now = await fetchFingerprint(s.url);
      if (now.sha256 !== s.sha256) {
        bad++;
        lines.push(`- **${f.id}** — source changed: [${s.title}](${s.url}) (recorded ${s.retrieved}). Re-read it and update data/zone-standards/${f.id}.json.`);
        console.log(`CHANGED ${f.id} ${s.id} ${s.url}`);
      }
    } catch (e) {
      bad++;
      lines.push(`- **${f.id}** — source could not be fetched (${e.message}): [${s.title}](${s.url}).`);
      console.log(`UNREACHABLE ${f.id} ${s.id} ${s.url}: ${e.message}`);
    }
  }
}
if (reportFile) {
  const head = lines.length
    ? `The zoning standards these jurisdictions publish have changed or could not be fetched. The nightly zone-standards session re-reads changed sources (docs/ZONE-STANDARDS.md).\n\n${lines.join('\n')}\n`
    : 'All zone-standards sources unchanged.\n';
  await writeFile(reportFile, head + (notes.length ? `\nNot re-read automatically (copies supplied by hand):\n\n${notes.join('\n')}\n` : ''));
}
process.exit(bad ? 1 : 0);
