// العملاء: بطاقة لكل عميل + عدّاد التعديلات (Scope Creep Killer) + رابط متابعة العميل
import { h, icon, pageHead, emptyState, toast, undoToast, openDrawer, actionsRow, field, input, textarea, select, badge, copyText, clear } from '../core/ui.js';
import { state, save, remove, find, uid } from '../core/state.js';
import { money, num, fmtDate, progress, revInfo, docTotals, waLink, CURRENCIES } from '../core/domain.js';
import { buildSnapshot, makeLink, MAX_URL } from '../core/portal.js';

/* ---------- عميل ---------- */
export function clientDrawer(c = null) {
  openDrawer({
    title: c ? 'تعديل العميل' : 'عميل جديد',
    build: (ctx) => {
      const name = input({ value: c?.name || '', required: true, maxlength: 80, placeholder: 'اسم العميل أو الشركة' });
      const phone = input({ type: 'tel', value: c?.phone || '', placeholder: '01xxxxxxxxx أو +971…', inputmode: 'tel', dir: 'ltr' });
      const email = input({ type: 'email', value: c?.email || '', placeholder: 'name@example.com', dir: 'ltr' });
      const cur = select(Object.keys(CURRENCIES).map((k) => [k, k]), { value: c?.currency || state.prefs.identity.currency });
      const notes = textarea({ rows: 3, value: c?.notes || '', maxlength: 600, placeholder: 'ملاحظات عن العميل' });
      return h('form', { class: 'form', onSubmit: async (e) => {
        e.preventDefault();
        const data = c || {};
        Object.assign(data, { name: name.value.trim(), phone: phone.value.trim(), email: email.value.trim(), currency: cur.value, notes: notes.value.trim() });
        if (!data.name) return;
        await save('clients', data);
        toast(c ? 'اتحفظت البيانات' : 'اتضاف العميل');
        ctx.close();
      } },
        field('الاسم', name), field('واتساب', phone, 'يُستخدم لإرسال التذكيرات والرابط'), field('البريد', email),
        field('العملة الافتراضية', cur), field('ملاحظات', notes),
        actionsRow(h('button', { class: 'btn btn-primary', type: 'submit' }, icon('check', 18), 'حفظ'), h('button', { class: 'btn', type: 'button', onClick: ctx.close }, 'إلغاء')));
    },
  });
}

/* ---------- عدّاد التعديلات ---------- */
export function revisionDrawer(p) {
  openDrawer({
    title: `التعديلات · ${p.name}`,
    build: (ctx) => {
      const info = revInfo(p);
      const willBePaid = info.freeLeft === 0;
      const text = input({ placeholder: 'ما هو التعديل المطلوب؟', maxlength: 160, required: true });
      const price = input({ type: 'number', min: 0, step: 'any', value: p.revPrice || '', inputmode: 'decimal' });
      const again = () => { ctx.close(); setTimeout(() => revisionDrawer(p), 280); };

      const form = h('form', { class: 'form', onSubmit: async (e) => {
        e.preventDefault();
        const t = text.value.trim();
        if (!t) return;
        p.revisions = [...(p.revisions || []), { id: uid(), text: t, date: Date.now(), price: willBePaid ? Number(price.value) || 0 : 0 }];
        await save('projects', p);
        toast(willBePaid ? 'اتسجّل تعديل إضافي مدفوع' : `اتسجّل. باقي ${num(Math.max(0, info.freeLeft - 1))} مجانية`);
        again();
      } },
        willBePaid ? h('p', { class: 'quote' }, 'التعديلات المجانية خلصت. أي تعديل جديد بيتحوّل لبند مدفوع.') : null,
        field('التعديل', text),
        willBePaid ? field(`سعر التعديل (${p.currency || state.prefs.identity.currency})`, price) : null,
        h('button', { class: 'btn btn-primary', type: 'submit' }, icon('plus', 18), willBePaid ? 'سجّل تعديل مدفوع' : 'سجّل تعديل مجاني'));

      const list = (p.revisions || []).map((r, i) => h('div', { class: 'list-row' },
        h('span', { class: 'badge ' + (i < info.free ? '' : 'warn') }, i < info.free ? 'مجاني' : r.billed ? 'اتحاسب' : 'مدفوع'),
        h('div', { class: 'grow' }, r.text, h('p', { class: 'muted tiny' }, fmtDate(r.date))),
        i >= info.free ? h('span', { class: 'num small' }, money(r.price, p.currency || 'EGP')) : null,
        h('button', { class: 'icon-btn danger', type: 'button', 'aria-label': 'حذف', onClick: async () => {
          const idx = p.revisions.indexOf(r);
          p.revisions.splice(idx, 1);
          await save('projects', p);
          undoToast('اتحذف التعديل', () => { p.revisions.splice(idx, 0, r); save('projects', p); });
          again();
        } }, icon('trash', 16))));

      const bill = info.unbilled.length ? h('button', { class: 'btn btn-soft', type: 'button', onClick: async () => {
        const { createDoc } = await import('./finance.js');
        const doc = await createDoc({ type: 'invoice', clientId: p.clientId || null, projectId: p.id, currency: p.currency || state.prefs.identity.currency, dueAt: Date.now() + 14 * 864e5,
          items: info.unbilled.map((r) => ({ desc: `تعديل إضافي: ${r.text}`, qty: 1, price: r.price || 0 })) });
        info.unbilled.forEach((r) => (r.billed = true));
        await save('projects', p);
        ctx.close();
        toast(`اتعملت فاتورة ${doc.number} بالتعديلات الإضافية`, { action: { label: 'افتح المالية', icon: 'wallet', fn: () => { location.hash = '#/finance'; import('./finance.js').then((m) => m.showTab('docs')); } } });
      } }, icon('wallet', 18), `حوّل ${num(info.unbilled.length)} تعديل إضافي لفاتورة (${money(info.unbilledTotal, p.currency || 'EGP')})`) : null;

      return h('div', { class: 'stack' },
        h('div', { class: 'stat-grid' },
          h('div', { class: 'stat good' }, h('div', { class: 'stat-l' }, 'مجانية متبقية'), h('div', { class: 'stat-v num' }, `${num(info.freeLeft)} / ${num(info.free)}`)),
          h('div', { class: 'stat' + (info.extra.length ? ' bad' : '') }, h('div', { class: 'stat-l' }, 'إضافية مدفوعة'), h('div', { class: 'stat-v num' }, num(info.extra.length)))),
        form, bill,
        list.length ? h('div', null, h('h3', null, 'السجل'), list) : null);
    },
  });
}

/* ---------- رابط متابعة العميل ---------- */
export function portalDrawer(p) {
  openDrawer({
    title: `رابط متابعة · ${p.name}`,
    build: () => {
      const client = p.clientId ? find('clients', p.clientId) : null;
      const pass = input({ type: 'password', placeholder: 'اتركها فارغة بدون حماية', autocomplete: 'new-password' });
      const lang = select([['ar', 'العربية'], ['en', 'English']], { value: 'ar' });
      const result = h('div', { class: 'stack-sm' });
      const gen = async () => {
        const invoices = state.invoices.filter((i) => i.projectId === p.id && i.type === 'invoice');
        const snap = buildSnapshot({ prefs: state.prefs, project: p, client, invoices, lang: lang.value });
        let r;
        try { r = await makeLink(snap, pass.value || null); } catch (e) { return toast('تعذّر توليد الرابط: ' + (e.message || e)); }
        const box = input({ value: r.link, readonly: true, dir: 'ltr', 'aria-label': 'رابط المتابعة' });
        const msg = lang.value === 'en' ? `Hi ${client?.name || ''}, here is your live project status page: ${r.link}` : `أهلاً ${client?.name || ''}، ده رابط متابعة مشروعك: ${r.link}`;
        clear(result);
        result.append(
          box,
          h('p', { class: 'small ' + (r.tooLong ? '' : 'muted'), style: r.tooLong ? { color: 'var(--danger)' } : null }, `${num(r.length)} / ${num(MAX_URL)} حرف`,
            r.shrunk ? ' · اتقلّص الملخص ليناسب حد الرابط' : '', r.tooLong ? ' · الرابط أطول من الحد وممكن ما يشتغلش في بعض التطبيقات' : ''),
          h('div', { class: 'row' },
            h('button', { class: 'btn btn-primary', type: 'button', onClick: async () => toast((await copyText(r.link)) ? 'اتنسخ الرابط' : 'انسخه يدوياً من الخانة') }, icon('link', 18), 'انسخ الرابط'),
            client?.phone ? h('a', { class: 'btn', href: waLink(client.phone, msg), target: '_blank', rel: 'noopener' }, icon('message', 18), 'أرسل واتساب') : null,
            h('a', { class: 'btn', href: r.link, target: '_blank', rel: 'noopener' }, 'معاينة')),
          h('p', { class: 'quote small' }, pass.value
            ? 'الرابط مشفّر بكلمة السر (AES-GCM). أرسل الكلمة للعميل في رسالة منفصلة.'
            : 'بدون كلمة سر: أي شخص معاه الرابط يقدر يشوف ملخص المشروع. البيانات داخل الرابط نفسه ومش بتتبعت لأي سيرفر.'));
        box.select();
      };
      return h('div', { class: 'stack' },
        h('p', { class: 'muted' }, 'صفحة متابعة للقراءة فقط: نسبة الإنجاز، الخطوة القادمة، التعديلات، وحالة الدفع. الملخص كله داخل الرابط بدون سيرفر.'),
        field('لغة الصفحة', lang),
        field('كلمة سر (اختياري)', pass, 'لو حطيتها، الرابط مش هيتفتح بدونها'),
        h('button', { class: 'btn btn-primary', type: 'button', onClick: gen }, icon('sparkle', 18), 'ولّد الرابط'),
        result);
    },
  });
}

/* ---------- الصفحة ---------- */
function projectLine(p) {
  const pr = progress(p), info = revInfo(p);
  return h('div', { class: 'list-row', style: { flexWrap: 'wrap' } },
    h('div', { class: 'grow', style: { minWidth: '200px' } },
      h('div', { class: 'row' }, h('strong', null, p.name), badge({ active: 'نشط', waiting: 'انتظار', done: 'مكتمل', dropped: 'متخلّى عنه' }[p.status], p.status === 'active' ? '' : 'mute')),
      pr.total ? h('div', { class: 'progress', style: { marginTop: '6px', maxWidth: '260px' } }, h('i', { style: { width: pr.pct + '%' } })) : null,
      h('p', { class: 'muted small' }, `تعديلات: ${num(info.used)} / ${num(info.free)} مجانية${info.extra.length ? ` + ${num(info.extra.length)} مدفوعة` : ''}`)),
    h('div', { class: 'row' },
      h('button', { class: 'btn btn-sm', type: 'button', onClick: () => revisionDrawer(p) }, icon('edit', 16), 'تعديل جديد'),
      h('button', { class: 'btn btn-sm btn-soft', type: 'button', onClick: () => portalDrawer(p) }, icon('link', 16), 'رابط المتابعة')));
}

function clientCard(c) {
  const projects = state.projects.filter((p) => p.clientId === c.id);
  const unpaid = {};
  state.invoices.filter((i) => i.clientId === c.id && i.type === 'invoice' && i.status === 'sent').forEach((i) => { unpaid[i.currency] = (unpaid[i.currency] || 0) + docTotals(i).total; });
  return h('section', { class: 'card stack-sm', 'aria-label': c.name },
    h('div', { class: 'card-head', style: { marginBottom: 0 } },
      h('div', null, h('h2', null, c.name), h('p', { class: 'muted small' }, [c.phone, c.email].filter(Boolean).join(' · ') || 'بدون بيانات تواصل')),
      h('div', { class: 'row' },
        Object.entries(unpaid).map(([cur, v]) => badge(`مستحق ${money(v, cur)}`, 'warn')),
        h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'تعديل العميل', onClick: () => clientDrawer(c) }, icon('edit', 18)),
        h('button', { class: 'icon-btn danger', type: 'button', 'aria-label': 'حذف العميل', onClick: async () => { const it = await remove('clients', c.id); undoToast('اتحذف العميل', () => save('clients', it)); } }, icon('trash', 18)))),
    c.notes ? h('p', { class: 'muted small' }, c.notes) : null,
    projects.length ? h('div', null, projects.map(projectLine)) : h('p', { class: 'muted small' }, 'مفيش مشاريع لهذا العميل لسه.'),
    h('div', { class: 'row' },
      h('button', { class: 'btn btn-sm', type: 'button', onClick: () => import('./projects.js').then((m) => m.newProjectDrawer({ clientId: c.id })) }, icon('plus', 16), 'مشروع جديد'),
      h('button', { class: 'btn btn-sm', type: 'button', onClick: () => import('./finance.js').then((m) => m.docDrawer({ clientId: c.id })) }, icon('file', 16), 'مستند جديد')));
}

export function render(view) {
  view.appendChild(pageHead('العملاء', 'كل عميل، مشاريعه، تعديلاته المجانية، وما عليه من مستحقات.',
    h('button', { class: 'btn btn-primary', type: 'button', onClick: () => clientDrawer() }, icon('plus', 18), 'عميل جديد')));
  const list = [...state.clients].sort((a, b) => (a.name || '').localeCompare(b.name || '', 'ar'));
  view.appendChild(list.length
    ? h('div', { class: 'stack' }, list.map(clientCard))
    : h('div', { class: 'card' }, emptyState('مفيش عملاء لسه', 'أضف أول عميل لتربط به المشاريع والفواتير.', h('button', { class: 'btn btn-primary', type: 'button', onClick: () => clientDrawer() }, icon('plus', 18), 'عميل جديد'), 'users')));
}
