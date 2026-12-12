# Blackline Search

The standard page submits a single JSON POST to /search/api. General questions run against independent search indexes and an optional Cloudflare D1 database concurrently. The UI includes host names, source links and elapsed time. It shows quotes selected from returned snippets only when evidence is available. A source can truncate its own description. These excerpts need checking against the original page.

## Sources and limits

- [Purili](https://puri.li/developer/documentation) , [Tavily keyless](https://docs.tavily.com/documentation/keyless) and [Searchia](https://docs.searchia.com/api/introduction) are public, keyless endpoints. Standard searches send the keywords to Purili and the question to Searchia and Tavily. Use for individual interactive searches only. Do not run the bulk audit against public services. See [acceptable use](https://www.searchia.com/terms). HTTP 429 triggers cooldown per isolate. The in-memory throttle is local to an isolate. Set SEARCH_SEARCHIA=0, SEARCH_TAVILY=0 or SEARCH_PURILI=0 to disable individual sources. Review provider terms and capacity before scaling.
- SEARCH_DB points to blackline-search. The shared FTS5 table uses the schema in research/blackline-search/d1-schema.sql. It holds public page and catalogue metadata. It stores no query history. The initial snapshot uses both project sitemaps and the Vitruvia catalogue to map work IDs to titles and authors. This is a limited site index and requires refreshing as content changes.
- With no matching pages, the gateway tries Crossref, Open Library and Internet Archive in parallel. Each fallback has its own scope in the response. SEARCH_SEARXNG_URL may point to an operator-controlled endpoint. The separate paid provider requires both explicit opt-in and its key. Keep it off for free operation.
- The optional protected endpoint has separate transport checks and never downgrades to public sources. Local-only mode searches the small in-browser index and skips the server entirely.

## Ranking and checks

The same lib/web-search.mjs module ships in both Pages projects. Intent cues and a small multilingual concept vocabulary supplement lexical matching. Python and CPU PyTorch train a linear ranker on synthetic pair preferences. The exported eight weights run directly in Pages Functions. These examples demonstrate training reproducibility and provide no population accuracy estimate. There is no automatic training on visitors. The optional private feedback agent uses numerical inputs only.

Run node --test tests/search* from the root. Run python train_web_rank.py and python -m unittest test_agent in research/blackline-search with PyTorch installed. The manual Web ranking and source checks job also tests connectivity with a fixed public query.

The app sets no-store and strips common tracking parameters. Upstream services and infrastructure can have their own logs. External links and browser speech recognition have separate privacy implications. The app makes no anonymity guarantees. Before higher traffic, configure operator-side rate controls.

## Rollback

Revert the search merge via a new commit and redeploy Pages or select the preceding successful Pages deployment. The database is independently versioned. Leave it intact during rollback. No DNS, billing, CAD editor or file storage changes are required.
