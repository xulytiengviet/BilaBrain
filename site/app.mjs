import {localOnly,topicNames,filterCards,filterRepositories,safeURL,profiles,encodeSymbol,ringPreview,matchesRecord,verifySnapshot} from './portal.mjs';
const $=id=>document.getElementById(id);
const make=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
const append=(p,...c)=>{p.append(...c);return p;};
const link=(label,url)=>{const href=safeURL(url);if(!href)return make('span',label);const a=make('a',label);a.href=href;return a;};
const dataURL='../cvnss-memory/';
async function request(path,kind='json'){
 const response=await fetch(new URL(path,import.meta.url),{cache:'no-store'});
 if(!response.ok)throw new Error('HTTP '+response.status+' · '+path);
 return kind==='bytes'?response.arrayBuffer():response.json();
}
function showStatus(msg,ok){$('status').textContent=msg;$('status').className='status '+(ok?'ok':'error');}
function setupCopy(){
 for(const btn of document.querySelectorAll('.copy'))btn.addEventListener('click',async()=>{
  const value=$(btn.dataset.copy).textContent;
  try{await navigator.clipboard.writeText(value);btn.textContent='Đã sao chép';}
  catch{btn.textContent='Chọn và sao chép lệnh bên trên';}
 });
}
setupCopy();
let cards,catalog,chosen,repoOffset=0;
const pageSize=12;
function renderStats(knowledge,catalog){
 const stats=[['Thẻ tri thức',knowledge.cards.length],['Nguồn kiểm chứng',Object.keys(catalog.sources).length],['Dự án trong danh mục',catalog.registry.length],['Kho phát hiện',catalog.inventory.length]];
 $('stats').replaceChildren(...stats.map(([label,value])=>append(make('div',undefined,'stat'),make('strong',String(value)),make('small',label))));
 $('stats').hidden=false;
}
function renderCards(){
 const results=filterCards(cards,$('search').value,$('topic').value);
 if(!results.some(c=>c.id===chosen)) chosen=results[0]?.id;
 $('card-count').textContent=results.length+' / '+cards.length+' thẻ';
 $('cards').replaceChildren(...results.map(c=>{
  const b=append(make('button',undefined,'result'),make('small',c.id),make('span',c.title));b.type='button';b.setAttribute('aria-pressed',String(c.id===chosen));b.addEventListener('click',()=>{chosen=c.id;renderCards();});return b;
 }));
 const d=$('card-detail');d.replaceChildren();
 const c=cards.find(x=>x.id===chosen);
 if(!c){d.append(make('p','Không có thẻ phù hợp. Thử từ khóa khác hoặc đổi chủ đề.','muted'));return;}
 append(d,make('span',topicNames[c.topic]??c.topic,'pill'),make('span',c.evidence,'pill'),make('h3',c.title),make('p',c.vi),make('h4','English'),make('p',c.en),append(make('div',undefined,'limit'),make('strong','Giới hạn áp dụng'),make('p',c.limitations)),make('h4','Nguồn kiểm chứng'));
 const list=make('ul',undefined,'sources');
 for(const id of c.sources){
  const s=catalog.sources[id];const li=make('li');li.append(link(s.repo? s.repo+' / '+s.path:id,s.url),make('small',s.commit?'commit '+s.commit+' · blob '+s.blob_sha:s.sha256?'SHA-256 '+s.sha256:s.kind));
  if(s.note)li.append(make('small',s.note));list.append(li);
 }
 d.append(list,make('h4','Tri thức liên quan'));
 const rel=make('div',undefined,'related');
 for(const id of c.related){const b=make('button',id);b.type='button';b.addEventListener('click',()=>{$('search').value='';$('topic').value='';chosen=id;renderCards();$('card-detail').focus();});rel.append(b);}
 d.append(rel);
 const share=make('a','Liên kết trực tiếp đến thẻ ↗');share.href='?card='+encodeURIComponent(c.id)+'#knowledge';d.append(append(make('p'),share));
}
function renderRepos(){
 const scope=$('scope').value,found=filterRepositories(catalog,scope,$('repo-search').value);
 repoOffset=Math.min(repoOffset,Math.max(0,Math.floor((found.length-1)/pageSize)*pageSize));
 const rows=found.slice(repoOffset,repoOffset+pageSize).map(r=>{
  const tr=make('tr'),first=make('td'),second=make('td'),third=make('td');
  if(scope==='registry'){
   const match=catalog.inventory.find(x=>x.repo.toLowerCase()==='xulytiengviet/'+r.repo.toLowerCase());
   first.append(link(r.repo,match?.url));
   second.append(make('strong',r.field),make('small',r.layer+' · '+r.bridge),make('small',r.status));
   const s=catalog.sources[r.source];third.append(link('Tham chiếu danh mục',s?.url),make('small','Chưa xác nhận runtime'));
  }else if(scope==='reviewed'){
   first.append(link(r.repo,r.url),make('small',r.path));second.append(make('span',r.id),make('small','commit '+r.commit));third.append(link('Tài liệu khóa commit',r.url),make('small','blob '+r.blob_sha));
  }else{
   first.append(link(r.repo,r.url));second.append(make('span','Nhánh '+r.branch+(r.archived?' · archived':'')));third.append(make('span','Chỉ phát hiện'));
  }
  return append(tr,first,second,third);
 });
 if(!rows.length){const td=make('td','Không tìm thấy kết quả.');td.colSpan=3;rows.push(append(make('tr'),td));}
 $('repos').replaceChildren(...rows);
 $('repo-count').textContent=found.length? (repoOffset+1)+'–'+Math.min(repoOffset+pageSize,found.length)+' / '+found.length:'0 kết quả';
 $('prev').disabled=repoOffset===0;$('next').disabled=repoOffset+pageSize>=found.length;
}
function math(){
 const renderRing=()=>{try{const input=$('ring');if(input.value==='')throw new Error();const r=ringPreview(input.valueAsNumber);$('ring-result').textContent='a = '+r.mod4+' · b = '+r.mod27+'\nCRT tái tạo n = '+r.reconstructed+'\nBit LSB: '+r.bits.join('  ')+'\nTrit MSB: '+r.trits.join('  ')+'\nPha: '+r.angle.toFixed(2)+'° · đối cực '+r.antipodal+'\nÔ nguyên âm: '+(r.valid?'hợp lệ':'không hợp lệ');}catch{$('ring-result').textContent='Nhập số nguyên từ 0 đến 107.';}};
 const renderBase=()=>{const p=$('profile').value,v=encodeSymbol($('symbol').value,p);$('base-result').textContent='Digit = '+v.digit+'\nTrit = '+v.trits.join('  ')+'\nGiá trị cân bằng = '+v.balanced_value;};
 const symbols=()=>{const p=$('profile').value;$('symbol').replaceChildren(...Array.from(profiles[p],s=>{const o=make('option',s===' '?'SPACE (khoảng trắng)':s);o.value=s;return o;}));renderBase();};
 $('ring').addEventListener('input',renderRing);$('profile').addEventListener('change',symbols);$('symbol').addEventListener('change',renderBase);
 renderRing();symbols();
}
function renderAudit(lock,verification,audit,tools){
 const pairs=Object.entries(lock.sha256).map(([k,v])=>[k,v]);
 $('digests').replaceChildren(make('dt','Version'),make('dd',lock.version),...pairs.flatMap(([k,v])=>[make('dt',k+' · SHA-256'),make('dd',v)]));
 const report=$('audit-result');report.replaceChildren();
 if(matchesRecord(audit,lock)){
  report.append(make('p','Reference test: '+audit.tests.passed+'/'+audit.tests.total+' pass · '+audit.mathematics.base27_cases+'/'+audit.mathematics.base27_total+' Base27 · '+audit.mathematics.crt_cases+'/'+audit.mathematics.crt_total+' CRT108 · '+audit.mathematics.valid_slots+' ô hợp lệ.'));
  if(audit.oracle?.checked)report.append(make('p','Oracle cục bộ được cấp quyền: '+audit.oracle.self_test.tests+' self-test, '+audit.oracle.self_test.failures.length+' lỗi. Không có oracle trên Pages.'));
 }else report.append(make('p','Chưa có báo cáo tham chiếu khớp snapshot này.'));
 const common=tools.filter(t=>!localOnly.includes(t.name)).length;
 if(matchesRecord(verification,lock)&&verification.available_tools===common&&verification.checks?.length&&verification.checks.every(c=>c.ok)){
  const msg='ChatGPT plugin riêng: '+common+' tool; '+verification.checks.length+'/'+verification.checks.length+' lời gọi thực tế thành công ('+verification.checked+'). Digest khớp.';
  report.append(make('p',msg));$('hosted-note').textContent=msg;
 }else $('hosted-note').textContent='Chưa có hồ sơ gọi plugin thực tế khớp snapshot.';
 report.append(make('p','Không phải chứng nhận độc lập. Chưa nghiệm thu end-to-end trên tài khoản DeepSeek/Claude hoặc mọi client.','muted'));
}
async function init(){
 try{
  const [lock,cardBytes,catalogBytes,tools]=await Promise.all([request(dataURL+'data/lock.json'),request(dataURL+'data/cards.json','bytes'),request(dataURL+'data/catalog.json','bytes'),request(dataURL+'plugins/mcp.tools.json')]);
  const {knowledge,catalog:verified}=await verifySnapshot(lock,cardBytes,catalogBytes);
  if(!Array.isArray(tools)||new Set(tools.map(t=>t.name)).size!==tools.length)throw new Error('Schema tool không hợp lệ.');
  cards=knowledge.cards;catalog=verified;
  renderStats(knowledge,catalog);
  const topics=[...new Set(cards.map(c=>c.topic))].sort();
  $('topic').append(...topics.map(id=>{const option=make('option',topicNames[id]??id);option.value=id;return option;}));
  chosen=new URLSearchParams(location.search).get('card')??'cvnss.identity';
  for(const id of ['search','topic','scope','repo-search','ring','profile','symbol'])$(id).disabled=false;
  $('search').addEventListener('input',renderCards);$('topic').addEventListener('change',renderCards);
  for(const id of ['scope','repo-search'])$(id).addEventListener(id==='scope'?'change':'input',()=>{repoOffset=0;renderRepos();});
  $('prev').addEventListener('click',()=>{repoOffset-=pageSize;renderRepos();});$('next').addEventListener('click',()=>{repoOffset+=pageSize;renderRepos();});
  renderCards();renderRepos();math();
  $('tools').replaceChildren(...tools.map(t=>append(make('article',undefined,'tool'),make('code',t.name),make('small',localOnly.includes(t.name)?'Chỉ local · Oracle có quyền':'Local + hosted profile'),make('p',t.description))));
  showStatus('✓ SHA-256 khớp · snapshot v'+lock.version+' · '+knowledge.as_of+' · '+topics.length+' chủ đề',true);
  const optional=await Promise.allSettled([request('./verification.json'),request(dataURL+'docs/audit-local.json')]);
  renderAudit(lock,optional[0].value,optional[1].value,tools);
 }catch(err){
  for(const id of ['search','topic','scope','repo-search','ring','profile','symbol','prev','next'])$(id).disabled=true;
  showStatus('Không thể xác minh/nạp snapshot: '+err.message,false);
  $('card-detail').replaceChildren(make('p','Dữ liệu tra cứu chưa sẵn sàng. Vui lòng tải lại trang hoặc dùng GitHub SDK.','muted'));
  for(const id of ['cards','repos','tools','digests','audit-result'])$(id).replaceChildren();
  $('stats').hidden=true;
 }
}
init();
