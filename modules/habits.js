// العادات: تسجيل يومي سريع + سلاسل (Streaks) + خريطة حرارية (Heatmap) مثل تطبيقات العادات الاحترافية
import { h, icon, clear, pageHead, emptyState, toast, undoToast, openDrawer, actionsRow, field, input, lookPicker } from '../core/ui.js';
import { state, save, remove } from '../core/state.js';
import { toggleDay, streak, bestStreak, rate, isDone, scheduled, dayLevel, HABIT_IDEAS } from '../core/habitops.js';
import { startOfDay, addDays, colorOf, num, fmtDate, toInputDate } from '../core/domain.js';

const DAYS = [['6', 'السبت'], ['0', 'الأحد'], ['1', 'الاثنين'], ['2', 'الثلاثاء'], ['3', 'الأربعاء'], ['4', 'الخميس'], ['5', 'الجمعة']];
const live = () => state.habits.filter((x) => !x.archived);

/* ---------- Heatmap ---------- */
export function heatmap(habits, weeks = 12, { single = false } = {}) {
  const today = startOfDay();
  const start = addDays(today, -(weeks - 1) * 7 - ((new Date(today).getDay() - 6 + 7) % 7));   // الأسبوع يبدأ السبت
  const fmt = new Intl.DateTimeFormat('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' });
  const cells = [];
  for (let ts = start; ts <= today; ts = addDays(ts, 1)) {
    const { level, done, total } = dayLevel(habits, ts);
    cells.push(h('span', { class: `hm hm-${level < 0 ? 'x' : level}`, role: 'img', title: `${fmt.format(ts)}: ${total ? `${num(done)}/${num(total)}` : single ? 'غير مجدولة' : 'لا عادات'}`, 'aria-label': `${fmt.format(ts)} ${done} من ${total}` }));
  }
  return h('div', { class: 'heat', style: { '--rows': 7 } }, cells);
}

/* ---------- نموذج العادة ---------- */
export function habitDrawer(hb = null) {
  openDrawer({
    title: hb ? 'تعديل العادة' : 'عادة جديدة',
    build: (ctx) => {
      const name = input({ value: hb?.name || '', required: true, maxlength: 60, placeholder: 'مثال: قراءة 20 دقيقة' });
      const look = lookPicker(hb?.color || 'teal', hb?.emoji || '🎯');
      const picked = new Set((hb?.days || []).map(String));
      const dayRow = h('div', { class: 'chips', role: 'group', 'aria-label': 'أيام العادة' });
      const paintDays = () => { clear(dayRow); DAYS.forEach(([k, l]) => dayRow.appendChild(h('button', { class: 'chip', type: 'button', 'aria-pressed': String(picked.has(k)), onClick: () => { picked.has(k) ? picked.delete(k) : picked.add(k); paintDays(); } }, l))); };
      paintDays();
      const arch = h('input', { type: 'checkbox', checked: !!hb?.archived });
      const ideas = !hb ? h('div', { class: 'stack-sm' }, h('span', { class: 'field-label' }, 'أفكار جاهزة'),
        h('div', { class: 'chips' }, HABIT_IDEAS.map(([em, t]) => h('button', { class: 'chip', type: 'button', onClick: () => { name.value = t; look.set(null, em); } }, em, ' ', t)))) : null;
      return h('form', { class: 'form', onSubmit: async (e) => {
        e.preventDefault();
        const label = name.value.trim();
        if (!label) return;
        const data = hb || { log: [] };
        Object.assign(data, { name: label, ...look.get(), days: [...picked].map(Number), archived: arch.checked });
        await save('habits', data);
        toast(hb ? 'اتحفظت العادة' : 'اتضافت العادة. ابدأ بتسجيل النهارده.');
        ctx.close();
      } },
        ideas, field('اسم العادة', name), look.el,
        h('div', { class: 'stack-sm' }, h('span', { class: 'field-label' }, 'تتكرر في'), dayRow, h('span', { class: 'field-hint' }, 'اتركها فارغة = كل يوم')),
        hb ? h('label', { class: 'check-line' }, arch, h('span', null, 'أرشفة العادة (إيقاف بدون حذف السجل)')) : null,
        actionsRow(
          h('button', { class: 'btn btn-primary', type: 'submit' }, icon('check', 18), 'حفظ'),
          h('button', { class: 'btn', type: 'button', onClick: ctx.close }, 'إلغاء'),
          hb ? h('button', { class: 'btn btn-danger', type: 'button', style: { marginInlineStart: 'auto' }, onClick: async () => { const it = await remove('habits', hb.id); ctx.close(); undoToast('اتحذفت العادة وسجلها', () => save('habits', it)); } }, icon('trash', 18), 'حذف') : null));
    },
  });
}

function detailDrawer(hb) {
  openDrawer({
    title: `${hb.emoji || '🎯'} ${hb.name}`,
    build: (ctx) => {
      const stat = (l, v, c = '') => h('div', { class: 'stat ' + c }, h('div', { class: 'stat-l' }, l), h('div', { class: 'stat-v num' }, v));
      return h('div', { class: 'stack', style: { '--pc': colorOf(hb) } },
        h('div', { class: 'stat-grid', style: { gridTemplateColumns: 'repeat(2, 1fr)' } },
          stat('السلسلة الحالية', `${num(streak(hb))} 🔥`, 'good'), stat('أفضل سلسلة', num(bestStreak(hb))),
          stat('التزام ٣٠ يوم', `${num(Math.round(rate(hb) * 100))}%`), stat('إجمالي الأيام', num((hb.log || []).length))),
        h('div', null, h('h3', { style: { marginBottom: 'var(--s1)' } }, 'آخر ١٦ أسبوع'), h('div', { class: 'heat-wrap' }, heatmap([hb], 16, { single: true }))),
        h('div', { class: 'row' },
          h('button', { class: 'btn', type: 'button', onClick: () => { ctx.close(); setTimeout(() => habitDrawer(hb), 280); } }, icon('edit', 18), 'تعديل')));
    },
  });
}

/* ---------- صف العادة ---------- */
function habitRow(hb) {
  const today = startOfDay();
  const wd = new Intl.DateTimeFormat('ar-EG', { weekday: 'narrow' });
  const full = new Intl.DateTimeFormat('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' });
  const doneToday = isDone(hb, today), s = streak(hb);
  const strip = h('div', { class: 'strip', role: 'group', 'aria-label': 'آخر ٧ أيام' }, Array.from({ length: 7 }, (_, i) => {
    const ts = addDays(today, i - 6), on = isDone(hb, ts), sch = scheduled(hb, ts);
    return h('button', { class: 'dayb' + (on ? ' on' : '') + (sch ? '' : ' off') + (ts === today ? ' now' : ''), type: 'button', 'aria-pressed': String(on),
      'aria-label': `${full.format(ts)}: ${on ? 'تم' : 'لم يتم'}`, title: full.format(ts), onClick: () => toggleDay(hb, ts) }, wd.format(ts));
  }));
  return h('div', { class: 'habit', style: { '--pc': colorOf(hb) } },
    h('button', { class: 'check big', type: 'button', 'aria-pressed': String(doneToday), 'aria-label': doneToday ? `إلغاء ${hb.name}` : `تم ${hb.name}`, onClick: async () => {
      await toggleDay(hb, today);
      if (!doneToday && streak(hb) > 0 && [3, 7, 14, 21, 30, 50, 100].includes(streak(hb))) toast(`${num(streak(hb))} يوم متتالي على «${hb.name}». كمّل.`);
    } }, icon('check', 20)),
    h('button', { class: 'habit-name', type: 'button', onClick: () => detailDrawer(hb) }, h('span', { class: 'habit-emoji' }, hb.emoji || '🎯'), h('span', null, hb.name),
      !scheduled(hb, today) ? h('span', { class: 'badge mute' }, 'مش النهارده') : null),
    s ? h('span', { class: 'streak', title: 'سلسلة متتالية' }, icon('flame', 16), num(s)) : h('span', { class: 'streak off' }, '—'),
    strip);
}

export function render(view) {
  const list = live(), today = startOfDay();
  const due = list.filter((x) => scheduled(x, today)), doneN = due.filter((x) => isDone(x, today)).length;
  const bestNow = list.reduce((m, x) => Math.max(m, streak(x)), 0);
  const avg = list.length ? Math.round((list.reduce((a, x) => a + rate(x), 0) / list.length) * 100) : 0;

  view.appendChild(pageHead('العادات', 'تكرار صغير كل يوم بيبني الشخص اللي عايز تبقاه.',
    h('button', { class: 'btn btn-primary', type: 'button', onClick: () => habitDrawer() }, icon('plus', 18), 'عادة جديدة')));

  if (!list.length) {
    view.appendChild(h('div', { class: 'card' }, emptyState('ابدأ بعادة واحدة صغيرة', 'عادة واحدة تتكرر أفضل من خمسة تتساب.',
      h('button', { class: 'btn btn-primary', type: 'button', onClick: () => habitDrawer() }, icon('plus', 18), 'عادة جديدة'), 'flame')));
  } else {
    view.appendChild(h('div', { class: 'stat-grid', style: { marginBottom: 'var(--s2)' } },
      h('div', { class: 'stat good' }, h('div', { class: 'stat-l' }, 'النهارده'), h('div', { class: 'stat-v num' }, `${num(doneN)} / ${num(due.length)}`)),
      h('div', { class: 'stat' }, h('div', { class: 'stat-l' }, 'أطول سلسلة حالية'), h('div', { class: 'stat-v num' }, `${num(bestNow)} 🔥`)),
      h('div', { class: 'stat' }, h('div', { class: 'stat-l' }, 'التزام آخر ٣٠ يوم'), h('div', { class: 'stat-v num' }, `${num(avg)}%`))));
    if (due.length && doneN === due.length) view.appendChild(h('p', { class: 'quote', style: { marginBottom: 'var(--s2)' } }, 'خلّصت كل عادات النهارده. يوم مكتمل.'));
    view.appendChild(h('div', { class: 'card' }, list.map(habitRow)));
    view.appendChild(h('div', { class: 'card', style: { marginTop: 'var(--s2)' } }, h('h3', { style: { marginBottom: 'var(--s1)' } }, 'آخر ١٢ أسبوع'), h('div', { class: 'heat-wrap' }, heatmap(list, 12)),
      h('p', { class: 'muted tiny', style: { marginTop: '8px' } }, 'كل مربع يوم. كل ما كان أغمق، كل ما أنجزت نسبة أكبر من عاداتك.')));
  }
  const arch = state.habits.filter((x) => x.archived);
  if (arch.length) view.appendChild(h('details', { class: 'card', style: { marginTop: 'var(--s2)' } }, h('summary', null, `الأرشيف (${num(arch.length)})`),
    arch.map((x) => h('div', { class: 'list-row' }, h('span', { class: 'grow' }, `${x.emoji || '🎯'} ${x.name}`), h('button', { class: 'btn btn-sm', type: 'button', onClick: () => habitDrawer(x) }, 'تعديل')))));
}
