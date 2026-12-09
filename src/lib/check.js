import { toLatin, latinOf } from './translit.js';

// Всё, что не считается частью слова при проверке
const SEP_CHARS = '\\s.,!?;:"„“”\'’‘«»…–—\\-()/\\[\\]';
const SEP_RE = new RegExp(`[${SEP_CHARS}]+`, 'g');
const SEG_RE = new RegExp(`([^${SEP_CHARS}]+)|([${SEP_CHARS}]+)`, 'g');
const CYR_RE = /[\u0400-\u04FF]/;

const ENCLITICS = new Set(['sam', 'si', 'je', 'smo', 'ste', 'su', 'se', 'li']);

/** Слово → нижний регистр, латиница */
const normWord = (w) => toLatin(w).toLowerCase();

/** Без диакритики: č/ć→c, š→s, ž→z, đ/dj→d */
export const strip = (s) =>
  s.replace(/[čćšžđ]/g, (c) => ({ č: 'c', ć: 'c', š: 's', ž: 'z', đ: 'd' })[c]).replace(/dj/g, 'd');

export const normalize = (s) =>
  normWord(s || '').replace(SEP_RE, ' ').replace(/\s+/g, ' ').trim();

/** Разбивает строку на сегменты: слова (с индексом) и разделители — для подсветки */
export function segments(s) {
  const out = [];
  let wi = 0;
  for (const m of (s || '').matchAll(SEG_RE)) {
    if (m[1]) out.push({ text: m[1], word: wi++, n: normWord(m[1]) });
    else out.push({ text: m[2], word: -1 });
  }
  return out;
}

const words = (s) => segments(s).filter((x) => x.word >= 0);

/** LCS по словам (сравнение без диакритики). Возвращает пары индексов. */
function lcs(a, b) {
  const n = a.length, m = b.length;
  const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--)
      dp[i][j] = strip(a[i]) === strip(b[j]) ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const pairs = [];
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (strip(a[i]) === strip(b[j])) { pairs.push([i, j]); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
    else j++;
  }
  return pairs;
}

// Варианты, которые пользователь может написать вместо ожидаемой буквы
const VARIANTS = {
  č: ['č', 'ć', 'c'], ć: ['ć', 'č', 'c'], š: ['š', 's'], ž: ['ž', 'z'],
  đ: ['đ', 'dj', 'dž', 'd'], dž: ['dž', 'dz', 'dj', 'đ', 'd'],
  c: ['c', 'č', 'ć'], s: ['s', 'š'], z: ['z', 'ž'], d: ['d', 'đ'],
};

/** Посимвольное сравнение слова, отличающегося только диакритикой */
function diacriticChars(userWord, expectedRaw) {
  const chars = [];
  const issues = [];
  let p = 0;
  for (const ch of expectedRaw) {
    const lat = latinOf(ch).toLowerCase();
    const vars = VARIANTS[lat];
    if (!vars) { chars.push({ ch, bad: false }); p += lat.length; continue; }
    const got = [...vars].sort((a, b) => (a === lat ? -1 : b === lat ? 1 : b.length - a.length))
      .find((v) => userWord.startsWith(v, p));
    if (got === undefined) { chars.push({ ch, bad: true }); p += 1; continue; }
    const bad = got !== lat;
    chars.push({ ch, bad });
    if (bad) issues.push({ exp: lat, got });
    p += got.length;
  }
  return { chars, issues };
}

const LETTER_NOTES = {
  č: '{č} ({!ч}) — твёрдый звук, как русское «ч» в слове «час».',
  ć: '{ć} ({!ћ}) — мягкий звук, между «ч» и «ть».',
  š: 'Нужна {š} ({!ш}).',
  ž: 'Нужна {ž} ({!ж}).',
  đ: 'Нужна {đ} ({!ђ}) — мягкий звук между «дж» и «дь». Замена {dj} допустима только «на коленке».',
  dž: 'Нужна {dž} ({!џ}) — твёрдое «дж».',
};

function issueText({ exp, got }) {
  if ((exp === 'č' && got === 'ć') || (exp === 'ć' && got === 'č'))
    return `Перепутаны {č} и {ć}: здесь ${exp === 'ć' ? '{ć} ({!ћ}), мягкий звук' : '{č} ({!ч}), твёрдый звук'}.`;
  if (LETTER_NOTES[exp]) return LETTER_NOTES[exp];
  return `Здесь буква {${exp}} без диакритики, а не {${got}}.`;
}

export const ENCLITIC_RULE =
  'Краткие формы {сам, си, је, смо, сте, су}, а также {се} и {ли} стоят на втором месте — сразу после первого слова или группы. Предложение с них не начинается: {Ја сам студент}, {Да ли сте Ви…}, {Зовем се…}';

/**
 * Проверка ответа.
 * status: correct | diacritics | order | wrong | script | empty
 */
export function evaluate(input, answers, opts = {}) {
  const raw = (input || '').trim();
  if (!raw) return { status: 'empty' };
  if (opts.requireLatin && CYR_RE.test(raw)) return { status: 'script' };
  if (opts.requireCyrillic && /[a-zA-ZčćšžđČĆŠŽĐ]/.test(raw)) return { status: 'script' };

  const uSeg = segments(raw);
  const uW = uSeg.filter((s) => s.word >= 0).map((s) => s.n);
  const uStr = uW.join(' ');

  const cands = answers.map((a) => {
    const w = words(a);
    return { orig: a, w: w.map((x) => x.n), rawW: w.map((x) => x.text.toLowerCase()) };
  });

  const exact = cands.find((c) => c.w.join(' ') === uStr);
  if (exact) return { status: 'correct', expected: exact.orig };

  // выбираем ближайший вариант
  let best = null;
  for (const c of cands) {
    const pairs = lcs(uW, c.w);
    const score = pairs.length * 10 - Math.abs(c.w.length - uW.length);
    if (!best || score > best.score) best = { c, pairs, score };
  }
  const { c, pairs } = best;

  const uState = uW.map(() => 'extra');
  const eState = c.w.map(() => 'missing');
  const eChars = {};
  const fixes = [];
  let issues = [];

  for (const [i, j] of pairs) {
    if (uW[i] === c.w[j]) { uState[i] = 'ok'; eState[j] = 'ok'; continue; }
    uState[i] = 'diac'; eState[j] = 'diac';
    const d = diacriticChars(uW[i], c.rawW[j]);
    eChars[j] = d.chars;
    issues.push(...d.issues);
    fixes.push({ user: uSeg.filter((s) => s.word >= 0)[i].text, chars: d.chars });
  }

  const sameMultiset = [...uW].map(strip).sort().join(' ') === [...c.w].map(strip).sort().join(' ');
  const allMatched = pairs.length === uW.length && pairs.length === c.w.length;

  let status = 'wrong';
  if (allMatched) status = 'diacritics';
  else if (sameMultiset) {
    status = 'order';
    uState.forEach((s, i) => { if (s === 'extra') uState[i] = 'moved'; });
    eState.forEach((s, j) => { if (s === 'missing') eState[j] = 'moved'; });
  }

  const notes = [];
  const seen = new Set();
  for (const is of issues) {
    const t = issueText(is);
    if (!seen.has(t)) { seen.add(t); notes.push(t); }
  }

  const startsWithEnclitic = uW.length > 1 && ENCLITICS.has(strip(uW[0])) && uW[1] !== 'li';
  const encliticMoved = uW.some((w, i) => ENCLITICS.has(strip(w)) && c.w.map(strip).indexOf(strip(w)) !== i);
  const touchesEnclitic = status === 'order' ? encliticMoved || startsWithEnclitic : startsWithEnclitic;
  if (status === 'order' && encliticMoved) {
    // подсвечиваем именно сдвинутые энклитики, а не то, что выбрал LCS
    const exp = c.w.map(strip);
    uW.forEach((w, i) => { uState[i] = ENCLITICS.has(strip(w)) && exp.indexOf(strip(w)) !== i ? 'moved' : 'ok'; });
    c.w.forEach((w, j) => { eState[j] = ENCLITICS.has(strip(w)) && uW.map(strip).indexOf(strip(w)) !== j ? 'moved' : 'ok'; });
  }
  if (status === 'order') notes.unshift(touchesEnclitic ? ENCLITIC_RULE : 'Слова верные, но порядок другой.');
  else if (status === 'wrong' && touchesEnclitic) notes.push(ENCLITIC_RULE);

  return {
    status,
    expected: c.orig,
    user: uSeg.map((s) => (s.word >= 0 ? { ...s, state: uState[s.word] } : s)),
    exp: segments(c.orig).map((s) => (s.word >= 0 ? { ...s, state: eState[s.word], chars: eChars[s.word] } : s)),
    fixes,
    notes,
  };
}
