// Browser-safe read-only portal. Canonical data is never copied into site assets.
export const localOnly = Object.freeze(['cvnss_oracle_audit','cvnss_convert','cvnss_inspect']);
export const topicNames = Object.freeze({
 architecture:'Kiến trúc',compiler:'Trình biên dịch',data:'Dữ liệu',edge:'Thiết bị biên',
 governance:'Quản trị',integration:'Tích hợp',language:'Ngôn ngữ',math:'Toán học',
 memory:'Bộ nhớ',model:'Mô hình',reasoning:'Suy luận',signal:'Tín hiệu',speech:'Tiếng nói'
});
export const fold = s => String(s).normalize('NFD').replace(/\p{M}/gu,'').replace(/[đĐ]/g,'d').toLowerCase();
const words = s => fold(s).match(/[\p{L}\p{N}]+/gu) ?? [];
const matches = (value,q) => words(q).every(w=>fold(value).includes(w));
export function filterCards(cards, query='', topic=''){
 return cards.filter(c=>(!topic||c.topic===topic)&&matches([c.id,c.title,c.topic,c.vi,c.en,c.limitations,...c.keywords].join(' '),query));
}
export function filterRepositories(catalog,scope,query=''){
 const entries=scope==='registry'?catalog.registry:scope==='discovery'?catalog.inventory:
 scope==='reviewed'?Object.entries(catalog.sources).filter(([,s])=>s.repo).map(([id,s])=>({id,...s})):null;
 if(!entries) throw new RangeError('Unknown repository scope');
 return entries.filter(r=>matches(JSON.stringify(r),query));
}
export const safeURL = url => {
 try{const u=new URL(url);return u.protocol==='https:'?u.href:null;}catch{return null;}
};
export const profiles = Object.freeze({'cdc-msb-space-last':'abcdefghijklmnopqrstuvwxyz ','ring-lsb-space-first':' ABCDEFGHIJKLMNOPQRSTUVWXYZ'});
export function encodeSymbol(symbol,profile){
 const alphabet=Object.hasOwn(profiles,profile)?profiles[profile]:null;
 if(!alphabet||typeof symbol!=='string'||symbol.length!==1||!alphabet.includes(symbol))throw new RangeError('Invalid symbol/profile');
 const d=alphabet.indexOf(symbol),trits=[Math.floor(d/9)-1,Math.floor(d/3)%3-1,d%3-1];
 return {digit:d,trits:profile==='ring-lsb-space-first'?trits.reverse():trits,balanced_value:d-13};
}
export function ringPreview(n){
 if(!Number.isInteger(n)||n<0||n>107)throw new RangeError('n must be 0..107');
 const a=n%4,b=n%27,v=Math.floor(n/18),m=Math.floor(n%18/6);
 return {mod4:a,mod27:b,reconstructed:(81*a+28*b)%108,bits:[a%2,Math.floor(a/2)],
 trits:encodeSymbol(profiles['cdc-msb-space-last'][b],'cdc-msb-space-last').trits,
 valid:v===0||v===3||(v===1&&m<2)||(v===4&&m!==1)||((v===2||v===5)&&m===0),angle:360*n/108,antipodal:(n+54)%108};
}
export const matchesRecord=(record,lock)=>record?.version===lock.version&&record.knowledge_sha256===lock.sha256['cards.json']&&record.catalog_sha256===lock.sha256['catalog.json'];
const parse = bytes=>JSON.parse(new TextDecoder().decode(bytes));
export async function verifySnapshot(lock,cardBytes,catalogBytes,crypto=globalThis.crypto){
 if(lock?.schema!=='bilabrain.lock/1'||!crypto?.subtle)throw new Error('Không có lock hợp lệ hoặc Web Crypto (cần HTTPS/localhost).');
 for(const [name,bytes] of [['cards.json',cardBytes],['catalog.json',catalogBytes]]){
  const actual=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).map(b=>b.toString(16).padStart(2,'0')).join('');
  if(actual!==lock.sha256?.[name])throw new Error('SHA-256 không khớp: '+name);
 }
 const knowledge=parse(cardBytes),catalog=parse(catalogBytes);
 if(knowledge.schema!=='bilabrain.knowledge/1'||knowledge.version!==lock.version||!Array.isArray(knowledge.cards)||!Array.isArray(catalog.registry)||!Array.isArray(catalog.inventory)||!catalog.sources)throw new Error('Schema/version không hợp lệ.');
 const ids=new Set(knowledge.cards.map(c=>c.id));
 if(ids.size!==knowledge.cards.length||knowledge.cards.some(c=>!c.vi||!c.en||!c.limitations||!c.sources?.length||c.sources.some(s=>!Object.hasOwn(catalog.sources,s))||c.related.some(r=>!ids.has(r))))throw new Error('Quan hệ hoặc nguồn tri thức không hợp lệ.');
 return {knowledge,catalog};
}
