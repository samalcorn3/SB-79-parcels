#!/usr/bin/env node
// Headless-browser smoke test of the live site against the real data sources.
// Leaflet and Turf are served from node_modules (so the test does not depend on
// the CDN); every GIS request goes to the authoritative servers.
//   node scripts/browser-smoke.mjs [outDir]
//   SMOKE_HEADED=1 xvfb-run -a node scripts/browser-smoke.mjs [outDir]
// Headed mode runs a real (non-headless) Chromium, as visitors do. Some agency
// firewalls refuse headless browsers: the USFWS wetlands server answers them with
// an HTTP 500 "Web Page Blocked" page that has no CORS header, so the page sees only
// a CORS error. A headless run detects that, names the firewall, and reports the
// source as blocked for headless browsers instead of failing; a headed run checks it.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = createRequire(import.meta.url)('playwright');
const root = new URL('..', import.meta.url).pathname;
const outDir = process.argv[2] || '.';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };

const server = createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
  try {
    const file = path === '/' ? 'index.html' : path;
    const body = await readFile(join(root, file));
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404).end();
  }
}).listen(0);
// SMOKE_BASE=<url> tests a published copy (e.g. a preview) instead of this checkout.
const base = process.env.SMOKE_BASE || `http://127.0.0.1:${server.address().port}/`;

const turfNames = Object.keys(require('@turf/turf')).filter((k) => /^[A-Za-z_$][\w$]*$/.test(k) && k !== 'default');
const turfUmd = await readFile(join(root, 'node_modules/@turf/turf/turf.min.js'), 'utf8');
const turfEsm = `${turfUmd}\nconst __t = globalThis.turf;\nexport const { ${turfNames.join(', ')} } = __t;\nexport default __t;`;
const leafletDir = join(root, 'node_modules/leaflet/dist');

const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: '127.0.0.1,localhost' } : undefined;
const headed = Boolean(process.env.SMOKE_HEADED);
const browser = await chromium.launch({ proxy, headless: !headed });
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
console.error(`Chromium ${headed ? 'headed' : 'headless'}: ${await page.evaluate(() => navigator.userAgent)}`);

// Cross-origin error responses the page could not read (no CORS header), seen
// through DevTools, which reports them even when fetch() only says "Failed to fetch".
const cdp = await page.context().newCDPSession(page);
await cdp.send('Network.enable');
const netReq = new Map(); // requestId -> { url, method, postData, headers }
const unreadable = new Map(); // host -> { requestId, status, contentType }
const merge = (id, v) => netReq.set(id, { ...netReq.get(id), ...v });
cdp.on('Network.requestWillBeSent', (p) => merge(p.requestId, { url: p.request.url, method: p.request.method, postData: p.request.postData }));
cdp.on('Network.requestWillBeSentExtraInfo', (p) => merge(p.requestId, { headers: p.headers }));
cdp.on('Network.responseReceivedExtraInfo', (p) => {
  const h = Object.fromEntries(Object.entries(p.headers).map(([k, v]) => [k.toLowerCase(), v]));
  if (p.statusCode >= 400 && !h['access-control-allow-origin']) merge(p.requestId, { blocked: { status: p.statusCode, contentType: h['content-type'] || '' } });
});
cdp.on('Network.loadingFailed', (p) => {
  const r = netReq.get(p.requestId);
  if (!p.corsErrorStatus || !r?.url || !r.blocked) return;
  const host = new URL(r.url).host;
  if (!unreadable.has(host)) unreadable.set(host, { requestId: p.requestId, ...r.blocked, cors: p.corsErrorStatus.corsError });
});

/** Resend the browser's own request (same method, body and headers) to read the error page it could not. */
async function firewallBlocks() {
  const out = new Map();
  for (const [host, b] of unreadable) {
    const r = netReq.get(b.requestId);
    const headers = Object.fromEntries(Object.entries(r.headers || {}).filter(([k]) => !/^(host|connection|content-length|accept-encoding)$/i.test(k)));
    let page500 = '';
    try {
      const res = await page.request.fetch(r.url, { method: r.method, headers, data: r.postData, timeout: 30000 });
      page500 = res.status() === b.status ? await res.text() : '';
    } catch { /* unconfirmed */ }
    const firewall = /Web Page Blocked|URL you requested has been blocked/i.test(page500);
    out.set(host, { status: b.status, contentType: b.contentType, firewall, attackId: page500.match(/Attack ID:\s*(\d+)/)?.[1] || null });
  }
  return out;
}
const consoleErrors = [];
page.on('console', (m) => m.type() === 'error' && consoleErrors.push(m.text()));
page.on('pageerror', (e) => consoleErrors.push(String(e)));
page.on('requestfailed', (r) => consoleErrors.push('FAILED ' + r.url().slice(0, 120) + ' ' + r.failure()?.errorText));
await page.route('https://cdn.jsdelivr.net/**', async (route) => {
  const u = route.request().url();
  if (u.includes('@turf/turf')) return route.fulfill({ contentType: 'text/javascript', body: turfEsm });
  if (u.endsWith('leaflet.js')) return route.fulfill({ contentType: 'text/javascript', body: await readFile(join(leafletDir, 'leaflet.js')) });
  if (u.endsWith('leaflet.css')) return route.fulfill({ contentType: 'text/css', body: await readFile(join(leafletDir, 'leaflet.css')) });
  return route.fulfill({ status: 404 });
});
const tileStats = { ok: 0, bad: [] };
page.on('response', (r) => {
  if (!r.url().includes('/MapServer/tile/')) return;
  if (r.status() === 200 && /image/.test(r.headers()['content-type'] || '')) tileStats.ok++;
  else tileStats.bad.push(`${r.status()} ${r.url()}`);
});

const results = [];
async function check(name, url, waitFor, shot) {
  console.error('->', name, new Date().toISOString().slice(11, 19));
  const t0 = Date.now();
  await page.goto(base + url, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch((e) => console.error('goto', e.message.split('\n')[0]));
  try {
    await page.waitForFunction(waitFor, null, { timeout: 120000, polling: 500 });
    results.push({ name, ok: true, ms: Date.now() - t0 });
  } catch (e) {
    results.push({ name, ok: false, error: e.message.split('\n')[0] });
  }
  if (shot) await page.screenshot({ path: join(outDir, shot) });
}

// Partial address "9922 S Figueroa" once resolved to a place named "Figueroa" in Paramount.
// Free-text submit must land on the right address or offer it; never a wrong match.
await page.goto(base);
await page.waitForSelector('.leaflet-container', { timeout: 30000 }).catch(() => null); // app modules loaded
await page.fill('#q', '9922 S Figueroa');
await page.press('#q', 'Enter');
await page.waitForSelector('.didyoumean button, .matched', { timeout: 60000 }).catch(() => null);
const enterOutcome = (await page.textContent('#report').catch(() => '')) || '';
results.push({
  name: 'free-text "9922 S Figueroa" → right address or "did you mean", never a wrong match',
  ok: /9922 S Figueroa St, Los Angeles/.test(enterOutcome) && !/PARAMOUNT/i.test(enterOutcome),
  outcome: enterOutcome.slice(0, 160).replace(/\s+/g, ' '),
});
// Picking from the suggestion list.
await page.goto(base);
await page.waitForSelector('.leaflet-container', { timeout: 30000 }).catch(() => null); // app modules loaded
await page.fill('#q', '9922 S Figueroa');
await page.waitForSelector('#suggestions li', { timeout: 20000 }).catch(() => null);
const sugg = await page.$$eval('#suggestions li', (els) => els.map((e) => e.textContent)).catch(() => []);
if (sugg.length) await page.click('#suggestions li', { timeout: 10000 }).catch(() => null);
await page.waitForSelector('.matched', { timeout: 60000 }).catch(() => null);
const matched = await page.textContent('.matched').catch(() => '');
results.push({ name: 'suggestion list → 9922 S Figueroa St, Los Angeles', ok: /9922 S Figueroa St, Los Angeles/.test(matched || ''), sugg: sugg.slice(0, 3), matched });

await page.setViewportSize({ width: 1400, height: 2600 });
await check('address lookup (Oakland)', '?q=1221%20Broadway%2C%20Oakland%2C%20CA', () => document.querySelector('.verdict h3'), 'lookup-oakland.png');
const verdict = await page.textContent('.verdict h3').catch(() => null);
const chips = await page.$$eval('.chip', (els) => els.map((e) => e.textContent)).catch(() => []);
await page.setViewportSize({ width: 1400, height: 2600 });
await check('address lookup (San Francisco)', '?q=1%20Embarcadero%20Center%2C%20San%20Francisco', () => document.querySelector('.verdict h3'), 'lookup-sf.png');
await check('point lookup (LA City Hall)', '?pt=-118.2428,34.0537', () => document.querySelector('.verdict h3'), 'lookup-la.png');
await page.goto(base).catch(() => null);
await page.evaluate(() => { try { localStorage.removeItem('lawTab'); } catch { /* */ } });
// Zoning rules load per jurisdiction: a lookup fetches only its own city's file.
const zoningFiles = [];
const countZoning = (r) => {
  const m = r.url().match(/data\/zoning\/([^/?]+)\.json/);
  if (m) zoningFiles.push(m[1]);
};
page.on('request', countZoning);
await check('AB 2011 card (3600 Wilshire Blvd)', '?q=3600%20Wilshire%20Blvd%2C%20Los%20Angeles%2C%20CA', () => document.querySelector('.ab-path summary') && document.querySelector('.card.exclusions'), 'sb79-wilshire.png');
// The two laws are separate tabs: SB 79 shows first; AB 2011 on its own tab.
page.off('request', countZoning);
results.push({ name: 'zoning: only the looked-up jurisdiction’s rules load', ok: zoningFiles.length === 1 && zoningFiles[0] === 'la-city', zoningFiles });
const tabsBefore = await page.evaluate(() => [...document.querySelectorAll('section.law')].map((s) => `${s.dataset.law}:${s.hidden ? 'hidden' : 'shown'}`).join(' '));
await page.click('.lawtabs [data-law="ab2011"]').catch(() => null);
const tabsAfter = await page.evaluate(() => [...document.querySelectorAll('section.law')].map((s) => `${s.dataset.law}:${s.hidden ? 'hidden' : 'shown'}`).join(' '));
const tabBadge = await page.textContent('#ab2011-tabbadge').catch(() => '');
results.push({ name: 'SB 79 and AB 2011 on separate tabs', ok: tabsBefore === 'local:hidden sb79:shown ab2011:hidden ab1893:hidden shra:hidden' && tabsAfter === 'local:hidden sb79:hidden ab2011:shown ab1893:hidden shra:hidden' && /eligible/i.test(tabBadge || ''), tabsBefore, tabsAfter, tabBadge });
await page.screenshot({ path: join(outDir, 'ab2011-wilshire.png') });
// The comparison table: four routes, five measures, filled in once AB 2011 has answered; and the Local zoning tab.
const cmp = await page.evaluate(() => ({
  cols: [...document.querySelectorAll('#compare-slot thead .ch')].map((e) => e.textContent),
  rows: document.querySelectorAll('#compare-slot tbody tr').length,
  loading: /Checking…/.test(document.querySelector('#compare-slot')?.textContent || ''),
  best: document.querySelectorAll('#compare-slot td.best').length,
}));
await page.click('.lawtabs [data-law="local"]').catch(() => null);
const localShown = await page.evaluate(() => !document.querySelector('section.law[data-law="local"]').hidden && !!document.querySelector('section.law[data-law="local"] .card.envelope'));
results.push({ name: 'comparison table and Local zoning tab', ok: cmp.cols.join('|') === 'Local zoning|Density bonus|Density bonus|SB 79|SB 79 + density bonus|AB 2011|AB 2011|SHRA' && cmp.rows === 9 && !cmp.loading && cmp.best > 0 && localShown, ...cmp, localShown });
await page.click('.lawtabs [data-law="ab2011"]').catch(() => null);
const abText = await page.$$eval('.ab-path summary', (els) => els.map((e) => e.textContent.trim())).catch(() => []);
results.push({ name: 'AB 2011: mixed-income path possibly eligible on Wilshire', ok: abText.some((t) => /Possibly eligible\s+Mixed-income/.test(t)), abText });
const exText = await page.$$eval('.card h2', (els) => els.filter((e) => /Site exclusions/.test(e.textContent)).map((e) => e.parentElement.textContent)).catch(() => []);
const exEval = await page.$$eval('.card.exclusions .ab-not-evaluated b', (els) => els.map((e) => e.textContent)).catch(() => []);
const exAnswered = { name: 'Site exclusions: every source answered', ok: exEval.length === 0, notEvaluated: exEval };
results.push(exAnswered);
results.push({ name: 'Site exclusions card: all 11 checks (A)–(K) rendered', ok: exText.length === 1 && ['(A)', '(B)', '(C)', '(D)', '(E)', '(F)', '(G)', '(H)', '(I)', '(J)', '(K)'].every((x) => exText[0].includes(`65913.4(a)(6)${x}`)) });
const abCites = await page.$$eval('.ab-a6 .cite', (els) => els.map((e) => e.textContent)).catch(() => []);
results.push({ name: 'AB 2011 lists each § 65913.4(a)(6) exclusion on both paths', ok: abCites.filter((c) => /65913\.4\(a\)\(6\)\([A-K]\)/.test(c)).length >= 22 });
// A county with no SB 79 map (Sonoma): the SB 79 tab says it does not apply, and AB 2011 opens instead.
await page.evaluate(() => { try { localStorage.setItem('lawTab', 'sb79'); } catch { /* */ } });
await check('lookup outside SB 79 (Santa Rosa, Sonoma County)', '?q=100%20Santa%20Rosa%20Ave%2C%20Santa%20Rosa%2C%20CA', () => document.querySelector('.verdict.not-applicable') && document.querySelector('.ab-path summary'), 'lookup-santa-rosa.png');
const outside = await page.evaluate(() => ({
  verdict: document.querySelector('.verdict h3')?.textContent,
  tabs: [...document.querySelectorAll('section.law')].map((s) => `${s.dataset.law}:${s.hidden ? 'hidden' : 'shown'}`).join(' '),
  saved: (() => { try { return localStorage.getItem('lawTab'); } catch { return null; } })(),
  todCard: [...document.querySelectorAll('.card h2')].some((h) => h.textContent === 'TOD zone'),
}));
results.push({ name: 'outside SB 79: verdict, AB 2011 tab open, saved tab kept', ok: /does not apply/.test(outside.verdict || '') && outside.tabs === 'local:hidden sb79:hidden ab2011:shown ab1893:hidden shra:hidden' && outside.saved === 'sb79' && !outside.todCard, ...outside });
// AB 1893: HCD's live compliance list drives the builder's remedy tab (Turlock: out of compliance).
await check('builder’s remedy (Turlock, out of compliance)', '?pt=-120.8466,37.4947', () => document.querySelector('[data-law="ab1893"] .verdict h3'), null);
await page.click('.lawtabs [data-law="ab1893"]').catch(() => null);
const br = await page.evaluate(() => ({
  line: [...document.querySelectorAll('.kv dt')].find((d) => d.textContent === 'Housing element')?.nextElementSibling?.textContent || '',
  verdict: [...document.querySelectorAll('[data-law="ab1893"] .verdict h3')].map((h) => h.textContent).join(' | '),
  shown: !document.querySelector('section.law[data-law="ab1893"]').hidden,
  cap: [...document.querySelectorAll('[data-law="ab1893"] .card p b')].map((b) => b.textContent).find((t) => /du\/ac/.test(t)) || '',
  opp: [...document.querySelectorAll('[data-law="ab1893"] li')].map((l) => l.textContent).find((t) => /Opportunity Map/.test(t)) || '',
}));
results.push({ name: 'HAA tab: HCD status line and builder’s remedy for an out-of-compliance city', ok: /Out of compliance/.test(br.line) && /HCD/.test(br.line) && /Builder’s remedy available/.test(br.verdict) && br.shown && /du\/ac/.test(br.cap) && /Moderate Resource/.test(br.opp), ...br });
await page.screenshot({ path: join(outDir, 'ab1893-turlock.png') });
await page.setViewportSize({ width: 1400, height: 900 });
await check('parcel layer (downtown LA, z17)', '#17/34.04870/-118.25860', () => /(in a TOD zone|Parcels:|parcels: )/.test(document.getElementById('map-status')?.textContent || ''), 'parcels-la.png');
const parcelStatus = await page.textContent('#map-status').catch(() => null);
// Zooming in within the loaded area must not re-query the county or re-classify.
let parcelRequests = 0;
const countParcels = (r) => { if (/Parcels|ZNET|acdm-wktn/i.test(r.url()) && r.url().includes('query')) parcelRequests++; };
page.on('request', countParcels);
const tZoom = Date.now();
await page.click('.leaflet-control-zoom-in', { timeout: 10000 }).catch((e) => results.push({ name: 'zoom click', ok: false, error: e.message.split('\n')[0] }));
await page.waitForTimeout(2500);
page.off('request', countParcels);
results.push({ name: 'zoom in reuses loaded parcels (no county re-query)', ok: parcelRequests === 0, ms: Date.now() - tZoom, parcelRequests });
await check('parcel layer (SF Civic Center, z17)', '?sf=1#17/37.77950/-122.41500', () => /(in a TOD zone|Parcels:|parcels: )/.test(document.getElementById('map-status')?.textContent || ''), 'parcels-sf.png');
const parcelStatusSF = await page.textContent('#map-status').catch(() => null);
await check('fire exclusion (San Diego canyon, z17)', '?sd=1#17/32.76731/-117.14333', () => /(in a TOD zone|Parcels:|parcels: )/.test(document.getElementById('map-status')?.textContent || ''), 'fire-sd.png');
const fireStatusSD = await page.textContent('#map-status').catch(() => null);
await check('fire overlay (Glendale, z15)', '?gl=1#15/34.14855/-118.22631', () => /level 17/.test(document.getElementById('map-status')?.textContent || ''), null);
await page.waitForTimeout(5000);
await page.screenshot({ path: join(outDir, 'fire-glendale.png') });

// A source refused by a firewall that blocks headless browsers is reported, not failed:
// visitors' browsers are not headless. Only a headed run can check such a source.
const blocks = await firewallBlocks();
const externalBlocks = [...blocks].filter(([, b]) => b.firewall).map(([host, b]) => ({ host, ...b }));
const sources = JSON.parse(await readFile(join(root, 'data/sources.json'), 'utf8')).siteExclusions;
const EX_KEYS = { 'Coastal zone': ['coastalZone', 'lcpSegments'], Farmland: ['farmland'], Wetlands: ['wetlands'], 'Hazardous waste site': ['hazardous'], 'Earthquake fault zone': ['faultZones'], 'Flood hazard area and floodway': ['flood'], 'Conservation plan lands': ['conservationPlans'], 'Protected-species habitat': ['criticalHabitat'], 'Conservation easement': ['agEasements'] };
const hostsOf = (title) => (EX_KEYS[title] || []).flatMap((k) => (JSON.stringify(sources[k] || {}).match(/https?:\/\/[^/"]+/g) || []).map((u) => new URL(u).host));
if (!exAnswered.ok && !headed) {
  const blockedHere = (t) => hostsOf(t).some((h) => externalBlocks.some((b) => b.host === h));
  if (exEval.every(blockedHere)) {
    exAnswered.ok = true;
    exAnswered.external = exEval.map((t) => `${t}: ${hostsOf(t).filter((h) => externalBlocks.some((b) => b.host === h)).join(', ')} firewall blocks headless browsers; re-run with SMOKE_HEADED=1 xvfb-run -a to check it`);
  }
}
for (const b of externalBlocks) {
  console.error(`EXTERNAL: ${b.host} answered headless Chromium with HTTP ${b.status} "Web Page Blocked" (firewall${b.attackId ? `, Attack ID ${b.attackId}` : ''}) and no CORS header. Visitors' browsers are not headless; check with SMOKE_HEADED=1 xvfb-run -a node scripts/browser-smoke.mjs`);
}

console.log(JSON.stringify({ mode: headed ? 'headed' : 'headless', externalBlocks, unreadable: Object.fromEntries([...blocks].filter(([, b]) => !b.firewall)), fireStatusSD, tiles: { ok: tileStats.ok, bad: tileStats.bad.slice(0, 5) }, results, verdict, chips, parcelStatus, parcelStatusSF, consoleErrors: consoleErrors.slice(0, 10) }, null, 2));
await browser.close();
server.close();
process.exit(results.every((r) => r.ok) && tileStats.ok > 0 && !tileStats.bad.length ? 0 : 1);
