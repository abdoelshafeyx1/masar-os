// شاشة اليوم: تحية + أين توقفت؟ + أهم 5 أولويات كحد أقصى
import { h, icon, pageHead, emptyState, toast, undoToast, input } from '../core/ui.js';
import { state, save, remove, activeProject, find } from '../core/state.js';
import { greeting, isToday, num, fmtDate, progress, stepsLeftText } from '../core/domain.js';
import { go } from '../core/router.js';

const MAX_OPEN = 5;
const openTasks = () => state.tasks.filter((t) => t.today && !t.done);

export async function addTodayTask(text, extra = {}) {
  text = (text || '').trim();
  if (!text) return;
  if (openTasks().length >= MAX_OPEN) { toast('اليوم ممتلئ (٥ أولويات). خلّص حاجة الأول أو أجّل واحدة.'); return false; }
  await save('tasks', { text, today: true, done: false, ...extra });
  return true;
}

async function toggle(t) {
  t.done = !t.done;
  t.doneAt = t.done ? Date.now() : null;
  if (t.stepId && t.projectId) {
    const p = find('projects', t.projectId);
    const s = p?.steps.find((x) => x.id === t.stepId);
    if (s) { s.done = t.done; await save('projects', p, { silent: true }); }
  }
  await save('tasks', t);
}

async function drop(t) {
  const item = await remove('tasks', t.id);
  undoToast('اتحذفت المهمة', () => save('tasks', item));
}

function taskRow(t) {
  const proj = t.projectId ? find('projects', t.projectId) : null;
  return h('div', { class: 'task-row' + (t.done ? ' done' : '') },
    h('button', { class: 'check', type: 'button', 'aria-pressed': String(!!t.done), 'aria-label': t.done ? 'إلغاء الإنجاز' : 'تم', onClick: () => toggle(t) }, icon('check', 16)),
    h('div', { class: 'task-text' }, t.text, proj ? h('span', { class: 'muted tiny' }, ' · ', proj.name) : null),
    h('button', { class: 'icon-btn danger', type: 'button', 'aria-label': 'حذف', onClick: () => drop(t) }, icon('trash', 18)));
}

export function render(view) {
  const p = activeProject();
  const name = state.prefs.name ? `، ${state.prefs.name}` : '';
  const open = openTasks();
  const doneToday = state.tasks.filter((t) => t.today && t.done && isToday(t.doneAt));
  const mins = Math.round(state.sessions.filter((s) => isToday(s.at)).reduce((a, s) => a + (s.minutes || 0), 0));

  view.appendChild(pageHead(`${greeting()}${name}`, fmtDate(Date.now())));

  /* --- أين توقفت؟ --- */
  if (p) {
    const pr = progress(p);
    view.appendChild(h('section', { class: 'card soft stack-sm', 'aria-label': 'أين توقفت' },
      h('div', { class: 'card-head' }, h('h2', null, 'أين توقفت؟'), h('span', { class: 'badge' }, p.name)),
      h('div', { class: 'resume stack-sm' },
        p.lastDone ? h('p', null, h('span', { class: 'muted' }, 'آخر ما أنجزته: '), p.lastDone) : null,
        h('p', null, h('strong', null, 'الخطوة القادمة: '), p.nextStep || 'لسه ماكتبتش خطوة. اكتب أصغر خطوة ممكنة.'),
        pr.total && pr.left ? h('p', { class: 'muted small' }, stepsLeftText(pr.left)) : null),
      h('div', { class: 'row sp-top' },
        h('button', { class: 'btn btn-primary btn-lg', type: 'button', onClick: () => import('./focus.js').then((m) => m.startFocus({ projectId: p.id, minutes: 2 })) }, icon('play', 18), 'ابدأ دقيقتين بس'),
        h('button', { class: 'btn', type: 'button', onClick: () => go('projects') }, 'افتح المشروع'))));
  } else {
    view.appendChild(h('section', { class: 'card' }, emptyState('مفيش مشروع نشط', 'اختار مشروع واحد تشتغل عليه دلوقتي.',
      h('button', { class: 'btn btn-primary', type: 'button', onClick: () => go('projects') }, icon('folder', 18), 'اذهب للمشاريع'), 'folder')));
  }

  /* --- الأولويات --- */
  const full = open.length >= MAX_OPEN;
  const field = input({ placeholder: full ? 'اليوم ممتلئ' : 'أضف أولوية…', maxlength: 140, 'aria-label': 'أولوية جديدة', disabled: full });
  const add = async () => { if (await addTodayTask(field.value)) field.value = ''; };
  field.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } });

  const nextStep = p?.steps.find((s) => !s.done && !state.tasks.some((t) => t.stepId === s.id && !t.done));
  const list = [...open, ...doneToday];

  view.appendChild(h('section', { class: 'card sp-top', 'aria-label': 'أولويات اليوم', style: { marginTop: 'var(--s2)' } },
    h('div', { class: 'card-head' }, h('h2', null, 'أولويات اليوم'), h('span', { class: 'badge' + (full ? ' warn' : '') }, `${num(open.length)} / ${num(MAX_OPEN)}`)),
    list.length ? h('div', null, list.map(taskRow)) : emptyState('يوم فاضي', 'اختار ٣ لـ ٥ حاجات بس. الباقي مكانه الصندوق.', null, 'sun'),
    open.length === 0 && doneToday.length ? h('p', { class: 'quote sp-top' }, 'خلّصت كل أولويات اليوم. ده إنجاز حقيقي.') : null,
    h('div', { class: 'inline-add sp-top' }, field, h('button', { class: 'btn btn-primary', type: 'button', disabled: full, onClick: add, 'aria-label': 'إضافة' }, icon('plus', 18))),
    nextStep && !full ? h('button', { class: 'btn btn-soft btn-sm sp-top', type: 'button', onClick: () => addTodayTask(nextStep.text, { projectId: p.id, stepId: nextStep.id }) }, icon('arrow', 16), `اسحب خطوة من المشروع: ${nextStep.text}`) : null));

  /* --- إحصاءات خفيفة --- */
  view.appendChild(h('div', { class: 'stat-grid', style: { marginTop: 'var(--s2)' } },
    h('div', { class: 'stat good' }, h('div', { class: 'stat-l' }, 'تركيز اليوم'), h('div', { class: 'stat-v num' }, `${num(mins)} د`)),
    h('a', { class: 'stat', href: '#/inbox', style: { textDecoration: 'none', color: 'inherit' } }, h('div', { class: 'stat-l' }, 'في صندوق الأفكار'), h('div', { class: 'stat-v num' }, num(state.inbox.length))),
    h('div', { class: 'stat' }, h('div', { class: 'stat-l' }, 'أُنجز اليوم'), h('div', { class: 'stat-v num' }, num(doneToday.length)))));
}
