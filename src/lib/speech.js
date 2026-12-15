import { toLatin } from './translit.js';
import { isNative } from './native.js';
import { TextToSpeech } from '@capacitor-community/text-to-speech';

// В приложении (Android WebView) Web Speech API нет — говорим через системный синтез речи Android.
let nativeLang = null; // 'sr-RS' | 'hr-HR' | 'bs-BA' | '' (нет подходящего голоса)
if (isNative()) {
  TextToSpeech.getSupportedLanguages().then(({ languages }) => {
    const l = (languages || []).map((x) => String(x));
    nativeLang = l.find((x) => /^sr/i.test(x)) || l.find((x) => /^(hr|bs)/i.test(x)) || '';
  }).catch(() => { nativeLang = ''; });
}
const nClean = (t) => t.replace(/\[\[|\]\]/g, '').replace(/[„”“]/g, '').replace(/\u0301/g, '');
function nativeSay(text, rate) {
  const lang = nativeLang || 'sr-RS';
  const body = /^sr/i.test(lang) ? nClean(text) : toLatin(nClean(text));
  return TextToSpeech.speak({ text: body, lang: /^sr/i.test(lang) ? 'sr-RS' : lang, rate: rate * 1.05, pitch: 1, volume: 1, category: 'playback' }).catch(() => {});
}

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
  if (isNative()) return nativeLang === null || /^sr/i.test(nativeLang) ? 'sr' : nativeLang ? 'near' : 'fallback';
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
  if (isNative()) { if (text) TextToSpeech.stop().catch(() => {}).then(() => nativeSay(text, rate)); return; }
  if (!supported() || !text) return;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utter(text, null, rate));
}

/** Озвучить по очереди; onLine(i) — какая строка звучит, -1 — конец */
export function speakQueue(texts, onLine, rate = 0.9) {
  if (isNative()) {
    let stopped = false;
    (async () => {
      await TextToSpeech.stop().catch(() => {});
      for (let i = 0; i < texts.length && !stopped; i++) {
        onLine(i);
        await nativeSay(texts[i], rate);
        await new Promise((r) => setTimeout(r, 300));
      }
      if (!stopped) onLine(-1);
    })();
    return () => { stopped = true; TextToSpeech.stop().catch(() => {}); onLine(-1); };
  }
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
