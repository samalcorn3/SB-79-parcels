// The Local zoning tab's calculation, and the side-by-side comparison of local zoning, SB 79,
// AB 2011 and AB 1893 shown above the tabs. The highest figure in each row is highlighted,
// counting only the routes that apply (or may apply) to this parcel.
import { MEASURES } from '../lib/localstandards.js';
import { routesFor, LEVELS, LEVEL_LABEL } from '../lib/routes.js';

const SQFT_PER_ACRE = 43560;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const link = (url, text) => (url ? `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(text)}</a>` : esc(text));
const num = (v, digits = 0) => (v == null ? null : Number(v).toLocaleString('en-US', { maximumFractionDigits: digits }));

const ROWS = [
  { key: 'heightFt', label: 'Height', unit: 'ft', digits: 0 },
  { key: 'far', label: 'Floor area ratio', unit: '', digits: 2 },
  { key: 'densityDuAc', label: 'Density', unit: 'homes/acre', digits: 1 },
  { key: 'units', label: 'Homes on this lot', unit: '', digits: 0 },
  { key: 'floorAreaSqFt', label: 'Floor area on this lot', unit: 'sq ft', digits: 0 },
];

/** The routes, as columns (src/lib/routes.js). */
export function compareColumns(r, ab) {
  return routesFor(r, ab);
}

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

/** Which column(s) hold the highest figure in each measure row, among routes that apply or may apply. */
export function bestCells(cols) {
  const best = {};
  for (const row of ROWS) {
    // "No limit" (marked unbounded) is higher than any number.
    const val = (c) => { const v = c.values?.[row.key]; return isNum(v) ? v : v?.unbounded ? Infinity : null; };
    const live = cols.filter((c) => !['none', 'loading'].includes(c.status.kind) && val(c) != null);
    if (!live.length) { best[row.key] = new Set(); continue; }
    const top = Math.max(...live.map(val));
    best[row.key] = new Set(live.filter((c) => val(c) === top).map((c) => c.id));
  }
  return best;
}

function cell(v, digits) {
  if (v == null) return '<span class="na">—</span>';
  if (typeof v === 'object' && v.text) return `<span class="txt">${esc(v.text)}</span>`;
  return num(v, digits);
}

/** One income level's affordable homes in a column: a count, or counts lettered by option. */
function affordCell(col, level) {
  const a = col.afford;
  if (!a) return '<span class="na">—</span>';
  if (a.none) return '0';
  if (a.all && a.floors && (level === 'ELI' || level === 'VLI')) {
    // The deepest shares a local inclusionary requirement keeps, as a minimum.
    const fs = a.floors.filter((f) => f[level] > 0);
    if (!fs.length) return '0';
    return fs.map((f) => `<span class="txt">at least ${num(f[level], 1)}%</span>${a.floors.length > 1 ? `<sup>${esc(f.label)}</sup>` : ''}`).join(' ');
  }
  if (a.all) return level === a.all ? `<span class="txt">${esc(a.text || 'all')}</span>` : level === 'MOD' && col.id === 'dbl100' ? '<span class="txt">up to 20%</span>' : '0';
  const opts = (a.options || []).filter((o) => o[level] > 0);
  if (!opts.length) return a.pct ? '0%' : '0';
  const many = (a.options || []).length > 1;
  return opts.map((o) => `${a.pct ? `${num(o[level], 1)}%` : num(o[level])}${many ? `<sup>${esc(o.label)}</sup>` : ''}`).join(' ');
}

/** The comparison table shown above the tabs. `ab` is the AB 2011 result, or undefined while it loads. */
export function compareCard(r, ab) {
  const all = compareColumns(r, ab);
  // A route that does not apply here is left out, so the table compares only the routes open to this parcel.
  const cols = all.filter((c) => c.status.kind !== 'none');
  const hidden = all.filter((c) => c.status.kind === 'none');
  const best = bestCells(cols);
  const head = cols.map((c) => `<th scope="col" class="c-${c.status.kind}"><span class="ch">${esc(c.title)}</span>${c.subtitle ? `<span class="csub">${c.link ? link(c.link, c.subtitle) : esc(c.subtitle)}</span>` : ''}<span class="cs">${esc(c.status.text)}</span></th>`).join('');
  const measureRows = ROWS.map((row) => `<tr><th scope="row">${esc(row.label)}${row.unit ? ` <span class="u">${esc(row.unit)}</span>` : ''}</th>${cols.map((c) => {
    const v = c.values?.[row.key];
    return `<td class="num${c.status.kind === 'none' ? ' muted' : ''}${best[row.key].has(c.id) ? ' best' : ''}">${cell(v, row.digits)}</td>`;
  }).join('')}</tr>`).join('');
  const affordRows = LEVELS.map((l, i) => `<tr class="afford${i === 0 ? ' first' : ''}"><th scope="row">${esc(LEVEL_LABEL[l])} <span class="u">affordable homes required</span></th>${cols.map((c) => `<td class="num${c.status.kind === 'none' ? ' muted' : ''}">${affordCell(c, l)}</td>`).join('')}</tr>`).join('');
  const notes = cols.filter((c) => c.affordNote || c.note).map((c) => `<li><b>${esc(c.title)}${c.subtitle && c.id !== 'local' ? ` (${esc(c.subtitle.toLowerCase())})` : ''}:</b> ${esc([c.note, c.affordNote].filter(Boolean).join(' '))}</li>`).join('');
  return `<div class="card compare" id="compare-slot">
    <div class="compare-head"><h2>Compare: what each route allows</h2><button type="button" class="linkbtn" data-expand-compare aria-expanded="false">Full width</button></div>
    <div class="tablewrap"><table class="cmp">
      <thead><tr><th scope="col"></th>${head}</tr></thead>
      <tbody>${measureRows}${affordRows}</tbody>
    </table></div>
    ${hidden.length ? `<div class="fine notshown"><b>Not shown — does not apply here:</b><ul class="plain">${hidden.map((c) => `<li><b>${esc(c.title)}${c.subtitle ? ` (${esc(c.subtitle.toLowerCase())})` : ''}:</b> ${esc(c.why || c.status.text)}</li>`).join('')}</ul></div>` : ''}
    <p class="fine">Highlighted: the highest figure in each of the first five rows among the routes shown; “no limit” counts as the highest. “—” means the route sets no figure or the city publishes none that this site has read. Lettered counts (<sup>a</sup>, <sup>b</sup>, <sup>c</sup>) are alternatives: a project picks one lettered set. Percentages appear where the zone sets no number of homes. Homes and affordable homes are counted before any density bonus unless the column is a density bonus column. The builder’s remedy column appears only where the housing element is not found compliant.</p>
    <details class="fine"><summary>How each column is worked out</summary><ul class="plain">${notes}</ul></details>
  </div>`;
}

// The envelope, in the order a builder reads it.
const ENVELOPE = [
  { key: 'units', label: 'Homes on this lot', unit: '' },
  { key: 'densityDuAc', label: 'Density', unit: 'units/acre', digits: 1 },
  { key: 'lotAreaPerUnit', label: 'Lot area per home', unit: 'sq ft' },
  { key: 'heightFt', label: 'Height', unit: 'ft' },
  { key: 'stories', label: 'Stories', unit: '' },
  { key: 'far', label: 'Floor area ratio', unit: '', digits: 2 },
  { key: 'floorAreaSqFt', label: 'Floor area on this lot', unit: 'sq ft' },
  { key: 'lotCoveragePct', label: 'Lot coverage', unit: '%' },
  { key: 'frontSetbackFt', label: 'Front setback', unit: 'ft' },
  { key: 'sideSetbackFt', label: 'Side setback', unit: 'ft' },
  { key: 'rearSetbackFt', label: 'Rear setback', unit: 'ft' },
  { key: 'minLotSqFt', label: 'Minimum lot size', unit: 'sq ft' },
];

/** The Local zoning tab: what the city's own zoning lets you build here, with no state housing law. */
export function localStandardsCard(r) {
  const ls = r.localStandards;
  const z = r.zoning;
  if (!z?.zones?.length) return `<div class="card"><h2>What local zoning allows here</h2><p>${esc(z?.reason || 'No zoning layer was found for this parcel, so the base zoning cannot be read.')}</p></div>`;
  const code = z.source?.codeUrl ? link(z.source.codeUrl, z.source.codeName || 'the zoning code') : esc(z.source?.codeName || 'the zoning code');
  const lotSqFt = r.parcel?.lotSqFt;
  const lot = ls?.lot || {};
  const max = ls?.max || {};
  const zoneLink = z.zones.find((x) => x.link)?.link;
  const zs = Boolean(z.zoneStandards); // the city's code and plans have been read for this jurisdiction
  const where = zoneLink ? link(zoneLink, 'the code section for this zone') : code;
  const rows = ENVELOPE.map((m) => {
    let v = null;
    let from = '';
    if (m.key === 'units' && lot.noMax) {
      return `<tr><th>${esc(m.label)}<div class="from">no density maximum in this zone</div></th><td class="rule">Whatever fits the floor area, height and other standards${lot.floorAreaSqFt != null ? ` (${num(lot.floorAreaSqFt)} sq ft of floor area)` : ''}</td></tr>`;
    }
    if (m.key === 'densityDuAc' && max.densityDuAc?.noMax) {
      const src = max.densityDuAc.source ? link(max.densityDuAc.source.url, max.densityDuAc.source.name) : esc(max.densityDuAc.fromText);
      return `<tr><th>${esc(m.label)}<div class="from">${src}</div></th><td class="rule">No maximum — ${esc(max.densityDuAc.text)}</td></tr>`;
    }
    if (m.key === 'units' && lot.units == null && lot.unitsRange) {
      return `<tr><th>${esc(m.label)}<div class="from">density by location × ${num(lotSqFt)} sq ft lot, rounded down</div></th><td class="rule">${num(lot.unitsRange[0])}–${num(lot.unitsRange[1])}, depending on where the plan’s density map places this lot</td></tr>`;
    }
    if (m.key === 'floorAreaSqFt' && lot.floorAreaSqFt == null && lot.floorAreaRange) {
      return `<tr><th>${esc(m.label)}<div class="from">floor area ratio by location × ${num(lotSqFt)} sq ft lot</div></th><td class="rule">${num(lot.floorAreaRange[0])}–${num(lot.floorAreaRange[1])} sq ft, depending on where the plan’s floor area map places this lot</td></tr>`;
    }
    if (m.key === 'units') {
      v = lot.units;
      from = v != null ? (lot.unitsBasis === 'units per lot' ? 'the per-lot limit'
        : lot.unitsBasis === 'lot size table' ? `the code’s table of units for a ${num(lotSqFt)} sq ft lot`
        : /^density, /.test(lot.unitsBasis || '') ? `density × ${num(lotSqFt)} sq ft lot, ${esc(lot.unitsBasis.slice(9))}`
        : `density × ${num(lotSqFt)} sq ft lot, rounded down`) : '';
    } else if (m.key === 'floorAreaSqFt') {
      v = lot.floorAreaSqFt;
      from = v != null ? `floor area ratio × ${num(lotSqFt)} sq ft lot` : '';
    } else if (max[m.key]?.value == null && max[m.key]?.text) {
      // A rule with no single figure: show the rule itself.
      const src = max[m.key].source ? link(max[m.key].source.url, max[m.key].source.name) : esc(max[m.key].fromText);
      return `<tr><th>${esc(m.label)}<div class="from">${src}</div></th><td class="rule">${esc(max[m.key].text)}</td></tr>`;
    } else if (max[m.key]) {
      v = max[m.key].value;
      const src = max[m.key].source ? link(max[m.key].source.url, max[m.key].source.name) : esc(max[m.key].fromText);
      from = `${esc(max[m.key].text)} — ${src}${z.zones.length > 1 ? ` (zone ${esc(max[m.key].zone)})` : ''}`;
    }
    return `<tr class="${v == null ? 'missing' : ''}"><th>${esc(m.label)}${v != null ? `<div class="from">${from}</div>` : ''}</th><td class="num">${v == null ? `<span class="na">${zs ? 'not recorded here' : 'not published as data'}</span>` : `${num(v, m.digits ?? 0)}${m.unit ? ` ${esc(m.unit)}` : ''}`}</td></tr>`;
  }).join('');
  const missing = ENVELOPE.filter((m) => (m.key === 'units' ? lot.units == null && !lot.noMax && !lot.unitsRange : m.key === 'floorAreaSqFt' ? lot.floorAreaSqFt == null && !lot.floorAreaRange : !max[m.key])).length;
  const zoneRef = (x) => (ls?.zones || []).find((y) => y.code === x.code)?.codeLink;
  const zoneLine = z.zones.map((x) => {
    const cl = zoneRef(x);
    const name = `<b>${esc(x.code)}</b>${x.description && x.description !== x.code ? ` — ${esc(x.description)}` : ''}`;
    return cl?.url ? `<a href="${esc(cl.url)}" target="_blank" rel="noopener" title="The zoning code for this zone">${name}</a>${cl.section ? ` <span class="sect">(${esc(cl.section)})</span>` : ''}` : name;
  }).join(' / ');
  const headline = lot.noMax
    ? `<p class="envelope-head">This zone has <b>no density maximum</b>: local zoning alone allows as many homes as fit in <b>${lot.floorAreaSqFt != null ? `${num(lot.floorAreaSqFt)} sq ft` : 'the allowed floor area'}</b>${max.heightFt?.value != null ? ` up to <b>${num(max.heightFt.value)} ft</b>` : ''} on this ${num(lotSqFt)} sq ft lot, before any density bonus or state housing law.</p>`
    : lot.units != null
    ? `<p class="envelope-head">Local zoning alone allows <b>${num(lot.units)} home${lot.units === 1 ? '' : 's'}</b>${max.heightFt?.value != null ? `, up to <b>${num(max.heightFt.value)} ft</b>` : ''}${lot.floorAreaSqFt != null ? ` and <b>${num(lot.floorAreaSqFt)} sq ft</b> of floor area` : ''} on this ${num(lotSqFt)} sq ft lot, before any density bonus or state housing law.</p>`
    : lot.unitsRange
    ? `<p class="envelope-head">This zone’s plan sets density by map, so local zoning alone allows <b>${num(lot.unitsRange[0])} to ${num(lot.unitsRange[1])} homes</b> on this ${num(lotSqFt)} sq ft lot, depending on where the map places the lot, before any density bonus or state housing law. Each row links the plan that sets it.</p>`
    : `<p class="envelope-head">The city does not publish this zone’s ${missing === ENVELOPE.length ? 'limits' : 'density'} as data, so the number of homes cannot be computed here. The limits are in ${where}.</p>`;
  return `<div class="card envelope"><h2>What local zoning allows here</h2>
    <p class="zone-name">${zoneLine}${z.zones.length > 1 ? ' <span class="warn">(split parcel: each figure is the most permissive zone’s)</span>' : ''}</p>
    ${headline}
    <table class="std">${rows}</table>
    ${missing ? (zs
      ? `<p class="fine">Figures marked “not recorded here” are set in ${where} but have not been recorded from it yet, so they are left blank rather than estimated.</p>`
      : `<p class="fine">Figures marked “not published as data” are set in ${where}; the city does not publish them in a form this site can read${missing === ENVELOPE.length ? '' : ', so they are left blank rather than estimated'}.</p>`) : ''}
    <p class="fine">Figures come from what the city publishes: its zoning layer, the zone’s name, a height map, the housing element sites inventory${zs ? ', and its zoning code and specific plans as read and cited here' : ''}. ${zs ? 'Conditions on a particular site (a PD plan, a variance) can change them.' : 'Overlays, specific plans and conditions on the zone can change them.'}</p>
  </div>`;
}
