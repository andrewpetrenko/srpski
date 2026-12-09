import { lookup, toCyr, keyOf } from './mywords.js';

// Имена героев и места — переводим одинаково во всех историях
const COMMON = {
  'ана': 'Ана (героиня)', 'марко': 'Марко (сосед)', 'милица': 'Милица (коллега)', 'милош': 'Милош (друг)', 'јелена': 'Елена (соседка)',
  'земун': 'Земун (район Белграда)', 'не': 'не; нет', 'ми': 'мне; мы', 'вас': 'вас', 'се': 'себя (возвратная частица)',
};

const LETTERS = /[\p{L}-]+/gu;
const norm = (w) => toCyr(w).toLowerCase();

/**
 * Разбивает предложение на кусочки: пробелы/знаки и слова с переводом.
 * Сначала пробует словосочетания из словаря («добро јутро», «дом здравља»), потом глоссарий истории, потом словарь.
 */
export function storySegments(sr, gloss = {}, dict) {
  const parts = [];
  let last = 0;
  for (const m of sr.matchAll(LETTERS)) {
    if (m.index > last) parts.push({ text: sr.slice(last, m.index) });
    parts.push({ text: m[0], w: norm(m[0]) });
    last = m.index + m[0].length;
  }
  if (last < sr.length) parts.push({ text: sr.slice(last) });

  const out = [];
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (!p.w) { out.push(p); continue; }
    // словосочетание из 3 или 2 слов (между словами — только пробел)
    let done = false;
    for (const n of [3, 2]) {
      const idx = [i];
      for (let k = 1; k < n; k++) {
        const sp = parts[i + 2 * k - 1], nx = parts[i + 2 * k];
        if (!sp || sp.w || sp.text !== ' ' || !nx?.w) break;
        idx.push(i + 2 * k);
      }
      if (idx.length < n) continue;
      const key = idx.map((j) => parts[j].w).join(' ');
      const hit = dict?.exact.get(keyOf(key));
      if (hit && !gloss[key]) {
        out.push({ text: parts.slice(i, idx[idx.length - 1] + 1).map((x) => x.text).join(''), word: { sr: hit.sr, ru: hit.ru, src: hit.src } });
        i = idx[idx.length - 1];
        done = true;
        break;
      }
    }
    if (done) continue;
    out.push({ text: p.text, word: wordInfo(p.w, gloss, dict) });
  }
  // знаки препинания «приклеиваем» к соседнему слову, чтобы строка не переносилась перед запятой или после кавычки
  for (let i = 0; i < out.length; i++) {
    const g = out[i];
    if (g.word) continue;
    const prev = out[i - 1], nxt = out[i + 1];
    let t = g.text;
    const lead = prev?.word ? t.match(/^[^\s]+/) : null;
    if (lead) { prev.tail = (prev.tail || '') + lead[0]; t = t.slice(lead[0].length); }
    const trail = nxt?.word ? t.match(/[^\s]+$/) : null;
    if (trail) { nxt.head = trail[0] + (nxt.head || ''); t = t.slice(0, -trail[0].length); }
    g.text = t;
  }
  return out.filter((g) => g.word || g.text);
}

export function wordInfo(w, gloss, dict) {
  if (gloss[w]) return { sr: w, ru: gloss[w] };
  if (COMMON[w]) return { sr: w, ru: COMMON[w] };
  const h = dict ? lookup(dict, w) : null;
  if (h?.exact) return { sr: h.sr, ru: h.ru, src: h.src };
  if (h) return { sr: h.sr, ru: h.ru, src: h.src, base: true };
  return { sr: w, ru: null };
}
