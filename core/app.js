// نقطة الدخول: يبني الغلاف (Sidebar + Bottom Nav) ويشغّل الـ Router
import { init, state, savePrefs, subscribe } from './state.js';
import { h, icon, clear, openPalette, toast, openDrawer } from './ui.js';
import * as router from './router.js';
import { renderPortal } from './portal.js';
import { DAY } from './domain.js';
import { install, themeSwap } from './fx.js';

const root = document.getElementById('masar-root') || document.body;
const PRIMARY = ['home', 'tasks', 'projects', 'focus'];
let navEl, navInd, bottomEl, view;

function applyTheme(theme) {
  const t = theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  document.documentElement.dataset.theme = t;
  try { localStorage.setItem('masar-theme', t); } catch { /* التخزين غير متاح */ }
  document.documentElement.dataset.fx = state.prefs?.fx === 'calm' ? 'calm' : 'full';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'dark' ? '#0D1233' : '#E9EDF8');
}
const toggleTheme = () => { const theme = state.prefs.theme === 'dark' ? 'light' : 'dark'; themeSwap(() => { applyTheme(theme); savePrefs({ theme }); }); };

const navItems = () => Object.entries(router.ROUTES).filter(([k]) => router.enabled(k));

function renderNav() {
  const cur = router.current();
  const link = (k, r, cls) => h('a', { href: `#/${k}`, 'aria-current': k === cur ? 'page' : null, class: cls },
    icon(r.icon, 20), h('span', null, r.title),
    k === 'inbox' && state.inbox.length ? h('span', { class: 'nav-badge', 'aria-label': `${state.inbox.length} عنصر` }, String(state.inbox.length)) : null);

  clear(navEl);
  navItems().forEach(([k, r], i, a) => {
    if (k === 'clients' && a[i - 1]?.[0] !== 'clients') navEl.appendChild(h('div', { class: 'nav-sep', role: 'separator' }));
    if (k === 'settings') navEl.appendChild(h('div', { class: 'nav-sep', role: 'separator' }));
    navEl.appendChild(link(k, r));
  });

  // المؤشر عنصر ثابت ينزلق للقسم الحالي بدل ما يختفي ويظهر
  const on = navEl.querySelector('[aria-current]');
  navInd.style.opacity = on ? 1 : 0;
  if (on) { navInd.style.transform = `translateY(${on.offsetTop}px)`; navInd.style.height = on.offsetHeight + 'px'; }

  clear(bottomEl);
  const items = navItems();
  items.filter(([k]) => PRIMARY.includes(k)).forEach(([k, r]) => bottomEl.appendChild(
    h('a', { href: `#/${k}`, 'aria-current': k === cur ? 'page' : null, 'aria-label': r.title }, icon(r.icon, 22), h('span', null, r.title.replace('صندوق ', '')))));
  bottomEl.appendChild(h('button', { type: 'button', onClick: openMore, 'aria-label': 'المزيد' }, icon('menu', 22), h('span', null, 'المزيد')));
}

function openMore() {
  openDrawer({
    title: 'المزيد',
    build: (ctx) => h('div', { class: 'stack' },
      h('nav', { class: 'nav' }, navItems().filter(([k]) => !PRIMARY.includes(k)).map(([k, r]) =>
        h('a', { href: `#/${k}`, onClick: () => ctx.close() }, icon(r.icon, 20), h('span', null, r.title)))),
      h('button', { class: 'btn', type: 'button', onClick: () => { toggleTheme(); ctx.close(); } }, icon('moon', 18), 'تبديل الوضع الليلي'),
      h('button', { class: 'btn', type: 'button', onClick: () => { ctx.close(); setTimeout(showPalette, 300); } }, icon('command', 18), 'لوحة الأوامر')),
  });
}

/* ---------- Command Palette ---------- */
const lazy = (path, fn) => () => import(path).then(fn);
function commands(q) {
  const ql = q.toLowerCase();
  const out = [];
  if (q) {
    out.push(
      { label: `أضف: ${q}`, icon: 'sparkle', hint: 'إضافة ذكية', run: (t) => import('./quick.js').then((m) => m.addSmart(t)) },
      { label: `أضف «${q}» إلى صندوق الأفكار`, icon: 'inbox', hint: 'إضافة', run: (t) => import('../modules/inbox.js').then((m) => m.addInboxText(t)) },
      { label: `أضف «${q}» كمهمة لليوم`, icon: 'sun', hint: 'إضافة', run: (t) => import('../modules/today.js').then((m) => m.addTodayTask(t)) },
    );
  }
  const base = [
    ...navItems().map(([k, r]) => ({ label: `اذهب إلى ${r.title}`, icon: r.icon, hint: 'تنقل', run: () => router.go(k) })),
    { label: 'ابدأ تركيز دقيقتين', icon: 'timer', hint: 'إجراء', run: () => import('../modules/focus.js').then((m) => m.startFocus({ projectId: state.projects.find((p) => p.status === 'active')?.id, minutes: 2 })) },
    { label: 'ابدأ تركيز ٢٥ دقيقة', icon: 'timer', hint: 'إجراء', run: () => import('../modules/focus.js').then((m) => m.startFocus({ projectId: state.projects.find((p) => p.status === 'active')?.id, minutes: 25 })) },
    { label: 'مشروع جديد', icon: 'folder', hint: 'إجراء', run: () => import('../modules/projects.js').then((m) => m.newProjectDrawer()) },
    { label: 'عادة جديدة', icon: 'flame', hint: 'إجراء', run: () => import('../modules/habits.js').then((m) => m.habitDrawer()) },
    { label: 'هدف جديد', icon: 'target', hint: 'إجراء', run: () => import('../modules/goals.js').then((m) => m.goalDrawer()) },
    { label: 'ملاحظة جديدة', icon: 'file', hint: 'إجراء', run: () => import('../modules/notes.js').then((m) => m.newNoteFrom().then(() => {})) },
    { label: 'يوميات اليوم', icon: 'calendar', hint: 'إجراء', run: () => import('../modules/notes.js').then((m) => m.openDaily()) },
    { label: 'مراجعة الأسبوع', icon: 'repeat', hint: 'إجراء', run: () => import('../modules/reviews.js').then((m) => m.openReview('week', 0)) },
    { label: 'مراجعة الشهر', icon: 'repeat', hint: 'إجراء', run: () => import('../modules/reviews.js').then((m) => m.openReview('month', 0)) },
    { label: 'ابدأ مراجعة البطاقات', icon: 'play', hint: 'مذاكرة', run: () => import('../modules/study.js').then((m) => m.startReview()) },
    { label: 'مادة جديدة', icon: 'book', hint: 'مذاكرة', run: () => import('../modules/study.js').then((m) => m.subjectDrawer()) },
    { label: 'بطاقات جديدة', icon: 'layout', hint: 'مذاكرة', run: () => import('../modules/study.js').then((m) => m.cardsDrawer()) },
    { label: 'مهمة جديدة (كاملة)', icon: 'columns', hint: 'إجراء', run: () => import('../modules/tasks.js').then((m) => m.taskDrawer()) },
    { label: 'تفريغ فكرة في الصندوق', icon: 'inbox', hint: 'إجراء', run: () => router.go('inbox') },
    { label: 'تبديل الوضع الليلي', icon: 'moon', hint: 'إجراء', run: toggleTheme },
    { label: 'تصدير نسخة احتياطية', icon: 'download', hint: 'إجراء', run: () => import('../modules/settings.js').then((m) => m.backupNow()) },
  ];
  if (state.prefs.freelance) {
    base.push(
      { label: 'عميل جديد', icon: 'users', hint: 'إجراء', run: () => import('../modules/clients.js').then((m) => m.clientDrawer()) },
      { label: 'مستند جديد (فاتورة / عرض سعر / عقد)', icon: 'file', hint: 'إجراء', run: () => import('../modules/finance.js').then((m) => m.docDrawer()) },
      { label: 'حاسبة التسعير', icon: 'calc', hint: 'إجراء', run: () => { location.hash = '#/finance'; import('../modules/finance.js').then((m) => m.showTab('calc')); } },
    );
  }
  out.push(...base.filter((c) => !q || c.label.toLowerCase().includes(ql)));
  if (q) {
    const hit = (s) => (s || '').toLowerCase().includes(ql);
    state.notes.filter((n) => hit(n.title)).slice(0, 4).forEach((n) => out.push({ label: n.title, icon: 'file', hint: 'ملاحظة', run: () => import('../modules/notes.js').then((m) => m.openNote(n.id)) }));
    state.projects.filter((p) => hit(p.name)).slice(0, 4).forEach((p) => out.push({ label: p.name, icon: 'folder', hint: 'مشروع', run: () => router.go('projects') }));
    state.tasks.filter((t) => hit(t.text)).slice(0, 4).forEach((t) => out.push({ label: t.text, icon: 'check', hint: 'مهمة', run: () => router.go('today') }));
    if (state.prefs.freelance) state.clients.filter((c) => hit(c.name)).slice(0, 4).forEach((c) => out.push({ label: c.name, icon: 'users', hint: 'عميل', run: () => router.go('clients') }));
  }
  return out;
}
const showPalette = () => openPalette(commands);

/* ---------- Shell ---------- */
function logo() {
  const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', '0 0 40 40'); s.setAttribute('class', 'brand-mark'); s.setAttribute('aria-hidden', 'true');
  const el = (t, a) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); s.appendChild(e); };
  el('rect', { width: 40, height: 40, rx: 12, class: 'lg-bg' });
  el('circle', { cx: 13, cy: 13, r: 4.5, class: 'lg-sun' });
  el('path', { d: 'M31 36C31 28 12 28 14 22.500 15.500 18.500 24 20 25 15.500', class: 'lg-path' });
  return s;
}
function buildShell() {
  clear(root);
  navEl = h('nav', { class: 'nav', 'aria-label': 'التنقل الرئيسي' });
  bottomEl = h('nav', { class: 'bottomnav', 'aria-label': 'التنقل السريع' });
  view = h('main', { class: 'main', id: 'masar-view', tabindex: '-1' });
  navInd = h('i', { class: 'nav-ind', 'aria-hidden': 'true' });
  const mark = () => logo();
  const sidebar = h('aside', { class: 'sidebar' },
    h('div', { class: 'brand' }, mark(), h('div', null, h('span', { class: 'brand-name' }, 'مسار'), h('span', { class: 'brand-sub' }, 'نظام تشغيل شخصي'))),
    h('div', { class: 'nav-wrap' }, navInd, navEl),
    h('div', { class: 'sidebar-foot' },
      h('button', { class: 'btn btn-sm', type: 'button', onClick: showPalette }, icon('search', 16), 'بحث وأوامر', h('span', { class: 'kbd', style: { marginInlineStart: 'auto' } }, 'Ctrl K')),
      h('button', { class: 'btn btn-sm btn-ghost', type: 'button', onClick: toggleTheme }, icon('moon', 16), 'الوضع الليلي')));
  const topbar = h('div', { class: 'topbar' },
    h('div', { class: 'brand' }, mark(), h('span', { class: 'brand-name' }, 'مسار')),
    h('div', { class: 'row' },
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'بحث وأوامر', onClick: showPalette }, icon('search')),
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'تبديل الوضع الليلي', onClick: toggleTheme }, icon('moon'))));
  // الـ topbar داخل .main على الموبايل
  view.appendChild(topbar);
  const content = h('div', { id: 'masar-content' });
  view.appendChild(content);
  root.appendChild(h('div', { class: 'app' }, sidebar, view, bottomEl));
  return content;
}

function backupNag() {
  const p = state.prefs, now = Date.now();
  const hasData = state.projects.some((x) => !x.demo) || state.tasks.some((x) => !x.demo) || state.clients.some((x) => !x.demo) || state.inbox.some((x) => !x.demo);
  if (!hasData || now - p.lastBackup < 14 * DAY || now - p.backupNagAt < DAY) return;
  savePrefs({ backupNagAt: now }, { silent: true });
  toast('عدّى أسبوعين من آخر نسخة احتياطية. بياناتك على جهازك فقط.', {
    ms: 14000, action: { label: 'نسخ احتياطي الآن', icon: 'download', fn: () => import('../modules/settings.js').then((m) => m.backupNow()) },
  });
}

function dbBanner() {
  let dismiss;
  addEventListener('masar-db-blocked', () => { dismiss?.(); dismiss = toast('في تبويب تاني مفتوح لمسار بنسخة قديمة. اقفله وسيكمل التحديث تلقائياً.', { ms: 600000 }); });
  addEventListener('masar-db-outdated', () => toast('اتحدّث مسار في تبويب آخر. حدّث الصفحة لتكمل.', { ms: 600000, action: { label: 'تحديث', icon: 'undo', fn: () => location.reload() } }));
}

async function boot() {
  dbBanner();
  install();
  if (router.isPortal()) {
    applyTheme();
    addEventListener('hashchange', () => location.reload());
    return renderPortal(root);
  }
  await init();
  applyTheme(state.prefs.theme);
  const content = buildShell();
  subscribe(() => { applyTheme(state.prefs.theme); renderNav(); });
  addEventListener('hashchange', () => { if (router.isPortal()) location.reload(); });
  router.start(content, renderNav);
  addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); showPalette(); }
  });
  try { navigator.storage?.persist?.(); } catch { /* غير مدعوم */ }
  setTimeout(backupNag, 4000);
}

boot().catch((e) => {
  console.error(e);
  clear(root);
  root.appendChild(h('div', { class: 'card', style: { margin: '24px' } }, h('h2', null, 'تعذّر تشغيل مسار'), h('p', { class: 'muted' }, String(e?.message || e))));
});
