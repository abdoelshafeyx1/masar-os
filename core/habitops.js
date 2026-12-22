// منطق العادات: التسجيل اليومي، السلاسل (streaks)، النسبة، الأحياء
import { save } from './state.js';
import { toInputDate, fromInputDate, addDays, startOfDay } from './domain.js';

export const key = (ts) => toInputDate(ts);
// days: أيام الأسبوع المجدولة (0=الأحد…6=السبت). فارغ = كل يوم
export const scheduled = (h, ts) => !h.days?.length || h.days.includes(new Date(ts).getDay());
export const isDone = (h, ts) => (h.log || []).includes(key(ts));

export async function toggleDay(h, ts = startOfDay()) {
  const k = key(ts), s = new Set(h.log || []);
  s.has(k) ? s.delete(k) : s.add(k);
  h.log = [...s].sort();
  await save('habits', h);
}

export function streak(h) {
  let ts = startOfDay(), n = 0;
  if (scheduled(h, ts) && !isDone(h, ts)) ts = addDays(ts, -1);        // اليوم لسه ما انتهى
  for (let i = 0; i < 800; i++) {
    if (!scheduled(h, ts)) { ts = addDays(ts, -1); continue; }
    if (isDone(h, ts)) { n++; ts = addDays(ts, -1); } else break;
  }
  return n;
}

export function bestStreak(h) {
  const log = h.log || [];
  if (!log.length) return 0;
  const today = startOfDay();
  let best = 0, cur = 0;
  for (let ts = fromInputDate(log[0]); ts <= today; ts = addDays(ts, 1)) {
    if (!scheduled(h, ts)) continue;
    if (isDone(h, ts)) { cur++; if (cur > best) best = cur; }
    else if (ts < today) cur = 0;
  }
  return best;
}

export function rate(h, days = 30) {
  const today = startOfDay(), born = startOfDay(h.createdAt || today);
  let sch = 0, done = 0;
  for (let i = 0; i < days; i++) {
    const ts = addDays(today, -i);
    if (ts < born || !scheduled(h, ts)) continue;
    sch++;
    if (isDone(h, ts)) done++;
  }
  return sch ? done / sch : 0;
}

// مستوى الشدة 0..4 ليوم معيّن لمجموعة عادات
export function dayLevel(habits, ts) {
  const due = habits.filter((h) => scheduled(h, ts) && startOfDay(h.createdAt || ts) <= ts);
  if (!due.length) return { level: -1, done: 0, total: 0 };
  const done = due.filter((h) => isDone(h, ts)).length;
  const f = done / due.length;
  return { level: done === 0 ? 0 : f < 0.34 ? 1 : f < 0.67 ? 2 : f < 1 ? 3 : 4, done, total: due.length };
}

export const HABIT_IDEAS = [
  ['💧', 'شرب 2 لتر مياه'], ['📖', 'قراءة 20 دقيقة'], ['🏃', 'حركة أو رياضة'], ['🧘', 'هدوء 5 دقايق'],
  ['📝', 'مراجعة اليوم قبل النوم'], ['😴', 'النوم قبل 12'], ['💻', 'ساعة تركيز على المشروع'], ['🤲', 'ورد يومي'],
];
