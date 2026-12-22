// بوابة العميل بدون سيرفر (Snapshot Link): الملخص كله داخل الـ hash (#) ولا يُرسل لأي سيرفر
import { h, clear, icon, field, input } from './ui.js';
import { progress, revInfo, docTotals, money, fmtDate, num, stepsLeftText } from './domain.js';

export const MAX_URL = 2000;

/* ---------- ترميز + ضغط (+ تشفير اختياري AES-GCM) ---------- */
const toB64u = (u8) => btoa(String.fromCharCode(...u8)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64u = (s) => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return Uint8Array.from(atob(s), (c) => c.charCodeAt(0)); };
async function pipe(u8, stream) {
  const w = stream.writable.getWriter();
  w.write(u8); w.close();
  return new Uint8Array(await new Response(stream.readable).arrayBuffer());
}
const deflate = (u8) => pipe(u8, new CompressionStream('deflate-raw'));
const inflate = (u8) => pipe(u8, new DecompressionStream('deflate-raw'));
async function deriveKey(pass, salt) {
  const km = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' }, km, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

// الحرف الأول = النوع: p مضغوط، r خام، e مضغوط+مشفّر، f خام+مشفّر
export async function encodeSnapshot(obj, pass) {
  const raw = new TextEncoder().encode(JSON.stringify(obj));
  let body = raw, zipped = false;
  try { if (typeof CompressionStream !== 'undefined') { body = await deflate(raw); zipped = true; } } catch { body = raw; }
  if (pass) {
    const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await deriveKey(pass, salt), body));
    const out = new Uint8Array(28 + ct.length);
    out.set(salt); out.set(iv, 16); out.set(ct, 28);
    return (zipped ? 'e' : 'f') + toB64u(out);
  }
  return (zipped ? 'p' : 'r') + toB64u(body);
}
export const isEncrypted = (s) => s[0] === 'e' || s[0] === 'f';
export async function decodeSnapshot(str, pass) {
  const t = str[0];
  let body = fromB64u(str.slice(1));
  if (isEncrypted(str)) {
    const salt = body.slice(0, 16), iv = body.slice(16, 28);
    body = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, await deriveKey(pass, salt), body.slice(28)));
  }
  if (t === 'p' || t === 'e') body = await inflate(body);
  return JSON.parse(new TextDecoder().decode(body));
}

/* ---------- بناء الملخص وتقليصه ليناسب حد الرابط ---------- */
export function baseUrl() { return location.href.split('#')[0]; }

export function buildSnapshot({ prefs, project, client, invoices, lang = 'ar' }) {
  const pr = progress(project), info = revInfo(project);
  return {
    v: 1, lg: lang, t: Date.now(),
    s: prefs.identity.studio || '', c: client?.name || '', p: project.name,
    pc: pr.pct, sl: pr.left, st: project.status,
    nx: project.nextStep || '', ld: project.lastDone || '',
    fr: info.free, ur: info.used, ex: info.extra.length,
    inv: invoices.map((i) => ({ n: i.number, a: Math.round(docTotals(i).total * 100) / 100, u: i.currency, s: i.status === 'paid' ? 'p' : i.status === 'sent' ? 's' : 'd' })),
  };
}

const cut = (s, n) => (s && s.length > n ? s.slice(0, n - 1) + '…' : s);
export async function makeLink(snap, pass) {
  const levels = [
    (o) => o,
    (o) => ({ ...o, nx: cut(o.nx, 70), ld: cut(o.ld, 50), p: cut(o.p, 50), c: cut(o.c, 40) }),
    (o) => ({ ...o, ld: '', nx: cut(o.nx, 50), p: cut(o.p, 40), s: cut(o.s, 30) }),
    (o) => ({ ...o, inv: o.inv.filter((i) => i.s !== 'd').map((i) => ({ ...i, n: '' })).slice(0, 6) }),
    (o) => ({ ...o, inv: [], nx: '' }),
  ];
  let link = '', level = 0;
  for (level = 0; level < levels.length; level++) {
    link = `${baseUrl()}#/c/${await encodeSnapshot(levels[level](snap), pass)}`;
    if (link.length <= MAX_URL) break;
  }
  return { link, length: link.length, shrunk: level > 0, level: Math.min(level, levels.length - 1), tooLong: link.length > MAX_URL };
}

/* ---------- عرض البوابة للعميل (قراءة فقط) ---------- */
const T = {
  ar: { title: 'متابعة المشروع', prepared: 'أُعدّت لـ', done: 'مكتمل', next: 'الخطوة القادمة', last: 'آخر ما تم', rev: 'التعديلات', revTxt: (u, f) => `استُخدم ${num(u)} من ${num(f)} تعديلات مجانية`, extra: (n) => `${num(n)} تعديل إضافي مدفوع`, pay: 'المدفوعات', paid: 'مدفوعة', sent: 'بانتظار الدفع', draft: 'مسودة', upd: 'آخر تحديث', note: 'هذه الصفحة للقراءة فقط، وبياناتها داخل الرابط نفسه.', pass: 'هذا الرابط محمي بكلمة سر', open: 'فتح', wrong: 'كلمة السر غير صحيحة', bad: 'الرابط غير صالح أو ناقص', pw: 'كلمة السر', progress: 'نسبة الإنجاز', dir: 'rtl' },
  en: { title: 'Project status', prepared: 'Prepared for', done: 'Completed', next: 'Next step', last: 'Recently done', rev: 'Revisions', revTxt: (u, f) => `${u} of ${f} included revisions used`, extra: (n) => `${n} extra paid revision(s)`, pay: 'Payments', paid: 'Paid', sent: 'Awaiting payment', draft: 'Draft', upd: 'Last updated', note: 'Read-only page. Its data lives inside the link itself.', pass: 'This link is password protected', open: 'Open', wrong: 'Wrong password', bad: 'Invalid or truncated link', pw: 'Password', progress: 'Progress', dir: 'ltr' },
};

function ring(pct) {
  const NS = 'http://www.w3.org/2000/svg', r = 54, c = 2 * Math.PI * r;
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 120 120');
  const mk = (cls, off) => { const e = document.createElementNS(NS, 'circle'); e.setAttribute('cx', 60); e.setAttribute('cy', 60); e.setAttribute('r', r); e.setAttribute('class', cls); if (off != null) { e.setAttribute('stroke-dasharray', c); e.setAttribute('stroke-dashoffset', off); } return e; };
  svg.append(mk('ring-bg'), mk('ring-fg', c * (1 - pct / 100)));
  return svg;
}

function paint(root, d) {
  const t = T[d.lg] || T.ar;
  const lang = d.lg === 'en' ? 'en' : 'ar';
  const left = d.pc >= 100 || d.st === 'done';
  clear(root);
  root.appendChild(h('div', { class: 'portal', dir: t.dir, lang },
    h('div', { class: 'portal-card' },
      h('div', { class: 'portal-brand' },
        h('div', { class: 'portal-logo', 'aria-hidden': 'true' }, (d.s || 'M').trim().charAt(0).toUpperCase()),
        h('div', null, h('h1', null, d.s || 'Masar'), h('p', { class: 'muted' }, t.title))),
      h('div', { class: 'card' },
        d.c ? h('p', { class: 'muted small' }, `${t.prepared}: ${d.c}`) : null,
        h('h2', null, d.p),
        h('div', { class: 'ring-wrap ring-sm sp-top', role: 'img', 'aria-label': `${t.progress} ${d.pc}%` }, ring(d.pc), h('div', { class: 'ring-time' }, `${num(d.pc, lang)}%`)),
        h('p', { style: { textAlign: 'center' }, class: 'muted' }, left ? t.done : (lang === 'ar' ? stepsLeftText(d.sl) : `${d.sl} step(s) left`))),
      d.nx || d.ld ? h('div', { class: 'card stack-sm' },
        d.nx ? h('div', null, h('span', { class: 'field-label' }, t.next), h('p', null, d.nx)) : null,
        d.ld ? h('div', null, h('span', { class: 'field-label' }, t.last), h('p', null, d.ld)) : null) : null,
      d.fr || d.ur ? h('div', { class: 'card' }, h('span', { class: 'field-label' }, t.rev), h('p', null, t.revTxt(d.ur, d.fr)), d.ex ? h('p', { class: 'muted small' }, t.extra(d.ex)) : null) : null,
      d.inv?.length ? h('div', { class: 'card' }, h('span', { class: 'field-label' }, t.pay),
        d.inv.map((i) => h('div', { class: 'list-row' },
          h('span', { class: 'grow' }, i.n || '—'),
          h('span', { class: 'num' }, money(i.a, i.u, lang)),
          h('span', { class: 'badge ' + (i.s === 'p' ? '' : i.s === 's' ? 'warn' : 'mute') }, i.s === 'p' ? t.paid : i.s === 's' ? t.sent : t.draft)))) : null,
      h('p', { class: 'muted tiny', style: { textAlign: 'center' } }, `${t.upd}: ${fmtDate(d.t, lang)}`),
      h('p', { class: 'muted tiny', style: { textAlign: 'center' } }, t.note))));
}

export async function renderPortal(root) {
  const payload = decodeURIComponent(location.hash.replace(/^#\/c\//, ''));
  const showErr = (msg) => { clear(root); root.appendChild(h('div', { class: 'portal' }, h('div', { class: 'portal-card' }, h('div', { class: 'card' }, h('h2', null, msg))))); };
  if (!payload || !/^[perf][A-Za-z0-9_-]+$/.test(payload)) return showErr(T.ar.bad + ' · ' + T.en.bad);
  if (!isEncrypted(payload)) {
    try { return paint(root, await decodeSnapshot(payload)); } catch { return showErr(T.ar.bad + ' · ' + T.en.bad); }
  }
  const msg = h('p', { class: 'small', style: { color: 'var(--danger)' } });
  const pw = input({ type: 'password', required: true, autocomplete: 'current-password' });
  const form = h('form', { class: 'form', onSubmit: async (e) => {
    e.preventDefault();
    try { paint(root, await decodeSnapshot(payload, pw.value)); } catch { msg.textContent = T.ar.wrong + ' · ' + T.en.wrong; }
  } },
    h('h2', null, icon('link', 22), ' ', T.ar.pass), field(T.ar.pw + ' / Password', pw), msg,
    h('button', { class: 'btn btn-primary', type: 'submit' }, T.ar.open + ' / ' + T.en.open));
  clear(root);
  root.appendChild(h('div', { class: 'portal' }, h('div', { class: 'portal-card' }, h('div', { class: 'card' }, form))));
  pw.focus();
}
