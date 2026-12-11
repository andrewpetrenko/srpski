// Звуки (синтез Web Audio, без файлов), вибрация и конфетти.
let enabled = true;
let ctx = null;
export const setSound = (v) => { enabled = v; };

function ac() {
  try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); return ctx; } catch { return null; }
}

function tone(freq, start, dur, { type = 'sine', gain = 0.12 } = {}) {
  const c = ac(); if (!c) return;
  const t = c.currentTime + start;
  const o = c.createOscillator(); const g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t); o.stop(t + dur + 0.05);
}

// «Га-га!» — короткий гусиный гогот: два всхлипа с падающим тоном, через фильтр, чтобы звучало «в нос»
function honk(start) {
  const c = ac(); if (!c) return;
  const t = c.currentTime + start;
  const o = c.createOscillator(); const f = c.createBiquadFilter(); const g = c.createGain();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(520, t); o.frequency.exponentialRampToValueAtTime(330, t + 0.16);
  f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = 2.5;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
  o.connect(f).connect(g).connect(c.destination);
  o.start(t); o.stop(t + 0.22);
}

// плавный «вжух» по частоте
function slide(f1, f2, start, dur, { type = 'sine', gain = 0.12 } = {}) {
  const c = ac(); if (!c) return;
  const t = c.currentTime + start;
  const o = c.createOscillator(); const g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + 0.05);
}
// шум для «апчхи»
function hiss(start, dur, gain = 0.2, freq = 3000) {
  const c = ac(); if (!c) return;
  const t = c.currentTime + start;
  const buf = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate);
  const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource(); src.buffer = buf;
  const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.8;
  const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(c.destination); src.start(t); src.stop(t + dur + 0.02);
}

const vibrate = (p) => { try { navigator.vibrate?.(p); } catch { /* */ } };

export const sfx = {
  // верный ответ: с каждым ответом подряд — чуть выше по тону (до октавы), ощущение разгона
  correct(combo = 1) {
    if (!enabled) return;
    const k = Math.pow(2, Math.min(Math.max(combo - 1, 0), 12) / 12);
    tone(784 * k, 0, 0.12, { type: 'triangle' }); tone(1175 * k, 0.09, 0.22, { type: 'triangle' }); vibrate(combo >= 5 ? 30 : 20);
  },
  // рубеж серии (5, 10, 15…): короткое арпеджио
  combo(n) {
    if (!enabled) return;
    const base = n >= 10 ? 659 : 523;
    [1, 1.26, 1.5, 2].forEach((m, i) => tone(base * m, 0.18 + i * 0.07, 0.18, { type: 'triangle', gain: 0.09 }));
    vibrate(n >= 10 ? [25, 50, 25, 50, 40] : [25, 50, 35]);
  },
  tick() { if (!enabled) return; tone(1320, 0, 0.03, { type: 'triangle', gain: 0.035 }); },
  wrong() { if (!enabled) return; tone(233, 0, 0.18, { type: 'sawtooth', gain: 0.05 }); tone(185, 0.12, 0.25, { type: 'sawtooth', gain: 0.05 }); vibrate([30, 40, 30]); },
  tap() { if (!enabled) return; tone(520, 0, 0.05, { type: 'triangle', gain: 0.06 }); },
  match() { if (!enabled) return; tone(988, 0, 0.1, { type: 'triangle', gain: 0.08 }); },
  honk() { if (!enabled) return; honk(0); honk(0.2); vibrate(15); },
  boing() { if (!enabled) return; slide(260, 900, 0, 0.22, { type: 'sine', gain: 0.14 }); slide(900, 420, 0.2, 0.25, { type: 'sine', gain: 0.08 }); vibrate(12); },
  whoosh() { if (!enabled) return; slide(380, 1400, 0, 0.3, { type: 'triangle', gain: 0.07 }); slide(1400, 500, 0.45, 0.25, { type: 'triangle', gain: 0.06 }); tone(660, 0.8, 0.08, { type: 'triangle', gain: 0.08 }); },
  sneeze() { if (!enabled) return; slide(500, 900, 0, 0.25, { type: 'sine', gain: 0.06 }); hiss(0.32, 0.22, 0.25, 2600); vibrate([0, 320, 25]); },
  done() { if (!enabled) return; [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.3, { type: 'triangle', gain: 0.1 })); vibrate([20, 60, 20]); },
};

/** Конфетти на canvas поверх экрана */
export function confetti(durationMs = 2600, { count = 140, y = 0.35 } = {}) {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const cv = document.createElement('canvas');
  Object.assign(cv.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: 60 });
  document.body.appendChild(cv);
  const dpr = window.devicePixelRatio || 1;
  const W = (cv.width = innerWidth * dpr), H = (cv.height = innerHeight * dpr);
  const g = cv.getContext('2d');
  const colors = ['#2D6CDF', '#E0A526', '#4E8A5B', '#C8553D', '#2D6CDF', '#E0A526', '#22C3E6'];
  const parts = Array.from({ length: count }, () => ({
    x: W / 2 + (Math.random() - 0.5) * W * 0.3, y: H * y,
    vx: (Math.random() - 0.5) * 18 * dpr, vy: (-Math.random() * 16 - 6) * dpr,
    w: (6 + Math.random() * 6) * dpr, h: (8 + Math.random() * 8) * dpr,
    r: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.3, c: colors[Math.floor(Math.random() * colors.length)],
  }));
  const t0 = performance.now();
  const step = (t) => {
    const k = (t - t0) / durationMs;
    g.clearRect(0, 0, W, H);
    for (const p of parts) {
      p.vy += 0.45 * dpr; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.r += p.vr;
      g.save(); g.globalAlpha = Math.max(0, 1 - k * 0.9); g.translate(p.x, p.y); g.rotate(p.r);
      g.fillStyle = p.c; g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); g.restore();
    }
    if (k < 1) requestAnimationFrame(step); else cv.remove();
  };
  requestAnimationFrame(step);
}
