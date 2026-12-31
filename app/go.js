/* 專屬連結的入口：先把裝置上的舊版換成新版，再進工具箱登入 */
(async()=>{const wait=ms=>new Promise(r=>setTimeout(r,ms));
  const fresh=async()=>{if(!('serviceWorker'in navigator))return true;const old=await navigator.serviceWorker.getRegistration('./');if(!old)return true;await old.update();const w=old.installing||old.waiting;
    if(w&&w.state!=='activated')await new Promise((r,x)=>w.addEventListener('statechange',()=>w.state==='activated'?r():w.state==='redundant'&&x()));return true};
  const ok=await Promise.race([fresh().catch(()=>false),wait(10000)]);
  if(!ok&&navigator.onLine)try{for(const k of await caches.keys())if(k.startsWith('kit-'))await caches.delete(k)}catch(e){}
  location.replace('./'+location.hash)})();
