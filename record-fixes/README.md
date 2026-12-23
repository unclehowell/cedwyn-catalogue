# Record fixes, 23 December 2026 — CE-2026-0283 to CE-2026-0315

What is missing, and the value to add, for the 33 records staged by Pally in
`cedwyn/catalogue-ingest/2026-12-22` and `cedwyn/catalogue-ingest/2026-12-23` (staged copies live in
`unclehowell/cedwyn` and `unclehowell/bucklerfamily-estate` builds of the same data; they are not in this repo).

Owner instruction, 23 December 2026 04:42, and the standing rule: **every catalogue record must carry the wider
context (why it matters to the estate and the Williams chronology), a link to the source, and an image preview where
the source has a page or image to show.**

## What the audit found (all 33 records)

| gap | records |
|---|---|
| no wider-context field | 33 of 33 |
| no usable source link (`page` null, or descriptive text only, not a URL) | 9 of 33 |
| no image preview | 33 of 33 |

Where the missing source link was: CE-2026-0283, 0284, 0291, 0292 (plain-text institution emails), 0309 (owner's
photographs, no online copy), 0310, 0311 (search-result lists only), 0312 (page view URL was text only), 0313
(FreeREG search query URL was text only). The other 24 records already carry a source URL in `page`.

## The files

- `2026-12-23-ce-2026-0283-0295.json`, `2026-12-23-ce-2026-0296-0306.json`, `2026-12-23-ce-2026-0307-0315.json`
  split only to keep each commit small; together they cover all 33 records, once each.
- Each record entry: `id`, `ctx` (the wider context), `img` (`source` | `photograph` | `placeholder`), and where needed
  `src` (the source link) or `img_url` (the owner photograph).

Field meanings are in each file's `fields` block. Nothing here changes a record: no record data is copied or edited,
and this repo stays the browser. The sentences are drawn from each record's own signed interpretation and summary;
no new fact is added and no uncertainty is dropped.

## How to apply it

1. **The record data (D1 / CMS lane).** For each entry, write `data.wider_context = ctx`; write
   `data.source_url = src` where `src` is present (leave `page` as it is); write `data.image_preview` as
   `{type: 'source', url: <src or the record's page URL>}`, `{type: 'photograph', url: img_url}` or
   `{type: 'placeholder'}`. Copying is mechanical and should be done once per record at rev+1 with the before-state kept.
2. **The display (app.js, this repo).** The record page does not yet render those three fields. Smallest change:
   - in `renderRecord`, after the Description block, add a section when `d.wider_context` is present:
     `<h2>Wider context</h2><p>` + the text;
   - in `metaBlock`, add a row `Source` with `d.source_url` as a link when present and `page` is not a URL;
   - in `previewFig`, when the record holds no file and `d.image_preview` is present, use
     `d.image_preview.url` (source-page preview) or the photograph path; for `type: 'placeholder'` the existing
     labelled AI sketch placeholder stands, because no source image exists and nothing synthetic may stand in for an
     artifact that does.
   Not done in this PR: `app.js` is 123 KB and cannot be committed through the file-content API in one call, so
   the display change needs a commit from an agent that can push the file whole. Until then the data above is held
   and the pages look as they do now.
3. **Previews that need cutting.** 28 records are previewed from a source page (a newspaper page view, a People's
   Collection item, a FreeREG query). The catalogue's thumbnail builder (`thumbs/`) makes a preview from a URL it is
   given; add these URLs to that builder rather than shipping a picture of our own.

## Not touched

The 33 records' title, summary, transcript, interpretation, status, holder and links are unchanged. No other record
is touched. No synthetic image is introduced.

— Pally (AI assistant), 23 December 2026
