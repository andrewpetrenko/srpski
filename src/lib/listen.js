// Распознавание речи через Web Speech API (Chrome на Android отправляет звук в сервис Google).
// Проверяем не звуки, а слова: какие слова фразы удалось разобрать.
import { normalize, strip, segments } from './check.js';

const Rec = () => (typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null);
export const canListen = () => !!Rec() && (typeof window === 'undefined' || window.isSecureContext !== false);

/**
 * Слушать одну фразу. Возвращает функцию остановки.
 * onPartial(text) — промежуточный текст; onDone(alternatives[]) — варианты; onError(code).
 */
export function listen({ onPartial, onDone, onError, lang = 'sr-RS' }) {
  const R = Rec();
  if (!R) { onError?.('unsupported'); return () => {}; }
  const r = new R();
  r.lang = lang;
  r.interimResults = true;
  r.continuous = false;
  r.maxAlternatives = 5;
  let finished = false;
  let last = [];
  r.onresult = (e) => {
    const res = e.results[e.results.length - 1];
    const alts = Array.from(res, (a) => a.transcript);
    last = alts;
    if (res.isFinal) { finished = true; onDone?.(alts); } else onPartial?.(alts[0] || '');
  };
  r.onerror = (e) => { if (!finished) { finished = true; onError?.(e.error || 'error'); } };
  r.onend = () => { if (!finished) { finished = true; last.length ? onDone?.(last) : onError?.('no-speech'); } };
  try { r.start(); } catch { onError?.('busy'); }
  return () => { try { r.stop(); } catch { /* уже остановлен */ } };
}

const lev = (a, b) => {
  const m = a.length, n = b.length;
  if (!m || !n) return m || n;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
};

/** Похожи ли слова: без диакритики совпадают или отличаются на 1 букву (для длинных слов) */
const near = (a, b) => {
  const x = strip(a), y = strip(b);
  if (x === y) return true;
  return Math.max(x.length, y.length) >= 4 && lev(x, y) <= 1;
};

/**
 * Сравнить фразу с услышанным. Возвращает { ok, score, words: [{text, word, hit}] , heard }
 * words — сегменты фразы для подсветки (как в проверке письменных ответов).
 */
export function compareSpeech(target, alternatives, pass = 0.7) {
  const segs = segments(target);
  const tw = segs.filter((s) => s.word >= 0);
  let best = null;
  for (const alt of alternatives) {
    const hw = normalize(alt).split(' ').filter(Boolean);
    const used = new Set();
    const hits = tw.map((s) => {
      const i = hw.findIndex((h, k) => !used.has(k) && near(s.n, h));
      if (i >= 0) used.add(i);
      return i >= 0;
    });
    const score = tw.length ? hits.filter(Boolean).length / tw.length : 0;
    if (!best || score > best.score) best = { score, hits, heard: alt };
  }
  if (!best) return { ok: false, score: 0, words: segs.map((s) => ({ ...s, hit: false })), heard: '' };
  let k = 0;
  const words = segs.map((s) => (s.word >= 0 ? { ...s, hit: best.hits[k++] } : s));
  return { ok: best.score >= pass, score: best.score, words, heard: best.heard };
}

export const LISTEN_ERRORS = {
  'not-allowed': 'Нет доступа к микрофону. Разреши его в настройках браузера.',
  'service-not-allowed': 'Распознавание речи недоступно в этом браузере.',
  'no-speech': 'Ничего не услышал. Попробуй ещё раз, чуть громче.',
  'audio-capture': 'Не нашёл микрофон.',
  network: 'Для распознавания нужен интернет.',
  unsupported: 'Этот браузер не умеет распознавать речь. Лучше всего работает Chrome.',
  busy: 'Микрофон занят. Попробуй ещё раз.',
  error: 'Не получилось распознать. Попробуй ещё раз.',
};
