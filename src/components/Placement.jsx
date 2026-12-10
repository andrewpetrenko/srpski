import React from 'react';
import { GraduationCap, Sprout, Check } from 'lucide-react';
import { Sheet, Button, Sr } from './ui.jsx';
import Mascot from './Mascot.jsx';
import { LEVELS } from '../lib/levels.js';

/** Первый запуск: с нуля или тест на уровень */
export function WelcomeSheet({ onScratch, onTest }) {
  return (
    <Sheet title="Здраво!" onClose={onScratch}>
      <div className="flex items-center gap-3 mb-4">
        <Mascot mood="hello" size={56} />
        <p className="text-[16px] font-bold leading-snug">Ты уже знаешь немного сербский?</p>
      </div>
      <div className="flex flex-col gap-2">
        <button onClick={onScratch} className="rounded-2xl border-2 border-line p-4 flex items-center gap-3 text-left hover:border-accent">
          <span className="w-11 h-11 rounded-xl bg-ok-soft text-ok-ink flex items-center justify-center shrink-0"><Sprout size={22} /></span>
          <span><span className="block font-bold text-[16px]">С нуля</span><span className="block text-[13.5px] text-muted">Начнём с азбуки во Врачаре</span></span>
        </button>
        <button onClick={onTest} className="rounded-2xl border-2 border-line p-4 flex items-center gap-3 text-left hover:border-accent">
          <span className="w-11 h-11 rounded-xl bg-accent-soft text-accent-ink flex items-center justify-center shrink-0"><GraduationCap size={22} /></span>
          <span><span className="block font-bold text-[16px]">Немного знаю — пройти тест</span><span className="block text-[13.5px] text-muted">3–6 минут, начнёшь с нужного района</span></span>
        </button>
      </div>
    </Sheet>
  );
}

/** Итог блока теста: дальше или «начинаешь отсюда» */
export function PlacementResult({ p, availCount, onContinue, onClose }) {
  const { li, acc, pass } = p.last;
  const lv = LEVELS[li];
  const pct = Math.round(acc * 100);
  const nextLv = LEVELS[li + 1];
  const canContinue = pass && li + 1 < availCount;
  const startLv = pass ? (canContinue ? nextLv : null) : lv;
  return (
    <Sheet title="Тест на уровень" onClose={onClose} footer={
      <div className="flex flex-col gap-2">
        {canContinue && <Button className="w-full" onClick={onContinue}>Проверить {nextLv.id}</Button>}
        <Button variant={canContinue ? 'line' : 'primary'} className="w-full" onClick={onClose}>
          {startLv ? <>Начать: <Sr text={startLv.district} /></> : 'На карту'}
        </Button>
      </div>
    }>
      <div className="flex items-center gap-3">
        <span className={pass ? 'w-14 h-14 rounded-2xl bg-ok text-white flex items-center justify-center shrink-0' : 'w-14 h-14 rounded-2xl bg-warn-soft text-warn-ink flex items-center justify-center shrink-0'}>
          {pass ? <Check size={28} strokeWidth={3} /> : <span className="font-display font-bold text-[17px]">{pct}%</span>}
        </span>
        <div>
          <p className="font-display text-[18px] font-bold leading-tight">{pass ? `${lv.id} — сдано, ${pct}%` : `${lv.id} — пока ${pct}%`}</p>
          <p className="text-[14px] text-muted leading-snug mt-0.5">
            {pass && canContinue && <>Район <Sr text={lv.district} /> пройден. Проверим следующий уровень?</>}
            {pass && !canContinue && 'Все готовые районы пройдены. Новые уроки — скоро.'}
            {!pass && (p.passed.length ? <>Твой уровень — {p.passed[p.passed.length - 1].id}. Начинаешь с района <Sr text={lv.district} />.</> : 'Нужно 75%. Начнём с азбуки — так будет надёжнее.')}
          </p>
        </div>
      </div>
      {p.passed.length > 0 && (
        <p className="text-[13.5px] text-muted mt-4">Слова пройденных районов — в повторении, ошибки — в «Слабых местах». Любое место можно открыть и пройти.</p>
      )}
    </Sheet>
  );
}
