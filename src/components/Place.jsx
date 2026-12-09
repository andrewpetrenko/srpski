import React, { useState } from 'react';
import { ArrowLeft, Check, Lock, ChevronDown, RotateCcw, BookOpen, MessagesSquare, Puzzle } from 'lucide-react';
import { Sr, cx } from './ui.jsx';
import { UNIT_ICON, plural } from './Home.jsx';
import { UNIT_META } from '../lib/course.js';
import { LEVELS } from '../lib/levels.js';
import { placeIcon } from './MapView.jsx';
import { PLACE_RU } from '../data/city.js';

const TYPE_COLOR = { words: 'text-ok-ink', dialog: 'text-accent-ink', grammar: 'text-violet-ink', latin: 'text-gold-ink', final: 'text-gold-ink', about: 'text-accent-ink', check: 'text-ink', story: 'text-violet-ink' };

/** Экран места (= урока): линейный маршрут его шагов (юнитов) */
export default function Place({ lesson, course, store, startUnit, go }) {
  const st = store.state;
  const entry = course.lessons.find((x) => x.lesson.id === lesson.id);
  const units = entry?.units || [];
  const isDone = (u) => !!st.units[u.id]?.done;
  const steps = units.filter((u) => u.type !== 'check');
  const exam = units.find((u) => u.type === 'check');
  const done = steps.filter(isDone);
  const cur = steps.find((u) => !isDone(u)) || null;
  const curIdx = cur ? steps.indexOf(cur) : steps.length;
  const after = steps.slice(curIdx + 1);
  const [showDone, setShowDone] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const lv = LEVELS.find((x) => lesson.number >= x.from && lesson.number <= x.to);
  const k = lv ? lesson.number - lv.from + 1 : lesson.number;
  const n = lv ? lv.to - lv.from + 1 : 1;
  const pct = steps.length ? done.length / steps.length : 0;
  const Icon = placeIcon(lesson.number);
  const visibleAfter = showAll ? after : after.slice(0, 4);
  const examReady = exam && !cur && !isDone(exam);

  return (
    <div className="max-w-[520px] mx-auto">
      <div className="flex items-center gap-3 mb-3">
        <button onClick={() => go('learn')} aria-label="Назад на карту" className="w-11 h-11 rounded-2xl border-[1.5px] border-line bg-card flex items-center justify-center shrink-0"><ArrowLeft size={20} strokeWidth={2.4} /></button>
        <div className="min-w-0">
          <p className="text-[12px] font-bold uppercase tracking-[.08em] text-muted truncate">{lv ? <><Sr text={lv.district} /> · место {k} из {n}</> : `Урок ${lesson.number}`}</p>
          <h1 className="font-display text-[22px] font-extrabold leading-tight">{PLACE_RU[lesson.number] || <Sr text={lesson.title} />}</h1>
          {PLACE_RU[lesson.number] && <p className="text-[14px] font-semibold text-muted leading-tight"><Sr text={lesson.title} /></p>}
        </div>
      </div>

      <section className="rounded-3xl bg-accent text-white p-4 flex flex-col gap-2.5">
        <div className="flex items-center gap-3">
          <span className="w-11 h-11 rounded-2xl bg-white/20 flex items-center justify-center shrink-0"><Icon size={22} strokeWidth={2.4} /></span>
          <div className="flex-1 min-w-0">
            <p className="font-display text-[16px] font-bold">{cur ? `${done.length} из ${steps.length} шагов` : 'Место пройдено ✓'}</p>
          </div>
        </div>
        <div className="h-2 rounded-full bg-white/25 overflow-hidden"><div className="h-full rounded-full bg-white" style={{ width: `${Math.max(pct * 100, 2)}%` }} /></div>
      </section>

      <div className={cx('grid gap-2 mt-3', lesson.dialogs?.length ? 'grid-cols-3' : 'grid-cols-2')} aria-label="Справочник места">
        <RefBtn icon={BookOpen} label="Слова" onClick={() => go(`ref-${lesson.id}-vocab`)} />
        {lesson.dialogs?.length > 0 && <RefBtn icon={MessagesSquare} label="Диалоги" onClick={() => go(`ref-${lesson.id}-dialog`)} />}
        <RefBtn icon={Puzzle} label="Грамматика" onClick={() => go(`ref-${lesson.id}-grammar`)} />
      </div>

      <section aria-label="Шаги места" className="relative mt-4 flex flex-col gap-1.5">
        <div className="absolute left-[13px] top-4 bottom-6 w-[3px]" style={{ background: 'repeating-linear-gradient(rgb(var(--line2)) 0 6px, transparent 6px 12px)' }} aria-hidden />

        {done.length > 0 && (
          <div className="relative">
            <button onClick={() => setShowDone((v) => !v)} aria-expanded={showDone} className="w-full flex items-center gap-3 min-h-[48px] text-left">
              <span className="w-7 flex justify-center"><span className="w-[22px] h-[22px] rounded-full bg-ok text-white flex items-center justify-center"><Check size={13} strokeWidth={4} /></span></span>
              <span className="flex-1 min-w-0">
                <span className="block text-[14.5px] font-bold text-ok-ink">{done.length} {plural(done.length, 'шаг пройден', 'шага пройдено', 'шагов пройдено')}</span>
              </span>
              <ChevronDown size={18} className={cx('text-muted transition-transform shrink-0', showDone && 'rotate-180')} />
            </button>
            {showDone && done.map((u) => <StepRow key={u.id} u={u} state="done" onClick={() => startUnit(u)} res={st.units[u.id]} />)}
          </div>
        )}

        {cur && (
          <div className="relative rounded-2xl bg-card border-2 border-accent p-3 flex flex-col gap-2.5 my-1">
            <div className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-xl bg-accent-soft flex items-center justify-center shrink-0">{React.createElement(UNIT_ICON[cur.type], { size: 20, strokeWidth: 2.3, className: 'text-accent-ink' })}</span>
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-[.08em] text-accent-ink">Шаг {curIdx + 1}</p>
                <p className="font-display text-[15px] font-bold leading-tight">{cur.titleSr ? <Sr text={cur.title} /> : cur.title}</p>
                <p className="text-[12px] text-muted font-semibold">{UNIT_META[cur.type].label} · ≈{UNIT_META[cur.type].min} мин</p>
              </div>
            </div>
            <button onClick={() => startUnit(cur)} className="btn3d h-12 rounded-2xl bg-accent text-white text-[15.5px] font-bold">{done.length ? 'Продолжить' : 'Начать'}</button>
          </div>
        )}

        {visibleAfter.map((u) => <StepRow key={u.id} u={u} state="locked" />)}
        {after.length > 4 && (
          <button onClick={() => setShowAll((v) => !v)} className="relative ml-10 self-start h-10 px-3 rounded-xl bg-map text-[13px] font-bold text-muted">
            {showAll ? 'Свернуть' : `+ ещё ${after.length - 4} ${plural(after.length - 4, 'шаг', 'шага', 'шагов')}`}
          </button>
        )}

        {exam && (
          <button disabled={!examReady && !isDone(exam)} onClick={() => startUnit(exam)} className="relative flex items-center gap-3 min-h-[60px] text-left disabled:cursor-default">
            <span className="w-7 flex justify-center"><span className={cx('w-6 h-6 rounded-[7px] rotate-45', isDone(exam) ? 'bg-ok' : examReady ? 'bg-accent anim-pulse' : 'bg-night')} /></span>
            <span className="flex-1 min-w-0">
              <span className="block text-[14.5px] font-bold">{exam.title}</span>
              <span className="block text-[12px] text-muted font-semibold">{isDone(exam) ? `Сдан · ${Math.round((st.units[exam.id].best || 0) * 100)}%` : examReady ? 'Нужно 80%' : 'После всех шагов'}</span>
            </span>
          </button>
        )}
      </section>

    </div>
  );
}

function RefBtn({ icon: I, label, onClick }) {
  return (
    <button onClick={onClick} className="h-11 rounded-xl border-[1.5px] border-line bg-card text-[13px] font-bold inline-flex items-center justify-center gap-1.5">
      <I size={16} strokeWidth={2.3} />{label}
    </button>
  );
}

function StepRow({ u, state, onClick, res }) {
  const Icon = UNIT_ICON[u.type];
  const inner = (
    <>
      <span className="w-7 flex justify-center">
        {state === 'done'
          ? <span className="w-[18px] h-[18px] rounded-full bg-ok text-white flex items-center justify-center"><Check size={11} strokeWidth={4} /></span>
          : <span className="w-4 h-4 rounded-full bg-card border-[2.5px] border-dashed border-line2" />}
      </span>
      <span className="w-9 h-9 rounded-[11px] bg-card border-[1.5px] border-line flex items-center justify-center shrink-0"><Icon size={18} strokeWidth={2.2} className={state === 'done' ? TYPE_COLOR[u.type] : 'text-faint'} /></span>
      <span className="flex-1 min-w-0">
        <span className={cx('block text-[14px] font-bold truncate', state !== 'done' && 'text-ink/75')}>{u.titleSr ? <Sr text={u.title} /> : u.title}</span>
      </span>
      {state === 'done' ? <span className="text-[12px] font-bold text-ok-ink tabular-nums shrink-0 inline-flex items-center gap-1"><RotateCcw size={13} />{res?.best != null ? `${Math.round(res.best * 100)}%` : ''}</span> : <Lock size={14} className="text-faint shrink-0" />}
    </>
  );
  return state === 'done'
    ? <button onClick={onClick} aria-label={`Повторить шаг: ${u.title}`} className="relative w-full flex items-center gap-3 min-h-[50px] text-left">{inner}</button>
    : <div className="relative flex items-center gap-3 min-h-[50px]" aria-label={`${u.title} — закрыто`}>{inner}</div>;
}
