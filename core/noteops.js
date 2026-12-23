// منطق الملاحظات: الروابط [[ ]]، الوسوم #، الـ Backlinks، البحث، القوالب
import { state, save } from './state.js';
import { toInputDate, startOfDay } from './domain.js';

const LINK_RE = /\[\[([^\]\n]{1,100})\]\]/g;
const TAG_RE = /(^|[\s(])#([\p{L}\p{N}_-]{1,30})/gu;
export const tkey = (t) => String(t || '').trim().toLowerCase();

export function linksOf(note) {
  const out = new Set();
  for (const m of (note.body || '').matchAll(LINK_RE)) out.add(m[1].trim());
  return [...out];
}
export function tagsOf(note) {
  const out = new Set((note.tags || []).map((t) => t.trim()).filter(Boolean));
  for (const line of (note.body || '').split('\n')) {
    if (/^\s*#{1,6}\s/.test(line)) continue;                     // عناوين Markdown مش وسوم
    for (const m of line.matchAll(TAG_RE)) out.add(m[2]);
  }
  return [...out];
}
export const byTitle = (title) => { const k = tkey(title); return k ? state.notes.find((n) => tkey(n.title) === k) : null; };
export const backlinks = (note) => {
  const k = tkey(note.title);
  return k ? state.notes.filter((n) => n.id !== note.id && linksOf(n).some((l) => tkey(l) === k)) : [];
};
export function allTags() {
  const m = new Map();
  state.notes.forEach((n) => tagsOf(n).forEach((t) => m.set(t, (m.get(t) || 0) + 1)));
  return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ar'));
}
export const sortNotes = (list) => [...list].sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (b.updatedAt || 0) - (a.updatedAt || 0));

export function excerpt(note, n = 90) {
  const t = (note.body || '').replace(/```[\s\S]*?```/g, ' ').replace(/^#{1,6}\s+/gm, '').replace(/\[\[([^\]]+)\]\]/g, '$1').replace(/[*_`>#-]|\[( |x)\]/g, ' ').replace(/\s+/g, ' ').trim();
  return t.length > n ? t.slice(0, n) + '…' : t;
}

// بحث بسيط بالأوزان: العنوان > الوسوم > النص
export function search(q) {
  const k = tkey(q);
  if (!k) return [];
  const out = [];
  for (const n of state.notes) {
    const title = tkey(n.title), body = (n.body || '').toLowerCase();
    let score = 0, snip = '';
    if (title === k) score += 100; else if (title.includes(k)) score += 60;
    if (tagsOf(n).some((t) => tkey(t).includes(k))) score += 30;
    const i = body.indexOf(k);
    if (i >= 0) { score += 10; const s = Math.max(0, i - 30); snip = (s ? '…' : '') + n.body.slice(s, i + k.length + 50).replace(/\s+/g, ' ') + '…'; }
    if (score) out.push({ note: n, score, snip });
  }
  return out.sort((a, b) => b.score - a.score || (b.note.updatedAt || 0) - (a.note.updatedAt || 0));
}

// عند تغيير عنوان ملاحظة: حدّث [[العنوان القديم]] في باقي الملاحظات
export async function renameLinks(oldTitle, newTitle) {
  const ok = tkey(oldTitle);
  if (!ok || !newTitle.trim() || ok === tkey(newTitle)) return 0;
  let n = 0;
  for (const note of state.notes) {
    const body = (note.body || '').replace(LINK_RE, (all, t) => (tkey(t) === ok ? `[[${newTitle.trim()}]]` : all));
    if (body !== note.body) { note.body = body; await save('notes', note, { silent: true }); n++; }
  }
  return n;
}

export async function createNote(init = {}) {
  return save('notes', { title: '', body: '', tags: [], pinned: false, emoji: '', projectId: '', ...init }, { silent: true });
}

const dayTitle = () => toInputDate(startOfDay());
export const DAILY_TITLE = dayTitle;
export const NOTE_TEMPLATES = [
  { id: 'blank', emoji: '📝', name: 'ملاحظة فاضية', title: '', body: '' },
  { id: 'daily', emoji: '📅', name: 'يوميات اليوم', title: () => dayTitle(), tags: ['يوميات'],
    body: '## أهم ٣ حاجات النهارده\n- [ ] \n- [ ] \n- [ ] \n\n## حصل إيه\n\n## اتعلمت إيه\n\n## بكرة\n- [ ] \n' },
  { id: 'meeting', emoji: '🤝', name: 'اجتماع / مكالمة عميل', title: 'اجتماع ', tags: ['اجتماعات'],
    body: '**مع:** \n**التاريخ:** \n\n## الأجندة\n- \n\n## الملاحظات\n\n## القرارات\n- \n\n## المطلوب بعد الاجتماع\n- [ ] \n' },
  { id: 'idea', emoji: '💡', name: 'فكرة', title: 'فكرة: ', tags: ['أفكار'],
    body: '## الفكرة في جملة\n\n## المشكلة اللي بتحلها\n\n## ليه دلوقتي؟\n\n## أصغر نسخة ممكن تتجرّب\n\n## الخطوة الجاية\n- [ ] \n' },
  { id: 'learn', emoji: '📚', name: 'ملخص تعلّم', title: 'تعلّم: ', tags: ['تعلّم'],
    body: '**المصدر:** \n\n## أهم الأفكار\n- \n\n## بالكلمات بتاعتي\n\n## أطبقها إزاي؟\n- [ ] \n\n## أسئلة لسه عندي\n- \n' },
  { id: 'decision', emoji: '⚖️', name: 'سجل قرار', title: 'قرار: ', tags: ['قرارات'],
    body: '## القرار\n\n## الخيارات\n1. \n2. \n\n## ليه اخترت ده\n\n## المخاطر\n\n## نراجعه في\n' },
  { id: 'brief', emoji: '🧾', name: 'ملخص مشروع (Brief)', title: 'Brief: ', tags: ['مشاريع'],
    body: '## الهدف\n\n## الجمهور\n\n## المطلوب تسليمه\n- \n\n## خارج النطاق\n- \n\n## المواعيد والميزانية\n\n## معايير القبول\n- [ ] \n' },
];
