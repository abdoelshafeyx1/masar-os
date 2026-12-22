// منطق مشترك صغير: تنسيق، تقدم المشروع، التعديلات، الفواتير
export const CURRENCIES = { EGP: 'جنيه', USD: 'دولار', EUR: 'يورو', SAR: 'ريال سعودي', AED: 'درهم إماراتي', GBP: 'جنيه إسترليني', KWD: 'دينار كويتي' };
export const DOC_TYPES = { invoice: 'فاتورة', quote: 'عرض سعر', contract: 'عقد' };
export const DOC_TYPES_EN = { invoice: 'Invoice', quote: 'Quotation', contract: 'Agreement' };
export const PREFIX = { invoice: 'INV', quote: 'QT', contract: 'CT' };
export const DAY = 864e5;

export function money(n, cur = 'EGP', lang = 'ar') {
  const v = Number(n) || 0;
  try {
    return new Intl.NumberFormat(lang === 'en' ? 'en-US' : 'ar-EG', {
      style: 'currency', currency: cur,
      minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2,
    }).format(v);
  } catch { return `${v} ${cur}`; }
}
export const num = (n, lang = 'ar') => new Intl.NumberFormat(lang === 'en' ? 'en-US' : 'ar-EG').format(Number(n) || 0);
export function fmtDate(ts, lang = 'ar') {
  if (!ts) return '—';
  return new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'ar-EG', { day: 'numeric', month: 'long', year: 'numeric' }).format(ts);
}
export const startOfDay = (ts = Date.now()) => { const d = new Date(ts); d.setHours(0, 0, 0, 0); return d.getTime(); };
export const isToday = (ts) => !!ts && startOfDay(ts) === startOfDay();
export const monthRange = (ts = Date.now()) => {
  const d = new Date(ts);
  return [new Date(d.getFullYear(), d.getMonth(), 1).getTime(), new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime()];
};

export function greeting() {
  const h = new Date().getHours();
  if (h < 5) return 'ليلة هادئة';
  if (h < 12) return 'صباح الخير';
  if (h < 17) return 'نهارك سعيد';
  if (h < 21) return 'مساء الخير';
  return 'مساء الهدوء';
}

export function progress(p) {
  const steps = p?.steps || [];
  const total = steps.length;
  const done = steps.filter((s) => s.done).length;
  return { total, done, left: total - done, pct: total ? Math.round((done / total) * 100) : 0 };
}
export function stepsLeftText(n) {
  if (n === 1) return 'باقي خطوة واحدة فقط';
  if (n === 2) return 'باقي خطوتين فقط';
  if (n <= 10) return `باقي ${num(n)} خطوات فقط`;
  return `باقي ${num(n)} خطوة فقط`;
}

// أول N تعديلات مجانية، وأي تعديل بعدها يُحاسَب (Scope Creep Killer)
export function revInfo(p) {
  const free = Number(p?.freeRevs) || 0;
  const revs = p?.revisions || [];
  const extra = revs.slice(free);
  return {
    free, used: revs.length, freeLeft: Math.max(0, free - revs.length),
    extra, unbilled: extra.filter((r) => !r.billed),
    unbilledTotal: extra.filter((r) => !r.billed).reduce((a, r) => a + (Number(r.price) || 0), 0),
  };
}

export function docTotals(d) {
  const sub = (d.items || []).reduce((a, i) => a + (Number(i.qty) || 0) * (Number(i.price) || 0), 0);
  const tax = sub * ((Number(d.tax) || 0) / 100);
  return { sub, tax, total: sub + tax };
}
export const isOverdue = (d) => d.type === 'invoice' && d.status === 'sent' && d.dueAt && d.dueAt < startOfDay();

export function waLink(phone, text) {
  let n = String(phone || '').replace(/[^\d]/g, '');
  if (n.startsWith('00')) n = n.slice(2);
  else if (n.startsWith('0')) n = '20' + n.slice(1); // افتراض مصر
  return `https://wa.me/${n}?text=${encodeURIComponent(text)}`;
}

export function reminderText(d, client, prefs) {
  const { total } = docTotals(d);
  const amount = money(total, d.currency, d.lang);
  const due = fmtDate(d.dueAt, d.lang);
  const studio = prefs.identity.studio;
  const pay = prefs.identity.payLink ? (d.lang === 'en' ? `\nPayment link: ${prefs.identity.payLink}` : `\nرابط الدفع: ${prefs.identity.payLink}`) : '';
  if (d.lang === 'en') {
    return `Hi ${client?.name || ''},\nHope you're doing well. A gentle reminder about invoice ${d.number} for ${amount}, due on ${due}. If it's already settled, please ignore this message — and let me know if you need any details.${pay}\nThank you!${studio ? '\n' + studio : ''}`;
  }
  return `أهلاً ${client?.name || ''}،\nأتمنى تكون بخير. تذكير لطيف بفاتورة رقم ${d.number} بقيمة ${amount} وتاريخ استحقاقها ${due}. لو تم الدفع تجاهل الرسالة، ولو محتاج أي تفاصيل أنا تحت أمرك.${pay}\nشكراً لتعاملك معايا${studio ? '\n' + studio : ''}`;
}

export function contractText(lang, { studio, client, project, total, currency, freeRevs, revPrice }) {
  const t = total ? money(total, currency, lang) : '________';
  const rp = revPrice ? money(revPrice, currency, lang) : null;
  if (lang === 'en') {
    return [
      `Project Agreement`,
      `Between the Service Provider: ${studio || '________'} and the Client: ${client || '________'}.`,
      ``,
      `1. Scope: delivery of the project "${project || '________'}" as agreed in writing. Anything outside this scope is quoted separately.`,
      `2. Fee & payment: total project fee is ${t}, payable via the methods listed on this document.`,
      `3. Revisions: the fee includes ${freeRevs ?? 2} revision round(s). Additional revisions are billed${rp ? ' at ' + rp + ' each' : ' at the agreed rate'}.`,
      `4. Delivery: files are delivered upon completion; delays in client feedback extend the timeline accordingly.`,
      `5. Ownership: usage rights transfer to the Client after full payment.`,
      `6. Confidentiality: both parties keep each other's non-public information confidential.`,
      `7. Termination: either party may terminate in writing; the Provider is paid for work completed to date.`,
    ].join('\n');
  }
  return [
    'عقد اتفاق على تنفيذ مشروع',
    `بين الطرف الأول (المنفّذ): ${studio || '________'} والطرف الثاني (العميل): ${client || '________'}.`,
    '',
    `1. نطاق العمل: تنفيذ مشروع «${project || '________'}» وفق ما تم الاتفاق عليه كتابياً. أي إضافة خارج هذا النطاق تُسعَّر بشكل منفصل.`,
    `2. القيمة والدفع: إجمالي قيمة المشروع ${t}، وتُدفع بالطرق المذكورة في هذا المستند.`,
    `3. التعديلات: يشمل السعر ${freeRevs ?? 2} جولة تعديل مجانية، وأي تعديل إضافي يُحاسَب عليه${rp ? ' بسعر ' + rp + ' للتعديل' : ' بالسعر المتفق عليه'}.`,
    '4. التسليم: تُسلَّم الملفات عند الانتهاء، وأي تأخير في ردود العميل يمدّد مدة التنفيذ بنفس القدر.',
    '5. الملكية: تنتقل حقوق الاستخدام للعميل بعد سداد كامل المبلغ.',
    '6. السرية: يلتزم الطرفان بعدم إفشاء أي معلومات غير معلنة تخص الطرف الآخر.',
    '7. الإنهاء: يجوز لأي طرف إنهاء الاتفاق بإشعار كتابي، ويُستحق للمنفّذ مقابل ما أُنجز حتى تاريخه.',
  ].join('\n');
}

/* ---------- إضافات v1.1: مهام متقدمة، ألوان، تواريخ ---------- */
export const PROJECT_COLORS = ['teal', 'amber', 'blue', 'rose', 'violet', 'slate'];
export const PROJECT_EMOJIS = ['📁', '🚀', '🎨', '💻', '📚', '🛒', '📣', '🧾', '🏠', '🎯', '✍️', '🎬'];
export const STATUSES = [['todo', 'للعمل'], ['doing', 'قيد التنفيذ'], ['done', 'تم']];
export const PRIORITIES = [['high', 'عالية'], ['med', 'متوسطة'], ['low', 'منخفضة']];
export const REPEATS = [['', 'بدون تكرار'], ['daily', 'يومي'], ['weekly', 'أسبوعي'], ['monthly', 'شهري']];

export const colorOf = (p) => `var(--c-${p?.color || 'slate'})`;
export const toInputDate = (ts) => {
  if (!ts) return '';
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export const fromInputDate = (s) => {
  if (!s) return null;
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d).getTime();
};
export const addDays = (ts, n) => { const d = new Date(ts); d.setDate(d.getDate() + n); d.setHours(0, 0, 0, 0); return d.getTime(); };
export const addMonths = (ts, n) => { const d = new Date(ts); d.setMonth(d.getMonth() + n); return d.getTime(); };
export const sameDay = (a, b) => startOfDay(a) === startOfDay(b);
export function relDay(ts) {
  if (!ts) return '';
  const diff = Math.round((startOfDay(ts) - startOfDay()) / DAY);
  if (diff === 0) return 'اليوم';
  if (diff === 1) return 'غدًا';
  if (diff === -1) return 'أمس';
  return new Intl.DateTimeFormat('ar-EG', { day: 'numeric', month: 'short' }).format(ts);
}
