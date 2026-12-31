// 外殼全部放在裝置上，打開時不等網路；有新版時在背景換好，下次打開生效
const C='kit-78016d1cd9',B=new URL('./',location).pathname,F=['','shell.css','scene.svg','install.js','firebase-auth.js','db.js','shell.js','runner.html','runner.js','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png'].map(x=>B+x);
addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F.map(u=>new Request(u,{cache:'reload'})))).then(()=>skipWaiting())));
addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('kit-')&&x!==C).map(x=>caches.delete(x)))).then(()=>clients.claim())));
addEventListener('fetch',e=>{const u=new URL(e.request.url),k=u.pathname===B+'index.html'?B:u.pathname;if(e.request.method!=='GET'||u.origin!==location.origin||!F.includes(k))return;
e.respondWith(caches.open(C).then(c=>c.match(k)).then(r=>r||fetch(e.request)))});
