import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import {invoke,listTools} from '../src/tools.mjs';
test('build, hosted discovery and exact shared tool schema / output parity',async()=>{
 const tmp=mkdtempSync(join(tmpdir(),'bilabrain-worker-'));
 try{
 const out=join(tmp,'worker.mjs');
 const p=spawnSync(process.execPath,['scripts/build_worker.mjs',out],{cwd:new URL('..',import.meta.url),encoding:'utf8',timeout:10000});assert.equal(p.status,0,p.stderr);
 const worker=(await import(pathToFileURL(out).href)).default;
 const rpc=async(method,params={})=>{
  const r=await worker.fetch(new Request('https://test.invalid/mcp',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})}));
  assert.equal(r.status,200);return await r.json();
 };
 assert.deepEqual((await rpc('server/discover')).result.supportedVersions,['2026-07-28']);
 const local=listTools().filter(t=>!['cvnss_oracle_audit','cvnss_convert','cvnss_inspect'].includes(t.name));
 assert.deepEqual((await rpc('tools/list')).result.tools,local);
 const cases={
 cvnss_status:{},cvnss_bootstrap:{language:'both',maxBytes:8000},cvnss_search:{query:'kiến trúc vòng'},cvnss_get:{id:'math.ring'},
 cvnss_neighbors:{id:'cvnss.identity'},cvnss_context:{query:'CVNSS4.0',maxBytes:5000},cvnss_repositories:{scope:'registry',query:'TritCore'},
 cvnss_base27_encode:{symbol:'a',profile:'cdc-msb-space-last'},cvnss_base27_decode:{trits:[0,-1,-1],profile:'ring-lsb-space-first'},
 cvnss_ring108:{state:54},cvnss_crt_join:{mod4:3,mod27:26}};
 for(const [name,args] of Object.entries(cases)){const response=await rpc('tools/call',{name,arguments:args});
  const hosted=JSON.parse(response.result.content[0].text),expected=invoke(name,args);
  if(name==='cvnss_status'){assert.equal(hosted.knowledge_sha256,expected.knowledge_sha256);assert.equal(hosted.data.available_tools,11);assert.equal(hosted.data.oracle_configured,false);}
  else assert.deepEqual(hosted,expected);}
 assert.equal((await rpc('tools/call',{name:'cvnss_convert',arguments:{text:'test',mode:'cqn'}})).error.code,-32602);
 assert.equal((await rpc('tools/call',{name:'cvnss_ring108',arguments:{state:108}})).result.isError,true);
 const landing=await worker.fetch(new Request('https://test.invalid/'));assert.equal(landing.status,200);assert.match(await landing.text(),/BilaBrain/);
 }finally{rmSync(tmp,{recursive:true,force:true});}
});
