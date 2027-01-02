{
  const $ = id => document.getElementById(id);
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem('walk.' + k)) ?? d; } catch { return d; } };
  const store = (k, v) => { try { v === null ? localStorage.removeItem('walk.' + k) : localStorage.setItem('walk.' + k, JSON.stringify(v)); return true; } catch { return false; } };

  let walks = load('list', []), me = load('me', { height: 168, weight: 65 });
  let w = null, paused = false, watchId = null, wake = null, ticker = null, awakeFail = false, shown = null;

  // ---------- 格式 ----------
  const km = m => (m / 1000).toFixed(2);
  const clock = ms => { const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, p = n => String(n).padStart(2, '0'); return h ? `${h}:${p(m)}:${p(s % 60)}` : `${m}:${p(s % 60)}`; };
  const speed = x => { const v = Core.speed(x); return v === null ? '–' : v.toFixed(1); };
  const day = t => new Date(t).toLocaleString('zh-TW', { month: 'long', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false });
  const stepLabel = x => x.sensor ? '步數' : '步數（距離推算）';

  // ---------- 地圖 ----------
  const map = L.map('map', { zoomControl: true }).setView([23.8, 121], 7);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(map);
  const layer = L.layerGroup().addTo(map);
  const color = () => getComputedStyle($('end')).backgroundColor;
  let line = null, dot = null, follow = true;
  map.on('dragstart', () => { follow = false; setTimeout(() => follow = true, 15000); });
  new ResizeObserver(() => map.invalidateSize({ pan: false })).observe($('map'));
  const solid = () => ({ color: color(), weight: 6, lineCap: 'round', lineJoin: 'round' });
  function addPoint(p, prev) {
    const ll = [p[0], p[1]];
    if (p[3] === 2 && prev) L.polyline([[prev[0], prev[1]], ll], { ...solid(), weight: 4, dashArray: '2 10' }).addTo(layer);
    if (p[3] || !line) line = L.polyline([ll], solid()).addTo(layer); else line.addLatLng(ll);
  }
  function draw(x, fit) {
    layer.clearLayers(); line = dot = null;
    x.pts.forEach((p, i) => addPoint(p, x.pts[i - 1]));
    if (!x.pts.length) return;
    const a = x.pts[0], z = x.pts[x.pts.length - 1];
    L.circleMarker([a[0], a[1]], { radius: 7, color: color(), weight: 4, fillColor: '#fff', fillOpacity: 1 }).addTo(layer);
    if (fit) {
      L.circleMarker([z[0], z[1]], { radius: 8, color: '#fff', weight: 3, fillColor: color(), fillOpacity: 1 }).addTo(layer);
      map.invalidateSize({ pan: false });
      map.fitBounds(L.latLngBounds(x.pts.map(p => [p[0], p[1]])), { padding: [36, 36], maxZoom: 17, animate: false });
    }
  }
  function here(lat, lng) {
    if (!dot) { dot = L.circleMarker([lat, lng], { radius: 9, color: '#fff', weight: 3, fillColor: color(), fillOpacity: 1 }).addTo(layer); map.setView([lat, lng], 17, { animate: false }); }
    dot.setLatLng([lat, lng]).bringToFront();
    if (follow) map.panTo([lat, lng], { animate: false });
  }

  // ---------- 畫面 ----------
  const show = v => { for (const s of document.querySelectorAll('#panel>section')) s.hidden = s.id !== 'v-' + v; $('panel').scrollTop = 0; };
  function status(t, warn) { $('status').hidden = !t; $('status').className = warn ? 'warn' : ''; $('status').firstElementChild.textContent = t || ''; }
  function home() {
    shown = null; show('home'); status(''); layer.clearLayers(); line = dot = null;
    $('past').hidden = !walks.length;
    $('list').replaceChildren(...walks.map(x => {
      const li = document.createElement('li'), b = document.createElement('button'), s = document.createElement('span'), k = document.createElement('b');
      s.textContent = day(x.start); k.textContent = km(x.dist) + ' 公里'; b.append(s, k); b.onclick = () => detail(x); li.append(b); return li;
    }));
    if (walks[0]) draw(walks[0], true);
  }
  function tick() {
    if (!w) return;
    const now = Date.now(), ms = Core.elapsed(w, now);
    $('km').textContent = $('l-km').textContent = km(w.dist);
    $('time').textContent = clock(ms);
    $('steps').textContent = Core.steps(w).toLocaleString();
    $('steplabel').textContent = stepLabel(w);
    $('pace').textContent = speed(w);
    $('kcal').textContent = Math.round(Core.kcal(w));
    $('l-sub').textContent = `公里　${clock(ms)}　${Core.steps(w).toLocaleString()} 步`;
    if (now - w.saved > 5000) save();
  }
  function save() { if (w) { w.saved = Date.now(); if (!store('now', { w, paused })) status('手機儲存空間不足，請先不要關閉頁面', true); } }
  function ask(q, sub, yes, no, alt) {
    $('q').textContent = q; $('qs').textContent = sub; $('yes').textContent = yes; $('no').textContent = no; $('alt').textContent = alt || ''; $('alt').hidden = !alt;
    return new Promise(r => {
      const d = $('dlg'); d.showModal();
      for (const k of ['yes', 'no', 'alt']) $(k).onclick = () => { d.onclose = null; d.close(); r(k); };
      d.onclose = () => r('no');
    });
  }
  function detail(x) {
    shown = x; show('detail'); status('');
    $('d-title').textContent = day(x.start); $('d-km').textContent = km(x.dist); $('d-time').textContent = clock(x.active);
    $('d-steplabel').textContent = stepLabel(x); $('d-steps').textContent = Core.steps(x).toLocaleString();
    $('d-pace').textContent = speed(x); $('d-moving').textContent = `其中走路 ${clock(Core.moving(x))}，平均時速只算走路的時間。`; $('d-kcal').textContent = Math.round(Core.kcal(x));
    $('d-gap').hidden = !x.pts.some(p => p[3] === 2);
    $('d-splits').hidden = !x.splits.length;
    $('d-splits').innerHTML = '<tr><th>分段</th><th>用時</th></tr>' + x.splits.map((t, i) => `<tr><td>第 ${i + 1} 公里</td><td>${clock(t - (x.splits[i - 1] || 0))}</td></tr>`).join('');
    draw(x, true);
  }

  // ---------- 感測器 ----------
  const step = Core.stepper(n => { if (w && !paused) { w.sensed += n; } });
  function onMotion(e) {
    const a = e.accelerationIncludingGravity;
    if (!w || paused || !a || a.x === null) return;
    // 感測器晚到時，先前的路段用距離補上步數
    if (!w.sensor) { w.gapSteps = Math.round(w.dist / Core.stride(w.height)); w.sensor = true; }
    step(a.x, a.y, a.z, performance.now());
  }
  // iPhone 規定要在按下按鈕的當下詢問，所以一定要由點擊事件直接呼叫
  function askMotion() {
    const M = window.DeviceMotionEvent; if (!M) return;
    removeEventListener('devicemotion', onMotion);
    const on = () => addEventListener('devicemotion', onMotion);
    if (M.requestPermission) M.requestPermission().then(r => { if (r === 'granted') on(); }).catch(() => {}); else on();
  }
  async function keepAwake() {
    if (!w || paused || document.hidden || (wake && !wake.released)) return;
    try { const k = await navigator.wakeLock.request('screen'); if (!w || paused) k.release(); else { wake = k; awakeFail = false; } }
    catch { awakeFail = true; }
  }
  function onFix(p) {
    if (!w || paused) return;
    const now = Date.now(), c = p.coords, n = w.pts.length;
    const r = Core.addFix(w, c.latitude, c.longitude, c.accuracy, now);
    if (w.pts.length > n) addPoint(w.pts[n], w.pts[n - 1]);
    if (c.accuracy < 200) here(c.latitude, c.longitude);
    if (r === 'weak') status(c.accuracy > 500 ? '只拿到大概位置，請在定位權限開啟「精確位置」' : `定位訊號弱（誤差約 ${Math.round(c.accuracy)} 公尺），暫不計入`, true);
    else if (r === 'jump') status('移動太快，這段不算步行', true);
    else if (awakeFail) status('記錄中，但無法保持螢幕亮著。請把「自動鎖定」調長並關閉低耗電模式', true);
    else status(w.pts.length < 2 ? '已定位，可以開始走了' : now - w.pts[w.pts.length - 1][2] > 20000 ? '停下中，不影響平均時速' : '記錄中');
    tick();
  }
  function onFixError(e) {
    if (!w) return;
    status(e.code === 1 ? '沒有定位權限。請到 iPhone 設定 → 隱私權與安全性 → 定位服務 → Safari 網站，改成「使用 App 期間」' : '暫時收不到定位，走到空曠處會恢復', true);
  }
  function sense() {
    if (watchId !== null) navigator.geolocation.clearWatch(watchId);
    watchId = navigator.geolocation.watchPosition(onFix, onFixError, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
    clearInterval(ticker); ticker = setInterval(tick, 1000);
    keepAwake();
  }
  function rest() {
    if (watchId !== null) navigator.geolocation.clearWatch(watchId);
    watchId = null; clearInterval(ticker); wake?.release().catch(() => {}); wake = null;
  }

  // ---------- 流程 ----------
  $('start').onclick = () => {
    askMotion();
    if (!navigator.geolocation) return status('這個瀏覽器不支援定位，請用 Safari 開啟', true);
    w = Core.newWalk(Date.now(), me.height, me.weight); paused = false; follow = true;
    layer.clearLayers(); line = dot = null; $('pause').textContent = '暫停';
    show('live'); status('正在定位…'); sense(); save(); tick();
  };
  $('pause').onclick = () => {
    const now = Date.now();
    if (paused) { askMotion(); paused = false; w.since = now; w.cut = true; status('正在定位…'); sense(); }
    else { w.active = Core.elapsed(w, now); w.since = 0; paused = true; rest(); status('已暫停'); }
    $('pause').textContent = paused ? '繼續' : '暫停'; save(); tick();
  };
  function finish(at) {
    w.active = Core.elapsed(w, at); w.since = 0; w.end = at; rest();
    const x = w; for (const k of ['cut', 'hidden', 'bad', 'saved', 'since']) delete x[k];
    walks.unshift(x);
    if (store('list', walks)) { store('now', null); w = null; detail(x); }
    else { w = null; detail(x); status('儲存空間不足，這趟沒有存進清單，請先匯出 GPX', true); }
  }
  function discard() { rest(); w = null; store('now', null); home(); }
  $('end').onclick = async () => {
    const at = Date.now(), r = await ask('要結束散步嗎？', `目前走了 ${km(w.dist)} 公里。`, '結束並儲存', '還要繼續走', '不儲存，直接捨棄');
    if (r === 'yes') finish(at); else if (r === 'alt') discard();
  };
  $('backgo').onclick = () => {
    askMotion(); show('live'); follow = true; w.hidden = true; draw(w); $('pause').textContent = paused ? '繼續' : '暫停';
    if (paused) status('已暫停'); else { status('正在定位…'); sense(); }
    tick();
  };
  $('backend').onclick = () => finish(w.saved);
  $('done').onclick = home;
  $('del').onclick = async () => {
    if (await ask('刪除這趟紀錄？', '刪除後無法復原。', '刪除', '保留') !== 'yes') return;
    walks = walks.filter(x => x !== shown); store('list', walks); home();
  };
  $('share').onclick = async () => {
    const d = new Date(shown.start), name = `walk-${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}.gpx`;
    const f = new File([Core.gpx(shown, day(shown.start))], name, { type: 'application/gpx+xml' });
    if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  };
  $('openset').onclick = () => { $('height').value = me.height; $('weight').value = me.weight; show('set'); };
  $('setdone').onclick = () => {
    const h = +$('height').value, k = +$('weight').value;
    if (!(h >= 100 && h <= 220 && k >= 25 && k <= 200)) return status('請輸入 100–220 公分、25–200 公斤', true);
    me = { height: h, weight: k }; store('me', me); home();
  };

  // 小版面：只留里程和時間，地圖變大
  function mini(on) { $('v-live').classList.toggle('mini', on); $('shrink').textContent = on ? '展開' : '縮小版面'; $('shrink').setAttribute('aria-expanded', !on); }
  $('shrink').onclick = () => mini(!$('v-live').classList.contains('mini'));

  // 口袋模式：全黑畫面擋住誤觸，長按解鎖
  let hold;
  $('pocket').onclick = () => { tick(); $('lock').hidden = false; };
  $('lock').onpointerdown = () => { clearTimeout(hold); hold = setTimeout(() => $('lock').hidden = true, 1500); };
  for (const e of ['pointerup', 'pointercancel', 'pointerleave']) $('lock').addEventListener(e, () => clearTimeout(hold));
  $('lock').oncontextmenu = e => e.preventDefault();

  document.addEventListener('visibilitychange', () => {
    if (!w || paused || watchId === null) return;
    if (document.hidden) { w.hidden = true; save(); }
    else { status('剛才有中斷，正在重新定位…', true); sense(); tick(); }
  });
  addEventListener('pagehide', () => { if (w && watchId !== null) save(); });

  // ---------- 開啟 ----------
  const old = load('now', null);
  if (old?.w) {
    w = old.w; paused = old.paused; draw(w, true); show('back');
    $('backinfo').textContent = `${day(w.start)} 出發，已記錄 ${km(w.dist)} 公里。`;
  } else home();
}
