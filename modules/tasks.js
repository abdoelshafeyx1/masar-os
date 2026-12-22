// قاعدة المهام (Notion-like): ثلاث Views للبيانات نفسها — جدول / لوحة Kanban / تقويم — مع فلاتر وفرز
import { h, icon, clear, pageHead, emptyState, toast, undoToast, openDrawer, actionsRow, field, input, textarea, select, badge } from '../core/ui.js';
import { state, save, remove, savePrefs, find, emit } from '../core/state.js';
import { setTaskStatus, taskStatus, STATUS_ORDER, PRIORITY_ORDER, openToday } from '../core/taskops.js';
import { STATUSES, PRIORITIES, REPEATS, colorOf, toInputDate, fromInputDate, addDays, startOfDay, relDay, num, fmtDate, money, docTotals } from '../core/domain.js';

const DEF = { view: 'board', status: 'all', project: '', priority: '', tag: '', sort: 'due', dir: 1 };
const vp = () => ({ ...DEF, ...(state.prefs.views?.tasks || {}) });
const setVp = (patch) => savePrefs({ views: { ...(state.prefs.views || {}), tasks: { ...vp(), ...patch } } });
let q = '';
let cursor = (() => { const d = new Date(); d.setDate(1); d.setHours(0, 0, 0, 0); return d; })();
const MAX_TODAY = 5;
const PRIO = { high: ['عالية', 'danger'], med: ['متوسطة', ''], low: ['منخفضة', 'mute'] };

export function showView(view) { setVp({ view }); }

/* ---------- نموذج المهمة ---------- */
export function taskDrawer(t = null, opts = {}) {
  openDrawer({
    title: t ? 'تعديل المهمة' : 'مهمة جديدة',
    build: (ctx) => {
      const text = input({ value: t?.text || '', required: true, maxlength: 160, placeholder: 'ما المطلوب؟' });
      const status = select(STATUSES, { value: t ? taskStatus(t) : opts.status || 'todo' });
      const due = input({ type: 'date', value: toInputDate(t ? t.due : opts.due) });
      const prio = select(PRIORITIES, { value: t?.priority || 'med' });
      const proj = select([['', '— بدون مشروع —'], ...state.projects.filter((p) => p.status !== 'dropped').map((p) => [p.id, `${p.emoji || '📁'} ${p.name}`])], { value: t?.projectId || opts.projectId || '' });
      const rep = select(REPEATS, { value: t?.repeat || '' });
      const tags = input({ value: (t?.tags || []).join('، '), placeholder: 'تصميم، عاجل', maxlength: 120 });
      const notes = textarea({ rows: 3, value: t?.notes || '', maxlength: 800, placeholder: 'تفاصيل أو روابط' });
      const today = h('input', { type: 'checkbox', checked: !!t?.today });
      const form = h('form', { class: 'form', onSubmit: async (e) => {
        e.preventDefault();
        const label = text.value.trim();
        if (!label) return;
        const others = openToday().filter((x) => x.id !== t?.id).length;
        if (today.checked && status.value !== 'done' && others >= MAX_TODAY) { today.checked = false; return toast('اليوم ممتلئ (٥ أولويات). خلّص حاجة الأول.'); }
        const data = t || { status: 'todo', done: false };
        Object.assign(data, {
          text: label, due: fromInputDate(due.value), priority: prio.value, projectId: proj.value || null, repeat: rep.value,
          tags: tags.value.split(/[,،]/).map((x) => x.trim()).filter(Boolean), notes: notes.value.trim(), today: today.checked,
        });
        if (!t) await save('tasks', data, { silent: true });
        await setTaskStatus(data, status.value);
        toast(t ? 'اتحفظت المهمة' : 'اتضافت المهمة');
        ctx.close();
      } },
        field('المهمة', text),
        h('div', { class: 'grid-2' }, field('الحالة', status), field('الأولوية', prio)),
        h('div', { class: 'grid-2' }, field('تاريخ الاستحقاق', due), field('التكرار', rep, 'لما تخلّصها تتولّد النسخة القادمة تلقائياً')),
        field('المشروع', proj),
        field('الوسوم', tags, 'افصل بينها بفاصلة'),
        field('ملاحظات', notes),
        h('label', { class: 'check-line' }, today, h('span', null, 'ضمّها لأولويات اليوم')),
        actionsRow(
          h('button', { class: 'btn btn-primary', type: 'submit' }, icon('check', 18), 'حفظ'),
          h('button', { class: 'btn', type: 'button', onClick: ctx.close }, 'إلغاء'),
          t ? h('button', { class: 'btn btn-danger', type: 'button', style: { marginInlineStart: 'auto' }, onClick: async () => {
            const it = await remove('tasks', t.id);
            ctx.close();
            undoToast('اتحذفت المهمة', () => save('tasks', it));
          } }, icon('trash', 18), 'حذف') : null));
      return form;
    },
  });
}

export function dayDrawer(ts) {
  openDrawer({
    title: fmtDate(ts),
    build: (ctx) => {
      const tasks = state.tasks.filter((t) => t.due && startOfDay(t.due) === ts);
      const invs = state.prefs.freelance ? state.invoices.filter((d) => d.type === 'invoice' && d.status === 'sent' && d.dueAt && startOfDay(d.dueAt) === ts) : [];
      return h('div', { class: 'stack' },
        tasks.length ? h('div', null, tasks.map((t) => h('div', { class: 'task-row' + (t.done ? ' done' : '') },
          h('button', { class: 'check', type: 'button', 'aria-pressed': String(!!t.done), 'aria-label': 'تم', onClick: async () => { await setTaskStatus(t, t.done ? 'todo' : 'done'); ctx.close(); dayDrawer(ts); } }, icon('check', 16)),
          h('button', { class: 'task-text', type: 'button', style: { background: 'none', border: 0, textAlign: 'start', padding: 0 }, onClick: () => { ctx.close(); setTimeout(() => taskDrawer(t), 280); } }, t.text)))) : h('p', { class: 'muted' }, 'مفيش مهام في اليوم ده.'),
        invs.length ? h('div', null, h('h3', null, 'فواتير مستحقة'), invs.map((d) => h('div', { class: 'list-row' }, h('span', { class: 'grow' }, d.number), h('strong', { class: 'num' }, money(docTotals(d).total, d.currency, d.lang))))) : null,
        h('button', { class: 'btn btn-primary', type: 'button', onClick: () => { ctx.close(); setTimeout(() => taskDrawer(null, { due: ts }), 280); } }, icon('plus', 18), 'مهمة جديدة لهذا اليوم'));
    },
  });
}

/* ---------- فلاتر وفرز ---------- */
function filtered() {
  const f = vp(), s = q.trim().toLowerCase();
  return state.tasks.filter((t) => {
    if (f.status !== 'all' && f.view === 'table' && taskStatus(t) !== f.status) return false;
    if (f.project && t.projectId !== f.project) return false;
    if (f.priority && (t.priority || 'med') !== f.priority) return false;
    if (f.tag && !(t.tags || []).includes(f.tag)) return false;
    if (s && !`${t.text} ${(t.tags || []).join(' ')}`.toLowerCase().includes(s)) return false;
    return true;
  });
}
function sorted(list) {
  const f = vp();
  const keys = { due: (t) => t.due ?? Infinity, priority: (t) => PRIORITY_ORDER[t.priority || 'med'], status: (t) => STATUS_ORDER[taskStatus(t)], text: (t) => t.text };
  const key = keys[f.sort] || keys.due;
  return [...list].sort((a, b) => { const x = key(a), y = key(b); return (x < y ? -1 : x > y ? 1 : 0) * f.dir || a.createdAt - b.createdAt; });
}

function dueChip(t) {
  if (!t.due) return null;
  const late = !t.done && t.due < startOfDay();
  return h('span', { class: 'badge ' + (late ? 'danger' : 'mute') }, icon('calendar', 12), relDay(t.due));
}
const projPill = (p) => (p ? h('span', { class: 'pill', style: { '--pc': colorOf(p) } }, p.emoji || '📁', ' ', p.name) : null);

/* ---------- Board ---------- */
function card(t) {
  const p = t.projectId ? find('projects', t.projectId) : null;
  const next = { todo: 'doing', doing: 'done' }[taskStatus(t)];
  const el = h('article', {
    class: 'tcard' + (t.done ? ' done' : ''), draggable: 'true', tabindex: '0', role: 'button', 'aria-label': t.text,
    style: { '--pc': p ? colorOf(p) : 'var(--line)' },
    onClick: () => taskDrawer(t), onKeydown: (e) => { if (e.key === 'Enter') taskDrawer(t); },
  },
    h('div', { class: 'tcard-top' },
      h('span', { class: 'tcard-text' }, t.text),
      next ? h('button', { class: 'icon-btn sm', type: 'button', 'aria-label': next === 'done' ? 'تم' : 'ابدأ العمل', onClick: (e) => { e.stopPropagation(); setTaskStatus(t, next); } }, icon(next === 'done' ? 'check' : 'arrow', 16)) : null),
    h('div', { class: 'tcard-meta' },
      projPill(p), t.priority === 'high' ? badge('عالية', 'danger') : null, dueChip(t),
      t.repeat ? h('span', { class: 'badge mute', title: 'متكررة' }, icon('repeat', 12)) : null,
      t.today ? h('span', { class: 'badge', title: 'أولوية اليوم' }, icon('star', 12)) : null,
      (t.tags || []).map((g) => h('span', { class: 'badge mute' }, '#' + g))));
  el.addEventListener('dragstart', (e) => { e.dataTransfer.setData('text/plain', t.id); e.dataTransfer.effectAllowed = 'move'; el.classList.add('dragging'); });
  el.addEventListener('dragend', () => el.classList.remove('dragging'));
  return el;
}

function boardView(list) {
  return h('div', { class: 'board' }, STATUSES.map(([k, label]) => {
    let items = list.filter((t) => taskStatus(t) === k);
    items = k === 'done' ? items.sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0)) : sorted(items);
    const col = h('section', { class: 'col', 'aria-label': label },
      h('header', { class: 'col-head' }, h('span', { class: 'col-dot col-' + k }), h('strong', null, label), h('span', { class: 'badge mute num' }, num(items.length)),
        h('button', { class: 'icon-btn sm', type: 'button', style: { marginInlineStart: 'auto' }, 'aria-label': `مهمة جديدة في ${label}`, onClick: () => taskDrawer(null, { status: k }) }, icon('plus', 18))),
      h('div', { class: 'col-body' }, items.length ? items.map(card) : h('p', { class: 'muted small col-empty' }, 'اسحب مهمة هنا')));
    col.addEventListener('dragover', (e) => { e.preventDefault(); col.classList.add('over'); });
    col.addEventListener('dragleave', (e) => { if (!col.contains(e.relatedTarget)) col.classList.remove('over'); });
    col.addEventListener('drop', async (e) => {
      e.preventDefault(); col.classList.remove('over');
      const t = find('tasks', e.dataTransfer.getData('text/plain'));
      if (t && taskStatus(t) !== k) await setTaskStatus(t, k);
    });
    return col;
  }));
}

/* ---------- Table ---------- */
function tableView(list) {
  const f = vp();
  const rows = sorted(list);
  const th = (key, label) => h('th', null, h('button', { class: 'th-btn', type: 'button', onClick: () => setVp({ sort: key, dir: f.sort === key ? -f.dir : 1 }) }, label, f.sort === key ? icon(f.dir === 1 ? 'up' : 'down', 14) : null));
  const cycle = { todo: 'doing', doing: 'done', done: 'todo' };
  return h('div', { class: 'card table-wrap', style: { padding: 0 } }, rows.length ? h('table', { class: 'tbl tasks-tbl' },
    h('thead', null, h('tr', null, h('th', { style: { width: '44px' } }), th('text', 'المهمة'), h('th', { class: 'hide-sm' }, 'المشروع'), th('status', 'الحالة'), th('priority', 'الأولوية'), th('due', 'الاستحقاق'))),
    h('tbody', null, rows.map((t) => {
      const p = t.projectId ? find('projects', t.projectId) : null, st = taskStatus(t);
      return h('tr', { class: t.done ? 'done' : '' },
        h('td', null, h('button', { class: 'check', type: 'button', 'aria-pressed': String(!!t.done), 'aria-label': 'تم', onClick: () => setTaskStatus(t, t.done ? 'todo' : 'done') }, icon('check', 16))),
        h('td', null, h('button', { class: 'cell-link', type: 'button', onClick: () => taskDrawer(t) }, t.text),
          (t.tags || []).length ? h('div', { class: 'row', style: { gap: '4px', marginTop: '2px' } }, t.tags.map((g) => h('span', { class: 'badge mute' }, '#' + g))) : null),
        h('td', { class: 'hide-sm' }, projPill(p)),
        h('td', null, h('button', { class: 'badge-btn', type: 'button', 'aria-label': 'تغيير الحالة', onClick: () => setTaskStatus(t, cycle[st]) }, badge(STATUSES.find((x) => x[0] === st)[1], st === 'done' ? '' : st === 'doing' ? 'warn' : 'mute'))),
        h('td', null, badge(...PRIO[t.priority || 'med'])),
        h('td', { class: 'num' }, dueChip(t) || h('span', { class: 'muted' }, '—')));
    }))) : emptyState('مفيش مهام مطابقة', 'غيّر الفلاتر أو أضف مهمة جديدة.', null, 'list'));
}

/* ---------- Calendar ---------- */
function calendarView(list) {
  const y = cursor.getFullYear(), m = cursor.getMonth();
  const first = new Date(y, m, 1), daysIn = new Date(y, m + 1, 0).getDate();
  const off = (first.getDay() - 6 + 7) % 7;               // الأسبوع يبدأ السبت
  const start = addDays(first.getTime(), -off);
  const rowsN = Math.ceil((off + daysIn) / 7);
  const todayTs = startOfDay();
  const by = new Map();
  const push = (ts, item) => { const k = startOfDay(ts); if (!by.has(k)) by.set(k, []); by.get(k).push(item); };
  list.filter((t) => t.due).forEach((t) => push(t.due, { t }));
  if (state.prefs.freelance) state.invoices.filter((d) => d.type === 'invoice' && d.status === 'sent' && d.dueAt).forEach((d) => push(d.dueAt, { d }));

  const chip = (it) => it.t
    ? h('button', { class: 'cal-chip' + (it.t.done ? ' done' : ''), type: 'button', title: it.t.text, style: { '--pc': it.t.projectId ? colorOf(find('projects', it.t.projectId)) : 'var(--c-slate)' }, onClick: (e) => { e.stopPropagation(); taskDrawer(it.t); } }, it.t.text)
    : h('button', { class: 'cal-chip inv', type: 'button', title: it.d.number, onClick: (e) => { e.stopPropagation(); location.hash = '#/finance'; } }, '🧾 ', it.d.number);

  const wd = new Intl.DateTimeFormat('ar-EG', { weekday: 'short' });
  const cells = [];
  for (let i = 0; i < rowsN * 7; i++) {
    const ts = addDays(start, i), items = by.get(ts) || [], inMonth = new Date(ts).getMonth() === m;
    cells.push(h('div', {
      class: 'cal-cell' + (inMonth ? '' : ' out') + (ts === todayTs ? ' today' : ''), role: 'gridcell',
      onClick: () => (items.length ? dayDrawer(ts) : taskDrawer(null, { due: ts })),
    },
      h('span', { class: 'cal-num' }, num(new Date(ts).getDate())),
      h('div', { class: 'cal-items' }, items.slice(0, 3).map(chip)),
      items.length > 3 ? h('span', { class: 'cal-more' }, `+${num(items.length - 3)}`) : null));
  }
  const unscheduled = list.filter((t) => !t.due && !t.done);
  const nav = (n) => { cursor = new Date(y, m + n, 1); emit(); };
  return h('div', { class: 'stack' },
    h('div', { class: 'card flat' },
      h('div', { class: 'row between', style: { marginBottom: 'var(--s2)' } },
        h('h2', null, new Intl.DateTimeFormat('ar-EG', { month: 'long', year: 'numeric' }).format(first)),
        h('div', { class: 'row' },
          h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'الشهر السابق', onClick: () => nav(-1) }, icon('chevr', 20)),
          h('button', { class: 'btn btn-sm', type: 'button', onClick: () => { cursor = new Date(new Date().getFullYear(), new Date().getMonth(), 1); emit(); } }, 'اليوم'),
          h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'الشهر التالي', onClick: () => nav(1) }, icon('chevl', 20)))),
      h('div', { class: 'cal', role: 'grid' },
        Array.from({ length: 7 }, (_, i) => h('div', { class: 'cal-wd', role: 'columnheader' }, wd.format(addDays(start, i)))), cells)),
    unscheduled.length ? h('div', { class: 'card' }, h('h3', { style: { marginBottom: 'var(--s1)' } }, `بدون تاريخ (${num(unscheduled.length)})`),
      h('div', { class: 'row' }, unscheduled.map((t) => h('button', { class: 'chip', type: 'button', onClick: () => taskDrawer(t) }, t.text)))) : null);
}

/* ---------- الصفحة ---------- */
export function render(view) {
  const f = vp();
  const tags = [...new Set(state.tasks.flatMap((t) => t.tags || []))];
  const list = filtered();

  view.appendChild(pageHead('المهام', `${num(state.tasks.filter((t) => !t.done).length)} مهمة مفتوحة · نفس البيانات بثلاث طرق عرض`,
    h('button', { class: 'btn btn-primary', type: 'button', onClick: () => taskDrawer() }, icon('plus', 18), 'مهمة جديدة')));

  const quick = input({ placeholder: 'أضف مهمة بسرعة… ثم Enter', maxlength: 160, 'aria-label': 'مهمة سريعة' });
  quick.addEventListener('keydown', async (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const text = quick.value.trim();
    if (text) { quick.value = ''; await save('tasks', { text, status: 'todo', done: false, priority: 'med', tags: [] }); }
  });
  view.appendChild(h('div', { class: 'card flat', style: { padding: 'var(--s1) var(--s2)', marginBottom: 'var(--s2)' } }, quick));

  const views = [['table', 'جدول', 'list'], ['board', 'لوحة', 'columns'], ['calendar', 'تقويم', 'calendar']];
  view.appendChild(h('div', { class: 'tabs', role: 'tablist', 'aria-label': 'طريقة العرض' }, views.map(([k, l, ic]) =>
    h('button', { class: 'tab', role: 'tab', type: 'button', 'aria-selected': String(f.view === k), onClick: () => setVp({ view: k }) }, icon(ic, 16), ' ', l))));

  const search = input({ type: 'search', value: q, placeholder: 'بحث…', 'aria-label': 'بحث في المهام' });
  let timer;
  search.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { q = search.value; emit(); }, 250); });
  const projSel = select([['', 'كل المشاريع'], ...state.projects.map((p) => [p.id, `${p.emoji || '📁'} ${p.name}`])], { value: f.project, 'aria-label': 'فلتر المشروع' });
  const prioSel = select([['', 'كل الأولويات'], ...PRIORITIES], { value: f.priority, 'aria-label': 'فلتر الأولوية' });
  const tagSel = select([['', 'كل الوسوم'], ...tags.map((g) => [g, '#' + g])], { value: f.tag, 'aria-label': 'فلتر الوسم' });
  projSel.addEventListener('change', () => setVp({ project: projSel.value }));
  prioSel.addEventListener('change', () => setVp({ priority: prioSel.value }));
  tagSel.addEventListener('change', () => setVp({ tag: tagSel.value }));
  const dirty = f.project || f.priority || f.tag || q || (f.view === 'table' && f.status !== 'all');
  view.appendChild(h('div', { class: 'filters' },
    h('div', { class: 'grow', style: { minWidth: '160px' } }, search), projSel, prioSel, tags.length ? tagSel : null,
    dirty ? h('button', { class: 'btn btn-sm btn-ghost', type: 'button', onClick: () => { q = ''; setVp({ project: '', priority: '', tag: '', status: 'all' }); } }, icon('x', 14), 'مسح') : null));

  if (f.view === 'table') {
    view.appendChild(h('div', { class: 'chips', style: { marginBottom: 'var(--s2)' } }, [['all', 'الكل'], ...STATUSES].map(([k, l]) =>
      h('button', { class: 'chip', type: 'button', 'aria-pressed': String(f.status === k), onClick: () => setVp({ status: k }) }, l))));
  }
  view.appendChild(f.view === 'table' ? tableView(list) : f.view === 'calendar' ? calendarView(list) : boardView(list));
}
