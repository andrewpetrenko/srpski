// «Мой блокнот»: свои слова. Нормализация, разбор текста с фото, поиск перевода.
import { normalize, strip } from './check.js';
import { SIGN_WORDS } from '../data/signs.js';
import { GOOSE_NOTES } from '../data/goose.js';

export const MY_LESSON = 'my';
export const keyMy = (w) => `w:${MY_LESSON}:${w.id}`;

export const TAGS = [
  { id: 'sign', label: 'Вывеска', emoji: '🪧' },
  { id: 'shop', label: 'Магазин', emoji: '🛒' },
  { id: 'talk', label: 'Разговор', emoji: '💬' },
  { id: 'chat', label: 'Чат', emoji: '📱' },
  { id: 'docs', label: 'Документы', emoji: '📄' },
  { id: 'work', label: 'Работа', emoji: '💼' },
  { id: 'other', label: 'Другое', emoji: '✏️' },
];
export const tagOf = (id) => TAGS.find((t) => t.id === id) || TAGS[TAGS.length - 1];

// ---------- латиница → кириллица ----------
const L2C = {
  a: 'а', b: 'б', v: 'в', g: 'г', d: 'д', đ: 'ђ', e: 'е', ž: 'ж', z: 'з', i: 'и', j: 'ј', k: 'к', l: 'л',
  m: 'м', n: 'н', o: 'о', p: 'п', r: 'р', s: 'с', t: 'т', ć: 'ћ', u: 'у', f: 'ф', h: 'х', c: 'ц', č: 'ч', š: 'ш',
};
const DIGRAPH = { lj: 'љ', nj: 'њ', dž: 'џ' };

/** Гаевица → кириллица. Кириллица и прочие символы остаются как есть. */
export function toCyr(s) {
  if (!s) return '';
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    const lo = ch.toLowerCase();
    const up = ch !== lo;
    const pair = (lo + (s[i + 1] || '')).toLowerCase();
    if (DIGRAPH[pair]) { out += up ? DIGRAPH[pair].toUpperCase() : DIGRAPH[pair]; i++; continue; }
    const c = L2C[lo];
    out += c === undefined ? ch : up ? c.toUpperCase() : c;
  }
  return out;
}

const NOT_SERBIAN = /[ыэъьяюёйщіїєqwxy]/i; // таких букв в сербском нет: шум распознавания или чужой язык
const LETTERS = /[\p{L}]+/gu;

/** Текст с фото → список слов (кириллицей, нижний регистр, без повторов) */
export function tokenize(text) {
  const raw = (text || '').match(LETTERS) || [];
  const out = [];
  const seen = new Set();
  for (const t of raw) {
    if (t.length < 2 || NOT_SERBIAN.test(t)) continue;
    const w = toCyr(t).toLowerCase();
    if (/[a-z]/i.test(w)) continue; // остались чужие буквы
    if (seen.has(w)) continue;
    seen.add(w);
    out.push(w);
  }
  return out;
}

// ---------- словарь для подстановки перевода ----------
export const keyOf = (s) => strip(normalize(s));
const ENDINGS = ['ama', 'ima', 'oga', 'ome', 'om', 'og', 'oj', 'em', 'im', 'ih', 'ov', 'ev', 'a', 'e', 'i', 'o', 'u'];
const stem = (k) => {
  if (k.includes(' ')) return k;
  for (const e of ENDINGS) if (k.length - e.length >= 3 && k.endsWith(e)) return k.slice(0, -e.length);
  return k;
};

export function buildDict(lessons) {
  const exact = new Map();
  const stems = new Map();
  const add = (sr, ru, src) => {
    if (!sr || !ru) return;
    for (const part of sr.split(' / ')) {
      const k = keyOf(part);
      if (!k) continue;
      const v = { sr: part.trim(), ru, src };
      if (!exact.has(k)) exact.set(k, v);
      const st = stem(k);
      if (!stems.has(st)) stems.set(st, v);
    }
  };
  for (const l of lessons) for (const w of l.vocab || []) if (w.id) add(w.sr, w.ru, `урок ${l.number}`);
  for (const n of GOOSE_NOTES) if (n.type === 'word') add(n.sr, n.ru, 'Гуле');
  for (const [sr, ru] of SIGN_WORDS) add(sr, ru, 'вывески');
  return { exact, stems };
}

/** Перевод слова: точное совпадение или та же основа (другой падеж/форма) */
export function lookup(dict, word) {
  const k = keyOf(toCyr(word));
  if (!k) return null;
  const e = dict.exact.get(k);
  if (e) return { ...e, exact: true };
  const s = dict.stems.get(stem(k));
  return s ? { ...s, exact: false } : null;
}

/** Слова + известные словосочетания из словаря («радно време») */
export function chipsFromText(text, dict) {
  const words = tokenize(text);
  const seq = ((text || '').match(LETTERS) || []).map((t) => toCyr(t).toLowerCase());
  const phrases = [];
  for (let i = 0; i < seq.length - 1; i++) {
    const p = `${seq[i]} ${seq[i + 1]}`;
    if (dict.exact.has(keyOf(p)) && !phrases.includes(p)) phrases.push(p);
  }
  return [...phrases, ...words];
}

/** Виртуальный «урок» из своих слов — чтобы повторение работало теми же заданиями */
export function myLesson(myWords, lessons) {
  const mine = (myWords || []).filter((w) => w.ru).map((w) => ({ id: w.id, sr: w.sr, ru: w.ru }));
  // для вариантов ответа добавляем слова из уроков (если своих мало)
  const borrowed = lessons.flatMap((l) => l.vocab.filter((w) => w.id && !w.sr.includes(' / ')))
    .slice(0, 60).map((w, i) => ({ id: `_b${i}`, sr: w.sr, ru: w.ru }));
  return { id: MY_LESSON, number: 0, title: 'Мои слова', vocab: [...mine, ...borrowed], dialogs: [], practice: [], grammar: [] };
}

export const newId = () => `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
