// Курс: из данных урока строим путь занятий и генерируем задания.
// Методика: каждое занятие идёт от знакомства (intro, rule) через узнавание
// (choice, match, listen) и опору (tiles) к самостоятельному производству (type).
import { segments, normalize, strip } from './check.js';
import { toCyr } from './mywords.js';
import { storyOf } from '../data/stories.js';
import { LEVELS } from './levels.js';
import { strength } from './srs.js';
import { aboutSentences } from '../data/life.js';

export const shuffle = (a) => {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
};
const sample = (a, n) => shuffle(a).slice(0, n);
const uniqBy = (a, f) => { const s = new Set(); return a.filter((x) => { const k = f(x); if (s.has(k)) return false; s.add(k); return true; }); };

export const wordAnswers = (w) => [...new Set([w.sr, ...w.sr.split(' / ')])];
const wordsOf = (s) => segments(s).filter((x) => x.word >= 0).map((x) => x.text);

export const keyWord = (l, w) => `w:${l.id}:${w.id}`;
export const keyItem = (l, it) => `i:${l.id}:${it.id}`;
export const keyLine = (l, d, i) => `d:${l.id}:${d.id}:${i}`;

export const UNIT_META = {
  words: { label: 'Слова', min: 5 },
  dialog: { label: 'Диалог', min: 6 },
  grammar: { label: 'Грамматика', min: 6 },
  latin: { label: 'Латиница', min: 4 },
  final: { label: 'Итоговый тренажёр', min: 8 },
  about: { label: 'О себе', min: 5 },
  story: { label: 'История', min: 4 },
  check: { label: 'Контрольная точка', min: 8 },
};

// ---------- путь урока ----------

export const WORDS_PER_STEP = 6;

/** Разбивка слов урока на шаги: группа → части по size слов. Нужна и для переноса прогресса со старой разбивки (по 9) */
export function wordSplit(lesson, size = WORDS_PER_STEP) {
  const groups = [];
  let g = null;
  for (const w of lesson.vocab) {
    if (w.group) { g = { title: w.group, words: [] }; groups.push(g); continue; }
    if (!g) { g = { title: 'Слова', words: [] }; groups.push(g); }
    g.words.push(w);
  }
  return groups.map((gr, gi) => {
    const parts = Math.ceil(gr.words.length / size);
    const sz = Math.ceil(gr.words.length / parts);
    return Array.from({ length: parts }, (_, p) => ({ id: `${lesson.id}:w:${gi}:${p}`, title: gr.title, part: parts > 1 ? p + 1 : 0, words: gr.words.slice(p * sz, (p + 1) * sz) }));
  });
}

// ключ слова для сравнения: кириллица, без диакритики и регистра; «основа» — без окончания
const tokKey = (t) => strip(normalize(toCyr(t)));
const tokStem = (k) => (k.length > 5 ? k.slice(0, -2) : k.length > 3 ? k.slice(0, -1) : k);
const tokensOf = (s) => ((s || '').match(/[\p{L}]+/gu) || []).map(tokKey).filter((k) => k.length > 2);

/** Для текста — индекс последнего шага со словами урока, слова которого в нём встречаются (−1, если таких нет) */
function wordStepIndex(lesson, W) {
  const at = new Map();
  W.forEach((u, j) => u.words.forEach((id) => {
    const w = lesson.vocab.find((x) => x.id === id);
    for (const k of tokensOf(w.sr)) {
      if (!at.has(k)) at.set(k, j);
      const st = '~' + tokStem(k);
      if (!at.has(st)) at.set(st, j);
    }
  }));
  return (text) => {
    let max = -1;
    for (const k of tokensOf(text)) {
      const j = at.get(k) ?? at.get('~' + tokStem(k));
      if (j !== undefined && j > max) max = j;
    }
    return max;
  };
}

export function buildUnits(lesson, allLessons = []) {
  const W = wordSplit(lesson).flat().map((x) => ({
    id: x.id, type: 'words', lessonId: lesson.id, title: x.title, part: x.part,
    sub: `${x.words.length} новых слов`, words: x.words.map((w) => w.id),
  }));
  const D = lesson.dialogs.map((d) => ({
    id: `${lesson.id}:d:${d.id}`, type: 'dialog', lessonId: lesson.id, dialogId: d.id,
    title: d.title, titleSr: true, sub: d.titleRu,
  }));
  const G = lesson.practice.filter((p) => p.kind === 'fill' || p.kind === 'transform' || p.kind === 'error').map((p) => ({
    id: `${lesson.id}:g:${p.id}`, type: 'grammar', lessonId: lesson.id, sectionId: p.id,
    title: p.title, sub: `${p.rules?.length ? 'Правило и ' : ''}${p.items.length} заданий`,
  }));
  const L = lesson.practice.filter((p) => p.kind === 'latin' || p.kind === 'cyrillic').map((p) => ({
    id: `${lesson.id}:lat:${p.id}`, type: 'latin', lessonId: lesson.id, sectionId: p.id,
    title: p.title || 'Пишем латиницей', sub: `${p.items.length} заданий`,
  }));
  // Чередуем: слова → диалог → грамматика (лексика до употребления, правило после примеров).
  // Естественный порядок задаёт ритм, но шаг с диалогом или грамматикой не может стоять раньше,
  // чем введены все слова урока, которые в нём встречаются.
  const natural = [];
  const lag = Math.max(1, Math.ceil(W.length / (G.length + 1)));
  const n = Math.max(W.length, D.length, G.length + lag);
  for (let i = 0; i < n; i++) {
    if (W[i]) natural.push(W[i]);
    if (D[i]) natural.push(D[i]);
    if (i >= lag && G[i - lag]) natural.push(G[i - lag]);
  }
  const need = wordStepIndex(lesson, W);
  const textOf = (u) => u.type === 'dialog'
    ? lesson.dialogs.find((d) => d.id === u.dialogId).lines.map((x) => x.sr || '').join(' ')
    : lesson.practice.find((p) => p.id === u.sectionId).items.map((it) => `${it.sr || ''} ${(it.answers || []).join(' ')}`).join(' ');
  const slots = W.map(() => []);
  let wPos = -1;
  for (const u of natural) {
    if (u.type === 'words') { wPos++; continue; }
    const req = Math.max(wPos, need(textOf(u)));
    slots[Math.max(0, Math.min(req, W.length - 1))].push(u);
  }
  const out = [];
  W.forEach((w, j) => { out.push(w, ...slots[j]); });
  const story = storyOf(lesson.id);
  if (story) out.push({ id: `${lesson.id}:story`, type: 'story', lessonId: lesson.id, title: story.title, titleSr: true, sub: story.titleRu });
  out.push(...L);
  if (lesson.aboutMe) out.push({ id: `${lesson.id}:about`, type: 'about', lessonId: lesson.id, title: 'Расскажи о себе', sub: 'Фразы про твою жизнь' });
  if (!lesson.noFinal) out.push({ id: `${lesson.id}:final`, type: 'final', lessonId: lesson.id, title: 'Итоговый тренажёр', sub: 'Перевод и всё вперемешку' });
  // контрольная точка после каждого второго урока — по материалу двух уроков, без подсказок
  const prev = allLessons.find((l) => l.number === lesson.number - 1);
  // в конце уровня (A1.1, A1.2…) контрольная превращается в экзамен по всем урокам уровня
  const lv = LEVELS.find((x) => x.to === lesson.number);
  if (lv) {
    const ls = allLessons.filter((l) => l.number >= lv.from && l.number <= lv.to);
    out.push({ id: `${lesson.id}:check`, type: 'check', exam: lv.id, lessonId: lesson.id, lessons: ls.map((l) => l.id), title: `Экзамен на ${lv.id}`, sub: `Уроки ${lv.from}–${lv.to} · нужно 80% верных` });
  } else if (lesson.number % 2 === 0 && prev) {
    out.push({ id: `${lesson.id}:check`, type: 'check', lessonId: lesson.id, lessons: [prev.id, lesson.id], title: `Контрольная: уроки ${prev.number}–${lesson.number}`, sub: 'Без подсказок, всё вперемешку' });
  }
  return out;
}

// ---------- генераторы заданий ----------

function choiceOptions(correct, pool, n = 4) {
  const norm = normalize(correct);
  const others = uniqBy(pool.filter((x) => normalize(x) !== norm), normalize);
  return shuffle([correct, ...sample(others, n - 1)]);
}

function wordChoice(lesson, w, dir) {
  const pool = lesson.vocab.filter((x) => x.id && x.id !== w.id);
  if (dir === 'sr') {
    const opts = choiceOptions(w.ru, pool.map((x) => x.ru));
    return { type: 'choice', key: keyWord(lesson, w), lessonId: lesson.id, ask: 'Выберите перевод', prompt: { sr: w.sr }, options: opts.map((o) => ({ text: o })), answer: opts.indexOf(w.ru), speak: w.sr };
  }
  const opts = choiceOptions(w.sr, pool.map((x) => x.sr));
  return { type: 'choice', key: keyWord(lesson, w), lessonId: lesson.id, ask: 'Как это по-сербски?', prompt: { ru: w.ru }, options: opts.map((o) => ({ sr: o })), answer: opts.indexOf(w.sr), speak: w.sr };
}

function wordListen(lesson, w) {
  const pool = lesson.vocab.filter((x) => x.id && x.id !== w.id).map((x) => x.sr);
  const opts = choiceOptions(w.sr, pool);
  return { type: 'choice', key: keyWord(lesson, w), lessonId: lesson.id, ask: 'Что вы услышали?', prompt: { audio: w.sr }, options: opts.map((o) => ({ sr: o })), answer: opts.indexOf(w.sr), speak: w.sr };
}

const wordType = (lesson, w) => ({
  type: 'type', key: keyWord(lesson, w), lessonId: lesson.id, kind: 'translate',
  item: { id: w.id, ru: w.ru, answers: wordAnswers(w) },
});

const wordDictation = (lesson, w) => ({
  type: 'type', key: keyWord(lesson, w), lessonId: lesson.id, kind: 'dictation',
  item: { id: w.id, sr: w.sr, ru: w.ru, answers: wordAnswers(w) },
});

function tilesTask(lesson, key, ru, answer, answers, distractorPool, prio = []) {
  const ws = wordsOf(answer);
  if (ws.length < 2 || ws.length > 9) return null;
  const have = new Set(ws.map((x) => normalize(x)));
  const ok = (x) => !have.has(normalize(x)) && x.length > 1;
  const n = ws.length > 5 ? 3 : 2;
  const extra = uniqBy([...uniqBy(prio.filter(ok), normalize), ...sample(uniqBy(distractorPool.filter(ok), normalize), n)], normalize).slice(0, n);
  return {
    type: 'tiles', key, lessonId: lesson.id, ru, answer, answers,
    tiles: shuffle([...ws, ...extra].map((t, i) => ({ id: i, text: t }))),
  };
}

function lessonWordPool(lesson) {
  const all = [];
  lesson.practice.forEach((p) => p.items.forEach((it) => it.answers.forEach((a) => all.push(...wordsOf(a)))));
  lesson.dialogs.forEach((d) => d.lines.forEach((l) => l.sr && all.push(...wordsOf(l.sr))));
  return all;
}

const ENCL = ['сам', 'си', 'је', 'смо', 'сте', 'су', 'не', 'ли', 'да', 'није', 'нисам'];

function itemTask(lesson, sec, it, mode) {
  const key = keyItem(lesson, it);
  const typed = { type: 'type', key, lessonId: lesson.id, kind: sec.kind, item: it };
  if (mode === 'choice' && sec.kind === 'fill') {
    const pool = sec.items.map((x) => x.answers[0]);
    const opts = choiceOptions(it.answers[0], pool);
    if (opts.length < 3) return typed;
    const letter = it.answers[0].length === 1;
    return { type: 'choice', key, lessonId: lesson.id, ask: letter ? 'Какая буква пропущена?' : 'Выберите нужную форму', prompt: { cloze: it.sr, base: it.base, ru: it.ru, letter }, options: opts.map((o) => ({ sr: o })), answer: opts.indexOf(it.answers[0]), speak: it.sr.replace('___', it.answers[0]), rule: it.rule };
  }
  if (mode === 'tiles') {
    const pool = [...ENCL, ...lessonWordPool(lesson).slice(0, 200)];
    const t = tilesTask(lesson, key, it.ru || null, it.answers[0], it.answers, pool, wordsOf(it.sr || ''));
    if (t) return { ...t, rule: it.rule, source: it.sr, sourceError: sec.kind === 'error', ask: sec.kind === 'error' ? 'Соберите правильный вариант' : sec.kind === 'transform' ? 'Соберите фразу из слов' : 'Соберите перевод' };
  }
  return typed;
}

const ruleTask = (lesson, idx) => lesson.grammar[idx] && { type: 'rule', card: lesson.grammar[idx], lessonId: lesson.id };

export const LATIN_CARD = {
  title: 'Латиница: буква в букву',
  text: 'Сербский пишется и кириллицей, и латиницей — каждой кириллической букве соответствует своя латинская. Три буквы передаются парой: {љ} → lj, {њ} → nj, {џ} → dž.',
  table: {
    head: ['кириллица', 'латиница', 'кириллица', 'латиница'],
    rows: [['{!ч}', 'č', '{!ћ}', 'ć'], ['{!ш}', 'š', '{!ж}', 'ž'], ['{!ђ}', 'đ', '{!џ}', 'dž'], ['{!љ}', 'lj', '{!њ}', 'nj'], ['{!ј}', 'j', '{!ц}', 'c']],
  },
  note: 'Ошибка в диакритике меняет слово: {!кућа} (дом) — kuća, а не kuca.',
};

export function buildSession(unit, lesson, st, opts = {}) {
  const { voice = false } = opts;
  const tasks = [];
  const seen = st.seen || {};

  if (unit.type === 'words') {
    const ws = unit.words.map((id) => lesson.vocab.find((w) => w.id === id)).filter(Boolean);
    // ≈12 заданий + карточки новых слов: шаг на 4–5 минут
    // 1) знакомство: карточки всех слов шага, которые ещё не выучены (а не только «никогда не показанных»)
    const fresh = ws.filter((w) => (st.srs?.[keyWord(lesson, w)]?.box ?? 0) < 2);
    fresh.forEach((w) => tasks.push({ type: 'intro', key: keyWord(lesson, w), lessonId: lesson.id, word: w }));
    // 2) слова в тексте: примеры со всеми словами шага подряд — увидеть их в живых фразах до опроса
    const ctx = ws.filter((w) => w.ex);
    if (fresh.length && ctx.length >= 2) tasks.push({ type: 'context', lessonId: lesson.id, words: ctx });
    // 3) опрос: сначала узнавание, потом воспроизведение
    shuffle(ws).forEach((w) => tasks.push(wordChoice(lesson, w, 'sr')));
    if (ws.length >= 3) tasks.push({ type: 'match', lessonId: lesson.id, pairs: ws.map((w) => ({ id: w.id, sr: w.sr, ru: w.ru })) });
    const exw = sample(ws.filter((w) => w.ex), 1)[0];
    if (voice && exw) tasks.push({ type: 'shadow', lessonId: lesson.id, sr: exw.ex.sr, ru: exw.ex.ru });
    sample(ws, Math.min(2, ws.length)).forEach((w) => tasks.push(wordChoice(lesson, w, 'ru')));
    if (voice) sample(ws, 1).forEach((w) => tasks.push(wordListen(lesson, w)));
    ws.filter((w) => w.sr.length <= 14).sort(() => Math.random() - 0.5).slice(0, 2).forEach((w) => tasks.push(wordType(lesson, w)));
  }

  if (unit.type === 'dialog') {
    const d = lesson.dialogs.find((x) => x.id === unit.dialogId);
    (d.rules || []).forEach((r) => { const t = ruleTask(lesson, r); if (t) tasks.push(t); });
    // сначала на слух, потом вопросы на понимание, и только потом текст
    const quiz = (d.quiz || []).map((q) => {
      const opts = shuffle(q.options);
      return { type: 'choice', key: null, lessonId: lesson.id, ask: 'Ответь на вопрос', prompt: { ru: q.q }, options: opts.map((o) => ({ text: o })), answer: opts.indexOf(q.options[0]), hint: 'listen' };
    });
    if (voice) {
      tasks.push({ type: 'listen', dialog: d, lessonId: lesson.id });
      tasks.push(...quiz);
      tasks.push({ type: 'dialog', dialog: d, lessonId: lesson.id, after: true });
    } else {
      tasks.push({ type: 'dialog', dialog: d, lessonId: lesson.id });
      tasks.push(...quiz);
    }
    const lines = d.lines.map((l, i) => ({ ...l, i })).filter((l) => l.sr);
    const dialogWords = lines.flatMap((l) => wordsOf(l.sr)).filter((w) => w.length >= 3 && !/\[/.test(w));
    const vocabSet = new Set(lesson.vocab.filter((w) => w.id).flatMap((w) => wordsOf(w.sr).map(normalize)));
    // пропуски в репликах
    const clozeLines = sample(lines.filter((l) => wordsOf(l.sr).length >= 3 && !l.sr.includes('[[')), 3);
    for (const l of clozeLines) {
      const ws = wordsOf(l.sr);
      const cands = ws.map((w, i) => ({ w, i })).filter((x) => x.w.length >= 3 && x.i > 0);
      const pick = cands.find((x) => vocabSet.has(normalize(x.w))) || sample(cands, 1)[0];
      if (!pick) continue;
      let k = -1;
      const blanked = segments(l.sr).map((s) => (s.word >= 0 && ++k === pick.i ? '___' : s.text)).join('');
      const opts = choiceOptions(pick.w, dialogWords);
      if (opts.length < 3) continue;
      tasks.push({ type: 'choice', key: keyLine(lesson, d, l.i), lessonId: lesson.id, ask: 'Вставьте слово из диалога', prompt: { cloze: blanked, ru: l.ru, speaker: l.s }, options: opts.map((o) => ({ sr: o })), answer: opts.indexOf(pick.w), speak: l.sr, forceLatin: d.forceLatin });
    }
    // собрать реплику по переводу
    const short = sample(lines.filter((l) => { const n = wordsOf(l.sr).length; return n >= 3 && n <= 7 && !l.sr.includes('[['); }), 2);
    if (voice) sample(lines.filter((l) => { const n = wordsOf(l.sr).length; return n >= 2 && n <= 8 && !l.sr.includes('[['); }), opts.mic ? 1 : 2)
      .forEach((l) => tasks.push({ type: 'shadow', lessonId: lesson.id, sr: l.sr, ru: l.ru, forceLatin: d.forceLatin }));
    short.forEach((l) => { const t = tilesTask(lesson, keyLine(lesson, d, l.i), l.ru, l.sr, [l.sr], dialogWords); if (t) tasks.push({ ...t, ask: 'Соберите реплику', forceLatin: d.forceLatin }); });
    // ответить голосом на реплику собеседника
    if (opts.mic) {
      const pairs = d.lines.map((l, i) => ({ q: l, a: d.lines[i + 1] }))
        .filter(({ q, a }) => a && q.s && a.s && q.s !== a.s && !q.sr.includes('[[') && !a.sr.includes('[[') && (() => { const n = wordsOf(a.sr).length; return n >= 2 && n <= 9; })());
      sample(pairs, 2).forEach(({ q, a }) => tasks.push({ type: 'voiceReply', lessonId: lesson.id, prompt: { sr: q.sr, ru: q.ru, s: q.s }, reply: { sr: a.sr, ru: a.ru, s: a.s }, forceLatin: d.forceLatin }));
    }
  }

  if (unit.type === 'story') {
    const story = storyOf(lesson.id);
    tasks.push({ type: 'story', story, lessonId: lesson.id, lessons: opts.lessons || [lesson] });
    (story.quiz || []).forEach((q) => {
      const o = shuffle(q.options);
      tasks.push({ type: 'choice', key: null, lessonId: lesson.id, ask: 'Ответь на вопрос', prompt: { ru: q.q }, options: o.map((x) => ({ text: x })), answer: o.indexOf(q.options[0]) });
    });
  }

  if (unit.type === 'grammar') {
    const sec = lesson.practice.find((p) => p.id === unit.sectionId);
    (sec.rules || []).forEach((r) => { const t = ruleTask(lesson, r); if (t) tasks.push(t); });
    sec.items.forEach((it, i) => {
      const mode = sec.kind === 'fill' ? (i < 4 ? 'choice' : 'type') : (i < 3 ? 'tiles' : 'type');
      tasks.push({ ...itemTask(lesson, sec, it, mode), instruction: sec.instruction });
    });
  }

  if (unit.type === 'latin') {
    const sec = lesson.practice.find((p) => p.id === unit.sectionId);
    (sec.rules || []).forEach((r) => { const t = ruleTask(lesson, r); if (t) tasks.push(t); });
    tasks.push({ type: 'rule', card: LATIN_CARD, lessonId: lesson.id, say: sec.kind === 'cyrillic' ? { sr: 'Ћирилица!', ru: 'Теперь обратно: из латиницы в кириллицу' } : { sr: 'Latinica!', ru: 'Те же слова — другими буквами' } });
    sec.items.forEach((it) => tasks.push({ ...itemTask(lesson, sec, it, 'type'), instruction: sec.instruction }));
  }

  if (unit.type === 'final') {
    const tr = lesson.practice.filter((p) => p.kind === 'translate');
    const trItems = tr.flatMap((p) => p.items.map((it) => ({ p, it })));
    sample(trItems, Math.min(10, trItems.length)).forEach(({ p, it }, i) => tasks.push(itemTask(lesson, p, it, i < 3 ? 'tiles' : 'type')));
    const other = lesson.practice.filter((p) => ['fill', 'transform', 'error'].includes(p.kind)).flatMap((p) => p.items.map((it) => ({ p, it })));
    sample(other, 5).forEach(({ p, it }) => tasks.push({ ...itemTask(lesson, p, it, 'type'), instruction: p.instruction }));
  }

  if (unit.type === 'about') {
    const sents = aboutSentences(st.profile);
    tasks.push({ type: 'rule', lessonId: lesson.id, say: { sr: 'Ово си ти!', ru: 'Это ты! Фразы для любого знакомства' }, card: {
      title: 'Моя история',
      text: 'Эти фразы — про тебя. Выучи их как готовые блоки: они понадобятся при каждом новом знакомстве. Конструкция {Живим у…} — из будущих уроков, пока просто запомни её целиком.',
      examples: sents,
    } });
    sample(sents, 3).forEach((x) => { if (voice) tasks.push({ type: 'shadow', lessonId: lesson.id, sr: x.sr, ru: x.ru }); });
    shuffle(sents).forEach((x) => { const t = tilesTask(lesson, null, x.ru, x.sr, [x.sr], [...ENCL, 'Србија', 'живим', 'зовем', 'руски', 'српски']); if (t) tasks.push({ ...t, ask: 'Собери фразу о себе' }); });
    sample(sents, 3).forEach((x) => tasks.push({ type: 'type', key: null, lessonId: lesson.id, kind: 'translate', item: { id: 'about', ru: x.ru, answers: [x.sr] } }));
  }

  if (unit.type === 'check') {
    const ls = opts.lessons.filter((l) => unit.lessons.includes(l.id));
    const words = ls.flatMap((l) => l.vocab.filter((w) => w.id && w.sr.length <= 16).map((w) => ({ l, w })));
    const big = unit.exam ? 1.2 : 1; // экзамен на уровень чуть длиннее обычной контрольной
    sample(words, Math.round(6 * big)).forEach(({ l, w }) => tasks.push(wordType(l, w)));
    if (voice) sample(words, 3).forEach(({ l, w }) => tasks.push(wordListen(l, w)));
    const gram = ls.flatMap((l) => l.practice.filter((p) => ['fill', 'transform', 'error'].includes(p.kind)).flatMap((p) => p.items.map((it) => ({ l, p, it }))));
    sample(gram, Math.round(5 * big)).forEach(({ l, p, it }) => tasks.push({ ...itemTask(l, p, it, 'type'), instruction: p.instruction }));
    const tr = ls.flatMap((l) => l.practice.filter((p) => p.kind === 'translate').flatMap((p) => p.items.map((it) => ({ l, p, it }))));
    sample(tr, Math.round(4 * big)).forEach(({ l, p, it }) => tasks.push(itemTask(l, p, it, 'type')));
    if (voice) sample(words.filter(({ w }) => !w.sr.includes('/')), 1).forEach(({ l, w }) => tasks.push(wordDictation(l, w)));
    return shuffle(tasks);
  }

  return (unit.type === 'final' || unit.type === 'check') ? withIntros(tasks.filter(Boolean), opts.lessons || [lesson], st) : tasks.filter(Boolean);
}

// ---------- тест на уровень ----------

/** Блок теста на уровень: ~10 быстрых заданий по урокам уровня (выбор, сборка, на слух) */
export function buildPlacement(ls, opts = {}) {
  const tasks = [];
  const words = ls.flatMap((l) => l.vocab.filter((w) => w.id && !w.sr.includes(' / ') && w.sr.length <= 18).map((w) => ({ l, w })));
  sample(words, 4).forEach(({ l, w }, i) => tasks.push(wordChoice(l, w, i % 2 ? 'ru' : 'sr')));
  const fills = ls.flatMap((l) => l.practice.filter((p) => p.kind === 'fill').flatMap((p) => p.items.map((it) => ({ l, p, it }))));
  sample(fills, 3).forEach(({ l, p, it }) => tasks.push({ ...itemTask(l, p, it, 'choice'), instruction: p.instruction }));
  const tr = ls.flatMap((l) => l.practice.filter((p) => p.kind === 'translate').flatMap((p) => p.items.map((it) => ({ l, p, it }))));
  sample(tr, 2).forEach(({ l, p, it }) => tasks.push(itemTask(l, p, it, 'tiles')));
  if (opts.voice) sample(words, 1).forEach(({ l, w }) => tasks.push(wordListen(l, w)));
  return shuffle(tasks.filter(Boolean)).map((t) => ({ ...t, placement: true }));
}

// ---------- повторение ----------

/** Восстанавливает задание по ключу; тип задания зависит от прочности знания */
/** Страховка: если в сессии попалось слово, карточку которого человек ещё не видел, — сначала показываем карточку */
export function withIntros(tasks, lessons, st) {
  const seen = st.seen || {};
  const done = new Set();
  const out = [];
  for (const t of tasks) {
    const k = t?.key;
    if (k && k.startsWith('w:') && !seen[k] && !done.has(k) && t.type !== 'intro') {
      const [, lid, wid] = k.split(':');
      const l = lessons.find((x) => x.id === lid);
      const w = l?.vocab.find((x) => x.id === wid);
      if (w) out.push({ type: 'intro', key: k, lessonId: lid, word: w });
    }
    if (k) done.add(k);
    out.push(t);
  }
  return out;
}

export function taskForKey(key, lessons, st, opts = {}) {
  const [kind, lid, a, b] = key.split(':');
  const lesson = lessons.find((l) => l.id === lid);
  if (!lesson) return null;
  const box = st.srs[key]?.box ?? 0;
  if (kind === 'w') {
    const w = lesson.vocab.find((x) => x.id === a);
    if (!w) return null;
    if (box <= 1) return wordChoice(lesson, w, Math.random() < 0.5 ? 'sr' : 'ru');
    if (box === 2) return opts.voice && Math.random() < 0.5 ? wordListen(lesson, w) : wordChoice(lesson, w, 'ru');
    return opts.voice && box >= 4 && Math.random() < 0.3 ? wordDictation(lesson, w) : wordType(lesson, w);
  }
  if (kind === 'i') {
    for (const sec of lesson.practice) {
      const it = sec.items.find((x) => x.id === a);
      if (it) {
        const mode = box <= 1 ? (sec.kind === 'fill' ? 'choice' : ['translate', 'transform', 'error'].includes(sec.kind) ? 'tiles' : 'type') : 'type';
        return { ...itemTask(lesson, sec, it, mode), instruction: sec.instruction };
      }
    }
    return null;
  }
  if (kind === 'd') {
    const d = lesson.dialogs.find((x) => x.id === a);
    const l = d?.lines[Number(b)];
    if (!l?.sr) return null;
    const pool = d.lines.filter((x) => x.sr).flatMap((x) => wordsOf(x.sr));
    const t = tilesTask(lesson, key, l.ru, l.sr, [l.sr], pool);
    return t && { ...t, ask: 'Соберите реплику', forceLatin: d.forceLatin };
  }
  return null;
}

export function dueKeys(st, now = Date.now()) {
  return Object.entries(st.srs).filter(([, s]) => s.due <= now).sort((x, y) => x[1].due - y[1].due).map(([k]) => k);
}

export function weakKeys(st, n = 15) {
  return Object.entries(st.srs).filter(([, s]) => s.bad > 0).sort((x, y) => (y[1].bad / y[1].n) - (x[1].bad / x[1].n) || y[1].bad - x[1].bad).slice(0, n).map(([k]) => k);
}

export function wordStats(lessons, st) {
  const c = { new: 0, learning: 0, known: 0, mastered: 0 };
  for (const l of lessons) for (const w of l.vocab) if (w.id) c[strength(st.srs[keyWord(l, w)])] += 1;
  return c;
}
