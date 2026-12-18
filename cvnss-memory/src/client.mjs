import { openAITools,claudeTools } from './tools.mjs';
export { openAITools,claudeTools };
// Client is transport-only; the agent vendor receives tool results from its host.
export class BilaBrainClient {
  constructor(baseUrl,token,{fetcher=fetch}={}){
    const url=new URL(baseUrl);
    if(url.username||url.password||url.search||url.hash||
       (url.protocol!=='https:'&&!(url.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(url.hostname))))throw new Error('HTTPS or loopback HTTP required');
    this.url=url.toString().replace(/\/$/,'');this.token=token;this.fetcher=fetcher;
  }
  async call(name,args={}){
    if(!/^cvnss_[a-z0-9_]+$/.test(name))throw new Error('Invalid tool name');
    const r=await this.fetcher(this.url+'/v1/tools/'+name,{method:'POST',redirect:'error',headers:{'Content-Type':'application/json',Authorization:'Bearer '+this.token},body:JSON.stringify(args),signal:AbortSignal.timeout(20000)});
    const v=await r.json();if(!r.ok||!v.ok)throw new Error(v.error??'BilaBrain RPC failed');return v;
  }
}
export async function dispatchOpenAI(toolCall,client){
  const args=JSON.parse(toolCall.function.arguments||'{}');
  const result=await client.call(toolCall.function.name,args);
  return {role:'tool',tool_call_id:toolCall.id,content:JSON.stringify(result)};
}
export async function dispatchClaude(block,client){
  if(block.type!=='tool_use')throw new Error('Expected tool_use block');
  const result=await client.call(block.name,block.input??{});
  return {type:'tool_result',tool_use_id:block.id,content:JSON.stringify(result)};
}
