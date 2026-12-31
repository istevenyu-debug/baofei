// 舊版已停用：清掉裝置上的舊檔案，並移除自己
addEventListener('install',()=>skipWaiting());
addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('baofei-')).map(x=>caches.delete(x)))).then(()=>registration.unregister()).then(()=>clients.matchAll({type:'window',includeUncontrolled:true})).then(l=>Promise.all(l.filter(c=>/\/(index\.html|admin\.html)?$/.test(new URL(c.url).pathname)&&new URL('./',c.url).pathname===new URL('./',location).pathname).map(c=>c.navigate(c.url).catch(()=>{}))))));
