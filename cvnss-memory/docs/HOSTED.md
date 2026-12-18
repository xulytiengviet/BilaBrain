# Hosted knowledge profile — same snapshot, private installation

The owner-private ChatGPT Sites deployment was reported succeeded and MCP-ready on 2026-12-18. The platform returned a canonical private plugin and reported it already installed. Live private plugin verification on 2026-12-18 succeeded: `cvnss_status`, `cvnss_get(math.ring)`, `cvnss_ring108(54)`, and `cvnss_search("kiến trúc vòng")`. Both card and catalog digests matched the GitHub snapshot, CRT reconstructed 54, and the search ranked math.ring first. See [the dated verification record](../../site/verification.json). This confirms the private ChatGPT installation, not other users or clients. No credentials, project identifiers or private endpoint are embedded in this public repository.

## Rebuild Worker

`npm run build:worker` generates `dist/server/index.js` as one self-contained, dependency-free ES module from the locked `data/cards.json`, `data/catalog.json`, core and tool implementations. The generator verifies hashes and relations before embedding the snapshot. No independent data copy is curated in the cloud. The deployment's v0.1.0 knowledge digest is 2dba6a2be9ec4c4b3f7ec6ecb3b2958a6412d026cc3a1f397ed7ac82ffeb8629.

With approved owner-private Sites hosting, set the correct project ID, declare capability mcp, and retain hosting authentication. Use the generated Worker as the entrypoint. This branch doesn't include hosting secrets or a project-specific hosting manifest. Keep a private Site private. Do not reuse this Worker on a public host without a proper access boundary; its authentication is delegated to the Sites platform.

Worker implements `server/discover` (2026-07-28), `tools/list` and `tools/call`, with the same schema for the **11 common tools**. The optional licensed oracle audit/convert/inspect are excluded entirely: the domain memory service contains no restricted converter and no private OwnBrain DB. Site authentication is handled by the platform. Endpoint tests run the Worker locally and compare its outputs/schema against the local SDK.

This profile is not a public MCP marketplace listing or general anonymous remote API. For external AI hosts, use MCP stdio, the owner's hosted/authenticated REST/MCP configuration when supported, or offline function-call bridge. See INTEGRATION.md.
