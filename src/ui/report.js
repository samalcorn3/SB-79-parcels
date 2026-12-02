// Renders a parcel report object (from src/lib/lookup.js) to HTML.
import { HCD_STATUS_LABEL, KIND_LABEL } from '../lib/policy.js';
import { zoneCode } from '../lib/zones.js';
import { compareCard, localStandardsCard } from './compare.js';
import { shraFor } from '../lib/shra.js';
import { zoneText } from '../lib/routes.js';

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fmt = (n) => (n == null ? '—' : Number(n).toLocaleString('en-US'));
const BAND = { adjacent: '200 ft (adjacent)', quarter: '¼ mile', half: '½ mile' };
const link = (url, text) => (url ? `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(text)}</a>` : esc(text));

export function renderLoading(msg = 'Querying live sources…') {
  return `<div class="card loading"><span class="spinner"></span>${esc(msg)}</div>`;
}

export function renderError(message) {
  return `<div class="card"><div class="err">${esc(message)}</div></div>`;
}

export function renderNotOk(r) {
  const options = (r.suggestions || [])
    .map((x) => `<button type="button" data-text="${esc(x.text)}" data-magic="${esc(x.magicKey)}">${esc(x.text.replace(/, USA$/, ''))}</button>`)
    .join('');
  return `<div class="card"><h2>No result</h2><p>${esc(r.message)}</p>${options ? `<div class="didyoumean">${options}</div>` : ''}</div>`;
}

function zoneChips(zones) {
  if (!zones.length) return '<span class="chip none">Outside all TOD zones</span>';
  return zones
    .map((z) => `<span class="chip ${zoneCode(z)}" title="${esc(z.label)}">Tier ${z.tier} · ${esc(BAND[z.band])}${z.flags?.includes('commuter-rail-hcd-method') ? ' · CR*' : ''}</span>`)
    .join('');
}

function instrumentAnswer(title, a) {
  const inst = a.instrument;
  let hcd = '';
  if (inst) {
    const st = inst.hcd?.status || 'unknown';
    const date = inst.hcd?.date ? ` (${esc(inst.hcd.date)})` : '';
    const letter = inst.hcd?.letterUrl ? ` · ${link(inst.hcd.letterUrl, 'HCD letter')}` : '';
    const local = inst.local?.url ? ` · ${link(inst.local.url, inst.local.reference || 'adopted text')}` : inst.local?.reference ? ` · ${esc(inst.local.reference)}` : '';
    const verif = '';
    const docs = (inst.documents || [])
      .map((d) => `<li>${link(d.url, d.title)}${d.unread ? ` <span class="fine">— ${esc(d.unread)}</span>` : ''}</li>`)
      .join('');
    hcd = `<div class="hcd">
      <div><b>${esc(inst.title)}</b></div>
      <div>Local: ${esc(inst.local?.status || 'unknown')}${inst.local?.date ? ` ${esc(inst.local.date)}` : ''}${local}</div>
      <div>HCD: <span class="st ${esc(st)}">${esc(HCD_STATUS_LABEL[st] || st)}</span>${date}${letter}${verif}</div>
      ${inst.hcd?.conditions ? `<div class="fine">Condition: ${esc(inst.hcd.conditions)}</div>` : ''}
      ${inst.hcd?.note ? `<div class="fine">${esc(inst.hcd.note)}</div>` : ''}
      ${inst.coverageReason ? `<div class="fine">Why this parcel: ${esc(inst.coverageReason)}</div>` : ''}
      ${inst.covered !== true && inst.coverage?.note ? `<div class="fine">${esc(inst.coverage.note)}</div>` : ''}
      ${inst.coverage?.publisher && inst.covered != null ? `<div class="fine">Parcel coverage checked live against: ${link(inst.coverage.url, inst.coverage.publisher)}</div>` : ''}
      ${docs ? `<div class="fine">Primary sources:</div><ul class="plain fine">${docs}</ul>` : ''}
    </div>`;
  }
  return `<div class="qa-row"><div class="qa-q">${esc(title)}</div><span class="badge ${esc(a.subject)}">${esc(a.text)}</span>${hcd}</div>`;
}


/**
 * Local zoning for the parcel: the zone, what the city's layer says it allows, when the
 * layer was last updated, and how the site obtained it. Shown above the SB 79 / AB 2011 tabs.
 */
/** Where the zoning came from: the zone, the layer, its date and provenance. */
export function zoningSourceCard(z) {
  if (!z?.source) return '';
  const src = z.source;
  const updated = src.updated
    ? `<p class="${src.stale ? 'warn' : 'fine'}">${src.stale ? 'Older layer: ' : 'Current layer: '}the zoning was last updated <b>${esc(src.updated)}</b> (from ${esc(src.updatedBasis || 'the layer')}).${src.stale ? ' That is before the 2023–24 housing-element rezonings, so the zoning shown may be out of date; confirm it with the city.' : ''}</p>`
    : '<p class="fine">Update date: the layer does not publish one. It is read live from the agency’s server, so it shows whatever the agency currently publishes.</p>';
  const prov = src.provenance
    ? `<p class="${src.provenance.kind === 'third-party' ? 'warn' : 'fine'}">${src.provenance.kind === 'third-party' ? '<b>Third-party source.</b> ' : ''}How it was obtained: ${esc(src.provenance.text)} Queried live for this lookup: ${link(src.url, src.publisher)}.</p>`
    : '';
  const code = src.codeUrl ? link(src.codeUrl, src.codeName || 'zoning code') : esc(src.codeName || 'the zoning code');
  return `<div class="card zoning"><h2>Where the zoning comes from</h2>
    ${src.caveat ? `<p class="warn">${esc(src.caveat)}</p>` : ''}${updated}${prov}${src.note ? `<p class="fine">${esc(src.note)}</p>` : ''}
    <p class="fine">The zone’s rules are set by ${code}.</p>
  </div>`;
}

function standardsCard(r, doc) {
  const s = r.standards;
  if (!s || !doc) return '';
  const binding = ['statute', 'statute-unless-excluded'].includes(r.regime.regime);
  const caption = binding
    ? 'What the city must allow under Gov. Code § 65912.157. Local limits may be higher, never lower.'
    : 'For reference: the § 65912.157 standards that would apply without the local instrument above.';
  const row = (label, key, unit) => {
    const m = s.max[key];
    const v = key === 'far' ? Number(m.value).toFixed(1) : fmt(m.value);
    return `<tr><th>${label}<div class="from">“${esc(doc.standardText[key])} …” — ${esc(m.cite)} · Tier ${m.from.tier}, ${esc(BAND[m.from.band])}</div></th><td class="num">${v}${unit}</td></tr>`;
  };
  const lot = s.lot;
  const g = doc.general;
  const aff = doc.affordability;
  const conc = doc.additionalConcessions;
  const lotLine = lot.maxUnits != null
    ? `<div class="lotcalc">On this ${fmt(r.parcel.lotSqFt)} sq ft lot (area computed from the parcel polygon): a qualifying project needs <b>at least ${fmt(lot.minUnits)} units</b> and may have <b>up to ${fmt(lot.maxUnits)} units</b> and <b>${fmt(lot.floorAreaSqFt)} net habitable sq ft</b> of residential floor area, before any density bonus.</div>`
    : '';
  const reqs = [
    `At least ${g.minUnits.value} dwelling units <span class="cite">${esc(g.minUnits.cite)}</span>`,
    `Minimum density of ${g.minDensityDuAc.value} du/ac, or the local zoning minimum if greater <span class="cite">${esc(g.minDensityDuAc.cite)}</span>`,
    `Average unit size no more than ${fmt(g.maxAvgUnitNetSqFt.value)} net habitable sq ft <span class="cite">${esc(g.maxAvgUnitNetSqFt.cite)}</span>`,
    lot.affordabilityApplies === false
      ? `Affordable set-aside not required for 10 or fewer units; above 10 units: ${aff.options.map((o) => `${o.pct}% ${esc(o.income.split(' (')[0])}`).join(', or ')} <span class="cite">${esc(aff.cite)}</span>`
      : `Affordable set-aside (projects over ${aff.appliesAboveUnits} units): ${aff.options.map((o) => `${o.pct}% ${esc(o.income.split(' (')[0])}`).join(', or ')}, for ${aff.termYears.rental} years (rental) / ${aff.termYears.ownership} years (ownership). ${esc(aff.localOverride)} <span class="cite">${esc(aff.cite)}</span>`,
    `Additional density-bonus concessions at ≥ ${fmt(s.concessionDensity.value)} du/ac${lot.concessionUnits != null ? ` (${fmt(lot.concessionUnits)} units here)` : ''}: ${conc.byIncome.map((c) => `${c.concessions} for ${esc(c.income)}`).join(', ')} <span class="cite">${esc(s.concessionDensity.cite)}(D); § 65912.157(d)</span>`,
    lot.laborStandardsPossible ? `Any building over ${doc.labor.heightFtOver} ft must meet the labor standards of § 65913.4(a)(8) <span class="cite">${esc(doc.labor.cite)}</span>` : null,
  ].filter(Boolean);
  const adj = s.rows.some((x) => x.intensifier)
    ? `<p class="fine">200-ft figures are the tier’s ¼-mile standards plus the adjacency intensifier: +${doc.adjacencyIntensifier.heightFt} ft, +${doc.adjacencyIntensifier.densityDuAc} du/ac, +${doc.adjacencyIntensifier.far.toFixed(1)} FAR, “prior to the application of Section 65915” (${esc(doc.adjacencyIntensifier.cite)}).</p>`
    : '';
  return `<div class="card"><h2>Height · Density · FAR</h2>
    <p class="fine">${esc(caption)}</p>
    <table class="std ${binding ? '' : 'reference'}">
      ${row('Height', 'heightFt', ' ft')}
      ${row('Density', 'densityDuAc', ' du/ac')}
      ${row('Residential FAR', 'far', '')}
    </table>${lotLine}${adj}
    ${s.rows.length > 1 ? `<p class="fine">The parcel is in ${s.rows.length} overlapping zones; each figure is the most permissive among them.</p>` : ''}
  </div>
  <div class="card"><h2>Project requirements</h2><ul class="plain">${reqs.map((x) => `<li>${x}</li>`).join('')}</ul></div>`;
}

function fireCard(r) {
  const f = r.fire;
  if (!f) return '';
  const pctTxt = (x) => `${Math.round(x * 100)}%`;
  const rows = [
    `<li>Very High Fire Hazard Severity Zone: <b>${f.vhfhsz.hit ? `yes — ${pctTxt(f.vhfhsz.share)} of parcel` : 'no'}</b></li>`,
    `<li>State Responsibility Area: <b>${f.sra.hit ? `yes — ${pctTxt(f.sra.share)} of parcel` : 'no'}</b></li>`,
  ];
  const effects = f.vhfhsz.hit || f.sra.hit
    ? `${f.partial ? '<p class="warn">Only part of this parcel is in a fire zone. SB 79 and § 65913.4 refer to “sites within” a zone and do not say how a partly covered site is treated.</p>' : ''}<ul class="plain">
        <li>SB 79 still applies unless the city has adopted an ordinance excluding fire-zone sites. A city <i>may</i> temporarily exclude “sites within a very high fire hazard severity zone … or within the state responsibility area” until one year after its 7th-cycle housing element. <span class="cite">§ 65912.161(b)(1)(D)</span></li>
        <li>A TOD Alternative Plan may reduce density on this site by more than 50%. <span class="cite">§ 65912.161(a)(2)(A)</span></li>
        <li>Streamlined ministerial approval: § 65913.4(a)(6)(D) excludes sites in a VHFHSZ or the State Responsibility Area, but “does not apply to sites that have adopted fire hazard mitigation measures pursuant to existing building standards or state fire mitigation measures applicable to the development” (Pub. Res. Code §§ 4290, 4291; Gov. Code § 51182; Building Code ch. 7A). <span class="cite">§ 65912.159(a)(3); § 65913.4(a)(6)(D)</span></li>
        <li>Objective fire-safety standards (Building, Fire, and Wildland-Urban Interface Codes) apply. <span class="cite">§ 65912.157(j)</span></li>
      </ul>`
    : '<p class="fine">Not in a very high fire hazard severity zone or the State Responsibility Area, so the fire-zone exclusion in § 65912.161(b)(1)(D) cannot apply.</p>';
  return `<div class="card"><h2>Fire hazard</h2><ul class="plain">${rows.join('')}</ul>${effects}
    <p class="fine">Source: ${esc(f.publisher)} — Fire Hazard Severity Zone maps (LRA 2025, SRA v23.3), queried live.</p></div>`;
}


const AB_STATUS = { meets: ['✓', 'Meets'], fails: ['✗', 'Fails'], confirm: ['?', 'Confirm locally'], 'none-mapped': ['○', 'None mapped — the map is not conclusive'], 'not-evaluated': ['–', 'Not evaluated'] };

const criterionLi = (c, extra = '') => `<li class="ab-${esc(c.status)}"><span class="ab-mark" title="${esc(AB_STATUS[c.status][1])}">${AB_STATUS[c.status][0]}</span><div><b>${esc(c.text ?? c.title)}</b> <span class="cite">${esc(c.cite)}</span><div class="fine">${esc(c.detail)}</div>${extra}</div></li>`;

const EX_BADGE = { fails: 'Excluded', meets: 'No exclusion applies', confirm: 'Check flagged items' };

/** § 65913.4(a)(6) site exclusions — shared by SB 79's streamlined path and AB 2011. */
export function exclusionsCard(r) {
  const x = r.exclusions;
  if (x === undefined) return '<div class="card loading" id="exclusions-slot"><span class="spinner"></span>Checking site exclusions: FEMA, State Geologist, Department of Conservation, Coastal Commission, DTSC, USFWS, CDFW…</div>';
  if (!x) return '';
  if (x.error) return `<div class="card"><h2>Site exclusions</h2><div class="err">${esc(x.error)}</div></div>`;
  return `<div class="card exclusions"><h2>Site exclusions for streamlined approval — § 65913.4(a)(6)</h2>
    <p class="fine">These apply to an SB 79 project only if it uses streamlined ministerial approval, which requires compliance “with all other requirements of Section 65913.4”. A project reviewed through the city’s ordinary process is not subject to them. <span class="cite">§ 65912.159(a)(3), (b)</span></p>
    <p><span class="ab-badge ${esc(x.status)}">${EX_BADGE[x.status]}</span></p>
    <ul class="ab-list">${x.items.map((i) => criterionLi(i, `<div class="fine src">${srcLinks(i)}</div>`)).join('')}</ul>
    <p class="fine">✓ not excluded, per the map the statute names · ○ nothing on the agency’s map, but the legal test is broader than the map · ? a mapped constraint that an exception or a site-specific fact decides · ✗ excluded. Each map is queried live.</p>
    ${x.errors?.length ? `<div class="err">${x.errors.map(esc).join('<br>')}</div>` : ''}
  </div>`;
}

const srcLinks = (i) => [i.source?.url ? `Source: ${link(i.source.url, i.source.name)}` : '', ...(i.links || []).map((l) => link(l.url, l.label))].filter(Boolean).join(' · ');

/** AB 2011's § 65913.4(a)(6) criteria as one expandable row. */
function a6Row(list) {
  if (!list.length) return '';
  const status = list.some((c) => c.status === 'fails') ? 'fails' : list.every((c) => c.status === 'meets') ? 'meets' : 'confirm';
  const counts = Object.entries(list.reduce((m, c) => ({ ...m, [c.status]: (m[c.status] || 0) + 1 }), {}))
    .map(([k, n]) => `${AB_STATUS[k][0]} ${n}`).join(' · ');
  return `<li class="ab-${status}"><span class="ab-mark" title="${esc(AB_STATUS[status][1])}">${AB_STATUS[status][0]}</span><div><details class="ab-a6"><summary><b>Site exclusions: coastal, farmland, wetlands, fire, hazardous waste, fault, flood, conservation, habitat, easements</b> <span class="cite">§ 65912.111(e); § 65912.121(g) → § 65913.4(a)(6), except (A)(iv)</span> <span class="fine">(${counts})</span></summary>
    <ul class="ab-list">${list.map((c) => criterionLi({ ...c, cite: c.cite.replace(/^.*→ /, '') }, `<div class="fine src">${srcLinks(c)}</div>`)).join('')}</ul></details></div></li>`;
}

/** Short status for the AB 2011 tab: the better of the two paths. */
export function ab2011TabBadge(a) {
  if (!a || a.error) return '';
  const st = [a.paths.mixed.status, a.paths.affordable.status];
  const best = st.includes('meets') ? 'meets' : st.includes('confirm') ? 'confirm' : 'fails';
  return `<span class="ab-badge ${best}">${best === 'meets' ? 'Eligible' : best === 'confirm' ? 'Possibly eligible' : 'Not eligible'}</span>`;
}

export function ab2011Card(r) {
  const a = r.ab2011;
  if (a === undefined) return '<div class="card loading" id="ab2011-slot"><span class="spinner"></span>Checking AB 2011: measuring the street frontage and querying Caltrans, the Census Bureau, and the site-exclusion maps…</div>';
  if (!a) return '';
  if (a.error) return `<div class="card"><h2>AB 2011</h2><div class="err">${esc(a.error)}</div></div>`;
  const path = (p) => `
    <details class="ab-path" ${p.status === 'fails' ? '' : 'open'}>
      <summary><span class="ab-badge ${esc(p.status)}">${p.status === 'fails' ? 'Not eligible' : p.status === 'meets' ? 'Eligible' : 'Possibly eligible'}</span> ${esc(p.title)}</summary>
      <ul class="ab-list">${p.criteria.filter((c) => !c.id.startsWith('a6-')).map((c) => criterionLi(c, c.source || c.links?.length ? `<div class="fine src">${srcLinks(c)}</div>` : '')).join('')}${a6Row(p.criteria.filter((c) => c.id.startsWith('a6-')))}</ul>
    </details>`;
  const st = a.standards;
  const std = st ? `<table class="std"><tr><th>Density (metropolitan / other)<div class="from">${esc(st.density.basis)} — ${esc(st.density.cite)}</div></th><td class="num">${st.density.metropolitan} / ${st.density.other} du/ac</td></tr>
      <tr><th>Height<div class="from">corridor ${st.corridorWidthFt >= 100 ? '≥' : '<'} 100 ft — ${esc(st.heightFt.cite)}</div></th><td class="num">${st.heightFt.value}${st.heightFt.transitValue ? ` / ${st.heightFt.transitValue}` : ''} ft</td></tr></table>
      <p class="fine">${esc(st.density.note)} ${esc(st.heightFt.note)}</p>
      ${st.freewayWithin500Ft === 'yes' ? '<p class="warn">Within 500 ft of a freeway: air filtration (MERV 16), air intakes facing away from the freeway, and no balconies facing it (§ 65912.123(f)).</p>' : st.freewayWithin500Ft === 'possibly' ? '<p class="warn">Within 500 ft of a road Caltrans classes as “other freeway or expressway”; if it is a freeway, § 65912.123(f) ventilation and balcony rules apply.</p>' : ''}` : '';
  return `<div class="card ab2011"><h2>AB 2011 — eligibility</h2>
    <p class="fine">${esc(a.statute)}. Statuses: ✓ decided from authoritative data · ✗ fails · ? depends on facts no public layer holds or on an exception · ○ nothing mapped, but the map is not conclusive · – not evaluated.</p>
    ${path(a.paths.mixed)}${path(a.paths.affordable)}
    ${std ? `<h2 style="margin-top:12px">If eligible: mixed-income standards</h2>${std}` : ''}
    ${a.errors?.length ? `<div class="err">${a.errors.map(esc).join('<br>')}</div>` : ''}
  </div>`;
}

/** The SB 79 tab for a county with an MPO SB 79 map. */
function sb79Body(r, { regime, warnings, otherRules, standardsDoc }) {
  return `
  <div class="card verdict ${esc(regime.regime)}">
    <h3>${esc(regime.headline)}</h3>
    <p class="muted">${esc(regime.detail)}</p>
    ${warnings.map((w) => `<p class="warn">${esc(w)}</p>`).join('')}
  </div>

  <div class="card"><h2>TOD zone</h2>
    <div class="chips">${r.regime?.regime === 'error' ? '<span class="chip none">Unknown: the TOD-zone map did not answer</span>' : zoneChips(r.zones)}</div>
    <p class="fine">Source: ${link(r.mpo.mapPage, r.mpo.name)} SB 79 map, queried live. Distance is measured from the nearest parcel edge to a pedestrian access point.</p>
  </div>

  <div class="card"><h2>Local instruments &amp; HCD review</h2>
    <div class="qa">
      ${instrumentAnswer('Subject to a delay / exclusion ordinance?', r.instrumentSummary.delayOrdinance)}
      ${instrumentAnswer('Subject to a TOD Alternative Plan?', r.instrumentSummary.todap)}
    </div>
    <p class="fine">Registry last reviewed ${esc(r.registryReviewed)}. ${link('https://www.hcd.ca.gov/hau/enforcement-letters', 'HCD letters dashboard')}</p>
  </div>

  ${standardsCard(r, standardsDoc)}

  <div class="card"><h2>Setbacks &amp; other statutory rules</h2><ul class="plain">${otherRules}</ul>
    ${standardsDoc ? `<p class="fine">Statute text: ${link(standardsDoc.source.url, 'Gov. Code § 65912.157 on leginfo')} — ${esc(standardsDoc.statute)}.</p>` : ''}
  </div>

  ${r.nearbyStops.length ? `<div class="card"><h2>TOD stops within ½ mile</h2><ul class="stops">${r.nearbyStops
    .map((s) => `<li><span>${esc(s.name)}${s.line ? ` <span class="fine">${esc(s.line)}</span>` : ''}</span><span class="fine">${s.tier ? `T${s.tier} · ` : ''}${fmt(s.distanceFt)} ft</span></li>`)
    .join('')}</ul></div>` : ''}

  ${fireCard(r)}

  ${exclusionsCard(r)}
`;
}

/** The SB 79 tab where SB 79 does not apply (not an urban transit county, § 65912.156(q)). */
function sb79NotApplicableCard(r, warnings) {
  const g = r.regime;
  return `<div class="card verdict not-applicable">
    <h3>${esc(g.headline)}</h3>
    <p class="muted">${esc(g.detail)}</p>
    ${g.source ? `<p class="fine">Source: ${link(g.source.url, g.source.title)}; ${link('https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=GOV&sectionNum=65912.156', 'Gov. Code § 65912.156(q)')}.</p>` : ''}
    ${warnings.map((w) => `<p class="warn">${esc(w)}</p>`).join('')}
    <p>AB 2011, the site exclusions it applies (including fire hazard zones), and local zoning still apply here: see the <b>AB 2011</b> tab and the zoning card above.</p>
  </div>`;
}


// ---------- Housing element compliance (HCD) and AB 1893's builder's remedy ----------
const HE_BADGE = { compliant: 'meets', out: 'fails', unknown: 'confirm' };
const leginfo = (sec, text) => link(`https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=GOV&sectionNum=${sec}`, text || `Gov. Code § ${sec}`);
const titled = (s) => String(s || '').toLowerCase().replace(/\b([a-z])/g, (m) => m.toUpperCase());

/** One line for the parcel summary: HCD's finding on the jurisdiction's housing element. */
export function housingElementLine(he) {
  if (!he) return '';
  const src = he.source ? link(he.source.dataset, 'HCD Housing Element Compliance Report') : 'HCD';
  if (he.error) return `<dt>Housing element</dt><dd><span class="ab-badge confirm">Unknown</span> <span class="fine">${esc(he.error)}</span></dd>`;
  if (he.missing) return `<dt>Housing element</dt><dd><span class="ab-badge confirm">Not listed</span> <span class="fine">${esc(titled(he.name))} is not on ${src}.</span></dd>`;
  const st = he.compliant == null ? 'unknown' : he.compliant ? 'compliant' : 'out';
  const detail = [
    he.cycle,
    he.recordType && `${he.recordType.toLowerCase()} element`,
    he.reviewStatus === 'In Review' ? `received ${he.received}, HCD review under way` : he.reviewed ? `HCD reviewed ${he.reviewed}` : he.received ? `received ${he.received}` : null,
  ].filter(Boolean).join(' · ');
  return `<dt>Housing element</dt><dd><span class="ab-badge ${HE_BADGE[st]}">${esc(he.label)}</span> <span class="fine">${esc(detail)}. Source: ${src}, queried live${he.updated ? `; HCD last updated it ${esc(he.updated)}` : ''}.</span></dd>`;
}

export function ab1893TabBadge(r) {
  const b = r.builderRemedy;
  if (!b) return '';
  return b.status === 'out' ? '<span class="ab-badge meets">Builder’s remedy</span>' : b.status === 'compliant' ? '<span class="ab-badge neutral">Element compliant</span>' : '<span class="ab-badge confirm">Element status unknown</span>';
}

function densityTable(b) {
  const d = b.density;
  const rows = d.candidates.map((c) => `<tr><th>${esc(c.label)}<div class="from">${esc(c.basis)} — ${esc(c.cite)}</div>${c.note ? `<div class="from">${esc(c.note)}</div>` : ''}</th><td class="num">${c.value == null ? '—' : `${fmt(c.value)} du/ac`}</td></tr>`).join('');
  return `<table class="std">${rows}
    <tr><th>Plus, near transit or in a high-resource area<div class="from">${esc(d.bump.cite)}: ${d.bump.status === 'yes' ? esc(d.bump.reasons.join(' ')) : 'applies if any part of the site is within ½ mile of a major transit stop, in a very low vehicle travel area, or in a high or highest resource tract'}</div></th><td class="num">${d.bump.status === 'yes' ? '+35 du/ac' : '+35 du/ac if it applies'}</td></tr>
    </table>`;
}

function capSummary(b) {
  const d = b.density;
  const lot = b.lot;
  if (!d.base) return '<p class="warn">The density cap could not be worked out: the jurisdiction is not in HCD’s default-density list and the zoning layer gives no density.</p>';
  const atLeast = d.lowerBoundOnly ? 'at least ' : '';
  const main = `<p><b>Maximum density before any density bonus: ${atLeast}${fmt(d.cap)} du/ac</b>${lot.units != null ? ` — <b>${atLeast}${fmt(lot.units)} units</b> on this ${fmt(lot.sqFt)} sq ft lot (${lot.acres} acres)` : ''}. <span class="cite">${esc(d.base.cite)}${d.bump.status === 'yes' ? `, ${esc(d.bump.cite)}` : ''}</span></p>`;
  const ifBump = d.capIfBump ? `<p class="fine">If the +35 du/ac applies: ${atLeast}${fmt(d.capIfBump)} du/ac${lot.unitsIfBump != null ? ` (${atLeast}${fmt(lot.unitsIfBump)} units)` : ''}.</p>` : '';
  const withState = d.capWithState ? `<p class="fine">Counting SB 79’s density as state law: ${fmt(d.capWithState)} du/ac${lot.unitsWithState != null ? ` (${fmt(lot.unitsWithState)} units)` : ''}.</p>` : '';
  const lower = d.lowerBoundOnly ? '<p class="fine">“At least”: three times the zoning’s density may be higher still; the zoning layer does not publish the zone’s density, so look it up in the zoning code and multiply by three.</p>' : '';
  return main + ifBump + withState + lower;
}

const TEST_MARK = { yes: '✓', no: '✗', confirm: '?', unknown: '○' };
const TEST_SRC = {
  transit: (x) => (x.source ? ` Source: ${link(x.source.item, 'Caltrans High Quality Transit Stops')}, queried live.` : ''),
  vmt: (x) => (x.source ? ` Source: ${link(x.source.item || x.source.url, `${x.source.name}, ${x.source.title}`)}, queried live${x.source.kind !== 'flag' ? '; urban area from the Census Bureau' : ''}.` : ''),
  opportunity: (x) => (x.areas ? ` Designations from ${link('https://www.treasurer.ca.gov/ctcac/opportunity.asp', 'CTCAC’s Opportunity Map')} (${link('https://belonging.berkeley.edu/2026-ctcachcd-affh-mapping-tool', 'mapping tool')}); tract and block group from the Census Bureau, queried live.` : ''),
};
/** The three ways to the +35 du/ac, each decided, flagged, or marked not checked. */
function unchecked(b) {
  const tests = b.density.bump.tests || [];
  return `<ul class="plain fine">${tests.map((x) => `<li>${TEST_MARK[x.status]} ${esc(x.text)} <span class="cite">${esc(x.cite)}</span>${TEST_SRC[x.id]?.(x) || ''}</li>`).join('')}</ul>`;
}

const AFFORDABILITY = (b) => `<ul class="plain">
    <li><b>100% lower income</b> — every unit (except managers’ units) for lower income households, deed-restricted 55 years (rental) or 45 years (ownership). <span class="cite">§ 65589.5(h)(3)(B)</span></li>
    <li><b>Mixed income</b> — at least 7% of units for extremely low income, <i>or</i> 10% for very low income, <i>or</i> 13% for lower income households, kept affordable 55 / 45 years. <span class="cite">§ 65589.5(h)(3)(C)(i)(I)–(III), (ii)</span></li>
    ${b.lot.underOneAcre ? `<li><b>Small project</b> — this lot is under one acre, so 10 or fewer units at a density of at least 10 du/ac qualifies with no affordable units (on this lot, ${fmt(b.lot.smallProjectMinUnits)}–10 units). <span class="cite">§ 65589.5(h)(3)(C)(i)(IV)</span></li>` : ''}
    <li><b>100% moderate income</b> — every unit sold or rented to moderate-income households, deed-restricted 55 / 45 years. <span class="cite">§ 65589.5(h)(3)(D)</span></li>
  </ul>`;

/** The Housing Accountability Act tab: what the city must approve on this parcel. */
export function ab1893Card(r) {
  const b = r.builderRemedy;
  const he = r.housingElement;
  if (!b) return '';
  const name = titled(b.jurisdiction || r.jurisdiction.name);
  const ls = r.localStandards;
  const lot = ls?.lot || {};
  const max = ls?.max || {};
  const env = lot.units != null
    ? [`<b>${fmt(lot.units)} home${lot.units === 1 ? '' : 's'}</b>`, max.heightFt ? `<b>${fmt(max.heightFt.value)} ft</b> high` : null, lot.floorAreaSqFt != null ? `<b>${fmt(lot.floorAreaSqFt)} sq ft</b> of floor area` : null].filter(Boolean).join(', ')
    : null;
  const statuteLine = `<p class="fine">Statute: ${leginfo('65589.5', 'Gov. Code § 65589.5')} (Housing Accountability Act), as amended by AB 1893 (Stats. 2024, ch. 268) and, most recently, SB 838 (Stats. 2025, ch. 789); ${leginfo('65941.1', '§ 65941.1')} (preliminary application). Text checked against the Legislative Counsel’s database.</p>`;
  const heLine = b.status === 'out' ? `HCD’s compliance report lists ${esc(name)}’s housing element as out of compliance.`
    : b.status === 'compliant' ? `HCD’s compliance report lists ${esc(name)}’s housing element as ${he.raw === 'Conditional' ? 'conditionally compliant' : 'in compliance'}${he.reviewed ? ` (reviewed ${esc(he.reviewed)})` : ''}.`
      : `${esc(name)}’s housing element status could not be read from HCD’s report${he?.error ? ` (${esc(he.error)})` : ''}.`;

  const approve = `<div class="card verdict statute"><h3>What ${esc(name)} must approve on this parcel</h3>
    <p>A project that meets the objective zoning, general plan, subdivision and design standards${env ? ` — here, up to ${env} on this lot, before any density bonus (Local zoning tab)` : ' — whose limits for this zone are in the zoning code, not published as data (see the Local zoning tab)'} — must be approved at that density. The city may deny it or cut its density only on written findings, supported by a preponderance of the evidence, of a specific, adverse impact on public health or safety that no feasible condition can mitigate. <span class="cite">§ 65589.5(j)(1)</span></p>
    <ul class="plain">
      <li>The city must say in writing which standard it thinks the project breaks, within 30 days of a complete application (60 days above 150 homes); if it does not, the project is deemed consistent. <span class="cite">§ 65589.5(j)(2)</span></li>
      <li>A density bonus, incentive, concession or waiver (§ 65915) is not a reason to find the project inconsistent. <span class="cite">§ 65589.5(j)(3)</span></li>
      <li>Where the zoning conflicts with the general plan, a project that meets the general plan’s objective standards needs no rezoning. <span class="cite">§ 65589.5(j)(4)</span></li>
      <li>The city’s standards must be applied to allow the density the site permits and the project proposes. <span class="cite">§ 65589.5(f)(1)</span></li>
    </ul>
    <p class="fine">${heLine}</p>
  </div>`;

  const dProtection = b.status === 'out'
    ? `Because the element is out of compliance, the city also cannot deny a qualifying project for being inconsistent with the zoning or general plan: that is the builder’s remedy, below. <span class="cite">§ 65589.5(d)(6)</span>`
    : `It may be denied only if the city finds that it has already met its regional housing need for that income level, a specific adverse impact on health or safety that cannot be mitigated without making it unaffordable, a conflict with state or federal law, farmland surroundings or no water or sewer, or that it is inconsistent with <i>both</i> the zoning and the general plan. A qualifying project consistent with either one is protected. <span class="cite">§ 65589.5(d)(1)–(5)</span>`;
  const affordable = `<div class="card"><h2>Affordable and small projects: stronger protection</h2>
    <p>A project in one of these groups cannot be denied, or conditioned so it becomes infeasible, except on the findings in § 65589.5(d). ${dProtection}</p>
    ${AFFORDABILITY(b)}
    <ul class="plain">${heSiteItem(r)}</ul>
  </div>`;

  let remedy;
  if (b.status === 'out') {
    remedy = `<div class="card verdict statute"><h3>Builder’s remedy available: ${esc(name)}’s housing element is out of compliance</h3>
      <p class="muted">Until HCD finds the element compliant, a qualifying affordable or mixed-income project can be built at the densities below even where the zoning and general plan do not allow it. <span class="cite">§ 65589.5(d)(5)–(6), (h)(11)</span></p>
      ${he.reviewStatus === 'In Review' ? `<p class="warn">HCD is reviewing a submission received ${esc(he.received)}. If it finds the element compliant before your application is deemed complete, the remedy is no longer available; a preliminary application filed first locks it in. <span class="cite">§ 65589.5(h)(5), (h)(11)(B)</span></p>` : ''}
    </div>${outOfComplianceCards(r, b)}`;
  } else {
    const summary = b.status === 'compliant'
      ? `Not available now: the builder’s remedy is open only where the jurisdiction lacks a compliant element. ${he.raw === 'Conditional' ? 'HCD’s finding is conditional on actions (usually rezonings) by a deadline; if they are missed, or HCD revokes its finding (§ 65585(i)), the remedy opens for applications deemed complete after that.' : 'If HCD later finds the element out of compliance or revokes its finding (§ 65585(i)), it opens for applications deemed complete after that.'}`
      : 'Available only if the jurisdiction lacks a compliant housing element; its status could not be read.';
    remedy = `<div class="card"><h2>Builder’s remedy (AB 1893)</h2>
      <p>${summary} <span class="cite">§ 65589.5(h)(11)(B)</span></p>
      <details><summary>What it would allow on this parcel</summary>${outOfComplianceCards(r, b)}</details>
    </div>`;
  }

  const lock = `<div class="card"><h2>Locking in the rules</h2><ul class="plain">
    <li>A preliminary application fixes the ordinances, policies and standards in force on the day it is filed. The full application must follow within 180 days. <span class="cite">§ 65589.5(o)(1); § 65941.1(e)</span></li>
    <li>Later rules can still apply only for automatic annual fee adjustments, to avoid a specific adverse impact on health or safety, to lessen a CEQA impact, if construction has not started within 2½ years of final approval (3½ for an affordable project), or if the project later changes by 20% or more in units or floor area (not counting a density bonus). <span class="cite">§ 65589.5(o)(2)</span></li>
  </ul></div>`;

  return approve + affordable + remedy + lock + statuteLine;
}

function outOfComplianceCards(r, b) {
  return `
  <div class="card"><h2>What can be built on this parcel</h2>
    ${capSummary(b)}
    ${densityTable(b)}
    ${unchecked(b)}
    <p class="fine">The cap is the greatest of the three densities, counted before any state density bonus. A density bonus (§ 65915) is then calculated on this density as the base, with two incentives or concessions beyond the usual number. <span class="cite">§ 65589.5(f)(6)(C)</span></p>
    ${b.density.minFloor ? `<p class="fine">If the site has a minimum density, the project must reach it within ½ mile of a commuter or heavy rail station; elsewhere it must reach the lower of the local minimum and ${fmt(b.density.minFloor)} du/ac (half the default density). <span class="cite">§ 65589.5(h)(11)(D)</span></p>` : ''}
  </div>

  <div class="card"><h2>Who it must house: one of</h2>${AFFORDABILITY(b)}
    <p class="fine">A local inclusionary rule applies only if it was in force on January 1, 2024 and demanded more; even then it cannot require more than 20% affordable units, and not deeper than lower income at 20%. <span class="cite">§ 65589.5(f)(6)(G)</span></p>
  </div>

  <div class="card"><h2>How the city must treat it</h2><ul class="plain">
    <li>No rezoning, general plan or specific plan amendment, or other legislative approval may be required. <span class="cite">§ 65589.5(f)(6)(D)(i)</span></li>
    <li>Only the objective standards of a zone that allows the proposed density and unit type apply; if the city has none, the applicant picks the standards of another zone that facilitates them. <span class="cite">§ 65589.5(f)(6)(A)</span></li>
    <li>Standards cannot, alone or together, make the project infeasible or prevent it being built as proposed (with any density bonus, incentives and waivers). The city bears the burden of proof. <span class="cite">§ 65589.5(f)(6)(B)</span></li>
    <li>No extra fees, inclusionary requirements or procedures because it is a builder’s remedy project. <span class="cite">§ 65589.5(f)(6)(E)</span></li>
    <li>It counts as meeting AB 2011’s density standards and SB 35’s objective zoning, subdivision and design standards, so it can combine with those streamlined approvals. <span class="cite">§ 65589.5(f)(6)(F)</span></li>
    <li>The city can still deny it only on the findings in § 65589.5(d)(1)–(4): a specific, adverse impact on public health or safety that cannot be mitigated, a conflict with state or federal law, land zoned for agriculture surrounded by farmland, or inadequate water or sewer.</li>
  </ul></div>

  <div class="card"><h2>Also required</h2><ul class="plain">
    <li>A housing development project: residential, or mixed use with at least two-thirds residential floor area (no hotel), transitional or supportive housing, or farmworker housing. <span class="cite">§ 65589.5(h)(2)</span></li>
    <li>The site must not abut one where more than a third of the floor area was used in the past three years for heavy industrial or Title V industrial use (not checked). <span class="cite">§ 65589.5(h)(11)(E)</span></li>
    <li>Timing: the jurisdiction must lack a compliant housing element when the application is deemed complete. A preliminary application under § 65941.1 counts and freezes the rules in force that day. <span class="cite">§ 65589.5(h)(5), (h)(11)(B), (o)</span></li>
    <li>CEQA and the Coastal Act still apply. <span class="cite">§ 65589.5(e)</span></li>
  </ul></div>`;
}

/** § 65589.5(d)(5)(A), (f)(8): is this parcel a housing element site for lower- or moderate-income housing? */
function heSiteItem(r) {
  const cite = '<span class="cite">§ 65589.5(d)(5)(A), (f)(8)</span>';
  const inv = r.heSites;
  const src = inv?.source ? ` Source: ${link(inv.source.page, 'housing element sites inventory (DGS / HCD, SB 6)')}, queried live.` : '';
  if (!inv) return '';
  if (inv.error) return `<li><b>Housing element sites.</b> ${esc(inv.error)} ${cite}</li>`;
  const qualifying = inv.sites.filter((s) => s.lower > 0 || s.moderate > 0);
  if (qualifying.length) {
    const s = qualifying.sort((a, b) => (b.maxDensity || 0) - (a.maxDensity || 0))[0];
    const cap = [s.lower ? `${s.lower} lower-income` : null, s.moderate ? `${s.moderate} moderate-income` : null, s.above ? `${s.above} above-moderate` : null].filter(Boolean).join(', ');
    return `<li><b>This parcel is a housing element site${s.table === 'B' ? ' to be rezoned' : ''}</b> in ${esc(titled(s.jurisdiction))}’s inventory, counted for ${esc(cap)} units${s.maxDensity ? ` at up to ${esc(s.maxDensity)} du/ac` : ''}${s.minDensity ? ` (minimum ${esc(s.minDensity)})` : ''}. A lower- or moderate-income project at that density is treated much like a builder’s remedy project even where the zoning and general plan have not been changed: no rezoning or plan amendment, only the standards of a zone that allows that density, and no standards that make it infeasible. ${cite}${src}</li>`;
  }
  if (inv.sites.some((s) => s.above > 0)) return `<li><b>Housing element site, above-moderate only.</b> The inventory lists this parcel only for above-moderate-income units, so the protection for lower- and moderate-income sites does not apply. ${cite}${src}</li>`;
  if (inv.sites.length) return `<li><b>Housing element site with no units counted.</b> The inventory lists this parcel but counts no lower- or moderate-income units on it, so the protection for those sites does not apply. ${cite}${src}</li>`;
  return `<li><b>Not a housing element site.</b> The parcel is not in the jurisdiction’s housing element sites inventory, so the protection for inventory sites does not apply. ${cite}${src}</li>`;
}

/** Short status for the SHRA tab. */
export function shraTabBadge(r, ab) {
  if (ab === undefined) return '';
  const st = shraFor(r, ab).status;
  return `<span class="ab-badge ${st}">${st === 'meets' ? 'Eligible' : st === 'fails' ? 'Not eligible' : 'Possibly eligible'}</span>`;
}

/** The SHRA tab: a small-lot subdivision of up to 10 homes (Gov. Code §§ 66499.41, 65852.28). */
export function shraCard(r, ab) {
  if (ab === undefined) return '<div class="card loading" id="shra-slot"><span class="spinner"></span>Checking the SHRA: it shares AB 2011’s site checks (urban surroundings, site exclusions, existing housing), which are still running…</div>';
  const x = shraFor(r, ab);
  const u = x.units;
  const lotSqFt = r.parcel?.lotSqFt;
  const verdict = x.status === 'fails' ? 'Not eligible' : x.status === 'meets' ? 'Eligible' : 'Possibly eligible';
  const range = u.minUnits != null && u.minUnits <= 10 ? `${fmt(Math.max(u.minUnits, 1))}–${fmt(u.maxUnits)}` : fmt(u.maxUnits);
  const singleFamily = x.zoneType === 'single-family';
  const localH = r.localStandards?.max?.heightFt?.value;
  const each = x.plan.mode === 'each';
  const homesRow = each
    ? `<tr><th>Homes<div class="from">Each of the site’s original parcels kept as its own lot and subdivided separately, up to 10 homes on up to 10 lots each: ${x.plan.parcels} of ${x.parts.length} parcels qualify (table below). Merged into one lot, the site would allow ${x.one.homes ? `${fmt(x.one.homes)}` : 'none'}${x.one.why.length ? ` (${esc(x.one.why.join('; '))})` : ''}. — § 66499.41(a)(1)(A), (a)(3), (a)(5)</div></th><td class="num">${fmt(x.plan.homes)}</td></tr>`
    : `<tr><th>Homes<div class="from">At most 10 homes on at most 10 lots; on this ${fmt(lotSqFt)} sq ft lot the ${fmt(u.minParcelSqFt)} sq ft minimum lot size allows ${fmt(u.maxLots)} lot${u.maxLots === 1 ? '' : 's'}. ${esc(u.minText)} — § 66499.41(a)(1), (a)(3), (a)(5)</div></th><td class="num">${range}</td></tr>`;
  const farRow = each
    ? `<tr><th>Floor area the city must allow<div class="from">The city cannot impose an FAR below 1.0 for 3–7 homes or 1.25 for 8–10, on each parcel by its own homes: ${fmt(x.plan.floorAreaSqFt)} sq ft over the site — § 65852.28(b)(2)(G)</div></th><td class="num">≥ ${fmt(x.plan.floorAreaSqFt)} sq ft</td></tr>`
    : `<tr><th>Floor area ratio the city must allow<div class="from">The city cannot impose an FAR below 1.0 for 3–7 homes or 1.25 for 8–10: on this lot, ${fmt(u.floorAreaAt10)} and ${fmt(u.floorAreaAt125)} sq ft — § 65852.28(b)(2)(G)</div></th><td class="num">≥ 1.0 / 1.25</td></tr>`;
  const build = `<table class="std">
    ${homesRow}
    <tr><th>Lot size<div class="from">Each new lot at least ${fmt(u.minParcelSqFt)} sq ft${singleFamily ? ' (single-family zone)' : ''}, smaller if the city allows; no minimum width, depth or frontage — § 66499.41(a)(3), (b)(1)</div></th><td class="num">≥ ${fmt(u.minParcelSqFt)} sq ft</td></tr>
    <tr><th>Average home size<div class="from">Net habitable floor area, averaged over the homes — § 66499.41(a)(6)</div></th><td class="num">≤ 1,750 sq ft</td></tr>
    ${farRow}
    <tr><th>Height<div class="from">${singleFamily ? `On a single-family lot the city may keep a height limit no lower than the zone’s${localH ? ` (${fmt(localH)} ft here)` : ''}` : 'The city’s standards cannot physically preclude HCD’s default density'} — § 65852.28(b)(2)(A)</div></th><td class="num">${singleFamily && localH ? `≥ ${fmt(localH)} ft` : 'see note'}</td></tr>
    <tr><th>Side and rear setbacks<div class="from">At most 4 ft from the original lot lines; none between the homes beyond the Building Code — § 65852.28(b)(2)(C), (E); § 65852.21(b)(2)(B)</div></th><td class="num">≤ 4 ft</td></tr>
    <tr><th>Parking<div class="from">${esc(x.parking.text)} Parking cannot be required to be covered or enclosed — § 65852.28(b)(2)(D), (F); § 65852.21(c)(1)</div></th><td class="num">${x.parking.spaces === 0 ? 'none' : '≤ 1 per home'}</td></tr>
  </table>`;
  const partsCard = x.parts ? `<div class="card"><h2>Each original parcel as its own subdivision</h2>
    <p>The SHRA’s limits of 10 lots and 10 homes, and its lot-size and minimum-homes tests, apply to “the lot proposed to be subdivided.” Each of this site’s existing legal parcels can be subdivided under its own map instead of merging them first, so ${x.parts.length} parcels allow up to ${fmt(10 * x.parts.length)} homes rather than 10. Unlike an SB 9 urban lot split, which bars splitting a parcel next to one the owner (or anyone acting in concert) has already split, the SHRA has no rule against subdividing adjacent parcels. <span class="cite">§ 66499.41(a)(1)(A), (a)(2), (a)(5); compare § 66411.7(a)(3)(H)</span></p>
    <table class="std"><tr><th>Parcel</th><th class="num">Lot</th><th class="num">Fewest homes</th><th class="num">Homes</th><th class="num">Floor area the city must allow</th></tr>
    ${x.parts.map((q) => `<tr><td>${esc(q.apn || 'Parcel')}${q.address ? `<div class="from">${esc(q.address)}</div>` : ''}</td><td class="num">${fmt(q.lotSqFt)} sq ft</td><td class="num">${q.minUnits == null ? '—' : fmt(Math.max(q.minUnits, 1))}</td><td class="num">${q.homes ? fmt(q.homes) : `none<div class="from">${esc(q.why.join('; '))}</div>`}</td><td class="num">${q.floorAreaSqFt ? `${fmt(q.floorAreaSqFt)} sq ft (FAR ${q.far})` : '—'}</td></tr>`).join('')}
    <tr><th>Site</th><td class="num">${fmt(lotSqFt)} sq ft</td><td></td><td class="num"><b>${fmt(x.parts.reduce((a, q) => a + q.homes, 0))}</b></td><td class="num">${fmt(x.parts.reduce((a, q) => a + (q.floorAreaSqFt || 0), 0) || null)}${x.parts.some((q) => q.floorAreaSqFt) ? ' sq ft' : ''}</td></tr></table>
    <p class="fine">Each parcel needs its own parcel or tentative map, and none may itself have been created under the SHRA or by an SB 9 lot split. Each parcel’s project must meet the minimum homes for its own size and any inclusionary ordinance on its own homes. The city may require side and rear setbacks of up to 4 ft from each original lot line, which may include the lines between these parcels. The urban-surroundings and site checks below were run for the site as a whole; strictly, each parcel’s own perimeter decides the 75% test. <span class="cite">§ 66499.41(a)(2)(B), (a)(2)(D), (a)(5), (a)(7); § 65852.28(b)(2)(E); § 65852.21(b)(2)(B)</span></p></div>` : '';
  return `<div class="card verdict ${x.status === 'fails' ? 'excluded' : 'statute'}" id="shra-slot"><h3>Small-lot subdivision (SHRA): ${verdict}</h3>
    <p class="muted">Split ${x.plan.mode === 'each' ? 'each of the site’s parcels' : 'the lot'} into up to 10 lots with up to 10 homes, approved ministerially (no hearing) within 60 days or deemed approved. <span class="cite">§ 66499.41(a), (c); § 65852.28(c)</span></p></div>
  <div class="card"><h2>What it allows on this ${x.parts ? 'site' : 'lot'}</h2>${build}
    <p class="fine">Other objective zoning, subdivision and design standards still apply where they do not conflict, and so does any inclusionary housing ordinance. The city can deny the map only on a written finding of a specific, adverse impact on health or safety that cannot be mitigated. <span class="cite">§ 66499.41(a)(7), (d), (f)</span></p></div>
  ${partsCard}
  <div class="card"><h2>Eligibility</h2>
    <ul class="ab-list">${x.criteria.filter((c) => !c.id.startsWith('a6-')).map((c) => criterionLi(c, c.source || c.links?.length ? `<div class="fine src">${srcLinks(c)}</div>` : '')).join('')}${a6Row(x.criteria.filter((c) => c.id.startsWith('a6-')).map((c) => ({ ...c, cite: c.cite })))}</ul>
    <p class="fine">Not in any public data, so not checked: water and sewer service, whether the lot was itself created under the SHRA, and Ellis Act withdrawals in the past 15 years. <span class="cite">§ 66499.41(a)(2)(D), (a)(8)(D), (a)(12)</span></p>
    <p class="fine">Statute: ${leginfo('66499.41', 'Gov. Code § 66499.41')} and ${leginfo('65852.28', '§ 65852.28')} (Starter Home Revitalization Act; SB 684, 2023, and SB 1123, 2024, as amended by SB 1090, 2026), in effect until January 1, 2030. Text checked against the Legislative Counsel’s database.</p>
  </div>`;
}

/** The parcels making up the site, and the controls to add or remove one (handled in app.js). */
function siteBlock(p) {
  const list = p.site
    ? `<p class="site-head"><b>One site of ${p.site.length} parcels.</b> Every route below treats them as one lot of ${fmt(p.lotSqFt)} sq ft; where the parcels are zoned differently, each zone is listed and the comparison uses the most permissive.</p>
    <ul class="plain siteparcels">${p.site.map((x) => `<li>${esc(x.apn || 'Parcel')}${x.address ? ` · ${esc(x.address)}` : ''} · ${fmt(x.lotSqFt)} sq ft${x.pointIndex != null ? ` <button type="button" class="linkbtn" data-site-remove="${x.pointIndex}">remove</button>` : ''}</li>`).join('')}</ul>`
    : '';
  return `<div class="site">${list}<button type="button" class="linkbtn" data-site-add>+ Add an adjacent parcel to this site</button> <span class="fine">(or shift-click it on the map)</span></div>`;
}

export function renderReport(r, { standardsDoc } = {}) {
  const p = r.parcel;
  const regime = r.regime;
  const zoning = r.zoning?.code ? `<dt>Zoning</dt><dd>${esc(r.zoning.code)} <span class="fine">(details below)</span></dd>` : '';
  const warnings = [
    ...(p.stale ? p.sourceNotes : []),
    ...(r.mpo?.draft ? [`${r.mpo.name} labels its SB 79 map as DRAFT.`] : []),
    ...(regime.notes || []),
    ...(r.zonesRemovedByPopulation?.length ? ['The ½-mile band was removed because the city has fewer than 35,000 residents.'] : []),
    ...(r.zones.some((z) => z.flags?.includes('commuter-rail-hcd-method')) ? ['CR* = commuter-rail zone qualifying under HCD’s advisory method (all services at a station counted together). The statute’s per-service reading may differ.'] : []),
    ...(r.zones.some((z) => z.flags?.includes('computed-adjacency')) ? ['200-ft adjacency computed from the MPO’s stop points, because this MPO does not publish a 200-ft layer.'] : []),
  ];
  const otherRules = r.provisions
    .filter((pv) => pv.id !== 'unincorporated' || !r.jurisdiction.incorporated)
    .map((pv) => `<li>${esc(pv.text)} <span class="cite">${esc(pv.cite)}</span></li>`)
    .join('');

  return `
  <div class="card">
    <p class="addr">${p.site ? `${esc(p.site[0].address || p.site[0].apn || 'Parcel')} and ${p.site.length - 1} more parcel${p.site.length > 2 ? 's' : ''}` : esc(p.address || r.input.geocoded?.label || 'Parcel')}</p>
    ${r.input.geocoded ? `<p class="matched">Your search “${esc(r.input.geocoded.query || '')}” matched <b>${esc(r.input.geocoded.label)}</b> (${esc(r.input.geocoded.type || 'match')}, score ${Math.round(r.input.geocoded.score)}).</p>` : ''}
    <dl class="kv">
      <dt>APN</dt><dd>${esc(p.apn || p.id || '—')}</dd>
      <dt>Jurisdiction</dt><dd>${esc(r.jurisdiction.name)}</dd>
      <dt>County</dt><dd>${esc(r.county.name)}</dd>
      <dt>Lot area</dt><dd>${fmt(p.lotSqFt)} sq ft${p.site ? ` <span class="fine">(${p.site.length} parcels combined)</span>` : ''}</dd>
      ${p.use ? `<dt>Assessor use</dt><dd>${esc(p.use)}</dd>` : ''}
      ${zoning}
      ${housingElementLine(r.housingElement)}
    </dl>
    ${siteBlock(p)}
  </div>

  ${compareCard(r, undefined)}

  <div class="lawtabs" role="tablist">
    <button role="tab" data-law="local" aria-selected="false">Local zoning<span class="sub">No state law</span></button>
    <button role="tab" data-law="sb79" aria-selected="true">SB 79<span class="sub">${!r.mpo ? 'Not in this county' : r.regime?.regime === 'error' ? 'Zone map unavailable' : esc(zoneText(r))}</span></button>
    <button role="tab" data-law="ab2011" aria-selected="false">AB 2011<span class="sub">Commercial corridors</span><span class="tabbadge" id="ab2011-tabbadge"></span></button>
    <button role="tab" data-law="ab1893" aria-selected="false">HAA<span class="sub">Housing Accountability Act</span><span class="tabbadge">${ab1893TabBadge(r)}</span></button>
    <button role="tab" data-law="shra" aria-selected="false">SHRA<span class="sub">Small-lot subdivision</span><span class="tabbadge" id="shra-tabbadge"></span></button>
  </div>

  <section class="law" data-law="local" role="tabpanel" hidden>
  <p class="lawhead">Local zoning — what the city’s own base zoning allows, before any state law</p>
  ${localStandardsCard(r)}
  ${zoningSourceCard(r.zoning)}
  </section>

  <section class="law" data-law="sb79" role="tabpanel">
  <p class="lawhead">SB 79 (Gov. Code §§ 65912.155–65912.162) — what SB 79 allows on this parcel</p>
  ${r.mpo ? sb79Body(r, { regime, warnings, otherRules, standardsDoc }) : sb79NotApplicableCard(r, warnings)}
  </section>

  <section class="law" data-law="ab2011" role="tabpanel" hidden>
  <p class="lawhead">AB 2011 (Gov. Code §§ 65912.100–65912.140) — a separate law; a project uses SB 79 or AB 2011, not both</p>
  ${ab2011Card(r)}
  </section>

  <section class="law" data-law="ab1893" role="tabpanel" hidden>
  <p class="lawhead">Housing Accountability Act (Gov. Code § 65589.5) — what the city must approve on this parcel, including the builder’s remedy (AB 1893)</p>
  ${ab1893Card(r)}
  </section>

  <section class="law" data-law="shra" role="tabpanel" hidden>
  <p class="lawhead">Starter Home Revitalization Act (Gov. Code §§ 66499.41, 65852.28) — up to 10 homes on their own small lots</p>
  ${shraCard(r, undefined)}
  </section>

  <div class="card"><h2>Sources queried</h2>
    <ul class="plain fine">
      <li>Parcel: ${link(p.sourceUrl, p.publisher)}</li>
      ${r.mpo ? `<li>TOD zones &amp; stops: ${link(r.mpo.mapPage, r.mpo.name)}</li>` : '<li>TOD zones: none (SB 79 does not apply in this county)</li>'}
      <li>City/county limits: California Department of Technology</li>
      <li>Fire hazard zones: CAL FIRE — Office of the State Fire Marshal</li>
      <li>Site exclusions: Coastal Commission, Department of Conservation (FMMP, California Geological Survey), USFWS, DTSC, FEMA, CDFW — linked from each result</li>
      <li>Major transit stops: Caltrans (statewide, from transit agencies’ GTFS schedules); very low vehicle travel areas: the MPO’s VMT layer (MTC, SACOG, SANDAG, Fresno COG, Madera CTC, BCAG, a Merced County tool), SBCTA’s city comparisons, or the City of Los Angeles</li>
      <li>High-resource areas: CTCAC/HCD Opportunity Map${r.opportunity?.source?.edition ? `, ${esc(r.opportunity.source.edition)} edition` : ''} (${link('https://www.treasurer.ca.gov/ctcac/opportunity.asp', 'CTCAC')}); census tracts and block groups: U.S. Census Bureau TIGERweb</li>
      <li>Housing element: ${r.housingElement?.source ? link(r.housingElement.source.dataset, 'HCD Housing Element Compliance Report (data.ca.gov)') : 'HCD'}; default densities: ${link('https://www.hcd.ca.gov/community-development/housing-element/housing-element-memos/docs/defaultdensity2020censusupdate.pdf', 'HCD memo of Mar. 21, 2022')}</li>
      <li>Zoning: ${r.zoning?.source ? link(r.zoning.source.url, r.zoning.source.publisher) : 'none available for this jurisdiction'}</li>
      <li>AB 2011: county parcels (street widths), Caltrans road classification, Census Bureau urban areas — linked in the AB 2011 tab</li>
      <li>Generated ${esc(new Date(r.generatedAt).toLocaleString())}</li>
    </ul>
    ${r.errors.length ? `<div class="err">${r.errors.map(esc).join('<br>')}</div>` : ''}
    <p class="disclaimer"><b>Not legal advice.</b> These results come from public data read automatically and may be wrong, incomplete, or out of date. Before buying land or investing in a project, have a land-use attorney review the site and confirm everything with the city or county planning department.</p>
  </div>`;
}

export { KIND_LABEL };
