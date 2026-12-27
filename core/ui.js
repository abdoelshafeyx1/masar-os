// UI helpers: بناء DOM آمن (بدون innerHTML) + Drawer + Command Palette + Undo Toast
import { PROJECT_COLORS, PROJECT_EMOJIS } from './domain.js';
const SVGNS = 'http://www.w3.org/2000/svg';

const ICONS = {
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z|M12 2v2|M12 20v2|M4.9 4.9l1.4 1.4|M17.7 17.7l1.4 1.4|M2 12h2|M20 12h2|M4.9 19.1l1.4-1.4|M17.7 6.3l1.4-1.4',
  folder: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  inbox: 'M22 12h-6l-2 3h-4l-2-3H2|M5.5 5h13L22 12v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-6z',
  timer: 'M12 9v4l2 2|M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16z|M9 2h6',
  users: 'M17 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2|M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z|M21 21v-2a4 4 0 0 0-3-3.9|M16 3.1a4 4 0 0 1 0 7.8',
  wallet: 'M3 7a2 2 0 0 1 2-2h14v4|M3 7v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2H5a2 2 0 0 1-2-2z|M16 14h2',
  sliders: 'M4 6h10|M18 6h2|M4 12h4|M12 12h8|M4 18h12|M20 18h0|M14 4v4|M8 10v4|M16 16v4',
  plus: 'M12 5v14|M5 12h14',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z|M21 21l-4.3-4.3',
  x: 'M18 6L6 18|M6 6l12 12',
  check: 'M20 6L9 17l-5-5',
  trash: 'M3 6h18|M8 6V4h8v2|M6 6l1 14h10l1-14',
  moon: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z',
  play: 'M6 4l14 8-14 8z',
  pause: 'M7 4h3v16H7z|M14 4h3v16h-3z',
  download: 'M12 3v12|M7 10l5 5 5-5|M4 21h16',
  upload: 'M12 15V3|M7 8l5-5 5 5|M4 21h16',
  print: 'M6 9V3h12v6|M6 18H4v-7h16v7h-2|M8 14h8v7H8z',
  message: 'M21 12a8 8 0 0 1-11.7 7L3 21l2-5.3A8 8 0 1 1 21 12z',
  link: 'M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1|M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1',
  edit: 'M12 20h9|M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z',
  command: 'M7 3a3 3 0 0 0 0 6h10a3 3 0 1 0-3-3v12a3 3 0 1 0 3-3H7a3 3 0 1 0 3 3V6a3 3 0 0 0-3-3z',
  undo: 'M3 7v6h6|M21 17a9 9 0 0 0-15-6.7L3 13',
  file: 'M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z|M14 3v6h6',
  menu: 'M4 6h16|M4 12h16|M4 18h16',
  arrow: 'M19 12H5|M11 6l-6 6 6 6',
  sparkle: 'M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z',
  volume: 'M11 5L6 9H2v6h4l5 4z|M15.5 8.5a5 5 0 0 1 0 7|M18.5 5.5a9 9 0 0 1 0 13',
  mute: 'M11 5L6 9H2v6h4l5 4z|M22 9l-6 6|M16 9l6 6',
  grid: 'M3 3h7v9H3z|M14 3h7v5h-7z|M14 12h7v9h-7z|M3 16h7v5H3z',
  columns: 'M3 4h5v16H3z|M10 4h4v11h-4z|M16 4h5v7h-5z',
  calendar: 'M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z|M16 2v4|M8 2v4|M3 10h18',
  list: 'M8 6h13|M8 12h13|M8 18h13|M3 6h.01|M3 12h.01|M3 18h.01',
  star: 'M12 2l3 7 7 .6-5.3 4.7 1.6 7.2L12 17.8 5.7 21.5l1.6-7.2L2 9.6 9 9z',
  repeat: 'M17 2l4 4-4 4|M3 11V9a3 3 0 0 1 3-3h15|M7 22l-4-4 4-4|M21 13v2a3 3 0 0 1-3 3H3',
  tag: 'M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z|M7.5 7.5h.01',
  layout: 'M3 3h18v18H3z|M3 9h18|M9 21V9',
  chevl: 'M15 18l-6-6 6-6',
  chevr: 'M9 18l6-6-6-6',
  up: 'M12 19V5|M5 12l7-7 7 7',
  down: 'M12 5v14|M19 12l-7 7-7-7',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z|M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  target: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z|M12 18a6 6 0 1 0 0-12 6 6 0 0 0 0 12z|M12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  orbit: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z|M20.5 7.5c1.6 2.8-.9 7-5.6 9.700s-9.800 2.800-11.400 0 .9-7 5.600-9.700 9.800-2.800 11.400 0z|M19 4.500h.01',
  mic: 'M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z|M5 11a7 7 0 0 0 14 0|M12 18v3',
  book: 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20|M4 19.5A2.5 2.5 0 0 0 6.5 22H20V2H6.5A2.5 2.5 0 0 0 4 4.5z',
  flame: 'M12 22a7 7 0 0 0 7-7c0-4-3-6-4-9-2 1-3 3-3 5-2-1-3-3-3-5-3 2-4 6-4 9a7 7 0 0 0 7 7z',
  calc: 'M6 2h12a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z|M8 6h8|M8 11h.01|M12 11h.01|M16 11h.01|M8 15h.01|M12 15h.01|M16 15h.01',
};

export function icon(name, size = 20) {
  const s = document.createElementNS(SVGNS, 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('width', size);
  s.setAttribute('height', size);
  s.setAttribute('fill', 'none');
  s.setAttribute('stroke', 'currentColor');
  s.setAttribute('stroke-width', '2');
  s.setAttribute('stroke-linecap', 'round');
  s.setAttribute('stroke-linejoin', 'round');
  s.setAttribute('aria-hidden', 'true');
  s.setAttribute('class', 'icon');
  (ICONS[name] || '').split('|').forEach((d) => {
    const p = document.createElementNS(SVGNS, 'path');
    p.setAttribute('d', d);
    s.appendChild(p);
  });
  return s;
}

/* ---------- h(): كل النصوص تدخل كـ text nodes → XSS-safe ---------- */
const PROPS = new Set(['value', 'checked', 'disabled', 'selected', 'hidden', 'textContent']);
function add(el, k) {
  if (k == null || k === false || k === true) return;
  if (Array.isArray(k)) return k.forEach((x) => add(el, x));
  el.appendChild(k.nodeType ? k : document.createTextNode(String(k)));
}
export function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  if (attrs) {
    for (const k in attrs) {
      const v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'style' && typeof v === 'object') { for (const sk in v) { if (sk.startsWith('--')) el.style.setProperty(sk, v[sk]); else el.style[sk] = v[sk]; } }
      else if (k === 'dataset') Object.assign(el.dataset, v);
      else if (k.length > 2 && k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (PROPS.has(k)) el[k] = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
  }
  kids.forEach((k) => add(el, k));
  return el;
}
export const clear = (el) => { while (el.firstChild) el.removeChild(el.firstChild); return el; };

/* ---------- Form helpers ---------- */
export const field = (label, control, hint) =>
  h('label', { class: 'field' }, h('span', { class: 'field-label' }, label), control, hint ? h('span', { class: 'field-hint' }, hint) : null);
export const input = (o = {}) => h('input', { class: 'input', type: 'text', autocomplete: 'off', ...o });
export const textarea = (o = {}) => h('textarea', { class: 'input', rows: 3, ...o });
export function select(options, { value, ...o } = {}) {
  const s = h('select', { class: 'input', ...o });
  options.forEach(([v, l]) => s.appendChild(h('option', { value: v }, l)));
  if (value != null) s.value = String(value);
  return s;
}
export function pageHead(title, sub, ...actions) {
  return h('header', { class: 'page-head' },
    h('div', null, h('h1', null, title), sub ? h('p', { class: 'muted' }, sub) : null),
    actions.length ? h('div', { class: 'page-actions' }, actions) : null);
}
export function emptyState(title, sub, action, ic = 'sparkle') {
  return h('div', { class: 'empty' }, icon(ic, 32), h('strong', null, title), sub ? h('span', null, sub) : null, action || null);
}
export const badge = (text, kind = '') => h('span', { class: `badge ${kind}`.trim() }, text);

/* ---------- Toast + Undo ---------- */
function toasts() {
  let box = document.getElementById('toasts');
  if (!box) {
    box = h('div', { id: 'toasts', 'aria-live': 'polite', role: 'region', 'aria-label': 'إشعارات' });
    document.body.appendChild(box);
  }
  return box;
}
export function toast(msg, opts = {}) {
  const t = h('div', { class: 'toast', role: 'status' }, h('span', null, msg));
  let timer;
  const dismiss = () => { clearTimeout(timer); t.classList.remove('show'); setTimeout(() => t.remove(), 220); };
  if (opts.action) {
    t.appendChild(h('button', { class: 'toast-act', type: 'button', onClick: () => { dismiss(); opts.action.fn(); } },
      opts.action.icon === false ? null : icon(opts.action.icon || 'undo', 16), opts.action.label || 'تراجع'));
  }
  toasts().appendChild(t);
  requestAnimationFrame(() => t.classList.add('show'));
  timer = setTimeout(dismiss, opts.ms ?? 5000);
  return dismiss;
}
export const undoToast = (msg, fn) => toast(msg, { action: { label: 'تراجع', fn } });

/* ---------- Drawer ---------- */
let drawerState = null;
export function closeDrawer(immediate = false) {
  const d = drawerState;
  if (!d) return;
  drawerState = null;
  document.removeEventListener('keydown', d.onKey, true);
  d.backdrop.classList.remove('open');
  d.el.classList.remove('open');
  document.body.classList.remove('no-scroll');
  const cleanup = () => { d.backdrop.remove(); d.el.remove(); };
  if (immediate) cleanup(); else setTimeout(cleanup, 260);
  d.onClose?.();
  d.prev?.focus?.({ preventScroll: true });
}

export function openDrawer({ title, build, onClose, wide = false }) {
  closeDrawer(true);
  const prev = document.activeElement;
  const backdrop = h('div', { class: 'backdrop' });
  const body = h('div', { class: 'drawer-body' });
  const titleEl = h('h2', null, title);
  const el = h('aside', { class: 'drawer' + (wide ? ' wide' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    h('header', { class: 'drawer-head' }, titleEl,
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'إغلاق', onClick: () => closeDrawer() }, icon('x'))),
    body);
  const onKey = (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); closeDrawer(); return; }
    if (e.key === 'Tab') {
      const f = [...el.querySelectorAll('button,a[href],input,select,textarea,[tabindex]:not([tabindex="-1"])')].filter((x) => !x.disabled && x.offsetParent !== null);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  };
  document.addEventListener('keydown', onKey, true);
  backdrop.addEventListener('click', () => closeDrawer());
  drawerState = { el, backdrop, onKey, onClose, prev };
  document.body.append(backdrop, el);
  document.body.classList.add('no-scroll');
  const ctx = { body, close: () => closeDrawer(), setTitle: (t) => { titleEl.textContent = t; } };
  body.appendChild(build(ctx));
  requestAnimationFrame(() => {
    backdrop.classList.add('open');
    el.classList.add('open');
    body.querySelector('input:not([type=hidden]),textarea,select')?.focus({ preventScroll: true });
  });
  return ctx;
}
export const actionsRow = (...kids) => h('div', { class: 'drawer-actions' }, kids);

/* ---------- Command Palette ---------- */
let paletteEl = null;
export function closePalette() { paletteEl?.remove(); paletteEl = null; }
export function openPalette(getCommands) {
  if (paletteEl) return closePalette();
  let items = [], idx = 0;
  const list = h('ul', { class: 'palette-list', role: 'listbox', id: 'palette-list' });
  const inp = h('input', {
    class: 'palette-input', type: 'text', placeholder: 'اكتب أمراً أو ابحث… (مهمة، مشروع، عميل)',
    role: 'combobox', 'aria-expanded': 'true', 'aria-controls': 'palette-list', 'aria-label': 'لوحة الأوامر', autocomplete: 'off',
  });
  const paint = () => {
    clear(list);
    if (!items.length) { list.appendChild(h('li', { class: 'palette-empty' }, 'لا نتائج')); return; }
    items.forEach((c, i) => list.appendChild(h('li', {
      class: 'palette-item', role: 'option', 'aria-selected': String(i === idx),
      onMousemove: () => { if (idx !== i) { idx = i; mark(); } },
      onClick: () => run(c),
    }, icon(c.icon || 'arrow', 18), h('span', null, c.label), c.hint ? h('span', { class: 'hint' }, c.hint) : null)));
  };
  const mark = () => [...list.children].forEach((li, i) => { li.setAttribute('aria-selected', String(i === idx)); if (i === idx) li.scrollIntoView({ block: 'nearest' }); });
  const refresh = () => { items = getCommands(inp.value.trim()); idx = 0; paint(); };
  const run = (c) => { closePalette(); setTimeout(() => c.run(inp.value.trim()), 30); };
  inp.addEventListener('input', refresh);
  inp.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); idx = Math.min(items.length - 1, idx + 1); mark(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); idx = Math.max(0, idx - 1); mark(); }
    else if (e.key === 'Enter') { e.preventDefault(); if (items[idx]) run(items[idx]); }
    else if (e.key === 'Escape') { e.preventDefault(); closePalette(); }
  });
  paletteEl = h('div', { class: 'palette-wrap', onClick: (e) => { if (e.target === paletteEl) closePalette(); } },
    h('div', { class: 'palette', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'لوحة الأوامر' }, inp, list));
  document.body.appendChild(paletteEl);
  refresh();
  inp.focus();
}

/* ---------- أدوات متنوعة ---------- */
export function download(name, text, mime = 'application/json') {
  const a = h('a', { href: URL.createObjectURL(new Blob([text], { type: mime })), download: name });
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800);
}
export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* fallback */ }
  const ta = h('textarea', { style: { position: 'fixed', opacity: '0' } });
  ta.value = text;
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { ok = false; }
  ta.remove();
  return ok;
}
export function fileToDataURL(file, max = 420) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) return reject(new Error('اختر صورة'));
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const r = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.width * r));
      c.height = Math.max(1, Math.round(img.height * r));
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/png'));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('تعذّر قراءة الصورة')); };
    img.src = url;
  });
}

/* منتقي اللون والأيقونة (يُستخدم في العادات والأهداف) */
export function lookPicker(color = 'teal', emoji = '🎯') {
  const state = { color, emoji };
  const colors = h('div', { class: 'chips', role: 'group', 'aria-label': 'اللون' });
  const emojis = h('div', { class: 'chips', role: 'group', 'aria-label': 'الأيقونة' });
  const paint = () => {
    clear(colors); clear(emojis);
    PROJECT_COLORS.forEach((c) => colors.appendChild(h('button', { class: 'swatch', type: 'button', 'aria-label': c, 'aria-pressed': String(state.color === c), style: { '--pc': `var(--c-${c})` }, onClick: () => { state.color = c; paint(); } })));
    PROJECT_EMOJIS.concat(['🔥', '💧', '🧘', '💰']).forEach((em) => emojis.appendChild(h('button', { class: 'chip emoji', type: 'button', 'aria-pressed': String(state.emoji === em), onClick: () => { state.emoji = em; paint(); } }, em)));
  };
  paint();
  return { el: h('div', { class: 'stack-sm' }, h('span', { class: 'field-label' }, 'اللون والأيقونة'), colors, emojis), get: () => ({ color: state.color, emoji: state.emoji }), set: (c, e) => { if (c) state.color = c; if (e) state.emoji = e; paint(); } };
}
