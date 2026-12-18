import * as core from './core.mjs';
import { oracleCall } from './oracle.mjs';
const string=(maxLength,description,extra={})=>({type:'string',maxLength,description,...extra});
const integer=(minimum,maximum,def)=>({type:'integer',minimum,maximum,...(def===undefined?{}:{default:def})});
const choice=(values,description,def)=>({type:'string',enum:values,description,...(def===undefined?{}:{default:def})});
const obj=(properties,required=[])=>({type:'object',properties,required,additionalProperties:false});
const annotation={readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false};
const definitions=[
 ['cvnss_status','Version, integrity digests, catalog coverage and optional oracle status.',obj({}),()=>({...core.status(),oracle_configured:Boolean(process.env.CVNSS_ORACLE)})],
 ['cvnss_bootstrap','Compact foundational context for a new AI/Agent session, with citations and limits.',obj({language:choice(['vi','en','both'],'Language','vi'),maxBytes:integer(1000,50000,16000)}),a=>core.bootstrap(a)],
 ['cvnss_search','Retrieve versioned Vietnamese/English knowledge cards; unknown topics return no match. Cite sources, retain limitations.',obj({query:string(512,'Question or keywords',{minLength:1}),limit:integer(1,20,6),topic:choice(core.TOPICS,'Optional topic filter')} ,['query']),({query,...rest})=>core.search(query,rest)],
 ['cvnss_get','Get an exact knowledge card ID, including its evidence and citations.',obj({id:string(96,'Knowledge card ID',{minLength:1})},['id']),({id})=>core.getCard(id)],
 ['cvnss_neighbors','Follow related knowledge-card links.',obj({id:string(96,'Knowledge card ID',{minLength:1})},['id']),({id})=>core.neighbors(id)],
 ['cvnss_context','Pack complete cited cards into a UTF-8 byte budget; bytes are not model tokens.',obj({query:string(512,'Question',{minLength:1}),limit:integer(1,20,8),maxBytes:integer(1000,50000,10000),language:choice(['vi','en','both'],'Language','vi')},['query']),({query,...rest})=>core.context(query,rest)],
 ['cvnss_repositories','Search ecosystem registry, pinned documents, or discovery-only repository inventory. Offset pagination.',obj({query:string(256,'Repository or layer'),scope:choice(['registry','reviewed','discovery'],'Evidence scope','registry'),limit:integer(1,50,20),offset:integer(0,100000,0)}),a=>core.listRepos(a)],
 ['cvnss_base27_encode','Encode one exact symbol in an explicitly named Base27 profile.',obj({symbol:{type:'string',minLength:1,maxLength:1},profile:choice(Object.keys(core.PROFILES),'Required alphabet and digit order')},['symbol','profile']),({symbol,profile})=>core.symbolToTrits(symbol,profile)],
 ['cvnss_base27_decode','Decode three balanced trits in an explicitly named Base27 profile.',obj({trits:{type:'array',minItems:3,maxItems:3,items:{type:'integer',enum:[-1,0,1]}},profile:choice(Object.keys(core.PROFILES),'Required alphabet and digit order')},['trits','profile']),({trits,profile})=>core.tritsToSymbol(trits,profile)],
 ['cvnss_ring108','Compute CRT residue, vowel lattice mask and cyclic phase; not a syllable codec.',obj({state:integer(0,107),p:integer(-1000000000,1000000000,0),k:integer(-1000000000,1000000000,0)},['state']),({state,p,k})=>core.ring108(state,p,k)],
 ['cvnss_crt_join','Reconstruct CRT108 state from mod4 and mod27 residues.',obj({mod4:integer(0,3),mod27:integer(0,26)},['mod4','mod27']),a=>({state:core.join108(a.mod4,a.mod27)})],
 ['cvnss_oracle_audit','Audit the exact locally authorized converter (fails closed if not configured).',obj({}),()=>oracleCall('audit')],
 ['cvnss_convert','Convert using the exact authorized oracle, not a learned model. Source mode required.',obj({text:string(4096,'Input text',{minLength:1}),mode:choice(['cqn','cvn','cvss'],'Source form')},['text','mode']),a=>oracleCall('convert',a)],
 ['cvnss_inspect','Inspect one CVN/CVSS token and all decoder candidates via authorized oracle.',obj({text:string(128,'One token',{minLength:1}),mode:choice(['cvn','cvss'],'Source mode','cvss')},['text']),a=>oracleCall('inspect',{mode:'cvss',...a})]
];
const handlers=new Map(definitions.map(([name,description,inputSchema,handler])=>[name,{name,description,inputSchema,handler}]));
export function listTools(){return definitions.map(([name,description,inputSchema])=>JSON.parse(JSON.stringify({name,description,inputSchema,annotations:annotation})));}
export function openAITools(){return listTools().map(t=>({type:'function',function:{name:t.name,description:t.description,parameters:t.inputSchema}}));}
export function claudeTools(){return listTools().map(t=>({name:t.name,description:t.description,input_schema:t.inputSchema}));}
function validate(value,schema,path){
  if(schema.enum&&!schema.enum.includes(value))throw new Error('INVALID_ARGUMENT: '+path+' enum');
  if(schema.type==='object'){
    if(value===null||typeof value!=='object'||Array.isArray(value)||![Object.prototype,null].includes(Object.getPrototypeOf(value)))throw new Error('INVALID_ARGUMENT: '+path+' object');
    for(const field of schema.required??[])if(!Object.hasOwn(value,field))throw new Error('INVALID_ARGUMENT: required '+field);
    for(const [key,val] of Object.entries(value)){
      if(!Object.hasOwn(schema.properties,key))throw new Error('INVALID_ARGUMENT: unexpected '+key);
      validate(val,schema.properties[key],path+'.'+key);
    }
  }else if(schema.type==='string'){
    if(typeof value!=='string'||value.length<(schema.minLength??0)||value.length>(schema.maxLength??Infinity))throw new Error('INVALID_ARGUMENT: '+path+' string length');
  }else if(schema.type==='integer'){
    if(!Number.isSafeInteger(value)||value<(schema.minimum??-Infinity)||value>(schema.maximum??Infinity))throw new Error('INVALID_ARGUMENT: '+path+' integer range');
  }else if(schema.type==='array'){
    if(!Array.isArray(value)||value.length<(schema.minItems??0)||value.length>(schema.maxItems??Infinity))throw new Error('INVALID_ARGUMENT: '+path+' array length');
    for(const v of value)validate(v,schema.items,path+'[]');
  }
}
export function invoke(name,args={}){
  const tool=handlers.get(name);if(!tool)throw new Error('UNKNOWN_TOOL');
  validate(args,tool.inputSchema,'arguments');
  return {ok:true,tool:name,knowledge_version:core.VERSION,knowledge_sha256:core.DIGEST,data:tool.handler(args)};
}
export function safeInvoke(name,args={}){
  try{return invoke(name,args);}catch(error){
    const msg=String(error?.message??'');
    // Avoid leaking paths/inputs or internal errors through remote tools.
    const code=msg.startsWith('ORACLE_')?msg.split(':')[0]:msg==='UNKNOWN_TOOL'?'UNKNOWN_TOOL':msg.startsWith('INVALID_ARGUMENT')||error instanceof RangeError?'INVALID_ARGUMENT':'TOOL_ERROR';
    return {ok:false,tool:typeof name==='string'&&handlers.has(name)?name:null,knowledge_version:core.VERSION,knowledge_sha256:core.DIGEST,error:code,message:code==='INVALID_ARGUMENT'?'Arguments do not match the published tool schema or domain.':code==='ORACLE_NOT_CONFIGURED'?'Authorized local converter is not configured; no conversion performed.':code==='ORACLE_HASH_MISMATCH'?'Converter does not match the pinned hash.':code==='ORACLE_SELFTEST_FAILED'?'Converter self-test failed.':'Tool call failed.'};
  }
}
