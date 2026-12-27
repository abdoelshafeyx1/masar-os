// الحركة والمؤثرات: كلها تحترم إعداد «هادئ» وإعداد تقليل الحركة في الجهاز
import { state } from './state.js';

const mq = matchMedia('(prefers-reduced-motion: reduce)');
export const full = () => !mq.matches && state.prefs?.fx !== 'calm';

/* ---------- شرارات الإنجاز ---------- */
let cv = null, parts = [], raf = 0, last = 0;
function layer() {
  if (cv) return cv;
  cv = document.createElement('canvas');
  cv.className = 'fx-layer'; cv.setAttribute('aria-hidden', 'true');
  document.body.appendChild(cv);
  return cv;
}
function step(now) {
  const c = cv.getContext('2d'), dt = Math.min(0.04, (now - last) / 1000 || 0.016); last = now;
  c.clearRect(0, 0, cv.width, cv.height);
  c.globalCompositeOperation = document.documentElement.dataset.theme === 'dark' ? 'lighter' : 'source-over';
  parts = parts.filter((p) => (p.t += dt) < p.life);
  for (const p of parts) {
    p.vy += 260 * dt; p.vx *= 0.985; p.x += p.vx * dt; p.y += p.vy * dt;
    const k = 1 - p.t / p.life;
    c.strokeStyle = p.color; c.globalAlpha = k; c.lineWidth = p.r * k * p.d; c.lineCap = 'round';
    c.beginPath(); c.moveTo(p.x * p.d, p.y * p.d); c.lineTo((p.x - p.vx * 0.035) * p.d, (p.y - p.vy * 0.035) * p.d); c.stroke();
  }
  c.globalAlpha = 1;
  if (parts.length) raf = requestAnimationFrame(step); else { raf = 0; c.clearRect(0, 0, cv.width, cv.height); }
}
export function burst(x, y, n = 26, power = 1) {
  if (!full()) return;
  layer();
  const d = Math.min(2, devicePixelRatio || 1);
  if (!raf) { cv.width = innerWidth * d; cv.height = innerHeight * d; }
  const cs = getComputedStyle(document.documentElement), cols = ['--c-amber', '--accent', '--c-rose', '--c-violet'].map((v) => cs.getPropertyValue(v).trim());
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.random() * 0.4, v = (110 + Math.random() * 190) * power;
    parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, r: 2 + Math.random() * 2.5, t: 0, life: 0.55 + Math.random() * 0.45, color: cols[i % cols.length], d });
  }
  if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); }
}

/* ---------- دخول الصفحة: عدّادات + تدرّج للخرائط والأعمدة ---------- */
const AR = '٠١٢٣٤٥٦٧٨٩';
const toEn = (s) => s.replace(/[٠-٩]/g, (d) => AR.indexOf(d));
export function enter(view) {
  if (!full()) return;
  view.querySelectorAll('.stat-v.num, .ring-num').forEach((el) => {
    const node = el.firstChild;
    if (!node || node.nodeType !== 3) return;
    const orig = node.nodeValue, m = /^([٠-٩0-9]{1,6})([٪%]?)$/.exec(orig.trim());
    if (!m) return;
    const to = +toEn(m[1]), arabic = /[٠-٩]/.test(m[1]);
    if (to < 2) return;
    const t0 = performance.now();
    const tick = (now) => {
      if (!el.isConnected) return;
      const k = Math.min(1, (now - t0) / 700), v = String(Math.round(to * (1 - (1 - k) ** 3)));
      node.nodeValue = k === 1 ? orig : (arabic ? v.replace(/\d/g, (d) => AR[d]) : v) + m[2];
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  view.querySelectorAll('.heat').forEach((g) => [...g.children].forEach((c, i) => c.style.setProperty('--i', Math.floor(i / 7) + (i % 7) * 0.6)));
  view.querySelectorAll('.rv-bars').forEach((g) => [...g.children].forEach((c, i) => c.style.setProperty('--i', i)));
}

/* ---------- انتقالات ---------- */
const canVT = () => full() && typeof document.startViewTransition === 'function' && !document.hidden;
export function pageSwap(dir, fn) {
  if (!canVT()) return fn();
  const el = document.documentElement;
  el.dataset.vt = dir >= 0 ? 'next' : 'prev';
  const t = document.startViewTransition(fn);
  t.ready.catch(() => {});
  t.finished.finally(() => { if (el.dataset.vt !== 'theme') delete el.dataset.vt; }).catch(() => {});
}
let px = 0, py = 0;
addEventListener('pointerdown', (e) => { px = e.clientX; py = e.clientY; }, true);
export function themeSwap(fn) {
  if (!canVT()) return fn();
  const el = document.documentElement;
  el.dataset.vt = 'theme';
  const x = px || innerWidth / 2, y = py || 0, r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const t = document.startViewTransition(fn);
  t.ready.then(() => el.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] }, { duration: 620, easing: 'cubic-bezier(.5,0,.2,1)', pseudoElement: '::view-transition-new(root)' })).catch(() => {});
  t.finished.finally(() => { delete el.dataset.vt; }).catch(() => {});
}

export function install() {
  // أي علامة «تم» تطلق شرارات من مكانها
  document.addEventListener('click', (e) => {
    const b = e.target.closest?.('.check, .dayb');
    if (!b || b.getAttribute('aria-pressed') !== 'false') return;
    const r = b.getBoundingClientRect();
    burst(r.left + r.width / 2, r.top + r.height / 2, 24);
  }, true);
}
