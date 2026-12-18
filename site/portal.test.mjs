import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {webcrypto} from 'node:crypto';
import {filterCards,filterRepositories,encodeSymbol,ringPreview,profiles,matchesRecord,localOnly,safeURL,verifySnapshot} from './portal.mjs';
import {status,PROFILES,ring108,symbolToTrits} from '../cvnss-memory/src/core.mjs';
const read=p=>readFileSync(new URL(p,import.meta.url));
const json=p=>JSON.parse(read(p));
const data='../cvnss-memory/data/';
const lock=json(data+'lock.json'),cards=read(data+'cards.json'),catalog=read(data+'catalog.json');
const snapshot=await verifySnapshot(lock,cards,catalog,webcrypto);
test('public portal validates exact immutable data and agrees with SDK counts',()=>{
 const s=status();assert.equal(snapshot.knowledge.version,s.version);
 assert.equal(snapshot.knowledge.cards.length,s.cards);
 assert.equal(Object.keys(snapshot.catalog.sources).length,s.source_records);
 assert.equal(snapshot.catalog.registry.length,s.registry);
 assert.equal(snapshot.catalog.inventory.length,s.discovery_repositories);
});
test('tampered snapshot, wrong version and unavailable crypto fail closed',async()=>{
 const tampered=Buffer.from(cards);tampered[0]^=1;
 await assert.rejects(verifySnapshot(lock,tampered,catalog,webcrypto),/SHA-256/);
 await assert.rejects(verifySnapshot({...lock,version:'99.9.9'},cards,catalog,webcrypto),/Schema/);
 await assert.rejects(verifySnapshot(lock,cards,catalog,{}),/Web Crypto/);
});
test('Vietnamese folded card search, ID, topic, empty and no match',()=>{
 const c=snapshot.knowledge.cards;
 assert.deepEqual(filterCards(c,'kiến trúc vòng').map(x=>x.id),filterCards(c,'kien truc vong').map(x=>x.id));
 assert.ok(filterCards(c,'math.ring').some(x=>x.id==='math.ring'));
 assert.ok(filterCards(c,'','math').every(x=>x.topic==='math'));
 assert.equal(filterCards(c).length,c.length);
 assert.equal(filterCards(c,'zzzzneverfound123').length,0);
});
test('repository filtering retains separated coverage scopes',()=>{
 const c=snapshot.catalog;assert.equal(filterRepositories(c,'registry').length,49);
 assert.equal(filterRepositories(c,'reviewed').length,57);
 assert.equal(filterRepositories(c,'discovery').length,352);
 assert.ok(filterRepositories(c,'registry','B27').some(r=>r.repo==='B27'));
 assert.ok(filterRepositories(c,'reviewed','CDCABI').some(r=>r.repo.toLowerCase()==='xulytiengviet/cdcabi'));
 assert.ok(filterRepositories(c,'reviewed').every(r=>r.commit.length===40));
 assert.equal(filterRepositories(c,'discovery','zzzzneverfound123').length,0);
 assert.throws(()=>filterRepositories(c,'invalid'),RangeError);
});
test('all 54 Base27 browser preview symbols match SDK profiles',()=>{
 for(const [p,alphabet] of Object.entries(profiles)){
  assert.equal(alphabet,PROFILES[p].alphabet);
  for(const s of alphabet){const a=encodeSymbol(s,p),b=symbolToTrits(s,p);assert.deepEqual(a,{digit:b.digit,trits:b.trits,balanced_value:b.balanced_value});}
 }
 assert.throws(()=>encodeSymbol('A','cdc-msb-space-last'),RangeError);
 assert.throws(()=>encodeSymbol('a','invalid'),RangeError);
});
test('all 108 CRT preview states and 72 valid vowel slots match SDK',()=>{
 let valid=0;
 for(let n=0;n<108;n++){const a=ringPreview(n),b=ring108(n);
 assert.deepEqual(a,{mod4:b.mod4,mod27:b.mod27,reconstructed:b.reconstructed,bits:b.bits_lsb_first,trits:b.trits_msb_first,valid:b.coordinates.valid_lattice_slot,angle:b.phase.angle_degrees,antipodal:b.antipodal});valid+=Number(a.valid);}
 assert.equal(valid,72);assert.throws(()=>ringPreview(108),RangeError);assert.throws(()=>ringPreview(4.2),RangeError);
});
test('reported live plugin verification and historical audit are version bound',()=>{
 const v=json('./verification.json'),a=json('../cvnss-memory/docs/audit-local.json'),t=json('../cvnss-memory/plugins/mcp.tools.json');
 assert.ok(matchesRecord(v,lock));assert.ok(matchesRecord(a,lock));assert.equal(matchesRecord({...v,version:'99'},lock),false);
 assert.equal(v.available_tools,t.filter(t=>!localOnly.includes(t.name)).length);assert.equal(v.checks.length,4);
 assert.ok(v.checks.every(c=>c.ok&&t.some(x=>x.name===c.tool&&!localOnly.includes(x.name))));assert.equal(v.oracle_configured,false);
});
test('entrypoint, all local static href/src targets, links and trust boundary',()=>{
 const html=read('../index.html').toString();
 assert.ok(existsSync(new URL('../.nojekyll',import.meta.url)));
 for(const [,p] of html.matchAll(/(?:href|src)="(\.\/[^"]*)"/g)){if(p==='./')continue;assert.ok(existsSync(new URL('../'+p,import.meta.url)),p);}
 assert.equal(safeURL('javascript:alert(1)'),null);assert.equal(safeURL('http://example.com'),null);assert.equal(safeURL('https://github.com/xulytiengviet'), 'https://github.com/xulytiengviet');
 assert.ok(!html.includes('BILABRAIN_TOKEN='));
});
