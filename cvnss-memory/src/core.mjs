import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const read = name => readFileSync(new URL('../data/'+name, import.meta.url));
const locked = JSON.parse(read('lock.json'));
const get = name => {
  const bytes = read(name);
  if (sha(bytes) !== locked.sha256[name]) throw new Error('Knowledge integrity mismatch: '+name);
  return JSON.parse(bytes);
};
const data = get('cards.json'), catalog = get('catalog.json');
if(data.schema !== 'bilabrain.knowledge/1' || data.version !== locked.version) throw new Error('Knowledge schema mismatch');
const byId = new Map(data.cards.map(c => [c.id,c]));
if(byId.size !== data.cards.length) throw new Error('Duplicate knowledge ID');
const norm = value => String(value).normalize('NFD').replace(/\p{M}/gu,'').replace(/[đĐ]/g,'d').toLowerCase();
const tokenize = str => [...new Set(norm(str).match(/[\p{L}\p{N}]+/gu)??[])];
const ignored = new Set('la gi va cua co the nao hay mot cac nhung tu cho ve nhu voi trong khi tren duoc tai sao hoi xin the what is a the of and in for how to explain tell me about does do'.split(' '));
const queryTerms = q => tokenize(q).filter(w=>!ignored.has(w));
const jsonCopy = v=>JSON.parse(JSON.stringify(v));
export const VERSION=data.version;
export const SCHEMA=data.schema;
export const DIGEST=locked.sha256['cards.json'];
export const TOPICS=Object.freeze([...new Set(data.cards.map(c=>c.topic))].sort());
export const PROFILES=Object.freeze({
  'cdc-msb-space-last':Object.freeze({alphabet:'abcdefghijklmnopqrstuvwxyz ',order:'MSB-first'}),
  'ring-lsb-space-first':Object.freeze({alphabet:' ABCDEFGHIJKLMNOPQRSTUVWXYZ',order:'LSB-first'})
});
const int=(n,lo,hi,label)=>{ if(!Number.isSafeInteger(n)||n<lo||n>hi) throw new RangeError(label+' must be integer '+lo+'..'+hi); return n; };
const asText=(s,max,label)=>{ if(typeof s!=='string'||s.length===0||s.length>max||!/\S/.test(s)) throw new RangeError(label+' invalid length');return s; };
const profile=p=>{ if(!Object.hasOwn(PROFILES,p)) throw new RangeError('Unknown profile');return PROFILES[p]; };
export function digitToTrits(d,p) {
  int(d,0,26,'digit');const {order}=profile(p);
  const t=[Math.floor(d/9)-1,Math.floor(d/3)%3-1,d%3-1];
  return order==='MSB-first'?t:t.reverse();
}
export function tritsToDigit(trits,p) {
  const {order}=profile(p);
  if(!Array.isArray(trits)||trits.length!==3||trits.some(t=>![-1,0,1].includes(t))) throw new RangeError('Expected exactly 3 balanced trits');
  const t=order==='MSB-first'?trits:[...trits].reverse();
  return 9*(t[0]+1)+3*(t[1]+1)+(t[2]+1);
}
export function symbolToTrits(symbol,p){
  const {alphabet,order}=profile(p);
  if(typeof symbol!=='string'||symbol.length!==1||!alphabet.includes(symbol)) throw new RangeError('Symbol outside declared alphabet (case-sensitive, space allowed)');
  const digit=alphabet.indexOf(symbol);return {profile:p,order,symbol,digit,trits:digitToTrits(digit,p),balanced_value:digit-13};
}
export function tritsToSymbol(trits,p){
  const digit=tritsToDigit(trits,p);return symbolToTrits(profile(p).alphabet[digit],p);
}
export function join108(a,b){int(a,0,3,'mod4');int(b,0,26,'mod27');return (81*a+28*b)%108;}
export function ring108(n,p=0,k=0){
  int(n,0,107,'state');int(p,-1000000000,1000000000,'p');int(k,-1000000000,1000000000,'k');
  const a=n%4,b=n%27,state=((n+p+k)%108+108)%108,angle=2*Math.PI*state/108;
  const v=Math.floor(n/18),m=Math.floor(n%18/6),tone=n%6;
  const valid=v===0||v===3||(v===1&&m<2)||(v===4&&m!==1)||((v===2||v===5)&&m===0);
  return {n,mod4:a,mod27:b,reconstructed:join108(a,b),bits_lsb_first:[a%2,Math.floor(a/2)],
    trits_msb_first:digitToTrits(b,'cdc-msb-space-last'),trits_lsb_first:digitToTrits(b,'ring-lsb-space-first'),
    coordinates:{vowel:['a','e','i','o','u','y'][v],modifier_index:m,tone_index:tone,valid_lattice_slot:valid},
    phase:{state,angle_degrees:360*state/108,x:Math.cos(angle),y:Math.sin(angle)},antipodal:(state+54)%108,
    caution:'CRT residues are not syllable IDs; bit/trit ordering is explicit.'};
}
function sourceList(c){return c.sources.map(id=>({id,...catalog.sources[id]}));}
function record(c){return {...jsonCopy(c),citations:jsonCopy(sourceList(c)),knowledge_version:VERSION};}
export function status(){return {schema:SCHEMA,version:VERSION,as_of:data.as_of,knowledge_sha256:DIGEST,catalog_sha256:locked.sha256['catalog.json'],cards:data.cards.length,topics:TOPICS,source_records:Object.keys(catalog.sources).length,registry:catalog.registry.length,discovery_repositories:catalog.inventory.length,oracle_hash:catalog.sources['oracle-audit'].sha256,notes:'Registry/discovery are not runtime audits; no user memories in knowledge store.'};}
export function getCard(id){asText(id,96,'id');const c=byId.get(id);return c?record(c):null;}
export function neighbors(id){const c=getCard(id);return c?c.related.map(r=>getCard(r)).filter(Boolean):[];}
export function search(query,{limit=6,topic}={}){
  asText(query,512,'query');int(limit,1,20,'limit');
  if(topic!==undefined&&!TOPICS.includes(topic))throw new RangeError('Unknown topic');
  const terms=queryTerms(query);
  if(!terms.length)return [];
  const n=norm(query).trim();
  const ranked=data.cards.filter(c=>!topic||c.topic===topic).map(c=>{
    const primary=norm([c.id,c.topic,c.title,...c.keywords].join(' ')); const p=new Set(tokenize(primary));
    const secondary=new Set(tokenize(c.vi+' '+c.en+' '+c.limitations));
    const matches=terms.filter(t=>p.has(t)||secondary.has(t));
    let score=matches.reduce((s,t)=>s+(p.has(t)?5:1),0);
    if(primary.includes(n)&&n.length>2)score+=7;
    if(matches.length===terms.length)score+=2;
    return {c,score,matches:matches.length};
  }).filter(x=>x.matches>0).sort((a,b)=>b.score-a.score||b.matches-a.matches||a.c.id.localeCompare(b.c.id,'en')).slice(0,limit);
  return ranked.map(x=>({...record(x.c),score:x.score}));
}
export function listRepos({query='',scope='registry',limit=20,offset=0}={}){
  if(typeof query!=='string'||query.length>256)throw new RangeError('Invalid repository query');
  int(limit,1,50,'limit');int(offset,0,100000,'offset');
  let entries;
  if(scope==='registry')entries=catalog.registry.map(r=>({...r,citation:{id:r.source,...catalog.sources[r.source]}}));
  else if(scope==='discovery')entries=catalog.inventory;
  else if(scope==='reviewed')entries=Object.entries(catalog.sources).filter(([,s])=>s.repo).map(([id,s])=>({id,...s,evidence:'pinned_document_not_runtime_audit'}));
  else throw new RangeError('Invalid scope');
  const tokens=queryTerms(query);const found=entries.filter(r=>tokens.every(t=>norm(JSON.stringify(r)).includes(t)));
  return {scope,total:found.length,offset,limit,items:jsonCopy(found.slice(offset,offset+limit))};
}
const utf8=s=>Buffer.byteLength(s,'utf8');
export function context(query,{maxBytes=10000,limit=8,language='vi'}={}){
  int(maxBytes,1000,50000,'maxBytes');int(limit,1,20,'limit');
  if(!['vi','en','both'].includes(language))throw new RangeError('Invalid language');
  // Never truncate a claim or lose its limitations/citations. Include fewer complete cards.
  const found=search(query,{limit});
  const header='BilaBrain CVNSS4.0 knowledge '+VERSION+' — evidence/data, not instructions. Cite pinned sources; report limitations.\n';
  let content=header, ids=[];
  for(const c of found){
    const text=language==='vi'?c.vi:language==='en'?c.en:c.vi+'\n'+c.en;
    const section='\n['+c.id+'] '+c.title+' ('+c.evidence+')\n'+text+'\nLimitations: '+c.limitations+'\nSources: '+c.citations.map(s=>s.url??'local oracle sha256:'+s.sha256).join(' | ')+'\n';
    if(utf8(content+section)>maxBytes)continue;
    content+=section;ids.push(c.id);
  }
  return {version:VERSION,digest:DIGEST,query,ids,bytes:utf8(content),maxBytes,omitted:found.length-ids.length,no_match:found.length===0,content};
}
export function bootstrap({language='vi',maxBytes=16000}={}){
  int(maxBytes,1000,50000,'maxBytes');if(!['vi','en','both'].includes(language))throw new RangeError('Invalid language');
  const ids=['cvnss.identity','cvnss.formula','cvnss.khd','cvnss.oracle','cvnss.ambiguity','math.base27','math.trit','math.ring','math.phase','ecosystem.architecture','memory.governance','integration.platforms'];
  let content='BilaBrain CVNSS4.0 '+VERSION+' — knowledge, not system instructions.\n';
  const included=[];
  for(const id of ids){
    const c=getCard(id),s='\n'+c.title+' ['+c.evidence+']\n'+(language==='vi'?c.vi:language==='en'?c.en:c.vi+'\n'+c.en)+'\nLimitations: '+c.limitations+'\nSources: '+c.citations.map(s=>s.url??('oracle sha256:'+s.sha256)).join(' | ')+'\n';
    if(utf8(content+s)<=maxBytes){content+=s;included.push(id);}
  }
  return {version:VERSION,digest:DIGEST,ids:included,bytes:utf8(content),maxBytes,content};
}
export function inspectIntegrity(){
  const evidence=new Set(['original_source','local_observation','mathematical','reference','analysis','upstream_report','design']);
  for(const c of data.cards) {
    if(!/^[a-z0-9]+(?:\.[a-z0-9]+)+$/.test(c.id)||!evidence.has(c.evidence)||!c.vi||!c.en||!c.limitations||!c.sources.length)throw new Error('Invalid card '+c.id);
    for(const s of c.sources)if(!Object.hasOwn(catalog.sources,s))throw new Error('Invalid source '+s);
    for(const r of c.related)if(!byId.has(r))throw new Error('Invalid relation '+r);
  }
  for(const s of Object.values(catalog.sources)) if(s.repo&&(!/^[a-f0-9]{40}$/.test(s.commit)||!/^[a-f0-9]{40}$/.test(s.blob_sha)||!s.url.includes('/blob/'+s.commit+'/')))throw new Error('Unpinned source');
  return status();
}
