import React, { useState } from 'react';
import { ArrowLeft, Check, ChevronDown, ChevronRight, RotateCcw, BookOpen, MessagesSquare, Puzzle, Library, Flag } from 'lucide-react';
import { Sr, cx, Sheet, Row } from './ui.jsx';
import { ReportSheet } from './Report.jsx';
import { UNIT_ICON, plural, UnitTitle } from './Home.jsx';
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

  const left = steps.filter((u) => !isDone(u)).reduce((a, u) => a + (UNIT_META[u.type]?.min || 5), 0);
  const [refOpen, setRefOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);

  return (
    <div className="max-w-[520px] mx-auto">
      <div className="flex items-start gap-3 mb-4">
        <button onClick={() => go('learn')} aria-label="Назад на карту" className="w-11 h-11 -ml-1 rounded-2xl flex items-center justify-center shrink-0 text-ink active:bg-ink/[.06]"><ArrowLeft size={24} strokeWidth={2.4} /></button>
        <div className="min-w-0 pt-0.5">
          <h1 className="font-display text-[24px] font-extrabold leading-tight">{PLACE_RU[lesson.number] || <Sr text={lesson.title} />}</h1>
          <p className="text-[14px] font-semibold text-muted leading-snug">
            {PLACE_RU[lesson.number] && <><Sr text={lesson.title} /> · </>}
            {lv ? <><Sr text={lv.district} />, место {k} из {n}</> : `Урок ${lesson.number}`}
          </p>
        </div>
      </div>

      <div className="mb-4">
        <div className="flex items-baseline justify-between gap-2 mb-1.5">
          <p className="text-[14px] font-bold">{cur ? `${done.length} из ${steps.length} ${plural(steps.length, 'шага', 'шагов', 'шагов')}` : 'Все шаги пройдены'}</p>
          {cur && <p className="text-[13px] font-semibold text-muted">≈{left >= 60 ? `${Math.floor(left / 60)} ч${left % 60 >= 5 ? ` ${Math.round(left % 60 / 5) * 5} мин` : ''}` : `${left} мин`} осталось</p>}
        </div>
        <div className="h-2 rounded-full bg-ink/[.07] overflow-hidden"><div className="h-full rounded-full bg-ok" style={{ width: `${Math.max(pct * 100, 2)}%` }} /></div>
      </div>

      <button type="button" onClick={() => setRefOpen(true)} className="w-full flex items-center gap-3 rounded-2xl border-[1.5px] border-line bg-card px-3 py-2.5 text-left active:bg-ink/[.03]">
        <span className="w-9 h-9 rounded-xl bg-accent-soft text-accent-ink flex items-center justify-center shrink-0"><Library size={18} strokeWidth={2.3} /></span>
        <span className="flex-1 min-w-0">
          <span className="block text-[15px] font-bold leading-tight">Справочник урока</span>
          <span className="block text-[12.5px] text-muted leading-tight">{lesson.dialogs?.length ? 'слова, диалоги, грамматика' : 'слова и грамматика'}</span>
        </span>
        <ChevronRight size={18} className="text-faint shrink-0" />
      </button>
      {refOpen && (
        <Sheet title="Справочник урока" onClose={() => setRefOpen(false)}>
          <div className="divide-y-[1.5px] divide-line/70 -mx-1">
            <Row icon={<BookOpen size={19} />} title="Слова" value={`${lesson.vocab.filter((w) => w.id).length}`} onClick={() => go(`ref-${lesson.id}-vocab`)} />
            {lesson.dialogs?.length > 0 && <Row icon={<MessagesSquare size={19} />} title="Диалоги" value={`${lesson.dialogs.length}`} onClick={() => go(`ref-${lesson.id}-dialog`)} />}
            <Row icon={<Puzzle size={19} />} title="Грамматика" onClick={() => go(`ref-${lesson.id}-grammar`)} />
            <Row icon={<Flag size={19} />} title="Сообщить об ошибке" onClick={() => { setRefOpen(false); setReportOpen(true); }} />
          </div>
        </Sheet>
      )}
      {reportOpen && <ReportSheet ctx={{ where: `урок ${lesson.id} · ${PLACE_RU[lesson.number] || lesson.title}` }} store={store} onClose={() => setReportOpen(false)} />}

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
                <p className="font-display text-[16px] font-bold leading-tight">{mainOf(cur)}</p>
                <p className="text-[12.5px] text-muted font-semibold">{metaOf(cur)} · ≈{UNIT_META[cur.type].min} мин</p>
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

/** Главная строка шага — по-русски; сербское название диалога/истории уходит во вторую строку */
function mainOf(u) {
  if (u.titleSr && u.sub) return u.sub;
  return <UnitTitle u={u} />;
}
function metaOf(u) {
  const label = UNIT_META[u.type]?.label || '';
  if (u.type === 'words') return `${label}${u.part ? ` · часть ${u.part}` : ''} · ${u.words.length} шт.`;
  if (u.titleSr && u.sub) return <>{label} · <Sr text={u.title} hl={false} /></>;
  return label;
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
        <span className={cx('block text-[14.5px] font-bold truncate leading-tight', state !== 'done' && 'text-ink/75')}>{mainOf(u)}</span>
        <span className="block text-[12.5px] text-muted font-semibold truncate leading-tight mt-0.5">{metaOf(u)}</span>
      </span>
      {state === 'done' ? <span className="text-[12px] font-bold text-ok-ink tabular-nums shrink-0 inline-flex items-center gap-1"><RotateCcw size={13} />{res?.best != null ? `${Math.round(res.best * 100)}%` : ''}</span> : null}
    </>
  );
  return state === 'done'
    ? <button onClick={onClick} aria-label={`Повторить шаг: ${u.title}`} className="relative w-full flex items-center gap-3 min-h-[50px] text-left">{inner}</button>
    : <div className="relative flex items-center gap-3 min-h-[50px]" aria-label={`${u.title} — закрыто`}>{inner}</div>;
}
