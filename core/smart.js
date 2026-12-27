// الإضافة الذكية: يفهم جملة مصرية عادية ويطلّع منها الموعد والأولوية والتكرار والمشروع والوسوم
import { startOfDay, addDays, addMonths } from './domain.js';

const digits = (s) => s.replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
const norm = (s) => s.toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[ًٌٍَُِّْ]/g, '');
const W = (body) => new RegExp(`(?<=^|[\\s،,])(?:${body})(?=$|[\\s،,.!؟])`, 'u');
const WD = { 'الاحد': 0, 'الاثنين': 1, 'الاتنين': 1, 'الثلاثاء': 2, 'التلات': 2, 'الاربعاء': 3, 'الاربع': 3, 'الخميس': 4, 'الجمعه': 5, 'السبت': 6 };
const MON = { 'يناير': 0, 'فبراير': 1, 'مارس': 2, 'ابريل': 3, 'مايو': 4, 'يونيو': 5, 'يونيه': 5, 'يوليو': 6, 'يوليه': 6, 'اغسطس': 7, 'سبتمبر': 8, 'اكتوبر': 9, 'نوفمبر': 10, 'ديسمبر': 11 };
const NUMW = { 'واحد': 1, 'يومين': 2, 'تلات': 3, 'ثلاثه': 3, 'اربع': 4, 'خمس': 5, 'ست': 6, 'سبع': 7, 'تمن': 8, 'تسع': 9, 'عشر': 10 };
const wdRe = Object.keys(WD).join('|'), monRe = Object.keys(MON).join('|'), numRe = `\\d{1,3}|${Object.keys(NUMW).join('|')}`;
const n = (x) => (/^\d/.test(x) ? +x : NUMW[x]);

export function parseSmart(raw, { projects = [], now = Date.now() } = {}) {
  let text = digits(String(raw || '')).replace(/\s+/g, ' ').trim();
  const r = { kind: 'task', text: '', due: null, priority: 'med', repeat: '', tags: [], projectId: null };
  const today = startOfDay(now);
  // التطبيع يحافظ على الطول ما عدا التشكيل، فنشيله من الأصل أولاً
  text = text.replace(/[ًٌٍَُِّْ]/g, '');
  const cut = (re, fn) => { const m = re.exec(norm(text)); if (!m) return false; if (fn(m) === false) return false; text = (text.slice(0, m.index) + ' ' + text.slice(m.index + m[0].length)).replace(/\s+/g, ' ').trim(); return true; };
  const next = (wd) => { const d = (wd - new Date(today).getDay() + 7) % 7; return addDays(today, d || 7); };

  const k = /^(فكره|ملاحظه|عاده)\s*[:：]\s*/.exec(norm(text));
  if (k) { r.kind = { 'فكره': 'inbox', 'ملاحظه': 'note', 'عاده': 'habit' }[k[1]]; text = text.slice(k[0].length); }
  if (r.kind !== 'task') { r.text = text.trim(); return r; }

  text = text.replace(/(^|\s)#([\p{L}\p{N}_-]{1,30})/gu, (_, a, t) => { r.tags.push(t); return a; });
  text = text.replace(/(^|\s)@([\p{L}\p{N}_-]{1,40})/gu, (all, a, t) => { const q = norm(t).replace(/[_-]/g, ' '); const p = projects.find((x) => norm(x.name).startsWith(q)) || projects.find((x) => norm(x.name).includes(q)); if (!p) return all; r.projectId = p.id; return a; }).replace(/\s+/g, ' ').trim();

  cut(W(`كل (?:يوم )?(${wdRe}|${wdRe.replace(/ال/g, '')})`), (m) => { r.repeat = 'weekly'; const w = m[1].startsWith('ال') && WD[m[1]] != null ? m[1] : 'ال' + m[1]; r.due = next(WD[w]); })
    || cut(W('كل يوم|يوميا'), () => { r.repeat = 'daily'; r.due = today; })
    || cut(W('كل اسبوع|اسبوعيا'), () => { r.repeat = 'weekly'; })
    || cut(W('كل شهر|شهريا'), () => { r.repeat = 'monthly'; });

  if (r.due == null || r.repeat === 'daily') {
    const D = (ts) => { r.due = ts; };
    cut(W('بعد (?:بكره|بكرا|غدا?)'), () => D(addDays(today, 2)))
      || cut(W('بكره|بكرا|غدا'), () => D(addDays(today, 1)))
      || cut(W('النهارده|انهارده|النهاردا|اليوم'), () => D(today))
      || cut(W('بعد يومين'), () => D(addDays(today, 2)))
      || cut(W('بعد اسبوعين'), () => D(addDays(today, 14)))
      || cut(W('بعد شهرين'), () => D(startOfDay(addMonths(today, 2))))
      || cut(W(`(?:بعد|كمان|خلال) (${numRe}) (?:يوم|ايام|تيام)`), (m) => D(addDays(today, n(m[1]))))
      || cut(W(`(?:بعد|كمان|خلال) (${numRe}) (?:اسبوع|اسابيع)`), (m) => D(addDays(today, 7 * n(m[1]))))
      || cut(W('(?:بعد|كمان) اسبوع|الاسبوع (?:الجاي|القادم)'), () => D(addDays(today, 7)))
      || cut(W('(?:بعد|كمان) شهر|الشهر (?:الجاي|القادم)'), () => D(startOfDay(addMonths(today, 1))))
      || cut(W('(?:في )?(?:اخر|نهايه) الشهر'), () => { const d = new Date(today); D(new Date(d.getFullYear(), d.getMonth() + 1, 0).getTime()); })
      || cut(W(`(?:يوم )?(\\d{1,2}) (${monRe})`), (m) => { const d = new Date(today); let x = new Date(d.getFullYear(), MON[m[2]], +m[1]); if (x.getDate() !== +m[1]) return false; if (x < d) x = new Date(d.getFullYear() + 1, MON[m[2]], +m[1]); D(x.getTime()); })
      || cut(W('(?:يوم )?(\\d{1,2})/(\\d{1,2})(?:/(\\d{4}))?'), (m) => { const d = new Date(today); let x = new Date(m[3] ? +m[3] : d.getFullYear(), m[2] - 1, +m[1]); if (x.getDate() !== +m[1] || +m[2] > 12) return false; if (!m[3] && x < d) x.setFullYear(d.getFullYear() + 1); D(x.getTime()); })
      || cut(W(`(?:يوم )?(${wdRe})(?: (?:الجاي|الجايه|القادم|القادمه))?`), (m) => D(next(WD[m[1]])));
  }
  cut(W('عاجل|ضروري|مهم جدا|مهمه جدا'), () => { r.priority = 'high'; }) || cut(/(?<=^|\s)!{1,3}(?=\s|$)/u, () => { r.priority = 'high'; }) || cut(/(?<=\s)(?:مهم|مهمه)$/u, () => { r.priority = 'high'; })
    || cut(W('مش مستعجل|مش مستعجله|براحتك|براحتي'), () => { r.priority = 'low'; });
  r.text = text.replace(/\s+([،,.])/g, '$1').replace(/^[،,\s]+|[،,\s]+$/g, '');
  return r;
}
