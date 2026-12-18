# BilaBrain · CVNSS4.0 Knowledge Memory v0.1.0

**Một nguồn tri thức, nhiều AI — Long Ngo · reference preview, 18/12/2026.**

Đây là lớp tri thức chuyên ngành có nguồn, version, hash và truy xuất có kiểm soát cho AI/Agent. Nó mở rộng fork OwnBrain thay vì sửa DB hoặc sao chép logic phân quyền của upstream. Không cần model, API key LLM, GPU, database mới hoặc npm dependency để chạy lớp tri thức.

**Cổng tra cứu công khai:** [BilaBrain GitHub Pages](https://xulytiengviet.github.io/BilaBrain/) đọc trực tiếp snapshot khóa SHA-256 và schema MCP từ cùng nhánh main; không phát converter, không phải endpoint MCP.

## 1. Hai miền bộ nhớ không trộn lẫn

```mermaid
flowchart TD
  A[ChatGPT / Claude / DeepSeek / Codex / Agent host] --> M[MCP / function calls / REST / SDK]
  M --> K[BilaBrain: immutable CVNSS knowledge]
  K --> V[36 bilingual knowledge cards / relations]
  K --> S[57 pinned Git documents + 2 source records]
  K --> R[49 ecosystem registry entries / 352 discovery entries]
  K --> X[Base27 profiles / CRT108 reference]
  K -. local, authorized only .-> O[Pinned CVNSS oracle]
  A --> P[OwnBrain memory MCP, separate authentication]
  P --> D[(Private SQLite / D1 / scene RBAC)]
```

- **Semantic:** kiến thức CVNSS4.0, tác giả gốc, CQN/CVN/KHD, quy tắc, oracle, nhập nhằng, Base27/trit/CRT108, kiến trúc vòng, ABI/IR, mô hình, dữ liệu, speech, compiler, memory, HAIF.
- **Procedural:** Agent Skill, bootstrap, tool schema và quy định sử dụng nguồn.
- **Episodic / project:** OwnBrain nguyên trạng (MCP, SQLite/FTS5/D1, phân quyền, guard, backup); không đưa dữ liệu riêng vào kho knowledge hoặc remote domain server.
- **Discovery:** danh mục kho GitHub công khai quan sát được ngày 18/12/2026. Không đồng nhất với toàn bộ mã nguồn mở đã kiểm toán hoặc đủ quyền tái phân phối.

## 2. Chạy ngay

Node.js 22+ (không cần npm install cho lớp CVNSS):
```sh
git clone https://github.com/xulytiengviet/BilaBrain.git
cd BilaBrain/cvnss-memory
node src/cli.mjs status
node src/cli.mjs search "kiến trúc vòng CRT108"
node src/cli.mjs get cvnss.khd
node src/cli.mjs bootstrap vi
npm test
python tests/python_smoke.py
```

MCP stdio: `node src/cli.mjs mcp`. Trong một checkout có cả OwnBrain: tại thư mục gốc chạy `npm ci && npm run build` (upstream requirements); giữ nguyên `ownbrain stdio` cho ký ức riêng. Sao chép đường dẫn tuyệt đối từ [mcp.local.example.json](plugins/mcp.local.example.json); không thay config hiện hữu ngoài ý muốn.

**Claude Code plugin**: dùng thư mục `cvnss-memory` làm plugin root, ví dụ `claude --plugin-dir /absolute/BilaBrain/cvnss-memory`; file `.claude-plugin/plugin.json`, `.mcp.json`, `skills/cvnss-memory/SKILL.md` dùng chung core. Cấu hình MCP trực tiếp là phương án tương thích nếu client không dùng plugin-dir. Codex dùng [TOML mẫu](plugins/codex.example.toml). Cursor, VS Code, Claude Desktop và các client MCP stdio dùng config tương ứng của host.

**ChatGPT web / cloud agent**: host cần hỗ trợ kết nối remote MCP hoặc Action. Khởi động dịch vụ chỉ đọc, triển khai HTTPS với reverse proxy do chủ sở hữu quản lý; [OpenAPI](plugins/openapi.json) và [remote MCP config](plugins/mcp.remote.example.json) là mẫu, phải thay host và cấu hình quyền. Có bản Site-hosted riêng tư cho ChatGPT với 11 công cụ tri thức/toán học, dùng cùng core và snapshot (đã kiểm tra live 4 lời gọi, digest khớp ngày 18/12/2026); ba công cụ oracle chỉ chạy cục bộ. Xem [hosted profile](docs/HOSTED.md). Tệp [bootstrap Markdown](plugins/KNOWLEDGE_CONTEXT.md) dùng cho Knowledge/Agent Instructions ở nền tảng không có tool. Không nhúng API key.

**DeepSeek / OpenAI-compatible / Claude API:** bộ function schema [OpenAI](plugins/openai.tools.json) / [Claude](plugins/claude.tools.json), SDK JS/Python; host gửi tools cho model rồi thực thi các tool call và trả lại model. Không cần sửa trọng số hay fine-tune.

## 3. Oracle optional

File converter phải do người có quyền cung cấp, **không nằm trong Git**, hash 8137cdf0949444f5e7cec215befc9391d768701c9dafc5f93adcf3d0e58ba708. Linux/macOS:
```sh
export CVNSS_ORACLE=/absolute/path/authorized-converter.js
node src/cli.mjs call cvnss_oracle_audit '{}'
node src/cli.mjs call cvnss_convert '{"text":"Tôi yêu tiếng Việt","mode":"cqn"}'
node src/cli.mjs call cvnss_inspect '{"text":"ed","mode":"cvss"}'
npm test
```
Windows PowerShell: `$env:CVNSS_ORACLE = "C:\\path\\authorized-converter.js"`. Exact version / SHA-256 / 23 self-tests mandatory. No network download, no fallback guessed rules. Do not expose the licensed oracle to unauthorised parties.

## 4. SDK and wire

```js
import { search, context, ring108, symbolToTrits } from './src/core.mjs';
console.log(search('CVNSS4.0 là gì'));
console.log(context('kiến trúc vòng', {maxBytes: 6000}));
console.log(ring108(54));
console.log(symbolToTrits('a','cdc-msb-space-last'));
```

See [SDK + MCP](docs/INTEGRATION.md), [knowledge policy](docs/KNOWLEDGE.md), [source catalog](data/catalog.json), [cards](data/cards.json), [snapshot lock](data/lock.json), [audit](docs/audit-local.json).

## 5. Scientific and deployment boundaries

CVNSS4.0 is parallel, not a replacement for Quốc Ngữ. Original authors: Kiều Trường Lâm and Trần Tư Bình. Distinguish public formula from audit-safe implementation. Base27 profiles differ: CDCABI space-last/MSB vs RingCore space-first/LSB. 108 states = 2 bits + 3 trits; the 72-slot mask is not a syllable dictionary. CVSS canonical decoding can lose distinctions. Performance, accuracy, security and LTS require separate measurements and independent review.

Local MCP/HTTP is a small **stateless JSON response subset** targeting MCP 2025-06-18, with local tests; no built-in OAuth authorization server, SSE server push or third-party app marketplace publication. A separate owner-private Sites Worker implements the hosted MCP discovery profile and uses platform authentication. For official hosting/auth, use an approved MCP gateway or the upstream OwnBrain hosting pattern. New code follows repository MIT; underlying resources, converter, models, corpus and other repos do not inherit that license. See LICENSE / NOTICE.

## 6. Reproducible update

`python scripts/build_cards.py` regenerates the curated cards. Review changes, pin source commit+blob, bump version for any changed data, synchronize package/plugin versions, then explicitly rebuild lock (`node scripts/lock.mjs`), generated schemas (`npm run generate`), tests and report (`npm run audit`). Do not silently replace the immutable snapshot; distribute by commit hash. `python scripts/check_sources.py --live` is optional network verification; never executes upstream downloads. New candidate knowledge requires source review and human approval; no agent write tool to canonical knowledge.
