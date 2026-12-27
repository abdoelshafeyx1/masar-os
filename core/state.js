// State Store مركزي: نسخة في الذاكرة + حفظ في IndexedDB + إشعار الواجهة
import * as db from './db.js';
import { DAY } from './domain.js';

const LISTS = ['projects', 'tasks', 'inbox', 'sessions', 'clients', 'invoices', 'habits', 'goals', 'notes', 'reviews', 'subjects', 'cards'];
export const state = { ready: false, prefs: null, projects: [], tasks: [], inbox: [], sessions: [], clients: [], invoices: [], habits: [], goals: [], notes: [], reviews: [], subjects: [], cards: [] };

const subs = new Set();
export const subscribe = (fn) => { subs.add(fn); return () => subs.delete(fn); };
export const emit = () => subs.forEach((f) => { try { f(); } catch (e) { console.error(e); } });
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export const DEFAULT_PREFS = {
  id: 'prefs', theme: 'light', fx: 'full', freelance: false, demo: false, name: '',
  createdAt: 0, lastBackup: 0, backupNagAt: 0, seq: {}, rates: {},
  brownOn: true, brownVol: 0.5,
  views: { tasks: { view: 'board', status: 'all', project: '', priority: '', tag: '', sort: 'due', dir: 1 } },
  dashboard: { order: ['focus', 'today', 'habits', 'goals', 'notes', 'review', 'study', 'upcoming', 'week', 'projects', 'finance', 'stats'], hidden: [] },
  templates: [],
  identity: { studio: '', phone: '', email: '', payLink: '', currency: 'EGP', payments: [], logo: '', signature: '' },
};

export async function init() {
  const [settings, ...lists] = await Promise.all([db.getAll('settings'), ...LISTS.map((s) => db.getAll(s))]);
  LISTS.forEach((s, i) => (state[s] = lists[i]));
  const saved = settings.find((x) => x.id === 'prefs');
  if (saved) {
    state.prefs = { ...structuredClone(DEFAULT_PREFS), ...saved, identity: { ...DEFAULT_PREFS.identity, ...(saved.identity || {}) } };
  } else {
    const dark = typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches;
    state.prefs = { ...structuredClone(DEFAULT_PREFS), theme: dark ? 'dark' : 'light', createdAt: Date.now(), lastBackup: Date.now(), demo: true };
    await db.put('settings', state.prefs);
    await seedDemo();
  }
  state.ready = true;
}

export async function save(store, item, { silent = false } = {}) {
  const now = Date.now();
  item.id ??= uid();
  item.createdAt ??= now;
  item.updatedAt = now;
  const list = state[store];
  const i = list.findIndex((x) => x.id === item.id);
  if (i >= 0) list[i] = item; else list.push(item);
  if (!silent) emit();
  try { await db.put(store, item); } catch (e) { console.error(e); }
  return item;
}

export async function remove(store, id, { silent = false } = {}) {
  const list = state[store];
  const i = list.findIndex((x) => x.id === id);
  if (i < 0) return null;
  const [item] = list.splice(i, 1);
  if (!silent) emit();
  try { await db.del(store, id); } catch (e) { console.error(e); }
  return item;
}

export async function savePrefs(patch, { silent = false } = {}) {
  state.prefs = { ...state.prefs, ...patch };
  try { await db.put('settings', state.prefs); } catch (e) { console.error(e); }
  if (!silent) emit();
}

export const find = (store, id) => state[store].find((x) => x.id === id);
export const activeProject = () => state.projects.find((p) => p.status === 'active') || null;

/* ---------- نسخ احتياطي واستيراد ---------- */
export async function importBackup(obj) {
  await db.importAll(obj);
  await init();
  emit();
}
export async function markBackup() { await savePrefs({ lastBackup: Date.now() }, { silent: true }); }
export const exportBackup = () => db.exportAll();

/* ---------- بيانات تجريبية ---------- */
export async function clearDemo() {
  for (const s of LISTS) {
    const demo = state[s].filter((x) => x.demo);
    for (const it of demo) await remove(s, it.id, { silent: true });
  }
  const id = state.prefs.identity;
  if (id.studio === 'استوديو تجريبي') id.studio = '';
  await savePrefs({ demo: false, seq: {}, identity: id });
}

export async function resetAll() {
  await db.clearAll();
  LISTS.forEach((s) => (state[s] = []));
  const keep = { theme: state.prefs.theme };
  state.prefs = { ...structuredClone(DEFAULT_PREFS), ...keep, createdAt: Date.now(), lastBackup: Date.now() };
  await db.put('settings', state.prefs);
  emit();
}

async function seedDemo() {
  const now = Date.now();
  const mk = (extra) => ({ id: uid(), demo: true, createdAt: now, updatedAt: now, ...extra });
  const steps = (arr) => arr.map(([text, done]) => ({ id: uid(), text, done }));

  const c1 = mk({ name: 'شركة النور للتجارة', phone: '01000000000', email: '', currency: 'EGP', notes: 'عميل تجريبي' });
  const c2 = mk({ name: 'Nova Studio', phone: '', email: '', currency: 'USD', notes: 'عميل تجريبي بالدولار' });
  state.clients.push(c1, c2);

  const p1 = mk({
    name: 'موقع معرض الأثاث', status: 'active', color: 'teal', emoji: '🚀', clientId: c1.id, price: 6000, currency: 'EGP', freeRevs: 2, revPrice: 300,
    goal: 'تصميم صفحة المنتجات',
    doneMeans: 'الصفحة تتفتح كويس على الموبايل ويقدر العميل يطلب منها',
    lastDone: 'خلّصت تصميم الهيدر والقائمة الرئيسية',
    nextStep: 'اكتب كارت المنتج الأول بالصورة والسعر',
    steps: steps([['تصميم الهيدر', true], ['القائمة الرئيسية', true], ['صفحة الرئيسية', true], ['صفحة المنتجات', true], ['كارت المنتج', true], ['نموذج الطلب', false], ['اختبار الموبايل', false]]),
    revisions: [{ id: uid(), text: 'تغيير لون الأزرار', date: now - 2 * DAY, price: 0 }],
  });
  const p2 = mk({
    name: 'تعلّم React', status: 'waiting', color: 'violet', emoji: '📚', goal: '', doneMeans: 'أبني تطبيق مهام صغير لوحدي',
    lastDone: 'خلّصت درس الـ components', nextStep: 'ابدأ بدرس useState',
    steps: steps([['components', true], ['useState', false], ['useEffect', false]]),
  });
  const p3 = mk({
    name: 'شعار مطعم الأصيل', status: 'done', color: 'rose', emoji: '🎨', clientId: c2.id, price: 200, currency: 'USD', freeRevs: 3, revPrice: 25,
    doneMeans: 'ملفات الشعار النهائية', lastDone: 'سلّمت الملفات', nextStep: '', steps: steps([['مسودات', true], ['النسخة النهائية', true]]), revisions: [], doneAt: now - 9 * DAY,
  });
  state.projects.push(p1, p2, p3);

  const day = (n) => { const d = new Date(now + n * DAY); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const tk = (o) => mk({ done: false, status: 'todo', priority: 'med', tags: [], today: false, ...o });
  state.tasks.push(
    tk({ text: 'رد على رسائل العميل', today: true, due: day(0), priority: 'high', tags: ['عملاء'] }),
    tk({ text: 'نموذج الطلب', today: true, status: 'doing', due: day(1), projectId: p1.id, stepId: p1.steps[5].id, tags: ['تنفيذ'] }),
    tk({ text: 'شرب مياه وحركة 5 دقايق', today: true, done: true, status: 'done', doneAt: now, due: day(0), priority: 'low' }),
    tk({ text: 'اختبار الموقع على الموبايل', projectId: p1.id, stepId: p1.steps[6].id, due: day(3), priority: 'high', tags: ['جودة'] }),
    tk({ text: 'مراجعة الحسابات الأسبوعية', due: day(-1), repeat: 'weekly', priority: 'med', tags: ['مالية'] }),
    tk({ text: 'تجديد دومين المعرض', due: day(6), tags: ['إدارة'] }),
    tk({ text: 'درس useState', projectId: p2.id, due: day(2), priority: 'low', tags: ['تعلّم'] }),
    tk({ text: 'تصور فكرة الوضع الليلي', status: 'doing', projectId: p1.id }),
  );
  const ymd = (n) => { const d = new Date(now - n * DAY); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const hab = (name, emoji, color, pct, extra = {}) => mk({ name, emoji, color, days: [], archived: false, createdAt: now - 40 * DAY, log: Array.from({ length: 40 }, (_, i) => i).filter((i) => (i * 7 + name.length) % 10 < pct * 10 || i < 3).map(ymd).sort(), ...extra });
  state.habits.push(hab('قراءة 20 دقيقة', '📖', 'violet', 0.7), hab('حركة أو رياضة', '🏃', 'rose', 0.5), hab('مراجعة اليوم قبل النوم', '📝', 'teal', 0.85));
  state.goals.push(mk({ title: 'إطلاق أول مشروع عمل حر', emoji: '🚀', color: 'teal', period: 'quarter', status: 'active', start: now - 30 * DAY, due: now + 60 * DAY,
    krs: [{ id: uid(), type: 'project', text: p1.name, refId: p1.id, target: 100, current: 0, unit: '' }, { id: uid(), type: 'manual', text: 'عملاء جدد', target: 5, current: 2, unit: 'عميل' }, { id: uid(), type: 'habit', text: 'قراءة 20 دقيقة', refId: state.habits[0].id, target: 40, current: 0, unit: '' }] }));
  const nt = (o) => mk({ body: '', tags: [], pinned: false, emoji: '', projectId: '', ...o });
  state.notes.push(
    nt({ title: 'أهلاً في ملاحظاتك', emoji: '👋', pinned: true, tags: ['بداية'], body: '## إزاي تستخدمها\n- اكتب `[[` وهتظهرلك اقتراحات بالملاحظات التانية\n- أي كلمة بعلامة # زي #أفكار بتتحول لوسم\n- القوائم: `- [ ] مهمة` وتقدر تعلّم عليها وانت بتقرا\n\nجرّب تفتح [[قواعد التسعير]] أو [[اجتماع مع شركة النور]].' }),
    nt({ title: 'قواعد التسعير', emoji: '💰', tags: ['عمل-حر'], body: '> لا تسعّر بالساعة لو تقدر تسعّر بالقيمة.\n\n1. حدد النطاق بوضوح\n2. حط تعديلات مجانية محددة (٢ أو ٣)\n3. دفعة مقدمة ٥٠٪\n\nمرتبطة بـ [[اجتماع مع شركة النور]]. #تسعير' }),
    nt({ title: 'اجتماع مع شركة النور', emoji: '🤝', tags: ['اجتماعات'], projectId: p1.id, body: '**مع:** مدير التسويق\n\n## القرارات\n- صفحة المنتجات أولاً\n- التسليم خلال أسبوعين، وفق [[قواعد التسعير]]\n\n## المطلوب\n- [x] إرسال عرض السعر\n- [ ] استلام صور المنتجات\n- [ ] تأكيد الدفعة المقدمة' }),
  );
  const wk = (n) => { const d = new Date(now); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() - 6 + 7) % 7) - 7 * n); return d.getTime(); };
  state.reviews.push(
    mk({ kind: 'week', start: wk(1), end: wk(1) + 7 * DAY, mood: 4, energy: 3, saved: true, wins: 'خلّصت تصميم الهيدر والقائمة\nاتفقت مع العميل على النطاق', hard: 'رسايل العميل قاطعت تركيزي كتير', lesson: 'أقفل الواتساب وقت التركيز', goals: '', next: 'صفحة المنتجات\nكارت المنتج' }),
    mk({ kind: 'week', start: wk(2), end: wk(2) + 7 * DAY, mood: 3, energy: 2, saved: true, wins: 'بدأت المشروع الجديد', hard: 'نمت متأخر أغلب الأسبوع', lesson: 'النوم بيحدد جودة اليوم', goals: '', next: 'تصميم الهيدر' }),
  );
  const sb1 = mk({ name: 'هندسة البرمجيات', emoji: '💻', color: 'blue', credits: 3, target: 90, instructor: 'د. أحمد', topics: ['مقدمة وعمليات التطوير', 'تحليل المتطلبات', 'التصميم المعماري', 'أنماط التصميم', 'الاختبار', 'إدارة المشاريع'].map((text, i) => ({ id: uid(), text, done: i < 2 })),
    exams: [{ id: uid(), title: 'ميدتيرم', date: day(-20), weight: 30, score: 24, max: 30 }, { id: uid(), title: 'النهائي', date: day(18), weight: 70, score: null, max: 70 }] });
  const sb2 = mk({ name: 'قواعد البيانات', emoji: '🗄️', color: 'amber', credits: 3, target: 85, instructor: '', topics: ['النموذج العلائقي', 'SQL أساسيات', 'الربط Joins', 'التطبيع Normalization', 'المعاملات Transactions'].map((text, i) => ({ id: uid(), text, done: i < 1 })),
    exams: [{ id: uid(), title: 'كويز ٢', date: day(5), weight: 10, score: null, max: 10 }, { id: uid(), title: 'النهائي', date: day(26), weight: 60, score: null, max: 60 }] });
  state.subjects.push(sb1, sb2);
  const cd = (sb, f, b, o = {}) => mk({ subjectId: sb.id, front: f, back: b, ease: 2.5, interval: 0, reps: 0, lapses: 0, seen: false, due: 0, ...o });
  state.cards.push(
    cd(sb1, 'ما الفرق بين Verification و Validation؟', 'Verification: هل بنينا المنتج صح؟ Validation: هل بنينا المنتج الصح؟', { seen: true, due: day(0), interval: 3, reps: 2, firstSeen: now - 5 * DAY }),
    cd(sb1, 'اذكر مبدأين من SOLID', 'Single Responsibility و Open/Closed', { seen: true, due: day(-1), interval: 1, reps: 1, firstSeen: now - 3 * DAY }),
    cd(sb1, 'ما هو نمط Observer؟', 'كائن بيبلّغ مجموعة مشتركين تلقائيًا لما حالته تتغير'),
    cd(sb2, 'ما الفرق بين INNER JOIN و LEFT JOIN؟', 'INNER: الصفوف المتطابقة فقط. LEFT: كل صفوف اليسار + المتطابق من اليمين', { seen: true, due: day(0), interval: 1, reps: 1, firstSeen: now - 2 * DAY }),
    cd(sb2, 'ما هي الصيغة الطبيعية الثالثة 3NF؟', 'لا اعتماد انتقالي: كل عمود غير مفتاحي يعتمد على المفتاح فقط'),
    cd(sb2, 'خصائص ACID؟', 'Atomicity, Consistency, Isolation, Durability'),
  );
  state.sessions.push(mk({ projectId: null, subjectId: sb1.id, minutes: 50, at: now - 3600e3 * 5 }), mk({ projectId: null, subjectId: sb2.id, minutes: 25, at: now - DAY }), mk({ projectId: null, subjectId: sb1.id, minutes: 25, at: now - 2 * DAY }));
  state.inbox.push(
    mk({ text: 'فكرة: إضافة وضع ليلي للموقع' }),
    mk({ text: 'أسأل المحاسب عن ضريبة العمل الحر' }),
    mk({ text: 'أجدد دومين المعرض' }),
  );
  state.sessions.push(mk({ projectId: p1.id, minutes: 25, at: now - 3600e3 }), mk({ projectId: p1.id, minutes: 15, at: now - DAY }));

  const inv = (o) => mk({ type: 'invoice', lang: 'ar', tax: 0, notes: '', ...o });
  state.invoices.push(
    inv({ number: 'INV-2026-001', clientId: c1.id, projectId: p1.id, currency: 'EGP', status: 'paid', issuedAt: now - 12 * DAY, dueAt: now - 5 * DAY, paidAt: now - 3 * DAY, items: [{ desc: 'دفعة مقدمة 50%', qty: 1, price: 3000 }] }),
    inv({ number: 'INV-2026-002', clientId: c1.id, projectId: p1.id, currency: 'EGP', status: 'sent', issuedAt: now - 20 * DAY, dueAt: now - 4 * DAY, items: [{ desc: 'مرحلة التصميم', qty: 1, price: 1500 }] }),
    inv({ number: 'INV-2026-003', clientId: c2.id, projectId: p3.id, currency: 'USD', lang: 'en', status: 'sent', issuedAt: now - 2 * DAY, dueAt: now + 6 * DAY, items: [{ desc: 'Logo design — final delivery', qty: 1, price: 200 }] }),
    mk({ type: 'quote', number: 'QT-2026-001', lang: 'ar', tax: 0, notes: '', clientId: c1.id, projectId: null, currency: 'EGP', status: 'draft', issuedAt: now, dueAt: now + 14 * DAY, items: [{ desc: 'صيانة شهرية للموقع', qty: 3, price: 800 }] }),
  );
  state.prefs.seq = { invoice: 3, quote: 1 };
  state.prefs.identity = { ...state.prefs.identity, studio: 'استوديو تجريبي', currency: 'EGP' };
  await db.put('settings', state.prefs);
  for (const s of LISTS) for (const it of state[s]) await db.put(s, it);
}
