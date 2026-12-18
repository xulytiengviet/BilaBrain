import test from 'node:test';
import assert from 'node:assert/strict';
import * as c from '../src/core.mjs';
import { listTools,openAITools,claudeTools,invoke,safeInvoke } from '../src/tools.mjs';
import { rpc,parseRpc } from '../src/mcp.mjs';
import { serve } from '../src/http.mjs';
import { BilaBrainClient,dispatchOpenAI,dispatchClaude } from '../src/client.mjs';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
test('versioned knowledge integrity and relation validity',()=>{const s=c.inspectIntegrity();assert.equal(s.cards,36);assert.equal(s.registry,49);assert.ok(s.discovery_repositories>=350);});
for(const [name,{alphabet}] of Object.entries(c.PROFILES))test('27/27 exact symbols '+name,()=>{
  const trits=new Set();for(const x of alphabet){const r=c.symbolToTrits(x,name);trits.add(r.trits.join(','));assert.equal(c.tritsToSymbol(r.trits,name).symbol,x);}assert.equal(trits.size,27);
});
test('profiles differ and require explicit case/profile',()=>{
  assert.equal(c.symbolToTrits(' ','cdc-msb-space-last').digit,26);
  assert.equal(c.symbolToTrits(' ','ring-lsb-space-first').digit,0);
  assert.deepEqual(c.symbolToTrits('b','cdc-msb-space-last').trits,[-1,-1,0]);
  assert.deepEqual(c.symbolToTrits('A','ring-lsb-space-first').trits,[0,-1,-1]);
  assert.throws(()=>c.symbolToTrits('A','cdc-msb-space-last'));
  assert.throws(()=>c.symbolToTrits('a','unknown'));assert.throws(()=>c.tritsToSymbol([0,1,2],'cdc-msb-space-last'));
});
test('108/108 CRT and phase, exactly 72 lattice cells',()=>{
  let valid=0;for(let n=0;n<108;n++){const r=c.ring108(n),a=c.ring108(n,54);
    assert.equal(c.join108(r.mod4,r.mod27),n);assert.equal(r.reconstructed,n);
    assert.ok(Math.abs(r.phase.x+a.phase.x)<1e-12);assert.ok(Math.abs(r.phase.y+a.phase.y)<1e-12);
    assert.equal(c.ring108(n,108).phase.state,n);valid+=Number(r.coordinates.valid_lattice_slot);
  }assert.equal(valid,72);assert.throws(()=>c.join108(4,0));assert.throws(()=>c.ring108(-1));
});
const golden=[
 ['CVNSS4.0 là gì','cvnss.identity'],['công thức KHD','cvnss.khd'],['56 vần','cvnss.rimes'],['ed va chạm lossless','cvnss.ambiguity'],
 ['Base27 MSB LSB','math.base27'],['kiến trúc vòng CRT108','math.ring'],['phase RoPE 180','math.phase'],['trit cân bằng','math.trit'],
 ['CDCABI attention','model.cdcabi'],['TinyKk structured','model.tinykk'],['VCorNLP 98%','data.vcornlp'],['bộ nhớ BilaBrain','memory.bilabrain'],
 ['HAIF audit','memory.governance'],['DeepSeek ChatGPT Claude plugin','integration.platforms'],['B27-G2P phoneme','speech.g2p'],
 ['TritLang compiler','compiler.cir'],['KiFa Dijkstra','reasoning.kifa'],['Vcorplus corpus','data.vcorplus'],['ELINA ASR','speech.asr'],['TritNAS JEPA','model.jepa']
];
for(const [q,id] of golden)test('retrieval '+q,()=>assert.ok(c.search(q,{limit:3}).some(x=>x.id===id)));
test('unknown search returns no hit, card object detached',()=>{assert.deepEqual(c.search('zzxyqqwvv'),[]);const a=c.getCard('math.ring');a.vi='changed';assert.notEqual(c.getCard('math.ring').vi,'changed');});
test('complete context budget and citations',()=>{const x=c.context('CVNSS4.0 kiến trúc vòng',{maxBytes:3500});assert.ok(x.bytes<=3500);assert.equal(x.bytes,Buffer.byteLength(x.content));assert.ok(x.ids.length);for(const id of x.ids){const a=c.getCard(id);assert.ok(x.content.includes(a.limitations));assert.ok(a.citations.every(s=>x.content.includes(s.url??s.sha256)));}assert.ok(c.bootstrap({maxBytes:15000}).bytes<=15000);});
test('repo catalog is bounded and distinguishes evidence',()=>{assert.equal(c.listRepos({scope:'registry',limit:50}).total,49);assert.equal(c.listRepos({scope:'discovery',limit:5}).items.length,5);assert.ok(c.listRepos({scope:'discovery',query:'BilaBrain'}).items.some(x=>x.evidence==='discovery_only'));assert.throws(()=>c.listRepos({limit:51}));});
test('schema parity MCP/OpenAI/Claude and generated files',()=>{
  const a=listTools(),o=openAITools(),h=claudeTools();assert.equal(a.length,14);assert.deepEqual(a.map(t=>t.inputSchema),o.map(t=>t.function.parameters));assert.deepEqual(a.map(t=>t.inputSchema),h.map(t=>t.input_schema));
  for(const [file,v] of [['mcp.tools',a],['openai.tools',o],['claude.tools',h]])assert.deepEqual(JSON.parse(readFileSync(new URL('../plugins/'+file+'.json',import.meta.url))),v);
  assert.equal(Object.keys(JSON.parse(readFileSync(new URL('../plugins/openapi.json',import.meta.url))).paths).length,a.length);
  assert.equal(safeInvoke('cvnss_ring108',{state:108}).error,'INVALID_ARGUMENT');assert.equal(safeInvoke('cvnss_get',{id:'math.ring',override:true}).error,'INVALID_ARGUMENT');assert.equal(safeInvoke('unknown').error,'UNKNOWN_TOOL');
});
test('JSON-RPC lifecycle, notifications and validation',()=>{
 const req=(method,params={})=>rpc({jsonrpc:'2.0',id:1,method,params});
 assert.equal(req('initialize',{protocolVersion:'2025-06-18'}).result.protocolVersion,'2025-06-18');
 assert.equal(rpc({jsonrpc:'2.0',method:'notifications/initialized'}),null);
 assert.equal(req('tools/list').result.tools.length,14);
 assert.equal(req('tools/call',{name:'cvnss_crt_join',arguments:{mod4:3,mod27:26}}).result.isError,false);
 assert.equal(req('tools/call',{name:'cvnss_ring108',arguments:{state:-1}}).result.isError,true);
 assert.equal(parseRpc('{').error.code,-32700);
});
test('real stdio subprocess round trip',()=>{
 const messages=[{jsonrpc:'2.0',id:1,method:'initialize',params:{protocolVersion:'2025-06-18'}},{jsonrpc:'2.0',method:'notifications/initialized'},{jsonrpc:'2.0',id:2,method:'tools/call',params:{name:'cvnss_get',arguments:{id:'math.ring'}}}];
 const p=spawnSync(process.execPath,['src/cli.mjs','mcp'],{cwd:new URL('..',import.meta.url),input:messages.map(JSON.stringify).join('\n')+'\n',encoding:'utf8',timeout:5000});
 assert.equal(p.status,0,p.stderr);const lines=p.stdout.trim().split('\n').map(JSON.parse);assert.equal(lines.length,2);assert.equal(JSON.parse(lines[1].result.content[0].text).data.id,'math.ring');
});
test('HTTP auth, origin rejection, SDK adapter parity and MCP',async()=>{
 const token='abcdefghijklmnopqrstuvwxyz1234567890',server=await serve({port:0,token});
 try{const url='http://127.0.0.1:'+server.address().port,auth={Authorization:'Bearer '+token};
 assert.equal((await fetch(url+'/v1/tools')).status,401);
 assert.equal((await fetch(url+'/v1/tools',{headers:{...auth,Origin:'https://evil.example'}})).status,403);
 assert.equal((await fetch(url+'/v1/tools?token=x',{headers:auth})).status,400);
 const client=new BilaBrainClient(url,token);
 assert.deepEqual(await client.call('cvnss_get',{id:'math.ring'}),invoke('cvnss_get',{id:'math.ring'}));
 const o=await dispatchOpenAI({id:'x',function:{name:'cvnss_crt_join',arguments:'{"mod4":3,"mod27":26}'}},client);assert.equal(JSON.parse(o.content).data.state,107);
 const h=await dispatchClaude({type:'tool_use',id:'y',name:'cvnss_status',input:{}},client);assert.equal(JSON.parse(h.content).data.version,c.VERSION);
 const rpcres=await fetch(url+'/mcp',{method:'POST',headers:{...auth,'Content-Type':'application/json',Accept:'application/json, text/event-stream'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/list'})});
 assert.equal(rpcres.status,200);assert.equal((await rpcres.json()).result.tools.length,14);
 assert.equal((await fetch(url+'/mcp',{headers:auth})).status,405);
 }finally{server.closeAllConnections();await new Promise(ok=>server.close(ok));}
});
test('Oracle either fails closed or verifies authorized version and candidate counts',()=>{
 const v=safeInvoke('cvnss_oracle_audit');
 if(!process.env.CVNSS_ORACLE){assert.equal(v.error,'ORACLE_NOT_CONFIGURED');return;}
 assert.equal(v.ok,true,JSON.stringify(v));assert.equal(v.data.self_test.tests,23);assert.equal(v.data.audit.ambiguityGroups,56);
 assert.equal(invoke('cvnss_convert',{text:'Tôi yêu tiếng Việt',mode:'cqn'}).data.output.cvss,'Toiy iwy tizb Vidf');
 assert.deepEqual(Array.from(invoke('cvnss_inspect',{text:'ed'}).data.inspection.candidates),['ề','oet']);
});
test('tampered knowledge bytes fail closed on cold import',async()=>{
  const fs=await import('node:fs'),os=await import('node:os'),path=await import('node:path');
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'bilabrain-tamper-'));
  try{fs.mkdirSync(path.join(dir,'src'));fs.cpSync(new URL('../data/',import.meta.url),path.join(dir,'data'),{recursive:true});
    fs.copyFileSync(new URL('../src/core.mjs',import.meta.url),path.join(dir,'src','core.mjs'));
    fs.appendFileSync(path.join(dir,'data','cards.json'),' ');
    const p=spawnSync(process.execPath,[path.join(dir,'src','core.mjs')],{encoding:'utf8',timeout:5000});
    assert.notEqual(p.status,0);assert.match(p.stderr,/Knowledge integrity mismatch/);
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('wrong oracle hash refuses execution',async()=>{
  const fs=await import('node:fs'),os=await import('node:os'),path=await import('node:path');
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'bilabrain-oracle-'));
  try{
    const file=path.join(dir,'wrong.js');fs.writeFileSync(file,'throw Error("MUST NOT EXECUTE")');
    const p=spawnSync(process.execPath,['src/cli.mjs','call','cvnss_oracle_audit','{}'],{cwd:new URL('..',import.meta.url),env:{...process.env,CVNSS_ORACLE:file},encoding:'utf8',timeout:5000});
    assert.notEqual(p.status,0);assert.match(p.stderr,/ORACLE_HASH_MISMATCH/);assert.doesNotMatch(p.stderr,/MUST NOT EXECUTE/);
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
