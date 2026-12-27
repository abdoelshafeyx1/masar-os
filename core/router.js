// Router: تنقل SPA فوري عبر الـ hash + Lazy Loading للموديولات
import { h, clear, icon } from './ui.js';
import { state, subscribe } from './state.js';
import { enter, pageSwap } from './fx.js';

export const ROUTES = {
  home: { title: 'الرئيسية', icon: 'grid', load: () => import('../modules/dashboard.js') },
  today: { title: 'اليوم', icon: 'sun', load: () => import('../modules/today.js') },
  tasks: { title: 'المهام', icon: 'columns', load: () => import('../modules/tasks.js') },
  projects: { title: 'المشاريع', icon: 'folder', load: () => import('../modules/projects.js') },
  habits: { title: 'العادات', icon: 'flame', load: () => import('../modules/habits.js') },
  goals: { title: 'الأهداف', icon: 'target', load: () => import('../modules/goals.js') },
  notes: { title: 'الملاحظات', icon: 'file', load: () => import('../modules/notes.js') },
  galaxy: { title: 'المجرة', icon: 'orbit', load: () => import('../modules/galaxy.js') },
  study: { title: 'المذاكرة', icon: 'book', load: () => import('../modules/study.js') },
  reviews: { title: 'المراجعات', icon: 'repeat', load: () => import('../modules/reviews.js') },
  inbox: { title: 'صندوق الأفكار', icon: 'inbox', load: () => import('../modules/inbox.js') },
  focus: { title: 'التركيز', icon: 'timer', load: () => import('../modules/focus.js') },
  clients: { title: 'العملاء', icon: 'users', freelance: true, load: () => import('../modules/clients.js') },
  finance: { title: 'المالية', icon: 'wallet', freelance: true, load: () => import('../modules/finance.js') },
  settings: { title: 'الإعدادات', icon: 'sliders', load: () => import('../modules/settings.js') },
};

let view = null, onChange = null, cleanup = null, token = 0, pending = 0, currentName = null;

export function parse() {
  const m = location.hash.match(/^#\/([a-z]+)(?:\/(.*))?$/);
  return { name: m ? m[1] : 'home', arg: m?.[2] || '' };
}
export const isPortal = () => /^#\/c\//.test(location.hash);
export const go = (name) => { if (location.hash === '#/' + name) render(false); else location.hash = '#/' + name; };
export const enabled = (name) => { const r = ROUTES[name]; return !!r && (!r.freelance || state.prefs?.freelance); };
export const current = () => currentName;

async function render(animate = true) {
  let { name, arg } = parse();
  if (!enabled(name)) { name = 'home'; arg = ''; if (location.hash !== '#/home') history.replaceState(null, '', '#/home'); }
  const my = ++token;
  const route = ROUTES[name];
  const isNav = name !== currentName, keys = Object.keys(ROUTES);
  const dir = keys.indexOf(name) - keys.indexOf(currentName), first = currentName == null;
  currentName = name;
  onChange?.(name);
  let mod;
  try { mod = await route.load(); } catch (e) { console.error(e); return fail(e); }
  if (my !== token) return;
  const y = window.scrollY;
  const ae = document.activeElement;
  const keep = !isNav && ae && view.contains(ae) && /^(INPUT|TEXTAREA)$/.test(ae.tagName) ? ae.getAttribute('aria-label') : null;
  const swap = () => {
  if (my !== token) return;
  try { cleanup?.(isNav); } catch (e) { console.error(e); }
  cleanup = typeof mod.destroy === 'function' ? mod.destroy : null;
  clear(view);
  document.body.dataset.route = name;
  view.classList.toggle('view-in', animate && isNav);
  try { mod.render(view, { arg }); } catch (e) { console.error(e); return fail(e); }
  window.scrollTo(0, isNav ? 0 : y);
  if (animate && isNav) enter(view);
  if (keep) {
    const el = view.querySelector(`[aria-label="${CSS.escape(keep)}"]`);
    if (el) { el.focus(); try { el.setSelectionRange(el.value.length, el.value.length); } catch { /* ليس حقل نص */ } }
  }
  };
  if (animate && isNav && !first) pageSwap(dir, swap); else swap();
}

function fail(e) {
  clear(view);
  view.appendChild(h('div', { class: 'card' }, h('h2', null, 'حصلت مشكلة في تحميل الصفحة'),
    h('p', { class: 'muted sp-top' }, 'تأكد من الاتصال بالإنترنت ثم حدّث الصفحة. ', String(e?.message || e)),
    h('button', { class: 'btn btn-primary sp-top', onClick: () => location.reload() }, icon('undo', 18), 'إعادة المحاولة')));
}

export function start(el, cb) {
  view = el;
  onChange = cb;
  addEventListener('hashchange', () => { if (!isPortal()) render(true); });
  // أي تغيير في البيانات يعيد رسم الصفحة الحالية (دفعة واحدة لكل إطار)
  subscribe(() => {
    if (pending) return;
    pending = requestAnimationFrame(() => { pending = 0; render(false); });
  });
  render(true);
}
