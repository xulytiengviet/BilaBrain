# GitHub Pages — BilaBrain / CVNSS4.0

Production entrypoint: https://xulytiengviet.github.io/BilaBrain/

This static, dependency-free portal is served from `main:/` using `.nojekyll`. It fetches the exact public SDK files `cvnss-memory/data/{lock,cards,catalog}.json` and generated MCP schemas, verifies both data digests with Web Crypto, then enables read-only browsing. No separately maintained database, licensed converter, model, API credential, private OwnBrain memory, or remote MCP endpoint is part of the page. SHA-256 protects consistency against the served lock, not authenticity against a malicious publisher.

Search in the browser is accent-folded token filtering, not the SDK's ranked retrieval or an LLM. Browser math demonstrations are checked for all 54 symbol/profile pairs and 108 CRT states against the canonical SDK. The private ChatGPT profile has a dated observed verification record bound to the exact snapshot. The existing audit JSON is historical; its earlier live-plugin limitation is superseded only by the four observed calls in `verification.json`. Other vendor accounts are not tested.

Preview from repository root:
```sh
python -m http.server 8080
# http://localhost:8080/
node --test site/portal.test.mjs
```

For a changed knowledge snapshot, follow `cvnss-memory/README.md` first. Update audit and hosted verification only from actual runs. If the hosted data differs, do not claim synchronization; regenerate and redeploy the private Worker, then check its live status and data. GitHub Pages only serves static public files; deploy an authenticated MCP/REST service separately when required.
