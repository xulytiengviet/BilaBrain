import json, os, subprocess, sys, time
from pathlib import Path
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/"python"))
from bilabrain import BilaBrainClient
token="test-token-not-for-production-1234567890"
# Ask Node for an ephemeral port; this test never binds to an external interface.
code="import {serve} from './src/http.mjs'; const s=await serve({port:0});console.log(s.address().port);"
p=subprocess.Popen(["node","--input-type=module","-e",code],cwd=root,env={**os.environ,"BILABRAIN_TOKEN":token},stdout=subprocess.PIPE,text=True)
try:
    port=int(p.stdout.readline())
    client=BilaBrainClient(f"http://127.0.0.1:{port}",token)
    assert client.call("cvnss_crt_join",{"mod4":3,"mod27":26})["data"]["state"]==107
    assert client.call("cvnss_get",{"id":"math.ring"})["data"]["id"]=="math.ring"
    assert len(client.tools("openai"))==len(client.tools("claude"))==14
    assert json.loads(client.dispatch_openai({"id":"x","function":{"name":"cvnss_status","arguments":"{}"}})["content"])["data"]["cards"]==36
    assert json.loads(client.dispatch_claude({"id":"y","type":"tool_use","name":"cvnss_status","input":{}})["content"])["ok"]
    print("Python stdlib SDK / tool dispatch smoke: PASS")
finally:
    p.terminate()
    try:p.wait(timeout=5)
    except subprocess.TimeoutExpired:p.kill()
