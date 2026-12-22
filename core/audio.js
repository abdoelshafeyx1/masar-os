// Web Audio API: Brown Noise مولَّد برمجياً + نغمة انتهاء هادئة (بدون أي ملفات صوت)
let ctx = null, src = null, gain = null;

function context() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx ??= new AC();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function brownBuffer(c, seconds = 12) {
  const len = c.sampleRate * seconds;
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.02 * white) / 1.02;
    d[i] = last * 3.5;
  }
  // تمويه نقطة التكرار: يتلاشى الطرفان حتى لا يُسمع "نقر" عند إعادة الحلقة
  const fade = Math.floor(c.sampleRate * 0.3);
  for (let i = 0; i < fade; i++) { const k = i / fade; d[i] *= k; d[len - 1 - i] *= k; }
  return buf;
}

export function startNoise(volume = 0.5) {
  const c = context();
  if (!c || src) return !!src;
  src = c.createBufferSource();
  src.buffer = brownBuffer(c);
  src.loop = true;
  gain = c.createGain();
  gain.gain.value = 0;
  src.connect(gain).connect(c.destination);
  src.start();
  gain.gain.linearRampToValueAtTime(Math.max(0, Math.min(1, volume)) * 0.6, c.currentTime + 1.2);
  return true;
}

export function setVolume(volume) {
  if (gain && ctx) gain.gain.setTargetAtTime(Math.max(0, Math.min(1, volume)) * 0.6, ctx.currentTime, 0.1);
}

export function stopNoise() {
  if (!src || !ctx) return;
  const s = src, g = gain;
  src = gain = null;
  g.gain.cancelScheduledValues(ctx.currentTime);
  g.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
  setTimeout(() => { try { s.stop(); s.disconnect(); g.disconnect(); } catch { /* already stopped */ } }, 900);
}

export const isNoiseOn = () => !!src;

// نغمتان ناعمتان متتاليتان
export function chime() {
  const c = context();
  if (!c) return;
  [[528, 0], [660, 0.28], [792, 0.56]].forEach(([f, t]) => {
    const o = c.createOscillator(), g = c.createGain();
    o.type = 'sine';
    o.frequency.value = f;
    const at = c.currentTime + t;
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(0.18, at + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 1.6);
    o.connect(g).connect(c.destination);
    o.start(at);
    o.stop(at + 1.7);
  });
}
