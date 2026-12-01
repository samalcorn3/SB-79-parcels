// The Local zoning tab's calculation, and the side-by-side comparison of local zoning, SB 79,
// AB 2011 and AB 1893 shown above the tabs. The highest figure in each row is highlighted,
// counting only the routes that apply (or may apply) to this parcel.
import { MEASURES } from '../lib/localstandards.js';
import { shraFor } from '../lib/shra.js';

const SQFT_PER_ACRE = 43560;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const link = (url, text) => (url ? `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(text)}</a>` : esc(text));
const num = (v, digits = 0) => (v == null ? null : Number(v).toLocaleString('en-US', { maximumFractionDigits: digits }));
const unitsOn = (duAc, lotSqFt) => (duAc && lotSqFt ? Math.floor((duAc * lotSqFt) / SQFT_PER_ACRE) : null);

const ROWS = [
  { key: 'heightFt', label: 'Height', unit: 'ft', digits: 0 },
  { key: 'far', label: 'Floor area ratio', unit: '', digits: 2 },
  { key: 'densityDuAc', label: 'Density', unit: 'units/acre', digits: 1 },
  { key: 'units', label: 'Units on this lot', unit: '', digits: 0 },
  { key: 'floorAreaSqFt', label: 'Floor area on this lot', unit: 'sq ft', digits: 0 },
];

/** Local zoning column. */
function localColumn(r) {
  const ls = r.localStandards;
  const m = ls?.max || {};
  return {
    id: 'local',
    title: 'Local zoning',
    status: ls?.any ? { kind: 'applies', text: 'Base zoning' } : { kind: 'unknown', text: 'Limits not published as data' },
    values: {
      heightFt: m.heightFt?.value ?? null,
      far: m.far?.value ?? null,
      densityDuAc: m.densityDuAc?.value ?? null,
      units: ls?.lot?.units ?? null,
      floorAreaSqFt: ls?.lot?.floorAreaSqFt ?? null,
    },
  };
}

/** SB 79 column: the § 65912.157 standards for the parcel's TOD zone. */
function sb79Column(r) {
  const s = r.standards;
  const base = { id: 'sb79', title: 'SB 79', values: {} };
  if (!r.mpo) return { ...base, status: { kind: 'none', text: 'Does not apply in this county' } };
  if (r.regime?.regime === 'error') return { ...base, status: { kind: 'unknown', text: 'TOD-zone map did not answer' } };
  if (!s) return { ...base, status: { kind: 'none', text: 'Not in a TOD zone' } };
  const binding = ['statute', 'statute-unless-excluded'].includes(r.regime?.regime);
  return {
    ...base,
    status: binding ? { kind: 'applies', text: 'TOD zone' } : { kind: 'maybe', text: 'Local SB 79 plan may govern' },
    values: {
      heightFt: s.max.heightFt?.value ?? null,
      far: s.max.far?.value ?? null,
      densityDuAc: s.max.densityDuAc?.value ?? null,
      units: s.lot?.maxUnits ?? null,
      floorAreaSqFt: s.lot?.floorAreaSqFt ?? null,
    },
  };
}

/** AB 2011 column: the mixed-income path's density and height (§ 65912.123). */
function ab2011Column(r, ab) {
  const base = { id: 'ab2011', title: 'AB 2011', values: {} };
  if (ab === undefined) return { ...base, status: { kind: 'loading', text: 'Checking…' } };
  if (!ab?.standards) return { ...base, status: { kind: 'unknown', text: ab ? 'No commercial-corridor frontage measured' : 'Not evaluated' } };
  const st = ab.standards;
  // Metropolitan jurisdictions (§ 65583.2(f)) are the ones HCD assigns the 30 du/ac default density.
  const metro = r.builderRemedy?.defaultDensity === 30;
  const density = metro ? st.density.metropolitan : st.density.other;
  const pathStatus = ab.paths?.mixed?.status;
  return {
    ...base,
    status: pathStatus === 'fails' ? { kind: 'none', text: 'Not eligible (mixed-income path)' } : pathStatus === 'meets' ? { kind: 'applies', text: 'Mixed-income path' } : { kind: 'maybe', text: 'Possibly eligible (mixed-income)' },
    note: `${metro ? 'Metropolitan' : 'Non-metropolitan'} jurisdiction figures${r.builderRemedy?.defaultDensity == null ? ' (assumed: not in HCD’s default-density list)' : ''}.`,
    values: {
      heightFt: st.heightFt?.value ?? null,
      far: null,
      densityDuAc: density ?? null,
      units: unitsOn(density, r.parcel?.lotSqFt),
      floorAreaSqFt: null,
    },
  };
}

/** AB 1893 column: the builder's remedy density cap (§ 65589.5(h)(11)(C)). */
function ab1893Column(r) {
  const br = r.builderRemedy;
  const base = { id: 'ab1893', title: 'Builder’s remedy', values: {} };
  if (!br) return { ...base, status: { kind: 'unknown', text: 'Not evaluated' } };
  const status = br.status === 'out' ? { kind: 'applies', text: 'Housing element out of compliance' }
    : br.status === 'compliant' ? { kind: 'none', text: 'Housing element compliant: does not apply' }
      : { kind: 'unknown', text: 'Compliance unknown' };
  const cap = br.density?.cap ?? null;
  return {
    ...base,
    status,
    note: cap != null && br.density?.bump?.status !== 'yes' && br.density?.capIfBump ? `${num(br.density.capIfBump, 1)} units/acre if the +35 bonus applies.` : null,
    values: {
      heightFt: null,
      far: null,
      densityDuAc: cap,
      units: br.lot?.units ?? null,
      floorAreaSqFt: null,
    },
  };
}

/** SHRA column: up to 10 homes on small lots, and the floor area ratio the city must allow (§ 65852.28(b)(2)(G)). */
function shraColumn(r, ab) {
  const base = { id: 'shra', title: 'SHRA', values: {} };
  if (ab === undefined) return { ...base, status: { kind: 'loading', text: 'Checking…' } };
  const x = shraFor(r, ab);
  const lotSqFt = r.parcel?.lotSqFt;
  const units = x.units.minUnits != null && x.units.minUnits > 10 ? null : x.units.maxUnits;
  const far = units == null ? null : units >= 8 ? 1.25 : units >= 3 ? 1.0 : null;
  return {
    ...base,
    status: x.status === 'fails' ? { kind: 'none', text: 'Not eligible' } : x.status === 'meets' ? { kind: 'applies', text: 'Small-lot subdivision' } : { kind: 'maybe', text: 'Possibly eligible' },
    note: far ? 'its FAR is the lowest the city may impose, not a cap.' : null,
    values: {
      heightFt: null,
      far,
      densityDuAc: units != null && lotSqFt ? Math.round((units / (lotSqFt / SQFT_PER_ACRE)) * 10) / 10 : null,
      units,
      floorAreaSqFt: far && lotSqFt ? Math.round(far * lotSqFt) : null,
    },
  };
}

export function compareColumns(r, ab) {
  return [localColumn(r), sb79Column(r), ab2011Column(r, ab), ab1893Column(r), shraColumn(r, ab)];
}

/** Which column(s) hold the highest figure in each row, among routes that apply or may apply. */
export function bestCells(cols) {
  const best = {};
  for (const row of ROWS) {
    const live = cols.filter((c) => c.status.kind !== 'none' && c.values[row.key] != null);
    if (!live.length) { best[row.key] = new Set(); continue; }
    const top = Math.max(...live.map((c) => c.values[row.key]));
    best[row.key] = new Set(live.filter((c) => c.values[row.key] === top).map((c) => c.id));
  }
  return best;
}

/** The comparison table shown above the tabs. `ab` is the AB 2011 result, or undefined while it loads. */
export function compareCard(r, ab) {
  const cols = compareColumns(r, ab);
  const best = bestCells(cols);
  const head = cols.map((c) => `<th scope="col" class="c-${c.status.kind}"><span class="ch">${esc(c.title)}</span><span class="cs">${esc(c.status.text)}</span></th>`).join('');
  const body = ROWS.map((row) => `<tr><th scope="row">${esc(row.label)}${row.unit ? ` <span class="u">${esc(row.unit)}</span>` : ''}</th>${cols.map((c) => {
    const v = c.values[row.key];
    const isBest = best[row.key].has(c.id);
    return `<td class="num${c.status.kind === 'none' ? ' muted' : ''}${isBest ? ' best' : ''}">${v == null ? '<span class="na">—</span>' : num(v, row.digits)}</td>`;
  }).join('')}</tr>`).join('');
  const notes = cols.filter((c) => c.note).map((c) => `${esc(c.title)}: ${esc(c.note)}`);
  return `<div class="card compare" id="compare-slot">
    <h2>Compare: what each route allows</h2>
    <div class="tablewrap"><table class="cmp">
      <thead><tr><th scope="col"></th>${head}</tr></thead>
      <tbody>${body}</tbody>
    </table></div>
    <p class="fine">Highlighted: the highest figure in each row among the routes that apply or may apply here (greyed-out columns do not apply). “—” means the route sets no figure or the city publishes none as data. SB 79 and AB 2011 give their figure or the local limit, whichever is greater; AB 2011’s 100% affordable path has no density cap of its own (it requires at least the default density and uses the standards of the closest zone allowing it). AB 1893 sets density only: other local standards apply unless they would prevent that density. Units are before any density bonus.${notes.length ? ` ${notes.join(' ')}` : ''}</p>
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
  const where = zoneLink ? link(zoneLink, 'the code section for this zone') : code;
  const rows = ENVELOPE.map((m) => {
    let v = null;
    let from = '';
    if (m.key === 'units') {
      v = lot.units;
      from = v != null ? `${lot.unitsBasis === 'units per lot' ? 'the per-lot limit' : `density × ${num(lotSqFt)} sq ft lot`}, rounded down` : '';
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
    return `<tr class="${v == null ? 'missing' : ''}"><th>${esc(m.label)}${v != null ? `<div class="from">${from}</div>` : ''}</th><td class="num">${v == null ? '<span class="na">not published as data</span>' : `${num(v, m.digits ?? 0)}${m.unit ? ` ${esc(m.unit)}` : ''}`}</td></tr>`;
  }).join('');
  const missing = ENVELOPE.filter((m) => (m.key === 'units' ? lot.units == null : m.key === 'floorAreaSqFt' ? lot.floorAreaSqFt == null : !max[m.key])).length;
  const zoneLine = z.zones.map((x) => `<b>${esc(x.code)}</b>${x.description && x.description !== x.code ? ` — ${esc(x.description)}` : ''}`).join(' / ');
  const headline = lot.units != null
    ? `<p class="envelope-head">Local zoning alone allows <b>${num(lot.units)} home${lot.units === 1 ? '' : 's'}</b>${max.heightFt ? `, up to <b>${num(max.heightFt.value)} ft</b>` : ''}${lot.floorAreaSqFt != null ? ` and <b>${num(lot.floorAreaSqFt)} sq ft</b> of floor area` : ''} on this ${num(lotSqFt)} sq ft lot, before any density bonus or state housing law.</p>`
    : `<p class="envelope-head">The city does not publish this zone’s ${missing === ENVELOPE.length ? 'limits' : 'density'} as data, so the number of homes cannot be computed here. The limits are in ${where}.</p>`;
  return `<div class="card envelope"><h2>What local zoning allows here</h2>
    <p class="zone-name">${zoneLine}${z.zones.length > 1 ? ' <span class="warn">(split parcel: each figure is the most permissive zone’s)</span>' : ''}</p>
    ${headline}
    <table class="std">${rows}</table>
    ${missing ? `<p class="fine">Figures marked “not published as data” are set in ${where}; the city does not publish them in a form this site can read${missing === ENVELOPE.length ? '' : ', so they are left blank rather than estimated'}.</p>` : ''}
    <p class="fine">Figures come from what the city publishes as data (its zoning layer, the zone’s name, a height map, or the housing element sites inventory). Overlays, specific plans and conditions on the zone can change them.</p>
  </div>`;
}
