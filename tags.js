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
