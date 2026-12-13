# Blackline Search

All and Web submit a JSON POST to /search/api. Direct encyclopedia lookups run in the browser and short subjects may also use /search/related. General questions run against independent search indexes and an optional Cloudflare D1 database concurrently. The UI includes host names, source links and elapsed time. It shows quotes selected from returned snippets only when evidence is available. A source can truncate its own description. These excerpts need checking against the original page.

## Sources and limits

- [Purili](https://puri.li/developer/documentation) , [Tavily keyless](https://docs.tavily.com/documentation/keyless) and [Searchia](https://docs.searchia.com/api/introduction) are public, keyless endpoints. Standard searches send the keywords to Purili and the question to Searchia and Tavily. Use for individual interactive searches only. Do not run the bulk audit against public services. See [acceptable use](https://www.searchia.com/terms). HTTP 429 triggers cooldown per isolate. The in-memory throttle is local to an isolate. Set SEARCH_SEARCHIA=0, SEARCH_TAVILY=0 or SEARCH_PURILI=0 to disable individual sources. Review provider terms and capacity before scaling.
- SEARCH_DB points to blackline-search. The shared FTS5 table uses the schema in research/blackline-search/d1-schema.sql. It holds public page and catalogue metadata. It stores no query history. The initial snapshot uses both project sitemaps and the Vitruvia catalogue to map work IDs to titles and authors. This is a limited site index and requires refreshing as content changes.
- With no matching pages, the gateway tries Crossref, Open Library and Internet Archive in parallel. Each fallback has its own scope in the response. SEARCH_SEARXNG_URL may point to an operator-controlled endpoint. The separate paid provider requires both explicit opt-in and its key. Keep it off for free operation.
- The optional protected endpoint has separate transport checks and never downgrades to public sources. Local-only mode searches a static snapshot in the browser and skips network searches and result previews.

## Ranking and checks

The same lib/web-search.mjs module ships in both Pages projects. Intent cues and a small multilingual concept vocabulary supplement lexical matching. Python and CPU PyTorch train a linear ranker on synthetic pair preferences. The exported eight weights run directly in Pages Functions. These examples demonstrate training reproducibility and provide no population accuracy estimate. There is no automatic training on visitors. The optional private feedback agent uses numerical inputs only.

Run node --test tests/search* from the root. Run python train_web_rank.py and python -m unittest test_agent in research/blackline-search with PyTorch installed. The manual Web ranking and source checks job also tests connectivity with a fixed public query.

The app sets no-store and strips common tracking parameters. Upstream services and infrastructure can have their own logs. External links and browser speech recognition have separate privacy implications. The app makes no anonymity guarantees. Before higher traffic, configure operator-side rate controls.

## Rollback

Revert the search merge via a new commit and redeploy Pages or select the preceding successful Pages deployment. The database is independently versioned. Leave it intact during rollback. No DNS, billing, CAD editor or file storage changes are required.

## CAD2D3D catalogue

The page loads a versioned public metadata snapshot alongside the application scripts. Plans, Blocks and Commands are local filters. The All view shows those results immediately while the web request is pending. Private mode also suppresses thumbnails. No queries go into the result URLs, only public catalogue IDs, dimensions and locale.

The catalogue ranks normalized Spanish and English terms by inverse document frequency and prioritizes command aliases, titles and actual drawing metadata. Bedroom and bathroom counts, drawing types, dimensions and requested formats filter candidates. A target area allows clearly marked alternatives up to 25 percent away. Explicit ranges, minimums, maximums and exact measurements stay strict. Unavailable DWG or DXF formats can produce a suggestion that requires a click.

Run `node research/blackline-search/build-cad-index.mjs` from a trusted checkout after updating the public galleries, their metadata or the bilingual command manuals. Commit the regenerated `search/cad-data.js` and `search/cad-preview.svg` together. Run the same command with `--check` to verify the snapshot. The builder reuses the galleries’ inclusion rules, skips paid and unlisted items and reads tracked sources only. Live remote inventories are outside the snapshot.

For offline regression checks run `node --test tests/search* tests/vitruvia-direct-search.test.mjs tests/blocks-cad-transfer.test.cjs tests/plans-*.test.cjs`. They include the submit handlers, failed and cancelled requests, language switching, deep links and privacy.
