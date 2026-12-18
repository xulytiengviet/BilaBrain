/** Build a single, dependency-free Worker from the locked knowledge and local tool logic. */
import { mkdirSync,readFileSync,writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { inspectIntegrity } from '../src/core.mjs';
const root=new URL('..',import.meta.url),read=p=>readFileSync(new URL(p,root),'utf8');
const status=inspectIntegrity();
const core=read('src/core.mjs'), from=core.indexOf('const byId =');
if(from<0||!core.includes("const data = get('cards.json')"))throw new Error('Core layout changed; review Worker generator');
const exportNames=[...core.matchAll(/export (?:const|function) (\w+)/g)].map(x=>x[1]);
const strip=s=>s.replace(/^import .*;\r?\n/gm,'').replace(/^export (const|function) /gm,'$1 ');
const pureCore=strip(core.slice(from)).replace("Buffer.byteLength(s,'utf8')","new TextEncoder().encode(s).byteLength");
if(pureCore.includes('Buffer.')||pureCore.includes('readFileSync'))throw new Error('Worker core must be runtime neutral');
const tools=strip(read('src/tools.mjs')).replace('Boolean(process.env.CVNSS_ORACLE)','false');
if(tools.includes('process.env'))throw new Error('Worker tools must not read process env');
const headers={ 'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff' };
const html='<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>BilaBrain · CVNSS4.0</title><style>body{margin:0;background:#111514;color:#eef3ef;font:16px/1.65 system-ui,sans-serif}main{max-width:780px;margin:8vh auto;padding:24px}h1{font-size:clamp(2rem,7vw,4rem);line-height:1.1;letter-spacing:-.04em;margin:8px 0 20px}a{color:#97e6b6}small{color:#b0bdb4}section{border-top:1px solid #44554a;padding:22px 0}code{overflow-wrap:anywhere;color:#9cebc1}ul{padding-left:22px}</style><main><small>BILABRAIN · KNOWLEDGE MEMORY v'+status.version+'</small><h1>CVNSS4.0 dành cho AI &amp; Agent</h1><p>Bộ nhớ tri thức được khóa phiên bản, có nguồn và giới hạn bằng chứng. Sử dụng trực tiếp các công cụ của plugin BilaBrain trong ChatGPT.</p><section><h2>Tri thức dùng chung</h2><p>'+status.cards+' thẻ song ngữ · '+status.registry+' dự án hệ sinh thái · '+status.discovery_repositories+' kho công khai được lập danh mục.</p><p>11 công cụ tri thức/toán học chỉ đọc. Converter được cấp quyền và bộ nhớ riêng OwnBrain chỉ chạy ở máy chủ cục bộ độc lập.</p><p><a href="https://github.com/xulytiengviet/BilaBrain/tree/main/cvnss-memory">Mã nguồn SDK, MCP và hướng dẫn tích hợp</a></p></section><section><h2>Snapshot</h2><code>'+status.knowledge_sha256+'</code><p><small>Không huấn luyện lại mô hình, không lưu nội dung hội thoại. Tri thức có thể có giới hạn; kiểm chứng nguồn trước khi sử dụng.</small></p></section></main></html>';
const handler=`
const SITE_TOOLS = listTools().filter(t=>!['cvnss_oracle_audit','cvnss_convert','cvnss_inspect'].includes(t.name));
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:${JSON.stringify(headers)}});
const ok=(id,result)=>({jsonrpc:'2.0',id,result});
const error=(id,code,message)=>({jsonrpc:'2.0',id:id??null,error:{code,message}});
async function readBounded(request){
  const reader=request.body?.getReader();if(!reader)throw new Error('Missing body');
  const decoder=new TextDecoder('utf-8',{fatal:true});let text='',size=0;
  try{for(;;){const x=await reader.read();if(x.done)break;size+=x.value.byteLength;if(size>65536)throw new Error('Request too large');text+=decoder.decode(x.value,{stream:true});}return text+decoder.decode();}finally{reader.releaseLock();}
}
function dispatch(request){
  if(!request||Array.isArray(request)||request.jsonrpc!=='2.0'||typeof request.method!=='string')return error(null,-32600,'Invalid JSON-RPC request');
  if(!Object.hasOwn(request,'id'))return null;
  const id=request.id;
  if(typeof id!=='string'&&!Number.isSafeInteger(id))return error(null,-32600,'Invalid ID');
  switch(request.method){
    case 'server/discover':return ok(id,{supportedVersions:['2026-07-28'],capabilities:{tools:{}}});
    case 'initialize':return ok(id,{protocolVersion:'2025-06-18',capabilities:{tools:{}},serverInfo:{name:'bilabrain-cvnss-memory',version:core.VERSION}});
    case 'ping':return ok(id,{});
    case 'tools/list':return ok(id,{tools:SITE_TOOLS});
    case 'tools/call':{
      const p=request.params??{};
      if(!SITE_TOOLS.some(t=>t.name===p.name))return error(id,-32602,'Unknown or local-only tool');
      const v=safeInvoke(p.name,p.arguments??{});
      if(v.ok&&p.name==='cvnss_status')v.data={...v.data,transport:'sites-private',available_tools:SITE_TOOLS.length,oracle_configured:false};
      return ok(id,{content:[{type:'text',text:JSON.stringify(v)}],isError:!v.ok});
    }
    default:return error(id,-32601,'Method not found');
  }
}
export default {async fetch(request){
  const url=new URL(request.url);
  if(request.method==='GET'&&url.pathname==='/')return new Response(${JSON.stringify(html)},{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
  if(request.method==='GET'&&url.pathname==='/api/status')return json({...core.status(),transport:'sites-private',available_tools:SITE_TOOLS.length,oracle_configured:false});
  if(url.pathname!=='/mcp')return json({error:'Not found'},404);
  if(request.method!=='POST')return new Response(null,{status:405,headers:{Allow:'POST'}});
  if(!/^application\\/json(?:\\s*;|$)/i.test(request.headers.get('content-type')??''))return json({error:'Expected application/json'},415);
  if(Number(request.headers.get('content-length'))>65536)return json({error:'Request too large'},413);
  let raw;try{raw=await readBounded(request);}catch{return json({error:'Invalid or oversized body'},400);}
  let req;try{req=JSON.parse(raw);}catch{return json(error(null,-32700,'Parse error'),400);}
  const result=dispatch(req);return result===null?new Response(null,{status:202}):json(result);
}};
`;
const output=resolve(process.argv[2]??'dist/server/index.js');
mkdirSync(resolve(output,'..'),{recursive:true});
writeFileSync(output,
// Site authentication is provided by the hosting gateway; no private memory or oracle in this bundle.
'// Generated from BilaBrain locked snapshot '+status.knowledge_sha256+'\n'+
'const core=(()=>{ const data='+read('data/cards.json')+'; const catalog='+read('data/catalog.json')+'; const locked='+read('data/lock.json')+';\n'+pureCore+'\nreturn {'+exportNames.join(',')+'};})();\n'+
'function oracleCall(){throw new Error("ORACLE_NOT_CONFIGURED")};\n'+tools+'\n'+handler,'utf8');
console.log('Built knowledge Worker; '+status.cards+' cards; digest '+status.knowledge_sha256);
