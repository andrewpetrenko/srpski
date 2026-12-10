import { buildUnits, buildSession, wordSplit } from '../src/lib/course.js';
import { keyOf, toCyr } from '../src/lib/mywords.js';
// Проверка: ни одно задание не использует слова урока, которые вводятся в более поздних шагах.
// Запуск: node scripts/audit-order.mjs
import { existsSync } from 'fs';
const ls=[]; for (let i=0; existsSync(new URL(`../src/data/lesson${i}.js`, import.meta.url)); i++) ls.push((await import(`../src/data/lesson${i}.js`)).default);
const stem=(k)=>k.length>5?k.slice(0,k.length-2):k.length>3?k.slice(0,k.length-1):k;
const toks=(s)=>((s||'').match(/[\p{L}]+/gu)||[]).map(t=>keyOf(toCyr(t))).filter(k=>k&&k.length>2);
const known=new Set(); // ключи/основы из прошлых уроков
const addKnown=(s)=>toks(s).forEach(k=>{known.add(k);known.add('~'+stem(k));});
let total=0; const report=[];
for (const l of ls) {
  const units=buildUnits(l, ls);
  const firstStep=new Map(); // ключ → индекс юнита, где слово вводится
  const wu=units.map((u,i)=>[u,i]).filter(([u])=>u.type==='words');
  for (const [u,i] of wu) for (const id of u.words) { const w=l.vocab.find(x=>x.id===id); for (const k of toks(w.sr)) { if(!firstStep.has(k)) firstStep.set(k,i); if(!firstStep.has('~'+stem(k))) firstStep.set('~'+stem(k),i);} }
  units.forEach((u,i)=>{
    if (u.type==='words'||u.type==='check'||u.type==='final') return;
    const tasks=buildSession(u,l,{seen:{},profile:{name:'Ана',g:'f',country:0,nat:0,job:0,city:0},units:{}},{voice:false,lessons:ls});
    const bad=new Set();
    for (const t of tasks) {
      const txt=[t.item?.answers?.[0], t.item?.sr, t.answer, t.prompt?.cloze, t.prompt?.sr, ...(t.options||[]).map(o=>o.sr)].filter(Boolean).join(' ');
      if (!['type','choice','tiles'].includes(t.type)) continue;
      for (const k of toks(txt)) {
        if (known.has(k)||known.has('~'+stem(k))) continue;
        const at = firstStep.get(k) ?? firstStep.get('~'+stem(k));
        if (at!==undefined && at>i) bad.add(k);
      }
    }
    if (bad.size){ total+=bad.size; report.push(`${u.id} (${u.type}) → ${[...bad].join(', ')}`); }
  });
  l.vocab.forEach(w=>w.id&&addKnown(w.sr));
}
console.log(report.join('\n')); console.log('ИТОГО слов из будущих шагов:', total, 'в', report.length, 'шагах');
if (total) process.exit(1);
