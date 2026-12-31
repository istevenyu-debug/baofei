/* 登入與資料庫連線。這裡的設定是公開資訊，權限由 Firestore 規則控管 */
const CFG={apiKey:"AIzaSyBLvQlmbHmSL3J_DHY0lPOPItAmWxcfn4A",authDomain:"baofei-d48ac.firebaseapp.com",projectId:"baofei-d48ac",storageBucket:"baofei-d48ac.firebasestorage.app",messagingSenderId:"19082340645",appId:"1:19082340645:web:df757577b7d626193892cc"};
const ADMIN='istevenyu@gmail.com',LOCAL=location.hostname==='localhost';
const ROOT=`projects/${CFG.projectId}/databases/(default)/documents`,API=(LOCAL?'http://localhost:8181':'https://firestore.googleapis.com')+'/v1/';
firebase.initializeApp(CFG);const AUTH=firebase.auth();if(LOCAL)AUTH.useEmulator('http://localhost:9099',{disableWarnings:true});
const DB={
  enc:v=>v===null?{nullValue:null}:typeof v==='boolean'?{booleanValue:v}:typeof v==='number'?(Number.isInteger(v)?{integerValue:String(v)}:{doubleValue:v}):{stringValue:String(v)},
  dec:d=>Object.fromEntries(Object.entries(d.fields||{}).map(([k,v])=>[k,'integerValue'in v?+v.integerValue:Object.values(v)[0]])),
  async call(path,body){const h={},u=AUTH.currentUser;if(u)h.Authorization='Bearer '+await u.getIdToken().catch(e=>{throw /network/.test(e.code)?Error('net'):e});if(body)h['Content-Type']='application/json';
    const t=new AbortController(),w=setTimeout(()=>t.abort(),15000);let r;try{r=await fetch(API+path+(path.includes('?')?'&':'?')+'key='+CFG.apiKey,{method:body?'POST':'GET',headers:h,body:body&&JSON.stringify(body),signal:t.signal,cache:'no-store'})}catch(e){throw Error('net')}finally{clearTimeout(w)}
    if(r.status===404)return null;if(!r.ok)throw Error(r.status===403||r.status===401?'denied':'server');return r.json()},
  async get(p){const d=await this.call(ROOT+'/'+p);return d&&this.dec(d)},
  async list(c){let o=[],t='';do{const d=await this.call(`${ROOT}/${c}?pageSize=300${t&&'&pageToken='+encodeURIComponent(t)}`);(d?.documents||[]).forEach(x=>o.push({id:x.name.split('/').pop(),...this.dec(x)}));t=d?.nextPageToken||''}while(t);return o},
  // ops：[路徑, 資料]；資料為 null 表示刪除；merge 只改指定欄位
  commit(ops,merge){return this.call(`${ROOT}:commit`,{writes:ops.map(([p,d,now])=>d===null?{delete:`${ROOT}/${p}`}:{update:{name:`${ROOT}/${p}`,fields:Object.fromEntries(Object.entries(d).map(([k,v])=>[k,this.enc(v)]))},...(merge?{updateMask:{fieldPaths:Object.keys(d)},currentDocument:{exists:true}}:{}),...(now?{updateTransforms:[{fieldPath:now,setToServerValue:'REQUEST_TIME'}]}:{})})})},
  touch(uid){return this.call(`${ROOT}:commit`,{writes:[{transform:{document:`${ROOT}/users/${uid}`,fieldTransforms:[{fieldPath:'lastAt',setToServerValue:'REQUEST_TIME'},{fieldPath:'opens',increment:{integerValue:'1'}}]}}]})}
};
const mail=(a,v)=>`${a}.v${v}@${CFG.authDomain}`,isAdmin=u=>!!u&&u.email===ADMIN&&u.providerData.some(p=>p.providerId==='google.com');
/* 工具包：HTML 壓縮後分段存進資料庫，只有啟用中的帳號讀得到 */
const PKG={
  part:900000,
  b64(u){let t='';for(let i=0;i<u.length;i+=8190)t+=btoa(String.fromCharCode(...u.subarray(i,i+8190)));return t},
  un64:s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)),
  async pipe(x,s){return new Uint8Array(await new Response(new Blob([x]).stream().pipeThrough(s)).arrayBuffer())},
  gzip(t){return this.pipe(t,new CompressionStream('gzip'))},
  async gunzip(u){return new TextDecoder().decode(await this.pipe(u,new DecompressionStream('gzip')))},
  async sha(u){return[...new Uint8Array(await crypto.subtle.digest('SHA-256',u))].map(b=>b.toString(16).padStart(2,'0')).join('')},
  path:(id,ver,i)=>`data/tool_${id}_${ver}_${i}`,
  // 讀取工具清單
  async list(){const d=await DB.get('settings/tools');return d?JSON.parse(d.json):null},
  async fetch(t){const a=await Promise.all(Array.from({length:t.parts},(_,i)=>DB.get(this.path(t.id,t.ver,i))));if(a.some(x=>!x))throw Error('server');const u=this.un64(a.map(x=>x.z).join(''));if(await this.sha(u)!==t.sha)throw Error('server');return u}
};
const COLORS={red:['#e8452c','#0b1433'],yellow:['#f7e463','#0b1433'],teal:['#4fc1c6','#0b1433'],blue:['#3b4fd8','#ffffff'],pale:['#dfe4fb','#0b1433']};
const FEST={red:['#a81c36','#ffffff','#f7c550'],yellow:['#f7c550','#2d1a18','#a81c36'],teal:['#14513f','#ffffff','#f7c550'],blue:['#1d5f73','#ffffff','#ffe3a8'],pale:['#fdeeda','#2d1a18','#d3263f']};
const ICONS={
  grid:['保障檢視','<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4z" fill="currentColor" stroke="none"/><path d="M13.8 13.8h5.4v5.4h-5.4z"/>'],
  curve:['保費試算','<path d="M3 3v18h18"/><path d="M6 17c5 0 6-9 14-11"/><path d="M15.5 5.5H20V10"/>'],
  calc:['計算機','<rect x="5" y="3" width="14" height="18" rx="1.5"/><path d="M8 7h8M8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01M16 16h.01"/>'],
  shield:['保障','<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>'],
  people:['家庭','<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-4 3-6 6.5-6s6.5 2 6.5 6M16 5a3.5 3.5 0 010 6.5M18 14.5c2 .8 3.5 2.5 3.5 5.5"/>'],
  doc:['文件','<path d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6"/>'],
  clock:['退休','<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>'],
  coin:['理財','<circle cx="12" cy="12" r="9"/><path d="M15 9c-.5-1-1.600-1.5-3-1.5-1.700 0-3 .8-3 2.200 0 3 6 1.600 6 4.600 0 1.400-1.300 2.200-3 2.200-1.5 0-2.700-.6-3.200-1.700M12 5.5v13"/>'],
  heart:['醫療','<path d="M12 20S3.5 15 3.5 9A4.5 4.5 0 0112 7a4.5 4.5 0 018.5 2c0 6-8.5 11-8.5 11z"/>'],
  book:['教材','<path d="M12 6c-2-1.5-5-2-9-2v14c4 0 7 .5 9 2 2-1.5 5-2 9-2V4c-4 0-7 .5-9 2zM12 6v14"/>']};
const icon=(n,c='')=>`<svg class="${c}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${(ICONS[n]||ICONS.doc)[1]}</svg>`;
/* 組合工具頁：先放橋接程式，再接工具本身 */
function assemble(html,boot){
  const bridge='('+BRIDGE.toString()+')('+JSON.stringify(boot).replace(/</g,'\\u003c').replace(/\u2028|\u2029/g,'')+')';
  html=html.replace(/<link\b[^>]*fonts\.(googleapis|gstatic)\.com[^>]*>/gi,'');
  const tag='<script>'+bridge+'<\/script>',m=/<head\b[^>]*>/i.exec(html)||/<html\b[^>]*>/i.exec(html)||/<!doctype[^>]*>/i.exec(html);
  return m?html.slice(0,m.index+m[0].length)+tag+html.slice(m.index+m[0].length):tag+html}
/* 這段在隔離的工具頁裡執行 */
function BRIDGE(B){
  const ch=new MessageChannel(),P=ch.port1,wait={};let n=0;parent.postMessage('kit','*',[ch.port2]);
  const send=(t,o)=>P.postMessage({t,...o}),ask=(t,o)=>new Promise((y,x)=>{wait[++n]=[y,x];send(t,{...o,n})});
  const M=new Map(Object.entries(B.store||{})),chg=()=>{};
  const LS={getItem:k=>M.has(String(k))?M.get(String(k)):null,setItem(k,v){k=String(k);v=String(v);if(M.get(k)===v)return;M.set(k,v);send('set',{k,v})},removeItem(k){k=String(k);if(M.delete(k))send('del',{k})},clear(){M.clear();send('clear')},key:i=>[...M.keys()][i]??null,get length(){return M.size}};
  const S=new Map,SS={getItem:k=>S.has(String(k))?S.get(String(k)):null,setItem:(k,v)=>{S.set(String(k),String(v))},removeItem:k=>{S.delete(String(k))},clear:()=>S.clear(),key:i=>[...S.keys()][i]??null,get length(){return S.size}};
  const def=(o,k,v)=>{try{Object.defineProperty(o,k,{value:v,configurable:true})}catch(e){}};
  def(window,'localStorage',LS);def(window,'sessionStorage',SS);def(navigator,'clipboard',{writeText:t=>ask('copy',{v:String(t)})});
  const file=(name,data,type)=>ask('file',{name:String(name),data:data instanceof Blob?data:new Blob([data],{type:type||(/\.html?$/i.test(name)?'text/html':/\.csv$/i.test(name)?'text/csv':'application/octet-stream')})});
  let cbs=[];window.kit={...B.info,data:B.data||{},file,status:t=>send('status',{v:String(t||'').slice(0,60)}),toast:t=>send('toast',{v:String(t)}),onPresent:f=>{cbs.push(f);f(window.kit.present)},onBack:f=>{bk=f;send('hasback')}};let bk=null;
  const pres=v=>{window.kit.present=v;document.documentElement.classList.toggle('kit-present',v);cbs.forEach(f=>f(v))};if(B.info.present)document.documentElement.classList.add('kit-present');
  window.claude={use:k=>Promise.resolve(k==='downloads'?{save:({filename,data})=>file(filename,data)}:null)};
  P.onmessage=e=>{const d=e.data;if(d.t==='present')pres(d.v);else if(d.t==='back')send('back',{v:!!(bk&&bk())});else if(wait[d.n]){wait[d.n][d.ok?0:1](d.v);delete wait[d.n]}};
  let last=0;const act=()=>{const t=Date.now();if(t-last>15000){last=t;send('act')}};['pointerdown','keydown','wheel','touchmove'].forEach(k=>addEventListener(k,act,{passive:true,capture:true}));
  addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('a[href]');if(!a)return;const h=a.getAttribute('href');if(/^https:\/\//i.test(h)){e.preventDefault();send('open',{v:h})}},true);
  addEventListener('DOMContentLoaded',()=>send('ready'));
}
