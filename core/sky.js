// المشهد الحي: مسار وسط الكثبان، سماؤه تتبع الوقت الحقيقي، ومحطاته هي مهام اليوم
import { full } from './fx.js';

const K = [ // [الساعة، أعلى، وسط، أفق، الشمس، كثبان بعيدة، كثبان قريبة، الضوء، النجوم]
  [0, '#060A2B', '#131A55', '#2C3283', '#F4F1FF', '#20266B', '#0B0F3A', '#4A55B8', 1],
  [4.6, '#0A0F3A', '#2A2B78', '#6E4C9C', '#F4F1FF', '#372C78', '#151145', '#7F5AA8', 0.8],
  [6.1, '#202C7C', '#A9528F', '#FFAE6B', '#FFE7B5', '#8D4C88', '#3B1F58', '#FF9B6C', 0.12],
  [8, '#2F6FD0', '#86B9EE', '#FFE0B5', '#FFF6DC', '#D8A578', '#A4623E', '#FFD69B', 0],
  [12, '#1F66D2', '#74B2F0', '#D6EAF7', '#FFFDF0', '#E5BC86', '#BB7A44', '#FFE4B0', 0],
  [15.4, '#2C6BC6', '#93B9E0', '#FFDCA0', '#FFF1CC', '#DDA166', '#A55C2E', '#FFCF84', 0],
  [17.1, '#28348F', '#CF5A78', '#FF9F4B', '#FFE0A0', '#A24C64', '#46204A', '#FF8B50', 0.05],
  [18.4, '#111750', '#553889', '#DB6C8A', '#F4F1FF', '#4A2F76', '#1A1347', '#B3628F', 0.5],
  [20, '#060A2B', '#131A55', '#2C3283', '#F4F1FF', '#20266B', '#0B0F3A', '#4A55B8', 1],
  [24, '#060A2B', '#131A55', '#2C3283', '#F4F1FF', '#20266B', '#0B0F3A', '#4A55B8', 1],
];
const rgb = (x) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16));
const lerp = (a, b, t) => a + (b - a) * t;
const mix = (a, b, t) => { const p = rgb(a), q = rgb(b); return '#' + p.map((v, i) => Math.round(lerp(v, q[i], t)).toString(16).padStart(2, '0')).join(''); };
const rgba = (hex, a) => `rgba(${rgb(hex).join(',')},${a})`;
function palette(t) {
  let i = 0; while (i < K.length - 2 && K[i + 1][0] <= t) i++;
  const a = K[i], b = K[i + 1], k = Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0])));
  const c = [1, 2, 3, 4, 5, 6, 7].map((n) => mix(a[n], b[n], k));
  return { top: c[0], mid: c[1], hor: c[2], sun: c[3], far: c[4], near: c[5], lit: c[6], stars: lerp(a[8], b[8], k) };
}
const rnd = (seed) => { let s = seed; return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; };
export const nowHour = () => { const d = new Date(); return d.getHours() + d.getMinutes() / 60; };

export class Sky {
  constructor({ hour = null, stations = [], onLayout = null, crest = 0.66 } = {}) {
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'sky'; this.canvas.setAttribute('aria-hidden', 'true');
    this.hour = hour; this.onLayout = onLayout; this.crest = crest;
    this.st = stations.map((s) => ({ on: s.done ? 1 : 0, to: s.done ? 1 : 0 }));
    this.p = null; this.pTo = 0; this.mx = 0; this.mxTo = 0; this.meteors = []; this.nextMeteor = 4; this.visible = true; this.t = 0;
    const r = rnd(77);
    this.stars = Array.from({ length: 170 }, () => ({ x: r(), y: r() ** 1.4 * 0.72, s: 0.5 + r() * 1.3, f: 0.6 + r() * 2.2, o: r() * 6.3 }));
    this.sand = Array.from({ length: 46 }, () => ({ x: r(), y: 0.55 + r() * 0.4, v: 0.02 + r() * 0.05, s: 0.6 + r() }));
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(this.canvas);
    this.io = new IntersectionObserver((e) => { this.visible = e[e.length - 1].isIntersecting; this.kick(); });
    this.io.observe(this.canvas);
    this.onVis = () => this.kick(); document.addEventListener('visibilitychange', this.onVis);
    this.onMove = (e) => { this.mxTo = e.clientX / innerWidth - 0.5; };
    addEventListener('pointermove', this.onMove, { passive: true });
  }
  destroy() { cancelAnimationFrame(this.raf); this.raf = 0; this.dead = true; this.ro.disconnect(); this.io.disconnect(); document.removeEventListener('visibilitychange', this.onVis); removeEventListener('pointermove', this.onMove); }

  setStations(list) {
    const n = list.length;
    if (this.st.length !== n) this.st = list.map((s, i) => this.st[i] || { on: s.done ? 1 : 0, to: 0 });
    list.forEach((s, i) => { this.st[i].to = s.done ? 1 : 0; });
    const wasAll = this.all; const done = list.filter((s) => s.done).length;
    this.all = n > 0 && done === n;
    if (this.all && wasAll === false) for (let i = 0; i < 7; i++) this.meteor(i * 0.22);
    this.setProgress(n ? (done === n ? 1 : done ? this.stationS(done - 1) : 0.03) : 0.03);
    this.layout();
  }
  setProgress(p) { this.pTo = p; if (this.p == null || !full()) this.p = p; this.kick(); }
  stationS(i) { const n = this.st.length; return n === 1 ? 0.42 : lerp(0.25, 0.83, i / (n - 1)); }

  /* المسار بمنظور: s=0 عند القدمين، s=1 عند الأفق */
  pt(s) {
    const { w, h } = this, e = 1 - (1 - s) ** 1.75, amp = Math.min(w * 0.2, 230);
    const x = lerp(w * 0.74, w * 0.27, e) + Math.sin(s * 7.4 + 0.5) * amp * (1 - e) ** 0.9;
    const y = lerp(h * 1.04, this.groundY(w * 0.27) + 1, e);
    return { x, y, k: (1 - e) };
  }
  groundY(x) { const u = x / this.w; return this.h * (this.crest + 0.035 * Math.sin(u * 4.2 + 0.7) + 0.02 * Math.sin(u * 9 + 2)); }

  resize() {
    const r = this.canvas.getBoundingClientRect(); if (!r.width || !r.height) return;
    const d = Math.min(1.75, devicePixelRatio || 1);
    if (this.w === r.width && this.h === r.height && this.d === d) return;
    this.w = r.width; this.h = r.height; this.d = d;
    this.canvas.width = Math.round(r.width * d); this.canvas.height = Math.round(r.height * d);
    this.key = ''; this.layout(); this.kick(); if (!full()) this.draw(0);
  }
  layout() { if (this.w && this.onLayout) this.onLayout(this.st.map((_, i) => { const q = this.pt(this.stationS(i)); return { x: q.x + this.lampDx(q), y: q.y - this.lampH(q), k: q.k }; })); }
  lampH(q) { return 14 + 62 * q.k; }
  lampDx(q) { return (10 + 34 * q.k); }

  sunPos(t) { // قوس الشمس نهاراً والقمر ليلاً
    const day = t >= 5.6 && t <= 17.6, k = day ? (t - 5.6) / 12 : ((t + 24 - 17.6) % 24) / 12;
    const small = this.w < 700;                 // القوس يفضل بعيد عن سطر التحية
    return { day, x: this.w * (small ? lerp(0.88, 0.12, k) : lerp(0.56, 0.08, k)), y: this.h * (this.crest + 0.05 - Math.sin(k * Math.PI) * (small ? 0.2 : 0.5)) };
  }

  /* الطبقات الثابتة تُرسم مرة وتُعاد كل ما تغيّر الوقت */
  bake(t) {
    const key = t.toFixed(2); if (key === this.key) return;
    this.key = key;
    const { w, h, d } = this, P = this.P = palette(t), S = this.S = this.sunPos(t);
    const mk = () => { const c = document.createElement('canvas'); c.width = Math.round((w + 80) * d); c.height = Math.round(h * d); const g = c.getContext('2d'); g.scale(d, d); return [c, g]; };
    const [bg, b] = mk();
    let g = b.createLinearGradient(0, 0, 0, h * this.crest + 20);
    g.addColorStop(0, P.top); g.addColorStop(0.58, P.mid); g.addColorStop(1, P.hor);
    b.fillStyle = g; b.fillRect(0, 0, w + 80, h);
    const R = Math.max(w, h) * 0.55;
    g = b.createRadialGradient(S.x, S.y, 0, S.x, S.y, R);
    g.addColorStop(0, rgba(P.sun, S.day ? 0.6 : 0.24)); g.addColorStop(0.18, rgba(S.day ? P.hor : P.sun, S.day ? 0.4 : 0.09)); g.addColorStop(1, rgba(P.hor, 0));
    b.fillStyle = g; b.fillRect(0, 0, w + 80, h);
    this.bg = bg;

    const left = S.x < w / 2;
    const dune = (c, cx, base, ww, hh, lit, shade, foot) => {
      const top = base - hh, L = cx - ww, Rr = cx + ww * 0.86;
      const outline = () => { c.beginPath(); c.moveTo(L, base + 4); c.bezierCurveTo(cx - ww * 0.5, base - hh * 0.06, cx - ww * 0.28, top + hh * 0.06, cx, top); c.bezierCurveTo(cx + ww * 0.2, top + hh * 0.22, cx + ww * 0.42, base - hh * 0.12, Rr, base + 4); c.lineTo(Rr, h); c.lineTo(L, h); c.closePath(); };
      const f = (hi, lo) => { const q = c.createLinearGradient(0, top, 0, base + hh * 0.5); q.addColorStop(0, hi); q.addColorStop(1, lo); return q; };
      outline(); c.fillStyle = f(left ? lit : shade, foot); c.fill();
      c.save(); outline(); c.clip();                                           // الوجه المقابل: خط قمة على شكل S
      c.beginPath(); c.moveTo(cx, top - 1);
      c.bezierCurveTo(cx - ww * 0.13, top + hh * 0.32, cx + ww * 0.2, top + hh * 0.5, cx + ww * 0.02, base - hh * 0.06);
      c.bezierCurveTo(cx - ww * 0.06, base + hh * 0.08, cx + ww * 0.1, base + hh * 0.3, cx + ww * 0.2, base + hh * 0.6);
      c.lineTo(Rr + 9, h); c.lineTo(Rr + 9, top - 9); c.closePath();
      c.fillStyle = f(left ? shade : lit, foot); c.fill(); c.restore();
    };
    const [m1, a] = mk(), [m2, e] = mk(), [gr, n] = mk();
    const hz = h * this.crest, W = w + 80, u = Math.max(w, 620);
    const farLit = mix(P.lit, P.hor, 0.5), farSh = mix(P.far, P.hor, 0.42);
    [[0.12, 0.3, 0.17], [0.44, 0.27, 0.12], [0.72, 0.34, 0.2], [0.98, 0.26, 0.13]].forEach(([x, ww, hh]) => dune(a, x * W, hz + 12, ww * u, hh * h, farLit, farSh, mix(P.far, P.hor, 0.3)));
    [[-0.14, 0.42, 0.2], [0.55, 0.32, 0.12], [0.9, 0.36, 0.23]].forEach(([x, ww, hh]) => dune(e, x * W, hz + h * 0.05, ww * u, hh * h, mix(P.lit, P.far, 0.12), mix(P.far, P.near, 0.42), mix(P.far, P.near, 0.3)));
    // الأرض القريبة وتموّجات الرمل
    const ground = () => { n.beginPath(); n.moveTo(0, h); for (let x = 0; x <= W; x += 8) n.lineTo(x, this.groundY(x - 40)); n.lineTo(W, h); n.closePath(); };
    g = n.createLinearGradient(0, hz - 14, 0, h); g.addColorStop(0, mix(P.lit, P.near, 0.3)); g.addColorStop(0.28, mix(P.lit, P.near, 0.68)); g.addColorStop(1, mix(P.near, P.top, 0.3));
    ground(); n.fillStyle = g; n.fill();
    n.save(); ground(); n.clip();
    for (let i = 0; i < 26; i++) {
      const k = i / 26, y0 = lerp(hz + 6, h * 1.05, k ** 1.5);
      n.strokeStyle = i % 2 ? rgba(P.lit, 0.05 + 0.1 * (1 - k)) : rgba(mix(P.near, P.top, 0.5), 0.13); n.lineWidth = 1 + 3.2 * k;
      n.beginPath(); for (let x = -10; x <= W + 10; x += 12) { const y = y0 + Math.sin(x * 0.011 * (1.5 - k) + i * 1.7) * (3 + 11 * k) + Math.sin(x * 0.03 + i) * 2 * k; x < 0 ? n.moveTo(x, y) : n.lineTo(x, y); } n.stroke();
    }
    n.restore();
    this.m1 = m1; this.m2 = m2; this.gr = gr;
  }

  ribbon(c, from, to, scale, style) {
    const L = [], R = [], N = 70;
    for (let i = 0; i <= N; i++) { const s = lerp(from, to, i / N), q = this.pt(s), q2 = this.pt(Math.min(1.001, s + 0.004)), a = Math.atan2(q2.y - q.y, q2.x - q.x) + Math.PI / 2, ww = (1.2 + 30 * q.k ** 1.25) * scale, sq = 0.62; L.push([q.x + Math.cos(a) * ww, q.y + Math.sin(a) * ww * sq]); R.push([q.x - Math.cos(a) * ww, q.y - Math.sin(a) * ww * sq]); }
    c.beginPath(); L.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); R.reverse().forEach(([x, y]) => c.lineTo(x, y)); c.closePath(); c.fillStyle = style; c.fill();
  }
  glow(c, x, y, r, col, a) { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgba(col, a)); g.addColorStop(0.35, rgba(col, a * 0.35)); g.addColorStop(1, rgba(col, 0)); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
  meteor(delay = 0) { this.meteors.push({ t: -delay, x: 0.35 + Math.random() * 0.6, y: Math.random() * 0.25, l: 0.7 + Math.random() * 0.5 }); this.kick(); }

  draw(dt) {
    if (!this.w) return;
    const t = this.hour ?? nowHour(); this.bake(t);
    const { w, h, d, P, S, T = 0 } = this, c = this.canvas.getContext('2d'); this.T = T + dt;
    this.mx += (this.mxTo - this.mx) * Math.min(1, dt * 3);
    if (this.p != null) this.p += (this.pTo - this.p) * Math.min(1, dt * 1.8);
    this.st.forEach((s) => { s.on += (s.to - s.on) * (dt ? Math.min(1, dt * 3) : 1); });
    c.setTransform(d, 0, 0, d, 0, 0);
    const im = (img, f) => c.drawImage(img, -40 - this.mx * f, 0, w + 80, h);
    c.drawImage(this.bg, 0, 0, w + 80, h);
    const night = P.stars;
    if (night > 0.02) for (const s of this.stars) { c.globalAlpha = night * (0.55 + 0.45 * Math.sin(T * s.f + s.o)); c.fillStyle = '#fff'; c.beginPath(); c.arc(s.x * w - this.mx * 6, s.y * h, s.s, 0, 7); c.fill(); }
    c.globalAlpha = 1;
    this.meteors = this.meteors.filter((m) => (m.t += dt) < m.l);
    for (const m of this.meteors) { if (m.t < 0) continue; const k = m.t / m.l, x = (m.x - k * 0.34) * w, y = (m.y + k * 0.24) * h, g = c.createLinearGradient(x, y, x + 110, y - 58); g.addColorStop(0, `rgba(255,250,230,${1 - k})`); g.addColorStop(1, 'rgba(255,250,230,0)'); c.strokeStyle = g; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 110, y - 58); c.stroke(); }
    if (night > 0.6 && (this.nextMeteor -= dt) < 0) { this.nextMeteor = 9 + Math.random() * 14; this.meteor(); }
    const sr = Math.min(38, 20 + w * 0.02), sx = S.x - this.mx * 10;
    if (S.day) { this.glow(c, sx, S.y, sr * (3.4 + 0.15 * Math.sin(T)), P.sun, 0.8); c.fillStyle = P.sun; c.beginPath(); c.arc(sx, S.y, sr, 0, 7); c.fill(); }
    else { this.glow(c, sx, S.y, sr * 3.4, '#C9CEFF', 0.35); c.fillStyle = '#F4F1FF'; c.beginPath(); c.arc(sx, S.y, sr * 0.8, Math.PI * 0.62, Math.PI * 1.88); c.bezierCurveTo(sx - sr * 0.02, S.y - sr * 0.45, sx - sr * 0.42, S.y + sr * 0.22, sx + sr * 0.8 * Math.cos(Math.PI * 0.62), S.y + sr * 0.8 * Math.sin(Math.PI * 0.62)); c.fill(); }
    im(this.m1, 14); im(this.m2, 30);
    // ضباب خفيف بين الطبقات
    const fog = c.createLinearGradient(0, h * (this.crest - 0.12), 0, h * (this.crest + 0.06)); fog.addColorStop(0, rgba(P.hor, 0)); fog.addColorStop(1, rgba(P.hor, 0.34)); c.fillStyle = fog; c.fillRect(0, h * (this.crest - 0.12), w, h * 0.18);
    im(this.gr, 0);
    // المسار
    const lamp = '#FFC45E', dark = Math.max(0.25, night);
    this.ribbon(c, 0, 1, 1.12, rgba(mix(P.near, P.top, 0.4), 0.42));
    this.ribbon(c, 0, 1, 1, rgba(mix(P.lit, '#ffffff', 0.25), 0.34));
    if (this.p > 0.01) {
      c.globalCompositeOperation = 'lighter';
      this.ribbon(c, 0, this.p, 1.7, rgba(lamp, 0.1)); this.ribbon(c, 0, this.p, 0.92, rgba(lamp, 0.24 + 0.2 * dark));
      c.globalCompositeOperation = 'source-over'; this.ribbon(c, 0, this.p, 0.2, rgba('#FFF3D0', 0.9));
      for (let i = 0; i < 3; i++) { const s = ((T * 0.09 + i / 3) % 1) * this.p, q = this.pt(s); this.glow(c, q.x, q.y, 6 + 18 * q.k, '#FFF3D0', 0.7); }
      const q = this.pt(this.p); this.glow(c, q.x, q.y - 4 * q.k, 16 + 44 * q.k, lamp, 0.85); c.fillStyle = '#FFFBEA'; c.beginPath(); c.arc(q.x, q.y - 4 * q.k, 3 + 5 * q.k, 0, 7); c.fill();
    }
    // الفوانيس: الأبعد أولاً
    for (let i = this.st.length - 1; i >= 0; i--) {
      const q = this.pt(this.stationS(i)), on = this.st[i].on, H = this.lampH(q), x = q.x + this.lampDx(q), y = q.y - H, z = 0.45 + 0.75 * q.k, fl = 1 + 0.06 * Math.sin(T * 7 + i * 2) * on;
      if (on > 0.02) { c.save(); c.globalCompositeOperation = 'lighter'; c.translate(x, q.y + 3); c.scale(1, 0.28); this.glow(c, 0, 0, 92 * z, lamp, 0.4 * on * fl); c.restore(); }
      c.strokeStyle = mix(P.near, '#05071c', 0.55); c.lineCap = 'round'; c.lineWidth = 2.6 * z; c.beginPath(); c.moveTo(x, q.y + 3); c.lineTo(x, y + 6 * z); c.stroke();
      const lw = 8.5 * z, lh = 12 * z;
      if (on > 0.02) this.glow(c, x, y, 46 * z * fl, lamp, 0.9 * on);
      c.fillStyle = mix(mix(P.near, '#05071c', 0.5), '#FFE9A8', on); c.beginPath(); c.moveTo(x - lw * 0.6, y - lh * 0.7); c.lineTo(x + lw * 0.6, y - lh * 0.7); c.lineTo(x + lw, y + lh * 0.2); c.lineTo(x + lw * 0.55, y + lh * 0.8); c.lineTo(x - lw * 0.55, y + lh * 0.8); c.lineTo(x - lw, y + lh * 0.2); c.closePath(); c.fill();
      c.strokeStyle = rgba(mix('#C9CEFF', '#8A4B12', on), 0.85); c.lineWidth = 1.3 * z; c.stroke();
      c.beginPath(); c.moveTo(x - lw * 0.6, y - lh * 0.7); c.quadraticCurveTo(x, y - lh * 1.7, x + lw * 0.6, y - lh * 0.7); c.stroke();
    }
    if (night < 0.6) for (const s of this.sand) { s.x -= s.v * dt; if (s.x < -0.02) s.x = 1.02; c.globalAlpha = 0.5 * (1 - night); c.fillStyle = P.lit; c.fillRect(s.x * w, s.y * h + Math.sin(T + s.x * 9) * 4, 4 * s.s, s.s); }
    c.globalAlpha = 1;
  }
  kick() {
    if (this.dead || this.raf) return;
    if (!full()) { this.draw(0); return; }
    if (!this.visible || document.hidden || !this.canvas.isConnected) return;
    this.last = performance.now();
    const loop = (now) => {
      this.raf = 0;
      if (this.dead || !this.visible || document.hidden || !this.canvas.isConnected || !full()) return;
      const dt = (now - this.last) / 1000;
      if (dt > 0.021) { this.last = now; this.draw(Math.min(0.06, dt)); }       // نحو ٤٠ إطار/ث كافية وتوفّر البطارية
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }
}
