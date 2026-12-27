// اللوحة الرئيسية: ودجتس قابلة للترتيب والإخفاء (مثل لوحات نوشن)
import { h, icon, openDrawer, actionsRow, toast, emptyState } from '../core/ui.js';
import { state, savePrefs, activeProject, find } from '../core/state.js';
import { setTaskDone, openToday } from '../core/taskops.js';
import { greeting, fmtDate, num, progress, stepsLeftText, startOfDay, addDays, isToday, relDay, colorOf, money, docTotals, isOverdue, DAY } from '../core/domain.js';
import { Sky } from '../core/sky.js';
import { burst } from '../core/fx.js';
import { quickAdd } from '../core/quick.js';
import { toggleDay, streak, isDone, scheduled } from '../core/habitops.js';
import { goalProgress } from '../core/goalops.js';
import { sortNotes, excerpt } from '../core/noteops.js';
import { dueCards, newCards, upcomingExams, examUrgency, todayPlan, NEW_PER_DAY } from '../core/studyops.js';
import { period, periodLabel, findReview, stats as reviewStats, reviewStreak } from '../core/reviewops.js';

const ALL = {
  focus: 'أين توقفت؟', today: 'أولويات اليوم', week: 'الأسبوع القادم', upcoming: 'متأخر وقريب',
  habits: 'عادات اليوم', goals: 'الأهداف', notes: 'آخر الملاحظات', review: 'مراجعة الأسبوع', study: 'المذاكرة',
  projects: 'المشاريع', stats: 'إحصاءات', finance: 'الرادار المالي (العمل الحر)',
};
const cfg = () => {
  const d = state.prefs.dashboard || {};
  const known = Object.keys(ALL);
  const order = [...(d.order || []).filter((k) => known.includes(k)), ...known.filter((k) => !(d.order || []).includes(k))];
  return { order, hidden: d.hidden || [] };
};

function widget(title, ic, body, action) {
  return h('section', { class: 'card widget', 'aria-label': title },
    h('div', { class: 'card-head' }, h('h3', { class: 'row', style: { gap: '8px' } }, icon(ic, 18), title), action || null), body);
}
const link = (label, hash) => h('a', { class: 'btn btn-ghost btn-sm', href: hash }, label, icon('chevl', 14));

/* ---------- ودجتس ---------- */
function wFocus() {
  const p = activeProject();
  if (!p) return widget('أين توقفت؟', 'target', emptyState('مفيش مشروع نشط', 'اختار مشروع واحد تشتغل عليه.', h('a', { class: 'btn btn-primary btn-sm', href: '#/projects' }, 'المشاريع'), 'folder'));
  const pr = progress(p);
  return h('section', { class: 'card widget hero-focus', style: { '--pc': colorOf(p) }, 'aria-label': 'أين توقفت' },
    h('div', { class: 'card-head' }, h('span', { class: 'pill', style: { '--pc': colorOf(p) } }, p.emoji || '📁', ' ', p.name), link('افتح المشروع', '#/projects')),
    h('div', { class: 'resume stack-sm' },
      p.lastDone ? h('p', null, h('span', { class: 'muted' }, 'آخر ما أنجزته: '), p.lastDone) : null,
      h('p', null, h('strong', null, 'الخطوة القادمة: '), p.nextStep || 'اكتب أصغر خطوة ممكنة.')),
    pr.total ? h('div', { style: { marginTop: 'var(--s2)' } }, h('div', { class: 'progress', style: { '--pc': colorOf(p) } }, h('i', { style: { width: pr.pct + '%' } })),
      h('p', { class: 'muted small', style: { marginTop: '6px' } }, pr.left ? `${num(pr.pct)}% · ${stepsLeftText(pr.left)}` : 'كل الخطوات خلصت')) : null,
    h('button', { class: 'btn btn-primary sp-top', type: 'button', onClick: () => import('./focus.js').then((m) => m.startFocus({ projectId: p.id, minutes: 2 })) }, icon('play', 18), 'ابدأ دقيقتين بس'));
}

function wToday() {
  const open = openToday();
  const done = state.tasks.filter((t) => t.today && t.done && isToday(t.doneAt));
  const rows = [...open, ...done].slice(0, 6);
  return widget('أولويات اليوم', 'sun', rows.length ? h('div', null, rows.map((t) => h('div', { class: 'task-row' + (t.done ? ' done' : '') },
    h('button', { class: 'check', type: 'button', 'aria-pressed': String(!!t.done), 'aria-label': 'تم', onClick: () => setTaskDone(t, !t.done) }, icon('check', 16)),
    h('span', { class: 'task-text' }, t.text)))) : emptyState('يوم فاضي', 'اختار ٣ لـ ٥ أولويات.', null, 'sun'),
  h('span', { class: 'badge' }, `${num(open.length)} / ٥`));
}

function wWeek() {
  const t0 = startOfDay();
  const days = Array.from({ length: 7 }, (_, i) => addDays(t0, i));
  const wd = new Intl.DateTimeFormat('ar-EG', { weekday: 'short' });
  const cell = (ts) => {
    const tasks = state.tasks.filter((t) => t.due && !t.done && startOfDay(t.due) === ts);
    const invs = state.prefs.freelance ? state.invoices.filter((d) => d.type === 'invoice' && d.status === 'sent' && d.dueAt && startOfDay(d.dueAt) === ts).length : 0;
    const n = tasks.length + invs;
    return h('button', { class: 'wk-day' + (ts === t0 ? ' today' : ''), type: 'button', 'aria-label': `${fmtDate(ts)}: ${n} عنصر`, onClick: () => import('./tasks.js').then((m) => m.dayDrawer(ts)) },
      h('span', { class: 'wk-name' }, wd.format(ts)), h('span', { class: 'wk-num num' }, num(new Date(ts).getDate())),
      h('span', { class: 'wk-count' + (n ? ' on' : '') }, n ? num(n) : '·'));
  };
  return widget('الأسبوع القادم', 'calendar', h('div', { class: 'wk' }, days.map(cell)), link('التقويم', '#/tasks'));
}

function wUpcoming() {
  const t0 = startOfDay();
  const list = state.tasks.filter((t) => !t.done && t.due && t.due <= addDays(t0, 3)).sort((a, b) => a.due - b.due).slice(0, 6);
  return widget('متأخر وقريب', 'timer', list.length ? h('div', null, list.map((t) => {
    const late = t.due < t0, p = t.projectId ? find('projects', t.projectId) : null;
    return h('div', { class: 'list-row', style: { padding: '10px 0' } },
      h('span', { class: 'col-dot', style: { background: p ? colorOf(p) : 'var(--line)' } }),
      h('button', { class: 'cell-link grow', type: 'button', onClick: () => import('./tasks.js').then((m) => m.taskDrawer(t)) }, t.text),
      h('span', { class: 'badge ' + (late ? 'danger' : 'mute') }, relDay(t.due)));
  })) : h('p', { class: 'muted' }, 'مفيش مهام متأخرة أو مستحقة خلال ٣ أيام.'), link('كل المهام', '#/tasks'));
}

function wProjects() {
  const list = state.projects.filter((p) => p.status === 'active' || p.status === 'waiting').sort((a, b) => (a.status === 'active' ? -1 : 1) - (b.status === 'active' ? -1 : 1)).slice(0, 5);
  return widget('المشاريع', 'folder', list.length ? h('div', null, list.map((p) => {
    const pr = progress(p);
    return h('div', { class: 'list-row', style: { padding: '10px 0' } },
      h('span', { class: 'pill', style: { '--pc': colorOf(p) } }, p.emoji || '📁'),
      h('div', { class: 'grow' }, h('strong', null, p.name), pr.total ? h('div', { class: 'progress', style: { '--pc': colorOf(p), marginTop: '6px' } }, h('i', { style: { width: pr.pct + '%' } })) : null),
      h('span', { class: 'badge ' + (p.status === 'active' ? '' : 'mute') }, p.status === 'active' ? 'نشط' : 'انتظار'));
  })) : emptyState('مفيش مشاريع', null, null, 'folder'), link('كل المشاريع', '#/projects'));
}

function wStats() {
  const wk = startOfDay() - 6 * DAY;
  const mins = Math.round(state.sessions.filter((s) => s.at >= wk).reduce((a, s) => a + (s.minutes || 0), 0));
  const done = state.tasks.filter((t) => t.done && t.doneAt >= wk).length;
  const stat = (l, v, cls = '') => h('div', { class: 'stat ' + cls }, h('div', { class: 'stat-l' }, l), h('div', { class: 'stat-v num' }, v));
  return widget('إحصاءات ٧ أيام', 'sparkle', h('div', { class: 'stat-grid', style: { gridTemplateColumns: 'repeat(auto-fit,minmax(120px,1fr))' } },
    stat('دقائق التركيز', num(mins), 'good'), stat('مهام منجزة', num(done)), stat('في الصندوق', num(state.inbox.length))));
}

function wFinance() {
  if (!state.prefs.freelance) return null;
  const out = {};
  state.invoices.filter((d) => d.type === 'invoice' && d.status === 'sent').forEach((d) => { out[d.currency] = (out[d.currency] || 0) + docTotals(d).total; });
  const late = state.invoices.filter(isOverdue).length;
  const cur = Object.keys(out);
  return widget('الرادار المالي', 'wallet', cur.length ? h('div', { class: 'stack-sm' },
    cur.map((c) => h('div', { class: 'row between' }, h('span', { class: 'muted' }, `ليك بره (${c})`), h('strong', { class: 'num' }, money(out[c], c)))),
    late ? h('span', { class: 'badge warn' }, `${num(late)} فاتورة متأخرة`) : null) : h('p', { class: 'muted' }, 'مفيش فواتير مستنّية دفع.'), link('المالية', '#/finance'));
}

function wHabits() {
  const t = startOfDay();
  const due = state.habits.filter((x) => !x.archived && scheduled(x, t));
  const done = due.filter((x) => isDone(x, t)).length;
  return widget('عادات اليوم', 'flame', due.length ? h('div', null, due.slice(0, 6).map((x) => h('div', { class: 'task-row' + (isDone(x, t) ? ' done' : ''), style: { '--pc': colorOf(x) } },
    h('button', { class: 'check', type: 'button', 'aria-pressed': String(isDone(x, t)), 'aria-label': `تم ${x.name}`, onClick: () => toggleDay(x, t) }, icon('check', 16)),
    h('span', { class: 'task-text' }, `${x.emoji || '🎯'} ${x.name}`),
    streak(x) ? h('span', { class: 'streak' }, icon('flame', 14), num(streak(x))) : null)))
    : emptyState('مفيش عادات', 'ابدأ بعادة صغيرة.', link('عادة جديدة', '#/habits'), 'flame'),
  due.length ? h('span', { class: 'badge' }, `${num(done)} / ${num(due.length)}`) : link('العادات', '#/habits'));
}

function wGoals() {
  const list = state.goals.filter((g) => g.status !== 'done').slice(0, 3);
  return widget('الأهداف', 'target', list.length ? h('div', { class: 'stack-sm' }, list.map((g) => h('a', { class: 'goal-mini', href: '#/goals', style: { '--pc': colorOf(g) } },
    h('div', { class: 'row between', style: { flexWrap: 'nowrap' } }, h('span', null, `${g.emoji || '🎯'} ${g.title}`), h('span', { class: 'num small' }, `${num(Math.round(goalProgress(g) * 100))}%`)),
    h('div', { class: 'progress goal-bar' }, h('i', { style: { width: Math.round(goalProgress(g) * 100) + '%' } })))))
    : emptyState('مفيش أهداف', 'حدد هدف للربع.', link('هدف جديد', '#/goals'), 'target'),
  link('الكل', '#/goals'));
}

function wNotes() {
  const list = sortNotes(state.notes).slice(0, 4);
  return widget('آخر الملاحظات', 'file', list.length ? h('div', { class: 'stack-sm' }, list.map((n) => h('a', { class: 'kb-ref', href: '#/notes', onClick: () => import('./notes.js').then((m) => { m.openNote(n.id); }) },
    h('strong', null, (n.emoji ? n.emoji + ' ' : '') + (n.title || 'بدون عنوان')), h('span', { class: 'muted small', style: { display: 'block' } }, excerpt(n, 70) || '—'))))
    : emptyState('مفيش ملاحظات', 'اكتب أول ملاحظة.', link('ملاحظة جديدة', '#/notes'), 'file'),
  link('الكل', '#/notes'));
}

function wReview() {
  const p = period('week', 0), rv = findReview(p), st = reviewStats(p), day = new Date().getDay(), late = !rv?.saved && (day === 5 || day === 6);
  const open = (kind, off) => import('./reviews.js').then((m) => m.openReview(kind, off));
  const body = h('div', { class: 'stack-sm' },
    h('p', { class: 'muted small' }, periodLabel(p)),
    h('div', { class: 'row', style: { gap: '16px' } }, h('div', null, h('div', { class: 'num', style: { fontSize: '1.6rem', fontWeight: 800 } }, num(st.done)), h('div', { class: 'muted small' }, 'مهمة منجزة')),
      st.habitRate != null ? h('div', null, h('div', { class: 'num', style: { fontSize: '1.6rem', fontWeight: 800 } }, num(Math.round(st.habitRate * 100)) + '٪'), h('div', { class: 'muted small' }, 'التزام العادات')) : null),
    h('p', { class: late ? '' : 'muted small' }, rv?.saved ? 'اتقفلت مراجعة الأسبوع ✓' : late ? 'آخر الأسبوع. خد ١٠ دقايق وراجع.' : 'المراجعة بتتفتح في أي وقت، وأحسن وقت آخر الأسبوع.'),
    h('div', { class: 'row' }, h('a', { class: 'btn btn-sm ' + (rv?.saved ? '' : 'btn-primary'), href: '#/reviews', onClick: () => open('week', 0) }, rv?.saved ? 'عرض المراجعة' : 'ابدأ المراجعة'),
      reviewStreak('week') ? h('span', { class: 'badge' }, `${num(reviewStreak('week'))} متتالية`) : null));
  return widget('مراجعة الأسبوع', 'repeat', body, link('الكل', '#/reviews'));
}

function wStudy() {
  const exams = upcomingExams().slice(0, 3), due = dueCards().length + Math.min(newCards().length, NEW_PER_DAY), plan = todayPlan()[0];
  const open = (fn) => import('./study.js').then((m) => m[fn]());
  return widget('المذاكرة', 'book', state.subjects.length ? h('div', { class: 'stack-sm' },
    exams.length ? exams.map(({ s, e, days }) => h('div', { class: 'row between', style: { flexWrap: 'nowrap' } }, h('span', null, `${s.emoji || '📚'} ${s.name}`), h('span', { class: 'badge ' + examUrgency(days) }, days === 0 ? 'النهارده' : `${num(days)} يوم`))) : h('p', { class: 'muted small' }, 'مفيش امتحانات قادمة.'),
    plan ? h('p', { class: 'muted small' }, `النهارده في ${plan.s.name}: ${plan.topics.map((t) => t.text).join(' · ')}`) : null,
    h('div', { class: 'row' }, h('button', { class: 'btn btn-sm ' + (due ? 'btn-primary' : ''), type: 'button', disabled: !due, onClick: () => open('startReview') }, due ? `راجع ${num(due)} بطاقة` : 'مفيش بطاقات مستحقة')))
    : emptyState('مفيش مواد', 'أضف مادة وامتحاناتها.', link('مادة جديدة', '#/study'), 'book'), link('الكل', '#/study'));
}

const RENDER = { study: wStudy, review: wReview, notes: wNotes, habits: wHabits, goals: wGoals, focus: wFocus, today: wToday, week: wWeek, upcoming: wUpcoming, projects: wProjects, stats: wStats, finance: wFinance };

/* ---------- تخصيص ---------- */
function customize() {
  openDrawer({
    title: 'تخصيص اللوحة',
    build: (ctx) => {
      const c = cfg();
      const order = [...c.order], hidden = new Set(c.hidden);
      const box = h('div', null);
      const paint = () => {
        while (box.firstChild) box.removeChild(box.firstChild);
        order.forEach((k, i) => box.appendChild(h('div', { class: 'list-row', style: { padding: '8px 0' } },
          h('button', { class: 'icon-btn', type: 'button', 'aria-label': hidden.has(k) ? 'إظهار' : 'إخفاء', 'aria-pressed': String(!hidden.has(k)), onClick: () => { hidden.has(k) ? hidden.delete(k) : hidden.add(k); paint(); } }, icon('eye', 18)),
          h('span', { class: 'grow', style: { opacity: hidden.has(k) ? 0.45 : 1 } }, ALL[k]),
          h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'لأعلى', disabled: i === 0, onClick: () => { [order[i - 1], order[i]] = [order[i], order[i - 1]]; paint(); } }, icon('up', 16)),
          h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'لأسفل', disabled: i === order.length - 1, onClick: () => { [order[i + 1], order[i]] = [order[i], order[i + 1]]; paint(); } }, icon('down', 16)))));
      };
      paint();
      return h('div', { class: 'stack' }, h('p', { class: 'muted small' }, 'رتّب الودجتس وأخفِ اللي مش محتاجه.'), box,
        actionsRow(h('button', { class: 'btn btn-primary', type: 'button', onClick: async () => { await savePrefs({ dashboard: { order, hidden: [...hidden] } }); ctx.close(); toast('اتحفظ ترتيب اللوحة'); } }, icon('check', 18), 'حفظ'),
          h('button', { class: 'btn', type: 'button', onClick: ctx.close }, 'إلغاء')));
    },
  });
}

let hero = null;                             // المشهد ثابت بين الرسمات فلا تنقطع حركته
function buildHero() {
  const title = h('h1'), sub = h('p', { class: 'hs-sub' }), lamps = h('div', { class: 'hs-lamps', role: 'group', 'aria-label': 'محطات اليوم' });
  let tasks = [], pos = [];
  const place = () => { [...lamps.children].forEach((b, i) => { const q = pos[i]; if (q) { b.style.left = q.x + 'px'; b.style.top = q.y + 'px'; b.style.setProperty('--k', q.k); } }); };
  const sky = new Sky({ onLayout: (p) => { pos = p; place(); } });
  const el = h('section', { class: 'hero-sky', 'aria-label': 'مسار اليوم' }, sky.canvas, lamps,
    h('div', { class: 'hs-top' }, h('div', { class: 'hs-title' }, title, sub),
      h('button', { class: 'hs-btn', type: 'button', onClick: customize }, icon('sliders', 16), 'تخصيص')),
    quickAdd());
  const update = () => {
    const name = state.prefs.name ? `، ${state.prefs.name}` : '';
    tasks = [...state.tasks.filter((t) => t.today && t.done && isToday(t.doneAt)).sort((a, b) => a.doneAt - b.doneAt), ...openToday()].slice(0, 7);
    const done = tasks.filter((t) => t.done).length, n = tasks.length;
    title.textContent = `${greeting()}${name}`;
    sub.textContent = !n ? 'مسارك فاضي. ضيف أول محطة لليوم.' : done === n ? 'كل فوانيس اليوم منوّرة. وصلت.' : done ? `نوّرت ${num(done)} من ${num(n)}. المحطة الجاية: ${tasks[done].text}` : `${num(n)} محطات في مسار اليوم. ابدأ بـ: ${tasks[0].text}`;
    while (lamps.firstChild) lamps.removeChild(lamps.firstChild);
    tasks.forEach((t) => lamps.appendChild(h('button', { type: 'button', class: 'hs-lamp', 'aria-pressed': String(!!t.done), 'aria-label': `${t.text}: ${t.done ? 'تمت' : 'لسه'}`, onClick: (e) => { if (!t.done) burst(e.clientX || innerWidth / 2, e.clientY || 200, 34, 1.2); setTaskDone(t, !t.done); } }, h('span', null, t.text))));
    sky.setStations(tasks); place();
  };
  return { el, sky, update };
}
export function destroy(leaving = true) { if (leaving) { hero?.sky.destroy(); hero = null; } }

/* ---------- الصفحة ---------- */
export function render(view) {
  hero ??= buildHero();
  view.appendChild(hero.el);
  hero.update(); hero.sky.resize(); hero.sky.kick();

  const c = cfg();
  const grid = h('div', { class: 'dash-grid' });
  const FULL = new Set(['focus', 'week', 'stats']);
  let pending = null;                      // ودجت نصف عرض ينتظر شريكه حتى لا تبقى فجوات
  c.order.filter((k) => !c.hidden.includes(k)).forEach((k) => {
    const el = RENDER[k]?.();
    if (!el) return;
    el.classList.add('w-' + k);
    if (FULL.has(k)) { if (pending) { pending.classList.add('w-full'); pending = null; } el.classList.add('w-full'); }
    else if (pending) pending = null;
    else pending = el;
    grid.appendChild(el);
  });
  if (pending) pending.classList.add('w-full');
  view.appendChild(grid);
}
