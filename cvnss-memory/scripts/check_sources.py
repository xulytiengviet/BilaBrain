"""Optional online source-pin audit; no writes, no execution, no automatic promotion."""
import argparse, base64, hashlib, json, os, urllib.request, urllib.error
from pathlib import Path
p=argparse.ArgumentParser()
p.add_argument("--live",action="store_true",help="GET pinned public Git blobs; requires network; may consume GitHub rate limit")
a=p.parse_args()
root=Path(__file__).resolve().parents[1]
catalog=json.loads((root/"data/catalog.json").read_text(encoding="utf8"))
report={"scope":"source metadata / optional raw blob verification","pinned":[],"non_git":[]}
for id,s in catalog["sources"].items():
    if "repo" not in s:
        report["non_git"].append({"id":id,"status":"not_git_pin","kind":s["kind"]});continue
    item={"id":id,"repo":s["repo"],"commit":s["commit"],"blob_sha":s["blob_sha"],"status":"metadata_only"}
    if a.live:
        try:
            from urllib.parse import quote
            url=f"https://api.github.com/repos/{s['repo']}/contents/{quote(s['path'],safe='/')}?ref={s['commit']}"
            headers={"Accept":"application/vnd.github+json","User-Agent":"BilaBrain-pin-audit"}
            if os.environ.get("GITHUB_TOKEN"): headers["Authorization"]="Bearer "+os.environ["GITHUB_TOKEN"]
            with urllib.request.urlopen(urllib.request.Request(url,headers=headers),timeout=15) as r: v=json.load(r)
            if v.get("encoding")!="base64" or not isinstance(v.get("content"),str):raise ValueError()
            raw=base64.b64decode(v["content"])
            actual=hashlib.sha1(b"blob "+str(len(raw)).encode()+b"\0"+raw).hexdigest()
            item["status"]="verified" if actual==s["blob_sha"]==v["sha"] else "mismatch"
        except Exception:
            item["status"]="unverified"
    report["pinned"].append(item)
print(json.dumps(report,ensure_ascii=False,indent=2))
if a.live and any(s["status"]!="verified" for s in report["pinned"]):raise SystemExit(1)
