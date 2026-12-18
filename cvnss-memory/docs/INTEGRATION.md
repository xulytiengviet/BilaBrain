# SDK · wire contract · plugins

All interfaces use `bilabrain.knowledge/1`, snapshot v0.1.0, digest and the **same 14 read-only tool definitions**. `src/tools.mjs` is normative for request validation and schema generation; `src/core.mjs` is the shared implementation. Error envelope `{ok:false, error, message, knowledge_version, knowledge_sha256}`; success `{ok:true, tool, knowledge_version, knowledge_sha256, data}`. MCP puts that envelope in one JSON text content block (`isError` on failure). No writes to any user memory.

| Purpose | Tool |
|---|---|
| Discover version / initialize context | cvnss_status, cvnss_bootstrap |
| Retrieval and graph | cvnss_search, cvnss_get, cvnss_neighbors, cvnss_context |
| Ecosystem registry / source inventory | cvnss_repositories |
| Math | cvnss_base27_encode, cvnss_base27_decode, cvnss_ring108, cvnss_crt_join |
| Exact licensed converter | cvnss_oracle_audit, cvnss_convert, cvnss_inspect |

Search ranks exact accent-folded terms and short title/keyword matches; not semantic embeddings. Request limit max 20 cards; repo query supports offset and max 50; full cards include explicit limitations and citations. The context byte budget skips whole cards rather than truncating sources. Missing IDs return null; no-match search returns [].

## Local or remote with REST

Generate a secret locally (never commit it):
```sh
export BILABRAIN_TOKEN="$(node -p "require('crypto').randomBytes(32).toString('base64url')")"
node src/cli.mjs serve
```
PowerShell: `$env:BILABRAIN_TOKEN = node -p "require('crypto').randomBytes(32).toString('base64url')"` then `node src/cli.mjs serve`. Default bind **127.0.0.1:3780**. All HTTP endpoints require Authorization: Bearer, no token in URL; supplied Origin denied unless explicitly allowed by programmatic server options. No CORS for arbitrary browser origins, input caps, no network egress, no private DB access, no execution of retrieved documents. Upstream OwnBrain keeps its independent RBAC.

```sh
curl -H "Authorization: Bearer $BILABRAIN_TOKEN" http://127.0.0.1:3780/v1/status
curl -H "Authorization: Bearer $BILABRAIN_TOKEN" -H 'Content-Type: application/json' -d '{"query":"trit","limit":3}' http://127.0.0.1:3780/v1/tools/cvnss_search
```

MCP: POST /mcp with Accept application/json, text/event-stream, Content-Type application/json; initialize then notifications/initialized then tools/list / tools/call. GET/SSE not provided (405); no session ID. Use MCP-Protocol-Version header on requests after initialize. Standard subset documented at https://modelcontextprotocol.io/specification/2025-06-18/basic/transports ; stdio also supports protocol negotiation. Server is deliberately local; expose only via reviewed reverse proxy HTTPS/auth/rate limits, with owner approval. If a client requires OAuth, put an appropriate OAuth MCP gateway in front, not a static secret in a URL. Never publicly expose private OwnBrain memories or licensed converter absent authorization.

## JS function-call host

```js
import { BilaBrainClient, openAITools, dispatchOpenAI, claudeTools, dispatchClaude } from './src/client.mjs';
const brain = new BilaBrainClient('http://127.0.0.1:3780', process.env.BILABRAIN_TOKEN);
const definitions = openAITools(); // pass as the tools array to a DeepSeek/OpenAI-compatible model
const reply = await dispatchOpenAI({
 id:'example-call', function:{ name:'cvnss_get', arguments: JSON.stringify({id:'math.ring'}) }
}, brain); // attach reply to your model's messages
// Claude: pass claudeTools(), then dispatchClaude(tool_use_block, brain).
```

## Python

```py
# run from cvnss-memory
import sys
sys.path.insert(0, "python")
from bilabrain import BilaBrainClient
brain = BilaBrainClient()
print(brain.call("cvnss_context", {"query":"Base27 và CRT108", "maxBytes":6000}))
tools = brain.tools("openai") # or "claude"
# for each vendor tool_call/block: brain.dispatch_openai(call) or brain.dispatch_claude(block)
```

API host must actually return tool_calls: tool support depends on selected model/account. SDK adapters don't make LLM calls, store vendor tokens or force agent tool use. For ChatGPT web import OpenAPI only after replacing placeholder server with HTTPS and configuring bearer auth; where supported, use remote MCP instead. For Claude Code, use plugin root or MCP config. For non-tool agents use static knowledge context/manual source links. A separate owner-private ChatGPT Sites plugin was provisioned with the same knowledge digest and 11 read-only tools (see HOSTED.md). Four live calls in the authenticated ChatGPT installation succeeded on 2026-12-18, with both digests matching ([verification record](../../site/verification.json)). DeepSeek/Claude live accounts and public marketplace publication are not claimed. The [GitHub Pages portal](https://xulytiengviet.github.io/BilaBrain/) reads the public snapshot directly; it is not a remote MCP server.

## Source-owned existing integrations

CVNSS40_Tutor existing knowledge hub and VCorNLP Agent SDK remain distinct; use approved service for exact conversion/corpus queries, respecting its scopes. BilaBrain stores/retrieves references and principles. The two services may coexist with this MCP; do not assume wire/native ABI compatibility.
