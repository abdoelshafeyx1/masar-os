// المذاكرة: خطة يومية ذكية، المواد والمواضيع، امتحانات بعدّ تنازلي، بطاقات تكرار متباعد، ودرجات وGPA
import { h, icon, clear, pageHead, emptyState, toast, undoToast, openDrawer, actionsRow, field, input, textarea, select, lookPicker, badge } from '../core/ui.js';
import { state, save, remove, emit, find, uid } from '../core/state.js';
import { fmtDate, num, colorOf, toInputDate, fromInputDate, startOfDay, DAY } from '../core/domain.js';
import { GRADES, NEW_PER_DAY, nextIntervalLabel, dueCards, newCards, buildQueue, grade, reviewedToday, daysTo, topicProgress, topicsLeft, upcomingExams, examUrgency, todayPlan, studyMinutes, subjectGrade, gpa, letter } from '../core/studyops.js';

const ui = { tab: 'overview', filter: '', review: null };
const TABS = [['overview', 'نظرة عامة', 'grid'], ['subjects', 'المواد', 'book'], ['cards', 'البطاقات', 'layout'], ['grades', 'الدرجات', 'star']];
const hrs = (m) => (m >= 60 ? `${num(Math.floor(m / 60))}س ${num(m % 60)}د` : `${num(m)}د`);
const study = (subjectId, minutes = 25) => import('./focus.js').then((m) => m.startFocus({ subjectId, minutes }));
export const openStudy = (tab = 'overview') => { ui.tab = tab; if (location.hash !== '#/study') location.hash = '#/study'; else emit(); };

/* ================= المادة ================= */
export function subjectDrawer(s = null) {
  openDrawer({
    title: s ? 'تعديل المادة' : 'مادة جديدة', wide: true,
    build: (ctx) => {
      const name = input({ value: s?.name || '', required: true, maxlength: 60, placeholder: 'مثال: هندسة البرمجيات' });
      const look = lookPicker(s?.color || 'blue', s?.emoji || '📚');
      const credits = input({ type: 'number', min: 0, step: 'any', value: s?.credits ?? 3 });
      const target = input({ type: 'number', min: 0, max: 100, step: 'any', value: s?.target || '', placeholder: 'مثال: 90' });
      const teacher = input({ value: s?.instructor || '', maxlength: 60 });
      const topics = textarea({ rows: 6, placeholder: 'موضوع في كل سطر:\nالفصل ١: مقدمة\nالفصل ٢: المتطلبات\n…', 'aria-label': 'المواضيع' });
      topics.value = (s?.topics || []).map((t) => t.text).join('\n');
      const exRows = [], exBox = h('div', { class: 'stack-sm' });
      const addEx = (e = {}) => {
        const r = { id: e.id || uid(),
          title: input({ value: e.title || '', placeholder: 'اسم الامتحان (ميدتيرم…)', 'aria-label': 'اسم الامتحان' }),
          date: input({ type: 'date', value: e.date ? toInputDate(e.date) : '', 'aria-label': 'تاريخ الامتحان' }),
          weight: input({ type: 'number', min: 0, max: 100, step: 'any', value: e.weight ?? '', placeholder: 'الوزن ٪', 'aria-label': 'الوزن' }),
          score: input({ type: 'number', min: 0, step: 'any', value: e.score ?? '', placeholder: 'درجتك', 'aria-label': 'الدرجة' }),
          max: input({ type: 'number', min: 1, step: 'any', value: e.max ?? '', placeholder: 'من', 'aria-label': 'الدرجة النهائية' }) };
        const el = h('div', { class: 'kr-edit' }, h('div', { class: 'grow', style: { minWidth: '140px' } }, r.title), r.date, r.weight, r.score, r.max,
          h('button', { class: 'icon-btn danger', type: 'button', 'aria-label': 'حذف الامتحان', onClick: () => { exRows.splice(exRows.indexOf(r), 1); el.remove(); } }, icon('trash', 18)));
        exRows.push(r); exBox.appendChild(el);
      };
      (s?.exams || []).forEach(addEx);
      return h('form', { class: 'form', onSubmit: async (ev) => {
        ev.preventDefault();
        const label = name.value.trim(); if (!label) return;
        const old = new Map((s?.topics || []).map((t) => [t.text, t]));
        const tp = topics.value.split('\n').map((x) => x.trim()).filter(Boolean).map((text) => old.get(text) || { id: uid(), text, done: false });
        const ex = exRows.map((r) => ({ id: r.id, title: r.title.value.trim() || 'امتحان', date: fromInputDate(r.date.value) || null, weight: r.weight.value === '' ? null : Number(r.weight.value), score: r.score.value === '' ? null : Number(r.score.value), max: r.max.value === '' ? null : Number(r.max.value) }))
          .filter((e) => e.date || e.score != null);
        const data = s || {};
        Object.assign(data, { name: label, ...look.get(), credits: Number(credits.value) || 0, target: Number(target.value) || 0, instructor: teacher.value.trim(), topics: tp, exams: ex });
        await save('subjects', data); toast(s ? 'اتحفظت المادة' : 'اتضافت المادة'); ctx.close();
      } },
        field('اسم المادة', name), look.el,
        h('div', { class: 'grid-2' }, field('الساعات المعتمدة', credits), field('الدرجة المستهدفة ٪', target)),
        field('المحاضر', teacher),
        field('المواضيع / المنهج', topics, 'كل سطر موضوع. التقدم والخطة اليومية بيتحسبوا منهم.'),
        h('div', { class: 'stack-sm' }, h('span', { class: 'field-label' }, 'الامتحانات والدرجات'), exBox,
          h('button', { class: 'btn btn-sm btn-ghost', type: 'button', style: { width: 'fit-content' }, onClick: () => addEx() }, icon('plus', 16), 'أضف امتحان'),
          h('span', { class: 'field-hint' }, 'اكتب التاريخ للعدّ التنازلي، والدرجة بعد الامتحان لحساب المعدل.')),
        actionsRow(
          h('button', { class: 'btn btn-primary', type: 'submit' }, icon('check', 18), 'حفظ'),
          h('button', { class: 'btn', type: 'button', onClick: ctx.close }, 'إلغاء'),
          s ? h('button', { class: 'btn btn-danger', type: 'button', style: { marginInlineStart: 'auto' }, onClick: async () => {
            const cards = state.cards.filter((c) => c.subjectId === s.id), it = await remove('subjects', s.id, { silent: true });
            for (const c of cards) await remove('cards', c.id, { silent: true });
            ctx.close(); emit();
            undoToast('اتحذفت المادة وبطاقاتها', async () => { await save('subjects', it, { silent: true }); for (const c of cards) await save('cards', c, { silent: true }); emit(); });
          } }, icon('trash', 18), 'حذف') : null));
    },
  });
}

/* ================= البطاقات ================= */
export function cardsDrawer(card = null, subjectId = '') {
  if (!state.subjects.length) { toast('أضف مادة الأول عشان تربط بها البطاقات.'); return subjectDrawer(); }
  openDrawer({
    title: card ? 'تعديل البطاقة' : 'بطاقات جديدة',
    build: (ctx) => {
      const subj = select(state.subjects.map((x) => [x.id, `${x.emoji || '📚'} ${x.name}`]), { value: card?.subjectId || subjectId || ui.filter || state.subjects[0].id, 'aria-label': 'المادة' });
      if (card) {
        const f = textarea({ rows: 3, 'aria-label': 'السؤال' }), b = textarea({ rows: 4, 'aria-label': 'الإجابة' }); f.value = card.front; b.value = card.back;
        return h('form', { class: 'form', onSubmit: async (e) => { e.preventDefault(); if (!f.value.trim() || !b.value.trim()) return; Object.assign(card, { subjectId: subj.value, front: f.value.trim(), back: b.value.trim() }); await save('cards', card); ctx.close(); } },
          field('المادة', subj), field('السؤال', f), field('الإجابة', b),
          actionsRow(h('button', { class: 'btn btn-primary', type: 'submit' }, icon('check', 18), 'حفظ'), h('button', { class: 'btn', type: 'button', onClick: ctx.close }, 'إلغاء'),
            h('button', { class: 'btn btn-danger', type: 'button', style: { marginInlineStart: 'auto' }, onClick: async () => { const it = await remove('cards', card.id); ctx.close(); undoToast('اتحذفت البطاقة', () => save('cards', it)); } }, icon('trash', 18), 'حذف')));
      }
      const bulk = textarea({ rows: 9, 'aria-label': 'البطاقات', placeholder: 'سطر لكل بطاقة، بالشكل: السؤال :: الإجابة\nما هو الـ Closure؟ :: دالة بتفتكر النطاق اللي اتعرّفت فيه\nعاصمة اليابان؟ :: طوكيو' });
      return h('form', { class: 'form', onSubmit: async (e) => {
        e.preventDefault();
        const rows = bulk.value.split('\n').map((l) => l.split('::')).filter((p) => p.length >= 2 && p[0].trim() && p.slice(1).join('::').trim());
        if (!rows.length) return toast('اكتب بطاقة واحدة على الأقل بالشكل: سؤال :: إجابة');
        for (const [f, ...b] of rows) await save('cards', { subjectId: subj.value, front: f.trim(), back: b.join('::').trim(), ease: 2.5, interval: 0, reps: 0, lapses: 0, seen: false, due: 0 }, { silent: true });
        toast(`اتضافت ${num(rows.length)} بطاقة`); ctx.close(); emit();
      } }, field('المادة', subj), field('البطاقات', bulk, 'تقدر تلصق عدد كبير مرة واحدة. السؤال والإجابة يفصل بينهم ::'),
        actionsRow(h('button', { class: 'btn btn-primary', type: 'submit' }, icon('plus', 18), 'أضف البطاقات'), h('button', { class: 'btn', type: 'button', onClick: ctx.close }, 'إلغاء')));
    },
  });
}

/* ---------- جلسة المراجعة ---------- */
function startReview(subjectId = '') {
  const q = buildQueue(subjectId || '');
  if (!q.length) return toast('مفيش بطاقات مستحقة دلوقتي. كمّل بكرة.');
  ui.review = { q, i: 0, shown: false, total: q.length, done: 0, again: 0, subjectId };
  ui.tab = 'cards'; if (location.hash !== '#/study') location.hash = '#/study'; else emit();
}
let keyBound = false;
function bindKeys() {
  if (keyBound) return; keyBound = true;
  document.addEventListener('keydown', (e) => {
    const r = ui.review; if (!r || location.hash !== '#/study' || e.target.closest('input,textarea,select') || e.ctrlKey || e.metaKey) return;
    if (r.i >= r.q.length) return;
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!r.shown) { r.shown = true; emit(); } }
    else if (r.shown && '1234'.includes(e.key) && e.key) rate(GRADES['1234'.indexOf(e.key)][0]);
  });
}
async function rate(g) {
  const r = ui.review, c = r.q[r.i];
  await grade(c, g);
  if (g === 'again') { r.again++; r.q.push(c); } else r.done++;
  r.i++; r.shown = false; emit();
}
function reviewView() {
  const r = ui.review, wrap = h('div', { class: 'card rv-study stack' });
  if (r.i >= r.q.length) {
    wrap.append(emptyState('خلّصت جلسة المراجعة', `${num(r.done)} بطاقة اتراجعت · ${num(r.again)} إعادة. البطاقات الصعبة هترجعلك قريب.`,
      h('button', { class: 'btn btn-primary', type: 'button', onClick: () => { ui.review = null; emit(); } }, 'رجوع'), 'check'));
    return wrap;
  }
  const c = r.q[r.i], s = find('subjects', c.subjectId);
  wrap.append(
    h('div', { class: 'row between' }, h('span', { class: 'muted small' }, `${num(Math.min(r.i + 1, r.q.length))} / ${num(r.q.length)}`), h('span', null, s ? `${s.emoji || '📚'} ${s.name}` : ''),
      h('button', { class: 'btn btn-sm btn-ghost', type: 'button', onClick: () => { ui.review = null; emit(); } }, icon('x', 16), 'إنهاء')),
    h('div', { class: 'progress', style: { '--pc': s ? colorOf(s) : 'var(--accent)' } }, h('i', { style: { width: Math.round((r.i / r.q.length) * 100) + '%' } })),
    h('div', { class: 'fcard' + (r.shown ? ' shown' : ''), dir: 'auto', 'aria-live': 'polite' },
      h('div', { class: 'fcard-q' }, c.front),
      r.shown ? h('div', { class: 'fcard-a' }, c.back) : null),
    r.shown
      ? h('div', { class: 'grade-row' }, GRADES.map(([k, l], idx) => h('button', { class: `btn grade-${k}`, type: 'button', onClick: () => rate(k), 'aria-keyshortcuts': String(idx + 1) }, h('strong', null, l), h('small', null, nextIntervalLabel(c, k), ` · ${idx + 1}`))))
      : h('button', { class: 'btn btn-primary btn-lg', type: 'button', style: { alignSelf: 'center', minWidth: '200px' }, onClick: () => { r.shown = true; emit(); } }, 'اعرض الإجابة', h('small', { style: { marginInlineStart: '8px', opacity: .7 } }, 'مسطرة')));
  return wrap;
}

/* ================= التبويبات ================= */
function overview() {
  const box = h('div', { class: 'stack' });
  const exams = upcomingExams(), due = dueCards().length, nw = Math.min(newCards().length, NEW_PER_DAY), plan = todayPlan();
  const allTopics = state.subjects.flatMap((s) => s.topics || []), tprog = allTopics.length ? allTopics.filter((t) => t.done).length / allTopics.length : 0;
  box.appendChild(h('div', { class: 'stat-grid' },
    h('div', { class: 'stat' }, h('div', { class: 'stat-l' }, 'بطاقات مستحقة'), h('div', { class: 'stat-v num' }, num(due + nw)), h('div', { class: 'muted small' }, `${num(due)} مراجعة · ${num(nw)} جديدة`)),
    h('div', { class: 'stat' }, h('div', { class: 'stat-l' }, 'مذاكرة آخر ٧ أيام'), h('div', { class: 'stat-v num' }, hrs(studyMinutes(7))), h('div', { class: 'muted small' }, `${num(reviewedToday())} بطاقة اتراجعت النهارده`)),
    h('div', { class: 'stat' }, h('div', { class: 'stat-l' }, 'الامتحان الجاي'), exams[0] ? h('div', { class: 'stat-v num' }, `${num(exams[0].days)} يوم`) : h('div', { class: 'stat-v' }, '—'), h('div', { class: 'muted small' }, exams[0] ? `${exams[0].s.name} · ${exams[0].e.title}` : 'مفيش امتحانات مسجّلة')),
    h('div', { class: 'stat' }, h('div', { class: 'stat-l' }, 'تقدّم المنهج'), h('div', { class: 'stat-v num' }, num(Math.round(tprog * 100)) + '٪'), h('div', { class: 'muted small' }, `${num(allTopics.filter((t) => t.done).length)} من ${num(allTopics.length)} موضوع`))));

  /* خطة اليوم */
  const planCard = h('section', { class: 'card stack-sm', 'aria-label': 'خطة المذاكرة اليوم' }, h('div', { class: 'card-head' }, h('h3', { class: 'row', style: { gap: '8px' } }, icon('sun', 18), 'خطة المذاكرة النهارده')));
  if (due + nw) planCard.appendChild(h('div', { class: 'plan-row' }, h('span', { class: 'plan-ic' }, '🃏'), h('div', { class: 'grow' }, h('strong', null, `راجع ${num(due + nw)} بطاقة`), h('span', { class: 'muted small', style: { display: 'block' } }, 'التكرار المتباعد بيثبّت المعلومة بأقل وقت')),
    h('button', { class: 'btn btn-sm btn-primary', type: 'button', onClick: () => startReview() }, 'ابدأ')));
  plan.forEach(({ s, exam, days, perDay, topics, left }) => planCard.appendChild(h('div', { class: 'plan-row', style: { '--pc': colorOf(s) } }, h('span', { class: 'plan-ic' }, s.emoji || '📚'),
    h('div', { class: 'grow' }, h('strong', null, `${s.name}: ${num(perDay)} ${perDay === 1 ? 'موضوع' : 'مواضيع'}`),
      h('span', { class: 'muted small', style: { display: 'block' } }, topics.map((t) => t.text).join(' · ')), h('span', { class: 'muted small' }, `باقي ${num(left)} موضوع قبل ${exam.title} (بعد ${num(days)} يوم)`)),
    h('button', { class: 'btn btn-sm', type: 'button', onClick: () => study(s.id, 25) }, icon('timer', 16), '٢٥ د'))));
  if (!planCard.querySelector('.plan-row')) planCard.appendChild(h('p', { class: 'muted' }, state.subjects.length ? 'مفيش حاجة مستحقة. أضف مواضيع وتواريخ امتحانات والخطة هتظهر لوحدها.' : 'ابدأ بإضافة مادة بمواضيعها وتاريخ الامتحان، وهنبني لك خطة يومية.'));
  box.appendChild(planCard);

  /* الامتحانات القادمة + ساعات الأسبوع */
  const two = h('div', { class: 'grid-2 top' });
  two.appendChild(h('section', { class: 'card stack-sm' }, h('h3', null, 'الامتحانات القادمة'),
    exams.length ? exams.slice(0, 6).map(({ s, e, days }) => h('div', { class: 'list-row', style: { '--pc': colorOf(s) } }, h('span', { class: 'pdot' }), h('span', { class: 'grow' }, h('strong', null, s.name), h('span', { class: 'muted small', style: { display: 'block' } }, `${e.title} · ${fmtDate(e.date)}`)),
      badge(days === 0 ? 'النهارده' : days === 1 ? 'بكرة' : `${num(days)} يوم`, examUrgency(days)))) : h('p', { class: 'muted small' }, 'مفيش امتحانات قادمة.')));
  const mins = state.subjects.map((s) => ({ s, m: studyMinutes(7, s.id) })).filter((x) => x.m).sort((a, b) => b.m - a.m), max = Math.max(1, ...mins.map((x) => x.m));
  two.appendChild(h('section', { class: 'card stack-sm' }, h('h3', null, 'ساعات المذاكرة (٧ أيام)'),
    mins.length ? mins.map(({ s, m }) => h('div', { style: { '--pc': colorOf(s) } }, h('div', { class: 'row between' }, h('span', null, `${s.emoji || '📚'} ${s.name}`), h('span', { class: 'num small' }, hrs(m))), h('div', { class: 'progress goal-bar', style: { height: '8px' } }, h('i', { style: { width: (m / max) * 100 + '%' } }))))
      : h('p', { class: 'muted small' }, 'ابدأ جلسة مذاكرة من «المواد» وهتتسجل هنا.')));
  box.appendChild(two);
  return box;
}

function subjectCard(s) {
  const p = topicProgress(s), ex = (s.exams || []).filter((e) => e.date && e.score == null && daysTo(e.date) >= 0).sort((a, b) => a.date - b.date)[0], g = subjectGrade(s);
  const nCards = state.cards.filter((c) => c.subjectId === s.id).length, nDue = dueCards(s.id).length;
  const left = topicsLeft(s);
  return h('section', { class: 'card goal stack-sm', style: { '--pc': colorOf(s) }, 'aria-label': s.name },
    h('div', { class: 'row', style: { flexWrap: 'nowrap', alignItems: 'flex-start' } },
      h('div', { class: 'grow' }, h('h2', null, `${s.emoji || '📚'} ${s.name}`),
        h('div', { class: 'row', style: { marginTop: '4px' } }, s.instructor ? h('span', { class: 'muted small' }, s.instructor) : null, ex ? badge(`${ex.title}: ${daysTo(ex.date) === 0 ? 'النهارده' : num(daysTo(ex.date)) + ' يوم'}`, examUrgency(daysTo(ex.date))) : null, g ? badge(`${g.letter} · ${num(Math.round(g.pct))}٪`, 'mute') : null)),
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'تعديل المادة', onClick: () => subjectDrawer(s) }, icon('edit', 18))),
    h('div', null, h('div', { class: 'row between small muted' }, h('span', null, 'تقدّم المنهج'), h('span', { class: 'num' }, `${num((s.topics || []).filter((t) => t.done).length)} / ${num((s.topics || []).length)}`)), h('div', { class: 'progress', style: { marginTop: '4px' } }, h('i', { style: { width: Math.round(p * 100) + '%' } }))),
    (s.topics || []).length ? h('details', { class: 'topics' }, h('summary', null, left.length ? `${num(left.length)} موضوع متبقي` : 'خلّصت كل المواضيع 🎉'),
      h('div', null, s.topics.map((t) => h('div', { class: 'task-row' + (t.done ? ' done' : '') }, h('button', { class: 'check', type: 'button', 'aria-pressed': String(!!t.done), 'aria-label': t.text, onClick: async () => { t.done = !t.done; await save('subjects', s, { silent: true }); emit(); } }, icon('check', 16)), h('span', { class: 'task-text' }, t.text))))) : null,
    h('div', { class: 'row' },
      h('button', { class: 'btn btn-sm btn-primary', type: 'button', onClick: () => study(s.id, 25) }, icon('timer', 16), 'ذاكر ٢٥ دقيقة'),
      h('button', { class: 'btn btn-sm', type: 'button', onClick: () => { ui.filter = s.id; ui.tab = 'cards'; emit(); } }, `${num(nCards)} بطاقة`, nDue ? h('span', { class: 'badge', style: { marginInlineStart: '6px' } }, `${num(nDue)} مستحقة`) : null)));
}
function subjects() {
  return state.subjects.length ? h('div', { class: 'stack' }, state.subjects.map(subjectCard))
    : h('div', { class: 'card' }, emptyState('ضيف أول مادة', 'مواضيع + امتحانات + بطاقات. كل ده في مكان واحد.', h('button', { class: 'btn btn-primary', type: 'button', onClick: () => subjectDrawer() }, icon('plus', 18), 'مادة جديدة'), 'book'));
}

function cardsTab() {
  if (ui.review) { bindKeys(); return reviewView(); }
  const sel = select([['', 'كل المواد'], ...state.subjects.map((s) => [s.id, `${s.emoji || '📚'} ${s.name}`])], { value: ui.filter, 'aria-label': 'تصفية المادة' });
  sel.addEventListener('change', () => { ui.filter = sel.value; emit(); });
  const list = state.cards.filter((c) => !ui.filter || c.subjectId === ui.filter).sort((a, b) => (a.due || 0) - (b.due || 0));
  const due = dueCards(ui.filter).length, nw = Math.min(newCards(ui.filter).length, NEW_PER_DAY);
  bindKeys();
  return h('div', { class: 'stack' },
    h('div', { class: 'card row between', style: { gap: '12px' } },
      h('div', { class: 'row' }, sel, h('span', { class: 'muted small' }, `${num(list.length)} بطاقة · ${num(due)} مراجعة · ${num(nw)} جديدة`)),
      h('div', { class: 'row' }, h('button', { class: 'btn', type: 'button', onClick: () => cardsDrawer(null, ui.filter) }, icon('plus', 18), 'بطاقات'),
        h('button', { class: 'btn btn-primary', type: 'button', disabled: !(due + nw), onClick: () => startReview(ui.filter) }, icon('play', 18), `ابدأ المراجعة (${num(due + nw)})`))),
    list.length ? h('div', { class: 'card' }, list.slice(0, 200).map((c) => { const s = find('subjects', c.subjectId), d = c.seen ? daysTo(c.due) : null;
      return h('button', { class: 'list-row rv-row', type: 'button', style: { '--pc': s ? colorOf(s) : 'var(--accent)' }, onClick: () => cardsDrawer(c) },
        h('span', { class: 'pdot' }), h('span', { class: 'grow', dir: 'auto' }, h('strong', null, c.front), h('span', { class: 'muted small', style: { display: 'block' } }, c.back.slice(0, 90))),
        badge(!c.seen ? 'جديدة' : d <= 0 ? 'مستحقة' : `بعد ${num(d)} يوم`, !c.seen ? '' : d <= 0 ? 'warn' : 'mute')); })) :
      h('div', { class: 'card' }, emptyState('مفيش بطاقات', 'اكتب سؤال وإجابة وهنراجعهم بنظام التكرار المتباعد.', h('button', { class: 'btn btn-primary', type: 'button', onClick: () => cardsDrawer() }, icon('plus', 18), 'أضف بطاقات'), 'layout')));
}

function gradesTab() {
  const g = gpa(), rows = state.subjects.map((s) => ({ s, g: subjectGrade(s) }));
  if (!state.subjects.length) return h('div', { class: 'card' }, emptyState('مفيش مواد', 'أضف مادة ودرجاتك وهنحسب المعدل.', h('button', { class: 'btn btn-primary', type: 'button', onClick: () => subjectDrawer() }, icon('plus', 18), 'مادة جديدة'), 'star'));
  return h('div', { class: 'stack' },
    h('div', { class: 'stat-grid' },
      h('div', { class: 'stat good' }, h('div', { class: 'stat-l' }, 'المعدل التراكمي (GPA)'), h('div', { class: 'stat-v num' }, g ? g.gpa.toFixed(2) : '—'), h('div', { class: 'muted small' }, g ? `من ٤٫٠٠ · ${num(g.n)} مواد · ${num(g.credits)} ساعة` : 'أدخل درجات الامتحانات')),
      h('div', { class: 'stat' }, h('div', { class: 'stat-l' }, 'النسبة العامة'), h('div', { class: 'stat-v num' }, rows.filter((r) => r.g).length ? num(Math.round(rows.filter((r) => r.g).reduce((a, r) => a + r.g.pct, 0) / rows.filter((r) => r.g).length)) + '٪' : '—'))),
    h('div', { class: 'card' }, rows.map(({ s, g: sg }) => h('div', { class: 'grade-row-s', style: { '--pc': colorOf(s) } },
      h('div', { class: 'grow' }, h('strong', null, `${s.emoji || '📚'} ${s.name}`), h('span', { class: 'muted small', style: { display: 'block' } }, `${num(s.credits || 0)} ساعة`, (s.exams || []).filter((e) => e.score != null).map((e) => ` · ${e.title}: ${num(e.score)}/${num(e.max)}`).join(''))),
      sg ? h('div', { class: 'tc' }, h('div', { class: 'num', style: { fontSize: '1.25rem', fontWeight: 800 } }, `${sg.letter} · ${num(Math.round(sg.pct))}٪`),
        sg.need != null ? h('div', { class: 'small ' + (sg.need > 100 ? 'danger-t' : 'muted') }, sg.need > 100 ? `الهدف ${num(s.target)}٪ صعب جدًا` : sg.need <= 0 ? `حققت هدف ${num(s.target)}٪` : `محتاج ${num(sg.need)}٪ في الباقي لبلوغ ${num(s.target)}٪`) : null)
        : h('span', { class: 'muted small' }, 'لا درجات بعد'))),
    h('p', { class: 'muted small', style: { marginTop: '10px' } }, 'الحساب بمقياس مئوي شائع (A+ ٩٧ فأكثر = ٤٫٠). تقدّر الأرقام بالأوزان اللي أدخلتها لكل امتحان، وقد يختلف مقياس جامعتك قليلًا.')));
}

export function render(view) {
  view.appendChild(pageHead('المذاكرة', 'منهج، امتحانات، بطاقات مراجعة، ودرجات. كل اللي طالب محتاجه.',
    h('button', { class: 'btn', type: 'button', onClick: () => cardsDrawer() }, icon('layout', 18), 'بطاقات'),
    h('button', { class: 'btn btn-primary', type: 'button', onClick: () => subjectDrawer() }, icon('plus', 18), 'مادة جديدة')));
  view.appendChild(h('div', { class: 'tabs', role: 'tablist' }, TABS.map(([k, l, ic]) => h('button', { class: 'tab', role: 'tab', type: 'button', 'aria-selected': String(ui.tab === k), onClick: () => { ui.tab = k; if (k !== 'cards') ui.review = null; emit(); } }, l))));
  view.appendChild({ overview, subjects, cards: cardsTab, grades: gradesTab }[ui.tab]());
}

export { startReview };
