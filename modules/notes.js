// الملاحظات وقاعدة المعرفة: محرر Markdown مبسّط + روابط [[ ]] + Backlinks + وسوم + بحث
import { h, icon, clear, pageHead, emptyState, toast, undoToast, openDrawer, actionsRow, input, select, download } from '../core/ui.js';
import { state, save, remove, emit, find } from '../core/state.js';
import { go } from '../core/router.js';
import { fmtDate, num, colorOf } from '../core/domain.js';
import { linksOf, tagsOf, byTitle, backlinks, allTags, sortNotes, excerpt, search, renameLinks, createNote, tkey, NOTE_TEMPLATES, DAILY_TITLE } from '../core/noteops.js';

/* حالة الواجهة (تبقى بين الرسمات) */
const ui = { sel: null, q: '', tag: '', mode: null };
let flushFn = null;                       // يحفظ أي تعديل معلّق قبل إعادة الرسم

export function openNote(id) { ui.sel = id; ui.mode = null; if (location.hash !== '#/notes') location.hash = '#/notes'; else emit(); }

/* ---------- عرض Markdown (آمن: كله عبر عقد نصية) ---------- */
const INLINE = /(`[^`\n]+`)|(\*\*[^*\n]+\*\*)|(\*[^*\n]+\*)|(\[\[[^\]\n]+\]\])|(\[[^\]\n]+\]\((?:https?:\/\/|mailto:)[^)\s]+\))|((?:^|(?<=[\s(]))#[\p{L}\p{N}_-]{1,30})/gu;
function inline(text, ctx) {
  const out = []; let last = 0;
  for (const m of text.matchAll(INLINE)) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const t = m[0];
    if (m[1]) out.push(h('code', null, t.slice(1, -1)));
    else if (m[2]) out.push(h('strong', null, ...inline(t.slice(2, -2), ctx)));
    else if (m[3]) out.push(h('em', null, ...inline(t.slice(1, -1), ctx)));
    else if (m[4]) {
      const title = t.slice(2, -2).trim(), hit = byTitle(title);
      out.push(h('a', { class: 'wikilink' + (hit ? '' : ' missing'), href: '#', title: hit ? 'افتح الملاحظة' : 'مش موجودة. اضغط لإنشائها', onClick: (e) => { e.preventDefault(); ctx.open(title); } }, title));
    } else if (m[5]) {
      const i = t.indexOf(']('), label = t.slice(1, i), url = t.slice(i + 2, -1);
      out.push(h('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, label));
    } else out.push(h('a', { class: 'hashtag', href: '#', onClick: (e) => { e.preventDefault(); ctx.tag(t.slice(1)); } }, t));
    last = m.index + t.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function renderMd(body, ctx) {
  const lines = (body || '').split('\n'), root = h('div', { class: 'md', dir: 'auto' });
  let i = 0;
  while (i < lines.length) {
    const ln = lines[i];
    if (/^```/.test(ln)) {
      const buf = []; i++;
      while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]);
      i++; root.appendChild(h('pre', { dir: 'ltr' }, h('code', null, buf.join('\n')))); continue;
    }
    let m;
    if ((m = /^(#{1,3})\s+(.*)$/.exec(ln))) { root.appendChild(h('h' + (m[1].length + 1), null, ...inline(m[2], ctx))); i++; continue; }
    if (/^\s*(---|\*\*\*)\s*$/.test(ln)) { root.appendChild(h('hr')); i++; continue; }
    if (/^>\s?/.test(ln)) {
      const buf = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, ''));
      root.appendChild(h('blockquote', null, ...inline(buf.join(' '), ctx))); continue;
    }
    if (/^\s*([-*]|\d+\.)\s/.test(ln) || /^\s*[-*]\s*$/.test(ln)) {
      const ordered = /^\s*\d+\./.test(ln), list = h(ordered ? 'ol' : 'ul', { class: 'md-list' });
      while (i < lines.length && (/^\s*([-*]|\d+\.)\s/.test(lines[i]) || /^\s*[-*]\s*$/.test(lines[i]))) {
        const raw = lines[i], idx = i, indent = Math.min(3, Math.floor((/^\s*/.exec(raw)[0].length) / 2));
        const c = /^\s*[-*]\s+\[( |x|X)\]\s?(.*)$/.exec(raw);
        if (c) {
          const done = c[1] !== ' ';
          list.appendChild(h('li', { class: 'md-task' + (done ? ' done' : ''), style: { marginInlineStart: indent * 18 + 'px' } },
            h('button', { class: 'check', type: 'button', 'aria-pressed': String(done), 'aria-label': 'تبديل المهمة', onClick: () => ctx.toggle(idx) }, icon('check', 14)),
            h('span', null, ...inline(c[2], ctx))));
        } else list.appendChild(h('li', { style: { marginInlineStart: indent * 18 + 'px' } }, ...inline(raw.replace(/^\s*([-*]|\d+\.)\s*/, ''), ctx)));
        i++;
      }
      root.appendChild(list); continue;
    }
    if (!ln.trim()) { i++; continue; }
    const buf = [];
    while (i < lines.length && lines[i].trim() && !/^(```|#{1,3}\s|>|\s*([-*]|\d+\.)\s|\s*---\s*$)/.test(lines[i])) buf.push(lines[i++]);
    const p = h('p');
    buf.forEach((b, k) => { if (k) p.appendChild(h('br')); inline(b, ctx).forEach((x) => p.appendChild(x.nodeType ? x : document.createTextNode(x))); });
    root.appendChild(p);
  }
  return root;
}

/* ---------- إنشاء ---------- */
export async function newNoteFrom(tpl = NOTE_TEMPLATES[0], extra = {}) {
  const title = typeof tpl.title === 'function' ? tpl.title() : tpl.title;
  const n = await createNote({ title, body: tpl.body, tags: [...(tpl.tags || [])], emoji: tpl.emoji === '📝' ? '' : tpl.emoji, ...extra });
  openNote(n.id);
  return n;
}
export async function openDaily() {
  const t = DAILY_TITLE(), hit = byTitle(t);
  if (hit) return openNote(hit.id);
  await newNoteFrom(NOTE_TEMPLATES.find((x) => x.id === 'daily'));
}
async function openByTitle(title) {
  const hit = byTitle(title);
  if (hit) return openNote(hit.id);
  const n = await createNote({ title: title.trim() });
  ui.mode = 'edit'; openNote(n.id);
}
export function templateDrawer() {
  openDrawer({ title: 'ملاحظة من قالب', build: (ctx) => h('div', { class: 'stack-sm' }, NOTE_TEMPLATES.map((t) =>
    h('button', { class: 'tpl-card', type: 'button', onClick: async () => { ctx.close(); await newNoteFrom(t); ui.mode = 'edit'; emit(); } },
      h('span', { class: 'tpl-emoji' }, t.emoji), h('span', { class: 'grow' }, h('strong', null, t.name), h('span', { class: 'muted small', style: { display: 'block' } }, excerpt({ body: t.body }, 60) || 'ورقة بيضاء'))))) });
}

/* ---------- القائمة ---------- */
function listPane(onPick) {
  const wrap = h('aside', { class: 'kb-list card', 'aria-label': 'قائمة الملاحظات' });
  const searchEl = input({ type: 'search', placeholder: 'ابحث في الملاحظات…', 'aria-label': 'بحث في الملاحظات', value: ui.q });
  const tagsEl = h('div', { class: 'chips kb-tags' });
  const items = h('div', { class: 'kb-items', role: 'list' });
  let timer;
  const paint = () => {
    clear(tagsEl); clear(items);
    const tags = allTags();
    if (tags.length) {
      tagsEl.appendChild(h('button', { class: 'chip', type: 'button', 'aria-pressed': String(!ui.tag), onClick: () => { ui.tag = ''; paint(); } }, 'الكل'));
      tags.slice(0, 12).forEach(([t, c]) => tagsEl.appendChild(h('button', { class: 'chip', type: 'button', 'aria-pressed': String(ui.tag === t), onClick: () => { ui.tag = ui.tag === t ? '' : t; paint(); } }, '#' + t, h('span', { class: 'muted num small' }, ' ' + num(c)))));
    }
    let rows;
    if (ui.q.trim()) rows = search(ui.q).filter((r) => !ui.tag || tagsOf(r.note).includes(ui.tag));
    else rows = sortNotes(state.notes.filter((n) => !ui.tag || tagsOf(n).includes(ui.tag))).map((note) => ({ note }));
    if (!rows.length) items.appendChild(h('p', { class: 'muted small', style: { padding: '12px' } }, state.notes.length ? 'مفيش نتايج.' : 'لسه مفيش ملاحظات.'));
    rows.forEach(({ note: n, snip }) => items.appendChild(h('button', { class: 'kb-item' + (ui.sel === n.id ? ' on' : ''), type: 'button', role: 'listitem', onClick: () => onPick(n.id) },
      h('span', { class: 'kb-t' }, n.pinned ? icon('star', 14) : null, n.pinned ? ' ' : '', (n.emoji ? n.emoji + ' ' : '') + (n.title || 'بدون عنوان')),
      h('span', { class: 'kb-x' }, snip || excerpt(n) || '—'),
      h('span', { class: 'kb-m' }, fmtDate(n.updatedAt), ...tagsOf(n).slice(0, 3).map((t) => h('span', { class: 'hashtag' }, '#' + t))))));
  };
  searchEl.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { ui.q = searchEl.value; paint(); }, 150); });
  wrap.append(h('div', { class: 'kb-top' }, searchEl), tagsEl, items);
  paint();
  return { el: wrap, paint };
}

/* ---------- المحرر ---------- */
function editorPane(note, list, back) {
  const pane = h('section', { class: 'kb-editor card', 'aria-label': 'محرر الملاحظة' });
  let timer, oldTitle = note.title;
  const mode = ui.mode || (note.body.trim() ? 'read' : 'edit');
  const touch = () => { note.updatedAt = Date.now(); };
  const commit = async () => { clearTimeout(timer); timer = null; flushFn = null; await save('notes', note, { silent: true }); list.paint(); };
  const schedule = () => { flushFn = commit; clearTimeout(timer); timer = setTimeout(commit, 450); };

  const title = input({ class: 'input kb-title', value: note.title, placeholder: 'عنوان الملاحظة', maxlength: 120, 'aria-label': 'عنوان الملاحظة', dir: 'auto' });
  title.addEventListener('input', () => { note.title = title.value; schedule(); });
  title.addEventListener('change', async () => {
    await commit();
    const n = await renameLinks(oldTitle, title.value);
    if (n) toast(`اتحدّثت ${num(n)} روابط في ملاحظات تانية`);
    oldTitle = title.value; rebuildSide();
  });

  const ctx = {
    open: openByTitle,
    tag: (t) => { ui.tag = t; ui.q = ''; ui.sel = null; emit(); },
    toggle: async (idx) => {
      const ls = note.body.split('\n');
      ls[idx] = ls[idx].replace(/\[( |x|X)\]/, (m, c) => (c === ' ' ? '[x]' : '[ ]'));
      note.body = ls.join('\n'); touch(); await commit(); showBody();
    },
  };

  const body = h('div', { class: 'kb-body' });
  const side = h('div', { class: 'kb-side' });
  const tagBox = h('div', { class: 'chips kb-tagedit' });

  /* شريط الأدوات */
  const ta = h('textarea', { class: 'input kb-text', rows: 14, dir: 'auto', 'aria-label': 'نص الملاحظة', placeholder: 'اكتب هنا… استخدم [[ لربط ملاحظة، و# لوسم، و- [ ] لقائمة مهام.', spellcheck: 'false' });
  ta.value = note.body;
  const wrapSel = (a, b = a) => { const s = ta.selectionStart, e = ta.selectionEnd, v = ta.value; ta.value = v.slice(0, s) + a + v.slice(s, e) + b + v.slice(e); ta.focus(); ta.setSelectionRange(s + a.length, e + a.length); ta.dispatchEvent(new Event('input')); };
  const linePrefix = (p) => { const s = ta.selectionStart, v = ta.value, ls = v.lastIndexOf('\n', s - 1) + 1; ta.value = v.slice(0, ls) + p + v.slice(ls); ta.focus(); ta.setSelectionRange(s + p.length, s + p.length); ta.dispatchEvent(new Event('input')); };
  const tb = (label, ic, fn, txt) => h('button', { class: 'icon-btn sm', type: 'button', 'aria-label': label, title: label, onClick: fn }, txt || icon(ic, 16));
  const tools = h('div', { class: 'kb-tools', role: 'toolbar', 'aria-label': 'أدوات التنسيق' },
    tb('عنوان', null, () => linePrefix('## '), 'H'), tb('غامق', null, () => wrapSel('**'), 'B'), tb('مائل', null, () => wrapSel('*'), 'I'),
    tb('قائمة مهام', 'check', () => linePrefix('- [ ] ')), tb('قائمة', 'list', () => linePrefix('- ')), tb('اقتباس', null, () => linePrefix('> '), '❝'),
    tb('ربط ملاحظة', 'link', () => { wrapSel('[[', ']]'); ta.dispatchEvent(new Event('input')); }));

  /* اقتراحات [[ */
  const pop = h('div', { class: 'kb-pop', hidden: true, role: 'listbox' });
  let popItems = [], popIdx = 0, popRange = null;
  const closePop = () => { pop.hidden = true; popRange = null; };
  const choose = (title) => {
    if (!popRange) return;
    const v = ta.value, after = v.slice(popRange.end).replace(/^\]\]/, '');
    ta.value = v.slice(0, popRange.start) + `[[${title}]]` + after;
    const pos = popRange.start + title.length + 4; ta.setSelectionRange(pos, pos); closePop(); ta.focus(); ta.dispatchEvent(new Event('input'));
  };
  const drawPop = () => {
    clear(pop);
    popItems.forEach((it, k) => pop.appendChild(h('button', { class: 'kb-pop-i' + (k === popIdx ? ' on' : ''), type: 'button', role: 'option', 'aria-selected': String(k === popIdx), onMouseDown: (e) => { e.preventDefault(); choose(it.title); } },
      it.create ? icon('plus', 14) : icon('file', 14), ' ', it.create ? `إنشاء «${it.title}»` : it.title)));
    pop.hidden = !popItems.length;
  };
  const checkPop = () => {
    const c = ta.selectionStart, m = /\[\[([^\]\n]*)$/.exec(ta.value.slice(0, c));
    if (!m) return closePop();
    const q = tkey(m[1]);
    popRange = { start: c - m[0].length, end: c };
    popItems = state.notes.filter((n) => n.id !== note.id && n.title && (!q || tkey(n.title).includes(q))).slice(0, 6).map((n) => ({ title: n.title }));
    if (m[1].trim() && !byTitle(m[1])) popItems.push({ title: m[1].trim(), create: true });
    popIdx = 0; drawPop();
  };
  ta.addEventListener('input', () => { note.body = ta.value; touch(); schedule(); checkPop(); });
  ta.addEventListener('click', checkPop);
  ta.addEventListener('blur', () => setTimeout(closePop, 120));
  ta.addEventListener('keydown', (e) => {
    if (!pop.hidden && popItems.length) {
      if (e.key === 'ArrowDown') { e.preventDefault(); popIdx = (popIdx + 1) % popItems.length; drawPop(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); popIdx = (popIdx - 1 + popItems.length) % popItems.length; drawPop(); }
      else if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); choose(popItems[popIdx].title); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closePop(); }
      return;
    }
    // متابعة القوائم تلقائيًا عند Enter
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      const s = ta.selectionStart, v = ta.value, ls = v.lastIndexOf('\n', s - 1) + 1, line = v.slice(ls, s), m = /^(\s*)([-*]|\d+\.)\s(\[( |x)\]\s)?/.exec(line);
      if (m && s === ta.selectionEnd) {
        e.preventDefault();
        if (line.trim() === m[0].trim()) { ta.value = v.slice(0, ls) + v.slice(s); ta.setSelectionRange(ls, ls); }
        else { const next = m[1] + (/\d/.test(m[2]) ? (parseInt(m[2], 10) + 1) + '.' : m[2]) + ' ' + (m[3] ? '[ ] ' : ''); ta.value = v.slice(0, s) + '\n' + next + v.slice(s); ta.setSelectionRange(s + 1 + next.length, s + 1 + next.length); }
        ta.dispatchEvent(new Event('input'));
      }
    }
  });

  function showBody() {
    clear(body);
    if (mode === 'edit') body.append(tools, h('div', { class: 'kb-edit-wrap' }, ta, pop));
    else body.appendChild(note.body.trim() ? renderMd(note.body, ctx) : h('p', { class: 'muted' }, 'الملاحظة فاضية. اضغط «تحرير» وابدأ الكتابة.'));
  }

  /* الوسوم */
  const paintTags = () => {
    clear(tagBox);
    (note.tags || []).forEach((t) => tagBox.appendChild(h('span', { class: 'chip on tagchip' }, '#' + t, h('button', { class: 'x', type: 'button', 'aria-label': `حذف الوسم ${t}`, onClick: async () => { note.tags = note.tags.filter((x) => x !== t); await commit(); paintTags(); } }, '×'))));
    const inp = input({ class: 'input tag-in', placeholder: '+ وسم', 'aria-label': 'إضافة وسم', maxlength: 30 });
    const add = async () => { const v = inp.value.trim().replace(/^#/, '').replace(/\s+/g, '_'); if (!v) return; if (!(note.tags || []).includes(v)) note.tags = [...(note.tags || []), v]; await commit(); paintTags(); setTimeout(() => tagBox.querySelector('.tag-in')?.focus()); };
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ',' || e.key === '،') { e.preventDefault(); add(); } });
    inp.addEventListener('blur', add);
    tagBox.appendChild(inp);
  };

  /* الجانب: Backlinks + روابط خارجة + مشروع */
  function rebuildSide() {
    clear(side);
    const back = backlinks(note), out = linksOf(note);
    side.appendChild(h('div', null, h('h3', { class: 'kb-h' }, icon('link', 16), ` مذكورة في (${num(back.length)})`),
      back.length ? h('div', { class: 'stack-sm' }, back.map((b) => h('button', { class: 'kb-ref', type: 'button', onClick: () => openNote(b.id) }, (b.emoji ? b.emoji + ' ' : '') + (b.title || 'بدون عنوان'))))
        : h('p', { class: 'muted small' }, note.title ? 'لا أحد بيشاور على الملاحظة دي لسه. اكتب [[' + note.title + ']] في ملاحظة تانية.' : 'اكتب عنوان عشان الملاحظات التانية تقدر تشاور عليها.')));
    if (out.length) side.appendChild(h('div', null, h('h3', { class: 'kb-h' }, icon('arrow', 16), ` بتشاور على (${num(out.length)})`),
      h('div', { class: 'stack-sm' }, out.map((t) => { const hit = byTitle(t); return h('button', { class: 'kb-ref' + (hit ? '' : ' missing'), type: 'button', onClick: () => openByTitle(t) }, hit ? t : `${t} (إنشاء)`); }))));
  }

  const proj = select([['', 'بدون مشروع'], ...state.projects.filter((p) => p.status !== 'dropped').map((p) => [p.id, `${p.emoji || '📁'} ${p.name}`])], { value: note.projectId || '', 'aria-label': 'ربط بمشروع' });
  proj.addEventListener('change', async () => { note.projectId = proj.value; await commit(); });

  const modeBtn = h('button', { class: 'btn btn-sm', type: 'button', onClick: async () => { await commit(); ui.mode = mode === 'edit' ? 'read' : 'edit'; emit(); } }, icon(mode === 'edit' ? 'eye' : 'edit', 16), mode === 'edit' ? 'قراءة' : 'تحرير');
  const head = h('div', { class: 'kb-head' },
    h('button', { class: 'icon-btn kb-back', type: 'button', 'aria-label': 'رجوع للقائمة', onClick: back }, icon('chevl', 18)),
    h('div', { class: 'grow' }, title),
    modeBtn,
    h('button', { class: 'icon-btn' + (note.pinned ? ' on' : ''), type: 'button', 'aria-pressed': String(!!note.pinned), 'aria-label': 'تثبيت', title: 'تثبيت', onClick: async () => { note.pinned = !note.pinned; await commit(); emit(); } }, icon('star', 18)),
    h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'تصدير Markdown', title: 'تصدير .md', onClick: () => download(`${(note.title || 'note').replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'note'}.md`, `# ${note.title}\n\n${note.body}\n`, 'text/markdown') }, icon('download', 18)),
    h('button', { class: 'icon-btn danger', type: 'button', 'aria-label': 'حذف الملاحظة', title: 'حذف', onClick: async () => { await commit(); const it = await remove('notes', note.id, { silent: true }); ui.sel = null; emit(); undoToast('اتحذفت الملاحظة', async () => { await save('notes', it, { silent: true }); ui.sel = it.id; emit(); }); } }, icon('trash', 18)));

  paintTags(); showBody(); rebuildSide();
  pane.append(head, h('div', { class: 'kb-meta' }, tagBox, h('div', { class: 'row', style: { gap: '8px' } }, proj, h('span', { class: 'muted small' }, `آخر تعديل ${fmtDate(note.updatedAt)} · ${num(note.body.trim() ? note.body.trim().split(/\s+/).length : 0)} كلمة`))),
    h('div', { class: 'kb-grid' }, body, side));
  if (mode === 'edit' && !note.body) setTimeout(() => (note.title ? ta : title).focus());
  return pane;
}

export function render(view) {
  if (flushFn) { const f = flushFn; flushFn = null; f(); }
  if (ui.sel && !find('notes', ui.sel)) ui.sel = null;
  const root = h('div', { class: 'kb' + (ui.sel ? ' has-sel' : '') });
  const pick = (id) => { ui.sel = id; ui.mode = null; emit(); };

  view.appendChild(pageHead('الملاحظات', 'قاعدة معرفتك: اكتب، اربط بـ [[ ]]، وارجع بالبحث والوسوم.',
    h('button', { class: 'btn', type: 'button', onClick: openDaily }, icon('calendar', 18), 'يوميات اليوم'),
    h('button', { class: 'btn', type: 'button', onClick: templateDrawer }, icon('layout', 18), 'من قالب'),
    h('button', { class: 'btn btn-primary', type: 'button', onClick: async () => { await newNoteFrom(); ui.mode = 'edit'; emit(); } }, icon('plus', 18), 'ملاحظة جديدة')));

  const list = listPane(pick);
  root.appendChild(list.el);
  const n = ui.sel && find('notes', ui.sel);
  root.appendChild(n ? editorPane(n, list, () => { ui.sel = null; emit(); })
    : h('section', { class: 'kb-editor card kb-empty' }, emptyState(state.notes.length ? 'اختار ملاحظة' : 'ابدأ أول ملاحظة', state.notes.length ? 'أو اعمل واحدة جديدة من فوق.' : 'اكتب أي حاجة تحب ترجعلها. واربطها بملاحظات تانية بـ [[ ]].', null, 'file')));
  view.appendChild(root);
}
