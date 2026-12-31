// 改過 app/ 裡的檔案後執行：node app/build.mjs，會更新 sw.js 的版本，裝置才會換新
import fs from 'fs';import {createHash} from 'crypto';
const d=new URL('./',import.meta.url),s=fs.readFileSync(new URL('sw.js',d),'utf8'),h=createHash('sha256');
for(const f of ['index.html','shell.css','scene.svg','install.js','firebase-auth.js','db.js','shell.js','runner.html','runner.js','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png'])h.update(fs.readFileSync(new URL(f,d)));
fs.writeFileSync(new URL('sw.js',d),s.replace(/const C='kit-[^']*'/,`const C='kit-${h.digest('hex').slice(0,10)}'`));
