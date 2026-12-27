# Catalogue media, 27 December 2026 (records MED-0233, MED-0234, MED-0236)

Display-only overlay for the catalogue browser, added on the owner's brief lodged as `unclehowell/bucklerfamily-estate#704` (follows `#702`).

- `records-extra-2026-12.json` — the three add-only records (MED-0233 complete ITV Cymru Wales item with transcript; MED-0234 the 5-second clip, source not yet established; MED-0236 the missing Wales at Six record, YouTube `vF25-sLZXaM`), the hosted video URLs, the citation correction for EV-0083 (GHF-E113) and MED-0046, and the reserved slot MED-0235 (nothing asserted).
- `tags.js` (end of file) — media overlay v1.0.0: merges the records if `/api/catalogue` does not already serve those ids; limits the Videos tab to kind `media` with type `tv`, `video` or `film` and gives cards with a hosted copy HTML5 play controls; adds an inline player to record pages EV-0083, MED-0046, MED-0233 and MED-0234; replaces the superseded YouTube citation `4GXmR7mAas0` in displayed text while keeping it visible.
- The two MP4 files are public assets on this repository's release `catalogue-media-2026-12-27` (GitHub release assets; no payment, no Cloudflare). They are served as `application/octet-stream`, so the player retries with a fetched `video/mp4` blob when the direct source will not load.
- Records staged for the central catalogue (D1) at `cedwyn/catalogue-ingest/2026-12-27/pally-media-records-0233-0234-0236.json`. Once D1 serves the same ids the overlay adds nothing twice.

— Pally, 27 December 2026