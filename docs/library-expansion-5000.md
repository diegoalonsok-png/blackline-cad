# Blackline library expansion — quality-first intake

Target: 5,000 additional unique approved blocks (2D and 3D) and 5,000 additional unique approved architectural floor plans, relative to a measured baseline. No target counts are claimed as achieved. Count visible canonical IDs and content hashes, excluding duplicates and hidden entries.

Candidate sources (not blanket approvals): https://www.innerscene.com/tools/library — item-level CC0 and original provenance, existing scripts/import-open-cad-plans.py; https://caddillo.com/license/ — stated CC0 for blocks; https://commons.wikimedia.org/wiki/Category:Floor_plans — item-specific license, credit and actual floor plan check; https://www.loc.gov/collections/architecture-design-and-engineering-drawings/about-this-collection/rights-and-access/ — record-level rights check.

Acceptance gates:
- Preserve original source URL, author, redistribution rights, format, SHA-256 and attribution. Exclude contradictory licenses, duplicate geometry, logos and watermarks. No hotlinks as substitutes for assets.
- Blocks: verify geometry, insertion point, units, realistic dimensions and rendered preview; separate 2D/3D. Test import/insertion. Dynamic doors/windows require actual behavior tests.
- Plans: follow docs/architecture-plan-drawing-standard.md. Reject incomplete, illegible and incorrect geometry. Validate CAD units, layers, wall joins, openings and furnishings. Historical raster plans remain documentary JPG/PNG, not editable CAD. Never count sections or elevations as additional floor plans.
- Quarantine candidates until visual and technical review. Existing collector scripts are discovery aids, not proof of visual approval. Store approved assets in R2; verify objects before publishing manifests. Keep existing exclusions. Report accepted, rejected, duplicate and pending counts separately for each batch.
- Index only approved visible content. Initial image sitemap covers four existing canonical pages and does not approve or add drawings.
