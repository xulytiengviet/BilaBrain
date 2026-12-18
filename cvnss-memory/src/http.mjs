import { createServer } from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import { listTools,safeInvoke } from './tools.mjs';
import { parseRpc,supportedVersion } from './mcp.mjs';
import { status } from './core.mjs';
const MAX=65536;
const eq=(a,b)=>{const x=Buffer.from(a??''),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y);};
async function body(req){
  const chunks=[];let n=0;
  for await(const part of req){n+=part.length;if(n>MAX)throw new RangeError('too large');chunks.push(part);}
  return Buffer.concat(chunks).toString('utf8');
}
export function makeServer({token=process.env.BILABRAIN_TOKEN,allowedOrigins=[]}={}){
  if(typeof token!=='string'||!/^[A-Za-z0-9_.~-]{32,256}$/.test(token))throw new Error('BILABRAIN_TOKEN must contain 32–256 URL-safe characters');
  const origins=new Set(allowedOrigins);
  return createServer({maxHeaderSize:16384},async(req,res)=>{
    const send=(code,value,headers={})=>{
      if(res.destroyed)return;
      res.writeHead(code,{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'",...(value===undefined?{}:{'Content-Type':'application/json; charset=utf-8'}),...headers});
      res.end(value===undefined?undefined:JSON.stringify(value));
    };
    if(req.headers.origin&&!origins.has(req.headers.origin))return send(403,{error:'Origin not allowed'});
    let u;try{u=new URL(req.url,'http://127.0.0.1');}catch{return send(400,{error:'Invalid URL'});}
    if(u.search||u.hash)return send(400,{error:'Query strings are not accepted; use JSON body'});
    if(!eq(req.headers.authorization,'Bearer '+token))return send(401,{error:'Unauthorized'},{'WWW-Authenticate':'Bearer'});
    if(req.method==='GET'&&u.pathname==='/v1/status')return send(200,status());
    if(req.method==='GET'&&u.pathname==='/v1/tools')return send(200,{tools:listTools()});
    if(u.pathname==='/mcp'&&req.method!=='POST')return send(405,{error:'No server-initiated SSE or sessions'},{Allow:'POST'});
    if(req.method!=='POST')return send(404,{error:'Not found'});
    if(!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']??''))return send(415,{error:'Expected application/json'});
    const size=Number(req.headers['content-length']);if(Number.isFinite(size)&&size>MAX){req.resume();return send(413,{error:'Payload too large'});}
    if(u.pathname==='/mcp'){
      const accept=req.headers.accept??'';
      if(!accept.includes('application/json')||!accept.includes('text/event-stream'))return send(406,{error:'Accept application/json, text/event-stream required'});
      const v=req.headers['mcp-protocol-version'];if(v&&!supportedVersion(v))return send(400,{error:'Unsupported protocol version'});
      try{const data=parseRpc(await body(req));return data===null?send(202):send(200,data);}catch{return send(413,{error:'Payload too large'});}
    }
    const match=/^\/v1\/tools\/(cvnss_[a-z0-9_]+)$/.exec(u.pathname);
    if(!match||!listTools().some(t=>t.name===match[1]))return send(404,{error:'Unknown tool'});
    let text;try{text=await body(req);}catch{return send(413,{error:'Payload too large'});}
    let args;try{args=JSON.parse(text);}catch{return send(400,{error:'Invalid JSON'});}
    const v=safeInvoke(match[1],args);return send(v.ok?200:400,v);
  });
}
export async function serve({port=Number(process.env.BILABRAIN_PORT??3780),token,allowedOrigins}={}){
  if(!Number.isInteger(port)||port<0||port>65535)throw new Error('Invalid port');
  const server=makeServer({token,allowedOrigins});
  server.requestTimeout=15000;server.headersTimeout=10000;
  await new Promise((ok,fail)=>{server.once('error',fail);server.listen(port,'127.0.0.1',ok);});
  return server;
}
