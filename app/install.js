/* 安裝：iPhone 用目前網址當圖示連結，才會記得帳號；其他裝置用 manifest */
const UA=navigator.userAgent,IOS=/iPhone|iPad|iPod/.test(UA)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1),PHONE=IOS||/Android/i.test(UA),INST=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
let IP=null;
if(!IOS){const l=document.createElement('link');l.rel='manifest';l.href='manifest.webmanifest';document.head.append(l)}
addEventListener('beforeinstallprompt',e=>{e.preventDefault();IP=e;dispatchEvent(new Event('canins'))});
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});

/* 清掉舊版試算頁留在這台裝置上的程式和費率 */
try{localStorage.removeItem('baofei-pack')}catch(e){}
try{caches.keys().then(k=>k.filter(x=>x.startsWith('baofei-')).forEach(x=>caches.delete(x))).catch(()=>{})}catch(e){}
