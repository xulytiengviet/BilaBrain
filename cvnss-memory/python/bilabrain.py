"""Stdlib SDK, no model calls. All results use the same BilaBrain wire schema."""
import json
import os
from urllib.request import Request, build_opener, HTTPRedirectHandler
from urllib.parse import urlsplit
from urllib.error import HTTPError
from pathlib import Path
import re
class _NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None
class BilaBrainClient:
    def __init__(self, base_url="http://127.0.0.1:3780", token=None):
        parsed=urlsplit(base_url)
        if parsed.username or parsed.password or parsed.query or parsed.fragment or (
            parsed.scheme!="https" and not (parsed.scheme=="http" and parsed.hostname in ("127.0.0.1","localhost","::1"))
        ):
            raise ValueError("HTTPS or loopback HTTP required")
        self.base_url=base_url.rstrip("/")
        self.token=token if token is not None else os.environ["BILABRAIN_TOKEN"]
        self.opener=build_opener(_NoRedirect())
    def call(self, name, args=None):
        if not re.fullmatch(r"cvnss_[a-z0-9_]+", name): raise ValueError("Invalid tool")
        req=Request(self.base_url+"/v1/tools/"+name,data=json.dumps({} if args is None else args,ensure_ascii=False).encode(),headers={"Content-Type":"application/json","Authorization":"Bearer "+self.token},method="POST")
        try:
            with self.opener.open(req,timeout=20) as r:
                out=json.loads(r.read(2*1024*1024))
        except HTTPError as e:
            raise RuntimeError("BilaBrain HTTP "+str(e.code)) from None
        if not out.get("ok"): raise RuntimeError(out.get("error","Tool failed"))
        return out
    def tools(self, vendor="openai"):
        path=Path(__file__).resolve().parents[1]/"plugins"/("openai.tools.json" if vendor=="openai" else "claude.tools.json")
        if vendor not in ("openai","claude"): raise ValueError("Unknown vendor")
        return json.loads(path.read_text(encoding="utf-8"))
    def dispatch_openai(self, call):
        f=call["function"]
        result=self.call(f["name"],json.loads(f.get("arguments") or "{}"))
        return {"role":"tool","tool_call_id":call["id"],"content":json.dumps(result,ensure_ascii=False)}
    def dispatch_claude(self, block):
        if block.get("type")!="tool_use": raise ValueError("Expected tool_use")
        result=self.call(block["name"],block.get("input",{}))
        return {"type":"tool_result","tool_use_id":block["id"],"content":json.dumps(result,ensure_ascii=False)}
