// عمليات المهام المشتركة: الحالة، التكرار، مزامنة خطوات المشروع
import { state, save, find } from './state.js';
import { addDays, addMonths, startOfDay } from './domain.js';

export const taskStatus = (t) => (t.done ? 'done' : t.status && t.status !== 'done' ? t.status : 'todo');

function nextDue(t) {
  const base = t.due || startOfDay();
  if (t.repeat === 'daily') return addDays(base, 1);
  if (t.repeat === 'weekly') return addDays(base, 7);
  if (t.repeat === 'monthly') { const d = new Date(addMonths(base, 1)); d.setHours(0, 0, 0, 0); return d.getTime(); }
  return null;
}

export async function setTaskStatus(t, status) {
  const wasDone = !!t.done;
  t.status = status;
  t.done = status === 'done';
  t.doneAt = t.done ? (wasDone ? t.doneAt : Date.now()) : null;
  if (t.stepId && t.projectId) {
    const p = find('projects', t.projectId);
    const s = p?.steps?.find((x) => x.id === t.stepId);
    if (s) { s.done = t.done; await save('projects', p, { silent: true }); }
  }
  // مهمة متكررة: عند الإنجاز تُنشأ نسختها القادمة تلقائياً (مرة واحدة)
  if (t.done && !wasDone && t.repeat && !t.spawned) {
    t.spawned = true;
    await save('tasks', {
      text: t.text, status: 'todo', done: false, due: nextDue(t), priority: t.priority || 'med',
      projectId: t.projectId || null, tags: [...(t.tags || [])], repeat: t.repeat, notes: t.notes || '', today: false,
    }, { silent: true });
  }
  await save('tasks', t);
}
export const setTaskDone = (t, done) => setTaskStatus(t, done ? 'done' : 'todo');

export const STATUS_ORDER = { doing: 0, todo: 1, done: 2 };
export const PRIORITY_ORDER = { high: 0, med: 1, low: 2 };
export const openToday = () => state.tasks.filter((t) => t.today && !t.done);
