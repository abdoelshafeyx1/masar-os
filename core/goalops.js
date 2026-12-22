// منطق الأهداف (OKR): كل هدف له نتائج رئيسية (KR) يدوية أو مرتبطة بمشروع أو عادة
import { find } from './state.js';
import { progress, toInputDate, num, DAY, startOfDay } from './domain.js';

export const KR_TYPES = [['manual', 'رقم يدوي'], ['project', 'تقدّم مشروع'], ['habit', 'التزام بعادة']];
export const PERIODS = [['quarter', 'ربع سنوي'], ['year', 'سنوي'], ['custom', 'مخصص']];

export function periodEnd(period, from = Date.now()) {
  const d = new Date(from);
  if (period === 'year') return new Date(d.getFullYear(), 11, 31).getTime();
  if (period === 'quarter') { const q = Math.floor(d.getMonth() / 3); return new Date(d.getFullYear(), q * 3 + 3, 0).getTime(); }
  return new Date(d.getFullYear(), d.getMonth() + 1, 0).getTime();
}

export function habitCount(g, habit) {
  const from = toInputDate(g.start || g.createdAt), to = toInputDate(Math.min(g.due || Date.now(), Date.now()));
  return (habit.log || []).filter((k) => k >= from && k <= to).length;
}

export function krProgress(g, kr) {
  if (kr.type === 'project') { const p = find('projects', kr.refId); return p ? progress(p).pct / 100 : 0; }
  if (kr.type === 'habit') { const h = find('habits', kr.refId); return h && kr.target ? Math.min(1, habitCount(g, h) / kr.target) : 0; }
  return kr.target ? Math.max(0, Math.min(1, (Number(kr.current) || 0) / kr.target)) : 0;
}

export function krLabel(g, kr) {
  if (kr.type === 'project') { const p = find('projects', kr.refId); return p ? `${num(Math.round(progress(p).pct))}%` : 'المشروع محذوف'; }
  if (kr.type === 'habit') { const h = find('habits', kr.refId); return h ? `${num(habitCount(g, h))} / ${num(kr.target)} يوم` : 'العادة محذوفة'; }
  return `${num(kr.current || 0)} / ${num(kr.target)}${kr.unit ? ' ' + kr.unit : ''}`;
}

export function goalProgress(g) {
  const krs = g.krs || [];
  return krs.length ? krs.reduce((a, k) => a + krProgress(g, k), 0) / krs.length : 0;
}

// هل أنت على المسار؟ نقارن الإنجاز بنسبة الوقت المنقضي
export function pace(g) {
  const start = g.start || g.createdAt, due = g.due;
  if (!due) return { status: 'none', left: null };
  const total = Math.max(DAY, due - start), elapsed = Math.min(1, Math.max(0, (Date.now() - start) / total));
  const pct = goalProgress(g), left = Math.ceil((startOfDay(due) - startOfDay()) / DAY);
  if (pct >= 1) return { status: 'done', left };
  if (left < 0) return { status: 'late', left };
  return { status: pct + 0.1 >= elapsed ? 'ok' : 'behind', left, elapsed };
}

export const GOAL_TEMPLATES = [
  { emoji: '🚀', color: 'teal', period: 'quarter', title: 'إطلاق منتج هذا الربع', krs: [{ type: 'manual', text: 'عدد العملاء الأوائل', target: 10, unit: 'عميل' }, { type: 'manual', text: 'منشورات الإطلاق', target: 15, unit: 'منشور' }] },
  { emoji: '💰', color: 'amber', period: 'quarter', title: 'زيادة دخل العمل الحر', krs: [{ type: 'manual', text: 'مشاريع جديدة', target: 6, unit: 'مشروع' }, { type: 'manual', text: 'عروض أسعار مُرسلة', target: 20, unit: 'عرض' }] },
  { emoji: '📚', color: 'violet', period: 'quarter', title: 'إتقان مهارة جديدة', krs: [{ type: 'manual', text: 'دروس مكتملة', target: 30, unit: 'درس' }, { type: 'manual', text: 'مشاريع تطبيقية', target: 2, unit: 'مشروع' }] },
  { emoji: '💪', color: 'rose', period: 'quarter', title: 'لياقة وصحة أفضل', krs: [{ type: 'manual', text: 'جلسات رياضة', target: 36, unit: 'جلسة' }] },
];
