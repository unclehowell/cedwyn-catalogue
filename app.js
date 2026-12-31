/* Cedwyn records browser v0.23.0 (was the catalogue browser) — one front end for every record in the central catalogue.
   Records are read live (REST /api/catalogue today; a GraphQL endpoint can be switched in via CONFIG or ?source=graphql&endpoint=...).
   Record page schema (v0.9.0, 9 Nov 2026, cedwyn-catalogue#30): preview or placeholder + link to the artifact -> record details
   (date, our catalogue reference, where the original(s) are, each linked to OUR archived copy) -> Description -> Transcript (text
   records) -> Interpretation (the schema title). Only an archived-copy entry (?src=) links to the live website, then to the
   public Internet Archive copy. Nothing here edits a record.
   v0.3.0: Google-style search with tabs (All · Web · Images · Videos · Blog · Books) and a preview image per result; sources.json is a display/classification map only.
   v0.5.0: the standard site header; a Google-style home (logo, search box, Search button; v0.6.0 drops "I'm feeling lucky" for a Trending row); tabs All · Web · Images · Videos · PDF · Books · Blog
   with galleries for Images, Videos and PDF front pages; real preview thumbnails (thumbs/index.json + thumbs/tN.json, derived WebP copies, never record data);
   a typed card wherever no picture exists. Records are still read live and never edited here. — Tab agent
   v0.16.0 (11 Nov 2026): the pencil-sketch "artist's impression" placeholders are gone (record pages, result thumbnails, the Videos
   tab and the recon/ and sketch/ images): a record with no file held here shows its own data and the line "File pending", and a
   result with no picture shows its typed card. The generator code (docSketch, filmSketch, placeholderFrame, reconFig) is removed. — Sion's Tab agent
   v0.15.0 (11 Nov 2026, cedwyn-catalogue#38): every result's first line is the record's own date, then a short label of at most 4 words
   (labelOf(): a fixed display mapping over kind, type and title; nothing written into records); the old "Records · kind · type" line is gone. — Sion's Tab agent
   v0.14.0 (11 Nov 2026, cedwyn-catalogue#37): no share buttons on search results (only on an open record or source page, under its preview);
   each result shows the record's own date, never the catalogue entry date, which moves to the record page ("Added to catalogue"). — Sion's Tab agent
   v0.12.0 (10 Nov 2026, cedwyn-catalogue#34): transcripts start collapsed ("Show transcript", <details>); email records show the institution's logo
   (self-hosted, logos/map.json) or a neutral email picture. — Tab agent
   v0.10.0 (10 Nov 2026): an Emails tab beside Web, Images and Videos — every email in the case correspondence is its own record (kind email, ids in the EV series from EV-0906),
   read from the central catalogue like every other record; inbox-style rows; record page adds an Email block. — Tab agent
   v0.8.0 (8 Nov 2026, removed in v0.16.0): every filler is a scene composed from the site's own photographs (the Great House, Mary Williams, the Williams plan),
   drawn as one black-and-white graphite pencil sketch and labelled "Artist's impression — not the original"; the two footage records show TV-news
   frames (1974: a reporter interviewing Mary Williams in front of the Great House; 1988: the farmhouse as reported); real thumbnails carry the same
   pencil look through the SVG filter #pencil applied by CSS. Full-size originals and opened PDFs stay unfiltered.
   v0.7.0 (8 Nov 2026; its sketch frames removed in v0.16.0): Videos shows catalogued footage records only (social clips removed), each with a 4:3 pencil-sketch TV frame
   (scanlines, grain, a PLACEHOLDER tag, a lower third from the record's own title and date); a record with no file gets a graphite
   artist's impression whose words come only from its own fields, labelled as reconstructed; every result opens a page whose
   address carries its UID (?id=);
   a source file that a record describes folds into that record (sources.json 'rec' index); other sources are labelled
   'Uncatalogued source' and open ?src=<key>. Record page: UID and title, preview, description, transcript, interpretation. — Tab agent    v0.18.0 (28 Nov 2026): every record and archived-source page now renders a provisional, explicitly metadata-based interpretation when no authored interpretation exists; it separates catalogue description from source examination and states the limits. Authored record/page interpretations take precedence. The fallback is a visible research placeholder, not a claim that the underlying source has been read.
   v0.17.0 (12 Nov 2026, cedwyn-catalogue#39): a TBD (to be determined) result type after PDF (it folds into More on a phone).
   TBD results use the Images gallery layout with a TBD card; a TBD entry page shows what is not yet known and "Cited by": every page
   statement carrying a TBD marker, each linked to that marker's own anchor (page#tbd-NNNN-n). Page data in tbd.json; no record edited.
*/
(function () {
  'use strict';
  var CONFIG = {
    source: 'rest',                                            // 'rest' | 'graphql'
    rest: 'https://bucklerfamily.estate/api/catalogue',  // GET ?limit&offset[&kind] -> {total,items}; GET /<id> -> {item,links}
    graphql: null,                                             // e.g. 'https://bucklerfamily.estate/api/graphql' once it exists
    pages: 'pages.json'                                        // page-only extras (interpretation text, public-safe extracts); never record data
  };
  var P = new URLSearchParams(location.search);
  if (P.get('source') === 'graphql' && P.get('endpoint')) { CONFIG.source = 'graphql'; CONFIG.graphql = P.get('endpoint'); }
  var KINDS = { tbd: 'TBD (to be determined)', email: 'Email', evidence: 'Evidence', artifact: 'Artifact', missing_record: 'Missing record', person: 'Person', catalogue_candidate: 'Candidate', media: 'Media item', forensic_assessment: 'Forensic assessment', place: 'Parcel' };
  var app = document.getElementById('app');
  function reveal(){ document.documentElement.classList.add('ready'); }
  function revealAfterHydrate(){ var done=false; function go(){ if(!done){done=true;reveal();} } setTimeout(go,1800); hydrate(app).then(go,go); }

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var IDRE = /\b(FA|EV|MR|MED|AR|PE|CC|EM|TBD|PL)-\d{3,4}\b/g;
  function linkIds(html, self) { return html.replace(IDRE, function (m) { return m === self ? m : '<a href="?id=' + m + '">' + m + '</a>'; }); }
  function txt(s, self) { var h = esc(s); if (window.CedwynTags) h = CedwynTags.linkMentions(h); return linkIds(h, self); }
  function getJSON(u) { return fetch(u, { headers: { accept: 'application/json' } }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }); }

  /* ---- data layer: two interchangeable sources with the same shape ---- */
  var Sources = {
    rest: {
      list: function () {
        var out = [];
        function page(off) {
          return getJSON(CONFIG.rest + '?limit=500&offset=' + off).then(function (d) {
            out = out.concat(d.items || []);
            if ((d.items || []).length && out.length < (d.total || 0)) return page(out.length);
            return out;
          });
        }
        return page(0);
      },
      get: function (id) { return getJSON(CONFIG.rest + '/' + encodeURIComponent(id)).then(function (d) { return { item: d.item, links: d.links || [] }; }); }
    },
    graphql: {
      q: function (query, variables) {
        return fetch(CONFIG.graphql, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ query: query, variables: variables || {} }) })
          .then(function (r) { return r.json(); }).then(function (j) { if (j.errors) throw new Error(j.errors[0].message); return j.data; });
      },
      F: 'id kind alias title dateDisplay dateSort status holder summary body page updated rev interpretation data',
      map: function (r) { if (!r) return r; return { id: r.id, kind: r.kind, alias: r.alias, title: r.title, date_display: r.dateDisplay, date_sort: r.dateSort, status: r.status, holder: r.holder, summary: r.summary, body: r.body, page: r.page, updated: r.updated, rev: r.rev, interpretation: r.interpretation, data: typeof r.data === 'string' ? JSON.parse(r.data) : (r.data || {}) }; },
      list: function () { var s = this; return s.q('query{search(q:"",limit:5000){' + s.F + '}}').then(function (d) { return d.search.map(s.map); }); },
      get: function (id) { var s = this; return s.q('query($id:ID!){record(id:$id){' + s.F + ' links{rel target}}}', { id: id }).then(function (d) { var r = d.record; return { item: s.map(r), links: (r && r.links) || [] }; }); }
    }
  };

  /* ---- v0.10.0 (10 Nov 2026): email records (kind email, ids in the EV series from EV-0906), one catalogue record per message (core schema 0.4.0).
     The central catalogue serves them through the REST API once loaded; until the API has kind=email rows, they are read from the
     central repository's public core files (unclehowell/bucklerfamily-estate/data/core/records/emails/: index.json + emails-NN.json). Same row shape either way. */
  var EMAILS = 'https://raw.githubusercontent.com/unclehowell/bucklerfamily-estate/' + (/^\/catalogue-preview\//.test(location.pathname) || P.get('emails') === 'staged' ? 'catalogue-emails-v0.4.0' : 'main') + '/data/core/records/emails/';
  var emIndexP = null, emPartP = {};
  function emIndex() { return emIndexP || (emIndexP = getJSON(EMAILS + 'index.json').catch(function () { return { records: [] }; })); }
  function emRowFromIndex(x) {                               // [id, datetime, s|r, institutions[], from, subject, thread, transcript_public, part, attachments]
    var sent = x[2] === 's', who = (x[3] || []).join(', ') || 'an unlisted correspondent', d = String(x[1] || '').slice(0, 10);
    return { id: x[0], kind: 'email', alias: null, title: (sent ? 'Email to ' : 'Email from ') + who + (d ? ' (' + emDate(d) + ')' : ''), date_display: d ? emDate(d) : '', date_sort: d,
      status: x[13] ? 'headers only (subject-access correspondence)' : x[7] ? 'transcript public' + (x[12] ? ' (' + x[12] + ' passage' + (x[12] === 1 ? '' : 's') + ' redacted)' : '') : 'not yet transcribed', holder: 'Cedwyn email archive', body: null,
      summary: 'Subject: ' + (x[5] || '(no subject)'), page: null,
      data: { type: 'Email', label: 'EMAIL', email: { direction: sent ? 'sent' : 'received', datetime: x[1], institutions: (x[3] || []).map(function (n) { return { name: n }; }), from: x[4] || '', subject: x[5], thread_id: x[6], transcript_public: !!x[7], headers_only: !!x[13], attachments: x[9] || 0 }, part: x[8] }, updated: null, rev: 1 };
  }
  function emRowFromRecord(r) {                              // core record -> the catalogue row shape the API serves (body = public transcript)
    var e = r.email || {};
    return { id: r.id, kind: 'email', alias: (r.aliases || [])[0] || null, title: r.title, date_display: (r.date || {}).display, date_sort: (r.date || {}).sort,
      status: r.transcript_status, holder: (r.provenance || {}).holder, body: r.transcript || null, summary: r.description, page: null,
      data: { type: 'Email', label: 'EMAIL', reference: (r.provenance || {}).reference, email: e, sources: r.sources || [] }, updated: r.updated, rev: r.rev };
  }
  var MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  /* v0.10.1 (10 Nov 2026): redaction. Removed passages arrive from the build as black blocks (U+2588); the originals are never published.
     Each block is drawn as a black box; hovering, tapping or focusing it shows the label with the request link. */
  var RDX_LABEL = 'Redacted. The uncensored original costs £9.99.';
  function rdx(html, id) {
    var rid = id || P.get('id') || '';
    return String(html).replace(/\u2588+/g, function () {
      return '<span class="rdx" tabindex="0" role="button" aria-label="' + RDX_LABEL + '"><span class="rdl" role="tooltip">' + RDX_LABEL +
        ' <a href="/catalogue/request-original/?id=' + encodeURIComponent(rid) + '">Request the original</a></span></span>';
    });
  }
  function rdxPlain(html) { return String(html).replace(/\u2588+/g, '<span class="rdx rdx-s" title="' + RDX_LABEL + ' Open the record to request it."></span>'); }
  function emDate(d) { var p = String(d).split('-'); return p.length === 3 ? (+p[2]) + ' ' + MON[+p[1] - 1] + ' ' + p[0] : d; }
  function emGet(id) {
    return emIndex().then(function (ix) {
      var x = (ix.records || []).filter(function (y) { return y[0] === id; })[0]; if (!x) return null;
      var n = ('0' + x[8]).slice(-2);
      return (emPartP[n] || (emPartP[n] = getJSON(EMAILS + 'emails-' + n + '.json'))).then(function (sh) {
        var r = (sh.records || []).filter(function (y) { return y.id === id; })[0]; return r ? { item: emRowFromRecord(r), links: [] } : null;
      });
    });
  }
  (function () {
    var L = Sources.rest.list, G = Sources.rest.get;
    Sources.rest.list = function () {
      return L.apply(this, arguments).then(function (items) {
        if (items.some(function (r) { return r.kind === 'email'; })) return items;
        return emIndex().then(function (ix) { return items.concat((ix.records || []).map(emRowFromIndex)); });
      });
    };
    Sources.rest.get = function (id) {
      if (!/^EV-\d+$/.test(id) || +id.slice(3) < 906) return G.apply(this, arguments);   // emails are EV-0906 onwards (one numbering format, owner 10 Nov 2026)
      var self = this, args = arguments;
      return emGet(id).then(function (d) { return d || G.apply(self, args); }, function () { return G.apply(self, args); })   // v0.10.2: the record file carries the transcript; the API row is metadata only
        .then(function (d) { if (!d) throw new Error('not found'); return d; });
    };
  })();
  (function () {                                             // email row and record styles
    var s = document.createElement('style');
    s.textContent = '.mres{border-top:1px solid rgba(127,127,127,.25)}.mr{display:grid;grid-template-columns:4.6rem minmax(0,1fr);gap:.2rem .7rem;padding:.7rem 0;border-bottom:1px solid rgba(127,127,127,.25)}' +
      '.mr .md{font-size:.78rem;opacity:.75;line-height:1.3}.mr .mdir{display:block;font-size:.7rem;letter-spacing:.08em;text-transform:uppercase}.mr .mw{font-size:.82rem;opacity:.8;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
      '.mr .ms{display:block;font-weight:500;overflow-wrap:anywhere}.mr .mid{font-size:.75rem;opacity:.7}.mhead{margin:0 0 1rem}.mhead dt{font-size:.72rem;letter-spacing:.1em;text-transform:uppercase;opacity:.7;margin-top:.5rem}.mhead dd{margin:0;overflow-wrap:anywhere}' +
      '.rdx{display:inline-block;position:relative;background:#000;color:#000;min-width:3.2em;height:1.05em;vertical-align:-.15em;border-radius:2px;cursor:pointer;margin:0 .1em}' +
      '.rdx:focus{outline:2px solid #d9a441}.rdx .rdl{display:none;position:absolute;left:0;top:1.4em;z-index:20;width:15rem;max-width:80vw;padding:.55rem .7rem;background:#fff8e6;color:#1d1d24;border:1px solid #d9a441;border-radius:6px;font-size:.85rem;line-height:1.35;box-shadow:0 2px 10px rgba(0,0,0,.2);white-space:normal}' +
      '.rdx:hover .rdl,.rdx:focus .rdl,.rdx:focus-within .rdl{display:block}.rdx .rdl a{color:#7a3b12;font-weight:600}.rdx-s{min-width:2.4em}';
    document.head.appendChild(s);
  })();
  /* v0.12.0 (10 Nov 2026, cedwyn-catalogue#34): a transcript is always collapsed on load, opened by its own "Show transcript" control
     (<details>/<summary>: works without script). Email records show the logo of the institution on the other side of the exchange,
     worked out from its mail domain and self-hosted in logos/ (logos/map.json: record -> logo); personal mail domains, private
     individuals and unlisted correspondents keep the neutral email picture logos/email.png. Display only: no record is changed. */
  function trx(inner) {
    return '<details class="trx"><summary><span class="trs">Show transcript</span><span class="trh">Hide transcript</span></summary>' + inner + '</details>';
  }
  var LG = { rec: {}, logos: {} }, LGBASE = 'logos/';
  var logosP = getJSON(LGBASE + 'map.json?v=' + Math.floor(Date.now() / 300000)).then(function (d) { LG = d || LG; LG.rec = LG.rec || {}; LG.logos = LG.logos || {}; return LG; }).catch(function () { return LG; });
  function logoOf(id) { var k = LG.rec[id]; return k && LG.logos[k] ? { src: LGBASE + k + '.png', n: LG.logos[k] } : { src: LGBASE + 'email.png', n: '' }; }
  function logoImg(id, cls) { var o = logoOf(id); return '<img class="lgimg' + (cls ? ' ' + cls : '') + '" src="' + esc(o.src) + '" alt="' + esc(o.n ? 'Logo: ' + o.n : 'Email') + '" loading="lazy" decoding="async" width="64" height="64">'; }
  (function () {
    var s = document.createElement('style');
    s.textContent = 'details.trx{margin:.3rem 0 1rem;border:1px solid rgba(127,127,127,.35);border-radius:8px;padding:0 .8rem}details.trx>summary{cursor:pointer;padding:.65rem 0;font-weight:600;list-style:none;color:var(--acc,#7a3b12)}' +
      'details.trx>summary::-webkit-details-marker{display:none}details.trx>summary::before{content:"\\25B8";display:inline-block;margin-right:.45rem;transition:transform .15s}details.trx[open]>summary::before{transform:rotate(90deg)}' +
      'details.trx .trh,details.trx[open] .trs{display:none}details.trx[open] .trh{display:inline}details.trx>summary:focus-visible{outline:2px solid #d9a441;outline-offset:2px}' +
      '.th img.lgimg{object-fit:contain;background:#fff;padding:10%;box-sizing:border-box}.mr{grid-template-columns:2.6rem 4.6rem minmax(0,1fr)}.mr .mlg{width:2.6rem;height:2.6rem;border-radius:6px;overflow:hidden;border:1px solid rgba(127,127,127,.25);background:#fff}' +
      '.mr .mlg img{width:100%;height:100%;object-fit:contain;display:block;padding:8%;box-sizing:border-box}.mfig{display:flex;align-items:center;gap:.7rem;margin:0 0 .8rem}.mfig img{width:64px;height:64px;object-fit:contain;background:#fff;border:1px solid rgba(127,127,127,.3);border-radius:10px;padding:6px;box-sizing:border-box}.mfig figcaption{font-size:.85rem;opacity:.8}';
    document.head.appendChild(s);
  })();
  function emailRow(it) {
    var e = (it.r && it.r.data && it.r.data.email) || {}, sent = e.direction === 'sent', who = (e.institutions || []).map(function (x) { return x.name; }).join(', ') || 'Unlisted correspondent';
    return '<article class="mr"><a class="mlg" href="?id=' + esc(it.id) + '" tabindex="-1" aria-hidden="true">' + logoImg(it.id) + '</a><div class="md">' + esc(it.r.date_display || '') + '<span class="mdir">' + (sent ? '→ sent' : '← received') + '</span></div><div>' +
      '<div class="mw">' + esc((sent ? 'To ' : 'From ') + who) + (e.from && !sent ? ' · ' + rdxPlain(esc(e.from)) : '') + '</div>' +
      '<a class="ms" href="?id=' + esc(it.id) + '">' + rdxPlain(esc(e.subject || '(no subject)')) + '</a>' +
      dependBadge(it) + '<span class="mid">' + esc(it.id) + (e.attachments ? ' · ' + e.attachments + ' attachment' + (e.attachments === 1 ? '' : 's') : '') + (e.transcript_public ? '' : e.headers_only ? ' · headers only' : ' · not yet transcribed') + '</span></div></article>';
  }
  function emailBlock(r) {
    var e = (r.data || {}).email || {}, sent = e.direction === 'sent', who = (e.institutions || []).map(function (x) { return x.name; }).join(', ');
    var src = ((r.data || {}).sources || [])[0];
    var lo = logoOf(r.id);
    return '<h2>Email</h2><figure class="mfig">' + logoImg(r.id) + '<figcaption>' + (lo.n ? esc(lo.n) + ' (logo from its own website, matched by the mail domain)' : 'No institution logo: personal, private or unlisted mail') + '</figcaption></figure><dl class="mhead"><dt>' + (sent ? 'Sent to' : 'Received from') + '</dt><dd>' + esc(who || 'an unlisted correspondent') + (e.from && !sent ? ' (' + rdx(esc(e.from), r.id) + ')' : '') + '</dd>' +
      '<dt>Date and time (UTC)</dt><dd>' + esc(String(e.datetime || '').replace('T', ' ').replace('Z', '')) + '</dd><dt>Subject line</dt><dd>' + rdx(esc(e.subject || '(no subject)'), r.id) + '</dd>' +
      (e.attachments ? '<dt>Attachments</dt><dd>' + e.attachments + '</dd>' : '') + '<dt>Transcript</dt><dd>' + esc(r.status || '') + '</dd>' +
      (e.headers_only ? '<dt>Original</dt><dd><a href="/catalogue/request-original/?id=' + encodeURIComponent(r.id) + '">Request the uncensored original (£9.99)</a></dd>' : '') +
      (src && src.href ? '<dt>Archive copy</dt><dd><a href="' + esc(src.href) + '" rel="noopener">' + esc(src.href.split('/').pop()) + '</a></dd>' : '') + '</dl>';
  }
  var SRC = Sources[CONFIG.source] || Sources.rest;
  var pagesP = getJSON(CONFIG.pages + '?v=' + Math.floor(Date.now() / 300000)).catch(function () { return {}; });
  var presP = getJSON('preservation.json?v=' + Math.floor(Date.now() / 300000)).catch(function () { return { records: {}, custodians: [] }; });
  /* v0.17.0 (12 Nov 2026, cedwyn-catalogue#39): TBD (to be determined) entries. tbd.json is page data only: for each TBD id, the short
     label its page markers carry, a plain note of what is not yet known, related record ids, and "cited by": every page statement that
     carries a TBD marker, with the marker's own anchor (page#tbd-NNNN-n). A TBD id that the catalogue does not serve yet is shown as a
     proposed entry. Nothing here edits a record. — Sion's Tab agent */
  var tbdP = getJSON('tbd.json?v=' + Math.floor(Date.now() / 300000)).catch(function () { return { entries: {} }; });

  /* ---- search (v0.5.0): Google-style home, tabs, galleries, real thumbnails ---- */
  var all = null, shown = 60;
  var TABS = [['all', 'All'], ['web', 'Web'], ['images', 'Images'], ['videos', 'Videos'], ['pdf', 'PDF'], ['tbd', 'TBD'], ['news', 'News'], ['emails', 'Emails'], ['books', 'Books'], ['blog', 'Blog']];
  var PIN = { all: 1, web: 1, images: 1, videos: 1, pdf: 1 };   // v0.13.0: always on the row; the tabs after them fold into "More" as width runs out
  var IMGRE = /image|photo|map|plan\b|drawing|aerial|postcard|sketch|png|jpe?g/i, BOOKRE = /book|trade directory|library item/i, WEBRE = /web page|press|website|newspaper/i, PDFRE = /\bpdf\b/i;
  var VQ = '?v=0.9.0-' + Math.floor(Date.now() / 300000);
  var extraP = Promise.all([getJSON('sources.json' + VQ).catch(function () { return { items: [], cat: {}, recon: [] }; }),
    getJSON('sources-books.json' + VQ).catch(function () { return { items: [] }; })]).then(function (a) { a[0].items = (a[0].items || []).concat(a[1].items || []); return a[0]; });
  /* thumbnails: a small index (key -> shard, source type, original URL, video duration) and shards of WebP data URIs, fetched only when shown */
  var TI = {}, RC = [], shardP = {};
  var thumbsP = Promise.all([getJSON('thumbs/index.json' + VQ).catch(function () { return {}; }), getJSON('thumbs/rec-index.json' + VQ).catch(function () { return {}; })]).then(function (a) {
    var d = a[0] || {}; TI = d.items || {}; RC = d.recon || [];
    var R = (a[1] || {}).items || {};                         // v0.11.0: each record's own preview, cut from its file
    Object.keys(R).forEach(function (id) { var o = TI[id] || {}, x = R[id]; TI[id] = { k: x.k || o.k, u: x.u || o.u, s: x.s, c: x.how, previewLabel: x.previewLabel || '', openLabel: x.openLabel || '', embedPdf: x.embedPdf === true, pdfTitle: x.pdfTitle || '' }; });
    return TI;
  });
  function shard(n) { if (!shardP[n]) shardP[n] = getJSON('thumbs/t' + n + '.json' + VQ).catch(function () { return {}; }); return shardP[n]; }
  function hydrate(root) {
    return Promise.all([].map.call((root || document).querySelectorAll('img[data-tk]'), function (im) {
      var k = im.getAttribute('data-tk'), e = TI[k];
      if (!e || e.s == null) { im.remove(); return null; }
      return shard(e.s).then(function (s) { if (s[k]) { im.src = s[k]; im.removeAttribute('data-tk'); im.classList.add('thloaded'); var sk=im.parentNode&&im.parentNode.querySelector('.ailab'); if(sk)sk.remove(); } else im.remove(); });
    }));
  }
  /* v0.9.0 (9 Nov 2026, cedwyn-catalogue#30): record page schema. Every link to where an original lives goes to OUR archived copy
     (its catalogue entry, ?src=); only an archived-copy entry links out, to the live website and then to the public Internet Archive copy. */
  var WBI = 'https://wayback.bucklerfamily.estate/websites/index.json', WB = { byOrig: {}, byCopy: {} };
  function nurl(u) { return String(u || '').split(' (')[0].replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/[#].*$/, '').replace(/\/+$/, '').toLowerCase(); }
  var wbP = getJSON(WBI).then(function (d) {
    (d.items || []).forEach(function (e) {
      if (!e.url || !e.latest) return;
      var copy = 'https://wayback.bucklerfamily.estate' + e.latest, o = { orig: e.url, copy: copy, t: e.title, dt: e.captured, v: e.version };
      WB.byOrig[nurl(e.url)] = o; WB.byCopy[nurl(copy)] = o; WB.byCopy[nurl(copy.replace(/latest\.html$/, ''))] = o;
    });
    return WB;
  }).catch(function () { return WB; });
  function ours(u) { return /^(https?:\/\/)?([a-z0-9-]+\.)*bucklerfamily\.estate(\/|$)/i.test(String(u || '')) || String(u || '').charAt(0) === '/'; }
  function copyOf(u) {                                       // -> {copy, orig, key} our archived copy of u, or null
    if (!u) return null;
    var w = WB.byCopy[nurl(u)];
    if (w) return { copy: w.copy, orig: w.orig, key: skey(String(u).split(' (')[0]), dt: w.dt };
    if (ours(u)) return { copy: String(u).split(' (')[0], orig: null, key: skey(String(u).split(' (')[0]) };
    w = WB.byOrig[nurl(u)];
    return w ? { copy: w.copy, orig: w.orig, key: skey(w.copy), dt: w.dt } : null;
  }
  function wbMachine(u) { return 'https://web.archive.org/web/*/' + String(u || '').replace(/^https?:\/\//i, ''); }
  function skey(u) {                                         // same key the thumbnail builder used: 'S' + first 10 hex of sha1(url)
    return 'S' + sha1(u).slice(0, 10);
  }
  function sha1(str) {
    function rotl(n, s) { return n << s | n >>> 32 - s; }
    var b = unescape(encodeURIComponent(str)), i, w = [], l = b.length, H = [0x67452301, 0xEFCDAB89, 0x98BADCFE, 0x10325476, 0xC3D2E1F0];
    for (i = 0; i < l; i++) w[i >> 2] |= b.charCodeAt(i) << (24 - (i % 4) * 8);
    w[l >> 2] |= 0x80 << (24 - (l % 4) * 8); w[((l + 8 >> 6) + 1) * 16 - 1] = l * 8;
    for (var j = 0; j < w.length; j += 16) {
      var a = H[0], bb = H[1], c = H[2], d = H[3], e = H[4], W = [];
      for (i = 0; i < 80; i++) {
        W[i] = i < 16 ? (w[j + i] | 0) : rotl(W[i - 3] ^ W[i - 8] ^ W[i - 14] ^ W[i - 16], 1);
        var f = i < 20 ? (bb & c | ~bb & d) + 0x5A827999 : i < 40 ? (bb ^ c ^ d) + 0x6ED9EBA1 : i < 60 ? (bb & c | bb & d | c & d) + 0x8F1BBCDC : (bb ^ c ^ d) + 0xCA62C1D6;
        var t = (rotl(a, 5) + f + e + W[i]) | 0; e = d; d = c; c = rotl(bb, 30); bb = a; a = t;
      }
      H[0] = H[0] + a | 0; H[1] = H[1] + bb | 0; H[2] = H[2] + c | 0; H[3] = H[3] + d | 0; H[4] = H[4] + e | 0;
    }
    return H.map(function (x) { return ('00000000' + (x >>> 0).toString(16)).slice(-8); }).join('');
  }



  /* ---- v0.7.0 (8 Nov 2026): footage records, record UID pages, uncatalogued sources (the sketch placeholders were removed in v0.16.0) ---- */
  // Footage = a catalogued record whose type or medium is film/video/broadcast, or whose title names a film or a broadcaster.
  // Secondary/analysis entries about footage are not footage. Social-media clips (sources.json tab 'videos') are not records and are not shown.
  var FOOT_T = /\b(film|films|footage|video|videocassette|broadcast|newsreel|television|cine)\b|\b(HTV|ITV|BBC|S4C|TWW)\b/i,
      FOOT_D = /\b(film|footage|video|broadcast|newsreel|television|audiovisual|moving image)\b/i;
  function isFootage(r) {
    var d = r.data || {};
    if (/analysis|secondary/i.test(String(d.label || ''))) return false;
    return FOOT_D.test([d.type, d.medium].join(' ')) || FOOT_T.test(String(r.title || ''));
  }
  // v0.14.0 (11 Nov 2026, cedwyn-catalogue#37): a result shows the RECORD's own date (date_display, else date_sort), never the date the
  // entry was added to the catalogue (updated); a record stated as undated / date not recorded shows no date. — Sion's Tab agent
  var MON3 = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function recDate(r) {
    if (!r) return '';
    var s = String(r.date_display || '').split(/[;(]/)[0].trim();
    if (s.length > 48) s = s.slice(0, 48).replace(/\s+\S*$/, '') + '\u2026';
    if (s) return /undated|not recorded|unknown|not known|not shown|not stated|not given|not yet found|no date/i.test(s) && !/\d{3,4}/.test(s) ? '' : s;
    var m = /^(\d{4})(?:-(\d{2}))?/.exec(String(r.date_sort || ''));
    if (!m || m[1] === '0000') return '';
    return (m[2] && +m[2] >= 1 && +m[2] <= 12 ? MON3[+m[2] - 1] + ' ' : '') + m[1];
  }
  function resDate(it) { if (it.r) return recDate(it.r) || (it.mail ? String(it.dt || '').slice(0, 10) : ''); return it.dt ? String(it.dt).slice(0, 10) : ''; }
  function addedOn(s) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || '')); return m ? (+m[3]) + ' ' + MON3[+m[2] - 1] + ' ' + m[1] : String(s || '').slice(0, 10); }

  // v0.15.0 (11 Nov 2026, cedwyn-catalogue#38): each result's first line is the record's own date, then a short plain label (at most 4 words) of what the
  // item is, worked out here from the record's kind, type and title by the fixed rules below. Display only: no label is written into
  // any record. No rule matches -> no label (never the old "Records · kind · type" line). — Sion's Tab agent
  var LBT = [                                                 // [label, test on the record's type]
    ['Court record', /court record|chancery|pleading/], ['Court judgment', /judgment|law-report|law report/], ['Legal commentary', /legal commentary/],
    ['Statutory instrument', /statutory instrument/], ['Act of Parliament', /\bstatute/], ['Parliamentary notice', /parliamentary/],
    ['Gazette notice', /gazette|official journal/], ['Fee schedule', /fee schedule|price list/], ['FOI review response', /internal review/],
    ['FOI response letter', /foi response letter/], ['SAR response', /\bsar response/], ['FOI reply', /foi reply|foi response|email\/foi/],
    ['Procedure leaflet', /procedure leaflet/], ['Finding aid', /finding aid/], ['Spreadsheet', /spreadsheet|\bxlsx?\b/],
    ['Council minutes', /minutes/], ['Map extract', /map extract|map screenshot/], ['Map or plan', /map\/plan|\bplan\b/], ['Map', /\bmaps?\b/],
    ['Released document', /released document/], ['Tenancy agreement', /tenancy|lease/], ['Deed', /\bdeeds?\b/],
    ['Land Registry record', /land registry/], ['Company register entry', /company register/], ['Planning record', /planning/],
    ['Monument record', /monument record/], ['Survey report', /survey/], ['Analysis chart', /analysis chart/], ['Analysis table', /analysis table/],
    ['Family account', /oral|family account/], ['Trade directory', /directory/], ['Printed charters', /charters/], ['Book extract', /\bbook\b/],
    ['Newspaper extract', /snippet/], ['Newspaper reports', /newspaper reports|press reports/], ['Newspaper report', /newspaper|\bpress\b/],
    ['Journal article', /journal/], ['Blog post', /\bblog/], ['Video', /youtube|\bvideo/], ['Social media post', /\bsocial\b/],
    ['Tithe record', /tithe/], ['Manorial record', /manorial/], ['Company record', /compan(y|ies)/], ['Heritage record', /heritage|listing record|listed building|designation/],
    ['Act of Parliament', /legislation|\bact\b/], ['Magazine article', /periodical|article/], ['Research note', /research|\bnote\b/],
    ['Sale particulars', /sale catalogue|auction|particulars/], ['Conveyance', /conveyance|contract for sale|covenant|title/], ['Petition', /petition/],
    ['Consultation paper', /consultation/], ['Printed records', /edited record|record volume/], ['Government file', /government|council papers/],
    ['Archive file', /archive (series|item|piece|file)|archive files|series listing/], ['Letting record', /letting/], ['Web page', /web page/],
    ['Order form', /order form|request form/], ['Charity register entry', /charity register/], ['Research thesis', /thesis/],
    ['Database record', /database/], ['Data extract', /change log|\bcsv\b/], ['Family statement', /statement/], ['Official report', /official report/],
    ['Historical source', /early source|early county|printed secondary|secondary account/], ['Reference list', /secondary reference/],
    ['Archive catalogue entry', /catalogue/], ['Image', /\bimage\b|\bjpe?g\b|\bpng\b/],
    ['Photograph', /\bphoto/], ['Letter', /\bletter\b/], ['Official record', /official record/], ['Email', /\bemail\b/], ['Document', /\bpdf\b|\bodt\b|\bdocument\b/]
  ];
  var LBX = [                                                 // [label, test on the title], for catalogue entries, correspondence and untyped records
    ['Witness statement', /^witness statement/], ['FOI request', /^whatdotheyknow/], ['Probate entry', /\bprobate\b/], ['Census entry', /\bcensus\b/],
    ['Monument record', /coflein|\bher \d|historic environment record|national monuments record/], ['Museum object', /museum|amgueddfa/],
    ['Community archive item', /people's collection/], ['Social media post', /facebook|instagram|twitter|tiktok/], ['House price data', /zoopla|price-paid|sold house/],
    ['Textbook extract', /textbook/], ['Sales brochure', /brochure/], ['Fee schedule', /fee schedule|price list/], ['Diary', /\bdiary\b/],
    ['SAR correspondence', /\bsar\b|subject access/], ['FOI correspondence', /\bfoi\b|\beir\b|freedom of information|environmental information/],
    ['Complaint correspondence', /complain/], ['Newspaper extract', /snippet/],
    ['Newspaper report', /\becho\b|\btimes\b|\bherald\b|\bstar\b|\bnews\b|\bpost,|\bmail,|\bgazette\b|\bpress cutting|newspaper|\bweekly\b/],
    ['Encyclopedia article', /wikipedia|wikishire/], ['Photograph', /wikimedia commons|\.jpe?g\b/], ['Heritage listing', /listed buildings/],
    ['Council web page', /community council/], ['Order form', /order form/], ['Building specification', /finishes schedule|specification/],
    ['Membership card', /membership card/], ['Boundary record', /boundary record/], ['Estate record', /estate records/], ['Textbook extract', /university press/],
    ['Image', /archive image/],
    ['Title abstract', /abstract of title/], ['Estate accounts', /receipts and payments|\baccounts\b|rental/], ['Agreement', /\bagreement\b/],
    ['Archaeology report', /archaeolog|excavation/], ['Video footage', /footage/], ['Title papers', /title papers|title deeds/], ['Place-name notes', /place-name/],
    ['Map', /\bmaps?\b|\bplan of\b/], ['Photograph', /\bphoto/], ['Report', /\breport\b/], ['Book extract', /\bbook\b|printed page/],
    ['Scanned document', /scanned|\bpdf\b/], ['Letter', /\bletter\b/]
  ];
  var LBR = [['Painted reconstruction', /painted reconstruction/], ['Colourised photograph', /colouri[sz]ed/], ['Artist reconstruction', /reconstruction|pencil sketch|drawing/], ['Photograph', /photograph/]],
      LBA = LBX.filter(function (x) { return /^(Monument record|Museum object|Community archive item)$/.test(x[0]); }),
      LBC = LBX.filter(function (x) { return /^(SAR|FOI|Complaint) correspondence$/.test(x[0]); });
  function pick(tab, s) { for (var i = 0; i < tab.length; i++) if (tab[i][1].test(s)) return tab[i][0]; return ''; }
  function labelOf(r) {
    if (!r) return '';
    var t = String((r.data || {}).type || '').toLowerCase(), ti = String(r.title || '').toLowerCase();
    if (r.kind === 'email') return /^email from/.test(ti) ? 'Email received' : /^email to/.test(ti) ? 'Email sent' : 'Email';
    if (r.kind === 'forensic_assessment') return 'Forensic assessment';
    if (r.kind === 'person') return 'Person';
    if (r.kind === 'missing_record') return 'Record not yet found';
    if (/archive.?catalogue|catalogue entr|estate record/.test(t)) return pick(LBA, ti) || 'Archive catalogue entry';
    if (r.kind === 'artifact') { var ar = pick(LBR, ti); if (ar) return ar; }
    if (/correspondence/.test(t)) return pick(LBC, ti) || 'Correspondence';
    var a = t && !/^(other|none)$/.test(t) ? pick(LBT, t) : '';
    if (a === 'Document' || a === 'Email' || !a) a = pick(LBX, ti) || a;
    if (!a && r.kind === 'artifact') a = 'Image';
    return a;
  }
  function leadLine(date, label) { return (date ? '<b class="rd">' + esc(date) + '</b>' : '') + (date && label ? ' · ' : '') + (label ? esc(label) : ''); }
  function isPrivate(r) { var d = r.data || {}; return /privately|subject[- ]access|personal data|personal material|\bSAR\b/i.test([r.status, d.label, r.holder, d.type, r.title].join(' ').replace(/FOI\/EIR\/SAR/g, 'FOI')); }
  function recTab(r, x) {                                   // the mapping file first, then the same rules for records added since
    var t = String((r.data || {}).type || ''), ti = TI[r.id] || {};
    if (r.kind === 'tbd' || /^TBD-/.test(r.id || '')) return 'tbd';   // v0.17.0: TBD (to be determined) entries
    if (r.kind === 'email') return 'emails';
    if (isFootage(r)) return 'videos';
    if (isNews(r)) return 'news';                            // v0.11.0: press, newspaper reports, clippings and scans of them
    if (isBlog(r)) return 'blog';                            // v0.11.0: external blogs about the case (our own are not listed)
    if (ti.k === 'pdf' || (PDFRE.test(t) && !/png|jpe?g|xlsx?|odt|docx?/i.test(t))) return 'pdf';
    if (ti.k === 'img') return 'images';
    if (x.cat && x.cat[r.id] && x.cat[r.id] !== 'all') return x.cat[r.id];
    if (r.kind === 'artifact' || IMGRE.test(t)) return 'images';
    if (BOOKRE.test(t)) return 'books';
    if (WEBRE.test(t)) return 'web';
    return 'all';
  }
  // Keep source titles intact in record details; headings and result cards use a short display label.
  function displayTitle(r) {
    var raw = String(r && (r.title || r.id) || '').replace(/\s+/g, ' ').trim();
    if (raw.length <= 92) return raw;
    var prefix = /^(.{24,92}?)(?:\s*[:\u2014\u2013]\s+)/.exec(raw);
    if (prefix && prefix[1].trim().length >= 24) return prefix[1].trim() + '…';
    var cut = raw.slice(0, 88).replace(/\s+\S*$/, '').replace(/[,:;\u2014\u2013-]+$/, '').trim();
    if (cut.length < 32) cut = raw.slice(0, 88).trim();
    return cut + '…';
  }

  function fromRecord(r, x) {
    var d = r.data || {}, ti = TI[r.id] || {}, priv = isPrivate(r);
    var shortTitle = displayTitle(r);
    var it = { tab: recTab(r, x), tabs: null, id: r.id, rt: shortTitle, t: r.id + ': ' + shortTitle, u: '?id=' + r.id, lb: labelOf(r),
      d: r.summary || r.status || '', dt: r.updated || '', ic: r.kind, ty: d.type || KINDS[r.kind] || r.kind, priv: priv,
      h: JSON.stringify(r).toLowerCase(), ds: r.date_sort || '', r: r, foot: isFootage(r) };
    if (r.kind === 'email') { it.dt = (d.email && d.email.datetime) || r.date_sort || ''; it.mail = 1; it.img = logoOf(r.id).src; it.lg = 1; return it; }
    if (!priv && ti.s != null) it.tk = r.id;
    /* v0.24.4 (23 Dec 2026): a newspaper record with a picture belongs in Images as well as News.
       recTab() sent every press item to News before the image check, so ?q=1988&tab=images showed
       none of the 1988 dispossession newspaper images. Tabs are memberships, not exclusive. */
    it.tabs = [it.tab];
    if (it.tab !== 'images' && (ti.k === 'img' || /newspaper|press cutting|clipping/i.test(String(d.type || '')) || (r.kind === 'media' && /newspaper/i.test(String(d.type || ''))))) it.tabs.push('images');
    return it;
  }
  function bookImg(u) { var m = /archive\.org\/details\/([^\/\s?#]+)/.exec(u || ''); return m ? 'https://archive.org/services/img/' + m[1] : null; }
  var TBDX = null;
  var SRCK = {};                                             // v0.9.0: every archived-copy entry by key, including those a record describes
  function build(recs, x) {
    var out = recs.filter(function (r) { return !isOwnSite(r) || isBlog(r); }).map(function (r) { return fromRecord(r, x); }), byId = {}, REC = x.rec || {};
    out.forEach(function (it) { byId[it.id] = it; });
    (x.items || []).forEach(function (it) {
      var u = String(it.u || '');
      if (it.tab === 'videos') return;                       // v0.7.0: channel uploads and social clips are not catalogued evidence
      if (it.ic === 'pdf' || /\.pdf($|[?#])/i.test(u)) it.tab = 'pdf';
      var k = skey(u), ti = TI[k], ro = REC[u] && byId[REC[u]];
      if (ro) {                                              // a source file a record already describes: one result, the record's
        SRCK[k] = { t: it.t, ou: u.split(' (')[0], key: k, tab: it.tab, dt: it.dt, s: it.s, img: it.img, tk: ti && ti.s != null ? k : null, rec: ro.id };
        (ro.srcs = ro.srcs || []).push({ t: it.t, u: u.split(' (')[0], k: k });
        ro.h += ' ' + String(it.t || '').toLowerCase();
        if (!ro.tk && !ro.img && !ro.priv && ti && ti.s != null) ro.tk = k;
        if (it.tab === 'pdf' && !ro.foot) ro.tab = 'pdf';
        return;
      }
      if (ownSource(u) && it.tab !== 'blog') return;                              // v0.11.0: our own websites, webapps and blog posts are not evidence
      if (it.tab === 'web' && NEWSU.test(u)) it.tab = 'news';
      if (ti) { if (ti.s != null) it.tk = k; if (ti.d) it.dur = ti.d; }
      if (!it.img && !it.tk && (it.tab === 'books' || it.ic === 'book')) it.img = bookImg(u);
      it.ou = u.split(' (')[0]; it.key = k; it.unc = 1; it.u = '?src=' + k;
      it.ty = it.tab === 'pdf' ? 'PDF' : it.tab === 'books' ? 'Book' : it.tab === 'blog' ? 'Blog post' : 'Web page';
      it.s = 'Uncatalogued source · ' + (it.s || host(it.ou));
      it.lb = it.tab === 'news' ? 'News page' : it.ty === 'PDF' ? 'PDF document' : it.ty;   // v0.15.0: short label shown on results
      it.h = JSON.stringify(it).toLowerCase(); it.ds = it.dt || ''; out.push(it);
    });
    out.forEach(function (it) { if (it.tab === 'blog' && it.r) { var bu = (it.r.data || {}).url; it.arc = bu ? (copyOf(bu) || 0) : null; } });
    out.forEach(function (it) { if (it.srcs) it.d = 'Source file: ' + it.srcs.map(function (s) { return s.t; }).join(' · ') + (it.d ? ' — ' + it.d : ''); });
    var TE = (TBDX && TBDX.entries) || {};                   // v0.17.0: TBD entries, served or proposed, with their cited-by statements
    Object.keys(TE).forEach(function (id) {
      var e = TE[id] || {}, cb = e.cited_by || [], it = byId[id];
      var hay = [id, 'tbd', 'to be determined', e.label, (e.unknown || []).join(' '), cb.map(function (c) { return c.text + ' ' + c.page_title; }).join(' ')].join(' ').toLowerCase();
      if (it) { it.tab = 'tbd'; it.h += ' ' + hay; it.cb = cb.length; return; }
      it = { tab: 'tbd', id: id, rt: e.label || id, t: id + ': ' + (e.label || ''), u: '?id=' + id, lb: 'TBD', ty: 'TBD', ic: 'tbd', tbd: 1, pend: 1, cb: cb.length,
        d: 'To be determined. ' + ((e.unknown || [])[1] || (e.unknown || [])[0] || '') + ' Cited by ' + cb.length + ' statement' + (cb.length === 1 ? '' : 's') + '.',
        dt: e.date || '', ds: e.date_sort || '', h: hay };
      out.push(it); byId[id] = it;
    });
    out.forEach(function (it) { if (it.tab === 'tbd') { it.ty = 'TBD'; it.lb = 'TBD · cited by ' + (it.cb || 0); } });
    return out;
  }
  function card(it) {                                        // typed placeholder: never an empty box
    if (it.tab === 'tbd') return '<span class="pc tbdc"><span class="tbdp">TBD</span><span class="pct">To be determined</span>' + (it.id ? '<span class="pcid">' + esc(it.id) + '</span>' : '') + '</span>';   // v0.17.0
    return '<span class="pc"><span class="pct">' + esc(String(it.priv ? 'Held privately' : it.ty || '').slice(0, 40)) + '</span>' + (it.id ? '<span class="pcid">' + esc(it.id) + '</span>' : '') + '</span>';
  }
  function sketchThumb(it, cls) {
    var sr = it.r || {id: it.id||it.key||'source', kind: it.ic||'', title: it.rt||it.t||'', data:{type:it.ty||''}};
    return '<span class="th thsk ' + cls + '" title="AI artist’s impression — illustration, not the original">' + ((sr.kind==='place'||/^PL-/.test(sr.id)) ? parcelSketch(sr) : genericSketch(sr)) + '<span class="ailab">AI artist’s impression</span></span>';
  }
  function pic(it, cls) {
    if (it.tk) return sketchThumb(it, cls).replace(/<\/span>$/, '<img class="thover" data-tk="' + esc(it.tk) + '" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" alt="" decoding="async"></span>');
    if (it.img) return sketchThumb(it, cls).replace(/<\/span>$/, '<img class="thover' + (it.lg ? ' lgimg' : '') + '" src="' + esc(it.img) + '" alt="" loading="lazy" decoding="async" onload="this.classList.add(\'thloaded\');var l=this.parentNode.querySelector(\'.ailab\');if(l)l.remove()" onerror="this.remove()"></span>');
    return sketchThumb(it, cls);
  }
  function host(u) { try { return new URL(u, location.href).hostname.replace(/^www\./, ''); } catch (e) { return ''; } }
  // v0.18.0 (18 Nov 2026, cedwyn-catalogue#41): Welsh names match with or without diacritics.
  // Apply the same Unicode fold to the query, search haystack and relevance text; never alter displayed/source text.
  function foldSearchText(value) {
    var s = String(value == null ? '' : value);
    if (typeof s.normalize === 'function') s = s.normalize('NFKD');
    return s.replace(/[\u0300-\u036f]/g, '').toLowerCase();
  }
  function search(q) {
    var qq = foldSearchText(q), toks = qq.split(/\s+/).filter(Boolean);
    return all.map(function (it) {
      var hay = foldSearchText(it.h);
      if (!toks.every(function (t) { return hay.indexOf(t) >= 0; })) return null;
      var tt = foldSearchText(String(it.t || '') + ' ' + (it.srcs || []).map(function (s) { return s.t; }).join(' ')), sc = 0;
      toks.forEach(function (t) { sc += tt.indexOf(t) >= 0 ? 3 : 1; });
      if (it.id && foldSearchText(it.id) === qq) sc += 50; if (qq && tt.indexOf(qq) >= 0) sc += 5; if (it.id) sc += 1; if (it.tk || it.img) sc += 0.5; if (/^\d{4}$/.test(qq)) { var ds=String((it.r&&it.r.date_sort)||it.ds||''); if(ds.indexOf(qq)===0)sc+=20; if(String((it.r&&it.r.date_display)||'').indexOf(qq)>=0)sc+=12; if(tt.indexOf(qq)>=0)sc+=10; } if (it.mail && !/^\d{4}$/.test(qq)) sc -= 2;
      it.sc = sc; return it;
    }).filter(Boolean);
  }


  // v0.6.0 (7 Nov 2026): the search webapp is now Records. Wordmark "Great House, Cedwyn Estate" (Welsh "Tŷ Mawr, Ystâd Cedwyn",
  // the site's own forms: basecamp sub "Tŷ Mawr", estate "Ystâd Cedwyn"); the header title above "N of 59" reads Records;
  // a Trending row under the box. The site language is <html lang> (set by ghf-lang.js); these few strings follow it.
  var TX = {
    en: { w1: 'Great House,', w2: 'Cedwyn Estate', rec: 'Records', trend: 'Trending', home: 'Great House, Cedwyn Estate records home' },
    cy: { w1: 'Tŷ Mawr,', w2: 'Ystâd Cedwyn', rec: 'Cofnodion', trend: 'Poblogaidd', home: 'Hafan cofnodion Tŷ Mawr, Ystâd Cedwyn' },
    es: { w1: 'Great House,', w2: 'Finca Cedwyn', rec: 'Registros', trend: 'Tendencias', home: 'Inicio de los registros de Great House, Finca Cedwyn' }
  };
  function lang() { var l = (document.documentElement.getAttribute('lang') || 'en').slice(0, 2).toLowerCase(); return TX[l] ? l : 'en'; }
  function T(k) { return TX[lang()][k]; }
  // Trending: this webapp keeps no log of what people type, so the row is the record topics that the most catalogue records
  // mention (counted over all 563 records on 7 Nov 2026), plus Leckwith Common. Label is the shown word; q is the search run.
  var TREND = [
    { q: 'Llandough', cy: 'Llandochau' }, { q: 'Great House Farm', cy: 'Fferm Tŷ Mawr' }, { q: 'Tŷ Mawr' },
    { q: 'Land Registry', cy: 'Cofrestrfa Tir' }, { q: 'Bute' }, { q: 'BP Properties' }, { q: 'Leckwith Common', cy: 'Comin Lecwydd' }, { q: 'Tithe', cy: 'Degwm' }
  ];
  var tpre = '';
  function ttl(pre) { tpre = pre || ''; document.title = tpre + T('rec') + ' · ' + T('w1') + ' ' + T('w2'); }
  function trendRow() {
    return '<div class="trend" data-no-translate translate="no"><span class="trl" data-t="trend">' + T('trend') + '</span>' +
      TREND.map(function (t) { return '<a class="trc" href="?q=' + encodeURIComponent(t.q) + '" data-q="' + t.q + '"' + (t.cy ? ' data-cy="' + t.cy + '"' : '') + '>' + ((lang() === 'cy' && t.cy) || t.q) + '</a>'; }).join('') + '</div>';
  }
  function relabel() {   // wordmark, trending labels, title and the header's webapp name, in the current language
    [].forEach.call(document.querySelectorAll('[data-t]'), function (e) { var v = T(e.getAttribute('data-t')); if (v && e.textContent !== v) e.textContent = v; });
    [].forEach.call(document.querySelectorAll('.trc'), function (a) { var v = (lang() === 'cy' && a.getAttribute('data-cy')) || a.getAttribute('data-q'); if (a.textContent !== v) a.textContent = v; });
    [].forEach.call(document.querySelectorAll('.glogo,.logo'), function (a) { a.setAttribute('aria-label', T('home')); });
    var b = document.querySelector('.ghf-v2-name b'); if (b && b.textContent !== T('rec')) b.textContent = T('rec');
    var cb = b && b.closest('[aria-label]'); if (cb && cb.getAttribute('aria-label') !== T('rec') && cb.querySelector('.ghf-v2-name')) cb.setAttribute('aria-label', T('rec'));
    var want = tpre + T('rec') + ' · ' + T('w1') + ' ' + T('w2'); if (document.title !== want) document.title = want;
  }
  new MutationObserver(function () { relabel(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  (function hook(n) {   // the shared header is drawn by basecamp.js after this file runs, and redrawn on a language change
    var w = document.querySelector('.ghf-v2');
    if (w) { relabel(); new MutationObserver(function () { relabel(); }).observe(w, { childList: true, subtree: true, characterData: true }); return; }
    if (n < 60) setTimeout(function () { hook(n + 1); }, 250);
  })(0);
  function LOGOH() { return '<span class="lg" data-no-translate translate="no"><span class="lw" data-t="w1">' + T('w1') + '</span> <span class="lw" data-t="w2">' + T('w2') + '</span></span>'; }
  function foot(on) { var f = document.getElementById('cfoot'); if (f) f.hidden = !on; }   // v0.5.1: the record-reading note sits on results and record pages, not on the home page
  function spillIntakeLink() {
    return '<p class="muted" style="text-align:center;margin:12px auto 0">Have a source to add? <a href="https://bucklerfamily.estate/spill/#source-intake">Submit it for editorial review.</a></p>';
  }
  function homePage() {
    window.__cs = './'; ttl(''); foot(false);
    app.innerHTML = '<div class="gh"><a class="glogo" href="./" aria-label="' + T('home') + '">' + LOGOH() + '</a>' +
      '<form class="gform" role="search" id="sf" action="./"><div class="gbox"><span class="mag" aria-hidden="true">⌕</span><input type="search" name="q" id="q" placeholder="Search records, archived pages, images, films and PDFs" aria-label="Search the records" autocomplete="off" enterkeyhint="search"></div>' +
      trendRow() +
      '<div class="gbtns"><button type="submit" class="gbtn">Search</button></div></form>' +
      spillIntakeLink() +
      '</div>';
    var qi = document.getElementById('q');
    document.getElementById('sf').addEventListener('submit', function (e) { e.preventDefault(); P = new URLSearchParams(); if (qi.value.trim()) P.set('q', qi.value.trim()); history.pushState(null, '', '?' + P.toString()); shown = 30; renderList(); });
    relabel(); reveal();
  }
  function renderList() {
    var q = (P.get('q') || '').trim(), tab = P.get('tab') || 'all', sort = P.get('sort') || (q ? 'rel' : 'date-desc');
    if (!q && !P.get('tab')) return homePage();
    if (!TABS.some(function (t) { return t[0] === tab; })) tab = 'all';
    window.__cs = location.search || './'; foot(true);
    ttl(q ? q + ' · ' : '');
    var hits = search(q);
    var counts = { all: hits.length }; hits.forEach(function (it) { (it.tabs || [it.tab]).forEach(function (tb) { if (tb !== 'all') counts[tb] = (counts[tb] || 0) + 1; }); });
    var rows = tab === 'all' ? hits : hits.filter(function (it) { return (it.tabs || [it.tab]).indexOf(tab) >= 0; });
    rows = rows.slice().sort(function (a, b) {
      function dateKey(x) { var v = String(x.ds || (x.r&&x.r.date_sort) || '').slice(0,10); return /^\d{4}(?:-\d{2})?(?:-\d{2})?$/.test(v) && !/^0000/.test(v) ? v : ''; }
      function byDate(desc) {
        var ad = dateKey(a), bd = dateKey(b);
        if (!ad && bd) return 1;
        if (ad && !bd) return -1;
        if (!ad && !bd) return 0;
        return desc ? bd.localeCompare(ad) : ad.localeCompare(bd);
      }
      if (sort === 'new') {
        var nd = String(a.dt || ''), md = String(b.dt || '');
        if (!nd && md) return 1; if (nd && !md) return -1;
        return md.localeCompare(nd);
      }
      if (sort === 'date') return byDate(false);
      if (sort === 'date-desc') return byDate(true);
      if (sort === 'title' || sort === 'title-desc') {
        var cmp = String(a.t || '').localeCompare(String(b.t || ''), 'en', { sensitivity: 'base', numeric: true });
        return sort === 'title-desc' ? -cmp : cmp;
      }
      if (sort === 'id') { if (a.id && b.id) return a.id.localeCompare(b.id, 'en', { numeric: true }); return a.id ? -1 : b.id ? 1 : 0; }
      if (sort === 'rel' && q && b.sc !== a.sc) return b.sc - a.sc;
      if (sort === 'rel' && q) { var rd = byDate(true); if (rd) return rd; }
      if ((b.tk || b.img && !b.lg ? 1 : 0) !== (a.tk || a.img && !a.lg ? 1 : 0)) return (b.tk || b.img && !b.lg ? 1 : 0) - (a.tk || a.img && !a.lg ? 1 : 0);
      if (a.id && b.id) return a.id.localeCompare(b.id, 'en', { numeric: true });
      return a.id ? -1 : b.id ? 1 : 0;
    });
    var h = '<div class="sx"><div class="sbar"><a class="logo" href="./" aria-label="' + T('home') + '">' + LOGOH() + '</a>';
    h += '<form class="sbox" role="search" id="sf"><span class="mag" aria-hidden="true">⌕</span><input type="search" id="q" placeholder="Search the records" value="' + esc(q) + '" aria-label="Search" autocomplete="off" enterkeyhint="search"><button type="submit" class="sbtn" aria-label="Search">Search</button></form></div>';
    h += '<nav class="tabs" id="tabs" aria-label="Result type">' + TABS.map(function (t) {
      var on = t[0] === tab, href = '?' + qs({ tab: t[0] === 'all' ? '' : t[0] });
      return '<a href="' + esc(href) + '"' + (PIN[t[0]] ? '' : ' data-tm="1"') + (on ? ' aria-current="page" class="on"' : '') + '>' + t[1] + ' <small>' + (counts[t[0]]||0) + '</small></a>';
    }).join('') + '<div class="tmore" hidden><button type="button" id="tabmore" aria-haspopup="true" aria-expanded="false" aria-controls="tabmenu">More</button>' +
      '<div class="tmenu" id="tabmenu" role="menu" aria-label="More result types" hidden></div></div></nav>';
    var recHits=hits.filter(function(it){return !!it.r;}).length, otherHits=hits.length-recHits;
    h += '<div class="meta"><span>About ' + rows.length + ' result' + (rows.length === 1 ? '' : 's') + (q ? ' for <b>' + esc(q) + '</b>' : '') + (q && tab==='all' && otherHits ? ' <small>(' + recHits + ' catalogue records + ' + otherHits + ' uncatalogued sources/TBD = ' + hits.length + ')</small>' : '') + '</span><select id="sort" aria-label="Sort"><option value="date-desc">Sort: source date (newest)</option><option value="date">Sort: source date (oldest)</option><option value="title">Sort: title (A–Z)</option><option value="title-desc">Sort: title (Z–A)</option><option value="rel">Sort: relevance</option><option value="id">Sort: record number</option><option value="new">Sort: recently added</option></select></div></div>';
    if (!rows.length) h += '<p class="none">No results' + (q ? ' for <b>' + esc(q) + '</b>' : '') + (tab !== 'all' ? ' in ' + TABS.filter(function (t) { return t[0] === tab; })[0][1] + '. Try <a href="?' + esc(qs({ tab: '' })) + '">All</a>.' : '.') + '</p>';
    var page = rows.slice(0, shown);
    function lead(it) { var l = leadLine(resDate(it), it.lb); return l ? '<span class="gd">' + l + '</span>' : ''; }
    function recLink(it) { return it.id ? '<a class="rl" href="?id=' + esc(it.id) + '">' + esc(it.id) + ' · record</a>' : (it.u ? '<a class="rl" href="' + esc(it.u) + '" rel="noopener">' + esc(host(it.u)) + '</a>' : ''); }
    if (tab === 'images') {
      h += '<div class="gal">' + page.map(function (it) { return '<figure class="gi"><a href="' + esc(it.u || '#') + '"' + ext(it) + '>' + pic(it, 'gim') + '</a><figcaption>' + lead(it) + '<span class="gt">' + esc(it.rt || it.t) + '</span>' + recLink(it) + '</figcaption></figure>'; }).join('') + '</div>';
    } else if (tab === 'videos') {
      var vcard = function (it) {                            // catalogued footage only; v0.16.0: no file held here, so the typed card (no drawn placeholder)
        return '<article class="vi"><a class="vth" href="?id=' + esc(it.id) + '" aria-label="' + esc(it.rt) + '"><span class="th vim vff">' + card(it) + '</span></a>' +
          '<div class="vtx">' + lead(it) + '<a class="vt" href="?id=' + esc(it.id) + '">' + esc(it.rt) + '</a>' + recLink(it) + dependBadge(it) + '</div></article>';
      };
      h += '<div class="vgal">' + page.map(vcard).join('') + '</div>';
      if (q) {
        var seen = {}; rows.forEach(function (it) { seen[it.id] = 1; });
        var other = all.filter(function (it) { return it.tab === 'videos' && it.r && !seen[it.id]; });
        if (other.length) h += '<h3 class="vo">Other catalogued footage</h3><div class="vgal">' + other.map(vcard).join('') + '</div>';
      }
    } else if (tab === 'tbd') {                              // v0.17.0: TBD entries in the same gallery layout as Images
      h += '<p class="tbdnote">TBD marks a record whose content, extent or date is not yet established. Each entry lists the statements that cite it.</p>';
      h += '<div class="gal">' + page.map(function (it) { return '<figure class="gi"><a href="' + esc(it.u || '#') + '">' + pic(it, 'gim') + '</a><figcaption>' + lead(it) + '<span class="gt">' + esc(it.rt || it.t) + '</span>' + recLink(it) + '</figcaption></figure>'; }).join('') + '</div>';
    } else if (tab === 'emails') {
      h += '<div class="mres">' + page.map(emailRow).join('') + '</div>';
    } else if (tab === 'pdf') {
      h += '<div class="pgal">' + page.map(function (it) {
        return '<figure class="pi"><a href="' + esc(it.u || '#') + '"' + ext(it) + '>' + pic(it, 'pim') + '<b class="pdfb">PDF</b></a><figcaption>' + lead(it) + '<span class="gt">' + esc(it.rt || it.t) + '</span>' + recLink(it) + '</figcaption></figure>';
      }).join('') + '</div>';
    } else {
      h += '<div class="res">' + page.map(function (it) {
        var l1 = leadLine(resDate(it), it.lb);
        return '<article class="r">' + (it.u ? '<a class="tl" href="' + esc(it.u) + '"' + ext(it) + ' tabindex="-1" aria-hidden="true">' + pic(it, 'lim') + '</a>' : pic(it, 'lim')) + '<div class="tx">' + (l1 ? '<div class="src">' + l1 + '</div>' : '') +
          (it.u ? '<a class="tt" href="' + esc(it.u) + '"' + ext(it) + '>' + esc(it.t) + '</a>' : '<span class="tt">' + esc(it.t) + '</span>') +
          (it.d ? '<p class="sn">' + esc(it.d) + '</p>' : '') + (it.arc ? '<a class="arcl" href="?src=' + esc(it.arc.key) + '">Read our archived copy</a>' : it.arc === 0 ? '<span class="arcl muted">Our archived copy: pending</span>' : '') + dependBadge(it) + '</div></article>';
      }).join('') + '</div>';
    }
    if (rows.length > shown) h += '<button class="more" id="more">More results (' + (rows.length - shown) + ')</button>';
    h += spillIntakeLink();
    app.innerHTML = h; revealAfterHydrate(); tabsFit();
    document.getElementById('sort').value = sort;
    var qi = document.getElementById('q');
    document.getElementById('sf').addEventListener('submit', function (e) { e.preventDefault(); setParam('q', qi.value.trim()); });
    document.getElementById('sort').addEventListener('change', function (e) { setParam('sort', e.target.value === 'rel' ? '' : e.target.value); });
    var m = document.getElementById('more'); if (m) m.addEventListener('click', function () { shown += 60; renderList(); });
  }
  /* ---- v0.13.0 (11 Nov 2026, cedwyn-catalogue#36): the result tabs never scroll sideways. All, Web, Images, Videos and PDF always show;
     the tabs after them show while they fit on the row and the rest go into a "More" menu, always the last item on the right (priority+,
     measured with ResizeObserver). Choosing a menu item is the same link as the tab. — Sion's Tab agent */
  var tabCur = null;
  function tabsFit() {
    if (tabCur) { tabCur.stop(); tabCur = null; }
    var nav = document.getElementById('tabs'); if (!nav) return;
    var wrap = nav.querySelector('.tmore'), btn = document.getElementById('tabmore'), menu = document.getElementById('tabmenu');
    var mov = [].slice.call(nav.querySelectorAll('a[data-tm]')), lastW = -1, ro = null;
    function items() { return [].slice.call(menu.querySelectorAll('a')); }
    function label() {
      var on = menu.querySelector('a.on');
      btn.innerHTML = (on ? 'More: ' + esc(on.textContent) : 'More') + ' <span class="car" aria-hidden="true">\u25BE</span>';
      btn.className = on ? 'on' : '';
    }
    function over() {
      var kids = [].slice.call(nav.children).filter(function (k) { return !k.hidden; }), last = kids[kids.length - 1];
      return nav.scrollWidth > nav.clientWidth + 1 || (!!last && last.getBoundingClientRect().right > nav.getBoundingClientRect().right + 1);
    }
    function open(first) {
      menu.hidden = false; btn.setAttribute('aria-expanded', 'true');
      if (first) { var f = menu.querySelector('a.on') || items()[0]; if (f) f.focus(); }
    }
    function close(refocus) {
      if (menu.hidden) return; menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); if (refocus) btn.focus();
    }
    function flow() {
      var w = nav.clientWidth; if (w === lastW) return; lastW = w;
      close(false); nav.classList.remove('tight');
      mov.forEach(function (a) { a.removeAttribute('role'); a.removeAttribute('tabindex'); nav.insertBefore(a, wrap); });
      wrap.hidden = true; label();
      if (!over()) return;
      wrap.hidden = false;
      for (var i = mov.length - 1; i >= 0; i--) {
        var a = mov[i]; a.setAttribute('role', 'menuitem'); a.setAttribute('tabindex', '-1');
        menu.insertBefore(a, menu.firstChild); label();
        if (!over()) break;
      }
      if (over()) nav.classList.add('tight');
    }
    btn.addEventListener('click', function () { if (menu.hidden) open(false); else close(false); });
    btn.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); open(true); }
    });
    menu.addEventListener('keydown', function (e) {
      var l = items(), i = l.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); l[(i + 1) % l.length].focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); l[(i - 1 + l.length) % l.length].focus(); }
      else if (e.key === 'Home') { e.preventDefault(); l[0].focus(); }
      else if (e.key === 'End') { e.preventDefault(); l[l.length - 1].focus(); }
      else if (e.key === 'Tab') close(false);
    });
    function onResize() { flow(); }
    if (window.ResizeObserver) { ro = new ResizeObserver(function () { flow(); }); ro.observe(nav); }
    else window.addEventListener('resize', onResize);
    flow();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (tabCur && tabCur.nav === nav) { lastW = -1; flow(); } });
    tabCur = { nav: nav, wrap: wrap, close: close, stop: function () { if (ro) ro.disconnect(); window.removeEventListener('resize', onResize); } };
  }
  document.addEventListener('click', function (e) { if (tabCur && !tabCur.wrap.contains(e.target)) tabCur.close(false); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && tabCur && document.getElementById('tabmenu') && !document.getElementById('tabmenu').hidden) { e.preventDefault(); tabCur.close(true); }
  });
  function ext(it) { return it.u && it.u.charAt(0) !== '?' ? ' rel="noopener"' : ''; }
  function qs(o) { var p = new URLSearchParams(P.toString()); p.delete('id'); Object.keys(o).forEach(function (k) { if (o[k]) p.set(k, o[k]); else p.delete(k); }); return p.toString(); }
  function setParam(k, v) {
    if (v) P.set(k, v); else P.delete(k); P.delete('id'); shown = 30;
    history.pushState(null, '', '?' + P.toString()); renderList();
  }


  /* ---- v0.11.0 (10 Nov 2026, cedwyn-catalogue#32): each record that holds a file shows a preview cut from that file (the picture on the page
     where there is one, else its first page; thumbs/rec-index.json + thumbs/trN.json, derived display images, never record data); a
     record whose file is pending shows no picture (v0.16.0); the file opens from this site (file/<ID>); share buttons under every preview; a News tab;
     Blogs = external blogs about the case, each opening our archived copy; our own websites, webapps and blog posts are not evidence and are
     left out of the listing, search and counts (records are never edited, only not listed). — Sion's Tab agent */
  var OWNH = /(^|\.)bucklerfamily\.estate$|^greathousefarmwiki\.wordpress\.com$/i;
  function hostOf(u) { var m = /^[a-z]+:\/\/([^\/?#]+)/i.exec(String(u || '')); return m ? m[1].toLowerCase().replace(/^www\./, '') : ''; }
  function ownSource(u) { u = String(u || ''); var h = hostOf(u); return !!h && OWNH.test(h) && h !== 'wayback.bucklerfamily.estate' && !/\/wp-content\/uploads\//i.test(u) && !/\.pdf($|[?#])/i.test(u); }
  function isOwnSite(r) { var d = r.data || {}; return /\bblog\b|web ?page|website|web ?app/i.test(String(d.type || '')) && ownSource(d.url || ''); }
  var NEWST = /\b(press|newspapers?|news|clippings?|cuttings?)\b/i, NEWSX = /gazette|notice|catalogue|register|journal/i,
      NEWSTI = /\b(newspaper|Western Mail|South Wales (Daily )?(Echo|News)|Penarth (Times|Observer)|Barry (Dock News|Herald)|Cardiff Times|Evening (Post|Express)|Wales ?Online|BBC News|ITV (News|Wales)|press cutting|clipping|Glamorgan Gazette)\b/i,
      NEWSU = /newspapers\.library\.wales|\.nub\.news|walesonline\.co\.uk|bbc\.co\.uk\/news|penarthtimes|britishnewspaperarchive/i;
  function isNews(r) { var t = String((r.data || {}).type || ''); if (NEWST.test(t)) return true; if (NEWSX.test(t)) return false; return NEWSTI.test(String(r.title || '')); }
  function isBlog(r) { return /\bblog\b/i.test(String((r.data || {}).type || '')); }
  function fileHref(r) {                                    // the record's own file, served from this site; null while the file is pending
    var t = TI[r.id]; if (!t || !t.u || isPrivate(r)) return null;
    if (t.k === 'img' || t.k === 'pdf') return 'file/' + encodeURIComponent(r.id);
    var c = copyOf(t.u); if (c) return WB.byCopy[nurl(c.copy)] || !ours(t.u) ? '?src=' + c.key : c.copy;
    return hostOf(t.u) === 'greathousefarmwiki.wordpress.com' ? t.u : null;
  }
  var ICON = {
    ig: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17.4" cy="6.6" r="1.3" fill="currentColor"/></svg>',
    fb: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 8h3V4h-3c-2.8 0-4.5 1.8-4.5 4.6V11H7v4h2.5v6h4v-6h3l.6-4h-3.6V8.9c0-.6.3-.9.9-.9z" fill="currentColor"/></svg>',
    x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 3h4.6l4.1 5.9L17.8 3H20l-6.3 7.3L21 21h-4.6l-4.5-6.4L6.3 21H4l6.9-7.9z" fill="currentColor"/></svg>',
    li: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="9" width="4" height="12" fill="currentColor"/><circle cx="5" cy="5" r="2.2" fill="currentColor"/><path d="M10 9h3.8v1.8c.6-1.1 2-2.1 4-2.1 3.3 0 4.2 2 4.2 5.2V21h-4v-6.2c0-1.5-.3-2.6-1.8-2.6-1.6 0-2.2 1.1-2.2 2.7V21h-4z" fill="currentColor"/></svg>',
    em: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M4 7l8 6 8-6" fill="none" stroke="currentColor" stroke-width="2"/></svg>'
  };
  function shareBase() { return location.origin + location.pathname.replace(/[^\/]*$/, ''); }
  function shareRow(kind, id, title, big) {                  // under every preview: Instagram (share sheet, else copy link), Facebook, X, LinkedIn, email
    if (!id) return '';
    var u = shareBase() + '?' + (kind === 'src' ? 'src=' : 'id=') + encodeURIComponent(id), t = String(title || id), e = encodeURIComponent;
    var igl = navigator.share ? 'Instagram' : 'Copy link to share on Instagram';
    function a(href, k, lab) { return '<a class="shb" href="' + esc(href) + '"' + (k === 'em' ? '' : ' target="_blank" rel="noopener"') + ' aria-label="Share on ' + lab + '" title="' + lab + '">' + ICON[k] + '</a>'; }
    return '<div class="shr" role="group" aria-label="Share ' + esc(id) + '">' +
      '<button type="button" class="shb" data-share="ig" data-u="' + esc(u) + '" data-t="' + esc(t) + '" aria-label="' + igl + '" title="' + igl + '">' + ICON.ig + '</button>' +
      a('https://www.facebook.com/sharer/sharer.php?u=' + e(u), 'fb', 'Facebook') + a('https://x.com/intent/post?url=' + e(u) + '&text=' + e(t), 'x', 'X') +
      a('https://www.linkedin.com/sharing/share-offsite/?url=' + e(u), 'li', 'LinkedIn') + a('mailto:?subject=' + e(t) + '&body=' + e(t + '\n\n' + u), 'em', 'Email').replace('Share on Email', 'Share by email') + '</div>';
  }
  // v0.14.0 (cedwyn-catalogue#37): share buttons only on an open record (?id=) or source (?src=) page, under its preview; none on results
  function shr(it) { return it.id ? shareRow('id', it.id, it.t) : it.key ? shareRow('src', it.key, it.t) : ''; }
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest && ev.target.closest('button[data-share="ig"]'); if (!b) return;
    ev.preventDefault(); var u = b.getAttribute('data-u'), t = b.getAttribute('data-t');
    function done(msg) { var s = b.parentNode.querySelector('.shmsg') || document.createElement('span'); s.className = 'shmsg'; s.textContent = msg; b.parentNode.appendChild(s); setTimeout(function () { s.remove(); }, 4000); }
    if (navigator.share) { navigator.share({ title: t, url: u }).catch(function () {}); return; }
    var c = navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(u) : Promise.reject();
    c.then(function () { done('Link copied. Paste it into your Instagram post or story.'); }, function () { window.prompt('Copy this link to share on Instagram', u); });
  });
  (function () {
    var s = document.createElement('style');
    s.textContent = '.shr{display:flex;flex-wrap:nowrap;gap:6px;margin:2px 0 6px;align-items:center}.shr .shb{width:34px;height:34px;min-width:34px;padding:0;border-radius:50%}.shr .shb svg{width:17px;height:17px}.backrow{margin:0}.backic{display:inline-block;font-size:24px;font-weight:700;line-height:1;text-decoration:none;padding:2px 8px 6px 0}body.recpage main{padding-top:6px}body.recpage h1{font-size:1.02rem;line-height:1.3;margin:.1em 0 .4em;font-weight:600}body.recpage .prev{margin:2px 0 8px}body.recpage .prev img{width:100%;max-height:66vh;object-fit:contain}.sketchfig{cursor:zoom-in}.sketchfig svg{display:block;width:100%;height:auto;max-height:66vh;border:1px solid var(--line);border-radius:10px}@media(max-width:640px){body.recpage .prev img,.sketchfig svg{height:60vh;max-height:60vh}}.linked{list-style:none;padding:0;margin:6px 0}.linked li{padding:7px 0;border-bottom:1px solid var(--line)}.linked a{text-decoration:none;color:var(--fg)}.linked b{color:var(--acc)}.fullmodal{position:fixed;inset:0;z-index:999;background:rgba(8,8,10,.96);display:flex;align-items:center;justify-content:center}.fmbody{width:100%;height:100%;display:flex;align-items:center;justify-content:center;padding:44px 8px 8px;box-sizing:border-box}.fmbody img,.fmbody video,.fmbody svg{max-width:100%;max-height:100%;object-fit:contain}.fmbody iframe{width:100%;height:100%;border:0;background:#fff}.fmclose{position:absolute;top:8px;right:12px;z-index:2;width:40px;height:40px;border-radius:50%;border:1px solid #888;background:rgba(0,0,0,.5);color:#fff;font-size:24px;cursor:pointer}.fmraw{position:absolute;top:16px;left:14px;z-index:2;color:#fff;font-size:14px}.shb{display:inline-flex;align-items:center;justify-content:center;gap:5px;min-width:28px;height:28px;padding:0 6px;border:1px solid var(--line,#ccc);border-radius:999px;background:var(--card,#fff);color:var(--fg,#222);font:inherit;font-size:12px;line-height:1;text-decoration:none;cursor:pointer}' +
      '.shb svg{width:14px;height:14px;flex:none}.shb:hover{border-color:var(--acc,#7a3b12);color:var(--acc,#7a3b12)}.shmsg{font-size:12px;color:var(--mut,#666);flex-basis:100%}.fopen{font-weight:600}.fpend{font-size:14px;color:var(--mut,#666);margin:6px 0}.arcl{display:inline-block;font-size:13px;margin-top:2px}';
    document.head.appendChild(s);
  })();

  /* ---- record page (v0.7.0): UID and title -> preview -> description, transcript -> interpretation -> record details ---- */
  /* ---- v0.21.0 (19 Dec 2026, cedwyn-catalogue#85): pencil-sketch placeholder for a record with nothing to display.
     Parcels get a sketch map of the estate with their parcel picked out; other records get a sketch suited to
     their kind/type/title. Always watermarked as an illustration, never presented as the original. ---- */
  function sketchSeed(s) { var h = 7; s = String(s || ''); for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 9973; return function () { h = (h * 73 + 41) % 9973; return h / 9973; }; }
  function parcelSketch(r) {
    var id = r.id, rnd = sketchSeed(id), trees = '', i, x, y;
    for (i = 0; i < 46; i++) { x = 46 + rnd() * 300; y = 42 + rnd() * 92; trees += '<circle cx="' + x.toFixed(0) + '" cy="' + y.toFixed(0) + '" r="' + (7 + rnd() * 8).toFixed(0) + '" fill="none" stroke="#5a5a52" stroke-width="1.4" stroke-dasharray="3 2"/><path d="M' + x.toFixed(0) + ' ' + (y + 8).toFixed(0) + ' v7" stroke="#5a5a52" stroke-width="1.4"/>'; }
    function hl(parcel, shape) { var on = (id === 'PL-0001' && (parcel === 'A1' || parcel === 'A2')) || (id === 'PL-0002' && parcel === 'A1') || (id === 'PL-0003' && parcel === 'A2') || (id === 'PL-0004' && parcel === 'B') || (id === 'PL-0005' && parcel === 'C');
      return shape.replace('__F__', on ? 'rgba(122,59,18,.20)' : 'rgba(0,0,0,.015)').replace('__S__', on ? '#7a3b12' : '#6b6b60').replace('__W__', on ? '3.4' : '1.6'); }
    return '<svg viewBox="0 0 640 520" role="img" aria-label="Pencil sketch map: ' + esc(r.title) + '" xmlns="http://www.w3.org/2000/svg">' +
      '<rect width="640" height="520" fill="#f6f1e3"/>' +
      '<path d="M28 492 C160 452 300 478 612 428" fill="none" stroke="#8a8a7c" stroke-width="2" stroke-dasharray="7 5"/><text x="520" y="492" font="italic 15px Georgia,serif" fill="#6b6b60">to Penarth →</text>' +
      hl('A1', '<path d="M38 36 L362 26 L378 150 L210 168 L44 156 Z" fill="__F__" stroke="__S__" stroke-width="__W__" stroke-linejoin="round"/>') + trees +
      '<text x="176" y="104" font="600 21px Georgia,serif" fill="#44443c">A1 · north wood</text>' +
      hl('B', '<path d="M392 34 L606 48 L598 330 L404 344 L386 170 Z" fill="__F__" stroke="__S__" stroke-width="__W__" stroke-linejoin="round"/>') +
      '<path d="M398 128 L602 140 M402 224 L600 232 M496 42 L492 340" stroke="#8a8a7c" stroke-width="1.3" stroke-dasharray="6 4" fill="none"/>' +
      '<path d="M420 90 q40 14 70 2 M420 180 q42 14 68 2 M522 286 q36 12 62 2" stroke="#9a9a8c" fill="none" stroke-width="1.3"/>' +
      '<text x="452" y="196" font="600 21px Georgia,serif" fill="#44443c">B · eastern fields</text>' +
      hl('A2', '<path d="M52 176 L376 166 L388 344 L66 356 Z" fill="__F__" stroke="__S__" stroke-width="__W__" stroke-linejoin="round"/>') +
      '<g stroke="#3f3f38" stroke-width="2.2" fill="none" stroke-linejoin="round"><path d="M128 300 v-58 l62-34 62 34 v58 Z" fill="rgba(255,255,255,.35)"/><path d="M118 246 l72-42 72 42 M150 300 v-34 h26 v34 M208 300 v-34 h26 v34 M182 208 v-24 h18 v16"/></g>' +
      '<path d="M86 330 q70-18 150-6 M96 344 q80-14 170-4" stroke="#8a8a7c" fill="none" stroke-width="1.3" stroke-dasharray="5 4"/>' +
      '<text x="118" y="152" font="600 21px Georgia,serif" fill="#44443c">A2 · house, buildings &amp; garden</text>' +
      hl('C', '<path d="M66 372 L388 360 L404 452 L84 466 Z" fill="__F__" stroke="__S__" stroke-width="__W__" stroke-linejoin="round"/>') +
      '<path d="M110 420 q60-16 120-4 M250 438 q60-14 110-4" stroke="#8a8a7c" fill="none" stroke-width="1.3"/>' +
      '<circle cx="330" cy="404" r="15" fill="none" stroke="#6b6b60" stroke-dasharray="3 2"/><path d="M330 419 v12" stroke="#6b6b60"/>' +
      '<text x="128" y="414" font="600 21px Georgia,serif" fill="#44443c">C · green south of the house</text>' +
      '<g stroke="#44443c" fill="#44443c"><path d="M612 96 v-52" stroke-width="2"/><path d="M612 34 l-7 16 h14 Z"/><text x="604" y="116" font="600 17px Georgia,serif" stroke="none">N</text></g>' +
      '<text x="320" y="282" text-anchor="middle" transform="rotate(-14 320 282)" font="700 30px Georgia,serif" fill="rgba(90,70,40,.20)" letter-spacing="2">ILLUSTRATION</text>' +
      '<text x="320" y="316" text-anchor="middle" transform="rotate(-14 320 316)" font="italic 19px Georgia,serif" fill="rgba(90,70,40,.24)">AI artist’s impression — not a surveyed boundary</text></svg>';
  }
  function genericSketch(r) {
    var t = ((r.data || {}).type || '') + ' ' + (r.title || '') + ' ' + (r.kind || ''), rnd = sketchSeed(r.id), lines = '', i;
    for (i = 0; i < 9; i++) lines += '<path d="M' + (196 + rnd() * 8) + ' ' + (150 + i * 30) + ' h' + (190 + rnd() * 60) + '" stroke="#9a9a8c" stroke-width="2" stroke-linecap="round"/>';
    var scene;
    if (/billy|william buckler|branwen|mary williams|mary buckler|person|portrait|family photograph/i.test(t)) scene = '<path d="M60 440 q180-50 300-18 q140 30 220-10" fill="none" stroke="#8a8a7c" stroke-width="2"/><g stroke="#3f3f38" stroke-width="2.4" fill="none"><path d="M360 410 v-130 l80-52 80 52 v130 Z" fill="rgba(255,255,255,.3)"/><circle cx="230" cy="220" r="34"/><path d="M230 254 v96 M230 286 l-52 42 M230 286 l54 34 M230 350 l-42 76 M230 350 l46 76"/></g><text x="230" y="468" text-anchor="middle" font="italic 17px Georgia,serif" fill="#55554c">figure after family photographs held</text>';
    else if (/email|letter|correspondence/i.test(t)) scene = '<rect x="120" y="140" width="400" height="260" fill="rgba(255,255,255,.45)" stroke="#55554c" stroke-width="2.4"/><path d="M120 150 l200 150 200-150" fill="none" stroke="#55554c" stroke-width="2.2"/>' + lines;
    else if (/court|judgment|tribunal|inquiry/i.test(t)) scene = '<path d="M110 420 h420 M140 420 v-180 M230 420 v-180 M320 420 v-180 M410 420 v-180 M500 420 v-180 M100 240 h440 L320 120 Z" fill="rgba(255,255,255,.3)" stroke="#55554c" stroke-width="2.4"/>';
    else if (/demolit|evict|razed|ruin/i.test(t)) scene = '<path d="M60 440 h520" stroke="#8a8a7c" stroke-width="2"/><g stroke="#3f3f38" stroke-width="2.4" fill="none"><path d="M180 440 v-110 l90-58 70 44 v124 M270 272 l40-70 120 30" stroke-dasharray="7 5"/><path d="M430 440 l60-90 50 90 M120 440 l40-36 44 36"/></g>';
    else if (/map|plan|tithe|parcel|land|field|green|wood/i.test(t)) scene = '<path d="M70 420 C180 300 240 380 330 250 S520 130 580 90" fill="none" stroke="#6b6b60" stroke-width="2.4" stroke-dasharray="8 6"/><path d="M90 120 L300 90 L330 260 L120 300 Z M330 260 L560 210 L580 420 L350 450 Z" fill="rgba(122,59,18,.10)" stroke="#55554c" stroke-width="2.2"/><circle cx="205" cy="195" r="34" fill="none" stroke="#6b6b60" stroke-dasharray="3 3"/><path d="M470 320 q50-20 90 0" stroke="#8a8a7c" fill="none"/>';
    else if (/newspaper|press|echo|times|mail|gazette|herald|post/i.test(t)) scene = '<rect x="150" y="56" width="340" height="408" fill="rgba(255,255,255,.4)" stroke="#55554c" stroke-width="2.4"/><path d="M176 104 h288 M176 128 h288" stroke="#44443c" stroke-width="5"/><path d="M320 150 v290" stroke="#9a9a8c" stroke-dasharray="4 4"/>' + lines.replace(/M19[0-9]/g, 'M176');
    else if (/film|footage|video|broadcast|television/i.test(t)) scene = '<rect x="110" y="110" width="420" height="300" rx="18" fill="rgba(0,0,0,.06)" stroke="#55554c" stroke-width="2.6"/><path d="M292 196 l96 64-96 64 Z" fill="none" stroke="#7a3b12" stroke-width="3"/><path d="M210 110 l90-58 M430 110 l-90-58" stroke="#6b6b60" stroke-width="2.4"/>';
    else if (/photo|image|house|building|farm|manor|church|excavat|archaeolog|cemetery|burial/i.test(t)) scene = '<path d="M60 440 q180-50 300-18 q140 30 220-10" fill="none" stroke="#8a8a7c" stroke-width="2"/><g stroke="#3f3f38" stroke-width="2.4" fill="none"><path d="M205 410 v-150 l115-72 115 72 v150 Z" fill="rgba(255,255,255,.35)"/><path d="M188 268 l132-86 132 86 M262 410 v-84 h44 v84 M348 410 v-84 h44 v84 M306 190 v-42 h26 v30"/></g><circle cx="112" cy="330" r="42" fill="none" stroke="#6b6b60" stroke-dasharray="3 3"/><path d="M112 372 v48 M516 300 a38 38 0 1 1 .1 0 M516 338 v72" stroke="#6b6b60" fill="none"/>';
    else if (/book|directory|volume|journal/i.test(t)) scene = '<path d="M320 120 C250 84 170 84 120 104 v330 c50-20 130-20 200 16 c70-36 150-36 200-16 V104 c-50-20-130-20-200 16 Z" fill="rgba(255,255,255,.4)" stroke="#55554c" stroke-width="2.4"/><path d="M320 120 v330" stroke="#9a9a8c"/>' + lines;
    else scene = '<rect x="170" y="52" width="300" height="416" fill="rgba(255,255,255,.45)" stroke="#55554c" stroke-width="2.4"/><path d="M170 52 l54 0 v54 Z" fill="#f6f1e3" stroke="#55554c"/>' + lines + '<circle cx="404" cy="404" r="30" fill="none" stroke="#7a3b12" stroke-width="2.4"/><path d="M404 434 l-12 34 M404 434 l14 32" stroke="#7a3b12" fill="none"/>';
    return '<svg viewBox="0 0 640 520" role="img" aria-label="Pencil sketch illustration: ' + esc(r.title) + '" xmlns="http://www.w3.org/2000/svg"><rect width="640" height="520" fill="#f6f1e3"/>' + scene +
      '<text x="320" y="282" text-anchor="middle" transform="rotate(-14 320 282)" font="700 30px Georgia,serif" fill="rgba(90,70,40,.18)" letter-spacing="2">ILLUSTRATION</text>' +
      '<text x="320" y="316" text-anchor="middle" transform="rotate(-14 320 316)" font="italic 19px Georgia,serif" fill="rgba(90,70,40,.22)">AI artist’s impression</text></svg>';
  }
  function sketchFig(r, note) {
    var svg = (r.kind === 'place' || /^PL-/.test(r.id)) ? parcelSketch(r) : genericSketch(r);
    return '<figure class="prev sketchfig" role="button" tabindex="0" aria-label="Enlarge illustration for ' + esc(r.title) + '" data-sketch="' + esc(r.id) + '">' + svg +
      '<figcaption>Illustration — AI artist’s impression, not the original' + (note ? ' · ' + note : '') + '</figcaption></figure>';
  }
  var SKETCHED = {};
  function openFull(html, rawHref) {
    var m = document.createElement('div'); m.className = 'fullmodal'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true');
    m.innerHTML = '<button type="button" class="fmclose" aria-label="Close">×</button>' + (rawHref ? '<a class="fmraw" href="' + esc(rawHref) + '" target="_blank" rel="noopener">Open raw file ↗</a>' : '') + '<div class="fmbody">' + html + '</div>';
    document.body.appendChild(m); document.body.style.overflow = 'hidden';
    function close() { m.remove(); document.body.style.overflow = ''; document.removeEventListener('keydown', onKey); }
    function onKey(e) { if (e.key === 'Escape') close(); }
    m.addEventListener('click', function (e) { if (e.target === m || e.target.classList.contains('fmclose')) close(); });
    document.addEventListener('keydown', onKey); m.querySelector('.fmclose').focus();
  }
  document.addEventListener('click', function (e) {
    var sk = e.target.closest && e.target.closest('.sketchfig');
    if (sk) { e.preventDefault(); var r = SKETCHED[sk.getAttribute('data-sketch')]; if (r) openFull((r.kind === 'place' || /^PL-/.test(r.id)) ? parcelSketch(r) : genericSketch(r)); return; }
    var a = e.target.closest && e.target.closest('.prev a[data-full]');
    if (!a) return;
    e.preventDefault(); e.stopPropagation();
    var href = a.getAttribute('data-full'), kind = a.getAttribute('data-kind') || '', img = a.querySelector('img');
    var html;
    if (kind === 'pdf' || /\.pdf($|[?#])/i.test(href)) html = '<iframe src="' + esc(href) + '" title="Record file"></iframe>';
    else if (kind === 'video' || /\.(mp4|webm|mov)($|[?#])/i.test(href)) html = '<video src="' + esc(href) + '" controls autoplay playsinline></video>';
    else if (kind === 'img' || /\.(jpe?g|png|webp|gif)($|[?#])/i.test(href)) html = '<img src="' + esc(href) + '" alt="Record file">';
    else if (img && img.src && img.src.indexOf('data:image/gif') !== 0) html = '<img src="' + esc(img.src) + '" alt="Record preview">';
    else html = '<iframe src="' + esc(href) + '" title="Record file"></iframe>';
    openFull(html, href);
  }, true);
  document.addEventListener('keydown', function (e) {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('sketchfig')) { e.preventDefault(); e.target.click(); }
  });
  function hydrateLinked(ids) {
    (ids || []).slice(0, 60).forEach(function (x) {
      SRC.get(x).then(function (d) {
        var el = document.querySelector('[data-reltitle="' + x + '"]'); if (!el || !d.item) return;
        el.textContent = ' — ' + displayTitle(d.item) + (d.item.date_display ? ' (' + d.item.date_display + ')' : '');
      }).catch(function () {});
    });
  }
  function linkedList(ids) {
    return '<ul class="linked">' + ids.map(function (x) { return '<li><a href="?id=' + esc(x) + '"><b>' + esc(x) + '</b><span data-reltitle="' + esc(x) + '"></span></a></li>'; }).join('') + '</ul>';
  }
  function previewFig(r, srcs) {                            // v0.11.0: the preview cut from the record's own file; tapping it opens the file
    if (isPrivate(r)) return '';
    var ti = TI[r.id], k = r.id, ou = ti && ti.u;
    if (!ti || ti.s == null) { ti = null; (srcs || []).some(function (s) { var t = TI[s.k]; if (t && t.s != null) { ti = t; k = s.k; ou = s.u; return true; } return false; }); }
    if (!ti) return '';
    var c = copyOf(ou), href = fileHref(r) || (c ? (ours(ou) && !WB.byCopy[nurl(ou)] ? c.copy : '?src=' + c.key) : '');
    var lab = ti.previewLabel || (ti.c === 'cropped-picture' ? 'Picture from the file' : ti.k === 'pdf' || /\.pdf/i.test(ou || '') ? 'First page' : ti.k === 'page' ? 'Picture from the record\'s page' : 'Preview'), openLabel = ti.openLabel || 'Open file';
    var img = '<img class="thover2" data-tk="' + esc(k) + '" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" alt="Preview of ' + esc(r.title) + '">';
    return '<figure class="prev">' + (href ? '<a href="' + esc(href) + '" data-full="' + esc(href) + '" data-kind="' + esc(ti.k || '') + '" aria-label="Open file full screen">' + img + '</a>' : img) + '<figcaption>' + esc(lab) + ' · ' + (href ? '<a class="fopen" href="' + esc(href) + '">' + esc(openLabel) + '</a>' : 'file pending') + '</figcaption></figure>';
  }
  function recordPdf(r) {
    var ti = TI[r.id], href = ti && ti.embedPdf && ti.k === 'pdf' ? fileHref(r) : null;
    if (!href) return '';
    var title = ti.pdfTitle || 'Complete 1908 volume', hid = 'pdf-viewer-' + r.id;
    return '<section class="pdf-viewer" aria-labelledby="' + esc(hid) + '">' +
      '<h2 id="' + esc(hid) + '">Complete 1908 volume</h2>' +
      '<p class="muted">This catalogue record identifies the specific 24 May 1665 passage (printed p. 53). The PDF below is the complete 1908 volume, listed separately.</p>' +
      '<iframe src="' + esc(href) + '" title="PDF viewer for ' + esc(title) + '" loading="lazy"></iframe>' +
      '<p class="pdf-fallback"><a href="' + esc(href) + '" target="_blank" rel="noopener">Open the complete PDF in a new tab</a>. You can also use the PDF viewer’s download control.</p>' +
      '</section>';
  }
  function artifactCard(r) {
    return '<div class="artifact"><strong>Document held privately — personal data</strong><span class="muted">The original is kept privately in the evidence repository and is not published here. The description and extract below are the public record of it.</span></div>';
  }
  function assessmentValues(r) {
    var d = r && r.data || {};
    var a = d.source_assessments || r.source_assessments || d.source_assessment || r.source_assessment || [];
    if (!Array.isArray(a)) a = [a];
    return a.filter(function (x) { return x && typeof x === 'object'; }).slice(0, 12);
  }
  function sourceAssessmentHTML(r) {
    var list = assessmentValues(r);
    if (!list.length) return '';
    var relNames = {
      first_hand_contemporaneous: 'First-hand, contemporaneous',
      official_record_of_its_own_action: 'Official record of the institution’s own action',
      first_hand_retrospective_testimony: 'First-hand retrospective testimony',
      second_hand_account: 'Second-hand account',
      secondary_narrative: 'Secondary narrative',
      tertiary_summary_or_catalogue_description: 'Tertiary summary or catalogue description',
      research_inference: 'Research inference',
      unknown: 'Unknown / not yet established',
      contemporaneous_primary_record: 'Contemporaneous primary record',
      later_official_judgment_recital: 'Later official judgment recital',
      official_register_or_schedule_recital: 'Official register or schedule recital',
      partial_or_later_recital: 'Partial record or later recital',
      later_official_record_or_catalogue_description: 'Later official record or catalogue description',
      contemporaneous_first_hand_diary: 'First-hand contemporaneous diary',
      contemporaneous_press_report: 'Contemporaneous press report',
      contemporaneous_press_ocr_transcription: 'Contemporaneous press report (OCR only)',
      unclassified_family_or_visual_record: 'Family or visual record — form unresolved',
      retrospective_family_account_directness_unverified: 'Retrospective family account — directness unverified',
      retrospective_testimony_directness_unverified: 'Retrospective testimony — directness unverified',
      family_supplied_photograph_unverified: 'Family-supplied photograph — not authenticated',
      uninspected_attachment_or_retrieval_lead: 'Uninspected attachment or retrieval lead',
      official_online_index_capture: 'Official online index capture'
    };
    var relLabels = {
      A: 'Completely reliable', B: 'Usually reliable', C: 'Fairly reliable',
      D: 'Not usually reliable', E: 'Unreliable', F: 'Cannot be judged'
    };
    var infoLabels = {
      1: 'Confirmed by independent sources', 2: 'Probably true', 3: 'Possibly true',
      4: 'Doubtful', 5: 'Improbable', 6: 'Cannot be judged'
    };
    var escText = function (v) { return esc(String(v == null ? '' : v)); };
    var out = '<section class="source-assessment"><h2>Source assessment</h2><p class="muted">Separate axes: source reliability (A–F) and information credibility (1–6). They are not added or averaged. A score of 6 means “cannot be judged”, not “false”.</p>';
    list.forEach(function (a, i) {
      var letter = String(a.source_reliability || 'F').toUpperCase();
      var number = Number.isInteger(Number(a.information_credibility)) ? Number(a.information_credibility) : 6;
      var scope = a.assessment_scope === 'statement_level' ? 'Specific statement / proposition' : 'Record-level screening only';
      var status = String(a.review_status || a.assessment_status || 'not assessed');
      var basis = '<details><summary>Assessment basis, provenance and limitations</summary>';
      if (a.proposition) basis += '<p><strong>Proposition assessed:</strong> ' + escText(a.proposition) + '</p>';
      if (a.source_relationship_basis) basis += '<p><strong>Why this source relationship/directness:</strong> ' + escText(a.source_relationship_basis) + '</p>';
      basis += '<p><strong>Why this source grade:</strong> ' + escText(a.source_reliability_basis || 'Not yet supplied.') + '</p>';
      basis += '<p><strong>Why this information grade:</strong> ' + escText(a.information_credibility_basis || 'Not yet supplied.') + '</p>';
      basis += '<p><strong>Access:</strong> ' + escText(a.access_status || 'Unknown') + ' · <strong>Authenticity:</strong> ' + escText(a.authenticity_status || 'Unknown') + ' · <strong>Completeness:</strong> ' + escText(a.completeness_status || 'Unknown') + '</p>';
      if (a.independent_origin_id) basis += '<p><strong>Source origin:</strong> ' + escText(a.independent_origin_id) + '</p>';
      if (a.corroborating_origin_ids && a.corroborating_origin_ids.length) basis += '<p><strong>Proposed corroborating origins (not automatically verified):</strong> ' + escText(a.corroborating_origin_ids.join(', ')) + '</p>';
      if (a.derived_from && a.derived_from.length) basis += '<p><strong>Derived from:</strong> ' + escText(a.derived_from.join(', ')) + '</p>';
      if (a.corroboration_status) basis += '<p><strong>Corroboration status:</strong> ' + escText(a.corroboration_status) + '</p>';
      if (a.circular_reporting_status) basis += '<p><strong>Circular-reporting check:</strong> ' + escText(a.circular_reporting_status) + '</p>';
      if (a.limitations) basis += '<p><strong>Limitations:</strong> ' + escText(a.limitations) + '</p>';
      if (a.assessed_by || a.assessed_at) basis += '<p><strong>Assessed:</strong> ' + escText(a.assessed_by || 'Unspecified') + (a.assessed_at ? ' · ' + escText(a.assessed_at) : '') + '</p>';
      if (a.reviewed_by || a.reviewed_at) basis += '<p><strong>Reviewed:</strong> ' + escText(a.reviewed_by || 'Unspecified') + (a.reviewed_at ? ' · ' + escText(a.reviewed_at) : '') + '</p>';
      basis += '</details>';
      out += '<article class="source-assessment-card"><div class="source-assessment-head"><strong>' + escText(letter + number) + '</strong><span>' + escText(scope) + '</span><span>' + escText(status.replace(/_/g, ' ')) + '</span></div>';
      out += '<dl><div><dt>Source reliability</dt><dd>' + escText(letter + ' — ' + (relLabels[letter] || 'Unrated')) + '</dd></div><div><dt>Information credibility</dt><dd>' + escText(number + ' — ' + (infoLabels[number] || 'Unrated')) + '</dd></div></dl>';
      out += '<p><strong>Source relationship:</strong> ' + escText(relNames[a.source_relationship] || String(a.source_relationship || 'Unknown').replace(/_/g, ' ')) + (a.source_kind ? ' · ' + escText(String(a.source_kind).replace(/_/g, ' ')) : '') + '</p>' + basis + '</article>';
    });
    return out + '</section>';
  }
  function row(k, v, self) { return v ? '<tr><th>' + esc(k) + '</th><td>' + txt(v, self) + '</td></tr>' : ''; }
  function autoInterp(r) {
    var d = r.data || {}, kind = r.kind || 'record';
    var basis = r.summary || d.description || d.provenance || d.extract || '';
    var label = d.label || d.type || r.status || '';
    var sections = [];
    var lead = 'This provisional reading is generated from the catalogue entry, not from a new examination of the underlying original.';
    if (basis) sections.push({ h: 'What the catalogue currently records', p: [basis] });
    else if (d.reference || d.repository || d.source) {
      sections.push({ h: 'What the catalogue currently identifies', p: [
        [d.source, d.repository, d.reference].filter(Boolean).join(' · ') + '. The entry identifies a source or research lead, but the catalogue does not currently provide a substantive summary of its contents.'
      ] });
    } else {
      sections.push({ h: 'What the catalogue currently identifies', p: [
        'This entry identifies ' + (r.title || r.id || 'a catalogue item') + (r.date_display ? ' (' + r.date_display + ')' : '') + '. The available record fields do not yet describe its contents in enough detail for a source-specific conclusion.'
      ] });
    }
    var limit;
    if (kind === 'email') limit = 'The header, date, subject or correspondent metadata does not establish the full meaning of the exchange. Read the available public-safe transcript and attachments, and distinguish what the sender says from independently established facts.';
    else if (kind === 'missing_record' || /not yet held|not held|missing/i.test(label)) limit = 'A catalogue placeholder or missing-record description is a research lead, not the missing document itself. It cannot establish the document’s wording, contents, execution, receipt or legal effect.';
    else if (kind === 'forensic_assessment') limit = 'An assessment is an analytical work product, not primary evidence or a formal judicial or regulatory finding. Its conclusion is limited to the records and scope stated in the report.';
    else if (kind === 'media') limit = 'A media entry or search-result preview is not necessarily the complete original. Verify the full item, date, provenance, context and any transcription before relying on it.';
    else if (kind === 'person') limit = 'A person entry is an index and identity aid. It does not, without linked primary records, establish family relationships, property rights, occupation or the identity of similarly named people.';
    else if (kind === 'catalogue_candidate') limit = 'A candidate entry is a lead for further checking, not an accepted source or established connection to Great House Farm / Tŷ Mawr.';
    else limit = 'The catalogue description, label and provenance do not by themselves authenticate the underlying original or establish every statement it contains. Check the source, its context and linked records before drawing a conclusion.';
    sections.push({ h: 'Limits of this reading', li: [limit] });
    sections.push({ h: 'Editorial status', p: [lead + ' Replace this provisional reading with a source-specific interpretation when the original, transcript or stronger linked evidence has been examined.'] });
    return { version: 'auto-0.1', sections: sections };
  }
  function interpBlock(r, extra) {
    var it = r.interpretation || (r.data || {}).interpretation || (extra && extra.interpretation), h = '<section class="interp" aria-label="Interpretation"><div class="lab">Interpretation — our reading, not a finding</div>';
    if (!it) { it = autoInterp(r); h += '<p class="muted"><strong>Provisional catalogue reading</strong> · generated from available metadata; not a substitute for source examination.</p>'; }
    if (typeof it === 'string') return h + it.split(/\n{2,}/).map(function (p) { return '<p>' + txt(p, r.id) + '</p>'; }).join('') + '</section>';
    (it.sections || []).forEach(function (s) {
      h += '<h3>' + esc(s.h) + '</h3>';
      if (s.p) s.p.forEach(function (p) { h += '<p>' + txt(p, r.id) + '</p>'; });
      if (s.li) h += '<ul>' + s.li.map(function (p) { return '<li>' + txt(p, r.id) + '</li>'; }).join('') + '</ul>';
    });
    if (it.updated) h += '<p class="muted">Interpretation written ' + esc(it.updated) + (it.version ? ' · v' + esc(it.version) : '') + '. It reads the record; it does not change it.</p>';
    return h + '</section>';
  }
  function sourceInterpBlock(it, extra, held, orig) {
    var saved = extra && extra.interpretation, h = '<section class="interp" aria-label="Interpretation"><div class="lab">Interpretation — source-page reading, not a finding</div>';
    if (saved) {
      if (typeof saved === 'string') return h + saved.split(/\n{2,}/).map(function (p) { return '<p>' + txt(p, '') + '</p>'; }).join('') + '</section>';
      (saved.sections || []).forEach(function (x) { h += '<h3>' + esc(x.h) + '</h3>'; if (x.p) x.p.forEach(function (p) { h += '<p>' + txt(p, '') + '</p>'; }); if (x.li) h += '<ul>' + x.li.map(function (p) { return '<li>' + txt(p, '') + '</li>'; }).join('') + '</ul>'; });
      return h + '</section>';
    }
    h += '<p class="muted"><strong>Provisional source reading</strong> · generated from source-index metadata; not a substitute for reading the source itself.</p>';
    h += '<h3>What this entry identifies</h3><p>' + txt('The index identifies “' + (it.t || 'untitled source') + '”' + (it.s ? ' on ' + it.s : '') + (it.dt ? ', captured or indexed on ' + String(it.dt).slice(0, 10) : '') + '.', '') + '</p>';
    if (it.rec) h += '<p>This source is associated with catalogue record <a href="?id=' + esc(it.rec) + '">' + esc(it.rec) + '</a>. That association is a research link, not proof that every statement in the source is established.</p>';
    h += '<h3>What it can and cannot establish</h3><p>' + (held ? 'An archived copy is recorded as held, so the source can be checked directly against that copy. ' : 'The archived copy is not recorded as held, so this page currently identifies a source lead rather than a source inspected here. ') + 'The title, host, capture date and catalogue association do not by themselves establish the source’s contents, accuracy, context or legal effect.' + (orig ? ' The original-site address is shown separately from the archived-copy status.' : '') + '</p>';
    h += '<p class="muted">This is a metadata-based placeholder reading. Replace it with a source-specific interpretation after checking the complete item and recording any relevant extract, context and counter-evidence.</p>';
    return h + '</section>';
  }
  function srcsFor(id, x) { var out = []; Object.keys((x && x.rec) || {}).forEach(function (u) { if (x.rec[u] === id) { var t = ((x.items || []).filter(function (i) { return i.u === u; })[0] || {}).t; out.push({ u: u.split(' (')[0], k: skey(u), t: t || u }); } }); return out; }
  function uidLine(id, lab) { return ''; }
  function locLink(u, t) {                                   // where an original lives: the text names the original, the link opens OUR copy
    var c = copyOf(u), shown = (c && c.orig) || String(u || '').split(' (')[0];
    if (!c) return '<span>' + esc(t ? t + ' — ' : '') + esc(shown) + '</span> <span class="muted">(our archived copy is not held yet)</span>';
    var href = WB.byCopy[nurl(c.copy)] || !ours(u) ? '?src=' + c.key : c.copy;
    return '<a href="' + esc(href) + '">' + esc(t || shown) + '</a> <span class="muted">· ' + esc(c.orig ? host(c.orig) : 'our archive') + ' · our archived copy</span>';
  }

  /* ---- preservation traffic light (v0.23.0, owner 20 Dec 2026): per record, earliest request date +
     reply none(grey)/amber(ambiguous, general or partial)/red(expressly refused)/green(agreed, scope stated).
     Data: record data.preservation if present, else preservation.json by record id, else custodian match on holder,
     else grey not-asked. No date/status is invented: unknown earliest date shows "date not verified". Tap opens detail modal. */
  function presFor(r, pres) {
    var d = (r && r.data) || {};
    if (d.preservation) return d.preservation;
    if (pres && pres.records && pres.records[r.id]) return pres.records[r.id];
    var hold = String(r.holder || d.repository || '');
    var c = ((pres && pres.custodians) || []).filter(function (x) { return x.match && hold.toLowerCase().indexOf(String(x.match).toLowerCase()) >= 0; })[0];
    if (c) return c;
    return { custodian: hold || 'Holder not recorded', request_status: 'not_asked', request_earliest: null, reply_status: 'none', reply_date: null, scope: 'No preservation request for this record is recorded yet.', note: '' };
  }
  function presBlock(r, pres) {
    var p = presFor(r, pres), st = ['none','amber','red','green'].indexOf(p.reply_status) >= 0 ? p.reply_status : 'none';
    var label = { none: p.request_status === 'asked' ? 'No reply' : 'Not asked', amber: 'Amber — ambiguous / partial', red: 'Red — refused', green: 'Green — agreed to preserve' }[st];
    var dots = ['red','amber','green'].map(function (c) { return '<span class="presdot' + (st === c ? ' on ' + c : '') + '" aria-hidden="true"></span>'; }).join('') + (st === 'none' ? '<span class="presdot on grey" aria-hidden="true"></span>' : '');
    var req = p.request_status === 'asked' ? 'Preservation requested' + (p.request_earliest ? ' ' + esc(emDate(p.request_earliest)) + ' (earliest recorded)' : ' (earliest date not verified)') : 'Preservation not yet requested';
    var detail = [p.custodian ? 'Custodian: ' + p.custodian : '', req + '.', 'Reply: ' + label + (p.reply_date ? ' (' + emDate(p.reply_date) + ')' : '') + '.', p.scope || '', p.note || ''].filter(Boolean).join(' ');
    return '<p class="presrow"><button type="button" class="presbtn" data-pres="' + esc(detail) + '" aria-label="Preservation status: ' + esc(label) + '. ' + esc(req) + '"><span class="preslights">' + dots + '</span><span><strong>Preservation:</strong> ' + esc(label) + ' · ' + esc(req) + '</span></button></p>';
  }
  (function () { var s = document.createElement('style'); s.textContent = '.presrow{margin:.5rem 0}.presbtn{display:flex;gap:.6rem;align-items:center;width:100%;text-align:left;font:inherit;padding:.55rem .7rem;border:1px solid var(--line,#ccc);border-radius:10px;background:var(--card,#fff);color:var(--fg,#222);cursor:pointer}.preslights{display:inline-flex;gap:4px;flex:none}.presdot{width:14px;height:14px;border-radius:50%;background:#d8d8d8;border:1px solid #999}.presdot.on.red{background:#d32f2f}.presdot.on.amber{background:#f2a900}.presdot.on.green{background:#2e9e4f}.presdot.on.grey{background:#8a8a8a}'; document.head.appendChild(s);
    document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-pres]'); if (!b) return;
      var m = document.createElement('div'); m.className = 'fullmodal'; m.setAttribute('role','dialog'); m.setAttribute('aria-modal','true');
      m.innerHTML = '<button type="button" class="fmclose" aria-label="Close">×</button><div style="background:#fff;color:#111;max-width:560px;margin:1rem;padding:1.2rem;border-radius:14px"><h2 style="margin-top:0">Records preservation</h2><p>' + esc(b.getAttribute('data-pres')) + '</p><p class="muted">Grey = no reply / not asked · Amber = ambiguous, general or partial · Red = expressly refused · Green = agreed to preserve, scope as stated.</p></div>';
      m.addEventListener('click', function (ev) { if (ev.target === m || ev.target.classList.contains('fmclose')) m.remove(); });
      document.body.appendChild(m); }); })();

  function metaBlock(r, srcs) {                              // directly under the preview: date, our catalogue reference, where the original(s) are
    var d = r.data || {}, ti = TI[r.id], seen = {}, locs = [];
    (srcs || []).forEach(function (s) { if (!seen[nurl(s.u)]) { seen[nurl(s.u)] = 1; locs.push(locLink(s.u, s.t)); } });
    if (ti && ti.u && !seen[nurl(ti.u)] && !isPrivate(r)) { seen[nurl(ti.u)] = 1; locs.push(locLink(ti.u)); }
    if (d.url && !seen[nurl(d.url)] && !isPrivate(r)) { seen[nurl(d.url)] = 1; locs.push(locLink(d.url)); }   // v0.11.0: a blog or web record opens our archived copy
    var hold = r.holder || d.repository, ref = [r.id + (r.alias ? ' (' + r.alias + ')' : ''), d.their_ref || d.reference ? 'holder\'s reference ' + (d.their_ref || d.reference) : ''].filter(Boolean).join(' · ');
    return '<table class="ghf-ev-table recmeta"><tbody>' + row('Date of the record', r.date_display || 'not recorded') +
      (r.updated ? '<tr><th>' + ((r.rev || 1) > 1 ? 'Catalogue entry updated' : 'Added to catalogue') + '</th><td>' + esc(addedOn(r.updated)) + ((r.rev || 1) > 1 ? ' (revision ' + esc(r.rev) + ')' : '') + '</td></tr>' : '') +   // v0.14.0: the catalogue date lives here, not on results
      '<tr><th>Original record' + (locs.length > 1 ? 's' : '') + '</th><td>' + (hold ? txt(hold, r.id) + (locs.length ? '<br>' : '') : '') +
      (locs.length ? locs.join('<br>') : (hold ? '' : '<span class="muted">not recorded</span>')) + '</td></tr></tbody></table>';
  }
  function isText(r) { var t = String(((r.data || {}).type) || '') + ' ' + (KINDS[r.kind] || ''); return !isFootage(r) && r.kind !== 'artifact' && r.kind !== 'media' && !IMGRE.test(t); }
  function renderTBD(id) {                                  // v0.17.0: a TBD entry: mostly blank by design; what is unknown, and every statement citing it
    document.body.classList.add('recpage'); foot(true); app.innerHTML = '<p class="muted">Loading ' + esc(id) + '…</p>';
    Promise.all([SRC.get(id).catch(function () { return { item: null, links: [] }; }), tbdP]).then(function (a) {
      var r = a[0] && a[0].item, e = ((a[1] || {}).entries || {})[id];
      if (!r && !e) throw new Error('not found');
      e = e || {}; var d = (r && r.data) || {}, title = (r && r.title) || e.label || id, cb = e.cited_by || [];
      ttl(id + ' · ');
      var h = '<p class="backrow"><a class="backic" aria-label="Back to search" title="Back" href="' + esc(window.__cs || './') + '">≪</a></p>' + uidLine(id) +
        '<h1>' + esc(id) + ': ' + esc(title) + ' <span class="tbdp tbdh">TBD</span></h1>';
      h += '<p class="tbdst">' + (r ? 'Catalogue entry · to be determined' : 'Proposed catalogue entry · to be determined. The entry is waiting for approval to join the catalogue; until then this page shows what is not yet known and the statements that cite it.') + '</p>';
      var tbdRec = { id: id, title: title, kind: 'tbd', data: d }; SKETCHED[id] = tbdRec;
      h += shareRow('id', id, id + ': ' + title, 1);
      h += sketchFig(tbdRec, 'no file: the record itself is to be determined');
      h += '<h2>What is not yet known</h2>';
      var un = [].concat(r && r.summary ? [r.summary] : [], r && d.description && d.description !== r.summary ? [d.description] : [], r ? [] : (e.unknown || []));
      if (!un.length) un = e.unknown || [];
      h += un.length ? un.map(function (p) { return '<p>' + txt(p, id) + '</p>'; }).join('') : '<p class="nya">Not yet written.</p>';
      var rel = (e.related || []).filter(function (x) { return x !== id; });
      if (rel.length) h += '<h2>Related records</h2>' + linkedList(rel);
      h += '<h2 id="cited-by">Cited by (' + cb.length + ')</h2>';
      h += cb.length ? '<ol class="cby">' + cb.map(function (c) {
        var href = c.page + '#' + c.anchor;
        return '<li><a class="cbl" href="' + esc(href) + '">' + esc(c.page_title || c.page) + ' <span class="cba">#' + esc(c.anchor) + '</span></a>' + (c.text ? '<blockquote class="cbt">' + esc(c.text) + ' <span class="tbdp">TBD</span></blockquote>' : '') + '</li>';
      }).join('') + '</ol>' : '<p class="nya">No page cites this entry yet.</p>';
      if (r) h += dependBlock(r); h += '<h2>Record details</h2><table class="ghf-ev-table"><tbody>' + row('ID', r.id) + row('Kind', KINDS[r.kind] || r.kind) + row('Title', r.title, r.id) + row('Date', r.date_display) + row('Status', r.status) + row('Holder', r.holder || d.repository, r.id) + '</tbody></table>';
      app.innerHTML = h; reveal(); hydrateLinked(rel); window.scrollTo(0, 0);
    }).catch(function (err) { app.innerHTML = '<p class="backrow"><a class="backic" aria-label="Back to search" title="Back" href="' + esc(window.__cs || './') + '">≪</a></p><div class="err">Entry ' + esc(id) + ' could not be read (' + esc(err.message) + ').</div>'; });
  }

  function dependability(r){ if(!r) return null; var d=r.data||{},score=20,why=[];
    if(r.holder||d.repository){score+=15;why.push('named holder/repository');}
    if(d.reference||d.their_ref){score+=15;why.push('archive/reference number');}
    if(r.date_display||r.date_sort){score+=10;why.push('dated');}
    if(r.summary){score+=15;why.push('catalogue summary/description');}
    if(r.body){score+=15;why.push('verbatim transcript held');}
    if((d.sources||[]).length||d.url){score+=10;why.push('source file/link held');}
    if(r.kind==='missing_record'){score=Math.min(score,35);why.push('record not yet found — lead only');}
    if(r.kind==='catalogue_candidate'){score=Math.min(score,45);why.push('candidate, not yet accepted');}
    if(/unverified|not established|inferred/i.test(JSON.stringify(r))) {score-=10;why.push('contains unverified/inferred element');}
    if(/photographer, date and original holder not recorded|artist and date not recorded|match .* is not checked/i.test(JSON.stringify(r))) {score=Math.min(score,35);why.push('provenance unrecorded/unchecked — reference image only, capped');}
    score=Math.max(5,Math.min(100,score));
    var label=score>=80?'High':score>=60?'Moderate-high':score>=40?'Moderate':'Low / lead only';
    return {score:score,label:label,why:why}; }
  function dependBadge(it){ if(!it)return ''; var r=it.r||{id:it.id||it.key,title:it.rt||it.t,summary:it.d,date_sort:it.ds,kind:it.ic||'',data:{type:it.ty||'',url:it.ou||''}}; var x=dependability(r); return x?'<div class="dep">Dependability '+x.score+'/100 · '+esc(x.label)+(it.r?'':' · uncatalogued source')+'</div>':''; }
  function dependBlock(r){ var x=dependability(r); if(!x)return ''; return '<h2>Dependability</h2><p><strong>'+x.score+'/100 — '+esc(x.label)+'.</strong> Scored from what the catalogue itself holds: '+esc(x.why.join('; ')||'title only')+'. This scores the artefact record’s evidential dependability, not the truth of every statement in it.</p>'; }
  function fillRelated(r){
    var tags=(window.CedwynTags?CedwynTags.derive(r):[]), year=(String(r.date_sort||r.date_display||'').match(/\d{4}/)||[])[0];
    getJSON('https://unclehowell.github.io/cedwyn-catalogue/mirror/mirror.json').then(function(m){
      var scored=(m.records||[]).filter(function(x){return x.id&&x.id!==r.id;}).map(function(x){
        var xt=(window.CedwynTags?CedwynTags.derive(x):[]), shared=tags.filter(function(t){return xt.indexOf(t)>=0;}).length;
        var sc=shared*3; if(year&&JSON.stringify(x).indexOf(year)>=0)sc+=1;
        return {id:x.id,title:x.title||'',sc:sc,shared:shared};
      }).filter(function(x){return x.shared>0;}).sort(function(a,b){return b.sc-a.sc||a.id.localeCompare(b.id,'en',{numeric:true});}).slice(0,8);
      var el=document.getElementById('related-records'); if(!el)return;
      el.innerHTML=scored.length?'<ul class="linked">'+scored.map(function(x){return '<li><a href="?id='+esc(x.id)+'"><b>'+esc(x.id)+'</b> — '+esc(x.title)+'</a></li>';}).join('')+'</ul><p class="muted">Related by shared hashtags: '+esc(tags.join(', '))+'.</p>':'<p class="muted">No related record found by shared hashtags ('+esc(tags.join(', '))+').</p>';
    }).catch(function(){ var el=document.getElementById('related-records'); if(el)el.innerHTML='<p class="muted">Related records could not be loaded from the mirror.</p>'; });
  }
  function renderRecord(id) {
    if (/^TBD-/.test(id)) return renderTBD(id);
    document.body.classList.add('recpage'); foot(true); app.innerHTML = '<p class="muted">Loading ' + esc(id) + '…</p>';
    Promise.all([SRC.get(id), pagesP, thumbsP, extraP, wbP, logosP, presP]).then(function (a) {
      var r = a[0].item, links = a[0].links, extra = (a[1] || {})[id] || null, srcs = srcsFor(id, a[3]);
      if (!r) throw new Error('not found');
      var d = r.data || {}; ttl(r.id + ' · ');
      var rel = {}; (links || []).forEach(function (l) { var t = l.target || l.to || (l.src === r.id ? l.dst : l.src) || l.id || l.dst; if (t && t !== r.id) rel[t] = 1; });
      (JSON.stringify(r).match(IDRE) || []).forEach(function (m) { if (m !== r.id) rel[m] = 1; });
      var h = '<p class="backrow"><a class="backic" aria-label="Back to search" title="Back" href="' + esc(window.__cs || './') + '">≪</a></p>' + uidLine(r.id) + '<h1>' + esc(r.id) + ': ' + esc(displayTitle(r)) + '</h1>';
      var pv = previewFig(r, srcs);
      SKETCHED[r.id] = r;
      h += shareRow('id', r.id, r.id + ': ' + displayTitle(r), 1);
      if (r.kind === 'email') h += emailBlock(r);                // v0.10.0: an email shows its header, not a picture
      else {
      if (isPrivate(r)) h += artifactCard(r);
      else if (pv) h += pv;
      else h += sketchFig(r, srcs && srcs.length ? '<a href="' + esc(srcs[0].u) + '" rel="noopener">open archived file</a>' : 'file pending'); }
      h += recordPdf(r);
      h += metaBlock(r, srcs); h += presBlock(r, a[6]);
      h += '<h2>Description</h2>';
      var desc = [r.summary, d.description && d.description !== r.summary ? d.description : '', d.provenance].filter(Boolean);
      if (desc.length) h += desc.map(function (p) { return '<p>' + txt(p, r.id) + '</p>'; }).join('');
      else h += '<p>' + txt('Catalogue description (generated 21 Dec 2026 from the record metadata; no fuller description was held): ' + (r.title||r.id) + (r.date_display ? ', dated ' + r.date_display : '') + (r.holder ? ', held by / recorded at ' + r.holder : '') + ((d.reference||d.their_ref) ? ', reference ' + (d.reference||d.their_ref) : '') + '. Kind: ' + (KINDS[r.kind]||r.kind) + (d.type ? '; type: ' + d.type : '') + '. This describes the catalogue entry only and does not add facts about the underlying original.', r.id) + '</p>';
      if (r.body) h += '<h2>Transcript</h2>' + trx('<blockquote class="verbatim">' + rdx(txt(r.body, r.id), r.id) + '</blockquote>' +
        (/\u2588/.test(r.body) ? '<p class="muted">Black blocks mark redacted passages. <a href="/catalogue/request-original/?id=' + encodeURIComponent(r.id) + '">Request the uncensored original (£9.99)</a>.</p>' : ''));
      else if (extra && extra.extract) h += '<h2>Transcript</h2>' + trx('<p class="muted">' + esc(extra.extract_label || 'Extract (public-safe, verbatim)') + '</p><blockquote class="verbatim">' + txt(extra.extract, r.id) + '</blockquote>');
      else h += '<h2>Transcript</h2><p class="nya">No verbatim transcript is held in the catalogue for this record yet. Nothing is invented here: the description above is the public-safe text held, and the original must be read at the holder/reference given before quoting it.</p>';
      h += '<h2>Interpretation</h2>' + interpBlock(r, extra);
      h += sourceAssessmentHTML(r); h += dependBlock(r);
      h += '<h2>Record details</h2><table class="ghf-ev-table"><tbody>' + row('ID', r.id + (r.alias ? ' (' + r.alias + ')' : ''), r.id) + row('Kind', KINDS[r.kind] || r.kind) + row('Full catalogue title', r.title, r.id) +
        row('Date', r.date_display) + row('Status', r.status) + row('Type', d.type) + row('Evidence label', d.label) + row('Holder', r.holder || d.repository, r.id) +
        row('Reference', d.their_ref || d.reference) + row('Artifact', d.artifact) + row('Evidence grade', d.evidence_grade ? d.evidence_grade + (d.grade_note ? ' — ' + d.grade_note : '') : '') +
        row('Why we believe it exists', d.why_we_believe_it_exists, r.id) + row('How to obtain', d.obtain, r.id) + row('Source', typeof d.source === 'string' ? d.source : '', r.id) + (r.kind === 'forensic_assessment' ? row('Semantic version', 'v' + d.version + ' (SemVer 2.0.0)') : '') +

        row('Record entry', 'revision ' + (r.rev || 1) + (r.updated ? ', updated ' + r.updated.slice(0, 10) : '')) + '</tbody></table>';
      h += '<h2>Related records</h2><div id="related-records">' + (Object.keys(rel).length ? linkedList(Object.keys(rel).sort()) : '<p class="muted">Finding related records by shared hashtags…</p>') + '</div>';
      if (window.CedwynTags) h += CedwynTags.chips(r);
      h += '<p class="muted">Raw record: <a href="' + esc(CONFIG.rest + '/' + r.id) + '">JSON</a>' + (r.page && r.page.charAt(0) === '/' ? ' · ' + (r.kind === 'forensic_assessment' ? 'Assessment page: ' : 'Earlier page: ') + '<a href="https://bucklerfamily.estate' + esc(r.page) + '">' + esc(r.page) + '</a>' : '') + '</p>';
      h += spillIntakeLink();
      app.innerHTML = rdx(h, r.id); revealAfterHydrate(); hydrateLinked(Object.keys(rel)); if(!Object.keys(rel).length) fillRelated(r); window.scrollTo(0, 0);
    }).catch(function (e) { app.innerHTML = '<p class="backrow"><a class="backic" aria-label="Back to search" title="Back" href="' + esc(window.__cs || './') + '">≪</a></p><div class="err">Record ' + esc(id) + ' could not be read (' + esc(e.message) + '). It may not be in the records yet.</div>'; });
  }
  function renderSource(key) {                              // OUR archived copy of a page or file: the one place that links out (live site, then Internet Archive)
    document.body.classList.add('recpage'); foot(true);
    var back = '<p class="backrow"><a class="backic" aria-label="Back to search" title="Back" href="' + esc(window.__cs || './') + '">≪</a></p>';
    Promise.all([wbP, pagesP]).then(function (loaded) {
      var pageExtras = loaded[1] || {};
      var sourceExtra = pageExtras['SRC-' + key] || pageExtras[key] || null;
      var it = (all || []).filter(function (x) { return x.key === key; })[0] || SRCK[key];
      if (!it) { Object.keys(WB.byOrig).some(function (n) { var w = WB.byOrig[n]; if (skey(w.copy) === key) { it = { t: w.t, ou: w.copy, key: key, dt: w.dt, tab: 'web', s: host(w.orig) }; return true; } return false; }); }
      if (!it) { app.innerHTML = back + '<div class="err">Source ' + esc(key) + ' is not in the search index.</div>'; return; }
      ttl(String(it.t || '').slice(0, 60) + ' · ');
      var held = ours(it.ou), w = WB.byCopy[nurl(it.ou)], orig = w ? w.orig : (held ? null : it.ou);
      var h = back + uidLine(key, 'src') + '<h1>' + esc(it.t) + '</h1>' + (held ? '<p class="unc">Our archived copy</p>' : '<p class="unc">Uncatalogued source</p>') +
        (it.rec ? '<p class="muted">Described by catalogue record <a href="?id=' + esc(it.rec) + '">' + esc(it.rec) + '</a>.</p>' : '<p class="muted">No catalogue record describes this ' + (held ? 'archived copy' : 'source') + ' yet, so it has no record UID; it is listed for the catalogue to take up.</p>');
      h += shareRow('src', key, it.t, 1);
      var img = it.tk ? '<img data-tk="' + esc(it.tk) + '" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" alt="Preview of ' + esc(it.t) + '">' : it.img ? '<img src="' + esc(it.img) + '" alt="Preview of ' + esc(it.t) + '" onerror="this.remove()">' : '';
      var srcRec = { id: key, title: it.t, kind: 'source', data: { type: it.ty || '' } }; SKETCHED[key] = srcRec;
      if (held) h += img ? '<figure class="prev"><a href="' + esc(it.ou) + '" data-full="' + esc(it.ou) + '" data-kind="' + (it.tab === 'pdf' ? 'pdf' : '') + '" aria-label="Open file full screen">' + img + '</a><figcaption>' + (it.tab === 'pdf' ? 'First page' : 'Preview') + ' · <a href="' + esc(it.ou) + '">open our archived copy</a></figcaption></figure>'
        : sketchFig(srcRec, '<a href="' + esc(it.ou) + '">open our archived copy</a>');
      else h += (img ? '<figure class="prev">' + img + '<figcaption>Preview · our archived copy is not held yet</figcaption></figure>' : sketchFig(srcRec, 'our archived copy is not held yet'));
      h += '<table class="ghf-ev-table recmeta"><tbody>' + row('Date captured', it.dt ? String(it.dt).slice(0, 10) : 'not recorded') +
        '<tr><th>Catalogue reference</th><td>' + esc(key) + (it.rec ? ' · described by <a href="?id=' + esc(it.rec) + '">' + esc(it.rec) + '</a>' : '') + '</td></tr>' +
        '<tr><th>Our archived copy</th><td>' + (held ? '<a href="' + esc(it.ou) + '">' + esc(it.ou.replace(/^https?:\/\//, '')) + '</a>' : '<span class="muted">not held yet</span>') + '</td></tr>' +
        (orig ? '<tr><th>Original website</th><td>' + (held ? '<a href="' + esc(orig) + '" rel="noopener external">' + esc(orig) + '</a>' : esc(orig)) + '</td></tr>' : '') +
        (orig && held ? '<tr><th>Public archived copy</th><td><a href="' + esc(wbMachine(orig)) + '" rel="noopener external">Internet Archive Wayback Machine</a></td></tr>' : '') + '</tbody></table>';
      h += '<h2>Description</h2><p class="nya">Description not yet added.</p><p class="muted">' + esc(it.s || '') + '</p>';
      if (it.tab !== 'images') h += '<h2>Transcript</h2><p class="nya">' + (held ? 'The text is in <a href="' + esc(it.ou) + '">our archived copy</a>; a transcript is not yet added here.' : 'Transcript not yet added.') + '</p>';
      h += '<h2>Interpretation</h2>' + sourceInterpBlock(it, sourceExtra, held, orig); h += dependBlock({id:key,title:it.t,summary:it.s,date_sort:it.dt,kind:'source',data:{type:it.ty||'',url:it.ou||''}});
      app.innerHTML = h; revealAfterHydrate(); window.scrollTo(0, 0);
    });
  }

  function route() {
    P = new URLSearchParams(location.search); var id = (P.get('id') || '').trim().toUpperCase();
    if (id) return renderRecord(id);
    var sk = (P.get('src') || '').trim();
    if (all) return sk ? renderSource(sk) : renderList();
    Promise.all([SRC.list(), extraP, thumbsP, wbP, logosP, tbdP]).then(function (x) { TBDX = x[5]; all = build(x[0], x[1]); if (sk) renderSource(sk); else renderList(); }).catch(function (e) { reveal(); app.innerHTML = '<div class="err">The records could not be read (' + esc(e.message) + '). Try again in a moment.</div>'; });
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="?"]'); if (!a || e.metaKey || e.ctrlKey) return;
    e.preventDefault(); history.pushState(null, '', a.getAttribute('href')); if (!/[?&](id|src)=/.test(a.getAttribute('href'))) shown = 60; route(); window.scrollTo(0, 0);
  });
  window.addEventListener('popstate', route);
  route();
})();
