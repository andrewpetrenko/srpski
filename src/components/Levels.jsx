import React from 'react';
import { GraduationCap, Check, ChevronRight, Lock, ShieldCheck } from 'lucide-react';
import { LEVELS, levelState } from '../lib/levels.js';
import { plural } from './Home.jsx';
import { Sr, cx } from './ui.jsx';
import { LANDMARK } from '../data/city.js';
import { XP_EXAM } from '../lib/game.js';
import { Plate } from './Icons.jsx';

function forecast(ls) {
  if (!ls.target) return 'Все уровни курса пройдены!';
  if (ls.examReady) return `Экзамен на ${ls.target.id} открыт`;
  const n = ls.remaining;
  let t = `Осталось ≈${n} ${plural(n, 'занятие', 'занятия', 'занятий')}`;
  return t;
}

/** Компактная карточка на главной: где я и куда иду */
export function LevelCard({ store, course, startUnit }) {
  const ls = levelState(store.state, course);
  return (
    <div className="rounded-3xl chunk bg-card p-4 mb-3">
      <a href="#progress" className="flex items-center gap-3">
        <span className="w-12 h-12 rounded-2xl bg-violet-soft text-violet-ink flex items-center justify-center shrink-0"><GraduationCap size={24} strokeWidth={2.4} /></span>
        <div className="flex-1 min-w-0">
          <p className="text-[12.5px] font-extrabold uppercase tracking-wider text-faint">Уровень языка</p>
          <p className="text-[19px] font-black leading-tight">
            {ls.current ? ls.current.id : 'Старт'}
            {ls.target && <span className="text-muted font-extrabold"> → {ls.target.id}</span>}
          </p>
          <p className="text-[13.5px] text-muted font-bold leading-snug">{forecast(ls)}</p>
        </div>
        <ChevronRight size={20} className="text-faint shrink-0" />
      </a>
      <div className="flex gap-1 mt-3" aria-hidden>
        {LEVELS.map((lv, i) => (
          <span key={lv.id} className={cx('flex-1 text-center rounded-lg py-0.5 text-[11.5px] font-black',
            i <= ls.cur ? 'bg-violet text-white' : i === ls.cur + 1 ? 'bg-violet-soft text-violet-ink' : 'bg-ink/[.05] text-faint')}>{lv.id}</span>
        ))}
      </div>
      {ls.examReady && (
        <button onClick={() => startUnit(ls.exam)} className="btn3d w-full h-12 mt-3 rounded-2xl bg-violet text-white text-[16px] font-black flex items-center justify-center gap-2" style={{ '--sh': '#22263A' }}>
          <ShieldCheck size={18} strokeWidth={2.6} /> Сдать экзамен на {ls.target.id}
        </button>
      )}
    </div>
  );
}

/** Лестница уровней на экране «Прогресс» */
export function LevelLadder({ store, course, startUnit, bare }) {
  const ls = levelState(store.state, course);
  return (
    <div className={bare ? '' : 'rounded-3xl chunk bg-card p-5 mb-4'}>
      <p className="text-[14px] text-muted font-semibold mb-3">{forecast(ls)}</p>

      <ol className="space-y-2.5">
        {LEVELS.map((lv, i) => {
          const done = i <= ls.cur;
          const target = i === ls.cur + 1;
          return (
            <li key={lv.id} className={cx('rounded-2xl p-3.5 border-2', done ? 'border-violet/30 bg-violet/[.06]' : target ? 'border-violet bg-card' : 'border-ink/[.06] bg-ink/[.02]')}>
              <div className="flex items-center gap-3">
                <span className={cx('w-11 h-11 rounded-xl flex items-center justify-center text-[14px] font-black shrink-0',
                  done ? 'bg-violet text-white' : target ? 'bg-violet-soft text-violet-ink' : 'bg-ink/[.06] text-faint')}>
                  {done ? <Check size={20} strokeWidth={3} /> : lv.id}
                </span>
                <div className="flex-1 min-w-0">
                  <p className={cx('text-[16px] font-black leading-tight', !done && !target && 'text-ink/60')}><Sr text={lv.district} /> · {lv.id}</p>
                  <p className="text-[13px] text-faint font-bold">{lv.name}</p>
                </div>
                {!done && !target && <Lock size={16} className="text-faint shrink-0" />}
              </div>
              {target && (
                <ul className="mt-2.5 space-y-1">
                  {lv.can.map((c) => (
                    <li key={c} className="flex gap-2 text-[14px] font-semibold leading-snug">
                      <Check size={16} strokeWidth={3} className={cx('mt-0.5 shrink-0', done ? 'text-violet-ink' : 'text-ink/20')} />
                      <span className={done ? '' : 'text-muted'}>{c}</span>
                    </li>
                  ))}
                </ul>
              )}
              {target && (
                <div className="mt-3">
                  {ls.examReady ? (
                    <button onClick={() => startUnit(ls.exam)} className="btn3d w-full h-12 rounded-2xl bg-violet text-white text-[16px] font-black flex items-center justify-center gap-2" style={{ '--sh': '#22263A' }}>
                      <ShieldCheck size={18} strokeWidth={2.6} /> Сдать экзамен на {lv.id}
                    </button>
                  ) : (
                    <p className="text-[13.5px] font-bold text-violet-ink">Экзамен — после уроков {lv.from}–{lv.to}</p>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ol>

    </div>
  );
}

/** Сдан экзамен на уровень: ориентир открыт, новый район */
export function LevelUp({ level }) {
  const i = LEVELS.indexOf(level);
  const nextLv = LEVELS[i + 1];
  const lm = LANDMARK[level.id] || { name: 'Экзамен' };
  return (
    <div className="text-left mt-4">
      <p className="text-[12px] font-bold uppercase tracking-[.1em] text-accent-ink text-center">Экзамен {level.id} сдан</p>
      <p className="font-display text-[24px] font-extrabold leading-tight mt-1 text-center">{nextLv ? `${lm.name} ${lm.open || 'открыт'}!` : 'Весь город твой!'}</p>
      <p className="text-[14px] text-muted mt-1 text-center">{nextLv ? <>Впереди <Sr text={nextLv.district} />: {nextLv.to - nextLv.from + 1} {plural(nextLv.to - nextLv.from + 1, 'новое место', 'новых места', 'новых мест')}.</> : 'Все районы пройдены.'}</p>
      <div className="grid grid-cols-3 gap-2 mt-4">
        <div className="rounded-2xl bg-card border-[1.5px] border-line p-2.5 flex flex-col items-center text-center gap-1"><Plate n={10} goal={10} width={64} /><p className="text-[14px] font-bold">+{XP_EXAM}</p><p className="text-[11.5px] text-muted leading-tight">чевапов</p></div>
        <div className="rounded-2xl bg-card border-[1.5px] border-line p-2.5 flex flex-col items-center text-center gap-1"><span className="w-10 h-10 rounded-full border-[3px] border-gold text-gold-ink font-display font-bold text-[12px] flex items-center justify-center mt-1">{level.id.slice(0, 2)}</span><p className="text-[14px] font-bold">Значок</p><p className="text-[11.5px] text-muted leading-tight">{level.name}</p></div>
        <div className="rounded-2xl bg-night text-night-ink p-2.5 flex flex-col items-center justify-center text-center gap-0.5"><p className="font-display text-[20px] font-bold text-[#E0A526]">{level.id}</p><p className="text-[13px] font-bold">получен</p>{nextLv && <p className="text-[11.5px] text-night-muted">дальше: {nextLv.id}</p>}</div>
      </div>
      <div className="mt-3 rounded-2xl bg-card border-[1.5px] border-line p-4">
        <p className="text-[12px] font-bold uppercase tracking-[.08em] text-muted">Теперь ты умеешь</p>
        <ul className="mt-1.5 space-y-1">
          {level.can.map((c) => (
            <li key={c} className="flex gap-2 text-[14px] font-semibold leading-snug"><Check size={16} strokeWidth={3} className="mt-0.5 shrink-0 text-ok" />{c}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
