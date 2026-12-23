// المراجعات الأسبوعية والشهرية: أرقام تلقائية + أسئلة تأمّل + تحويل الأولويات لمهام + حفظ كملاحظة
import { h, icon, clear, pageHead, toast, input, textarea } from '../core/ui.js';
import { state, save, emit } from '../core/state.js';
import { fmtDate, num, money, colorOf, addDays, startOfDay } from '../core/domain.js';
import { KINDS, period, periodLabel, findReview, reviewTitle, stats, prevPeriod, reviewStreak, PROMPTS, MOODS } from '../core/reviewops.js';
import { createNote } from '../core/noteops.js';

const ui = { kind: 'week', offset: 0 };
let flushFn = null;

export function openReview(kind = 'week', offset = 0) { ui.kind = kind; ui.offset = offset; if (location.hash !== '#/reviews') location.hash = '#/reviews'; else emit(); }

const hrs = (m) => (m >= 60 ? `${num(Math.floor(m / 60))}س ${num(m % 60)}د` : `${num(m)}د`);
const delta = (cur, prev) => { const d = cur - prev; return d === 0 ? null : h('span', { class: 'delta ' + (d > 0 ? 'up' : 'down'), title: 'مقارنة بالفترة السابقة' }, (d > 0 ? '▲ ' : '▼ ') + num(Math.abs(d))); };

function statCard(label, value, sub, extra) {
  return h('div', { class: 'stat' }, h('div', { class: 'stat-l' }, label), h('div', { class: 'stat-v num' }, value, extra || null), sub ? h('div', { class: 'muted small' }, sub) : null);
}

function bars(daily) {
  const max = Math.max(1, ...daily.map((d) => d.n)), fmt = new Intl.DateTimeFormat('ar-EG', { weekday: 'short', day: 'numeric' });
  return h('div', { class: 'rv-bars' + (daily.length > 10 ? ' dense' : ''), role: 'img', 'aria-label': 'المهام المنجزة يوميًا' },
    daily.map((d) => h('div', { class: 'rv-bar' + (d.future ? ' future' : ''), title: `${fmt.format(d.ts)}: ${num(d.n)} مهمة` },
      h('i', { style: { height: Math.max(d.n ? 8 : 3, (d.n / max) * 100) + '%' } }), daily.length <= 10 ? h('span', null, new Intl.DateTimeFormat('ar-EG', { weekday: 'narrow' }).format(d.ts)) : null)));
}

function pickRow(label, key, rv, onChange) {
  const row = h('div', { class: 'stack-sm' }, h('span', { class: 'field-label' }, label));
  const box = h('div', { class: 'chips', role: 'group', 'aria-label': label });
  const paint = () => { clear(box); MOODS.forEach((m, i) => box.appendChild(h('button', { class: 'chip emoji', type: 'button', 'aria-pressed': String(rv[key] === i + 1), 'aria-label': `${label} ${i + 1} من 5`, onClick: () => { rv[key] = rv[key] === i + 1 ? 0 : i + 1; onChange(); paint(); } }, m))); };
  paint(); row.appendChild(box); return row;
}

function mdSummary(p, rv, st) {
  const L = (t, v) => (v?.trim() ? `\n## ${t}\n${v.trim()}\n` : '');
  const labels = Object.fromEntries(PROMPTS[p.kind].map(([k, t]) => [k, t.replace(/\s*\(.*\)$/, '')]));
  return `**الفترة:** ${periodLabel(p)}\n\n**بالأرقام:** ${num(st.done)} مهمة منجزة · ${hrs(st.focus)} تركيز${st.habitRate != null ? ` · التزام العادات ${num(Math.round(st.habitRate * 100))}٪` : ''}\n${rv.mood ? `\n**المزاج:** ${MOODS[rv.mood - 1]}  **الطاقة:** ${rv.energy ? MOODS[rv.energy - 1] : '—'}\n` : ''}`
    + PROMPTS[p.kind].map(([k]) => L(labels[k], rv[k])).join('');
}

export function render(view) {
  if (flushFn) { const f = flushFn; flushFn = null; f(); }
  const p = period(ui.kind, ui.offset), st = stats(p), prev = stats(prevPeriod(p));
  let rv = findReview(p);
  const isNow = ui.offset === 0;

  view.appendChild(pageHead('المراجعات', 'دقايق قليلة في آخر الأسبوع والشهر بتفرق عن شهور من الجري من غير اتجاه.'));

  view.appendChild(h('div', { class: 'row between', style: { marginBottom: 'var(--s2)', gap: '12px' } },
    h('div', { class: 'tabs', role: 'tablist', style: { marginBottom: 0 } }, KINDS.map(([k, l]) => h('button', { class: 'tab', role: 'tab', type: 'button', 'aria-selected': String(ui.kind === k), onClick: () => { ui.kind = k; ui.offset = 0; emit(); } }, l))),
    h('div', { class: 'row', style: { gap: '4px', flexWrap: 'nowrap' } },
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'الفترة السابقة', onClick: () => { ui.offset--; emit(); } }, icon('chevr', 18)),
      h('strong', { class: 'rv-label' }, periodLabel(p), isNow ? h('span', { class: 'badge', style: { marginInlineStart: '8px' } }, 'الحالية') : null),
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'الفترة التالية', disabled: isNow, onClick: () => { if (ui.offset < 0) { ui.offset++; emit(); } } }, icon('chevl', 18)))));

  /* الأرقام التلقائية */
  const streak = reviewStreak(ui.kind);
  view.appendChild(h('div', { class: 'stat-grid', style: { marginBottom: 'var(--s2)' } },
    statCard('مهام منجزة', num(st.done), st.due ? `${num(st.dueDone)} من ${num(st.due)} مجدولة` : null, delta(st.done, prev.done)),
    statCard('وقت التركيز', hrs(st.focus), `${num(st.sessions)} جلسة`, delta(Math.round(st.focus / 60), Math.round(prev.focus / 60))),
    statCard('التزام العادات', st.habitRate == null ? '—' : num(Math.round(st.habitRate * 100)) + '٪', st.habitSched ? `${num(st.habitDid)} من ${num(st.habitSched)} يوم` : 'مفيش عادات'),
    state.prefs.freelance ? statCard('دخل الفترة', Object.keys(st.income).length ? Object.entries(st.income).map(([c, v]) => money(v, c)).join(' + ') : '—', st.projectsDone ? `${num(st.projectsDone)} مشروع اتسلّم` : null)
      : statCard('مشاريع اتسلّمت', num(st.projectsDone), `${num(st.inbox)} فكرة في الصندوق`)));

  view.appendChild(h('div', { class: 'card', style: { marginBottom: 'var(--s2)' } },
    h('div', { class: 'card-head' }, h('h3', null, 'المهام المنجزة يوميًا'), streak ? h('span', { class: 'badge' }, `${num(streak)} ${ui.kind === 'week' ? 'أسابيع' : 'شهور'} مراجعة متتالية`) : null),
    bars(st.daily),
    st.goals.length ? h('div', { class: 'rv-goals' }, h('span', { class: 'muted small' }, 'الأهداف دلوقتي:'), ...st.goals.slice(0, 3).map(({ g, pct }) => h('span', { class: 'rv-goal', style: { '--pc': colorOf(g) } }, `${g.emoji || '🎯'} ${g.title} `, h('b', { class: 'num' }, num(Math.round(pct * 100)) + '٪')))) : null));

  /* نموذج التأمّل */
  const data = rv || { kind: ui.kind, start: p.start, end: p.end, mood: 0, energy: 0, wins: '', hard: '', lesson: '', goals: '', next: '' };
  let timer;
  const commit = async () => { clearTimeout(timer); flushFn = null; if (!data.id && !hasContent(data)) return; await save('reviews', data, { silent: true }); rv = data; };
  const schedule = () => { clearTimeout(timer); flushFn = commit; timer = setTimeout(commit, 500); };
  function hasContent(d) { return d.mood || d.energy || ['wins', 'hard', 'lesson', 'goals', 'next'].some((k) => (d[k] || '').trim()); }

  const form = h('section', { class: 'card stack', 'aria-label': 'نموذج المراجعة' },
    h('div', { class: 'card-head' }, h('h3', null, `مراجعتك ${ui.kind === 'week' ? 'الأسبوعية' : 'الشهرية'}`), data.saved ? h('span', { class: 'badge' }, 'اتقفلت ✓') : h('span', { class: 'badge mute' }, 'مسودة')),
    h('div', { class: 'grid-2' }, pickRow('مزاجي', 'mood', data, schedule), pickRow('طاقتي', 'energy', data, schedule)),
    ...PROMPTS[ui.kind].map(([k, label, hint]) => {
      const ta = textarea({ rows: k === 'next' ? 3 : 3, placeholder: hint, 'aria-label': label.replace(/\s*\(.*\)$/, ''), dir: 'auto', value: undefined });
      ta.value = data[k] || '';
      ta.addEventListener('input', () => { data[k] = ta.value; schedule(); });
      return h('label', { class: 'field' }, h('span', { class: 'field-label' }, label), ta);
    }),
    h('div', { class: 'row' },
      h('button', { class: 'btn btn-primary', type: 'button', onClick: async () => { data.saved = true; await commit(); toast('اتقفلت المراجعة. شغل ممتاز.'); emit(); } }, icon('check', 18), data.saved ? 'حفظ التعديلات' : 'اقفل المراجعة'),
      h('button', { class: 'btn', type: 'button', onClick: async () => {
        const lines = (data.next || '').split('\n').map((x) => x.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').trim()).filter(Boolean).slice(0, 5);
        if (!lines.length) return toast('اكتب أولويات في خانة «الأولويات» الأول.');
        if (data.converted && !confirm('الأولويات دي اتحوّلت لمهام قبل كده. تحوّلها تاني؟')) return;
        const due = p.end;
        for (const text of lines) await save('tasks', { text, done: false, status: 'todo', priority: 'high', tags: ['مراجعة'], today: false, due }, { silent: true });
        data.converted = true; await commit(); toast(`اتضافت ${num(lines.length)} مهام بموعد بداية الفترة الجاية`); emit();
      } }, icon('columns', 18), 'حوّل الأولويات لمهام'),
      h('button', { class: 'btn btn-ghost', type: 'button', onClick: async () => {
        await commit();
        const body = mdSummary(p, data, st), title = reviewTitle(p);
        const ex = state.notes.find((n) => n.title === title);
        if (ex) { ex.body = body; await save('notes', ex, { silent: true }); toast('اتحدّثت الملاحظة'); }
        else { await createNote({ title, body, tags: ['مراجعات'], emoji: '🔁' }); toast('اتحفظت في الملاحظات'); }
      } }, icon('file', 18), 'احفظ كملاحظة')));
  view.appendChild(form);

  /* السجل */
  const hist = state.reviews.filter((r) => r.kind === ui.kind && r.saved).sort((a, b) => b.start - a.start).slice(0, 8);
  if (hist.length) view.appendChild(h('section', { class: 'card', style: { marginTop: 'var(--s2)' } }, h('h3', { style: { marginBottom: 'var(--s1)' } }, 'المراجعات السابقة'),
    hist.map((r) => {
      const pp = period(ui.kind, 0, r.start), off = ui.kind === 'week' ? Math.round((pp.start - period('week', 0).start) / (7 * 864e5)) : (new Date(pp.start).getFullYear() - new Date().getFullYear()) * 12 + new Date(pp.start).getMonth() - new Date().getMonth();
      return h('button', { class: 'list-row rv-row', type: 'button', onClick: () => { ui.offset = off; emit(); } },
        h('span', { class: 'grow' }, h('strong', null, periodLabel(pp)), h('span', { class: 'muted small', style: { display: 'block' } }, (r.wins || r.lesson || '').split('\n')[0].slice(0, 80) || '—')),
        r.mood ? h('span', { title: 'المزاج' }, MOODS[r.mood - 1]) : null);
    })));
}

export const weekDoneNow = () => stats(period('week', 0)).done;
