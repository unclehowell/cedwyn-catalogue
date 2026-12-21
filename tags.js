/* Cedwyn catalogue hashtags + entity mentions (19 Dec 2026).
   Every record derives hashtags from its own title, summary, transcript and type.
   Entity words in record text link to that entity's Catalogue Carousel collection. */
(function (g) {
  var ENTITIES = [
    ['barn', /\bbarns?\b/i, 'The Barn'],
    ['stable', /\bstables?\b/i, 'The Stable'],
    ['manor-house', /\bmanor house\b|tŷ mawr|\bgreat house\b/i, 'The Manor House'],
    ['church', /st dochdwy|\bchurch\b/i, 'The Church'],
    ['cemetery', /\bcemetery\b|\bburials?\b|\bskeletons?\b|\binhumations?\b/i, 'The Cemetery'],
    ['excavation', /\bexcavat\w*\b|\barchaeolog\w*\b/i, 'Excavation'],
    ['parcels', /\bparcel [abc]\b|\bparcels\b/i, 'Parcels'],
    ['tithe', /\btithe\b/i, 'Tithe'],
    ['census', /\bcensus\b/i, 'Census'],
    ['newspapers', /\bnewspaper\b|western mail|south wales (echo|daily news)/i, 'Newspapers'],
    ['photographs', /\bphotographs?\b|\bphoto\b/i, 'Photographs'],
    ['maps-plans', /\bmaps?\b|\bplans?\b|\bsurvey\b/i, 'Maps & Plans'],
    ['possession', /\bpossession\b|\beviction\b/i, 'Possession'],
    ['demolition', /\bdemolition\b|\bdemolished\b/i, 'Demolition'],
    ['planning', /\bplanning\b/i, 'Planning'],
    ['title-registration', /land registry|\btitle (number|registration)\b|WA23\d{4}|WA24\d{4}/i, 'Title Registration'],
    ['foi', /\bFOI\b|freedom of information/i, 'FOI'],
    ['preservation', /\bpreservation\b|\bpreserve\b/i, 'Preservation'],
    ['williams-family', /\bwilliams\b/i, 'Williams Family'],
    ['buckler-family', /\bbuckler\b/i, 'Buckler Family'],
    ['attemptstomakeoccupancyappearpermissive', /\b(licen[cs]e|permissive|permission|occupancy|occupation|tenant|tenancy)\b/i, 'Attempts to make occupancy appear permissive'],
    ['eviction-1988', /1988[\s\S]{0,80}(evict|demolit|dispossess)|(evict|demolit)[\s\S]{0,80}1988/i, '1988 eviction & demolition'],
    ['quarrying-1877-agreement', /1877|quarry|quarrying|limeworks/i, '1877 agreement & quarrying'],
    ['common-rights', /common rights|grazing|leckwith common|village green/i, 'Common rights'],
    ['compulsory-purchase', /compulsory purchase|eminent domain|crichel down|laid before parliament/i, 'Compulsory purchase'],
    ['preservation-holds', /preservation|litigation hold|destroyed|destruction/i, 'Preservation & destruction']
  ];
  /* Curated: owner-named associations the words alone would miss. EV-0018 (six skeletons of
     big men, c.1858, found digging foundations at Llandough Church Farm) sits in the barn
     collection as related; its own description states the location accurately. */
  var EXTRA = { 'EV-0018': ['barn'] };
  function text(r) {
    var d = (r && r.data) || {};
    return [r && r.title, r && r.summary, r && r.body, d.type, d.description, r && r.kind].filter(Boolean).join(' ');
  }
  function derive(r) {
    var t = text(r), out = [];
    ENTITIES.forEach(function (e) { if (e[1].test(t)) out.push(e[0]); });
    ((EXTRA[r && r.id]) || []).forEach(function (x) { if (out.indexOf(x) < 0) out.unshift(x); });
    if(!out.length && r && r.kind) out.push(r.kind.replace(/_/g,'-')); return out.slice(0, 12);
  }
  function label(tag) {
    for (var i = 0; i < ENTITIES.length; i++) if (ENTITIES[i][0] === tag) return ENTITIES[i][2];
    return tag.replace(/-/g, ' ');
  }
  var MENTIONS = [
    [/\b(barns?)\b/gi, 'barn'], [/\b(stables?)\b/gi, 'stable'],
    [/\b(manor house)\b/gi, 'manor-house'], [/\b(cemetery)\b/gi, 'cemetery']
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
