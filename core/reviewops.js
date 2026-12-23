// منطق المراجعات الأسبوعية والشهرية: حساب الفترات + أرقام تلقائية من باقي النظام
import { state } from './state.js';
import { startOfDay, addDays, DAY, toInputDate, docTotals } from './domain.js';
import { isDone, scheduled } from './habitops.js';
import { goalProgress } from './goalops.js';

export const KINDS = [['week', 'أسبوعية'], ['month', 'شهرية']];

// الأسبوع يبدأ السبت. offset = 0 الحالي، -1 السابق، وهكذا
export function period(kind, offset = 0, now = Date.now()) {
  const t = startOfDay(now);
  if (kind === 'month') {
    const d = new Date(t); const s = new Date(d.getFullYear(), d.getMonth() + offset, 1), e = new Date(d.getFullYear(), d.getMonth() + offset + 1, 1);
    return { kind, start: s.getTime(), end: e.getTime() };
  }
  const s0 = addDays(t, -((new Date(t).getDay() - 6 + 7) % 7));
  const start = addDays(s0, offset * 7);
  return { kind, start, end: addDays(start, 7) };
}
export function periodLabel(p) {
  if (p.kind === 'month') return new Intl.DateTimeFormat('ar-EG', { month: 'long', year: 'numeric' }).format(p.start);
  const f = new Intl.DateTimeFormat('ar-EG', { day: 'numeric', month: 'long' });
  return `${f.format(p.start)} – ${f.format(addDays(p.end, -1))}`;
}
export const findReview = (p) => state.reviews.find((r) => r.kind === p.kind && r.start === p.start) || null;
export const reviewTitle = (p) => `مراجعة ${p.kind === 'month' ? 'شهر' : 'أسبوع'} ${p.kind === 'month' ? toInputDate(p.start).slice(0, 7) : toInputDate(p.start)}`;

const inR = (ts, p) => !!ts && ts >= p.start && ts < p.end;

export function stats(p) {
  const today = startOfDay(), upto = Math.min(p.end, addDays(today, 1));
  const doneTasks = state.tasks.filter((t) => t.done && inR(t.doneAt, p));
  const due = state.tasks.filter((t) => inR(t.due, p));
  const dueDone = due.filter((t) => t.done).length;
  const focus = state.sessions.filter((s) => inR(s.at, p)).reduce((a, s) => a + (Number(s.minutes) || 0), 0);
  // الالتزام بالعادات: الأيام المنجزة ÷ الأيام المجدولة (حتى اليوم فقط)
  let sched = 0, did = 0;
  const live = state.habits.filter((h) => !h.archived);
  for (let ts = p.start; ts < upto; ts = addDays(ts, 1)) live.forEach((h) => { if (startOfDay(h.createdAt || ts) <= ts && scheduled(h, ts)) { sched++; if (isDone(h, ts)) did++; } });
  const daily = [];
  for (let ts = p.start; ts < p.end; ts = addDays(ts, 1)) daily.push({ ts, n: doneTasks.filter((t) => startOfDay(t.doneAt) === ts).length, future: ts > today });
  const income = {};
  if (state.prefs?.freelance) state.invoices.filter((d) => d.type === 'invoice' && d.status === 'paid' && inR(d.paidAt, p)).forEach((d) => { income[d.currency] = (income[d.currency] || 0) + docTotals(d).total; });
  return {
    done: doneTasks.length, due: due.length, dueDone, focus, sessions: state.sessions.filter((s) => inR(s.at, p)).length,
    habitRate: sched ? did / sched : null, habitDid: did, habitSched: sched,
    projectsDone: state.projects.filter((x) => x.status === 'done' && inR(x.doneAt, p)).length,
    goals: state.goals.filter((g) => g.status !== 'done').map((g) => ({ g, pct: goalProgress(g) })),
    inbox: state.inbox.length, income, daily,
  };
}
export const prevPeriod = (p) => period(p.kind, 0, p.kind === 'month' ? new Date(p.start - DAY).getTime() : p.start - DAY);

// عدد الفترات المتتالية المراجَعة (من الحالية أو السابقة للخلف)
export function reviewStreak(kind) {
  let off = findReview(period(kind, 0)) ? 0 : -1, n = 0;
  while (findReview(period(kind, off))?.saved) { n++; off--; }
  return n;
}

export const PROMPTS = {
  week: [['wins', 'أهم إنجازاتي الأسبوع ده', 'إيه اللي أنا فخور إني خلّصته؟'], ['hard', 'اللي عطّلني أو تعبني', 'إيه اللي أخد وقت أو طاقة أكتر من اللازم؟'], ['lesson', 'اتعلمت إيه', 'حاجة هعملها مختلف المرة الجاية'], ['next', 'أولويات الأسبوع الجاي (سطر لكل أولوية، ٣ بالكتير)', 'كل سطر هيتحوّل مهمة لو حبيت']],
  month: [['wins', 'أبرز إنجازات الشهر', 'الأرقام والنتايج مش بس الانشغال'], ['hard', 'العقبات والأنماط المتكررة', 'إيه اللي اتكرر ومحتاج حل جذري؟'], ['lesson', 'الدروس المستفادة', 'ابدأ / وقّف / كمّل'], ['goals', 'مراجعة الأهداف', 'هل أهدافي لسه صح؟ إيه اللي يتعدّل؟'], ['next', 'أولويات الشهر الجاي (سطر لكل أولوية، ٣ بالكتير)', 'كل سطر هيتحوّل مهمة لو حبيت']],
};
export const MOODS = ['😞', '😕', '😐', '🙂', '😄'];
