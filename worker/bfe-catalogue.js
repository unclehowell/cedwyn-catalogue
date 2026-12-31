// bfe-catalogue 2.4.0 — serves unclehowell/cedwyn-catalogue (main) at https://bucklerfamily.estate/catalogue/
// and 301s the old catalogue.bucklerfamily.estate host there (path and query kept). Owner 6 Nov 2026 09:48: no
// subdomains, paths of bucklerfamily.estate. Files come from the repo (edge-cached 2 min), so a push is live within minutes.
// 2.0.0 (10 Nov 2026, cedwyn-catalogue#32): a record address (?id=EV-…) carries its own link-preview tags (og:/twitter:
// title, description, image) written here, so a shared link shows the record's own preview picture; og/<ID>.jpg serves
// that picture (decoded from the repo's thumbs/trN.json shards; since 2.2.0 pending records carry no picture); file/<ID>
// opens the record's own file (its PDF or image, read from where the catalogue's thumbs/rec-index.json says it lives;
// only files listed there). Nothing else on the zone is touched. Records are read, never written. — Sion's Tab agent
// 2.1.0 (10 Nov 2026, cedwyn-catalogue#34): logos/<key>.png serves a self-hosted institution logo (decoded from the repo's
// logos/logos.json; logos/map.json maps each email record to its logo). An email record's link preview (og:image, and
// og/<ID>.jpg) is that logo, or the neutral email picture for personal, private or unlisted mail. No third-party logo service.
// 2.1.1: og:image size for a logo is its real 192 x 192.
// 2.4.0 (12 Dec 2026): server-rendered email record pages read the canonical public core index and email part files directly; the Worker does not depend on a lagging API index for EV email deep links.\n// 2.2.0 (11 Nov 2026): no pencil-sketch picture any more. A record whose file is pending gets no og:image at all (title and
// description only, twitter:card summary); og/<ID>.jpg answers 404 for it. sketch/og-pending.jpg is no longer read. — Sion's Tab agent
const VERSION = '2.5.1'; // 2.4.1 (19 Dec 2026, #82): Linked records show the other end of a link, so a citation links back to its parcel (PL-000N)
const SRC = 'https://raw.githubusercontent.com/unclehowell/cedwyn-catalogue/main/';
const APEX = 'https://bucklerfamily.estate';
const BASE = '/catalogue/';
const API = APEX + '/api/catalogue/';
const SITE = 'Great House, Cedwyn Estate records';
const TYPES = { html: 'text/html; charset=utf-8', js: 'application/javascript; charset=utf-8', mjs: 'application/javascript; charset=utf-8',
  json: 'application/json; charset=utf-8', css: 'text/css; charset=utf-8', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg',
  jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', ico: 'image/x-icon', txt: 'text/plain; charset=utf-8', xml: 'application/xml; charset=utf-8',
  webmanifest: 'application/manifest+json', woff2: 'font/woff2', pdf: 'application/pdf' };
const HIDDEN = new Set(['CNAME', '.nojekyll']);
const IDRE = /^[A-Z]{2,4}(-[A-Z]{2,4})?-\d{3,7}$/;
function hdrs(type, maxAge) {
  return { 'content-type': type, 'cache-control': 'public, max-age=' + maxAge, 'x-content-type-options': 'nosniff',
    'access-control-allow-origin': '*', 'referrer-policy': 'no-referrer', 'x-bfe-catalogue': VERSION };
}
function clean(s) { return String(s == null ? '' : s).replace(/[<>&"]/g, ''); }
function displayTitle(r) {
  const raw = String(r && (r.title || r.id) || '').replace(/\s+/g, ' ').trim();
  if (raw.length <= 92) return raw;
  const prefix = /^(.{24,92}?)(?:\s*[:\u2014\u2013]\s+)/.exec(raw);
  if (prefix && prefix[1].trim().length >= 24) return prefix[1].trim() + '…';
  let cut = raw.slice(0, 88).replace(/\s+\S*$/, '').replace(/[,:;\u2014\u2013-]+$/, '').trim();
  if (cut.length < 32) cut = raw.slice(0, 88).trim();
  return cut + '…';
}
function page(status, title, msg) {
  return new Response('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + clean(title) + ' · Catalogue</title>' +
    '<p style="font:16px/1.5 system-ui,sans-serif;margin:24px">' + msg + ' <a href="' + BASE + '">Open the catalogue</a>.</p>',
    { status: status, headers: hdrs('text/html; charset=utf-8', 60) });
}
function notFound(path) { return page(404, 'Not found', 'Not found: ' + clean(path) + '.'); }
async function repoJSON(name) {
  const r = await fetch(SRC + name, { cf: { cacheTtl: 120, cacheEverything: true } });
  if (!r.ok) return null;
  try { return await r.json(); } catch (e) { return null; }
}
async function recIndex() { const d = await repoJSON('thumbs/rec-index.json'); return (d && d.items) || {}; }
async function logoMap() { return (await repoJSON('logos/map.json')) || { rec: {}, logos: {} }; }
async function logoKey(id) { const M = await logoMap(), k = (M.rec || {})[id]; return k && (M.logos || {})[k] ? k : 'email'; }
async function logoPNG(key, method) {
  const L = ((await repoJSON('logos/logos.json')) || {}).items || {}, d = L[key];
  const m = d && /^data:image\/png;base64,(.*)$/.exec(d);
  if (!m) return notFound(BASE + 'logos/' + key + '.png');
  const bin = Uint8Array.from(atob(m[1]), c => c.charCodeAt(0));
  return new Response(method === 'HEAD' ? null : bin, { status: 200, headers: hdrs('image/png', 86400) });
}
function isEmailId(id) { const m = /^EV-(\d+)$/.exec(id); return !!m && +m[1] >= 906; }
async function ogImage(id) {
  if (isEmailId(id)) return logoPNG(await logoKey(id), 'GET');
  const R = await recIndex(), x = R[id];
  if (x && x.s != null) {
    const sh = await repoJSON('thumbs/t' + x.s + '.json'), d = sh && sh[id];
    if (d && d.startsWith('data:image/')) {
      const m = /^data:(image\/[a-z]+);base64,(.*)$/.exec(d);
      if (m) { const bin = Uint8Array.from(atob(m[2]), c => c.charCodeAt(0)); return new Response(bin, { status: 200, headers: hdrs(m[1], 3600) }); }
    }
  }
  return notFound(BASE + 'og/' + id + '.jpg');   // 2.2.0: a pending record has no preview picture
}
async function openFile(id, method) {
  const R = await recIndex(), x = R[id];
  if (!x || !x.u || !(x.k === 'pdf' || x.k === 'img')) return page(404, id, 'The file for record <b>' + clean(id) + '</b> is pending: it is not held on this site yet. <a href="' + BASE + '?id=' + encodeURIComponent(id) + '">Back to the record</a>.');
  if (/^https:\/\/([a-z0-9-]+\.)*bucklerfamily\.estate\//i.test(x.u)) return Response.redirect(x.u, 302);   // already on this site
  const up = await fetch(x.u, { headers: { 'user-agent': 'Mozilla/5.0 (bucklerfamily.estate catalogue file)' }, cf: { cacheTtl: 86400, cacheEverything: true } });
  if (!up.ok) return page(502, id, 'The file for record <b>' + clean(id) + '</b> could not be read just now (' + up.status + '). Please try again in a minute. <a href="' + BASE + '?id=' + encodeURIComponent(id) + '">Back to the record</a>.');
  let type = up.headers.get('content-type') || (x.k === 'pdf' ? 'application/pdf' : 'image/jpeg');
  if (/octet-stream|text\/plain/.test(type) && x.k === 'pdf') type = 'application/pdf';
  const ext = type.includes('pdf') ? 'pdf' : (type.split('/')[1] || 'jpg').replace('jpeg', 'jpg').split(';')[0];
  const h = hdrs(type, 86400); h['content-disposition'] = 'inline; filename="' + id + '.' + ext + '"';
  return new Response(method === 'HEAD' ? null : up.body, { status: 200, headers: h });
}
async function recordMeta(id) {
  // title and description come from thumbs/og-meta.json (copied from the catalogue at build time: a Worker cannot read the
  // catalogue API on its own zone); a record added since then gets its id and a plain line until the next build
  const M = ((await repoJSON('thumbs/og-meta.json')) || {}).items || {}, e = M[id] || null;
  const R = await recIndex(), x = R[id] || null;
  const priv = !!(e && e[2]);
  let title = displayTitle({ title: e ? e[0] : 'Record ' + id });
  let desc = (e && e[1]) || 'A record in the Great House, Cedwyn Estate catalogue.';
  const real = !!(x && x.s != null && !priv);
  if (isEmailId(id)) {
    const core = await coreEmailRecord(id).catch(() => null);
    if (core) { title = core.item.title || title; desc = core.item.summary || desc; }
    const k = await logoKey(id);
    return { title, desc, img: APEX + BASE + 'logos/' + k + '.png', w: 192, h: 192, real: k !== 'email', type: 'image/png', logo: true };
  }
  if (!real) return { title, desc, img: '', real: false };   // 2.2.0: no placeholder picture for a pending record
  return { title, desc, img: APEX + BASE + 'og/' + encodeURIComponent(id) + '.jpg', w: x.w, h: x.h, real };
}
class Attr { constructor(v) { this.v = v; } element(e) { e.setAttribute('content', this.v); } }
class Txt { constructor(v) { this.v = v; } element(e) { e.setInnerContent(this.v); } }
class Head { constructor(tags) { this.tags = tags; } element(e) { e.append(this.tags, { html: true }); } }
function q(s) { return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
async function withMeta(resp, id) {
  const m = await recordMeta(id), url = APEX + BASE + '?id=' + encodeURIComponent(id);
  const tags = '\n<meta property="og:type" content="article"><meta property="og:site_name" content="' + q(SITE) + '">' +
    '<meta property="og:title" content="' + q(m.title) + '"><meta property="og:description" content="' + q(m.desc) + '">' +
    '<meta property="og:url" content="' + q(url) + '"><link rel="canonical" href="' + q(url) + '">' +
    (m.img ? '<meta property="og:image" content="' + q(m.img) + '"><meta property="og:image:secure_url" content="' + q(m.img) + '"><meta property="og:image:type" content="' + (m.type || 'image/jpeg') + '">' +
    (m.w ? '<meta property="og:image:width" content="' + m.w + '"><meta property="og:image:height" content="' + m.h + '">' : '') +
    '<meta property="og:image:alt" content="' + q(m.logo ? (m.real ? 'Institution logo for ' : 'Email picture for ') + m.title : 'Preview of ' + m.title) + '">' : '') +
    '<meta name="twitter:card" content="' + (m.logo || !m.img ? 'summary' : 'summary_large_image') + '"><meta name="twitter:title" content="' + q(m.title) + '">' +
    '<meta name="twitter:description" content="' + q(m.desc) + '">' + (m.img ? '<meta name="twitter:image" content="' + q(m.img) + '">' : '') + '\n';
  return new HTMLRewriter().on('title', new Txt(m.title + ' · ' + SITE)).on('meta[name="description"]', new Attr(m.desc)).on('head', new Head(tags)).transform(resp);
}

const FALLBACK_PAGE_SIZE = 30;
function fallbackPrivate(r) {
  const d = r && r.data || {};
  return /privately|subject[- ]access|personal data|personal material|\bSAR\b/i.test(
    [r && r.status, d.label, r && r.holder, d.type, r && r.title].join(' ').replace(/FOI\/EIR\/SAR/g, 'FOI')
  );
}
function fallbackKindLabel(k) {
  return String(k || '').replace(/[_-]+/g, ' ');
}
function fallbackSourceAssessmentText(r) {
  const d = r && r.data || {};
  let list = d.source_assessments || r.source_assessments || d.source_assessment || r.source_assessment || [];
  if (!Array.isArray(list)) list = [list];
  return list.filter(a => a && typeof a === 'object').slice(0, 12).map(a => {
    const letter = String(a.source_reliability || 'F').toUpperCase();
    const number = Number.isInteger(Number(a.information_credibility)) ? Number(a.information_credibility) : 6;
    const scope = a.assessment_scope === 'statement_level' ? 'statement-level' : 'record-level screen';
    const relationship = String(a.source_relationship || 'unknown').replace(/_/g, ' ');
    const relationshipBasis = String(a.source_relationship_basis || '').trim();
    const status = String(a.review_status || a.assessment_status || 'not assessed').replace(/_/g, ' ');
    const sourceBasis = String(a.source_reliability_basis || '').trim();
    const infoBasis = String(a.information_credibility_basis || '').trim();
    return letter + number + ' (source reliability / information credibility); ' + scope +
      '; relationship: ' + relationship + '; status: ' + status +
      (sourceBasis ? '; source basis: ' + sourceBasis : '') +
      (infoBasis ? '; proposition basis: ' + infoBasis : '') +
      (relationshipBasis ? '; relationship/directness basis: ' + relationshipBasis : '') +
      (a.limitations ? '; limits: ' + String(a.limitations) : '');
  }).join(' | ');
}
function fallbackRecordRows(r) {
  const d = r.data || {};
  const rows = [
    ['ID', r.id + (r.alias ? ' (' + r.alias + ')' : '')],
    ['Kind', fallbackKindLabel(r.kind)],
    ['Full catalogue title', r.title || ''],
    ['Date', r.date_display || ''],
    ['Status', r.status || ''],
    ['Holder', r.holder || '']
  ];
  if (!fallbackPrivate(r)) rows.push(
    ['Type', d.type || ''],
    ['Evidence label', d.label || ''],
    ['Reference', d.their_ref || d.reference || ''],
    ['Evidence grade', d.evidence_grade ? d.evidence_grade + (d.grade_note ? ' — ' + d.grade_note : '') : ''],
    ['Source assessment (separate A-F / 1-6 axes)', fallbackSourceAssessmentText(r)],
    ['How to obtain', d.obtain || '']
  );
  return rows.filter(x => x[1] !== '').map(x =>
    '<tr><th scope="row">' + q(x[0]) + '</th><td>' + q(x[1]) + '</td></tr>'
  ).join('');
}
function fallbackRecordHTML(r, links) {
  if (!r) return fallbackErrorHTML('That public catalogue record could not be found.', '/catalogue/');
  const d = r.data || {};
  const id = String(r.id || '');
  const privateRecord = fallbackPrivate(r);
  const emailRecord = String(r.kind || '').toLowerCase() === 'email';
  const title = String(r.title || id);
  let out = '<p class="backrow"><a class="backic" aria-label="Back to search" title="Back" href="/catalogue/">≪</a></p>' +
    '<h1 style="font-size:1.02rem;margin:.1em 0 .4em">' + q(id) + ': ' + q(displayTitle(r)) + '</h1>' +
    '<p class="muted">This record page is server-rendered. JavaScript adds the full interactive preview and browsing features but is not required to read this page.</p>' +
    '<h2>Record details</h2><table class="ghf-ev-table"><tbody>' + fallbackRecordRows(r) + '</tbody></table>';
  if (privateRecord) {
    out += '<p class="muted">This item is held privately. This accessible view is limited to its public catalogue metadata.</p>';
  } else if (emailRecord) {
    out += '<h2>Description</h2><p class="muted">This is a correspondence record. The no-script view deliberately omits message headers and transcript text; the interactive viewer applies the record-specific redaction rules.</p>';
  } else {
    const descriptions = [r.summary, d.description && d.description !== r.summary ? d.description : '', d.provenance]
      .filter(x => typeof x === 'string' && x.trim());
    out += '<h2>Description</h2>' + (descriptions.length
      ? descriptions.map(x => '<p>' + q(x) + '</p>').join('')
      : '<p class="nya">Description not yet added.</p>');
    if (typeof r.body === 'string' && r.body) {
      const body = r.body.slice(0, 30000);
      out += '<h2>Transcript</h2><details><summary>Show transcript</summary><blockquote class="verbatim">' +
        q(body) + '</blockquote></details>';
      if (r.body.length > body.length) out += '<p class="muted">The transcript is shortened in this server-rendered view. The record JSON contains the complete public text.</p>';
    } else {
      out += '<h2>Transcript</h2><p class="nya">Transcript not yet added.</p>';
    }
  }
  const targets = Array.from(new Set((links || []).map(l => {
    const target = String((l && (l.target || l.to || (String(l.src || '').toUpperCase() === id.toUpperCase() ? l.dst : l.src))) || '').toUpperCase();
    return target !== id.toUpperCase() && IDRE.test(target) ? target : '';
  }).filter(Boolean))).sort();
  if (targets.length) out += '<h2>Linked records</h2><ul class="linked">' + targets.map(x =>
    '<li><a href="/catalogue/?id=' + encodeURIComponent(x) + '"><b>' + q(x) + '</b><span data-reltitle="' + q(x) + '"></span></a></li>'
  ).join('') + '</ul>';
  if (typeof r.page === 'string' && r.page.charAt(0) === '/' && r.page.indexOf('//') !== 0) {
    out += '<p class="muted">Related site page: <a href="' + q(r.page) + '">' + q(r.page) + '</a></p>';
  }
  if (!privateRecord && !emailRecord) {
    out += '<p class="muted">Raw public record: <a href="' + q(API + encodeURIComponent(id)) + '">JSON</a></p>';
  }
  out += '<p class="muted"><a href="/catalogue/">Return to catalogue search</a></p>';
  return out;
}
function fallbackErrorHTML(message, retry) {
  return '<section class="err" role="alert"><h1>Catalogue temporarily unavailable</h1><p>' + q(message) +
    '</p><p><a href="' + q(retry || '/catalogue/') + '">Retry this page</a> · ' +
    '<a href="/api/catalogue">Open the machine-readable catalogue</a></p></section>';
}
function fallbackListHTML(data, url, params, query, kind, offset) {
  const rows = Array.isArray(data.items) ? data.items : [];
  const total = Number(data.total || 0);
  const start = rows.length ? offset + 1 : 0;
  const end = offset + rows.length;
  const pageURL = nextOffset => {
    const p = new URLSearchParams();
    if (query) p.set('q', query);
    if (kind) p.set('kind', kind);
    if (nextOffset > 0) p.set('offset', String(nextOffset));
    return BASE + (p.toString() ? '?' + p.toString() : '');
  };
  const opts = (Array.isArray(data.kinds) ? data.kinds : []).map(k => {
    const value = String(k.kind || '');
    return '<option value="' + q(value) + '"' + (value === kind ? ' selected' : '') + '>' +
      q(fallbackKindLabel(value)) + ' (' + Number(k.n || 0) + ')</option>';
  }).join('');
  const cards = rows.map(r => {
    const id = String(r.id || '');
    if (!IDRE.test(id)) return '';
    const title = String(r.title || id);
    const meta = [r.date_display, fallbackKindLabel(r.kind), r.status].filter(Boolean).join(' · ');
    const summary = fallbackPrivate(r) || r.kind === 'email' ? '' : String(r.summary || '');
    return '<a class="rec" href="' + BASE + '?id=' + encodeURIComponent(id) + '">' +
      '<span class="id">' + q(id) + '</span><span class="t">' + q(title) + '</span>' +
      (meta ? '<span class="m">' + q(meta) + '</span>' : '') +
      (summary && r.kind !== 'email' ? '<span class="m">' + q(summary.slice(0, 420)) + '</span>' : '') +
      '</a>';
  }).join('');
  const apiURL = '/api/catalogue?' + params.toString();
  let out = '<h1>Great House, Cedwyn Estate records</h1>' +
    '<p class="muted">Public catalogue records, rendered in the page HTML. JavaScript is optional; when enabled it adds interactive search, previews and filters.</p>' +
    '<form class="controls" role="search" action="' + BASE + '" method="get">' +
    '<label for="catalogue-nojs-q">Search records</label>' +
    '<input id="catalogue-nojs-q" type="search" name="q" value="' + q(query) + '" placeholder="Title or record ID">' +
    '<label for="catalogue-nojs-kind">Record kind</label><select id="catalogue-nojs-kind" name="kind"><option value="">All kinds</option>' +
    opts + '</select><button class="more" type="submit">Search</button></form>' +
    '<p class="muted">Showing ' + start + '–' + end + ' of ' + total + ' public records. ' +
    '<a href="' + q(apiURL) + '">JSON for this page</a></p>';
  out += cards || '<p class="none">No public records match this search.</p>';
  out += '<nav aria-label="Catalogue pages" class="controls">';
  if (offset > 0) out += '<a class="rec" rel="prev" href="' + q(pageURL(Math.max(0, offset - FALLBACK_PAGE_SIZE))) + '">← Previous ' + FALLBACK_PAGE_SIZE + '</a>';
  if (end < total && rows.length) out += '<a class="rec" rel="next" href="' + q(pageURL(offset + rows.length)) + '">Next ' + FALLBACK_PAGE_SIZE + ' →</a>';
  out += '</nav><p class="muted">Machine-readable index: <a href="' + q(apiURL) + '">catalogue JSON</a>.</p>';
  return out;
}
const CORE_EMAILS = 'https://raw.githubusercontent.com/unclehowell/bucklerfamily-estate/main/data/core/records/emails/';
let coreEmailIndexP = null;
const coreEmailPartP = Object.create(null);

async function coreEmailJSON(name) {
  const response = await fetch(CORE_EMAILS + name, { cf: { cacheTtl: 300, cacheEverything: true } });
  if (!response.ok) throw new Error('central email record source returned HTTP ' + response.status);
  return response.json();
}
function coreEmailIndex() {
  if (!coreEmailIndexP) coreEmailIndexP = coreEmailJSON('index.json').catch(error => {
    coreEmailIndexP = null;
    throw error;
  });
  return coreEmailIndexP;
}
function coreEmailPart(part) {
  const file = 'emails-' + String(part).padStart(2, '0') + '.json';
  if (!coreEmailPartP[part]) coreEmailPartP[part] = coreEmailJSON(file).catch(error => {
    delete coreEmailPartP[part];
    throw error;
  });
  return coreEmailPartP[part];
}
function coreEmailItem(record) {
  const e = record.email || {};
  const p = record.provenance || {};
  const institutions = Array.isArray(e.institutions)
    ? e.institutions.map(x => ({ name: String((x && x.name) || '') })).filter(x => x.name)
    : [];
  return {
    id: record.id,
    kind: 'email',
    alias: Array.isArray(record.aliases) ? (record.aliases[0] || null) : null,
    title: record.title || record.id,
    date_display: (record.date || {}).display || '',
    date_sort: (record.date || {}).sort || '',
    status: record.transcript_status || 'not yet transcribed',
    holder: p.holder || '',
    body: null,
    summary: record.description || '',
    page: typeof record.page === 'string' ? record.page : null,
    updated: record.updated || null,
    rev: record.rev || 1,
    data: {
      type: 'Email',
      label: 'EMAIL',
      reference: p.reference || '',
      email: {
        direction: e.direction || '',
        datetime: e.datetime || '',
        institutions,
        from: e.from || '',
        subject: e.subject || '',
        transcript_public: !!e.transcript_public,
        headers_only: !!e.headers_only,
        attachments: Number(e.attachments || 0)
      },
      sources: Array.isArray(record.sources) ? record.sources : [],
      detail: Array.isArray(record.detail) ? record.detail : [],
      scope: record.scope || {}
    }
  };
}
async function coreEmailRecord(id) {
  if (!/^EV-\d{4,}$/.test(String(id || ''))) return null;
  const index = await coreEmailIndex();
  const row = (index.records || []).find(item => item && item[0] === id);
  if (!row) return null;
  const part = Number(row[8]);
  if (!Number.isSafeInteger(part) || part < 1 || part > 99) return null;
  const shard = await coreEmailPart(part);
  const record = (shard.records || []).find(item => item && item.id === id);
  if (!record || record.public !== true) return null;
  const item = coreEmailItem(record);
  const related = Array.isArray(record.related) ? record.related : [];
  return {
    item,
    links: related.map(target => ({ dst: typeof target === 'string' ? target : target && (target.id || target.dst || target.target) })).filter(link => link.dst)
  };
}

async function catalogueFallback(url) {
  const id = (url.searchParams.get('id') || '').trim().toUpperCase();
  if (id) {
    if (!IDRE.test(id)) return fallbackErrorHTML('The requested record reference is not in the expected format.', '/catalogue/');
    // Email IDs use the canonical public core records, matching the browser's emGet() fallback.
    const email = await coreEmailRecord(id).catch(() => null);
    if (email) return fallbackRecordHTML(email.item, email.links);
    const response = await fetch(API + encodeURIComponent(id), { headers: { accept: 'application/json' } });
    if (response.status === 404) return fallbackErrorHTML('No public record was found for ' + id + '.', '/catalogue/');
    if (!response.ok) return fallbackErrorHTML('The record service returned HTTP ' + response.status + '.', url.pathname + url.search);
    const payload = await response.json();
    return fallbackRecordHTML(payload.item, payload.links);
  }
  const query = (url.searchParams.get('q') || '').trim().slice(0, 120);
  const kindRaw = (url.searchParams.get('kind') || '').trim();
  const kind = /^[A-Za-z_-]{1,48}$/.test(kindRaw) ? kindRaw : '';
  const requestedOffset = Number(url.searchParams.get('offset') || 0);
  const offset = Number.isFinite(requestedOffset) ? Math.max(0, Math.min(100000, Math.floor(requestedOffset))) : 0;
  const params = new URLSearchParams();
  params.set('limit', String(FALLBACK_PAGE_SIZE));
  params.set('offset', String(offset));
  if (query) params.set('q', query);
  if (kind) params.set('kind', kind);
  const response = await fetch(APEX + '/api/catalogue?' + params.toString(), { headers: { accept: 'application/json' } });
  if (!response.ok) return fallbackErrorHTML('The catalogue service returned HTTP ' + response.status + '.', url.pathname + url.search);
  return fallbackListHTML(await response.json(), url, params, query, kind, offset);
}
async function withCatalogueFallback(resp, url) {
  let inner;
  try {
    inner = await catalogueFallback(url);
  } catch (e) {
    inner = fallbackErrorHTML('The catalogue could not be read just now. Please retry in a moment.', url.pathname + url.search);
  }
  return new HTMLRewriter().on('main#app', {
    element(element) { element.setInnerContent(inner, { html: true }); }
  }).transform(resp);
}

export default {
  async fetch(request) {
    const u = new URL(request.url);
    if (u.hostname !== 'bucklerfamily.estate') {
      const p = u.pathname === '/' ? '' : u.pathname.replace(/^\/+/, '');
      return Response.redirect(APEX + BASE + p + u.search, 301);
    }
    if (u.pathname === BASE.slice(0, -1)) return Response.redirect(APEX + BASE + u.search, 301);
    if (!u.pathname.startsWith(BASE)) return notFound(u.pathname);
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Method not allowed', { status: 405, headers: { allow: 'GET, HEAD' } });
    let rest = decodeURIComponent(u.pathname.slice(BASE.length));
    let m = /^og\/([A-Za-z0-9-]+)\.jpg$/.exec(rest);
    if (m) return ogImage(m[1].toUpperCase());
    m = /^logos\/([a-z0-9-]+)\.png$/.exec(rest);
    if (m) return logoPNG(m[1], request.method);
    m = /^file\/([A-Za-z0-9-]+)(\.[a-z]+)?$/.exec(rest);
    if (m) return openFile(m[1].toUpperCase(), request.method);
    if (rest === '' || rest.endsWith('/')) rest += 'index.html';
    if (rest.split('/').some(s => s === '..' || s === '.' || s.startsWith('.') && s !== '.well-known') || HIDDEN.has(rest)) return notFound(u.pathname);
    const ext = (rest.split('.').pop() || '').toLowerCase();
    const type = TYPES[ext] || 'application/octet-stream';
    const up = await fetch(SRC + rest.split('/').map(encodeURIComponent).join('/'), { cf: { cacheTtl: 120, cacheEverything: true } });
    if (up.status === 404) return notFound(u.pathname);
    if (!up.ok) return new Response('The catalogue files could not be read just now (' + up.status + '). Please try again in a minute.', { status: 502, headers: hdrs('text/plain; charset=utf-8', 0) });
    const maxAge = ext === 'html' ? 60 : 300;
    let resp = new Response(request.method === 'HEAD' ? null : up.body, { status: 200, headers: hdrs(type, maxAge) });
    const id = (u.searchParams.get('id') || '').trim().toUpperCase();
    if (rest === 'index.html' && request.method === 'GET') {
      try { resp = await withCatalogueFallback(resp, u); } catch (e) {}
      if (id && IDRE.test(id)) { try { resp = await withMeta(resp, id); } catch (e) {} }
    }
    return resp;
  }
};
