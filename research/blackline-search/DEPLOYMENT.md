# Search agent and Quantum deployment gates

## Ranking
The gateway computes four numeric features: upstream order, title term/phrase match, snippet term match, and domain diversity. It ranks with a local fallback, or sends only these features and optional session weights to the stateless PyTorch service via SEARCH_AGENT_URL (HTTPS /rank) and SEARCH_AGENT_TOKEN (random >=32 characters). Agent time limit 650 ms, not a measured latency. No query, URL, account identifier or cookie is intentionally included in that payload. Feedback is opt-in; the browser holds the weights and erase resets them. This is a ranking agent, not a generative LLM or a web index.

Deploy on an operator-controlled host: install reviewed and pinned torch dependencies, run python -m unittest test_agent, then run service.py as an unprivileged service with a secret token. It listens on loopback. Use a TLS proxy, restricted ingress, production rate limits and no query/request logs. The Caddyfile is a sample for Caddy >=2.10 and Go >=1.24, not a deployed or audited service. Validate it and run verify-pqc.sh against the direct origin with OpenSSL >=3.5. Configure a separate private SearXNG origin with equivalent protections.

## Quantum: disabled by default
Before enabling SEARCH_QUANTUM_READY=1, require Cloudflare TLS 1.3 hybrid X25519MLKEM768 on /search/quantum-api, with a WAF rule using cf.tls_client_key_exchange_group. Overwrite X-Blackline-TLS-Group at the edge from trusted metadata; verify no spoofing, alternate hostname bypass or missing request.cf information. Do not enable if unavailable. Require hybrid-only origin negotiation, verify certificate and handshake, configure SEARCH_QUANTUM_SEARXNG_URL and optional SEARCH_QUANTUM_PROVIDER_TOKEN. The endpoint does not downgrade to public Wikipedia or Brave. Verify ranker transport separately before enabling it in Quantum. Require tested account entitlement before charging. UI remains disabled pending validation.

Cloudflare docs: https://developers.cloudflare.com/ssl/post-quantum-cryptography/ and https://developers.cloudflare.com/ssl/origin-configuration/automatic-key-exchange/ . Caddy docs: https://caddyserver.com/docs/caddyfile/directives/tls .

Hybrid key agreement protects against harvest-now-decrypt-later on that transport; not anonymous browsing, not proof of post-quantum authentication, not end-to-end protection from the CDN, and not proof of zero logs. Review edge/provider data retention and disable unnecessary logs. No claims of these protections being live.

## Search quality and latency
No Vitruvius corpus download, automatic expansion or external autocomplete. Test exact names, multiword queries, typo suggestions, irrelevant results and timeouts. Measure p50/p95 live search separately from page startup; use relevance judgments and precision@5 on a fixed benchmark, not personal queries. Full web coverage still requires a working web index.
