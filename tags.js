/* Cedwyn catalogue hashtags + entity mentions (19 Dec 2026).
   Every record derives hashtags from its own title, summary, transcript and type.
   Entity words in record text link to that entity's Catalogue Carousel collection. */
(function (g) {
  var ENTITIES = [
    ['Barn', /\bbarns?\b/i, 'The Barn'],
    ['Stable', /\bstables?\b/i, 'The Stable'],
    ['ManorHouse', /\bmanor house\b|tŷ mawr|\bgreat house\b/i, 'The Manor House'],
    ['Church', /st dochdwy|\bchurch\b/i, 'The Church'],
    ['Cemetery', /\bcemetery\b|\bburials?\b|\bskeletons?\b|\binhumations?\b/i, 'The Cemetery'],
    ['Excavation', /\bexcavat\w*\b|\barchaeolog\w*\b/i, 'Excavation'],
    ['Parcels', /\bparcel [abc]\b|\bparcels\b/i, 'Parcels'],
    ['Tithe', /\btithe\b/i, 'Tithe'],
    ['Census', /\bcensus\b/i, 'Census'],
    ['Newspapers', /\bnewspaper\b|western mail|south wales (echo|daily news)/i, 'Newspapers'],
    ['Photographs', /\bphotographs?\b|\bphoto\b/i, 'Photographs'],
    ['MapsAndPlans', /\bmaps?\b|\bplans?\b|\bsurvey\b/i, 'Maps & Plans'],
    ['Possession', /\bpossession\b|\beviction\b/i, 'Possession'],
    ['Demolition', /\bdemolition\b|\bdemolished\b/i, 'Demolition'],
    ['Planning', /\bplanning\b/i, 'Planning'],
    ['TitleRegistration', /land registry|\btitle (number|registration)\b|WA23\d{4}|WA24\d{4}/i, 'Title Registration'],
    ['FOI', /\bFOI\b|freedom of information/i, 'FOI'],
    ['Preservation', /\bpreservation\b|\bpreserve\b/i, 'Preservation'],
    ['WilliamsFamily', /\bwilliams\b/i, 'Williams Family'],
    ['BucklerFamily', /\bbuckler\b/i, 'Buckler Family'],
    ['AttemptsToMakeOccupancyAppearPermissive', /\b(licen[cs]e|permissive|permission|occupancy|occupation|tenant|tenancy)\b/i, 'Attempts to make occupancy appear permissive'],
    ['Eviction1988', /1988[\s\S]{0,80}(evict|demolit|dispossess)|(evict|demolit)[\s\S]{0,80}1988/i, '1988 eviction & demolition'],
    ['Quarrying1877Agreement', /1877|quarry|quarrying|limeworks/i, '1877 agreement & quarrying'],
    ['CommonRights', /common rights|grazing|leckwith common|village green/i, 'Common rights'],
    ['CompulsoryPurchase', /compulsory purchase|eminent domain|crichel down|laid before parliament/i, 'Compulsory purchase'],
    ['PreservationHolds', /preservation|litigation hold|destroyed|destruction/i, 'Preservation & destruction']
  ];
  /* Curated: owner-named associations the words alone would miss. EV-0018 (six skeletons of
     big men, c.1858, found digging foundations at Llandough Church Farm) sits in the barn
     collection as related; its own description states the location accurately. */
  var EXTRA = { 'EV-0018': ['Barn'] };
  function text(r) {
    var d = (r && r.data) || {};
    return [r && r.title, r && r.summary, r && r.body, d.type, d.description, r && r.kind].filter(Boolean).join(' ');
  }
  function derive(r) {
    var t = text(r), out = [];
    ENTITIES.forEach(function (e) { if (e[1].test(t)) out.push(e[0]); });
    ((EXTRA[r && r.id]) || []).forEach(function (x) { if (out.indexOf(x) < 0) out.unshift(x); });
    if(!out.length && r && r.kind) out.push(r.kind.replace(/(^|_)([a-z])/g,function(m,u,c){return c.toUpperCase()})); return out.slice(0, 12);
  }
  function label(tag) {
    for (var i = 0; i < ENTITIES.length; i++) if (ENTITIES[i][0] === tag) return ENTITIES[i][2];
    return tag; // CamelCase preserved, never lowercase-normalised
  }
  var MENTIONS = [
    [/\b(barns?)\b/gi, 'Barn'], [/\b(stables?)\b/gi, 'Stable'],
    [/\b(manor house)\b/gi, 'ManorHouse'], [/\b(cemetery)\b/gi, 'Cemetery']
  ];
  function linkMentions(html) {
    MENTIONS.forEach(function (m) {
      html = html.replace(m[0], '<a class="ent" href="/catalogue/carousel/?tag=' + m[1] + '" title="See every catalogue record about this">$1</a>');
    });
    return html;
  }
  function chips(r) {
    var tags = derive(r);
    if (!tags.length) return '';
    return '<h2>Hashtags</h2><p class="tags">' + tags.map(function (t) {
      return '<a class="tag" href="/catalogue/carousel/?tag=' + t + '">#' + t + '</a>';
    }).join(' ') + '</p>';
  }
  g.CedwynTags = { derive: derive, label: label, linkMentions: linkMentions, chips: chips, entities: ENTITIES };
})(typeof window !== 'undefined' ? window : this);

/* ---- Catalogue media overlay v1.0.0 (27 Dec 2026) ----
   Adds the 1988 ITV Cymru Wales / Great House Farm footage to the browser and plays it, on the owner's brief of
   27 Dec 2026 (unclehowell/bucklerfamily-estate#704; follows #702). It is display code only: it never edits a record.
   Data (the three add-only records MED-0233, MED-0234, MED-0236, the hosted media URLs and the citation correction) lives in
   media/records-extra-2026-12.json in this repository. When the central catalogue (D1) carries the same records, the overlay
   adds nothing twice; the records are skipped if their ids are already served by /api/catalogue.
   - Videos tab: only catalogue records whose kind is media and whose type is tv, video or film (footage); non-media records
     that merely mention footage are removed from the tab and from its count; cards with a hosted copy show play controls.
   - Record pages: EV-0083, MED-0046, MED-0233 and MED-0234 show the hosted viewing copy as a video player.
   - EV-0083 (alias GHF-E113) and MED-0046: the wrong YouTube ID 4GXmR7mAas0 is replaced in the displayed text by the hosted
     copy, with the superseded ID kept visible and marked as superseded.
   MED-0235 is reserved for a third item: nothing asserted, no record created. — Pally */
(function () {
  'use strict';
  if (typeof window === 'undefined' || !window.fetch || !window.Response) return;
  var OF = window.fetch;
  var DATA_URL = 'media/records-extra-2026-12.json';
  var DP = OF(DATA_URL, { headers: { accept: 'application/json' } }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
  var LINKS = {}, VID = {}, CITE = {}, EXTRA = {}, EXTRAS = [];
  var RECS = [];
  window.__CAT_RECORDS = RECS;
  function init(d) {
    LINKS = d.links || {}; VID = d.videos || {}; CITE = d.cite_fix || {};
    EXTRAS = d.records || [];
    EXTRAS.forEach(function (r) { EXTRA[r.id] = r; });
  }
  /* cedwyn-catalogue#110: run init once and set the flag only when it succeeds, so a failure
     can retry on the next fetch instead of breaking every catalogue load on a warm cache. */
  function ensureInit(d) {
    if (window.__catInit) return;
    try { init(d); window.__catInit = 1; } catch (e) { window.__catInit = 0; }
  }
  function J(o, status) { return new Response(JSON.stringify(o), { status: status || 200, headers: { 'content-type': 'application/json; charset=utf-8' } }); }
  function escH(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fixStr(s, id) {
    var c = CITE[id];
    if (!c || typeof s !== 'string') return s;
    if (s.indexOf(c.pattern) >= 0) s = s.split(c.pattern).join(c.replace_with);
    return s;
  }
  function deepFix(o, id) {
    if (typeof o === 'string') return fixStr(o, id);
    if (Array.isArray(o)) { for (var i = 0; i < o.length; i++) o[i] = deepFix(o[i], id); return o; }
    if (o && typeof o === 'object') { Object.keys(o).forEach(function (k) { o[k] = deepFix(o[k], id); }); }
    return o;
  }
  function patchItem(it) { if (it && it.id && CITE[it.id]) deepFix(it, it.id); return it; }
  function localGet(id) {
    var up = String(id || '').toUpperCase();
    if (EXTRA[up]) return EXTRA[up];
    for (var k in EXTRA) if (EXTRA[k].alias && String(EXTRA[k].alias).toUpperCase() === up) return EXTRA[k];
    return null;
  }
  function singleLinks(id) { return (LINKS[id] || []).map(function (t) { return { rel: 'related', target: t }; }); }
  function patchSingle(resp, url) {
    var m = /\/api\/catalogue\/([^\/?#]+)\/?/i.exec(url || '');
    var id = m ? decodeURIComponent(m[1]).toUpperCase() : '';
    var loc = localGet(id);
    if (!resp.ok) return loc ? J({ item: loc, links: singleLinks(loc.id) }) : resp;
    return resp.clone().json().then(function (j) {
      if (j && j.item) { patchItem(j.item); if (!j.links) j.links = []; }
      return J(j, resp.status);
    }).catch(function () { return resp; });
  }
  function patchList(resp, url) {
    if (!resp.ok) return resp;
    return resp.clone().json().then(function (d) {
      if (!d || !Array.isArray(d.items)) return J(d, resp.status);
      var U = new URL(url || location.href, location.href);
      var off = parseInt(U.searchParams.get('offset') || '0', 10) || 0;
      if (off === 0) RECS.length = 0;
      d.items.forEach(function (it) { patchItem(it); RECS.push(it); });
      var realTotal = d.total || 0;
      var last = d.items.length === 0 || (off + d.items.length >= realTotal);
      if (last) {
        var add = [];
        EXTRAS.forEach(function (ex) {
          var present = RECS.some(function (x) { return x.id === ex.id; });
          if (!present) { RECS.push(ex); add.push(ex); }
        });
        if (add.length) {
          d.items = d.items.concat(add);
          d.total = realTotal + add.length;
          if (Array.isArray(d.kinds)) d.kinds.forEach(function (k) { if (k && k.kind === 'media') k.n = (k.n || 0) + add.length; });
        }
      } else {
        d.total = realTotal + EXTRAS.filter(function (ex) { return !RECS.some(function (x) { return x.id === ex.id; }); }).length;
      }
      return J(d, resp.status);
    }).catch(function () { return resp; });
  }
  /* Second parameter is `opts`, not `init`: `init` shadowed the init(d) function above (#110). */
  window.fetch = function (input, opts) {
    var url = typeof input === 'string' ? input : (input && input.url) || '';
    var p = OF.apply(this, arguments);
    var path = url.split('?')[0];
    if (/\/api\/catalogue\/[A-Za-z0-9-]+\/?$/.test(path) || /\/api\/catalogue\?/.test(url) || /\/api\/catalogue$/.test(path)) {
      return p.then(function (resp) {
        return DP.then(function (d) {
          if (!d) return resp;
          ensureInit(d);
          if (/\/api\/catalogue\/[A-Za-z0-9-]+\/?$/.test(path)) return patchSingle(resp, url);
          return patchList(resp, url);
        });
      });
    }
    return p;
  };

  /* ---- display helpers ---- */
  var FOOT_T = /\b(film|films|footage|video|videocassette|broadcast|newsreel|television|cine)\b|\b(HTV|ITV|BBC|S4C|TWW)\b/i,
      FOOT_D = /\b(film|footage|video|broadcast|newsreel|television|audiovisual|moving image)\b/i;
  function isFootage(r) { var d = r.data || {}; if (/analysis|secondary/i.test(String(d.label || ''))) return false; return FOOT_D.test([d.type, d.medium].join(' ')) || FOOT_T.test(String(r.title || '')); }
  function isVideoMedia(r) { var d = r.data || {}; return r.kind === 'media' && /^(tv|video|film)$/i.test(String(d.type || '')); }
  function allowed(r) { return isVideoMedia(r) && isFootage(r); }
  function fold(s) { s = String(s == null ? '' : s); if (typeof s.normalize === 'function') s = s.normalize('NFKD'); return s.replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
  function matches(r, q) { var qq = fold(q); if (!qq) return true; var toks = qq.split(/\s+/).filter(Boolean); var hay = fold(JSON.stringify(r).toLowerCase()); return toks.every(function (t) { return hay.indexOf(t) >= 0; }); }
  function byId(id) { if (EXTRA[id]) return EXTRA[id]; for (var i = 0; i < RECS.length; i++) if (RECS[i].id === id) return RECS[i]; return null; }
  function getParam(k) { try { return (new URLSearchParams(location.search).get(k) || '').trim(); } catch (e) { return ''; } }
  function on(sel, fn) { [].slice.call(document.querySelectorAll(sel)).forEach(fn); }

  function posterFor(id) {
    var lab = id === 'MED-0234' ? '5-second clip' : (id === 'MED-0233' ? 'Complete ITV Cymru Wales item, c. 30 Nov 1988' : 'Viewing copy: complete 1988 item');
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 360"><rect width="480" height="360" fill="#141416"/><rect x="12" y="12" width="456" height="336" fill="none" stroke="#8a8a8a"/><circle cx="240" cy="160" r="46" fill="rgba(255,255,255,0.14)" stroke="#fff" stroke-width="3"/><path d="M226 136 l48 24 -48 24 Z" fill="#fff"/><text x="240" y="280" text-anchor="middle" font-family="Georgia,serif" font-size="21" fill="#f3e9d2">' + escH(lab) + '</text><text x="240" y="310" text-anchor="middle" font-family="Arial,sans-serif" font-size="14" fill="#c9c2b2">' + escH(id) + ' · owner&#39;s family copy</text></svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }
  function wireVideo(v, url, id) {
    var blobP = null, tried = false;
    function toBlob() {
      if (blobP) return blobP;
      blobP = OF(url).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); })
        .then(function (buf) { return URL.createObjectURL(new Blob([buf], { type: 'video/mp4' })); });
      return blobP;
    }
    function fallback() {
      if (tried) return; tried = true;
      toBlob().then(function (u) { var t = v.currentTime || 0; v.src = u; try { v.load(); v.currentTime = t; } catch (e) {} }, function () {});
    }
    v.addEventListener('error', fallback);
    v.addEventListener('loadedmetadata', function () { clearTimeout(timer); });
    var timer = setTimeout(function () { if (v.readyState === 0) fallback(); }, 3000);
    v.src = url;
  }
  function stopNav(e) { e.stopPropagation(); }

  /* ---- Videos tab: only media footage records; play controls on cards that have a hosted copy ---- */
  function enhanceCard(card, id) {
    var vinfo = VID[id]; if (!vinfo || card.getAttribute('data-catvid') === '1') return;
    var th = card.querySelector('.th'); if (!th) return;
    card.setAttribute('data-catvid', '1');
    var wrap = document.createElement('span');
    wrap.className = 'th vim vff';
    wrap.style.cssText = 'display:block;width:100%;height:auto;aspect-ratio:16/9;border-radius:12px;overflow:hidden;background:#000;border:1px solid var(--line,#ccc)';
    var v = document.createElement('video');
    v.controls = true; v.preload = 'metadata'; v.playsInline = true;
    v.style.cssText = 'width:100%;height:100%;object-fit:contain;background:#000;display:block';
    v.setAttribute('poster', posterFor(id));
    v.setAttribute('aria-label', (byId(id) && byId(id).title) || id);
    v.addEventListener('click', stopNav); v.addEventListener('dblclick', stopNav);
    wireVideo(v, vinfo.url, id);
    wrap.appendChild(v);
    th.parentNode.replaceChild(wrap, th);
  }
  function decorateVideos(q) {
    var kept = 0;
    on('#app .vi', function (c) {
      var a = c.querySelector('a.vt') || c.querySelector('a[href^="?id="]');
      var id = a ? decodeURIComponent(((/[?&]id=([^&]+)/.exec(a.getAttribute('href') || '') || [])[1]) || '') : '';
      var r = id ? byId(id) : null;
      if (!r || !allowed(r)) { if (c.parentNode) c.parentNode.removeChild(c); return; }
      kept++;
      enhanceCard(c, id);
    });
    on('#app .vgal', function (g) { if (!g.querySelector('.vi') && g.parentNode) g.parentNode.removeChild(g); });
    on('#app h3.vo', function (h) { var n = h.nextElementSibling; if (!n || !n.querySelector || !n.querySelector('.vi')) { if (h.parentNode) h.parentNode.removeChild(h); } });
    var n = RECS.filter(function (r) { return allowed(r) && matches(r, q); }).length;
    var meta = document.querySelector('#app .sx .meta > span');
    if (meta) {
      var want = 'About ' + n + ' result' + (n === 1 ? '' : 's') + (q ? ' for ' + q : '');
      if (meta.getAttribute('data-catmeta') !== want) {
        meta.setAttribute('data-catmeta', want);
        meta.innerHTML = 'About ' + n + ' result' + (n === 1 ? '' : 's') + (q ? ' for <b>' + escH(q) + '</b>' : '');
      }
    }
    if (n === 0 && kept === 0 && !document.querySelector('#app .none')) {
      var p = document.createElement('p'); p.className = 'none';
      p.textContent = 'No video records match' + (q ? ' for "' + q + '"' : '') + '.';
      var host = document.querySelector('#app .sx') || document.getElementById('app');
      if (host) host.appendChild(p);
    }
  }
  function fixVideoCount(q) {
    if (!RECS.length) return;
    var n = RECS.filter(function (r) { return allowed(r) && matches(r, q); }).length;
    on('#tabs a', function (a) {
      if (!/^\s*Videos\b/.test(a.textContent || '')) return;
      var sm = a.querySelector('small');
      if (sm && sm.textContent !== String(n)) sm.textContent = String(n);
    });
  }

  /* ---- record pages: player for the hosted viewing copies ---- */
  function insertPlayer(id) {
    if (document.getElementById('cat-video-fig')) return;
    var vinfo = VID[id]; if (!vinfo) return;
    var h1 = document.querySelector('#app h1'); if (!h1) return;
    var old = document.querySelector('#app figure.sketchfig');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var fig = document.createElement('figure');
    fig.id = 'cat-video-fig'; fig.className = 'prev'; fig.style.cssText = 'margin:8px 0;text-align:left';
    var v = document.createElement('video');
    v.id = 'cat-video'; v.controls = true; v.playsInline = true; v.preload = 'metadata';
    v.style.cssText = 'width:100%;max-height:66vh;background:#000;border-radius:10px;display:block';
    v.setAttribute('poster', posterFor(id));
    wireVideo(v, vinfo.url, id);
    fig.appendChild(v);
    var cap = document.createElement('figcaption');
    cap.style.cssText = 'font-size:13px;color:var(--mut,#666);margin-top:4px;line-height:1.4';
    cap.innerHTML = escH(vinfo.caption) + ' <a href="' + escH(vinfo.url) + '" rel="noopener">MP4 file</a> (' + escH(id) + ').';
    fig.appendChild(cap);
    h1.parentNode.insertBefore(fig, h1.nextSibling);
  }
  function decorateRecord() {
    if (!document.body.classList.contains('recpage')) return;
    var h1 = document.querySelector('#app h1'); if (!h1) return;
    var m = /^\s*(?:MED|EV)-\d{3,4}\b/.exec(h1.textContent || '');
    var id = m ? m[0].trim() : '';
    if (!id) return;
    if (VID[id]) insertPlayer(id);
    if (EXTRA[id]) on('#app a', function (a) { var h = a.getAttribute('href') || ''; if (h.indexOf('/api/catalogue/' + id) >= 0) a.href = DATA_URL; });
  }

  var scheduled = 0;
  function decorate() {
    try {
      if (document.getElementById('tabs') && RECS.length) {
        var q = getParam('q'), tab = getParam('tab') || 'all';
        fixVideoCount(q);
        if (tab === 'videos') decorateVideos(q);
      }
      decorateRecord();
    } catch (e) {}
  }
  function schedule() { if (scheduled) return; scheduled = setTimeout(function () { scheduled = 0; decorate(); }, 60); }
  window.__catDecorate = decorate;
  function start() {
    DP.then(function (d) {
      if (!d) return;
      ensureInit(d);
      var target = document.getElementById('app') || document.body;
      if (window.MutationObserver) { try { new MutationObserver(schedule).observe(target, { childList: true, subtree: true, characterData: true }); } catch (e) {} }
      setInterval(decorate, 1200);
      decorate(); schedule();
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  window.addEventListener('popstate', schedule);
  window.addEventListener('hashchange', schedule);
  document.addEventListener('click', function () { setTimeout(decorate, 80); }, true);
})();
