/* 中繼頁：把工具放進隔離的框架，並轉交通訊用的連接埠 */
let box=null;
addEventListener('message',e=>{
  if(e.source===parent&&e.origin===location.origin&&e.data&&typeof e.data.html==='string'&&!box){
    box=document.createElement('iframe');box.setAttribute('sandbox','allow-scripts allow-modals allow-forms');box.title=e.data.name||'工具';box.srcdoc=e.data.html;document.body.append(box)}
  else if(box&&e.source===box.contentWindow&&e.data==='kit'&&e.ports[0])parent.postMessage('kit',location.origin,[e.ports[0]]);
});
