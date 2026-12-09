import { toLatin } from './translit.js';

const supported = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

function pickVoice() {
  if (!supported()) return null;
  const vs = window.speechSynthesis.getVoices();
  return (
    vs.find((v) => /^sr/i.test(v.lang)) ||
    vs.find((v) => /^(hr|bs|sh|cnr)/i.test(v.lang)) ||
    null
  );
}

export function voiceStatus() {
  if (!supported()) return 'none';
  const v = pickVoice();
  if (!v) return 'fallback';
  return /^sr/i.test(v.lang) ? 'sr' : 'near';
}

if (supported()) window.speechSynthesis.onvoiceschanged = () => {};

const clean = (t) => t.replace(/\[\[|\]\]/g, '').replace(/[„”“]/g, '').replace(/\u0301/g, '');

function utter(text, onend, rate = 0.9) {
  const v = pickVoice();
  const body = v && !/^sr/i.test(v.lang) ? toLatin(clean(text)) : clean(text);
  const u = new SpeechSynthesisUtterance(body);
  u.lang = v ? v.lang : 'sr-RS';
  if (v) u.voice = v;
  u.rate = rate;
  if (onend) { u.onend = onend; u.onerror = onend; }
  return u;
}

export function speak(text, rate = 0.9) {
  if (!supported() || !text) return;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utter(text, null, rate));
}

/** Озвучить по очереди; onLine(i) — какая строка звучит, -1 — конец */
export function speakQueue(texts, onLine, rate = 0.9) {
  if (!supported()) return () => {};
  window.speechSynthesis.cancel();
  let stopped = false;
  const next = (i) => {
    if (stopped) return;
    if (i >= texts.length) { onLine(-1); return; }
    onLine(i);
    window.speechSynthesis.speak(utter(texts[i], () => setTimeout(() => next(i + 1), 300), rate));
  };
  next(0);
  return () => { stopped = true; window.speechSynthesis.cancel(); onLine(-1); };
}
