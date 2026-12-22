// صندوق تفريغ الدماغ: فرّغ الآن ورتّب بعدين
import { h, icon, pageHead, emptyState, toast, undoToast, textarea } from '../core/ui.js';
import { state, save, remove, activeProject, uid, emit } from '../core/state.js';
import { addTodayTask } from './today.js';

export async function addInboxText(text) {
  const lines = (text || '').split('\n').map((s) => s.trim()).filter(Boolean);
  for (const t of lines) await save('inbox', { text: t }, { silent: true });
  if (lines.length) { emit(); toast(lines.length > 1 ? `اتضافت ${lines.length} أفكار` : 'اتفرّغت. كمّل.'); }
}

async function drop(item) {
  const it = await remove('inbox', item.id);
  undoToast('اتحذفت الفكرة', () => save('inbox', it));
}

async function toToday(item) {
  const ok = await addTodayTask(item.text);
  if (ok) { await remove('inbox', item.id); toast('اتنقلت لمهام اليوم'); }
}

async function toProject(item) {
  const p = activeProject();
  if (!p) return toast('مفيش مشروع نشط. اختار مشروع الأول.');
  p.steps = [...(p.steps || []), { id: uid(), text: item.text, done: false }];
  await save('projects', p, { silent: true });
  await remove('inbox', item.id);
  toast(`اتضافت كخطوة في «${p.name}»`);
}

export function render(view) {
  const p = activeProject();
  const box = textarea({ rows: 2, placeholder: 'اكتب أي حاجة في دماغك… (Enter للإضافة، Shift+Enter لسطر جديد)', 'aria-label': 'فكرة جديدة', maxlength: 600 });
  const add = async () => { const v = box.value; box.value = ''; await addInboxText(v); box.focus(); };
  box.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); add(); } });

  view.appendChild(pageHead('صندوق الأفكار', 'فرّغ دماغك هنا بدون ترتيب. القرار بعدين.'));
  view.appendChild(h('div', { class: 'card stack-sm' },
    box,
    h('div', { class: 'row between' },
      h('span', { class: 'muted small' }, 'ممكن تلصق عدة أسطر وكل سطر يبقى فكرة'),
      h('button', { class: 'btn btn-primary', type: 'button', onClick: add }, icon('plus', 18), 'أضف'))));

  const items = [...state.inbox].sort((a, b) => b.createdAt - a.createdAt);
  view.appendChild(h('div', { class: 'card', style: { marginTop: 'var(--s2)' } },
    items.length
      ? items.map((it) => h('div', { class: 'list-row' },
          h('div', { class: 'grow', style: { overflowWrap: 'anywhere' } }, it.text),
          h('div', { class: 'row' },
            h('button', { class: 'btn btn-soft btn-sm', type: 'button', onClick: () => toToday(it) }, icon('sun', 16), 'لمهمة اليوم'),
            p ? h('button', { class: 'btn btn-sm', type: 'button', title: p.name, onClick: () => toProject(it) }, icon('folder', 16), 'للمشروع النشط') : null,
            h('button', { class: 'icon-btn danger', type: 'button', 'aria-label': 'حذف', onClick: () => drop(it) }, icon('trash', 18)))))
      : emptyState('الصندوق فاضي', 'أي فكرة مشتتة تيجي في بالك وإنت شغال، اكتبها هنا وارجع لشغلك.', null, 'inbox')));
}
