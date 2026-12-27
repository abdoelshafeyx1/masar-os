// المجرة: كل مشاريعك وأهدافك وملاحظاتك ومهامك كخريطة ثلاثية الأبعاد مترابطة
import { h, icon, clear, input, badge } from '../core/ui.js';
import { state, find } from '../core/state.js';
import { full } from '../core/fx.js';
import { progress, num, relDay } from '../core/domain.js';
import { goalProgress } from '../core/goalops.js';
import { linksOf, byTitle, excerpt } from '../core/noteops.js';
import { topicProgress } from '../core/studyops.js';
import { streak } from '../core/habitops.js';

const COL = { teal: '#4FE0C8', amber: '#FFC24D', blue: '#6FA8FF', rose: '#FF7C9C', violet: '#B79BFF', slate: '#A9B6DA' };
const KINDS = { project: ['المشاريع', '#FFC24D'], goal: ['الأهداف', '#FF7C9C'], task: ['المهام', '#6FA8FF'], habit: ['العادات', '#4FE0C8'], note: ['الملاحظات', '#B79BFF'], subject: ['المواد', '#FF9D5C'] };
const ui = { off: new Set(), sel: null, q: '', yaw: 0.5, pitch: 0.32, zoom: 1 };
const saved = new Map();                 // مواضع العقد بين مرات الفتح
let sim = null;

function graph() {
  const N = [], E = [], ix = new Map();
  const add = (kind, item, label, r, color) => { const id = kind + item.id; const n = { id, kind, item, label: label || 'بدون عنوان', r, color, deg: 0 }; ix.set(id, n); N.push(n); return n; };
  const link = (a, b) => { const x = ix.get(a), y = ix.get(b); if (x && y && x !== y) { E.push([x, y]); x.deg++; y.deg++; } };
  const on = (k) => !ui.off.has(k);
  if (on('project')) state.projects.filter((p) => p.status !== 'dropped').forEach((p) => add('project', p, p.name, 13 + Math.min(9, (p.steps || []).length), COL[p.color] || COL.amber));
  if (on('goal')) state.goals.forEach((g) => add('goal', g, g.title, 14, COL[g.color] || COL.rose));
  if (on('habit')) state.habits.filter((x) => !x.archived).forEach((x) => add('habit', x, x.name, 7 + Math.min(6, streak(x) / 3), COL[x.color] || COL.teal));
  if (on('subject')) state.subjects.forEach((s) => add('subject', s, s.name, 13, COL[s.color] || '#FF9D5C'));
  if (on('note')) state.notes.slice(0, 160).forEach((n) => add('note', n, n.title, 7, COL.violet));
  if (on('task')) state.tasks.filter((t) => !t.done).slice(0, 120).forEach((t) => add('task', t, t.text, t.priority === 'high' ? 6.5 : 4.8, t.projectId ? COL[find('projects', t.projectId)?.color] || COL.blue : COL.blue));
  state.tasks.forEach((t) => t.projectId && link('task' + t.id, 'project' + t.projectId));
  state.notes.forEach((n) => { if (n.projectId) link('note' + n.id, 'project' + n.projectId); linksOf(n).forEach((t) => { const b = byTitle(t); if (b) link('note' + n.id, 'note' + b.id); }); });
  state.goals.forEach((g) => (g.krs || []).forEach((k) => k.refId && link('goal' + g.id, k.type + k.refId)));
  N.forEach((n, i) => {
    const s = saved.get(n.id);
    if (s) Object.assign(n, s); else { const a = i * 2.4, y = 1 - (2 * (i + 0.5)) / N.length, q = Math.sqrt(1 - y * y), R = 210; n.x = Math.cos(a) * q * R; n.y = y * R * 0.7; n.z = Math.sin(a) * q * R; }
    n.vx = n.vy = n.vz = 0;
  });
  const nb = new Map(N.map((n) => [n, new Set([n])])); E.forEach(([a, b]) => { nb.get(a).add(b); nb.get(b).add(a); });
  return { N, E, nb };
}
function relax({ N, E }, k) {
  for (let i = 0; i < N.length; i++) for (let j = i + 1; j < N.length; j++) {
    const a = N[i], b = N[j]; let dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z; const d2 = dx * dx + dy * dy + dz * dz + 40, f = Math.min(9, ((a.r + b.r) * 190) / d2) * k / Math.sqrt(d2);
    dx *= f; dy *= f; dz *= f; a.vx += dx; a.vy += dy; a.vz += dz; b.vx -= dx; b.vy -= dy; b.vz -= dz;
  }
  E.forEach(([a, b]) => { const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d = Math.hypot(dx, dy, dz) || 1, f = ((d - 48 - a.r - b.r) / d) * 0.06 * k; a.vx += dx * f; a.vy += dy * f; a.vz += dz * f; b.vx -= dx * f; b.vy -= dy * f; b.vz -= dz * f; });
  N.forEach((n) => { n.vx = (n.vx - n.x * 0.006 * k) * 0.82; n.vy = (n.vy - n.y * 0.009 * k) * 0.82; n.vz = (n.vz - n.z * 0.014 * k) * 0.82; n.x += n.vx; n.y += n.vy; n.z += n.vz; });
}
const sprites = new Map();
function sprite(color) {
  if (sprites.has(color)) return sprites.get(color);
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), q = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  q.addColorStop(0, '#fff'); q.addColorStop(0.09, '#fff'); q.addColorStop(0.17, color); q.addColorStop(0.3, color + '55'); q.addColorStop(0.6, color + '12'); q.addColorStop(1, color + '00');
  g.fillStyle = q; g.fillRect(0, 0, 128, 128); sprites.set(color, c); return c;
}

function openItem(n) {
  const go = (r) => { location.hash = '#/' + r; }, it = n.item;
  if (n.kind === 'note') return import('./notes.js').then((m) => m.openNote(it.id));
  if (n.kind === 'task') return import('./tasks.js').then((m) => m.taskDrawer(it));
  if (n.kind === 'goal') return import('./goals.js').then((m) => m.goalDrawer(it));
  if (n.kind === 'habit') return import('./habits.js').then((m) => m.habitDrawer(it));
  if (n.kind === 'subject') return import('./study.js').then((m) => m.subjectDrawer(it));
  return go('projects');
}
function detail(n) {
  const it = n.item;
  if (n.kind === 'project') { const p = progress(it); return p.total ? `${num(p.pct)}٪ من الخطوات خلصت` : 'من غير خطوات لسه'; }
  if (n.kind === 'goal') return `${num(Math.round(goalProgress(it) * 100))}٪ من الهدف`;
  if (n.kind === 'task') return it.due ? `الموعد: ${relDay(it.due)}` : 'من غير موعد';
  if (n.kind === 'habit') return `${num(streak(it))} يوم متتالي`;
  if (n.kind === 'subject') return `${num(Math.round(topicProgress(it) * 100))}٪ من المنهج`;
  return excerpt(it, 110) || 'ملاحظة فاضية';
}

export function destroy() { if (!sim) return; cancelAnimationFrame(sim.raf); sim.dead = true; sim.g.N.forEach((n) => saved.set(n.id, { x: n.x, y: n.y, z: n.z })); sim.off(); sim = null; }

export function render(view) {
  destroy();
  const g = graph(), cv = h('canvas', { class: 'gx-canvas', tabindex: '0', role: 'img', 'aria-label': `خريطة فيها ${g.N.length} عنصر و${g.E.length} رابط. استخدم البحث للوصول لأي عنصر.` });
  const panel = h('div', { class: 'gx-panel', 'aria-live': 'polite' }), hits = h('div', { class: 'gx-hits' });
  const q = input({ type: 'search', placeholder: 'دوّر على أي حاجة…', 'aria-label': 'بحث في المجرة', value: ui.q });
  const s = (sim = { g, raf: 0, sel: g.N.find((n) => n.id === ui.sel) || null, hover: null, T: 0, heat: 1, cx: 0, cy: 0, cz: 0, last: performance.now() });
  const reduce = !full();
  for (let i = 0; i < (saved.size ? 30 : 170); i++) relax(g, 1);
  if (!reduce) s.intro = saved.size ? 1 : 0; else s.intro = 1;

  const paintPanel = () => {
    clear(panel); const n = s.sel; panel.classList.toggle('open', !!n); if (!n) return;
    const near = [...g.nb.get(n)].filter((x) => x !== n);
    panel.append(h('div', { class: 'row between', style: { flexWrap: 'nowrap' } }, h('span', { class: 'gx-kind', style: { '--k': n.color } }, KINDS[n.kind][0]), h('button', { class: 'icon-btn sm', type: 'button', 'aria-label': 'إغلاق التفاصيل', onClick: () => pick(null) }, icon('x', 16))),
      h('h2', null, `${n.item.emoji ? n.item.emoji + ' ' : ''}${n.label}`), h('p', { class: 'muted' }, detail(n)),
      h('button', { class: 'btn btn-primary btn-sm', type: 'button', onClick: () => openItem(n) }, n.kind === 'project' ? 'افتح المشاريع' : 'افتح'));
    if (near.length) panel.append(h('div', { class: 'gx-near' }, h('span', { class: 'muted small' }, `مرتبط بـ ${num(near.length)}`), near.slice(0, 8).map((x) => h('button', { type: 'button', style: { '--k': x.color }, onClick: () => pick(x) }, x.label))));
  };
  const pick = (n) => { s.sel = n; ui.sel = n?.id || null; paintPanel(); if (reduce) draw(0); };
  const paintHits = () => { clear(hits); const k = ui.q.trim().toLowerCase(); if (!k) return; const f = g.N.filter((n) => n.label.toLowerCase().includes(k)).slice(0, 7); f.forEach((n) => hits.appendChild(h('button', { type: 'button', style: { '--k': n.color }, onClick: () => { ui.q = q.value = ''; clear(hits); pick(n); } }, n.label))); if (!f.length) hits.appendChild(h('span', { class: 'muted small' }, 'مفيش عنصر بالاسم ده.')); };
  q.addEventListener('input', () => { ui.q = q.value; paintHits(); if (reduce) draw(0); });
  q.addEventListener('keydown', (e) => { if (e.key === 'Enter') hits.querySelector('button')?.click(); });

  const filters = h('div', { class: 'gx-filters', role: 'group', 'aria-label': 'أنواع العناصر' }, Object.entries(KINDS).map(([k, [l, c]]) =>
    h('button', { type: 'button', 'aria-pressed': String(!ui.off.has(k)), style: { '--k': c }, onClick: () => { ui.off.has(k) ? ui.off.delete(k) : ui.off.add(k); clear(view); render(view); } }, l)));
  view.appendChild(h('section', { class: 'gx', 'aria-label': 'المجرة' }, cv,
    h('header', { class: 'gx-head' }, h('h1', null, 'المجرة'), h('p', null, g.N.length ? 'كل حاجة بتشتغل عليها واللي بيربطها. لف بالسحب، وقرّب بالعجلة.' : 'أضف مشروع أو ملاحظة وهتظهر هنا كنجمة.'), h('div', { class: 'gx-search' }, q, hits)), panel, filters));
  paintPanel(); paintHits();

  const c = cv.getContext('2d'); let W = 0, H = 0, D = 1;
  const bgStars = Array.from({ length: 260 }, () => { const a = Math.random() * 6.283, y = Math.random() * 2 - 1, r = Math.sqrt(1 - y * y); return [Math.cos(a) * r, y, Math.sin(a) * r, 0.4 + Math.random() * 1.2]; });
  const size = () => { const r = cv.getBoundingClientRect(); D = Math.min(1.75, devicePixelRatio || 1); W = r.width; H = r.height; cv.width = W * D; cv.height = H * D; if (reduce) draw(0); };

  function draw(dt) {
    if (!W) return;
    s.T += dt; s.intro = Math.min(1, s.intro + dt / 1.6); const io = 1 - (1 - s.intro) ** 3;
    if (!drag && !s.sel && dt) ui.yaw += dt * 0.05;
    const t = s.sel, e = dt ? Math.min(1, dt * 4) : 1; s.cx += ((t?.x || 0) - s.cx) * e; s.cy += ((t?.y || 0) - s.cy) * e; s.cz += ((t?.z || 0) - s.cz) * e;
    const ext = Math.max(150, ...g.N.map((n) => Math.hypot(n.x, n.y, n.z))), F = 1000, base = Math.min(W * 0.78, H * 1.15) / (ext * 2.25) * ui.zoom * (t ? 1.45 : 1);
    const cyw = Math.cos(ui.yaw), syw = Math.sin(ui.yaw), cp = Math.cos(ui.pitch), sp = Math.sin(ui.pitch);
    const rot = (x, y, z) => { const X = x * cyw - z * syw, Z = x * syw + z * cyw; return [X, y * cp - Z * sp, y * sp + Z * cp]; };
    c.setTransform(D, 0, 0, D, 0, 0); c.globalCompositeOperation = 'source-over';
    const bg = c.createRadialGradient(W * 0.5, H * 0.46, 0, W * 0.5, H * 0.5, Math.max(W, H) * 0.75); bg.addColorStop(0, '#1C2168'); bg.addColorStop(0.45, '#0F1344'); bg.addColorStop(1, '#060822'); c.fillStyle = bg; c.fillRect(0, 0, W, H);
    c.fillStyle = '#DDE2FF'; for (const [x, y, z, r] of bgStars) { const [X, Y, Z] = rot(x, y, z); if (Z > -0.1) { c.globalAlpha = 0.18 + 0.5 * Z; c.fillRect(W / 2 + X * W * 0.8, H / 2 + Y * H * 0.9, r, r); } }
    c.globalAlpha = 1;
    s.ox = (s.ox ?? 0.45) + ((t ? 0.58 : 0.45) - (s.ox ?? 0.45)) * e; const ox = W * (W < 700 ? 0.5 : s.ox), oy = H * (W < 700 ? 0.54 : 0.48), key = ui.q.trim().toLowerCase(), focus = s.hover || s.sel, near = focus ? g.nb.get(focus) : null;
    g.N.forEach((n) => { const [X, Y, Z] = rot((n.x - s.cx) * io, (n.y - s.cy) * io, (n.z - s.cz) * io), k = F / (F + Z * base); n.sx = ox + X * base * k; n.sy = oy + Y * base * k; n.k = k; n.Z = Z; n.sr = Math.max(2, Math.min(30, n.r * k * Math.max(0.55, Math.min(1.15, base)))); n.a = (near ? (near.has(n) ? 1 : 0.16) : key ? (n.label.toLowerCase().includes(key) ? 1 : 0.13) : Math.max(0.35, Math.min(1, 0.95 - Z / (ext * 3)))); });
    c.globalCompositeOperation = 'lighter';
    g.E.forEach(([a, b], i) => {
      const al = Math.min(a.a, b.a) * (near && near.has(a) && near.has(b) ? 0.85 : 0.42), gr = c.createLinearGradient(a.sx, a.sy, b.sx, b.sy); gr.addColorStop(0, a.color); gr.addColorStop(1, b.color);
      const mx = (a.sx + b.sx) / 2 + (b.sy - a.sy) * 0.12, my = (a.sy + b.sy) / 2 - (b.sx - a.sx) * 0.12;
      c.globalAlpha = al; c.strokeStyle = gr; c.lineWidth = near && near.has(a) && near.has(b) ? 1.8 : 1.1; c.beginPath(); c.moveTo(a.sx, a.sy); c.quadraticCurveTo(mx, my, b.sx, b.sy); c.stroke();
      if (!reduce) { const u = (s.T * 0.22 + i * 0.37) % 1, v = 1 - u, x = v * v * a.sx + 2 * v * u * mx + u * u * b.sx, y = v * v * a.sy + 2 * v * u * my + u * u * b.sy; c.globalAlpha = Math.min(1, al * 1.8); c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, 1.5, 0, 7); c.fill(); }
    });
    const order = [...g.N].sort((a, b) => b.Z - a.Z);
    order.forEach((n) => { const R = n.sr * (n === focus ? 5.6 : 4.6) * (1 + 0.04 * Math.sin(s.T * 1.6 + n.r * 3)); c.globalAlpha = n.a; c.drawImage(sprite(n.color), n.sx - R, n.sy - R, R * 2, R * 2); });
    c.globalCompositeOperation = 'source-over';
    // حلقات التقدم حول المشاريع والأهداف والمواد
    order.forEach((n) => { const p = n.kind === 'project' ? progress(n.item).pct / 100 : n.kind === 'goal' ? goalProgress(n.item) : n.kind === 'subject' ? topicProgress(n.item) : null; if (p == null) return; const R = n.sr * 1.85; c.globalAlpha = n.a * 0.28; c.strokeStyle = '#fff'; c.lineWidth = 1.4; c.beginPath(); c.arc(n.sx, n.sy, R, 0, 6.284); c.stroke(); if (p > 0) { c.globalAlpha = n.a; c.strokeStyle = n.color; c.lineWidth = 2.6; c.lineCap = 'round'; c.beginPath(); c.arc(n.sx, n.sy, R, -1.571, -1.571 + 6.283 * Math.min(1, p) * io); c.stroke(); } });
    // أسماء بدون تراكب: الأهم أولاً
    const boxes = []; c.textAlign = 'center'; c.textBaseline = 'top'; c.direction = 'rtl';
    [...g.N].sort((a, b) => (b === focus) - (a === focus) || (near ? near.has(b) - near.has(a) : 0) || b.r - a.r).forEach((n) => {
      const minor = n.kind === 'task' || n.kind === 'note' || n.kind === 'habit'; if (n.a < 0.3 || (minor && !near && !key && ui.zoom < 1.05 && W < 700)) return;
      const fs = n === focus ? 16 : minor ? 12 : 14, tx = n.label.length > 28 ? n.label.slice(0, 27) + '…' : n.label; c.font = `${minor && n !== focus ? 400 : 600} ${fs}px Alexandria, sans-serif`;
      const w = c.measureText(tx).width, x = n.sx, y = n.sy + n.sr * (minor ? 1.1 : 2.1) + 3, b = [x - w / 2 - 5, y - 2, x + w / 2 + 5, y + fs + 5];
      if (boxes.some((o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1])) return; boxes.push(b);
      c.globalAlpha = Math.min(1, n.a * (minor ? 0.85 : 1)) * io; c.shadowColor = '#060822'; c.shadowBlur = 6; c.fillStyle = minor && n !== focus ? '#CDD3F7' : '#fff'; c.fillText(tx, x, y); c.shadowBlur = 0;
    });
    c.globalAlpha = 1;
  }

  /* التفاعل */
  let drag = null, moved = 0; const pts = new Map(); let pinch = 0;
  const at = (e) => { const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; let best = null, bd = 1e9; g.N.forEach((n) => { const d = Math.hypot(n.sx - x, n.sy - y); if (d < Math.max(16, n.sr * 2) && d < bd) { bd = d; best = n; } }); return best; };
  cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); drag = [e.clientX, e.clientY]; moved = 0; });
  cv.addEventListener('pointermove', (e) => {
    if (pts.has(e.pointerId)) pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) ui.zoom = Math.max(0.5, Math.min(3.2, ui.zoom * d / pinch)); pinch = d; moved = 99; if (reduce) draw(0); return; }
    if (drag) { const dx = e.clientX - drag[0], dy = e.clientY - drag[1]; moved += Math.abs(dx) + Math.abs(dy); ui.yaw -= dx * 0.006; ui.pitch = Math.max(-1.3, Math.min(1.3, ui.pitch + dy * 0.005)); drag = [e.clientX, e.clientY]; if (reduce) draw(0); return; }
    const n = at(e); if (n !== s.hover) { s.hover = n; cv.style.cursor = n ? 'pointer' : 'grab'; if (reduce) draw(0); }
  });
  const up = (e) => { pts.delete(e.pointerId); if (pts.size < 2) pinch = 0; if (drag && moved < 6 && e.type === 'pointerup') pick(at(e)); drag = null; };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('pointerleave', () => { s.hover = null; });
  cv.addEventListener('wheel', (e) => { e.preventDefault(); ui.zoom = Math.max(0.5, Math.min(3.2, ui.zoom * Math.exp(-e.deltaY * 0.0012))); if (reduce) draw(0); }, { passive: false });
  cv.addEventListener('keydown', (e) => { const m = { ArrowLeft: [0.15, 0], ArrowRight: [-0.15, 0], ArrowUp: [0, -0.1], ArrowDown: [0, 0.1] }[e.key]; if (m) { e.preventDefault(); ui.yaw += m[0]; ui.pitch += m[1]; } else if (e.key === '+' || e.key === '=') ui.zoom = Math.min(3.2, ui.zoom * 1.15); else if (e.key === '-') ui.zoom = Math.max(0.5, ui.zoom / 1.15); else if (e.key === 'Escape') pick(null); else return; if (reduce) draw(0); });
  const ro = new ResizeObserver(size); ro.observe(cv);
  const loop = (now) => { if (s.dead) return; const dt = (now - s.last) / 1000; if (dt > 0.021) { s.last = now; if (!document.hidden) { if (s.heat > 0.02) { relax(g, s.heat * 0.5); s.heat *= 0.97; } draw(Math.min(0.06, dt)); } } s.raf = requestAnimationFrame(loop); };
  s.off = () => ro.disconnect();
  if (!reduce) s.raf = requestAnimationFrame(loop);
}
