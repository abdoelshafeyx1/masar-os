// استوديو التركيز: عزل كامل + مؤقت دائري يبدأ بدقيقتين + Brown Noise + تحديث ملاحظة الاستئناف
import { h, icon, pageHead, field, textarea, select, clear } from '../core/ui.js';
import { state, save, savePrefs, find } from '../core/state.js';
import * as audio from '../core/audio.js';
import { Sky } from '../core/sky.js';
import { full } from '../core/fx.js';
import { num, isToday, startOfDay, DAY } from '../core/domain.js';

let ov = null;                 // حالة الجلسة المفتوحة
let chosen = 2;                // المدة المختارة في شاشة الإعداد

const fmt = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
const R = 120, C = 2 * Math.PI * R;

function ringSvg() {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 260 260');
  const mk = (cls) => { const c = document.createElementNS(NS, 'circle'); c.setAttribute('cx', 130); c.setAttribute('cy', 130); c.setAttribute('r', R); c.setAttribute('class', cls); return c; };
  const bg = mk('ring-bg'), fg = mk('ring-fg');
  fg.setAttribute('stroke-dasharray', C); fg.setAttribute('stroke-dashoffset', 0);
  svg.append(bg, fg);
  return { svg, fg };
}

export function startFocus({ projectId = null, subjectId = null, minutes = 2, noise } = {}) {
  if (ov) return;
  const prefs = state.prefs;
  const useNoise = noise ?? prefs.brownOn;
  const proj = projectId ? find('projects', projectId) : null;
  const subj = subjectId ? find('subjects', subjectId) : null;
  const s = { total: minutes * 60000, left: minutes * 60000, last: performance.now(), paused: false, ended: false, banked: 0, wake: null, timer: 0, oldTitle: document.title };
  ov = s;

  const { svg, fg } = ringSvg();
  const time = h('div', { class: 'ring-time', 'aria-live': 'off' }, fmt(s.left));
  const hint = h('p', { class: 'muted', style: { minHeight: '1.7em' } }, minutes <= 2 ? 'دقيقتين بس. ابدأ ولو بأصغر خطوة.' : 'مهمة واحدة. لا شيء غيرها.');
  const pauseBtn = h('button', { class: 'btn', type: 'button', onClick: () => togglePause() }, icon('pause', 18), 'إيقاف مؤقت');
  const noiseBtn = h('button', { class: 'btn', type: 'button', 'aria-pressed': 'false', onClick: () => toggleNoise() }, icon('volume', 18), 'ضوضاء بنية');
  const stage = h('div', { class: 'focus-center' },
    proj || subj ? h('p', { class: 'focus-proj' }, subj ? `${subj.emoji || '📚'} ${subj.name}` : proj.name) : h('p', { class: 'focus-proj' }, 'جلسة تركيز'),
    h('div', { class: 'ring-wrap', role: 'timer' }, svg, time),
    hint,
    h('div', { class: 'row', style: { justifyContent: 'center', marginTop: 'var(--s2)' } }, pauseBtn, noiseBtn));
  // الشروق مربوط بالجلسة: تبدأ قبل الفجر وتنتهي والشمس طالعة
  const sky = new Sky({ hour: 4.3, crest: 0.8 });
  sky.setProgress(0.02);
  const el = h('div', { class: 'focus-ov', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'وضع التركيز' },
    h('button', { class: 'btn btn-sm focus-x', type: 'button', onClick: () => finish(false) }, icon('x', 16), 'إنهاء'),
    stage);
  el.prepend(sky.canvas);
  document.body.append(el);
  document.body.classList.add('no-scroll');

  const paintNoise = () => { const on = audio.isNoiseOn(); noiseBtn.setAttribute('aria-pressed', String(on)); clear(noiseBtn); noiseBtn.append(icon(on ? 'volume' : 'mute', 18), on ? 'الضوضاء شغّالة' : 'الضوضاء موقوفة'); };
  function toggleNoise() { if (audio.isNoiseOn()) audio.stopNoise(); else audio.startNoise(prefs.brownVol); setTimeout(paintNoise, 0); }
  if (useNoise) audio.startNoise(prefs.brownVol);
  setTimeout(paintNoise, 0);

  function togglePause() {
    s.paused = !s.paused;
    s.last = performance.now();
    clear(pauseBtn);
    pauseBtn.append(icon(s.paused ? 'play' : 'pause', 18), s.paused ? 'استئناف' : 'إيقاف مؤقت');
  }

  function paint() {
    time.textContent = fmt(s.left);
    fg.setAttribute('stroke-dashoffset', String(C * (1 - s.left / s.total)));
    document.title = `${fmt(s.left)} · تركيز`;
    const k = 1 - s.left / s.total;
    sky.hour = 4.3 + k * 1.95; sky.setProgress(0.02 + k * 0.98); if (!full()) sky.draw(0);
  }
  function tick() {
    const now = performance.now();
    if (!s.paused && !s.ended) s.left -= now - s.last;
    s.last = now;
    if (s.left <= 0 && !s.ended) { s.left = 0; paint(); finish(true); return; }
    paint();
  }
  s.timer = setInterval(tick, 250);
  const onVis = () => tick();
  document.addEventListener('visibilitychange', onVis);
  const onKey = (e) => { if (e.key === 'Escape' && !s.ended) { e.preventDefault(); finish(false); } };
  document.addEventListener('keydown', onKey);
  try { navigator.wakeLock?.request('screen').then((w) => (s.wake = w)).catch(() => {}); } catch { /* غير مدعوم */ }
  pauseBtn.focus();
  paint();

  function elapsedMs() { return s.total - s.left; }

  async function finish(auto) {
    if (s.ended) return;
    s.ended = true;
    clearInterval(s.timer);
    audio.stopNoise();
    if (auto) audio.chime();
    const ms = elapsedMs();
    const mins = Math.round((ms / 60000) * 10) / 10;
    if (ms >= 30000) await save('sessions', { projectId: proj?.id || null, subjectId: subj?.id || null, minutes: mins, at: Date.now() }, { silent: true });
    showEnd(auto, mins);
  }

  function showEnd(auto, mins) {
    const ld = textarea({ rows: 2, value: proj?.lastDone || '', placeholder: 'ما الذي أنجزته؟', maxlength: 240 });
    const nx = textarea({ rows: 2, value: proj?.nextStep || '', placeholder: 'أصغر خطوة تبدأ بيها المرة الجاية', maxlength: 240 });
    const leave = async () => {
      if (proj) {
        proj.lastDone = ld.value.trim(); proj.nextStep = nx.value.trim();
        await save('projects', proj, { silent: true });
      }
      close();
    };
    const more = (m) => h('button', { class: 'btn btn-primary', type: 'button', onClick: () => extend(m) }, icon('play', 18), `كمّل ${num(m)} دقيقة`);
    clear(el);
    if (auto) for (let i = 0; i < 6; i++) sky.meteor(i * 0.25);
    el.append(sky.canvas, h('div', { class: 'focus-end stack' },
      h('h1', null, auto ? 'خلصت. برافو.' : 'وقفت الجلسة'),
      h('p', { class: 'muted' }, mins > 0 ? `ركّزت ${num(mins)} دقيقة${proj ? ` على «${proj.name}»` : ''}.` : 'مفيش مشكلة. البداية الصغيرة بتفرق.'),
      proj ? h('div', { class: 'stack-sm' }, field('حدّث ملاحظة الاستئناف: آخر ما أنجزته', ld), field('الخطوة القادمة', nx)) : null,
      h('div', { class: 'row' },
        auto && s.total <= 120000 ? more(13) : auto ? more(10) : null,
        h('button', { class: 'btn', type: 'button', onClick: leave }, icon('check', 18), proj ? 'حفظ وخروج' : 'خروج'))));
    el.querySelector('button.btn:last-child')?.focus();
  }

  function extend(m) {
    if (proj) { proj.lastDone = el.querySelector('textarea')?.value.trim() || proj.lastDone; save('projects', proj, { silent: true }); }
    clear(el);
    s.total = m * 60000; s.left = s.total; s.last = performance.now(); s.ended = false; s.paused = false;
    hint.textContent = 'كمّل بنفس الهدوء.';
    el.append(sky.canvas, h('button', { class: 'btn btn-sm focus-x', type: 'button', onClick: () => finish(false) }, icon('x', 16), 'إنهاء'), stage);
    clear(pauseBtn); pauseBtn.append(icon('pause', 18), 'إيقاف مؤقت');
    if (prefs.brownOn) audio.startNoise(prefs.brownVol);
    setTimeout(paintNoise, 0);
    s.timer = setInterval(tick, 250);
    sky.kick();
    paint();
  }

  function close() {
    clearInterval(s.timer);
    audio.stopNoise();
    document.removeEventListener('visibilitychange', onVis);
    document.removeEventListener('keydown', onKey);
    try { s.wake?.release?.(); } catch { /* ignore */ }
    document.title = s.oldTitle;
    document.body.classList.remove('no-scroll');
    sky.destroy();
    el.remove();
    ov = null;
    import('../core/state.js').then((m) => m.emit());
  }
}

/* ---------- شاشة الإعداد ---------- */
export function render(view) {
  const prefs = state.prefs;
  const active = state.projects.find((p) => p.status === 'active');
  const projSel = select([['', '— بدون مشروع —'], ...state.projects.filter((p) => p.status === 'active' || p.status === 'waiting').map((p) => [p.id, p.name])], { value: active?.id || '' });
  const noise = h('input', { type: 'checkbox', checked: !!prefs.brownOn });
  const vol = h('input', { type: 'range', min: 0, max: 100, value: Math.round(prefs.brownVol * 100), 'aria-label': 'مستوى الصوت' });
  noise.addEventListener('change', () => savePrefs({ brownOn: noise.checked }, { silent: true }));
  vol.addEventListener('input', () => { prefs.brownVol = vol.value / 100; audio.setVolume(prefs.brownVol); });
  vol.addEventListener('change', () => savePrefs({ brownVol: vol.value / 100 }, { silent: true }));

  const chips = h('div', { class: 'chips', role: 'group', 'aria-label': 'المدة' });
  const paintChips = () => { clear(chips); [2, 15, 25].forEach((m) => chips.appendChild(h('button', { class: 'chip', type: 'button', 'aria-pressed': String(chosen === m), onClick: () => { chosen = m; paintChips(); } }, `${num(m)} دقيقة`))); };
  paintChips();

  const today = state.sessions.filter((s) => isToday(s.at));
  const week = state.sessions.filter((s) => s.at >= startOfDay() - 6 * DAY);
  const sum = (a) => Math.round(a.reduce((x, s) => x + (s.minutes || 0), 0));

  view.appendChild(pageHead('استوديو التركيز', 'ابدأ بدقيقتين. البداية هي الجزء الأصعب.'));
  view.appendChild(h('div', { class: 'card stack' },
    h('div', { class: 'stack-sm' }, h('span', { class: 'field-label' }, 'المدة'), chips),
    field('على أي مشروع؟', projSel),
    h('div', { class: 'stack-sm' },
      h('label', { class: 'check-line' }, noise, h('span', null, 'شغّل ضوضاء بنية (Brown Noise) تغطي المشتتات')),
      h('label', { class: 'field' }, h('span', { class: 'field-label' }, 'مستوى الصوت'), vol)),
    h('button', { class: 'btn btn-primary btn-lg btn-block', type: 'button', onClick: () => startFocus({ projectId: projSel.value || null, minutes: chosen, noise: noise.checked }) }, icon('play', 20), `ابدأ ${num(chosen)} دقيقة`)));

  view.appendChild(h('div', { class: 'stat-grid', style: { marginTop: 'var(--s2)' } },
    h('div', { class: 'stat good' }, h('div', { class: 'stat-l' }, 'تركيز اليوم'), h('div', { class: 'stat-v num' }, `${num(sum(today))} د`)),
    h('div', { class: 'stat' }, h('div', { class: 'stat-l' }, 'آخر ٧ أيام'), h('div', { class: 'stat-v num' }, `${num(sum(week))} د`)),
    h('div', { class: 'stat' }, h('div', { class: 'stat-l' }, 'عدد الجلسات'), h('div', { class: 'stat-v num' }, num(state.sessions.length)))));

  const recent = [...state.sessions].sort((a, b) => b.at - a.at).slice(0, 6);
  if (recent.length) {
    view.appendChild(h('div', { class: 'card', style: { marginTop: 'var(--s2)' } }, h('h3', { style: { marginBottom: 'var(--s1)' } }, 'آخر الجلسات'),
      recent.map((s) => h('div', { class: 'list-row' }, h('span', { class: 'grow' }, find('projects', s.projectId)?.name || 'بدون مشروع'),
        h('span', { class: 'muted small num' }, new Intl.DateTimeFormat('ar-EG', { weekday: 'long', hour: 'numeric', minute: '2-digit' }).format(s.at)),
        h('span', { class: 'badge num' }, `${num(s.minutes)} د`)))));
  }
}
