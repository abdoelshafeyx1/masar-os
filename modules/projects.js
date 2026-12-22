// المشاريع: مشروع واحد نشط + ملاحظة الاستئناف + رف المشاريع
import { h, icon, pageHead, emptyState, toast, undoToast, openDrawer, actionsRow, field, input, textarea, select, badge } from '../core/ui.js';
import { state, save, remove, emit, uid, activeProject, find } from '../core/state.js';
import { progress, stepsLeftText, revInfo, num, fmtDate, money, CURRENCIES } from '../core/domain.js';

let shelfTab = 'waiting';
const STATUS_LABEL = { active: 'نشط', waiting: 'في الانتظار', done: 'مكتمل', dropped: 'متخلّى عنه بوعي' };

/* ---------- إجراءات ---------- */
async function setStatus(p, status) {
  const prev = p.status;
  p.status = status;
  if (status === 'done') p.doneAt = Date.now();
  if (status === 'dropped') p.droppedAt = Date.now();
  await save('projects', p);
  const msg = { waiting: 'اتعلّق المشروع. ملاحظة الاستئناف محفوظة.', done: 'مبروك. خلّصت مشروع كامل.', dropped: 'قرار واعي ومحترم. ممكن ترجعله أي وقت.' }[status];
  undoToast(msg, () => { p.status = prev; save('projects', p); });
}

export async function activate(p) {
  const cur = activeProject();
  if (cur && cur.id !== p.id) { cur.status = 'waiting'; await save('projects', cur, { silent: true }); }
  p.status = 'active';
  await save('projects', p);
  toast(cur && cur.id !== p.id ? `«${cur.name}» اتعلّق وبقى «${p.name}» هو النشط` : `«${p.name}» هو المشروع النشط`);
}

async function dropProject(p) {
  const item = await remove('projects', p.id);
  const tasks = state.tasks.filter((t) => t.projectId === p.id);
  undoToast('اتحذف المشروع', () => save('projects', item));
  return tasks;
}

/* ---------- نموذج مشروع جديد / تعديل ---------- */
export function newProjectDrawer(opts = {}) {
  projectDrawer(null, opts);
}
export function projectDrawer(p, opts = {}) {
  const fl = state.prefs.freelance;
  const isNew = !p;
  openDrawer({
    title: isNew ? 'مشروع جديد' : 'تعديل المشروع',
    build: (ctx) => {
      const name = input({ value: p?.name || '', required: true, maxlength: 80, placeholder: 'اسم المشروع' });
      const done = textarea({ rows: 2, value: p?.doneMeans || '', placeholder: 'متى أقول إن المشروع انتهى؟', maxlength: 240 });
      const next = textarea({ rows: 2, value: p?.nextStep || '', placeholder: 'أول خطوة صغيرة ممكنة', maxlength: 240 });
      const clientSel = select([['', '— بدون عميل —'], ...state.clients.map((c) => [c.id, c.name])], { value: p?.clientId ?? opts.clientId ?? '' });
      const price = input({ type: 'number', min: 0, step: 'any', value: p?.price ?? '', inputmode: 'decimal', placeholder: '0' });
      const cur = select(Object.keys(CURRENCIES).map((k) => [k, k]), { value: p?.currency || state.prefs.identity.currency });
      const free = input({ type: 'number', min: 0, max: 50, value: p?.freeRevs ?? 2 });
      const rp = input({ type: 'number', min: 0, step: 'any', value: p?.revPrice ?? '', inputmode: 'decimal', placeholder: '0' });
      const start = h('input', { type: 'checkbox', checked: isNew && !activeProject() });
      const form = h('form', { class: 'form', onSubmit: async (e) => {
        e.preventDefault();
        const data = p || { status: 'waiting', steps: [], revisions: [] };
        Object.assign(data, { name: name.value.trim(), doneMeans: done.value.trim(), nextStep: next.value.trim() });
        if (fl) Object.assign(data, { clientId: clientSel.value || null, price: Number(price.value) || 0, currency: cur.value, freeRevs: Number(free.value) || 0, revPrice: Number(rp.value) || 0 });
        if (!data.name) return;
        const saved = await save('projects', data);
        if (isNew && start.checked) await activate(saved); else toast(isNew ? 'اتضاف على الرف' : 'اتحفظت التعديلات');
        ctx.close();
      } },
        field('اسم المشروع', name),
        field('معنى انتهى', done, 'جملة واحدة واضحة تحدد خط النهاية'),
        field('الخطوة القادمة', next),
        fl ? h('div', { class: 'stack' },
          field('العميل', clientSel),
          h('div', { class: 'grid-2' }, field('السعر', price), field('العملة', cur)),
          h('div', { class: 'grid-2' }, field('تعديلات مجانية', free), field('سعر التعديل الإضافي', rp))) : null,
        isNew ? h('label', { class: 'check-line' }, start, h('span', null, 'ابدأ بيه دلوقتي (المشروع النشط الحالي هيتعلّق)')) : null,
        actionsRow(h('button', { class: 'btn btn-primary', type: 'submit' }, icon('check', 18), 'حفظ'),
          h('button', { class: 'btn', type: 'button', onClick: ctx.close }, 'إلغاء')));
      return form;
    },
  });
}

/* ---------- بطاقة المشروع النشط ---------- */
function autosave(el, p, key) {
  el.addEventListener('change', () => { p[key] = el.value.trim(); save('projects', p, { silent: true }); });
}

function stepRow(p, s) {
  return h('div', { class: 'task-row' + (s.done ? ' done' : '') },
    h('button', { class: 'check', type: 'button', 'aria-pressed': String(!!s.done), 'aria-label': s.done ? 'إلغاء' : 'تم', onClick: async () => {
      s.done = !s.done;
      state.tasks.filter((t) => t.stepId === s.id).forEach((t) => { t.done = s.done; t.doneAt = s.done ? Date.now() : null; save('tasks', t, { silent: true }); });
      await save('projects', p);
    } }, icon('check', 16)),
    h('div', { class: 'task-text' }, s.text),
    h('button', { class: 'icon-btn danger', type: 'button', 'aria-label': 'حذف الخطوة', onClick: async () => {
      const idx = p.steps.indexOf(s);
      p.steps.splice(idx, 1);
      await save('projects', p);
      undoToast('اتحذفت الخطوة', () => { p.steps.splice(idx, 0, s); save('projects', p); });
    } }, icon('trash', 18)));
}

function activeCard(p) {
  const pr = progress(p);
  const fl = state.prefs.freelance;
  const client = p.clientId ? find('clients', p.clientId) : null;
  const goal = textarea({ rows: 2, value: p.goal || '', placeholder: 'هدف اليوم في المشروع ده…', 'aria-label': 'هدف اليوم', maxlength: 240 });
  const dm = textarea({ rows: 2, value: p.doneMeans || '', placeholder: 'متى أقول إن المشروع انتهى؟', 'aria-label': 'معنى انتهى', maxlength: 240 });
  const ld = textarea({ rows: 2, value: p.lastDone || '', placeholder: 'ما الذي أنجزته آخر مرة؟', 'aria-label': 'آخر ما أنجزته', maxlength: 240 });
  const nx = textarea({ rows: 2, value: p.nextStep || '', placeholder: 'أصغر خطوة ممكنة بعد كده', 'aria-label': 'الخطوة القادمة', maxlength: 240 });
  autosave(goal, p, 'goal'); autosave(dm, p, 'doneMeans'); autosave(ld, p, 'lastDone'); autosave(nx, p, 'nextStep');

  const stepField = input({ placeholder: 'أضف خطوة صغيرة…', maxlength: 140, 'aria-label': 'خطوة جديدة' });
  const addStep = async () => {
    const t = stepField.value.trim();
    if (!t) return;
    p.steps = [...(p.steps || []), { id: uid(), text: t, done: false }];
    stepField.value = '';
    await save('projects', p);
    document.querySelector('[aria-label="خطوة جديدة"]')?.focus();
  };
  stepField.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addStep(); } });

  const info = revInfo(p);
  const near = pr.total > 0 && pr.pct >= 70 && pr.left > 0;

  return h('section', { class: 'card stack', 'aria-label': 'المشروع النشط' },
    h('div', { class: 'card-head', style: { marginBottom: 0 } },
      h('div', null, h('span', { class: 'badge' }, 'المشروع النشط'), h('h2', { style: { marginTop: '6px' } }, p.name),
        client ? h('p', { class: 'muted small' }, client.name) : null),
      h('div', { class: 'row' },
        h('button', { class: 'btn btn-primary', type: 'button', onClick: () => import('./focus.js').then((m) => m.startFocus({ projectId: p.id, minutes: 2 })) }, icon('play', 18), 'ابدأ تركيز'),
        h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'تعديل المشروع', onClick: () => projectDrawer(p) }, icon('edit', 18)))),

    h('div', { class: 'stack-sm' },
      h('div', { class: 'row between' },
        h('span', { class: 'field-label' }, 'التقدم'),
        h('span', { class: 'num muted small' }, pr.total ? `${num(pr.done)} / ${num(pr.total)} خطوات · ${num(pr.pct)}%` : 'لسه مفيش خطوات')),
      h('div', { class: 'progress big', role: 'progressbar', 'aria-valuenow': pr.pct, 'aria-valuemin': 0, 'aria-valuemax': 100 }, h('i', { style: { width: pr.pct + '%' } })),
      near ? h('div', { class: 'countdown' }, icon('timer', 16), stepsLeftText(pr.left)) : null,
      pr.total && !pr.left ? h('div', { class: 'countdown ok' }, icon('check', 16), 'كل الخطوات خلصت. جاهز تعلن الإنجاز.') : null),

    h('div', { class: 'grid-2' },
      h('label', { class: 'field' }, h('span', { class: 'field-label' }, 'هدف اليوم'), goal),
      h('label', { class: 'field' }, h('span', { class: 'field-label' }, 'معنى انتهى'), dm)),

    h('div', { class: 'note-box stack-sm' },
      h('strong', null, 'ملاحظة الاستئناف'),
      h('div', { class: 'grid-2' },
        h('label', { class: 'field' }, h('span', { class: 'field-label' }, 'آخر ما أنجزته'), ld),
        h('label', { class: 'field' }, h('span', { class: 'field-label' }, 'الخطوة القادمة'), nx))),

    h('div', null,
      h('span', { class: 'field-label' }, 'الخطوات'),
      p.steps?.length ? h('div', null, p.steps.map((s) => stepRow(p, s))) : h('p', { class: 'muted small' }, 'قسّم المشروع لخطوات صغيرة. كل خطوة أقل من ساعة.'),
      h('div', { class: 'inline-add sp-top' }, stepField, h('button', { class: 'btn', type: 'button', onClick: addStep, 'aria-label': 'إضافة خطوة' }, icon('plus', 18)))),

    fl ? h('div', { class: 'card soft flat row between' },
      h('div', null, h('strong', null, 'التعديلات'),
        h('p', { class: 'muted small' }, `${num(info.used)} مسجّلة · ${info.freeLeft ? `${num(info.freeLeft)} مجانية متبقية` : 'المجانية خلصت'}${info.unbilled.length ? ` · ${num(info.unbilled.length)} إضافية لسه ماتحاسبتش` : ''}`)),
      h('button', { class: 'btn btn-sm', type: 'button', onClick: () => import('./clients.js').then((m) => m.revisionDrawer(p)) }, icon('edit', 16), 'سجّل تعديل')) : null,

    h('div', { class: 'row' },
      h('button', { class: 'btn', type: 'button', onClick: () => setStatus(p, 'waiting') }, 'علّق المشروع'),
      h('button', { class: 'btn btn-soft', type: 'button', onClick: () => setStatus(p, 'done') }, icon('check', 18), 'أنجزته'),
      h('button', { class: 'btn btn-ghost', type: 'button', onClick: () => setStatus(p, 'dropped') }, 'تخلّى عنه بوعي')));
}

/* ---------- الرف ---------- */
function shelf() {
  const tabs = [['waiting', 'في الانتظار'], ['done', 'مكتملة'], ['dropped', 'متخلّى عنها']];
  const list = state.projects.filter((p) => p.status === shelfTab).sort((a, b) => b.updatedAt - a.updatedAt);
  return h('section', { class: 'sp-top', style: { marginTop: 'var(--s3)' }, 'aria-label': 'رف المشاريع' },
    h('h2', { style: { marginBottom: 'var(--s1)' } }, 'الرف'),
    h('div', { class: 'tabs', role: 'tablist' }, tabs.map(([k, l]) => h('button', {
      class: 'tab', role: 'tab', type: 'button', 'aria-selected': String(shelfTab === k),
      onClick: () => { shelfTab = k; emit(); },
    }, `${l} (${num(state.projects.filter((p) => p.status === k).length)})`))),
    h('div', { class: 'card' },
      list.length ? list.map((p) => {
        const pr = progress(p);
        const when = p.status === 'done' ? `اكتمل ${fmtDate(p.doneAt)}` : p.status === 'dropped' ? `اتخذت قرار بالتخلّي ${fmtDate(p.droppedAt)}. مفيش فشل هنا.` : '';
        return h('div', { class: 'list-row' },
          h('div', { class: 'grow' },
            h('strong', null, p.name),
            p.nextStep && p.status !== 'done' ? h('p', { class: 'muted small' }, 'الخطوة القادمة: ', p.nextStep) : null,
            p.lastDone ? h('p', { class: 'muted small' }, 'آخر ما تم: ', p.lastDone) : null,
            when ? h('p', { class: 'muted tiny' }, when) : null,
            pr.total ? h('div', { class: 'progress', style: { marginTop: '6px', maxWidth: '240px' } }, h('i', { style: { width: pr.pct + '%' } })) : null),
          h('div', { class: 'row' },
            h('button', { class: 'btn btn-soft btn-sm', type: 'button', onClick: () => activate(p) }, p.status === 'waiting' ? 'استأنف' : 'أعد فتحه'),
            h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'تعديل', onClick: () => projectDrawer(p) }, icon('edit', 18)),
            h('button', { class: 'icon-btn danger', type: 'button', 'aria-label': 'حذف', onClick: () => dropProject(p) }, icon('trash', 18))));
      }) : emptyState('مفيش حاجة هنا', shelfTab === 'waiting' ? 'المشاريع اللي بتعلّقها هتستنى هنا ومعاها ملاحظة الاستئناف.' : '', null, 'folder')));
}

export function render(view) {
  const p = activeProject();
  view.appendChild(pageHead('المشاريع', 'مشروع واحد في الواجهة. الباقي على الرف ومعاه ملاحظة استئناف.',
    h('button', { class: 'btn btn-primary', type: 'button', onClick: () => newProjectDrawer() }, icon('plus', 18), 'مشروع جديد')));
  view.appendChild(p ? activeCard(p) : h('div', { class: 'card' }, emptyState('مفيش مشروع نشط', 'استأنف مشروع من الرف أو ابدأ واحد جديد.',
    h('button', { class: 'btn btn-primary', type: 'button', onClick: () => newProjectDrawer() }, icon('plus', 18), 'مشروع جديد'), 'folder')));
  view.appendChild(shelf());
}
