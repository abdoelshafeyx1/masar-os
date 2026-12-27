// الإعدادات: المظهر، وضع العمل الحر، ملف الهوية، النسخ الاحتياطي، البيانات التجريبية
import { h, icon, pageHead, toast, openDrawer, actionsRow, field, input, textarea, select, download, fileToDataURL, clear } from '../core/ui.js';
import { state, savePrefs, clearDemo, resetAll, exportBackup, importBackup, markBackup } from '../core/state.js';
import { CURRENCIES, fmtDate } from '../core/domain.js';
import { isPersistent } from '../core/db.js';
import { themeSwap } from '../core/fx.js';
import { deleteTemplate } from '../core/templates.js';

export async function backupNow() {
  const data = await exportBackup();
  download(`masar-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(data));
  await markBackup();
  toast('اتنزّلت النسخة الاحتياطية. احتفظ بها في مكان آمن.');
}

function confirmDrawer(title, text, label, fn) {
  openDrawer({
    title,
    build: (ctx) => h('div', { class: 'stack' }, h('p', null, text),
      actionsRow(h('button', { class: 'btn btn-primary', type: 'button', onClick: async () => { ctx.close(); await fn(); } }, label), h('button', { class: 'btn', type: 'button', onClick: ctx.close }, 'إلغاء'))),
  });
}

function imagePicker(label, current, onPick, onClear) {
  const preview = h('div', { class: 'row' });
  const paint = (src) => { clear(preview); if (src) preview.append(h('img', { src, alt: '', style: { maxHeight: '56px', maxWidth: '140px', background: '#fff', borderRadius: '8px', padding: '4px', border: '1px solid var(--line)' } })); };
  paint(current);
  const file = h('input', { type: 'file', accept: 'image/*', class: 'input', 'aria-label': label, onChange: async () => {
    try { const url = await fileToDataURL(file.files[0], 420); paint(url); onPick(url); } catch (e) { toast(e.message); }
  } });
  return h('div', { class: 'field' }, h('span', { class: 'field-label' }, label), file, preview,
    h('button', { class: 'btn btn-sm btn-ghost', type: 'button', style: { width: 'fit-content' }, onClick: () => { paint(''); onClear(); file.value = ''; } }, 'إزالة'));
}

function identityCard() {
  const idn = state.prefs.identity;
  let logo = idn.logo, sig = idn.signature;
  const studio = input({ value: idn.studio, maxlength: 60, placeholder: 'اسم الاستوديو أو اسمك' });
  const phone = input({ type: 'tel', value: idn.phone, dir: 'ltr', placeholder: '+20…' });
  const email = input({ type: 'email', value: idn.email, dir: 'ltr' });
  const pay = input({ type: 'url', value: idn.payLink, dir: 'ltr', placeholder: 'https://… رابط دفع (يظهر كـ QR)' });
  const cur = select(Object.keys(CURRENCIES).map((k) => [k, `${k} · ${CURRENCIES[k]}`]), { value: idn.currency });
  const payRows = [];
  const payBox = h('div', { class: 'stack-sm' });
  const addPay = (label = '', value = '') => {
    const r = { label: input({ value: label, placeholder: 'مثال: إنستا باي', 'aria-label': 'اسم الطريقة', maxlength: 40 }), value: input({ value, placeholder: 'الرقم أو الحساب', dir: 'ltr', 'aria-label': 'بيانات الطريقة', maxlength: 120 }) };
    const el = h('div', { class: 'row', style: { flexWrap: 'nowrap' } }, h('div', { class: 'grow' }, r.label), h('div', { class: 'grow' }, r.value),
      h('button', { class: 'icon-btn danger', type: 'button', 'aria-label': 'حذف', onClick: () => { payRows.splice(payRows.indexOf(r), 1); el.remove(); } }, icon('trash', 18)));
    payRows.push(r); payBox.appendChild(el);
  };
  (idn.payments.length ? idn.payments : [{ label: '', value: '' }]).forEach((p) => addPay(p.label, p.value));

  const rates = {};
  const rateBox = h('div', { class: 'grid-3' }, ['USD', 'EUR', 'SAR', 'AED', 'GBP', 'KWD'].map((c) => {
    rates[c] = input({ type: 'number', min: 0, step: 'any', value: state.prefs.rates?.[c] ?? '', inputmode: 'decimal', placeholder: '—' });
    return field(`1 ${c} = ? (بعملتك الأساسية)`, rates[c]);
  }));

  return h('form', { class: 'card stack', onSubmit: async (e) => {
    e.preventDefault();
    const r = {};
    Object.entries(rates).forEach(([k, el]) => { if (+el.value > 0) r[k] = +el.value; });
    await savePrefs({
      identity: { studio: studio.value.trim(), phone: phone.value.trim(), email: email.value.trim(), payLink: pay.value.trim(), currency: cur.value, logo, signature: sig,
        payments: payRows.map((x) => ({ label: x.label.value.trim(), value: x.value.value.trim() })).filter((x) => x.label && x.value) },
      rates: r,
    });
    toast('اتحفظ ملف الهوية');
  } },
    h('div', null, h('h2', null, 'ملف الهوية'), h('p', { class: 'muted small' }, 'يُحفظ مرة واحدة ويظهر تلقائياً في كل الفواتير وعروض الأسعار والعقود.')),
    h('div', { class: 'grid-2' }, field('اسم الاستوديو', studio), field('العملة الأساسية', cur)),
    h('div', { class: 'grid-2' }, field('واتساب / هاتف', phone), field('البريد', email)),
    field('رابط الدفع', pay, 'اختياري. لو فارغ يظهر QR لواتساب بدلاً منه'),
    h('div', { class: 'grid-2' }, imagePicker('الشعار', logo, (u) => (logo = u), () => (logo = '')), imagePicker('التوقيع', sig, (u) => (sig = u), () => (sig = ''))),
    h('div', { class: 'stack-sm' }, h('span', { class: 'field-label' }, 'طرق الدفع'), payBox, h('button', { class: 'btn btn-sm btn-ghost', type: 'button', style: { width: 'fit-content' }, onClick: () => addPay() }, icon('plus', 16), 'أضف طريقة')),
    h('div', { class: 'stack-sm' }, h('span', { class: 'field-label' }, 'أسعار الصرف (للرادار المالي)'), rateBox),
    h('div', null, h('button', { class: 'btn btn-primary', type: 'submit' }, icon('check', 18), 'حفظ ملف الهوية')));
}

export function render(view) {
  const p = state.prefs;
  view.appendChild(pageHead('الإعدادات', 'كل شيء يعمل على جهازك. لا حسابات ولا سيرفرات.'));
  const stack = h('div', { class: 'stack' });
  view.appendChild(stack);

  const name = input({ value: p.name, maxlength: 30, placeholder: 'اسمك (للتحية)' });
  name.addEventListener('change', () => savePrefs({ name: name.value.trim() }));
  const fl = h('input', { type: 'checkbox', checked: !!p.freelance });
  fl.addEventListener('change', () => { savePrefs({ freelance: fl.checked }); toast(fl.checked ? 'اتفعّل وضع العمل الحر: العملاء والمالية ظهروا في القائمة' : 'اتقفل وضع العمل الحر. بياناتك محفوظة'); });

  const fx = h('input', { type: 'checkbox', checked: p.fx !== 'calm' });
  fx.addEventListener('change', () => savePrefs({ fx: fx.checked ? 'full' : 'calm' }));

  stack.appendChild(h('section', { class: 'card stack' },
    h('h2', null, 'عام'),
    field('اسمك', name),
    h('div', { class: 'row' }, ['light', 'dark'].map((t) => h('button', { class: 'chip', type: 'button', 'aria-pressed': String(p.theme === t), onClick: () => themeSwap(() => { document.documentElement.dataset.theme = t; savePrefs({ theme: t }); }) }, t === 'dark' ? 'ليلي' : 'نهاري'))),
    h('label', { class: 'check-line' }, fx, h('span', null, h('strong', null, 'الحركة والمؤثرات'), h('span', { class: 'muted small' }, ' (اقفلها لو بتشتتك أو لو الجهاز بطيء)'))),
    h('label', { class: 'check-line' }, fl, h('span', null, h('strong', null, 'وضع العمل الحر'), h('span', { class: 'muted small' }, ' — عملاء، تسعير، فواتير، عقود، ورادار مالي')))));

  if (p.freelance) stack.appendChild(identityCard());

  if ((p.templates || []).length) {
    stack.appendChild(h('section', { class: 'card stack-sm' }, h('h2', null, 'قوالبي'),
      p.templates.map((t) => h('div', { class: 'list-row', style: { padding: '8px 0' } },
        h('span', { class: 'grow' }, `${t.emoji || '📁'} ${t.name}`, h('span', { class: 'muted small' }, ` · ${t.steps.length} خطوة`)),
        h('button', { class: 'icon-btn danger', type: 'button', 'aria-label': 'حذف القالب', onClick: async () => { await deleteTemplate(t.id); toast('اتحذف القالب'); } }, icon('trash', 18))))));
  }

  const stor = h('span', { class: 'badge' }, isPersistent() ? 'IndexedDB' : 'مؤقت (الذاكرة)');
  const persisted = h('span', { class: 'badge mute' }, '…');
  try { navigator.storage?.persisted?.().then((v) => { persisted.textContent = v ? 'تخزين دائم مفعّل' : 'التخزين قابل للمسح بتنظيف المتصفح'; }); } catch { persisted.textContent = 'غير معروف'; }

  const file = h('input', { type: 'file', accept: 'application/json,.json', hidden: true, onChange: async () => {
    const f = file.files[0];
    if (!f) return;
    try {
      const obj = JSON.parse(await f.text());
      confirmDrawer('استيراد نسخة احتياطية', 'هيتم استبدال كل بياناتك الحالية بمحتوى الملف. لا يمكن التراجع.', 'استبدل البيانات', async () => { await importBackup(obj); toast('اتم الاستيراد'); });
    } catch (e) { toast('الملف غير صالح: ' + (e.message || e)); }
    file.value = '';
  } });

  stack.appendChild(h('section', { class: 'card stack' },
    h('h2', null, 'النسخ الاحتياطي'),
    h('p', { class: 'muted small' }, 'بياناتك محفوظة في متصفحك فقط. تنظيف بيانات المتصفح قد يمسحها، فخد نسخة احتياطية بانتظام.'),
    h('div', { class: 'row' }, stor, persisted, h('span', { class: 'muted small' }, `آخر نسخة: ${fmtDate(p.lastBackup)}`)),
    h('div', { class: 'row' },
      h('button', { class: 'btn btn-primary', type: 'button', onClick: backupNow }, icon('download', 18), 'تصدير JSON'),
      h('button', { class: 'btn', type: 'button', onClick: () => file.click() }, icon('upload', 18), 'استيراد JSON'), file)));

  stack.appendChild(h('section', { class: 'card stack' },
    h('h2', null, 'البيانات'),
    p.demo ? h('div', { class: 'stack-sm' }, h('p', { class: 'muted small' }, 'التطبيق يحتوي حالياً على بيانات تجريبية لتجربة الأفكار.'),
      h('button', { class: 'btn', type: 'button', onClick: () => confirmDrawer('مسح البيانات التجريبية', 'هتتمسح البيانات التجريبية فقط وتبدأ بنظافة. أي شيء أضفته بنفسك هيفضل.', 'امسح التجريبية', async () => { await clearDemo(); toast('بدأت بنظافة'); }) }, icon('sparkle', 18), 'مسح البيانات التجريبية والبدء بنظافة')) : null,
    h('button', { class: 'btn btn-danger', type: 'button', style: { width: 'fit-content' }, onClick: () => confirmDrawer('مسح كل شيء', 'هتتمسح كل بياناتك نهائياً من هذا المتصفح. خد نسخة احتياطية قبل ما تكمّل.', 'امسح كل شيء', async () => { await resetAll(); toast('اتمسحت كل البيانات'); }) }, icon('trash', 18), 'مسح كل البيانات')));

  stack.appendChild(h('section', { class: 'card' }, h('p', { class: 'muted small' }, 'مسار OS · يعمل محلياً بالكامل (Local-First). اختصار ', h('span', { class: 'kbd' }, 'Ctrl K'), ' للأوامر السريعة.')));
}
