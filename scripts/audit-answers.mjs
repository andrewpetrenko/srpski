// Проверка: в заданиях, где нужно ВСПОМНИТЬ слово (вписать, выбрать форму, собрать фразу),
// все слова ответа уже встречались: в словаре этого или прошлых уроков, введённом к этому шагу,
// или в текстах (диалоги, примеры), показанных раньше. Запуск: node scripts/audit-answers.mjs
import { existsSync } from 'fs';
import { buildUnits, buildSession } from '../src/lib/course.js';
import { keyOf, toCyr } from '../src/lib/mywords.js';
const ls = []; for (let i = 0; existsSync(new URL(`../src/data/lesson${i}.js`, import.meta.url)); i++) ls.push((await import(`../src/data/lesson${i}.js`)).default);
const toks = (s) => ((typeof s === 'string' ? s : '').match(/[\p{L}]+/gu) || []).map((t) => keyOf(toCyr(t))).filter((k) => k);
// корень известного слова: без последней буквы (стан → ста, кафа → каф); форма узнаётся, если начинается с корня
const known = new Set();
const learn = (s) => toks(s).forEach((k) => { known.add(k); known.add('~' + k.slice(0, Math.max(3, k.length - 1))); });
const isKnown = (k) => {
  if (k.length <= 2 || known.has(k)) return true;
  for (let n = k.length; n >= Math.max(3, k.length - 4); n--) if (known.has('~' + k.slice(0, n))) return true;
  return false;
};
const report = []; let total = 0;
for (const l of ls) {
  const units = buildUnits(l, ls);
  for (const u of units) {
    if (u.type === 'words') {
      for (const id of u.words) { const w = l.vocab.find((x) => x.id === id); learn(w.sr); if (w.ex) learn(w.ex.sr); }
      continue;
    }
    const tasks = buildSession(u, l, { seen: {}, srs: {}, profile: { name: 'Ана', g: 'f', country: 0, nat: 0, job: 0, city: 0 }, units: {} }, { voice: false, lessons: ls });
    const bad = new Map();
    for (const t of tasks) {
      // показанные в шаге тексты (карточки, правила, диалог с переводом, история) знакомы для следующих заданий
      if (t.type === 'dialog') t.dialog?.lines?.forEach((x) => learn(x.sr));
      if (t.type === 'intro') { learn(t.word.sr); learn(t.word.ex?.sr); }
      if (t.type === 'context') t.words.forEach((w) => learn(w.ex?.sr));
      if (t.type === 'rule') learn(JSON.stringify(t.card));
      if (t.type === 'story') t.story.lines.forEach((x) => learn(x.sr));
      // что человек должен воспроизвести сам
      let ans = null;
      if (t.type === 'type') ans = t.item?.answers?.[0];
      else if (t.type === 'tiles') ans = t.answer;
      else if (t.type === 'choice' && t.prompt?.cloze !== undefined) ans = t.options?.[t.answer]?.sr;
      if (ans && u.type !== 'latin') for (const k of toks(ans)) if (!isKnown(k)) bad.set(k, ans);
    }
    // тексты шага после него считаются знакомыми
    if (u.type === 'dialog') l.dialogs.find((d) => d.id === u.dialogId).lines.forEach((x) => learn(x.sr));
    if (u.type === 'story' || u.type === 'about') tasks.forEach((t) => learn(t.item?.sr || t.answer || ''));
    tasks.forEach((t) => t.type === 'rule' && learn(JSON.stringify(t.card)));
    if (bad.size) { total += bad.size; report.push(`${u.id}: ${[...bad.keys()].join(', ')}`); }
    // после задания ответ уже показан — дальше считаем его знакомым
    tasks.forEach((t) => learn(t.item?.answers?.[0] || t.answer || ''));
  }
}
console.log(report.join('\n'));
console.log('ИТОГО незнакомых слов в ответах:', total, 'в', report.length, 'шагах');
if (total) process.exitCode = 1;
