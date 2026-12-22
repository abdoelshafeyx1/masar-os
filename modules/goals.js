// الأهداف (OKR): هدف + نتائج رئيسية قابلة للقياس، يدوية أو مرتبطة بمشروع أو عادة
import { h, icon, clear, pageHead, emptyState, toast, undoToast, openDrawer, actionsRow, field, input, select, lookPicker, badge } from '../core/ui.js';
import { state, save, remove, find, emit, uid } from '../core/state.js';
import { KR_TYPES, PERIODS, periodEnd, krProgress, krLabel, goalProgress, pace, GOAL_TEMPLATES } from '../core/goalops.js';
import { colorOf, toInputDate, fromInputDate, num, fmtDate } from '../core/domain.js';

let tab = 'active';

function ring(pct, size = 64) {
  const NS = 'http://www.w3.org/2000/svg', r = 26, c = 2 * Math.PI * r;
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 64 64'); svg.setAttribute('width', size); svg.setAttribute('height', size);
  const mk = (cls, off) => { const e = document.createElementNS(NS, 'circle'); e.setAttribute('cx', 32); e.setAttribute('cy', 32); e.setAttribute('r', r); e.setAttribute('class', cls); if (off != null) { e.setAttribute('stroke-dasharray', c); e.setAttribute('stroke-dashoffset', off); } return e; };
  svg.append(mk('gring-bg'), mk('gring-fg', c * (1 - Math.min(1, pct))));
  return svg;
}

/* ---------- نموذج الهدف ---------- */
export function goalDrawer(g = null, tpl = null) {
  openDrawer({
    title: g ? 'تعديل الهدف' : 'هدف جديد', wide: true,
    build: (ctx) => {
      const src = g || tpl || {};
      const title = input({ value: src.title || '', required: true, maxlength: 100, placeholder: 'مثال: إطلاق المنتج الأول هذا الربع' });
      const look = lookPicker(src.color || 'teal', src.emoji || '🎯');
      const period = select(PERIODS, { value: g?.period || src.period || 'quarter' });
      const due = input({ type: 'date', value: toInputDate(g?.due || periodEnd(src.period || 'quarter')) });
      period.addEventListener('change', () => { if (period.value !== 'custom') due.value = toInputDate(periodEnd(period.value)); });

      const rows = [];
      const box = h('div', { class: 'stack-sm' });
      const addRow = (kr = { type: 'manual', text: '', target: 10, current: 0, unit: '' }) => {
        const r = {
          id: kr.id || uid(), current: kr.current || 0,
          type: select(KR_TYPES, { value: kr.type, 'aria-label': 'نوع النتيجة' }),
          text: input({ value: kr.text, placeholder: 'نتيجة رئيسية قابلة للقياس', maxlength: 100, 'aria-label': 'النتيجة الرئيسية' }),
          target: input({ type: 'number', min: 1, step: 'any', value: kr.target ?? 10, 'aria-label': 'الهدف الرقمي' }),
          unit: input({ value: kr.unit || '', placeholder: 'الوحدة', maxlength: 14, 'aria-label': 'الوحدة' }),
          ref: select([['', '—']], { 'aria-label': 'الربط' }),
        };
        const fillRef = () => {
          clear(r.ref);
          const opts = r.type.value === 'project' ? state.projects.filter((p) => p.status !== 'dropped').map((p) => [p.id, `${p.emoji || '📁'} ${p.name}`])
            : r.type.value === 'habit' ? state.habits.filter((x) => !x.archived).map((x) => [x.id, `${x.emoji || '🎯'} ${x.name}`]) : [];
          r.ref.hidden = r.type.value === 'manual';
          r.unit.hidden = r.type.value !== 'manual';
          r.target.hidden = r.type.value === 'project';
          r.target.placeholder = r.type.value === 'habit' ? 'عدد الأيام' : 'الهدف';
          if (!opts.length && r.type.value !== 'manual') r.ref.appendChild(h('option', { value: '' }, r.type.value === 'project' ? 'مفيش مشاريع' : 'مفيش عادات'));
          opts.forEach(([v, l]) => r.ref.appendChild(h('option', { value: v }, l)));
          if (kr.refId && r.type.value === kr.type) r.ref.value = kr.refId;
        };
        r.type.addEventListener('change', () => { kr = { ...kr, type: r.type.value, refId: '' }; fillRef(); });
        fillRef();
        const el = h('div', { class: 'kr-edit' }, r.type, h('div', { class: 'grow', style: { minWidth: '160px' } }, r.text), r.ref, r.target, r.unit,
          h('button', { class: 'icon-btn danger', type: 'button', 'aria-label': 'حذف النتيجة', onClick: () => { rows.splice(rows.indexOf(r), 1); el.remove(); } }, icon('trash', 18)));
        r.el = el; rows.push(r); box.appendChild(el);
      };
      (g?.krs?.length ? g.krs : src.krs?.length ? src.krs : [undefined]).forEach((k) => addRow(k));

      const tplBox = !g && !tpl ? h('div', { class: 'stack-sm' }, h('span', { class: 'field-label' }, 'ابدأ من قالب'),
        h('div', { class: 'chips' }, GOAL_TEMPLATES.map((t) => h('button', { class: 'chip', type: 'button', onClick: () => { ctx.close(); setTimeout(() => goalDrawer(null, t), 280); } }, `${t.emoji} ${t.title}`)))) : null;

      return h('form', { class: 'form', onSubmit: async (e) => {
        e.preventDefault();
        const label = title.value.trim();
        if (!label) return;
        const krs = rows.map((r) => {
          const type = r.type.value, refId = r.ref.value || null;
          let text = r.text.value.trim();
          if (!text && refId) text = (type === 'project' ? find('projects', refId)?.name : find('habits', refId)?.name) || '';
          return { id: r.id, type, text, refId: type === 'manual' ? null : refId, target: type === 'project' ? 100 : Number(r.target.value) || 1, unit: r.unit.value.trim(), current: r.current };
        }).filter((k) => k.text && (k.type === 'manual' || k.refId));
        const data = g || { status: 'active', start: Date.now() };
        Object.assign(data, { title: label, ...look.get(), period: period.value, due: fromInputDate(due.value), krs });
        await save('goals', data);
        toast(g ? 'اتحفظ الهدف' : 'اتضاف الهدف');
        ctx.close();
      } },
        tplBox, field('الهدف', title), look.el,
        h('div', { class: 'grid-2' }, field('الفترة', period), field('تاريخ النهاية', due)),
        h('div', { class: 'stack-sm' }, h('span', { class: 'field-label' }, 'النتائج الرئيسية (٢ لـ ٤ أفضل)'), box,
          h('button', { class: 'btn btn-sm btn-ghost', type: 'button', style: { width: 'fit-content' }, onClick: () => addRow() }, icon('plus', 16), 'أضف نتيجة')),
        actionsRow(
          h('button', { class: 'btn btn-primary', type: 'submit' }, icon('check', 18), 'حفظ'),
          h('button', { class: 'btn', type: 'button', onClick: ctx.close }, 'إلغاء'),
          g ? h('button', { class: 'btn btn-danger', type: 'button', style: { marginInlineStart: 'auto' }, onClick: async () => { const it = await remove('goals', g.id); ctx.close(); undoToast('اتحذف الهدف', () => save('goals', it)); } }, icon('trash', 18), 'حذف') : null));
    },
  });
}

/* ---------- بطاقة الهدف ---------- */
const PACE = { ok: ['على المسار', ''], behind: ['متأخر عن الخطة', 'warn'], late: ['فات الموعد', 'danger'], done: ['تحقق', ''], none: ['', 'mute'] };

function krRow(g, kr) {
  const pct = krProgress(g, kr), linked = kr.type !== 'manual';
  const step = async (d) => { kr.current = Math.max(0, (Number(kr.current) || 0) + d); await save('goals', g); };
  return h('div', { class: 'kr' },
    h('div', { class: 'row between', style: { flexWrap: 'nowrap' } },
      h('span', { class: 'grow', style: { overflowWrap: 'anywhere' } }, linked ? icon(kr.type === 'project' ? 'folder' : 'flame', 14) : null, linked ? ' ' : '', kr.text),
      !linked ? h('div', { class: 'row', style: { gap: '2px', flexWrap: 'nowrap' } },
        h('button', { class: 'icon-btn sm', type: 'button', 'aria-label': 'إنقاص', onClick: () => step(-1) }, '−'),
        h('span', { class: 'num small', style: { minWidth: '72px', textAlign: 'center' } }, krLabel(g, kr)),
        h('button', { class: 'icon-btn sm', type: 'button', 'aria-label': 'زيادة', onClick: () => step(1) }, '+'))
        : h('span', { class: 'num small muted' }, krLabel(g, kr))),
    h('div', { class: 'progress', style: { '--pc': colorOf(g), marginTop: '6px' } }, h('i', { style: { width: Math.round(pct * 100) + '%' } })));
}

function goalCard(g) {
  const pct = goalProgress(g), pc = pace(g);
  const [paceLabel, paceKind] = PACE[pc.status];
  return h('section', { class: 'card goal stack-sm', style: { '--pc': colorOf(g) }, 'aria-label': g.title },
    h('div', { class: 'row', style: { flexWrap: 'nowrap', alignItems: 'flex-start' } },
      h('div', { class: 'ring-wrap ring-goal', role: 'img', 'aria-label': `${Math.round(pct * 100)}%` }, ring(pct), h('span', { class: 'ring-num num' }, `${num(Math.round(pct * 100))}%`)),
      h('div', { class: 'grow' },
        h('h2', null, g.emoji || '🎯', ' ', g.title),
        h('div', { class: 'row', style: { marginTop: '4px' } },
          badge(PERIODS.find((p) => p[0] === g.period)?.[1] || '', 'mute'),
          paceLabel ? badge(paceLabel, paceKind) : null,
          pc.left != null && g.status !== 'done' ? h('span', { class: 'muted small' }, pc.left >= 0 ? `باقي ${num(pc.left)} يوم · ${fmtDate(g.due)}` : `انتهى ${fmtDate(g.due)}`) : null)),
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'تعديل الهدف', onClick: () => goalDrawer(g) }, icon('edit', 18))),
    (g.krs || []).length ? h('div', { class: 'stack-sm' }, g.krs.map((k) => krRow(g, k))) : h('p', { class: 'muted small' }, 'أضف نتائج رئيسية لتقيس التقدم.'),
    h('div', { class: 'row' },
      g.status === 'done'
        ? h('button', { class: 'btn btn-sm', type: 'button', onClick: async () => { g.status = 'active'; await save('goals', g); } }, 'أعد فتحه')
        : h('button', { class: 'btn btn-sm btn-soft', type: 'button', onClick: async () => { g.status = 'done'; await save('goals', g); toast('مبروك. هدف اتحقق.'); } }, icon('check', 16), 'علّمه محقق')));
}

export function render(view) {
  const active = state.goals.filter((g) => g.status !== 'done'), done = state.goals.filter((g) => g.status === 'done');
  view.appendChild(pageHead('الأهداف', 'هدف واحد واضح + نتائج رئيسية تتقاس. كل ربع.',
    h('button', { class: 'btn btn-primary', type: 'button', onClick: () => goalDrawer() }, icon('plus', 18), 'هدف جديد')));
  view.appendChild(h('div', { class: 'tabs', role: 'tablist' }, [['active', `نشطة (${num(active.length)})`], ['done', `محققة (${num(done.length)})`]].map(([k, l]) =>
    h('button', { class: 'tab', role: 'tab', type: 'button', 'aria-selected': String(tab === k), onClick: () => { tab = k; emit(); } }, l))));
  const list = (tab === 'active' ? active : done).sort((a, b) => (a.due || 0) - (b.due || 0));
  view.appendChild(list.length ? h('div', { class: 'stack' }, list.map(goalCard))
    : h('div', { class: 'card' }, emptyState(tab === 'active' ? 'مفيش أهداف نشطة' : 'لسه مفيش أهداف محققة', tab === 'active' ? 'ابدأ بهدف واحد للربع ده، مع ٢ لـ ٣ نتائج تقيسها.' : '',
      tab === 'active' ? h('button', { class: 'btn btn-primary', type: 'button', onClick: () => goalDrawer() }, icon('plus', 18), 'هدف جديد') : null, 'target')));
}
