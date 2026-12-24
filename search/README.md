# Blackline Search

Standard text searches in All and Web submit a JSON POST to /search/api. The subject of the query comes from /search/topic (lib/topic.mjs): it asks both encyclopedias from the server, then ranks by name match, number of language editions and page views. The browser asks directly only when the server is turned away. Pictures go through /search/picture and shortcut icons through /search/site-icon, so page images need no third-party origin. Short subjects may also use /search/related. General questions run against independent search indexes and an optional Cloudflare D1 database concurrently. The UI includes host names, source links and elapsed time. It shows quotes selected from returned snippets only when evidence is available. A source can truncate its own description. These excerpts need checking against the original page.

## Sources and limits

- [Purili](https://puri.li/developer/documentation) , [Tavily keyless](https://docs.tavily.com/documentation/keyless) are public, keyless endpoints. For normal questions Purili gets the topic and Tavily gets the original wording. Searchia was removed on 23 December 2026: its endpoint answers 404. Use for individual interactive searches only. Do not run the bulk audit against public services. HTTP 429 triggers cooldown per isolate. The in-memory throttle is local to an isolate. Set SEARCH_TAVILY=0 or SEARCH_PURILI=0 to disable individual sources. Review provider terms and capacity before scaling.
- SEARCH_DB points to blackline-search. The shared FTS5 table uses the schema in research/blackline-search/d1-schema.sql. It holds public page and catalogue metadata. It stores no query history. The initial snapshot uses both project sitemaps and the Vitruvia catalogue to map work IDs to titles and authors. This is a limited site index and requires refreshing as content changes.
- With no matching pages, the gateway tries Crossref, Open Library and Internet Archive in parallel. Each fallback has its own scope in the response. SEARCH_SEARXNG_URL may point to an operator-controlled endpoint. The separate paid provider requires both explicit opt-in and its key. Keep it off for free operation.
- The optional protected endpoint has separate transport checks and never downgrades to public sources. Local-only mode searches a static snapshot in the browser and skips network searches and result previews.

## Ranking and checks

The web ranker in lib/web-search.mjs uses search/meaning.js and search/semantic-vectors.js. Intent cues and a small multilingual concept vocabulary supplement lexical matching. Python and CPU PyTorch train a linear ranker on synthetic pair preferences. The exported eight weights run directly in Pages Functions. These examples demonstrate training reproducibility and provide no population accuracy estimate. There is no automatic training on visitors. The optional private feedback agent uses numerical inputs only.

Run node --test tests/search* from the root. Run python train_web_rank.py and python -m unittest test_agent in research/blackline-search with PyTorch installed. The manual Web ranking and source checks job also tests connectivity with a fixed public query.

The app sets no-store and strips common tracking parameters. Upstream services and infrastructure can have their own logs. External links and browser speech recognition have separate privacy implications. The app makes no anonymity guarantees. Before higher traffic, configure operator-side rate controls.

## Rollback

Revert the search merge via a new commit and redeploy Pages or select the preceding successful Pages deployment. The database is independently versioned. Leave it intact during rollback. No DNS, billing, CAD editor or file storage changes are required.

## CAD2D3D catalogue

The page loads a versioned public metadata snapshot alongside the application scripts. Plans, Blocks and Commands are local filters. The All view shows those results immediately while the web request is pending. Private mode also suppresses thumbnails. No queries go into the result URLs, only public catalogue IDs, dimensions and locale.

The catalogue ranks normalized Spanish and English terms by inverse document frequency and prioritizes command aliases, titles and actual drawing metadata. Bedroom and bathroom counts, drawing types, dimensions and requested formats filter candidates. A target area allows clearly marked alternatives up to 25 percent away. Explicit ranges, minimums, maximums and exact measurements stay strict. Unavailable DWG or DXF formats can produce a suggestion that requires a click.

Run `node research/blackline-search/build-cad-index.mjs` from a trusted checkout after updating the public galleries, their metadata or the bilingual command manuals. Commit the regenerated `search/cad-data.js` and `search/cad-preview.svg` together. Run the same command with `--check` to verify the snapshot. The builder reuses the galleries’ inclusion rules, skips paid and unlisted items and reads tracked sources only. Live remote inventories are outside the snapshot.

For offline regression checks run `node --test tests/search* tests/vitruvia-direct-search.test.mjs tests/blocks-cad-transfer.test.cjs tests/plans-*.test.cjs`. They include the submit handlers, failed and cancelled requests, language switching, deep links and privacy.

## Semantic web search

The topic parser extracts independent questions about authorship, place, date, comparison, definition and purpose. Results are scored by the existing trained model, lexical alignment and an 88-dimensional latent semantic model. The vocabulary covers 741 words from 81 multilingual contexts. The training matrix includes 288 public command descriptions. Outside the model vocabulary, direct text, question structure and source matching still work. No visitor history is used to build this model. Run `OPENBLAS_NUM_THREADS=1 python research/blackline-search/train_semantics.py` with NumPy to regenerate the vectors. Do not interpret controlled cases as an estimate of general web accuracy.

Use `site:example.org`, `filetype:pdf`, `"exact words"` or `-exclude` in Web. The extension filter checks the URL path. Subject-only internet queries can return canonical articles. Article resolution and web search run concurrently. A complete answer gives other sources a short grace interval. The UI measures time from submission to first evidence rendered, separately from completion. A follow-up about the same topic can immediately use the current excerpts while refreshing the sources. Clear and private transitions discard this context.

The default answer uses sentences from source snippets and direct encyclopedia results. Missing aspects can be left unanswered. For compatible browsers with a language model already available, an optional summary uses the on-device Prompt API after a click. No model download is requested. Each sentence must provide an actual supporting quote and a valid source id. This guards against invented links and numbers but cannot guarantee entailment. Check the cited source.

## Images and visual comparisons

Images and explicit image searches in All send text to Wikimedia Commons. The gallery requires a thumbnail, matching title or object metadata, an attribution link and a license label. License terms are specific to the linked file. A local reference image instead ranks the public drawings by shape, aspect ratio and edge distribution. Images are decoded in a canvas. Only the temporary thumbnail and descriptor stay in memory. These are discarded on clear or page exit. No user image is transmitted or stored. Selecting public results can load their previews. Private mode on Search suppresses previews.

For a refreshed CAD index run `node research/blackline-search/build-visual-index.cjs` with sharp 0.34.5 installed in a trusted checkout. The read-only Visual search preview index job also produces the generated visual-data.js artifact. Include it in the same release as catalogue changes. Visual search compares preview shapes, works best on isolated drawings and is not object identification. Entries without preview images remain accessible via text.
