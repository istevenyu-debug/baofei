{
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';'),DAY=864e5;
/* ---------- 裝置上的加密儲存 ---------- */
const IDB=new Promise((y,x)=>{const r=indexedDB.open('kit-suite',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>y(r.result);r.onerror=()=>x(r.error)});
const kv=async(m,f)=>{const d=await IDB;return new Promise((y,x)=>{const t=d.transaction('kv',m),q=f(t.objectStore('kv'));t.oncomplete=()=>y(q&&q.result);t.onerror=t.onabort=()=>x(t.error||Error('idb'))})};
const kget=k=>kv('readonly',s=>s.get(k)),kset=(k,v)=>kv('readwrite',s=>s.put(v,k)),kdel=k=>kv('readwrite',s=>s.delete(k)),kkeys=()=>kv('readonly',s=>s.getAllKeys());
const te=new TextEncoder,td=new TextDecoder;
let NS='',KEY=null; // NS：每個帳號各自分開
async function openNS(ns){NS=ns;KEY=await kget(ns+'|key');if(!KEY){KEY=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);await kset(ns+'|key',KEY);await kset(ns+'|since',Date.now())}}
const put=async(k,u,x={},ns=NS)=>{const iv=crypto.getRandomValues(new Uint8Array(12));await kset(ns+'|'+k,{...x,iv,ct:await crypto.subtle.encrypt({name:'AES-GCM',iv},KEY,u)})};
const take=async k=>{const o=await kget(NS+'|'+k);return o?{...o,u:new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:o.iv},KEY,o.ct))}:null};
async function wipe(ns){for(const k of await kkeys())if(String(k).startsWith(ns+'|'))await kdel(k)}
/* ---------- 狀態 ---------- */
let U=null,PF=null,view='',present=false,locked=false,dead=false,wl=null,lastAct=Date.now(),checking=null,checked=0;
const LSG=k=>{try{return localStorage.getItem(k)}catch(e){return null}},LSS=(k,v)=>{try{v===null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(e){}};
const W={},ST={},SAVE={}; // 工具視窗、工具資料、寫入排程
const suite=()=>PF?.suite||{},title=()=>suite().name||'業務工具箱',tools=()=>(PF?.tools||[]).filter(t=>allowed(t)),allowed=t=>t.on==='on'?!PF.only||PF.only.split(',').includes(t.id):t.on==='draft'&&PF.admin;
let tt;function toast(t){clearTimeout(tt);$('toast').textContent=t;$('toast').hidden=false;tt=setTimeout(()=>$('toast').hidden=true,5000)}
/* ---------- 密碼：登入時留下比對用的雜湊，離線解鎖用 ---------- */
const hash=async(p,salt)=>PKG.b64(new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt,iterations:310000},await crypto.subtle.importKey('raw',te.encode(p),'PBKDF2',false,['deriveBits']),256)));
const pinOf=()=>{try{return JSON.parse(LSG('kit-pin'))}catch(e){return null}};
async function setPin(uid,p){const s=crypto.getRandomValues(new Uint8Array(16));LSS('kit-pin',JSON.stringify({uid,s:PKG.b64(s),h:await hash(p,s),bad:0}))}
/* ---------- 登入 ---------- */
const only=x=>{for(const i of['login','app','lock','other','hi'])$(i).hidden=i!==x;$('sp').hidden=true;clearTimeout(sp1);clearTimeout(sp2);document.body.classList.remove('boot')};
/* 還沒有畫面時的等待提示，網路慢也不會是一片空白 */
const sp1=setTimeout(()=>$('sp').hidden=false,350),sp2=setTimeout(()=>{$('spt').textContent='網路有點慢，還在連線。';$('spb').hidden=false},7000);$('spb').onclick=()=>location.reload();
function login(m,a){checked=0;U=null;PF=null;leave();only('login');$('lmsg').textContent=m||'';$('lp').value='';$('lp').n=0;$('lb').disabled=false;$('lb').textContent='登入';const h=/^#u-([a-z0-9]{2,20})$/.exec(location.hash);if(a||h)$('la').value=a||h[1];$('li').hidden=INST;if(!m)auto()}
/* 手機或瀏覽器記住的帳號和密碼：可以直接帶入就不用再按 */
let tried=false;async function auto(){if(tried||!window.PasswordCredential)return;tried=true;try{const c=await navigator.credentials.get({password:true,mediation:'silent'});if(!c||PF||$('login').hidden||$('lb').disabled||$('lp').value||($('la').value&&$('la').value!==c.id))return;$('la').value=c.id;$('lp').value=c.password;$('lf').requestSubmit()}catch(e){}}
const remember=(a,p)=>{if(window.PasswordCredential)try{navigator.credentials.store(new PasswordCredential({id:a,password:p,name:'業務工具箱'})).catch(()=>{})}catch(e){}};
const half=s=>s.replace(/[！-～]/g,d=>String.fromCharCode(d.charCodeAt(0)-65248)),netErr=x=>/net|unavailable/.test(x.code||x.message||''),badErr=x=>/invalid|wrong|not-found/.test(x.code||x.message||'');
const ver=async a=>DB.get('logins/'+a).catch(e=>{if(e.message==='net')throw e;hold=true;return AUTH.signOut().then(()=>DB.get('logins/'+a)).finally(()=>hold=false)});
let LASTP='';
async function signin(a,p){const l=await ver(a);if(!l)throw{code:'invalid'};hold=true;try{const r=await AUTH.signInWithEmailAndPassword(mail(a,l.v),p);await setPin(r.user.uid,p);LASTP=p;lastAct=Date.now();return r.user}finally{hold=false}}
const say=(x,bad)=>badErr(x)?bad:/too-many/.test(x.code||'')?'試太多次了，請等 10 分鐘再試。':netErr(x)?'連不上網路，請檢查後再試。':'登入沒有成功，請稍後再試。';
$('lf').onsubmit=async e=>{e.preventDefault();if($('lb').disabled)return;const a=half($('la').value).trim().toLowerCase(),p=half($('lp').value);
  if(!/^[a-z0-9]{2,20}$/.test(a)){$('lmsg').textContent='請輸入帳號。';return $('la').focus()}if(p.length<6){$('lmsg').textContent='請輸入密碼，至少 6 個字。';return $('lp').focus()}
  $('lb').disabled=true;$('lb').textContent='登入中…';$('lmsg').textContent='';
  try{await open_(await signin(a,p));if(PF)remember(a,p)}catch(x){login(say(x,'帳號或密碼不正確，請再試一次。'),a)}};
/* 密碼是一次帶入的（手機的密碼記錄、貼上）就直接登入；自己打字的等按「登入」 */
const filled=(el,go)=>{el.n=0;el.addEventListener('input',()=>{const l=el.value.length,n=el.n;el.n=l;if(l-n>=6)go()})};
filled($('lp'),()=>{if($('la').value)$('lf').requestSubmit()});
/* ---------- 專屬連結：點開就登入；對方設好自己的密碼後，連結自動失效 ---------- */
let LINK=/^#i-([a-z0-9]{2,20})-([a-z0-9]{16})$/.exec(location.hash);
addEventListener('hashchange',()=>{if(location.hash.startsWith('#i-'))location.reload()});
async function byLink(u,a,t){const same=!!u?.email?.startsWith(a+'.v');if(same&&LSG('kit-used')===t)return open_(u);tried=true;
  try{const n=await signin(a,t);LSS('kit-new',JSON.stringify({uid:n.uid,t}));LSS('kit-used',t);await open_(n)}
  catch(x){if(same&&AUTH.currentUser&&(badErr(x)||netErr(x)))return open_(u);if(!netErr(x)&&AUTH.currentUser){hold=true;await AUTH.signOut().catch(()=>{});hold=false}
    login(say(x,'這條連結已經用過或已換新。請用'+(canFace?FACE+'或':'')+'您設定的密碼登入，忘記時請管理員重發連結。'),a)}}
const fresh1=()=>{try{const n=JSON.parse(LSG('kit-new'));return n&&n.uid===U?.uid?n:null}catch(e){return null}};
/* ---------- Face ID／指紋：通行金鑰存在手機的密碼 App，只有通過本人驗證才拿得到 ---------- */
const FACE=IOS?'Face ID':PHONE?'指紋或臉部辨識':/Mac/.test(UA)?'Touch ID':'指紋、臉部或裝置 PIN',HOST=location.hostname;let canFace=false;
const faceReady=(async()=>{try{canFace=!!window.PublicKeyCredential&&await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()}catch(e){}$('lx').textContent=`用${IOS?' ':''}${FACE}${IOS?' ':''}進入`;$('lx').hidden=!canFace})();
const rnd=n=>crypto.getRandomValues(new Uint8Array(n)),b64u=b=>PKG.b64(new Uint8Array(b)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const stale=id=>{try{PublicKeyCredential.signalUnknownCredential?.({rpId:HOST,credentialId:id})?.catch(()=>{})}catch(e){}};
async function enroll(p){const h=te.encode(String.fromCharCode(1,PF.acct.length)+PF.acct+p);
  const c=await navigator.credentials.create({publicKey:{rp:{id:HOST,name:'業務工具箱'},user:{id:h,name:PF.acct,displayName:PF.name+PF.title},challenge:rnd(32),pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],authenticatorSelection:{authenticatorAttachment:'platform',residentKey:'required',requireResidentKey:true,userVerification:'required'},attestation:'none',timeout:6e4}});
  const old=LSG('kit-pk');if(old)stale(old);LSS('kit-pk',b64u(c.rawId))}
$('lx').onclick=async()=>{if($('lb').disabled)return;$('lmsg').textContent='';let c;
  try{c=await navigator.credentials.get({publicKey:{rpId:HOST,challenge:rnd(32),allowCredentials:[],userVerification:'required',timeout:6e4}})}catch(e){$('lmsg').textContent=`沒有完成${IOS?' ':''}${FACE}。如果還沒開啟過，請改用密碼或專屬連結登入。`;return}
  const h=new Uint8Array(c.response.userHandle||[]),ok=h[0]===1&&new Uint8Array(c.response.authenticatorData)[32]&4,n=h[1],a=ok?td.decode(h.slice(2,2+n)):'',p=ok?td.decode(h.slice(2+n)):'';if(!a)return $('lmsg').textContent='這個記錄不能使用，請改用密碼登入。';
  $('lb').disabled=true;$('lb').textContent='登入中…';try{const u=await signin(a,p);LSS('kit-pk',b64u(c.rawId));await open_(u)}catch(x){if(badErr(x))stale(b64u(c.rawId));login(say(x,`密碼換過了，請先用新密碼登入，再到「設定」重新開啟${IOS?' ':''}${FACE}。`),a)}};
/* ---------- 第一次進入：設密碼、開 Face ID、裝到桌面 ---------- */
function hello(step,o={}){const F=IOS?' Face ID ':FACE,end=()=>{$('hi').hidden=true;only('app');if(o.back){view='set';settings()}},after=async()=>{await faceReady;if(canFace&&(step!=='face'))return hello('face',o);inst()},inst=()=>o.back||INST?end():hello('inst',o),who=`<input type="text" name="username" autocomplete="username" value="${esc(PF.acct)}" hidden>`;
  only('hi');const f=$('hf');f.innerHTML={
   pw:`<h2>${o.back?'變更密碼':esc(PF.name+PF.title)+'，歡迎'}</h2><p>${o.back?'改好後，其他裝置要用新密碼重新登入。':'先設一組自己的密碼，管理員也看不到。手機問要不要儲存時，請按「儲存」。'}</p>${who}${fresh1()?'':'<label for="h0">目前的密碼</label><input id="h0" type="password" autocomplete="current-password" maxlength="32">'}<label for="h1">${o.back?'新密碼':'自己的密碼'}（至少 6 個字）</label><input id="h1" name="new-password" type="password" autocomplete="new-password" maxlength="32"><label class="ck"><input type="checkbox" id="h2">顯示密碼</label>`,
   ask:`<h2>開啟${F}</h2><p>先確認是您本人。</p>${who}<label for="h0">目前的密碼</label><input id="h0" type="password" autocomplete="current-password" maxlength="32">`,
   face:`<h2>用${F}進入</h2><p>開啟後，換裝置或重新登入時看一下或按一下就進去，不用打密碼。</p>`,
   inst:`<h2>放到桌面</h2><p>裝好後從圖示打開，像一般 APP 一樣，沒網路也能用。${IOS&&canFace?'第一次從圖示打開時，按「用 Face ID 進入」。':''}</p>`}[step]+`<p class="err" id="he" role="alert"></p><button class="go" id="hg">${{pw:'儲存密碼',ask:'下一步',face:'開啟'+F,inst:'看安裝方法'}[step]}</button>${step==='pw'&&!o.back?'':`<button type="button" class="plain" id="hx">${o.back?'取消':step==='inst'?'直接開始使用':'先不用'}</button>`}`;
  const err=t=>{$('he').textContent=t;$('hg').disabled=false};if($('h2'))$('h2').onchange=()=>$('h1').type=$('h2').checked?'text':'password';if($('hx'))$('hx').onclick=()=>o.back||step==='inst'?end():inst();
  f.onsubmit=async e=>{e.preventDefault();if($('hg').disabled)return;$('hg').disabled=true;$('he').textContent='';
    if(step==='inst'){end();return ACT.install()}
    if(step==='face'){try{await enroll(LASTP);toast(`已開啟${IOS?' ':''}${FACE}。`);inst()}catch(x){err(`沒有開啟成功，可以再試一次，或先用密碼。`)}return}
    const u=AUTH.currentUser,cur=fresh1()?.t||half($('h0').value),re=()=>u.reauthenticateWithCredential(firebase.auth.EmailAuthProvider.credential(u.email,cur));
    if(step==='ask'){try{await re();LASTP=cur;hello('face',o)}catch(x){err(say(x,'密碼不正確，請再試一次。'))}return}
    const p=half($('h1').value);if(!/^[\x21-\x7e]{6,32}$/.test(p))return err('密碼請用 6 個以上的英文、數字或符號，不要有空白。');if(/^(.)\1+$/.test(p)||'01234567890123456789'.includes(p)||'98765432109876543210'.includes(p)||p.toLowerCase()===PF.acct)return err('這組太容易被猜到，請換一組。');if(p===cur)return err('請換一組和目前不同的密碼。');
    try{await re();await u.updatePassword(p)}catch(x){return err(say(x,fresh1()?'這條連結已經失效，請管理員重發。':'目前的密碼不正確。'))}
    LSS('kit-new',null);LASTP=p;await setPin(u.uid,p);remember(PF.acct,p);if(o.back)toast('密碼已變更。');await after()}}
let hold=false;
AUTH.onAuthStateChanged(u=>{if(hold)return;if(LINK){const L=LINK;LINK=null;return byLink(u,L[1],L[2])}if(!u){if(!dead)login();return}if(U&&U.uid===u.uid)return;
  open_(u)});
/* 還在登入狀態、只是連不上網路：連上後自動進入，不用再輸入密碼 */
const again=()=>{const u=AUTH.currentUser;if(u&&!U&&!PF&&!hold&&!dead&&!checking&&!$('lb').disabled)open_(u)};addEventListener('online',again);
/* ---------- 開啟：先用裝置上的資料，再到背景核對 ---------- */
const maxDays=p=>Math.min(7,Math.max(1,+p?.suite?.days||7));
const fresh=p=>p&&Date.now()-p.at<maxDays(p)*DAY&&p.at<Date.now()+6e4;
async function open_(u){U=u;const p=await kget('prof:'+u.uid);
  if(fresh(p)){await openNS(p.ns);PF=p;enter();check(u,true)}else await check(u,false)}
async function check(u,bg){if(checking)return checking;checking=(async()=>{try{
    const ad=isAdmin(u),rest=Promise.all([DB.get('settings/app'),DB.get('settings/suite'),PKG.list()]);rest.catch(()=>{});const me=ad?{name:'管理員',active:true}:await DB.get('users/'+u.uid);
    if(U!==u&&U?.uid!==u.uid)return;
    if(!me||me.active!==true){const ns=me?nsOf(me):PF?.ns;if(me?.wipe&&ns)await doWipe(ns,me.wipe);await kdel('prof:'+u.uid);LSS('kit-pin',null);U=null;await AUTH.signOut();return login('這個帳號目前不能使用，請聯絡管理員。')}
    const[app,su,tl]=await rest,ns=ad?'admin':nsOf(me);if(me.wipe&&await doWipe(ns,me.wipe)){NS='';for(const i in ST)delete ST[i];leave()}
    if(NS!==ns)await openNS(ns);
    const old=PF,p={uid:u.uid,ns,at:Date.now(),admin:ad,name:me.name,title:me.title||'',acct:me.acct||'',only:me.tools||'',rate:app?.rate||0,rnote:app?.note||'',pver:app?.ver||0,suite:su||{},tools:tl||[]};
    PF=p;await kset('prof:'+u.uid,p);look();
    if(!old)enter();else if(sig(old)!==sig(p)){for(const i in W)W[i].stale=true;for(const i in W)if(i!==view)drop(i);if(!allowed((p.tools).find(t=>t.id===view)||{on:'off'})&&view&&view!=='set')go('');else if(!view)home();rail()}
    if(!ad&&!checked)DB.touch(u.uid).catch(()=>{});checked=Date.now();await sync()}
  catch(e){if(e.message==='denied'){U=null;await AUTH.signOut();return login('這個帳號目前不能使用，請聯絡管理員。')}
    if(!bg)login(e.message==='net'?`連不上網路。離線超過 ${maxDays(PF)} 天，需要連網一次，連上後會自動進入。`:'系統忙碌中，請稍後再試。')}
  finally{checking=null}})();return checking}
const nsOf=m=>m.acct+'-'+(m.made||0),sig=p=>JSON.stringify([p.name,p.title,p.only,p.rate,p.rnote,p.pver,p.suite,p.tools]);
async function doWipe(ns,at){const s=await kget(ns+'|since');if(!s||s>at)return false;await wipe(ns);return true}
/* 背景下載有更新的工具 */
async function sync(){const L=tools();for(const t of L){const o=await kget(NS+'|pkg|'+t.id);if(o?.ver!==t.ver)try{await grab(t)}catch(e){}}
  if(L.some(t=>t.needs==='pack')&&(await kget(NS+'|pack'))?.ver!==PF.pver)await grabPack().catch(()=>{});
  for(const k of await kkeys()){const m=/^(.*)\|pkg\|(.+)$/.exec(k);if(m&&m[1]===NS&&!L.some(t=>t.id===m[2]))await kdel(k)}
  warm()}
async function grab(t){const u=await PKG.fetch(t);await put('pkg|'+t.id,u,{ver:t.ver});return{u,ver:t.ver}}
async function grabPack(){const d=await DB.get('data/pack');if(!d)throw Error('nopack');const u=PKG.un64(d.z);await put('pack',u,{ver:PF.pver});return{u,ver:PF.pver}}
/* ---------- 畫面 ---------- */
const SNOW=document.querySelector('.snow').outerHTML;
const festive=()=>suite().look!=='pro';
function look(){const f=festive();LSS('kit-look',f?null:'pro');document.body.classList.toggle('fest',f);document.querySelector('meta[name=theme-color]').content=f?'#8f1730':'#0b1433';document.querySelectorAll('.lg').forEach(e=>e.innerHTML=logo('sm'))}
const logo=c=>/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(suite().logo||'')?`<span class="logo ${c}"><img src="${suite().logo}" alt="公司標誌"></span>`:'';
if(LSG('kit-look')==='pro')document.body.classList.remove('fest');
const BOW='<svg viewBox="0 0 100 70"><path d="M50 22C22-8 0 6 8 26s30 10 42-4zM50 22C78-8 100 6 92 26s-30 10-42-4z" fill="var(--fr)"/><path d="M50 22C36 8 20 8 20 18s18 10 30 4zM50 22C64 8 80 8 80 18s-18 10-30 4z" fill="#0000002e"/><path d="M46 24L26 64l12-4 6 8 8-42zM54 24l20 40-12-4-6 8-8-42z" fill="var(--fr)"/><rect x="40" y="14" width="20" height="18" rx="5" fill="var(--fr)"/><rect x="40" y="14" width="20" height="18" rx="5" fill="#00000024"/></svg>';
function enter(){look();document.querySelectorAll('.sname').forEach(e=>e.textContent=title());document.title=title();rail();only('app');solo();if(!PF.admin&&isFinite(lockMs())&&pinOf()?.uid!==U.uid)return out();const gap=Date.now()-(+LSG('kit-act')||0);go(view||'');if(!PF.admin&&LSG('kit-act')&&gap>lockMs())lock();else beat();
  if(PF.acct&&location.hash!=='#u-'+PF.acct)try{history.replaceState(history.state,'','#u-'+PF.acct)}catch(e){}if(fresh1())hello('pw');
  navigator.storage?.persist?.().catch(()=>{});idle(warm)}
const idle=f=>(window.requestIdleCallback||(g=>setTimeout(g,400)))(f);
const HOME='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/></svg>',GEAR='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/></svg>';
function rail(){$('bh').innerHTML=HOME;const b=(v,i,n,c='')=>`<button class="${c}" data-go="${esc(v)}"${view===v?' aria-current="page"':''}>${i}${esc(n)}</button>`;$('rail').innerHTML=b('',HOME,'首頁')+tools().map(t=>b(t.id,icon(t.icon),t.short||t.name)).join('')+b('set',GEAR,'設定','end')}
function leave(){for(const i in W)drop(i);view='';if(present)setPresent(false);document.body.classList.remove('tool')}
function drop(i){W[i]?.f.remove();W[i]?.port?.close();delete W[i]}
function go(v){if(!v&&W[view]?.stale)drop(view);view=v;const t=v&&v!=='set'&&tools().find(x=>x.id===v);document.body.classList.toggle('tool',!!t);rail();for(const i in W)W[i].f.classList.toggle('on',i===v);if(t){$('bt').textContent=t.name;show(t)}else v==='set'?settings():(view='',home());$('home').scrollTop=0}
const hi=()=>{const h=new Date().getHours();return h<5?'夜深了':h<11?'早安':h<14?'午安':h<18?'下午好':'晚安'};
function home(){if(view)return;const L=tools(),cats=[...new Set(L.map(t=>t.cat||''))],n=L.length;
  const bk=+LSG('kit-bk-'+NS)||0,ins=!INST&&PHONE,dirty=+LSG('kit-dirty-'+NS)||0,old=dirty&&dirty>bk&&Date.now()-(bk||dirty)>14*DAY;
  const h=`<div id="hh">${festive()?SNOW:''}<div>${logo('')}<p class="s">${festive()?'聖誕快樂，新年如意':esc(title())}</p><h1><span>${hi()}，</span><span>${esc(PF.name+PF.title)}</span></h1></div><button data-go="set">${GEAR}設定</button></div><div class="bulbs" aria-hidden="true"></div>`+
   (ins?'<div class="note hot"><p><b>先安裝到這台裝置，再開始建客戶資料。</b>安裝後從桌面圖示打開，全螢幕，沒網路也能用。</p><button class="go" data-a="install">安裝</button></div>':'')+
   (suite().notice?`<div class="note"><p>${esc(suite().notice)}</p></div>`:'')+
   (old?'<div class="note"><p>已經超過 14 天沒有備份客戶資料。資料只在這台裝置上，換手機或遺失時需要備份檔才能救回。</p><button data-a="backup">現在備份</button></div>':'')+
   (n?`<div id="tiles" class="${n>6?'many':'n'+n}">`+L.map(t=>{const c=COLORS[t.color]||COLORS.pale,f=FEST[t.color]||FEST.pale;return`<button class="tile" data-go="${esc(t.id)}" style="--c:${c[0]};--k:${c[1]};--fc:${f[0]};--fk:${f[1]};--fr:${f[2]}"><i class="gift" aria-hidden="true">${BOW}</i><b>${esc(t.name)}</b><span>${esc(t.desc)}</span><em>${esc((t.on==='draft'?'草稿，只有管理員看得到　':'')+(LSG('kit-st-'+NS+'-'+t.id)||(t.needs==='pack'&&PF.rate?`宣告利率 ${PF.rate}%${PF.rnote?'，'+PF.rnote:''}`:'')))}</em>${icon(t.icon)}</button>`}).join('')+'</div>':'<p id="none">目前沒有可以使用的工具，請聯絡管理員。</p>')+
   '<p id="ft" class="s">個人業務輔助工具，並非保險公司官方系統。實際內容以保險公司正式文件與保單條款為準。</p>';if($('home').h!==h||!$('hh')){$('home').innerHTML=h;$('home').h=h}} // 內容沒變就不重畫，免得手指按下時按鈕被換掉
document.addEventListener('click',e=>{const b=e.target.closest('[data-go],[data-a]');if(!b)return;if('go'in b.dataset)go(b.dataset.go);else ACT[b.dataset.a]()});
$('bh').onclick=()=>go('');
/* ---------- 執行工具 ---------- */
async function load(id){if(!ST[id]){let o=null;o=await take('data|'+id);ST[id]=o?JSON.parse(td.decode(o.u)):{}}return ST[id]}
function persist(id){const q=SAVE[id]=SAVE[id]||{};q.want=true;if(q.run||dead)return;q.run=(async()=>{try{while(q.want){q.want=false;const ns=NS;await put('data|'+id,te.encode(JSON.stringify(ST[id])),{},ns);if(!+LSG('kit-dirty-'+ns)||+LSG('kit-dirty-'+ns)<=(+LSG('kit-bk-'+ns)||0))LSS('kit-dirty-'+ns,String(Date.now()))}}catch(e){toast('這次的修改沒有存成功，請確認裝置還有空間。')}finally{q.run=null}})()}
const info=()=>({present,theme:festive()?'festive':'pro',rate:PF.rate,rateNote:PF.rnote,agent:PF.admin?'':PF.name,suite:title()});
async function build(t){if(W[t.id])return W[t.id].p;const w=W[t.id]={f:document.createElement('iframe')};w.f.title=t.name;w.f.src='runner.html';if(view===t.id)w.f.className='on';
  w.p=(async()=>{const[pk,st,dt]=await Promise.all([take('pkg|'+t.id).then(o=>o||grab(t)),load(t.id),t.needs==='pack'?take('pack').then(o=>o||grabPack()):null]);
    const html=assemble(await PKG.gunzip(pk.u),{store:st,info:info(),data:dt?{pack:await PKG.gunzip(dt.u)}:{}});if(W[t.id]!==w)return;
    await new Promise(y=>{w.f.onload=y;$('frames').append(w.f)});w.ready=new Promise(y=>w.ok=y);w.f.contentWindow.postMessage({html,name:t.name},location.origin);await Promise.race([w.ready,new Promise(y=>setTimeout(y,8000))])})();
  w.p.catch(()=>{if(W[t.id]===w)drop(t.id)});return w.p}
async function show(t){let m=$('frames').querySelector('.wait');if(!m){m=document.createElement('p');m.className='wait';$('frames').prepend(m)}m.textContent='';const s=setTimeout(()=>m.textContent='正在打開…',250);
  try{await build(t);clearTimeout(s);m.textContent='';W[t.id]?.port?.postMessage({t:'present',v:present});for(const i in W)W[i].f.classList.toggle('on',i===view)}catch(e){clearTimeout(s);m.textContent=e.message==='net'?'這個工具還沒下載到這台裝置，請連上網路後再打開一次。':'這個工具暫時打不開，請稍後再試。';const b=document.createElement('button');b.textContent='再試一次';b.onclick=()=>show(t);m.append(b)}}
function warm(){if(!PF||locked)return;(async()=>{for(const t of tools().slice(0,3))if(!W[t.id]&&await kget(NS+'|pkg|'+t.id)&&(t.needs!=='pack'||await kget(NS+'|pack')))await build(t).catch(()=>{})})()}
addEventListener('message',e=>{if(e.origin!==location.origin||e.data!=='kit'||!e.ports[0])return;const id=Object.keys(W).find(i=>W[i].f.contentWindow===e.source);if(!id||W[id].port)return;const w=W[id],p=w.port=e.ports[0];p.onmessage=m=>on(id,w,p,m.data||{})});
async function on(id,w,p,d){if(dead||!PF||W[id]!==w)return;const S=ST[id],re=(ok,v)=>p.postMessage({n:d.n,ok,v});
  switch(d.t){
   case'ready':w.ok?.();break;
   case'act':if(!locked)beat();break;
   case'hasback':w.back=true;break;
   case'back':backR?.(d.v===true);break;
   case'set':if(typeof d.k==='string'&&typeof d.v==='string'){S[d.k]=d.v;persist(id)}break;
   case'del':delete S[d.k];persist(id);break;
   case'clear':for(const k in S)delete S[k];persist(id);break;
   case'status':LSS('kit-st-'+NS+'-'+id,d.v?String(d.v).slice(0,60):null);if(!view)home();break;
   case'toast':toast(String(d.v).slice(0,120));break;
   case'open':if(view===id&&/^https:\/\//.test(d.v))window.open(d.v,'_blank','noopener,noreferrer');break;
   case'copy':if(view!==id)return re(false);try{await navigator.clipboard.writeText(d.v);re(true)}catch(x){re(false)}break;
   case'file':if(view!==id||!(d.data instanceof Blob))return re(false);file(String(d.name).replace(/[\\/:*?"<>|]/g,'').slice(0,80),d.data);re(true);break}}
/* ---------- 檔案：報告直接預覽列印，其他檔案可傳送或下載 ---------- */
async function file(name,b){if(/\.html?$/i.test(name))return preview(name.replace(/\.html?$/i,''),await b.text());const f=new File([b],name,{type:b.type});let sh=false;try{sh=!!navigator.canShare?.({files:[f]})}catch(e){}
  dlg(`<h2>檔案做好了</h2><p>${esc(name)}</p><div class="row">${sh?'<button type="button" class="go" id="f1">傳到 LINE 或其他 APP</button>':''}<button type="button" id="f2">下載到這台裝置</button><button>關閉</button></div>`);
  if(sh)$('f1').onclick=()=>navigator.share({files:[f]}).then(()=>$('dg').close()).catch(()=>{});$('f2').onclick=()=>{save(f);$('dg').close()}}
function save(f){const u=URL.createObjectURL(f),a=document.createElement('a');a.href=u;a.download=f.name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),6e4)}
function preview(t,h){const d=new DOMParser().parseFromString(h,'text/html');d.querySelectorAll('script,iframe,object,embed,link,meta,base,form,button').forEach(x=>x.remove());d.querySelectorAll('*').forEach(x=>[...x.attributes].forEach(a=>{if(/^on/i.test(a.name)||/^\s*javascript:/i.test(a.value))x.removeAttribute(a.name)}));
  const css=[...d.querySelectorAll('style')].map(s=>{const c=s.textContent;s.remove();return c}).join('\n'),pg=(css.match(/@page\s*{[^}]*}/g)||[]).join('');let ps=$('pgs');if(!ps){ps=document.createElement('style');ps.id='pgs';document.head.append(ps)}ps.textContent=pg;
  const c=$('pvc'),r=c.shadowRoot||c.attachShadow({mode:'open'}),st=document.createElement('style');st.textContent=css;r.replaceChildren(st,...[...d.body.childNodes].map(n=>document.importNode(n,true)));$('pvt').textContent=t;$('pv').hidden=false;$('pv').scrollTop=0;$('pvx').focus()}
/* 手機的返回鍵：先關掉視窗，再退一頁，最後回首頁，不會直接跳出 APP */
const ov=()=>!$('pv').hidden||$('dg').open||!$('hi').hidden,arm=()=>{if(PF&&(view||ov())&&history.state?.k!==1)try{history.pushState({k:1},'')}catch(e){}};
document.addEventListener('click',()=>setTimeout(arm,0));
const askBack=()=>new Promise(y=>{const w=W[view];if(!w?.port||!w.back)return y(false);backR=y;w.port.postMessage({t:'back'});setTimeout(()=>y(false),400)});let backR=null;
addEventListener('popstate',async()=>{if(!PF||locked||dead)return;if(!$('pv').hidden)$('pvx').click();else if($('dg').open)$('dg').close();else if(!$('hi').hidden)$('hx')?.click();else if(view&&view!=='set'){if(!await askBack()&&!present)go('')}else if(view)go('');arm()});
$('pvx').onclick=()=>{$('pv').hidden=true;$('pvc').shadowRoot.replaceChildren()};
$('pvp').onclick=()=>{const o=document.title;document.title=$('pvt').textContent;const back=()=>{document.title=o;removeEventListener('afterprint',back)};addEventListener('afterprint',back);print();setTimeout(back,3000)};
function dlg(h){$('df').innerHTML=h;if(!$('dg').open)$('dg').showModal()}
/* ---------- 客戶模式：只留工具畫面，藏起其他客戶和內部資訊，螢幕不熄滅 ---------- */
async function setPresent(v){present=v;document.body.classList.toggle('present',v);$('cn').textContent=PF?(PF.admin?title():`${PF.name}${PF.title}　為您說明`):'';for(const i in W)W[i].port?.postMessage({t:'present',v});
  try{if(v){if(!IOS&&!INST)await document.documentElement.requestFullscreen?.()}else if(document.fullscreenElement)await document.exitFullscreen()}catch(e){}awake()}
async function awake(){try{if(present&&!document.hidden){if(!wl||wl.released)wl=await navigator.wakeLock?.request('screen')}else{wl?.release();wl=null}}catch(e){}}
$('bp').onclick=()=>setPresent(true);$('cx').onclick=()=>setPresent(false);
/* ---------- 閒置鎖定 ---------- */
const lockMs=()=>(+suite().idle||Infinity)*6e4,beat=()=>{lastAct=Date.now();LSS('kit-act',String(lastAct))};
function lock(){if(locked||!PF||PF.admin||!pinOf())return;locked=true;$('app').inert=true;$('pv').hidden=true;if($('dg').open)$('dg').close();$('lock').hidden=false;$('app').style.visibility='hidden';$('kn').textContent=PF.name+PF.title;$('kp').value='';$('kp').n=0;$('ke').textContent='';$('kp').focus()}
function unlock(){locked=false;$('app').inert=false;$('app').style.visibility='';$('lock').hidden=true;beat();idle(warm)}
filled($('kp'),()=>$('kf').requestSubmit());
$('kf').onsubmit=async e=>{e.preventDefault();const p=half($('kp').value);if(p.length<6||$('kp').disabled)return;const o=pinOf();if(!o)return out();$('kp').disabled=true;const ok=await hash(p,PKG.un64(o.s))===o.h;$('kp').disabled=false;if(ok){LSS('kit-pin',JSON.stringify({...o,bad:0}));return unlock()}
  o.bad++;LSS('kit-pin',JSON.stringify(o));$('kp').value='';$('kp').n=0;$('kp').focus();if(o.bad>=5){await out();$('lmsg').textContent='輸入錯誤太多次，請連網重新登入。';return}$('ke').textContent=`密碼不正確，還可以試 ${5-o.bad} 次。`};
$('ko').onclick=()=>out();
async function out(){const a=PF?.acct,u=U;await Promise.all(Object.values(SAVE).map(q=>q.run));locked=false;$('app').inert=false;$('app').style.visibility='';$('lock').hidden=true;LSS('kit-pin',null);LSS('kit-act',null);LASTP='';if(u)await kdel('prof:'+u.uid).catch(()=>{});for(const i in ST)delete ST[i];NS='';KEY=null;checked=0;U=null;hold=true;tried=true;await navigator.credentials?.preventSilentAccess?.().catch(()=>{});await AUTH.signOut().catch(()=>{});hold=false;login('',a)}
['pointerdown','keydown'].forEach(k=>addEventListener(k,()=>{if(PF&&!locked)beat()},{passive:true,capture:true}));
setInterval(()=>{if(PF&&!locked&&!present&&Date.now()-lastAct>lockMs())lock()},15000);
document.addEventListener('visibilitychange',()=>{if(document.hidden)return;awake();again();if(PF&&!locked&&Date.now()-lastAct>lockMs())lock();if(U&&PF&&Date.now()-checked>18e5)check(U,true)});
addEventListener('online',()=>{if(U&&PF)check(U,true)});
/* ---------- 同一台裝置只讓一個視窗寫入 ---------- */
let soloed=false;function solo(){if(soloed||!navigator.locks)return;soloed=true;navigator.locks.request('kit-suite',{steal:true},()=>new Promise(()=>{})).catch(()=>{dead=true;for(const i in W)drop(i);only('other')})}
$('ob').onclick=()=>location.reload();
/* ---------- 設定 ---------- */
function settings(){$('home').innerHTML=`<div class="set"><h1>設定</h1>
 <section><h2>${esc(PF.name+PF.title)}</h2><p class="s">${PF.admin?'管理員':'帳號 '+esc(PF.acct)}，工具最後更新：${new Date(PF.at).toLocaleString('zh-TW',{dateStyle:'medium',timeStyle:'short',hour12:false})}</p><div class="row"><button data-a="refresh">檢查更新</button>${PF.admin?'<button data-a="admin">管理後台</button>':isFinite(lockMs())?'<button data-a="lock">立即鎖定</button>':''}<button data-a="out">登出</button></div></section>
 ${INST?'':'<section><h2>安裝到這台裝置</h2><p>手機、平板、筆電和桌機都可以裝，之後從圖示打開，沒網路也能用。</p><div class="row"><button class="go" data-a="install">看安裝方法</button></div></section>'}
 ${PF.admin?'':`<section><h2>登入方式</h2><p>登入一次後，打開就直接進入。</p><div class="row"><button data-a="pw">變更密碼</button>${canFace?`<button data-a="face">${LSG('kit-pk')?'重新開啟':'開啟'}${IOS?' ':''}${FACE}</button>`:''}</div></section>`}
 <section><h2>備份與換裝置</h2><p>客戶資料加密後只存在這台裝置，不會上傳，管理員也看不到。要搬到另一台裝置時，在這裡做備份檔，再到新裝置還原。</p><div class="row"><button data-a="backup">備份客戶資料</button><button data-a="restore">從備份檔還原</button></div></section>
 <section><h2>清除這台裝置的資料</h2><p>只清除這個帳號在這台裝置上的客戶資料，清除後無法復原。</p><div class="row"><button class="bad" data-a="erase">清除資料</button></div></section></div>`}
const GUIDE={ios:['用 Safari 打開這個網址。如果在 LINE 裡面，先選「用預設瀏覽器開啟」。','按「分享」圖示，方框加向上箭頭。','往下滑，選「加入主畫面」，再按「加入」。','從桌面圖示打開，按「用 Face ID 進入」，或輸入一次密碼。'],and:['用 Chrome 打開這個網址。如果在 LINE 裡面，先從選單選「用預設瀏覽器開啟」。','按右上角的三個點。','選「加到主畫面」或「安裝應用程式」，再按「安裝」。'],pc:['用 Chrome 或 Edge 打開這個網址。','按網址列右邊的「安裝」圖示。','安裝後會有獨立視窗，也可以釘選到工作列。','Mac 的 Safari：選「檔案」，再選「加入 Dock」。']};
const seed=()=>crypto.getRandomValues(new Uint8Array(16)),bkey=async(p,s)=>crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:s,iterations:310000},await crypto.subtle.importKey('raw',te.encode(p),'PBKDF2',false,['deriveKey']),{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
const today=()=>{const d=new Date;return d.getFullYear()+String(d.getMonth()+1).padStart(2,'0')+String(d.getDate()).padStart(2,'0')};
async function allData(){const o={};for(const k of await kkeys()){const m=/^(.*)\|data\|(.+)$/.exec(k);if(m&&m[1]===NS)o[m[2]]={...await load(m[2])}}return o}
const ACT={
 admin(){location.href='../office/'},pw(){hello('pw',{back:1})},face(){hello(LASTP?'face':'ask',{back:1})},lock,out,
 async refresh(){toast('檢查中…');checked=Date.now();const b=PF.at;await check(U,true);if(PF){toast(PF.at>b?'已經是最新版本。':'連不上網路，請稍後再試。');if(view==='set')settings()}},
 async install(){if(IP){const p=IP;IP=null;return p.prompt()}const k=IOS?'ios':PHONE?'and':'pc';dlg(`<h2>安裝到這台裝置</h2><ol>${GUIDE[k].map(x=>`<li>${x}</li>`).join('')}</ol><button class="go">知道了</button>`)},
 async backup(){dlg('<h2>備份客戶資料</h2><p>設定一組備份密碼。還原時要輸入，忘記就打不開。</p><label for="b1">備份密碼（至少 8 個字）</label><input id="b1" type="password" autocomplete="new-password"><label for="b2">再輸入一次</label><input id="b2" type="password" autocomplete="new-password"><p class="err" id="be"></p><div class="row"><button type="button" class="go" id="bg">做備份檔</button><button>取消</button></div>');
   $('bg').onclick=async()=>{const p=$('b1').value;if(p.length<8)return $('be').textContent='密碼至少 8 個字。';if(p!==$('b2').value)return $('be').textContent='兩次輸入的密碼不一樣。';$('bg').disabled=true;
     const s=seed(),iv=crypto.getRandomValues(new Uint8Array(12)),ct=await crypto.subtle.encrypt({name:'AES-GCM',iv},await bkey(p,s),await PKG.gzip(JSON.stringify({v:1,at:Date.now(),data:await allData()})));
     LSS('kit-bk-'+NS,String(Date.now()));if(!view)home();file(`工具箱備份_${today()}.kitbak`,new Blob([JSON.stringify({kit:1,s:PKG.b64(s),iv:PKG.b64(iv),ct:PKG.b64(new Uint8Array(ct))})],{type:'application/octet-stream'}))}},
 async restore(){dlg('<h2>從備份檔還原</h2><p>還原後，這台裝置上這個帳號的現有資料會被備份檔的內容取代。</p><label for="r1">備份檔</label><input id="r1" type="file"><label for="r2">備份密碼</label><input id="r2" type="password" autocomplete="off"><p class="err" id="re"></p><div class="row"><button type="button" class="go" id="rg">還原</button><button>取消</button></div>');
   $('rg').onclick=async()=>{const f=$('r1').files[0];if(!f)return $('re').textContent='請選擇備份檔。';$('rg').disabled=true;try{const o=JSON.parse(await f.text()),j=JSON.parse(await PKG.gunzip(new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:PKG.un64(o.iv)},await bkey($('r2').value,PKG.un64(o.s)),PKG.un64(o.ct)))));
       for(const i in W)drop(i);for(const i in j.data){const m={};for(const k in j.data[i])if(typeof j.data[i][k]==='string')m[k]=j.data[i][k];ST[i]=m;await put('data|'+i,te.encode(JSON.stringify(m)))}LSS('kit-bk-'+NS,String(Date.now()));$('dg').close();toast('還原完成。');idle(warm)}
     catch(e){$('re').textContent='打不開這個備份檔，請確認檔案和密碼。';$('rg').disabled=false}}},
 erase(){dlg('<h2>清除這台裝置的資料</h2><p>這個帳號在這台裝置上的所有客戶資料都會刪除，無法復原。建議先備份。</p><label for="e1">請輸入「清除」確認</label><input id="e1" autocomplete="off"><div class="row"><button type="button" class="bad" id="eg" disabled>確定清除</button><button>取消</button></div>');$('e1').oninput=()=>$('eg').disabled=$('e1').value.trim()!=='清除';
   $('eg').onclick=async()=>{for(const i in W)drop(i);for(const i in ST){if(SAVE[i]?.run)await SAVE[i].run;delete ST[i]}for(const k of await kkeys())if(String(k).startsWith(NS+'|data|'))await kdel(k);for(const t of tools())LSS('kit-st-'+NS+'-'+t.id,null);LSS('kit-dirty-'+NS,null);$('dg').close();toast('已清除這台裝置的客戶資料。');idle(warm)}}
};
$('li').onclick=()=>ACT.install();
}
/* 停在登入頁時有新版，就直接換成新版 */
if(navigator.serviceWorker?.controller)navigator.serviceWorker.addEventListener('controllerchange',()=>{if(!$('login').hidden&&!$('lp').value&&!$('lb').disabled)location.reload()});
