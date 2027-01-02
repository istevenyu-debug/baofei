// 純計算：距離、定位過濾、計步。不碰畫面，方便測試。
const Core = (() => {
  const MAX_ACC = 35;      // 公尺；誤差更大的定位不採用
  const MAX_SPEED = 4.5;   // 公尺/秒；超過就不是走路
  const rad = d => d * Math.PI / 180;
  function dist(a, b) {
    const s = Math.sin(rad(b[0] - a[0]) / 2) ** 2 +
      Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(rad(b[1] - a[1]) / 2) ** 2;
    return 12742000 * Math.asin(Math.min(1, Math.sqrt(s)));
  }
  const stride = heightCm => heightCm * 0.415 / 100;

  const newWalk = (now, height, weight) => ({
    id: now, start: now, end: 0, height, weight,
    pts: [],        // [緯度, 經度, 時間, 旗標] 旗標：0 相連、1 新的一段、2 中斷後補上的直線
    dist: 0, sensed: 0, gapSteps: 0, sensor: false,
    active: 0, since: now, splits: [],
    cut: true, hidden: false, bad: 0, saved: now
  });
  const elapsed = (w, now) => w.active + (w.since ? now - w.since : 0);
  const steps = w => w.sensor ? w.sensed + w.gapSteps : Math.round(w.dist / stride(w.height));
  const kcal = w => w.dist / 1000 * w.weight * 0.73;

  // 真正在走的時間：停下來的時間不算（移動慢於 0.5 公尺/秒的部分視為停留）
  function moving(w) {
    let ms = 0;
    for (let i = 1; i < w.pts.length; i++) {
      const a = w.pts[i - 1], b = w.pts[i];
      if (b[3] !== 1) ms += Math.min(b[2] - a[2], dist(a, b) / 0.5 * 1000);
    }
    return ms;
  }
  // 平均時速（公里/小時），只看走路的時間，所以停下來時數字不會變
  const speed = w => { const ms = moving(w); return w.dist < 50 || !ms ? null : w.dist / ms * 3600; };

  // 回傳 'weak' | 'still' | 'jump' | 'ok'
  function addFix(w, lat, lng, acc, now) {
    if (!(acc <= MAX_ACC)) return 'weak';
    const p = [+lat.toFixed(6), +lng.toFixed(6), now, 0];
    const last = w.pts[w.pts.length - 1];
    if (!last || w.cut) { p[3] = 1; w.pts.push(p); w.cut = w.hidden = false; w.bad = 0; return 'ok'; }
    const d = dist(last, p), dt = (now - last[2]) / 1000;
    if (d < Math.max(4, acc * 0.6)) { w.bad = 0; w.hidden = false; return 'still'; }
    if (d / Math.max(dt, 1) > MAX_SPEED) {
      if (++w.bad >= 5) { p[3] = 1; w.pts.push(p); w.bad = 0; w.hidden = false; }
      return 'jump';
    }
    w.bad = 0;
    if (w.hidden || (dt > 30 && d > 40)) p[3] = 2;
    if (w.hidden) { w.gapSteps += Math.round(d / stride(w.height)); w.hidden = false; }
    w.pts.push(p);
    w.dist += d;
    while (Math.floor(w.dist / 1000) > w.splits.length) w.splits.push(elapsed(w, now));
    return 'ok';
  }

  // 加速度計步：去掉重力、平滑、抓波峰；連續 6 步規律才開始算，避免拿起手機就加步數
  function stepper(onSteps) {
    let g = 0, s = 0, t0 = 0, armed = true, lastPeak = 0, run = 0, amp = 1.5;
    return (x, y, z, t) => {
      const m = Math.hypot(x, y, z), dt = Math.min(0.1, (t - t0) / 1000);
      if (!t0 || t - t0 > 1000) { g = m; s = 0; run = 0; t0 = t; return; }
      t0 = t;
      g += (m - g) * dt / (1 + dt);
      s += (m - g - s) * dt / (0.06 + dt);
      if (s < 0) armed = true;
      if (armed && s > Math.max(0.55, amp * 0.4) && t - lastPeak > 280) {
        armed = false;
        run = t - lastPeak < 1400 ? run + 1 : 1;
        lastPeak = t;
        if (run === 6) onSteps(6); else if (run > 6) onSteps(1);
      }
      amp = Math.max(s, amp * (1 - dt * 0.5));
    };
  }

  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function gpx(w, name) {
    let out = '', open = false;
    for (const p of w.pts) {
      if (p[3] === 1) { out += (open ? '</trkseg>' : '') + '<trkseg>'; open = true; }
      out += `<trkpt lat="${p[0]}" lon="${p[1]}"><time>${new Date(p[2]).toISOString()}</time></trkpt>`;
    }
    return `<?xml version="1.0" encoding="UTF-8"?><gpx version="1.1" creator="walk" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>${esc(name)}</name>${out}${open ? '</trkseg>' : ''}</trk></gpx>`;
  }
  return { dist, stride, newWalk, elapsed, steps, kcal, moving, speed, addFix, stepper, gpx };
})();
if (typeof module !== 'undefined') module.exports = Core;
