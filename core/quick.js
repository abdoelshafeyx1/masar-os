// سطر الإضافة الذكية: معاينة لحظية لما فُهم + إدخال صوتي
import { h, icon, clear, toast, input } from './ui.js';
import { state, save, find } from './state.js';
import { parseSmart } from './smart.js';
import { startOfDay, relDay } from './domain.js';
import { openToday } from './taskops.js';

const REP = { daily: 'كل يوم', weekly: 'كل أسبوع', monthly: 'كل شهر' };
const KIND = { inbox: 'فكرة للصندوق', note: 'ملاحظة جديدة', habit: 'عادة جديدة' };

export async function addSmart(raw, { defaultToday = false } = {}) {
  const r = parseSmart(raw, { projects: state.projects });
  const text = r.text || String(raw).trim();
  if (!text) return false;
  if (r.kind === 'inbox') { await save('inbox', { text }); toast('اتضافت للصندوق'); return true; }
  if (r.kind === 'note') { await save('notes', { title: text, body: '', tags: [], pinned: false, emoji: '', projectId: '' }); toast('اتضافت ملاحظة'); return true; }
  if (r.kind === 'habit') { await save('habits', { name: text, emoji: '🎯', color: 'teal', days: [], log: [], archived: false }); toast('اتضافت عادة'); return true; }
  const due = r.due ?? (defaultToday || r.repeat ? startOfDay() : null), isT = due === startOfDay(), room = openToday().length < 5;
  await save('tasks', { text, status: 'todo', done: false, priority: r.priority, tags: r.tags, due, repeat: r.repeat, projectId: r.projectId, today: isT && room });
  toast(isT ? (room ? 'اتضافت محطة لليوم' : 'اتضافت بتاريخ النهارده. أولويات اليوم ممتلئة (٥).') : due ? `اتضافت: ${relDay(due)}` : 'اتضافت للمهام');
  return true;
}

export function quickAdd() {
  const inp = input({ class: 'input qa-input', placeholder: 'مثال: مكالمة العميل بكرة عاجل #شغل', maxlength: 200, 'aria-label': 'إضافة سريعة', enterkeyhint: 'done' });
  const pre = h('div', { class: 'qa-pre', 'aria-live': 'polite' });
  const paint = () => {
    clear(pre); const v = inp.value.trim(); if (!v) return;
    const r = parseSmart(v, { projects: state.projects }), c = [];
    if (r.kind !== 'task') c.push(KIND[r.kind]);
    else {
      c.push(r.due != null ? relDay(r.due) : 'النهارده');
      if (r.priority !== 'med') c.push(r.priority === 'high' ? 'أولوية عالية' : 'أولوية منخفضة');
      if (r.repeat) c.push(REP[r.repeat]);
      if (r.projectId) c.push(find('projects', r.projectId)?.name);
      r.tags.forEach((t) => c.push('#' + t));
    }
    c.filter(Boolean).forEach((x) => pre.appendChild(h('span', null, x)));
  };
  const submit = async () => { const v = inp.value.trim(); if (!v) return inp.focus(); inp.value = ''; paint(); await addSmart(v, { defaultToday: true }); };
  inp.addEventListener('input', paint);
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); submit(); } });

  const SR = window.SpeechRecognition || window.webkitSpeechRecognition; let rec = null;
  const mic = SR ? h('button', { class: 'qa-btn', type: 'button', 'aria-label': 'إضافة بالصوت', 'aria-pressed': 'false', title: 'اتكلم. المتصفح هو اللي بيحوّل الصوت لنص وممكن يبعته لخدمته.', onClick: () => {
    if (rec) { rec.stop(); return; }
    rec = new SR(); rec.lang = 'ar-EG'; rec.interimResults = true; mic.setAttribute('aria-pressed', 'true');
    rec.onresult = (e) => { inp.value = [...e.results].map((x) => x[0].transcript).join(' '); paint(); };
    rec.onerror = (e) => { if (e.error === 'not-allowed') toast('المتصفح مانع الميكروفون. اسمح له من إعدادات الموقع.'); else if (e.error !== 'aborted' && e.error !== 'no-speech') toast('الإدخال الصوتي مش متاح دلوقتي.'); };
    rec.onend = () => { rec = null; mic.setAttribute('aria-pressed', 'false'); inp.focus(); };
    try { rec.start(); } catch { rec = null; mic.setAttribute('aria-pressed', 'false'); }
  } }, icon('mic', 20)) : null;
  return h('div', { class: 'qa' }, h('div', { class: 'qa-row' }, inp, mic, h('button', { class: 'qa-btn qa-go', type: 'button', 'aria-label': 'إضافة', onClick: submit }, icon('plus', 20))), pre);
}
