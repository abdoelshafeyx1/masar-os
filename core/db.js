// IndexedDB wrapper — محلي بالكامل، مع migrations بإصدار schema وتصدير/استيراد JSON
export const SCHEMA = 5;
export const DB_NAME = 'masar-os';
export const STORES = ['settings', 'projects', 'tasks', 'inbox', 'sessions', 'clients', 'invoices', 'habits', 'goals', 'notes', 'reviews', 'subjects', 'cards'];
const V1_STORES = ['settings', 'projects', 'tasks', 'inbox', 'sessions', 'clients', 'invoices'];
const ensure = (db, name) => { if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, { keyPath: 'id' }); };

// لإضافة تغيير مستقبلاً: زوّد SCHEMA وأضف دالة هنا بنفس رقم الإصدار الجديد
const MIGRATIONS = {
  1(db) { V1_STORES.forEach((s) => ensure(db, s)); },
  2(db) { ['habits', 'goals'].forEach((s) => ensure(db, s)); },       // v1.2: العادات والأهداف
  3(db) { ensure(db, 'notes'); },
  4(db) { ensure(db, 'reviews'); },
  5(db) { ['subjects', 'cards'].forEach((s) => ensure(db, s)); },    // v1.5: المذاكرة                                   // v1.4: المراجعات                                     // v1.3: الملاحظات وقاعدة المعرفة
};

let dbp = null;
let memory = false;
const mem = {};
STORES.forEach((s) => (mem[s] = new Map()));

function open() {
  if (dbp) return dbp;
  dbp = new Promise((resolve, reject) => {
    if (!('indexedDB' in globalThis)) return reject(new Error('IndexedDB unavailable'));
    const req = indexedDB.open(DB_NAME, SCHEMA);
    req.onupgradeneeded = (e) => {
      for (let v = e.oldVersion + 1; v <= e.newVersion; v++) MIGRATIONS[v]?.(req.result, req.transaction);
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => { db.close(); dbp = null; window.dispatchEvent?.(new Event('masar-db-outdated')); };
      resolve(db);
    };
    req.onerror = () => reject(req.error);
    // تبويب آخر مفتوح بنسخة أقدم يعطّل الترقية مؤقتاً: لا نرفض (حتى لا نعمل بذاكرة فارغة)، بل ننتظر ونُبلغ المستخدم
    req.onblocked = () => { console.warn('[masar] الترقية بانتظار إغلاق تبويبات أخرى'); window.dispatchEvent?.(new Event('masar-db-blocked')); };
  }).catch((err) => {
    memory = true; // وضع احتياطي: يعمل لكن لا يحفظ بعد إغلاق الصفحة
    console.warn('[masar] IndexedDB غير متاح — التخزين مؤقت فقط', err);
    return null;
  });
  return dbp;
}

export const isPersistent = () => !memory;
const wrap = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const done = (tx) => new Promise((res, rej) => { tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error); });

export async function getAll(store) {
  const db = await open();
  if (!db) return [...mem[store].values()];
  return wrap(db.transaction(store).objectStore(store).getAll());
}

export async function put(store, item) {
  const db = await open();
  if (!db) { mem[store].set(item.id, JSON.parse(JSON.stringify(item))); return item; }
  const tx = db.transaction(store, 'readwrite');
  tx.objectStore(store).put(item);
  await done(tx);
  return item;
}

export async function del(store, id) {
  const db = await open();
  if (!db) { mem[store].delete(id); return; }
  const tx = db.transaction(store, 'readwrite');
  tx.objectStore(store).delete(id);
  await done(tx);
}

export async function clearAll() {
  const db = await open();
  if (!db) { STORES.forEach((s) => mem[s].clear()); return; }
  const tx = db.transaction(STORES, 'readwrite');
  STORES.forEach((s) => tx.objectStore(s).clear());
  await done(tx);
}

export async function exportAll() {
  const data = {};
  for (const s of STORES) data[s] = await getAll(s);
  return { app: 'masar-os', schema: SCHEMA, exportedAt: new Date().toISOString(), data };
}

export function validateBackup(obj) {
  if (!obj || obj.app !== 'masar-os' || typeof obj.data !== 'object') throw new Error('الملف ليس نسخة احتياطية من مسار OS');
  if (obj.schema > SCHEMA) throw new Error('النسخة أحدث من هذا الإصدار من التطبيق');
  for (const s of STORES) if (obj.data[s] && !Array.isArray(obj.data[s])) throw new Error('بنية الملف غير صالحة');
  return true;
}

export async function importAll(obj) {
  validateBackup(obj);
  const db = await open();
  if (!db) {
    STORES.forEach((s) => { mem[s].clear(); (obj.data[s] || []).forEach((i) => mem[s].set(i.id, i)); });
    return;
  }
  const tx = db.transaction(STORES, 'readwrite');
  STORES.forEach((s) => {
    const st = tx.objectStore(s);
    st.clear();
    (obj.data[s] || []).forEach((i) => i && i.id && st.put(i));
  });
  await done(tx);
}
