// المالية: الرادار المالي + الفواتير وعروض الأسعار والعقود (PDF بالطباعة) + حاسبة التسعير
import { h, icon, clear, pageHead, emptyState, toast, undoToast, openDrawer, actionsRow, field, input, textarea, select, badge, copyText } from '../core/ui.js';
import { state, save, remove, savePrefs, find, emit } from '../core/state.js';
import { qrSvg, QR_MAX_BYTES } from '../core/qr.js';
import { money, num, fmtDate, docTotals, isOverdue, monthRange, waLink, reminderText, contractText, CURRENCIES, DOC_TYPES, DOC_TYPES_EN, PREFIX, DAY } from '../core/domain.js';

let tab = 'radar';
let docFilter = 'all';
export function showTab(t) { tab = t; emit(); }

const STATUS = {
  invoice: { draft: 'مسودة', sent: 'مرسلة', paid: 'مدفوعة' },
  quote: { draft: 'مسودة', sent: 'مرسل', paid: 'مقبول' },
  contract: { draft: 'مسودة', sent: 'مرسل', paid: 'موقّع' },
};
const NEXT = {
  invoice: { draft: ['sent', 'تم الإرسال'], sent: ['paid', 'تم الدفع'] },
  quote: { draft: ['sent', 'تم الإرسال'], sent: ['paid', 'اتقبل'] },
  contract: { draft: ['sent', 'تم الإرسال'], sent: ['paid', 'اتوقّع'] },
};

/* ---------- إنشاء مستند برقم تسلسلي تلقائي ---------- */
export async function createDoc(d) {
  const seq = { ...(state.prefs.seq || {}) };
  seq[d.type] = (seq[d.type] || 0) + 1;
  await savePrefs({ seq }, { silent: true });
  const number = `${PREFIX[d.type]}-${new Date().getFullYear()}-${String(seq[d.type]).padStart(3, '0')}`;
  return save('invoices', { status: 'draft', issuedAt: Date.now(), lang: 'ar', tax: 0, notes: '', items: [], ...d, number });
}

/* ---------- تذكير مؤدب ---------- */
async function remind(d) {
  const client = find('clients', d.clientId);
  const text = reminderText(d, client, state.prefs);
  if (client?.phone) window.open(waLink(client.phone, text), '_blank', 'noopener');
  else { await copyText(text); toast('اتنسخت رسالة التذكير. ألصقها في واتساب أو البريد.'); }
}

async function setStatus(d, status) {
  const prev = { status: d.status, paidAt: d.paidAt };
  d.status = status;
  if (status === 'paid') d.paidAt = Date.now();
  await save('invoices', d);
  undoToast('اتحدّثت الحالة', () => { Object.assign(d, prev); save('invoices', d); });
}

async function convertQuote(q) {
  const inv = await createDoc({ type: 'invoice', clientId: q.clientId, projectId: q.projectId, currency: q.currency, lang: q.lang, tax: q.tax, notes: q.notes, items: structuredClone(q.items), dueAt: Date.now() + 14 * DAY });
  if (q.status !== 'paid') { q.status = 'paid'; await save('invoices', q, { silent: true }); }
  toast(`اتعملت الفاتورة ${inv.number}`);
  tab = 'docs'; docFilter = 'invoice'; emit();
}

/* ---------- عرض المستند (للمعاينة والطباعة) ---------- */
export function docView(d) {
  const { identity: id } = state.prefs;
  const lang = d.lang === 'en' ? 'en' : 'ar';
  const client = find('clients', d.clientId), project = find('projects', d.projectId);
  const L = lang === 'ar'
    ? { due: d.type === 'quote' ? 'صالح حتى' : 'تاريخ الاستحقاق', date: 'تاريخ الإصدار', to: 'إلى', project: 'المشروع', desc: 'الوصف', qty: 'الكمية', price: 'السعر', amount: 'المبلغ', sub: 'الإجمالي الفرعي', tax: 'الضريبة', total: 'الإجمالي', pay: 'طرق الدفع', notes: 'ملاحظات', paid: 'مدفوعة', scanPay: 'امسح للدفع', scanChat: 'تواصل عبر واتساب', sigP: 'توقيع المنفّذ', sigC: 'توقيع العميل', thanks: 'شكراً لثقتك.', legal: 'نموذج استرشادي وليس استشارة قانونية.' }
    : { due: d.type === 'quote' ? 'Valid until' : 'Due date', date: 'Issue date', to: 'Bill to', project: 'Project', desc: 'Description', qty: 'Qty', price: 'Price', amount: 'Amount', sub: 'Subtotal', tax: 'Tax', total: 'Total', pay: 'Payment methods', notes: 'Notes', paid: 'PAID', scanPay: 'Scan to pay', scanChat: 'Chat on WhatsApp', sigP: 'Provider signature', sigC: 'Client signature', thanks: 'Thank you for your business.', legal: 'Template for guidance only — not legal advice.' };
  const title = (lang === 'ar' ? DOC_TYPES : DOC_TYPES_EN)[d.type];
  const t = docTotals(d);
  const qrText = id.payLink || (id.phone ? waLink(id.phone, '') : '');
  const qr = d.type !== 'contract' && qrText && new TextEncoder().encode(qrText).length <= QR_MAX_BYTES ? qrSvg(qrText) : null;
  const m = (n) => money(n, d.currency, lang);

  return h('div', { class: 'print-doc', dir: lang === 'ar' ? 'rtl' : 'ltr', lang },
    h('div', { class: 'doc-head' },
      h('div', null,
        id.logo ? h('img', { class: 'doc-logo', src: id.logo, alt: '' }) : null,
        h('div', { class: 'doc-studio' }, id.studio || '—'),
        h('div', { class: 'doc-meta' }, [id.phone, id.email].filter(Boolean).join(' · '))),
      h('div', { style: { textAlign: 'end' } },
        h('div', { class: 'doc-title' }, title),
        h('div', { class: 'doc-meta' }, `# ${d.number}`),
        d.type === 'invoice' && d.status === 'paid' ? h('div', { class: 'doc-studio' }, L.paid) : null)),
    h('div', { class: 'doc-grid' },
      h('div', null, h('h4', null, L.to), h('div', null, client?.name || '—'), client?.phone ? h('div', { class: 'doc-meta' }, client.phone) : null, client?.email ? h('div', { class: 'doc-meta' }, client.email) : null),
      h('div', null,
        h('h4', null, L.date), h('div', null, fmtDate(d.issuedAt, lang)),
        d.type !== 'contract' && d.dueAt ? [h('h4', { style: { marginTop: '8px' } }, L.due), h('div', null, fmtDate(d.dueAt, lang))] : null,
        project ? [h('h4', { style: { marginTop: '8px' } }, L.project), h('div', null, project.name)] : null)),
    d.type === 'contract' && d.terms ? h('div', { class: 'terms' }, d.terms) : null,
    d.items?.length ? h('table', null,
      h('thead', null, h('tr', null, h('th', null, L.desc), h('th', { class: 'n' }, L.qty), h('th', { class: 'n' }, L.price), h('th', { class: 'n' }, L.amount))),
      h('tbody', null, d.items.map((i) => h('tr', null, h('td', null, i.desc), h('td', { class: 'n' }, num(i.qty, lang)), h('td', { class: 'n' }, m(i.price)), h('td', { class: 'n' }, m((Number(i.qty) || 0) * (Number(i.price) || 0))))))) : null,
    d.items?.length ? h('div', { class: 'totals' },
      h('div', null, h('span', null, L.sub), h('span', null, m(t.sub))),
      d.tax ? h('div', null, h('span', null, `${L.tax} (${num(d.tax, lang)}%)`), h('span', null, m(t.tax))) : null,
      h('div', { class: 'grand' }, h('span', null, L.total), h('span', null, m(t.total)))) : null,
    d.type !== 'contract' && d.notes ? h('div', { style: { marginTop: '12px' } }, h('h4', null, L.notes), h('div', { class: 'terms' }, d.notes)) : null,
    id.payments?.length && d.type !== 'contract' ? h('div', { style: { marginTop: '12px' } }, h('h4', null, L.pay), id.payments.map((p) => h('div', null, h('strong', null, p.label), ': ', h('span', { dir: 'ltr' }, p.value)))) : null,
    h('div', { class: 'doc-foot' },
      qr ? h('div', { class: 'qr' }, qr, h('div', { class: 'small' }, id.payLink ? L.scanPay : L.scanChat)) : h('div', { class: 'small' }, d.type === 'contract' ? L.legal : L.thanks),
      d.type === 'contract' || d.type === 'quote'
        ? h('div', { class: 'row', style: { gap: '32px' } },
          h('div', { class: 'sig' }, id.signature ? h('img', { src: id.signature, alt: '' }) : h('div', { style: { height: '56px' } }), h('div', { class: 'small', style: { borderTop: '1px solid #999', paddingTop: '4px', minWidth: '140px' } }, L.sigP)),
          d.type === 'contract' ? h('div', { class: 'sig' }, h('div', { style: { height: '56px' } }), h('div', { class: 'small', style: { borderTop: '1px solid #999', paddingTop: '4px', minWidth: '140px' } }, L.sigC)) : null)
        : null));
}

export function printDoc(d) {
  let area = document.getElementById('print-area');
  if (!area) { area = h('div', { id: 'print-area' }); document.body.appendChild(area); }
  clear(area);
  area.appendChild(docView(d));
  document.body.classList.add('printing');
  const cleanup = () => { document.body.classList.remove('printing'); clear(area); removeEventListener('afterprint', cleanup); };
  addEventListener('afterprint', cleanup);
  setTimeout(() => window.print(), 60);
}

function previewDrawer(d) {
  openDrawer({
    title: `${DOC_TYPES[d.type]} ${d.number}`, wide: true,
    build: (ctx) => h('div', { class: 'stack' },
      h('div', { class: 'row' },
        h('button', { class: 'btn btn-primary', type: 'button', onClick: () => printDoc(d) }, icon('print', 18), 'طباعة / حفظ كـ PDF'),
        h('button', { class: 'btn', type: 'button', onClick: () => { ctx.close(); docDrawer({ doc: d }); } }, icon('edit', 18), 'تعديل')),
      !state.prefs.identity.studio ? h('p', { class: 'quote small' }, 'أكمل ملف الهوية من الإعدادات ليظهر اسمك وشعارك وطرق الدفع في كل المستندات.') : null,
      docView(d)),
  });
}

/* ---------- نموذج مستند ---------- */
export function docDrawer(opts = {}) {
  const doc = opts.doc || null;
  openDrawer({
    title: doc ? `تعديل ${doc.number}` : 'مستند جديد', wide: true,
    build: (ctx) => {
      const prefs = state.prefs;
      const type = select(Object.entries(DOC_TYPES), { value: doc?.type || opts.type || 'invoice', disabled: !!doc });
      const clientSel = select([['', '— اختر عميل —'], ...state.clients.map((c) => [c.id, c.name])], { value: doc?.clientId ?? opts.clientId ?? '' });
      const projSel = select([['', '— بدون مشروع —']], {});
      const lang = select([['ar', 'العربية'], ['en', 'English']], { value: doc?.lang || opts.lang || 'ar' });
      const cur = select(Object.keys(CURRENCIES).map((k) => [k, k]), { value: doc?.currency || opts.currency || prefs.identity.currency });
      const days = input({ type: 'number', min: 0, max: 365, value: doc?.dueAt ? Math.max(0, Math.round((doc.dueAt - (doc.issuedAt || Date.now())) / DAY)) : 14 });
      const tax = input({ type: 'number', min: 0, max: 100, step: 'any', value: doc?.tax ?? 0 });
      const notes = textarea({ rows: 2, value: doc?.notes || opts.notes || '', placeholder: 'ملاحظات تظهر في المستند (اختياري)', maxlength: 600 });
      const terms = textarea({ rows: 10, value: doc?.terms || '', placeholder: 'نص العقد…' });
      const itemsBox = h('div', { class: 'stack-sm' });
      const sumEl = h('strong', { class: 'num' });

      const fillProjects = (sel) => {
        clear(projSel);
        projSel.appendChild(h('option', { value: '' }, '— بدون مشروع —'));
        state.projects.filter((p) => !clientSel.value || p.clientId === clientSel.value || p.id === sel).forEach((p) => projSel.appendChild(h('option', { value: p.id }, p.name)));
        projSel.value = sel || '';
      };
      fillProjects(doc?.projectId ?? opts.projectId ?? '');
      clientSel.addEventListener('change', () => {
        const c = find('clients', clientSel.value);
        if (c?.currency && !doc) cur.value = c.currency;
        fillProjects('');
      });

      const rows = [];
      const recalc = () => {
        const items = rows.map((r) => ({ qty: r.qty.value, price: r.price.value }));
        sumEl.textContent = money(docTotals({ items, tax: tax.value }).total, cur.value, lang.value);
      };
      const addRow = (desc = '', qty = 1, price = '') => {
        const r = { desc: input({ value: desc, placeholder: 'الوصف', 'aria-label': 'وصف البند', maxlength: 160 }), qty: input({ type: 'number', min: 0, step: 'any', value: qty, 'aria-label': 'الكمية' }), price: input({ type: 'number', min: 0, step: 'any', value: price, 'aria-label': 'السعر', inputmode: 'decimal' }) };
        const el = h('div', { class: 'row', style: { flexWrap: 'nowrap', alignItems: 'stretch' } },
          h('div', { class: 'grow' }, r.desc), h('div', { style: { width: '72px' } }, r.qty), h('div', { style: { width: '104px' } }, r.price),
          h('button', { class: 'icon-btn danger', type: 'button', 'aria-label': 'حذف البند', onClick: () => { rows.splice(rows.indexOf(r), 1); el.remove(); recalc(); } }, icon('trash', 18)));
        r.el = el; rows.push(r);
        [r.qty, r.price].forEach((x) => x.addEventListener('input', recalc));
        itemsBox.appendChild(el);
      };
      (doc?.items?.length ? doc.items : opts.items?.length ? opts.items : [{ desc: '', qty: 1, price: '' }]).forEach((i) => addRow(i.desc, i.qty, i.price));
      [tax, cur, lang].forEach((x) => x.addEventListener('input', recalc));
      recalc();

      const genTerms = () => {
        const c = find('clients', clientSel.value), p = find('projects', projSel.value);
        const total = docTotals({ items: rows.map((r) => ({ qty: r.qty.value, price: r.price.value })), tax: tax.value }).total || p?.price || 0;
        terms.value = contractText(lang.value, { studio: prefs.identity.studio, client: c?.name, project: p?.name, total, currency: cur.value, freeRevs: p?.freeRevs, revPrice: p?.revPrice });
      };
      if (!doc && type.value === 'contract' && !terms.value) genTerms();

      const termsBox = h('div', { class: 'stack-sm' }, field('نص العقد', terms), h('button', { class: 'btn btn-soft btn-sm', type: 'button', onClick: genTerms }, icon('sparkle', 16), 'ولّد نص العقد من البيانات'));
      const toggle = () => { termsBox.hidden = type.value !== 'contract'; };
      type.addEventListener('change', () => { toggle(); if (type.value === 'contract' && !terms.value) genTerms(); });
      toggle();

      return h('form', { class: 'form', onSubmit: async (e) => {
        e.preventDefault();
        const items = rows.map((r) => ({ desc: r.desc.value.trim(), qty: Number(r.qty.value) || 0, price: Number(r.price.value) || 0 })).filter((i) => i.desc);
        if (type.value !== 'contract' && !items.length) return toast('أضف بند واحد على الأقل');
        const base = doc ? { ...doc } : {};
        const data = { ...base, type: type.value, clientId: clientSel.value || null, projectId: projSel.value || null, lang: lang.value, currency: cur.value, tax: Number(tax.value) || 0, notes: notes.value.trim(), items, terms: type.value === 'contract' ? terms.value : '' };
        data.dueAt = type.value === 'contract' ? null : (doc?.issuedAt || Date.now()) + (Number(days.value) || 0) * DAY;
        if (doc) { Object.assign(doc, data); await save('invoices', doc); toast('اتحفظ المستند'); }
        else { const d = await createDoc(data); toast(`اتعمل ${d.number}`); tab = 'docs'; }
        ctx.close();
      } },
        h('div', { class: 'grid-3' }, field('النوع', type), field('اللغة', lang), field('العملة', cur)),
        h('div', { class: 'grid-2' }, field('العميل', clientSel), field('المشروع', projSel)),
        h('div', null, h('span', { class: 'field-label' }, 'البنود (الوصف · الكمية · السعر)'), itemsBox,
          h('button', { class: 'btn btn-sm btn-ghost', type: 'button', onClick: () => addRow() }, icon('plus', 16), 'أضف بند')),
        h('div', { class: 'grid-3' }, field('الأيام حتى الاستحقاق / الصلاحية', days), field('الضريبة %', tax), h('div', { class: 'field' }, h('span', { class: 'field-label' }, 'الإجمالي'), sumEl)),
        termsBox,
        field('ملاحظات', notes),
        actionsRow(h('button', { class: 'btn btn-primary', type: 'submit' }, icon('check', 18), 'حفظ'), h('button', { class: 'btn', type: 'button', onClick: ctx.close }, 'إلغاء')));
    },
  });
}

/* ---------- الرادار المالي ---------- */
function radarData() {
  const [m0, m1] = monthRange();
  const by = {};
  const g = (c) => (by[c] ??= { pocket: 0, out: 0, expected: 0 });
  state.invoices.filter((i) => i.type === 'invoice').forEach((i) => {
    const t = docTotals(i).total;
    if (i.status === 'paid' && i.paidAt >= m0 && i.paidAt < m1) g(i.currency).pocket += t;
    if (i.status === 'sent') { g(i.currency).out += t; if (i.dueAt && i.dueAt < m1) g(i.currency).expected += t; }
  });
  return by;
}

function radarView() {
  const by = radarData();
  const cur = Object.keys(by);
  const base = state.prefs.identity.currency, rates = state.prefs.rates || {};
  const toBase = (c, v) => (c === base ? v : rates[c] ? v * rates[c] : null);
  const out = h('div', { class: 'stack' });

  if (!cur.length) out.appendChild(h('div', { class: 'card' }, emptyState('مفيش حركة مالية لسه', 'أنشئ فاتورة وعلّمها «مرسلة» لتظهر هنا.', h('button', { class: 'btn btn-primary', type: 'button', onClick: () => docDrawer() }, icon('plus', 18), 'فاتورة جديدة'), 'wallet')));

  cur.forEach((c) => out.appendChild(h('div', { class: 'stack-sm' },
    cur.length > 1 ? h('h3', null, `${c} · ${CURRENCIES[c] || ''}`) : null,
    h('div', { class: 'stat-grid' },
      h('div', { class: 'stat good' }, h('div', { class: 'stat-l' }, 'في جيبك (اتحصّل هذا الشهر)'), h('div', { class: 'stat-v num' }, money(by[c].pocket, c))),
      h('div', { class: 'stat bad' }, h('div', { class: 'stat-l' }, 'ليك بره (مستنّي الدفع)'), h('div', { class: 'stat-v num' }, money(by[c].out, c))),
      h('div', { class: 'stat' }, h('div', { class: 'stat-l' }, 'متوقع هذا الشهر'), h('div', { class: 'stat-v num' }, money(by[c].expected, c)))))));

  if (cur.length > 1) {
    const sums = ['pocket', 'out', 'expected'].map((k) => cur.map((c) => toBase(c, by[c][k])));
    const missing = cur.filter((c) => c !== base && !rates[c]);
    out.appendChild(h('div', { class: 'card soft stack-sm' },
      h('strong', null, `الإجمالي التقريبي بعملة ${base}`),
      h('div', { class: 'row' }, ['في جيبك', 'ليك بره', 'متوقع'].map((l, i) => h('span', { class: 'badge' }, `${l}: ${money(sums[i].reduce((a, v) => a + (v || 0), 0), base)}`))),
      missing.length ? h('p', { class: 'muted small' }, `أضف سعر الصرف لـ ${missing.join('، ')} من الإعدادات ليدخل في الحساب.`) : null));
  }

  const late = state.invoices.filter(isOverdue).sort((a, b) => a.dueAt - b.dueAt);
  out.appendChild(h('div', { class: 'card' },
    h('div', { class: 'card-head' }, h('h2', null, 'محتاج تحصيل'), late.length ? badge(`${num(late.length)} متأخرة`, 'warn') : null),
    late.length ? late.map((d) => {
      const c = find('clients', d.clientId);
      const days = Math.floor((startOf() - d.dueAt) / DAY);
      return h('div', { class: 'list-row' },
        h('div', { class: 'grow' }, h('strong', null, d.number), h('p', { class: 'muted small' }, `${c?.name || '—'} · متأخرة ${num(Math.max(1, days))} يوم`)),
        h('strong', { class: 'num' }, money(docTotals(d).total, d.currency, d.lang)),
        h('button', { class: 'btn btn-soft btn-sm', type: 'button', onClick: () => remind(d) }, icon('message', 16), 'ذكّر بأدب'));
    }) : h('p', { class: 'muted' }, 'مفيش فواتير متأخرة. الله يبارك.')));
  return out;
}
const startOf = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };

/* ---------- المستندات ---------- */
function docsView() {
  const filters = [['all', 'الكل'], ['invoice', 'فواتير'], ['quote', 'عروض أسعار'], ['contract', 'عقود']];
  const list = state.invoices.filter((d) => docFilter === 'all' || d.type === docFilter).sort((a, b) => b.issuedAt - a.issuedAt);
  return h('div', { class: 'stack' },
    h('div', { class: 'row between' },
      h('div', { class: 'chips' }, filters.map(([k, l]) => h('button', { class: 'chip', type: 'button', 'aria-pressed': String(docFilter === k), onClick: () => { docFilter = k; emit(); } }, l))),
      h('button', { class: 'btn btn-primary', type: 'button', onClick: () => docDrawer({ type: docFilter === 'all' ? 'invoice' : docFilter }) }, icon('plus', 18), 'مستند جديد')),
    h('div', { class: 'card' }, list.length ? list.map(docRow) : emptyState('مفيش مستندات', 'أنشئ فاتورة أو عرض سعر أو عقد. كلها بنفس الهوية.', null, 'file')));
}

function docRow(d) {
  const c = find('clients', d.clientId);
  const next = NEXT[d.type]?.[d.status];
  const late = isOverdue(d);
  return h('div', { class: 'list-row', style: { alignItems: 'flex-start', flexWrap: 'wrap' } },
    h('div', { class: 'grow', style: { minWidth: '200px' } },
      h('div', { class: 'row' }, h('strong', null, d.number), badge(DOC_TYPES[d.type], 'mute'), badge(late ? 'متأخرة' : STATUS[d.type][d.status], late ? 'danger' : d.status === 'paid' ? '' : 'warn')),
      h('p', { class: 'muted small' }, `${c?.name || 'بدون عميل'}${d.type !== 'contract' && d.dueAt ? ` · ${d.type === 'quote' ? 'صالح حتى' : 'استحقاق'} ${fmtDate(d.dueAt)}` : ''}`)),
    d.type !== 'contract' || d.items?.length ? h('strong', { class: 'num' }, money(docTotals(d).total, d.currency, d.lang)) : null,
    h('div', { class: 'row', style: { width: '100%' } },
      h('button', { class: 'btn btn-sm', type: 'button', onClick: () => previewDrawer(d) }, icon('file', 16), 'معاينة'),
      h('button', { class: 'btn btn-sm', type: 'button', onClick: () => printDoc(d) }, icon('print', 16), 'طباعة'),
      next ? h('button', { class: 'btn btn-sm btn-soft', type: 'button', onClick: () => setStatus(d, next[0]) }, icon('check', 16), next[1]) : null,
      d.type === 'quote' && d.status !== 'paid' ? h('button', { class: 'btn btn-sm', type: 'button', onClick: () => convertQuote(d) }, 'حوّل لفاتورة') : null,
      d.type === 'invoice' && d.status === 'sent' ? h('button', { class: 'btn btn-sm', type: 'button', onClick: () => remind(d) }, icon('message', 16), 'تذكير') : null,
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'تعديل', onClick: () => docDrawer({ doc: d }) }, icon('edit', 18)),
      h('button', { class: 'icon-btn danger', type: 'button', 'aria-label': 'حذف', onClick: async () => { const it = await remove('invoices', d.id); undoToast('اتحذف المستند', () => save('invoices', it)); } }, icon('trash', 18))));
}

/* ---------- حاسبة التسعير ---------- */
function calcView() {
  const id = state.prefs.identity;
  const f = {
    hours: input({ type: 'number', min: 0, step: 'any', value: 20, inputmode: 'decimal' }),
    rate: input({ type: 'number', min: 0, step: 'any', value: 150, inputmode: 'decimal' }),
    cplx: select([['1', 'بسيط (×١)'], ['1.25', 'متوسط (×١٫٢٥)'], ['1.5', 'معقّد (×١٫٥)']], { value: '1.25' }),
    buffer: input({ type: 'number', min: 0, max: 100, value: 15 }),
    costs: input({ type: 'number', min: 0, step: 'any', value: 0, inputmode: 'decimal' }),
    rush: h('input', { type: 'checkbox' }),
    tax: input({ type: 'number', min: 0, max: 100, step: 'any', value: 0 }),
    cur: select(Object.keys(CURRENCIES).map((k) => [k, k]), { value: id.currency }),
  };
  const out = h('div', { class: 'stack-sm' });
  let last = 0;

  const calc = () => {
    const hrs = +f.hours.value || 0, rate = +f.rate.value || 0, cx = +f.cplx.value, buf = (+f.buffer.value || 0) / 100, costs = +f.costs.value || 0, tax = (+f.tax.value || 0) / 100;
    const base = hrs * rate;
    const complex = base * cx;
    const withBuf = complex * (1 + buf);
    const rushed = f.rush.checked ? withBuf * 1.25 : withBuf;
    const sub = rushed + costs;
    const total = sub * (1 + tax);
    last = Math.round(sub);
    const m = (v) => money(Math.round(v), f.cur.value);
    clear(out);
    out.append(
      h('div', { class: 'stat-grid' },
        h('div', { class: 'stat good' }, h('div', { class: 'stat-l' }, 'السعر المقترح'), h('div', { class: 'stat-v num' }, m(total))),
        h('div', { class: 'stat' }, h('div', { class: 'stat-l' }, 'الحد الأدنى (ماتنزلش عنه)'), h('div', { class: 'stat-v num' }, m(base + costs)))),
      h('div', { class: 'note-box small stack-sm' },
        h('div', { class: 'row between' }, h('span', null, `وقتك: ${num(hrs)} ساعة × ${m(rate)}`), h('span', { class: 'num' }, m(base))),
        h('div', { class: 'row between' }, h('span', null, 'بعد التعقيد والهامش'), h('span', { class: 'num' }, m(withBuf))),
        f.rush.checked ? h('div', { class: 'row between' }, h('span', null, 'مستعجل (+٢٥٪)'), h('span', { class: 'num' }, m(rushed))) : null,
        costs ? h('div', { class: 'row between' }, h('span', null, 'تكاليف وأدوات'), h('span', { class: 'num' }, m(costs))) : null),
      h('h3', null, 'ثلاث باقات للعميل'),
      h('div', { class: 'grid-3' }, [['أساسية', 0.8, '١ تعديل'], ['قياسية', 1, '٢ تعديلات'], ['مميزة', 1.35, '٣ تعديلات + دعم']].map(([n, k, d]) => h('div', { class: 'stat' }, h('div', { class: 'stat-l' }, `${n} · ${d}`), h('div', { class: 'stat-v num' }, m(total * k))))),
      h('button', { class: 'btn btn-primary', type: 'button', onClick: () => docDrawer({ type: 'quote', currency: f.cur.value, items: [{ desc: 'تنفيذ المشروع', qty: 1, price: last }] }) }, icon('file', 18), 'اعمل عرض سعر بالسعر ده'));
  };
  Object.values(f).forEach((x) => x.addEventListener('input', calc));
  calc();

  return h('div', { class: 'card stack' },
    h('div', { class: 'grid-3' }, field('ساعات العمل المتوقعة', f.hours), field('سعر ساعتك', f.rate), field('العملة', f.cur)),
    h('div', { class: 'grid-3' }, field('درجة التعقيد', f.cplx), field('هامش أمان %', f.buffer, 'للتعديلات والمفاجآت'), field('تكاليف وأدوات', f.costs)),
    h('div', { class: 'grid-2' }, field('ضريبة %', f.tax), h('label', { class: 'check-line', style: { alignSelf: 'end', minHeight: '44px' } }, f.rush, h('span', null, 'مشروع مستعجل (+٢٥٪)'))),
    h('hr', { class: 'sep' }), out);
}

export function render(view) {
  const tabs = [['radar', 'الرادار'], ['docs', 'المستندات'], ['calc', 'حاسبة التسعير']];
  view.appendChild(pageHead('المالية', 'فلوسك في مكان واحد: في جيبك، ليك بره، والمتوقع.',
    h('button', { class: 'btn btn-primary', type: 'button', onClick: () => docDrawer() }, icon('plus', 18), 'مستند جديد')));
  view.appendChild(h('div', { class: 'tabs', role: 'tablist' }, tabs.map(([k, l]) => h('button', { class: 'tab', role: 'tab', type: 'button', 'aria-selected': String(tab === k), onClick: () => { tab = k; emit(); } }, l))));
  view.appendChild(tab === 'docs' ? docsView() : tab === 'calc' ? calcView() : radarView());
}
