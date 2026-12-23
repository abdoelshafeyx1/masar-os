// منطق المذاكرة: التكرار المتباعد (SM-2)، العدّ التنازلي للامتحانات، الخطة اليومية، الدرجات والـ GPA
import { state, save } from './state.js';
import { startOfDay, addDays, DAY } from './domain.js';

export const NEW_PER_DAY = 20;
export const GRADES = [['again', 'تاني', 'ما اتذكرتش'], ['hard', 'صعبة', 'بصعوبة'], ['good', 'كويس', 'اتذكرتها'], ['easy', 'سهلة', 'فورًا']];

/* ---------- البطاقات (SM-2 مبسّط) ---------- */
export function schedule(card, grade, now = Date.now()) {
  const c = { ...card };
  let ease = c.ease || 2.5, iv = c.interval || 0, reps = c.reps || 0;
  if (grade === 'again') { reps = 0; iv = 0; ease = Math.max(1.3, ease - 0.2); c.lapses = (c.lapses || 0) + 1; }
  else if (grade === 'hard') { iv = Math.max(1, Math.round(Math.max(1, iv) * 1.2)); ease = Math.max(1.3, ease - 0.15); reps++; }
  else if (grade === 'good') { iv = reps === 0 ? 1 : reps === 1 ? 3 : Math.round(iv * ease); reps++; }
  else { iv = reps === 0 ? 4 : Math.max(4, Math.round(Math.max(iv, 1) * ease * 1.3)); ease += 0.15; reps++; }
  return { ...c, ease, interval: iv, reps, seen: true, lastReview: now, due: iv === 0 ? startOfDay(now) : addDays(startOfDay(now), iv) };
}
export const nextIntervalLabel = (card, grade) => {
  const s = schedule(card, grade);
  return s.interval === 0 ? 'دلوقتي' : s.interval === 1 ? 'بكرة' : s.interval < 30 ? `${s.interval} يوم` : `${Math.round(s.interval / 30)} شهر`;
};
const cardsOf = (subjectId) => state.cards.filter((c) => !subjectId || c.subjectId === subjectId);
export const dueCards = (subjectId) => cardsOf(subjectId).filter((c) => c.seen && c.due <= startOfDay());
export const newCards = (subjectId) => cardsOf(subjectId).filter((c) => !c.seen);
export const reviewedToday = () => state.cards.filter((c) => c.lastReview && startOfDay(c.lastReview) === startOfDay()).length;
export function buildQueue(subjectId) {
  const newLeft = Math.max(0, NEW_PER_DAY - state.cards.filter((c) => c.firstSeen && startOfDay(c.firstSeen) === startOfDay()).length);
  return [...dueCards(subjectId).sort((a, b) => a.due - b.due), ...newCards(subjectId).slice(0, newLeft)];
}
export async function grade(card, g) {
  const next = schedule(card, g);
  if (!card.seen) next.firstSeen = Date.now();
  Object.assign(card, next);
  await save('cards', card, { silent: true });
  return card;
}

/* ---------- المواد والامتحانات ---------- */
export const daysTo = (ts) => Math.ceil((startOfDay(ts) - startOfDay()) / DAY);
export const topicProgress = (s) => { const t = s.topics || []; return t.length ? t.filter((x) => x.done).length / t.length : 0; };
export const topicsLeft = (s) => (s.topics || []).filter((x) => !x.done);
export const upcomingExams = () => state.subjects.flatMap((s) => (s.exams || []).filter((e) => e.date && daysTo(e.date) >= 0 && e.score == null).map((e) => ({ s, e, days: daysTo(e.date) }))).sort((a, b) => a.days - b.days);
export const examUrgency = (d) => (d <= 3 ? 'danger' : d <= 10 ? 'warn' : '');

// خطة اليوم: لكل مادة عندها امتحان خلال ٦٠ يوم، المواضيع المتبقية موزّعة على الأيام المتاحة
export function todayPlan() {
  const out = [];
  state.subjects.forEach((s) => {
    const ex = (s.exams || []).filter((e) => e.date && e.score == null && daysTo(e.date) >= 0 && daysTo(e.date) <= 60).sort((a, b) => a.date - b.date)[0];
    const left = topicsLeft(s);
    if (!ex || !left.length) return;
    const days = Math.max(1, daysTo(ex.date) - 1), perDay = Math.max(1, Math.ceil(left.length / days));
    out.push({ s, exam: ex, days: daysTo(ex.date), perDay, topics: left.slice(0, perDay), left: left.length });
  });
  return out.sort((a, b) => a.days - b.days);
}
export const studyMinutes = (days = 7, subjectId) => state.sessions.filter((x) => x.subjectId && (!subjectId || x.subjectId === subjectId) && x.at >= startOfDay() - (days - 1) * DAY).reduce((a, x) => a + (Number(x.minutes) || 0), 0);

/* ---------- الدرجات ---------- */
export const SCALE = [[97, 'A+', 4], [93, 'A', 4], [89, 'A-', 3.7], [84, 'B+', 3.3], [80, 'B', 3], [76, 'B-', 2.7], [73, 'C+', 2.3], [70, 'C', 2], [67, 'C-', 1.7], [64, 'D+', 1.3], [60, 'D', 1], [0, 'F', 0]];
export const letter = (pct) => SCALE.find(([min]) => pct >= min);
export function subjectGrade(s) {
  const g = (s.exams || []).filter((e) => e.score != null && e.max > 0);
  if (!g.length) return null;
  const w = g.reduce((a, e) => a + (Number(e.weight) || 0), 0);
  const pct = w > 0 ? g.reduce((a, e) => a + (e.score / e.max) * (Number(e.weight) || 0), 0) / w * 100 : g.reduce((a, e) => a + e.score / e.max, 0) / g.length * 100;
  const gradedW = w, remainW = Math.max(0, 100 - w);
  let need = null;
  if (s.target && remainW > 0 && w > 0) need = Math.round(((s.target * 100 - pct * gradedW) / remainW) * 10) / 10;   // النسبة المطلوبة في الباقي لبلوغ الهدف
  const [, L, pts] = letter(pct);
  return { pct, letter: L, points: pts, need, remainW };
}
export function gpa() {
  const rows = state.subjects.map((s) => ({ s, g: subjectGrade(s) })).filter((r) => r.g);
  const cr = rows.reduce((a, r) => a + (Number(r.s.credits) || 3), 0);
  return cr ? { gpa: rows.reduce((a, r) => a + r.g.points * (Number(r.s.credits) || 3), 0) / cr, credits: cr, n: rows.length } : null;
}
