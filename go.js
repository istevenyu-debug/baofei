/* 舊網址的入口：清掉裝置上的舊版程式和費率，再進工具箱 */
(async()=>{try{localStorage.removeItem('baofei-pack')}catch(e){}
  const clean=async()=>{for(const k of await caches.keys())if(k.startsWith('baofei-'))await caches.delete(k);const r=await navigator.serviceWorker?.getRegistration('./');if(r&&new URL(r.scope).pathname===new URL('./',location).pathname)await r.unregister();for(const k of await caches.keys())if(k.startsWith('baofei-'))await caches.delete(k)};
  await Promise.race([clean().catch(()=>{}),new Promise(r=>setTimeout(r,3000))]);
  location.replace(/admin\.html$/.test(location.pathname)?'office/':'app/'+(/^#u-[a-z0-9]{2,20}$/.test(location.hash)?location.hash:''))})();
