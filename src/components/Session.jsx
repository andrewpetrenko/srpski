import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LevelUp } from './Levels.jsx';
import { levelForExam } from '../lib/levels.js';
import { X, Volume2, Check, ArrowRight, RotateCcw, Sparkles, Eye, AlertCircle, Clock, Target, Lightbulb, Flame, Zap, Turtle, BookOpenText, VolumeX, ChevronDown } from 'lucide-react';
import Mascot, { MascotSays } from './Mascot.jsx';
import { sfx, confetti } from '../lib/fx.js';
import { XP_CORRECT, XP_FINISH, XP_PERFECT } from '../lib/game.js';
import { Sr, Rich, SpeakBtn, Button, LetterPad, cx, useScript, letter, AccWord } from './ui.jsx';
import { GrammarCard } from './Grammar.jsx';
import { DialogLines } from './Dialog.jsx';
import { StoryReader } from './Story.jsx';
import { evaluate, normalize, strip } from '../lib/check.js';
import { toCyr } from '../lib/mywords.js';
import { toLatin } from '../lib/translit.js';
import { speak, speakQueue } from '../lib/speech.js';
import { dayKey } from '../lib/srs.js';
import { Cevap, Plate } from './Icons.jsx';
import { todayGoal } from '../lib/game.js';
import { plural, UnitTitle } from './Home.jsx';
import { canListen } from '../lib/listen.js';
import { ReportLink, ReportSheet } from './Report.jsx';
import { ReminderNudge } from './Reminders.jsx';
import { MedalArt, FlameArt } from './Awards.jsx';
import { useSpeechCheck, SpeechPanel } from './SpeechCheck.jsx';

const GRADED = new Set(['choice', 'tiles', 'type']);

/** Реально видимая область (учитывает открытую клавиатуру и панели браузера) */
function useViewportBox() {
  const read = () => {
    const vv = window.visualViewport;
    return { h: Math.round(vv ? vv.height : window.innerHeight), top: Math.round(vv ? vv.offsetTop : 0) };
  };
  const [box, setBox] = useState(read);
  useEffect(() => {
    const vv = window.visualViewport;
    const on = () => setBox(read());
    vv?.addEventListener('resize', on); vv?.addEventListener('scroll', on); window.addEventListener('resize', on);
    return () => { vv?.removeEventListener('resize', on); vv?.removeEventListener('scroll', on); window.removeEventListener('resize', on); };
  }, []);
  return box;
}
const PRAISE = ['Верно!', 'Отлично!', 'Браво!', 'Супер!', 'Так держать!'];

/**
 * Занятие: задания по одному, мгновенная обратная связь,
 * ошибки возвращаются в конец очереди (освоение до верного ответа).
 */
const MAX_RETRY = 4; // повторов в конце шага не больше, чтобы шаг не раздувался

export default function Session({ title, tasks, unitId, store, onClose, nextUnit, onNextUnit, onRetry, goals, lessonId, onFinished }) {
  const [queue, setQueue] = useState(tasks);
  const [idx, setIdx] = useState(0);
  const [fb, setFb] = useState(null);       // { ok, status, body, speak }
  const [action, setAction] = useState(null); // { label, disabled, onClick, secondary }
  const [stats, setStats] = useState({ graded: 0, correct: 0, mistakes: [], best: 0 });
  const [combo, setCombo] = useState(0);
  const [confirmExit, setConfirmExit] = useState(false);
  const [finished, setFinished] = useState(false);
  const start = useRef(Date.now());

  const task = queue[idx];
  // счётчик — только вопросы (карточки слов, правила и чтение диалога не считаем)
  const isQ = (t) => t && (GRADED.has(t.type) || ['match', 'voiceReply', 'shadow'].includes(t.type));
  const qTotal = queue.filter(isQ).length;
  const qNow = Math.max(1, queue.slice(0, idx + 1).filter(isQ).length);
  const vbox = useViewportBox();
  const firstAttemptTotal = useMemo(() => tasks.filter((t) => GRADED.has(t.type)).length, [tasks]);

  // «Не могу слушать»: убираем задания на слух до конца сессии и выключаем их на час
  const [qv, setQv] = useState(0);
  const cantListen = useCallback(() => {
    const cur = queue[idx];
    store.setListenOff(Date.now() + 60 * 60 * 1000);
    setFb(null);
    setAction(null);
    gradedIdx.current = -1;
    const rest = queue.slice(idx + 1).filter((t) => !isAudioTask(t));
    if (cur?.type === 'listen') {
      // диалог на слух → сначала показываем текст диалога, потом вопросы
      const di = rest.findIndex((t) => t.type === 'dialog');
      if (di > 0) rest.unshift(...rest.splice(di, 1));
    }
    const nq = [...queue.slice(0, idx), ...rest];
    setQueue(nq);
    setQv((v) => v + 1);
    if (idx >= nq.length) setFinished(true);
  }, [queue, idx, store]);

  const next = useCallback(() => {
    setFb(null);
    setAction(null);
    if (idx + 1 >= queue.length) {
      setFinished(true);
    } else setIdx((i) => i + 1);
  }, [idx, queue.length]);

  useEffect(() => {
    if (finished) {
      const acc = stats.graded ? stats.correct / stats.graded : 1;
      store.finishSession(unitId, acc);
      onFinished?.(acc, stats);
    }
  }, [finished]); // eslint-disable-line

  const gradedIdx = useRef(-1);
  const grade = useCallback((ok, info = {}) => {
    if (gradedIdx.current === idx) return;
    gradedIdx.current = idx;
    if (document.activeElement && 'blur' in document.activeElement) document.activeElement.blur(); // закрываем клавиатуру
    const t = queue[idx];
    if (!t.retry) {
      store.grade(t.key, ok);
      setStats((s) => ({
        graded: s.graded + 1,
        correct: s.correct + (ok ? 1 : 0),
        mistakes: ok ? s.mistakes : [...s.mistakes, { task: t, correct: info.correctText }],
        best: Math.max(s.best || 0, ok ? combo + 1 : 0),
      }));
    }
    if (!ok && !t.retry && !t.placement) setQueue((q) => (q.filter((x) => x.retry).length < MAX_RETRY ? [...q, { ...t, retry: true }] : q));
    const nextCombo = ok ? combo + 1 : 0;
    if (ok) sfx.correct(nextCombo); else sfx.wrong();
    // рубежи серии: 5 — огонёк и арпеджио, 10, 15… — ещё и конфетти
    const milestone = ok && nextCombo >= 5 && nextCombo % 5 === 0;
    if (milestone) { sfx.combo(nextCombo); if (nextCombo >= 10) confetti(1400, { count: 70, y: 0.75 }); }
    setCombo(nextCombo);
    setFb({ ok, combo: nextCombo, milestone, xp: ok && !t.retry ? XP_CORRECT : 0, status: info.status || (ok ? 'correct' : 'wrong'), correct: info.correctText, again: !!t.retry, body: info.body, speak: info.speak, praise: PRAISE[Math.floor(Math.random() * PRAISE.length)] });
  }, [queue, idx, store, combo]);

  // клавиатура: Enter — главное действие
  useEffect(() => {
    const onKey = (e) => {
      if (confirmExit) { if (e.key === 'Escape') setConfirmExit(false); return; }
      if (e.key === 'Escape') { setConfirmExit(true); return; }
      if (e.key !== 'Enter' || e.isComposing) return;
      if (finished) return;
      e.preventDefault();
      if (fb) next();
      else if (action && !action.disabled) action.onClick();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fb, action, next, confirmExit, finished]);

  useEffect(() => { document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = ''; }; }, []);

  const progress = finished ? 1 : Math.min(1, idx / queue.length);

  // «Сообщить об ошибке»: снимок текста задания на экране + что известно о шаге
  const bodyRef = useRef(null);
  const [report, setReport] = useState(null);
  const openReport = () => {
    const el = bodyRef.current;
    const typed = el ? [...el.querySelectorAll('input, textarea')].map((i) => i.value).filter(Boolean) : [];
    const screen = (el?.innerText || '').replace(/Сообщить об ошибке/g, '').replace(/\s+/g, ' ').trim();
    setReport({
      where: lessonId ? `урок ${lessonId}` : 'повторение',
      unit: unitId || '',
      taskType: task ? `${task.type}${task.kind ? `/${task.kind}` : ''}` : '',
      prompt: screen.slice(0, 400),
      correct: typeof fb?.correct === 'string' ? fb.correct : '',
      answer: typed.length ? typed.join(' / ') : fb ? (fb.ok ? 'ответ засчитан' : 'ответ не засчитан') : 'ещё не отвечал',
    });
  };

  return (
    <div
      className="group fixed inset-x-0 top-0 z-40 bg-paper flex flex-col overflow-hidden"
      style={{ height: vbox.h, transform: `translateY(${vbox.top}px)` }}
      data-compact={vbox.h < 740 ? '' : undefined}
      data-tiny={vbox.h < 600 ? '' : undefined}
      role="dialog" aria-label={typeof title === "string" ? title : "Занятие"}
    >
      {/* шапка занятия */}
      <div className="shrink-0 bg-paper">
        <div className="max-w-2xl mx-auto px-4 h-14 group-data-[compact]:h-11 group-data-[tiny]:h-9 flex items-center gap-3">
          <button onClick={() => (finished ? onClose() : setConfirmExit(true))} className="w-9 h-9 -ml-2 rounded-full flex items-center justify-center text-muted hover:text-ink hover:bg-ink/[.05]" aria-label="Выйти из занятия">
            <X size={22} />
          </button>
          <div className="relative flex-1 h-4 flex items-center" role="progressbar" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100}>
            <div className="absolute inset-x-0 h-1.5 rounded-full" style={{ background: 'repeating-linear-gradient(90deg, rgb(var(--line2)) 0 8px, transparent 8px 13px)' }} />
            <div className="absolute left-0 h-1.5 rounded-full bg-accent transition-all duration-500" style={{ width: `${Math.max(progress * 100, 3)}%` }} />
            <div className="absolute w-4 h-4 rounded-full bg-accent border-[3px] border-paper transition-all duration-500" style={{ left: `calc(${Math.max(progress * 100, 3)}% - 8px)` }} />
            <div className="absolute -right-0.5 w-3.5 h-3.5 rounded-[4px] rotate-45 bg-night" />
          </div>
          {!finished && qTotal > 0 && <span className="text-[12.5px] font-bold text-muted tabular-nums min-w-[34px] text-right" aria-label={`Вопрос ${qNow} из ${qTotal}`}>{qNow}/{qTotal}</span>}
          {!finished && combo >= 3 && <ComboBadge key={combo} n={combo} small />}
          {!finished && task?.retry && combo < 3 && <span className="text-[12px] font-extrabold text-warn-ink bg-warn-soft rounded-full px-2.5 py-1 whitespace-nowrap">ещё попытка</span>}
        </div>
      </div>

      {/* тело */}
      <div ref={bodyRef} className="flex-1 overflow-y-auto flex flex-col">
        <div className="w-full flex-1 flex flex-col max-w-xl mx-auto px-4 pt-5 pb-5 group-data-[compact]:pt-3 group-data-[compact]:pb-3 group-data-[tiny]:pt-1 group-data-[tiny]:pb-2">
          {finished && onFinished ? null : finished ? (
            <Summary
              stats={stats} total={firstAttemptTotal} start={start.current} store={store}
              onClose={onClose} nextUnit={nextUnit} onNextUnit={onNextUnit} onRetry={onRetry} unitId={unitId} goals={goals} lessonId={lessonId}
            />
          ) : task ? (
            <>
              <CantListenCtx.Provider value={fb ? null : cantListen}><TaskView key={`${idx}-${qv}`} task={task} locked={!!fb} grade={grade} next={next} setAction={setAction} store={store} /></CantListenCtx.Provider>
              <div className="flex justify-center pt-3 -mb-2 group-data-[tiny]:pt-1"><ReportLink onClick={openReport} /></div>
            </>
          ) : null}
        </div>
      </div>

      {/* подвал: действие или обратная связь */}
      {!finished && (
        fb ? <FeedbackSheet fb={fb} onNext={next} /> : action && (
          <div className="shrink-0 border-t-2 border-line/70 bg-paper">
            <div className="max-w-xl mx-auto px-4 py-3 pb-[max(12px,env(safe-area-inset-bottom))] group-data-[compact]:py-2 group-data-[compact]:pb-[max(8px,env(safe-area-inset-bottom))] flex items-center gap-2">
              {action.secondary && <Button variant="ghost" onClick={action.secondary.onClick}>{action.secondary.icon}{action.secondary.label}</Button>}
              <Button className="flex-1 h-14 text-[17px] group-data-[compact]:h-12 group-data-[compact]:text-[16px] group-data-[tiny]:h-11" disabled={action.disabled} onClick={action.onClick}>{action.label}</Button>
            </div>
          </div>
        )
      )}

      {report && <ReportSheet ctx={report} store={store} onClose={() => setReport(null)} />}

      {confirmExit && (
        <div className="fixed inset-0 z-50 bg-ink/30 flex items-end sm:items-center justify-center" onClick={() => setConfirmExit(false)}>
          <div className="bg-card w-full sm:max-w-sm rounded-t-2xl sm:rounded-2xl p-5 pb-[max(20px,env(safe-area-inset-bottom))]" onClick={(e) => e.stopPropagation()}>
            <p className="text-[18px] font-semibold">Прервать занятие?</p>
            <p className="text-[15px] text-muted mt-1">Ответы уже учтены в повторении, но занятие не засчитается как пройденное.</p>
            <div className="flex flex-col gap-2 mt-5">
              <Button onClick={() => setConfirmExit(false)}>Продолжить занятие</Button>
              <Button variant="ghost" className="text-err" onClick={onClose}>Выйти</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function TaskView(props) {
  const { task } = props;
  switch (task.type) {
    case 'intro': return <Intro {...props} />;
    case 'context': return <Context {...props} />;
    case 'rule': return <Rule {...props} />;
    case 'dialog': return <DialogRead {...props} />;
    case 'story': return <StoryTask {...props} />;
    case 'listen': return <ListenDialog {...props} />;
    case 'shadow': return <Shadow {...props} />;
    case 'voiceReply': return <VoiceReply {...props} />;
    case 'choice': return <Choice {...props} />;
    case 'match': return <Match {...props} />;
    case 'tiles': return <Tiles {...props} />;
    case 'type': return <TypeTask {...props} />;
    default: return null;
  }
}

const Ask = ({ children, icon }) => (
  <p className="flex items-center gap-1.5 text-[22px] font-black leading-tight mb-5 group-data-[compact]:text-[18px] group-data-[compact]:mb-3 group-data-[tiny]:text-[16px] group-data-[tiny]:mb-2">{icon}{children}</p>
);

// ---------- слова в тексте ----------
// после карточек: все примеры шага подряд, новые слова выделены — сначала увидеть, потом отвечать
const ctxKey = (t) => strip(normalize(toCyr(t)));
const ctxStem = (k) => (k.length > 5 ? k.slice(0, -2) : k.length > 3 ? k.slice(0, -1) : k);
function Highlight({ text, targets }) {
  const parts = text.split(/([\p{L}]+)/u);
  return <>{parts.map((p, i) => {
    const k = ctxKey(p);
    const hit = k.length > 1 && targets.some((t) => t === k || (k.length > 3 && ctxStem(t) === ctxStem(k)) || (t.length > 3 && k.startsWith(t) && k.length - t.length <= 3));
    return hit ? <b key={i} className="text-accent-ink bg-accent-soft rounded px-0.5"><Sr text={p} hl={false} /></b> : <Sr key={i} text={p} hl={false} />;
  })}</>;
}
function Context({ task, next, setAction }) {
  const [playing, setPlaying] = useState(-1);
  const stop = useRef(null);
  const targets = task.words.flatMap((w) => (w.sr.match(/[\p{L}]+/gu) || []).map(ctxKey)).filter((k) => k.length > 1);
  useEffect(() => { setAction({ label: 'Дальше — проверим', onClick: next }); return () => stop.current?.(); }, []); // eslint-disable-line
  const playAll = () => {
    stop.current?.();
    if (playing >= 0) { setPlaying(-1); return; }
    stop.current = speakQueue(task.words.map((w) => w.ex.sr), (k) => setPlaying(k));
  };
  return (
    <div>
      <div className="flex items-center gap-2 mb-1">
        <span className="px-3 py-1.5 rounded-xl bg-violet-soft text-violet-ink text-[14px] font-black inline-flex items-center gap-1.5"><BookOpenText size={16} /> Слова в тексте</span>
        <button onClick={playAll} className={cx('ml-auto h-10 px-3 rounded-xl inline-flex items-center gap-1.5 font-extrabold text-[14px] text-white btn3d [--sh:#1E4FA8]', playing >= 0 ? 'bg-err' : 'bg-accent')}>
          {playing >= 0 ? <><X size={17} strokeWidth={3} />Стоп</> : <><Volume2 size={17} strokeWidth={2.6} />Всё подряд</>}
        </button>
      </div>
      <p className="text-[14.5px] text-muted mb-4 group-data-[compact]:mb-2">Прочитай фразы с новыми словами — дальше будут вопросы по ним</p>
      <div className="space-y-2.5 group-data-[compact]:space-y-1.5">
        {task.words.map((w, i) => (
          <div key={w.id} className={cx('flex items-start gap-2 rounded-2xl bg-card chunk px-4 py-3 group-data-[compact]:py-2 transition-colors', playing === i && '!border-accent')}>
            <div className="flex-1 min-w-0">
              <p className="text-[17px] group-data-[compact]:text-[15.5px] font-semibold leading-snug"><Highlight text={w.ex.sr} targets={targets} /></p>
              <p className="text-[14px] text-muted leading-snug mt-0.5">{w.ex.ru}</p>
            </div>
            <SpeakBtn text={w.ex.sr} size={16} className="w-8 h-8 shrink-0" />
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------- знакомство ----------

const ACC_HINT = 'srpski-acc-hint';

function Intro({ task, next, setAction, store }) {
  const w = task.word;
  const [hint] = useState(() => { try { return !localStorage.getItem(ACC_HINT); } catch { return false; } });
  const targets = (w.sr.match(/[\p{L}]+/gu) || []).map(ctxKey).filter((k) => k.length > 1);
  useEffect(() => {
    setAction({ label: 'Дальше', onClick: () => { store.markSeen(task.key); next(); } });
    if (w.acc && hint) { try { localStorage.setItem(ACC_HINT, '1'); } catch { /* приватный режим */ } }
    const t = setTimeout(() => speak(w.sr), 350);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line
  return (
    <div>
      <div className="flex items-center gap-2 mb-4 group-data-[compact]:mb-2">
        <Mascot mood="curious" size={56} className="group-data-[compact]:hidden" />
        <span className="px-3 py-1.5 rounded-xl bg-violet-soft text-violet-ink text-[14px] font-black inline-flex items-center gap-1.5"><Sparkles size={16} /> Новое слово</span>
      </div>
      <div className="bg-card rounded-3xl chunk overflow-hidden anim-pop">
        <div className="p-5 group-data-[compact]:p-4">
          <div className="flex items-start gap-3">
            <div className="flex-1 min-w-0">
              <button type="button" onClick={() => speak(w.sr)} className="text-left block text-[34px] group-data-[compact]:text-[28px] font-black leading-[1.15] break-words">
                <AccWord text={w.acc || w.sr} />
              </button>
              <p className="text-[19px] group-data-[compact]:text-[17px] font-bold text-muted leading-snug mt-1">{w.ru}</p>
            </div>
            <div className="flex gap-1.5 shrink-0 pt-1">
              <button type="button" onClick={() => speak(w.sr, 0.55)} aria-label="Медленно" title="Медленно" className="w-11 h-11 rounded-full bg-ink/[.06] text-muted flex items-center justify-center active:scale-95 transition"><Turtle size={20} strokeWidth={2.3} /></button>
              <button type="button" onClick={() => speak(w.sr)} aria-label="Послушать" title="Послушать" className="w-11 h-11 rounded-full bg-accent-soft text-accent-ink flex items-center justify-center active:scale-95 transition"><Volume2 size={21} strokeWidth={2.4} /></button>
            </div>
          </div>
          {w.gram?.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-3">
              {w.gram.map((g) => <span key={g} className="text-[12.5px] font-bold text-muted bg-ink/[.06] px-2.5 py-1 rounded-lg"><Rich text={g} /></span>)}
            </div>
          )}
          {w.note && <p className="text-[14.5px] text-muted mt-2"><Rich text={w.note} /></p>}
          {w.acc && hint && <p className="text-[12.5px] font-bold text-faint mt-3">Подчёркнута ударная гласная</p>}
        </div>
        {w.ex && (
          <div className="group-data-[tiny]:hidden flex items-start gap-2 bg-ink/[.035] border-t-[1.5px] border-line/60 px-5 py-3.5 group-data-[compact]:py-2.5">
            <div className="flex-1 min-w-0">
              <p className="text-[16.5px] leading-snug"><Highlight text={w.ex.sr} targets={targets} /></p>
              <p className="text-[14.5px] text-muted mt-0.5 leading-snug">{w.ex.ru}</p>
            </div>
            <SpeakBtn text={w.ex.sr} size={16} className="w-9 h-9" label="Послушать пример" />
          </div>
        )}
      </div>
    </div>
  );
}

function Rule({ task, next, setAction }) {
  useEffect(() => { setAction({ label: 'Понятно, к практике', onClick: next }); }, []); // eslint-disable-line
  return (
    <div>
      {task.card.culture && !task.say
        ? <MascotSays sr="Српска култура!" ru="Немного о том, как живут и общаются сербы" size={64} className="mb-2" />
        : task.say
        ? <MascotSays sr={task.say.sr} ru={task.say.ru} size={64} className="mb-2" />
        : <MascotSays sr="Мало граматике!" ru="Немного грамматики — коротко и по делу" mood="think" size={64} className="mb-2" />}
      <GrammarCard g={task.card} />
    </div>
  );
}

function DialogRead({ task, next, setAction }) {
  useEffect(() => { setAction({ label: 'Прочитал(а), к заданиям', onClick: next }); }, []); // eslint-disable-line
  return (
    <div>
      {task.after
        ? <MascotSays sr="Сада читај!" ru="Теперь с текстом: проверь, всё ли ты понял на слух" size={64} className="mb-2" />
        : <MascotSays sr="Слушај и читај!" ru="Нажми на реплику — увидишь перевод" size={64} className="mb-2" />}
      <DialogLines d={task.dialog} />
    </div>
  );
}

function StoryTask({ task, next, setAction, store }) {
  useEffect(() => { setAction({ label: 'Прочитал(а), к вопросам', onClick: next }); }, []); // eslint-disable-line
  return (
    <div>
      <p className="text-[12px] font-black text-violet-ink uppercase tracking-wide">История</p>
      <h2 className="font-display font-black text-[24px] leading-tight"><Sr text={task.story.title} hl={false} /></h2>
      <p className="text-[14.5px] text-muted mb-4">{task.story.titleRu}</p>
      <StoryReader story={task.story} lessons={task.lessons} store={store} />
    </div>
  );
}

// ---------- сначала на слух ----------

function ListenDialog({ task, next, setAction }) {
  const d = task.dialog;
  const lines = d.lines.map((l, i) => ({ ...l, i })).filter((l) => l.sr);
  const [playing, setPlaying] = useState(-1);
  const [plays, setPlays] = useState(0);
  const [slow, setSlow] = useState(false);
  const stopRef = useRef(null);
  const sides = useMemo(() => {
    const order = [];
    lines.forEach((l) => l.s && !order.includes(l.s) && order.push(l.s));
    return Object.fromEntries(order.map((s, i) => [s, i % 2 ? 'right' : 'left']));
  }, [d]); // eslint-disable-line

  const play = () => {
    if (playing >= 0) { stopRef.current?.(); return; }
    setPlays((n) => n + 1);
    stopRef.current = speakQueue(lines.map((l) => l.sr), (k) => setPlaying(k < 0 ? -1 : lines[k].i), slow ? 0.7 : 0.9);
  };
  useEffect(() => () => stopRef.current?.(), []);
  useEffect(() => { setAction({ label: plays ? 'К вопросам' : 'Сначала послушай', disabled: !plays, onClick: () => { stopRef.current?.(); next(); } }); }, [plays]); // eslint-disable-line

  return (
    <div>
      <MascotSays sr="Прво слушај!" ru="Только на слух — текст откроется после вопросов. Можно слушать сколько угодно раз." mood="think" size={64} className="mb-3" />
      <div className="flex items-center justify-center gap-3 mb-5 group-data-[compact]:mb-3">
        <button onClick={play} className={cx('btn3d w-24 h-24 group-data-[compact]:w-16 group-data-[compact]:h-16 rounded-3xl text-white flex items-center justify-center', playing >= 0 ? 'bg-err [--sh:#1E4FA8]' : 'bg-accent [--sh:#1E4FA8]')} aria-label={playing >= 0 ? 'Остановить' : 'Слушать диалог'}>
          {playing >= 0 ? <X size={40} strokeWidth={3} /> : <Volume2 size={44} strokeWidth={2.4} />}
        </button>
        <button onClick={() => setSlow(!slow)} className={cx('h-11 px-4 rounded-2xl chunk chunk-press font-extrabold text-[14px] inline-flex items-center gap-1.5', slow ? '!border-accent bg-accent-soft text-accent-ink' : 'bg-card')}>
          <Turtle size={18} strokeWidth={2.4} /> Медленно
        </button>
      </div>
      <CantListen />
      <div className="space-y-2.5 group-data-[compact]:space-y-1.5" aria-hidden>
        {lines.map((l) => (
          <div key={l.i} className={cx('flex', l.s && sides[l.s] === 'right' ? 'justify-end' : 'justify-start')}>
            <div className={cx('max-w-[85%] rounded-2xl px-4 py-2.5 group-data-[compact]:py-1.5 group-data-[compact]:px-3 transition-all', playing === l.i ? 'bg-accent text-white scale-[1.02]' : 'bg-card chunk')}>
              {l.s && <p className={cx('text-[12px] font-black mb-0.5', playing === l.i ? 'text-white/80' : 'text-faint')}><Sr text={l.s} latin={d.forceLatin} /></p>}
              <p className="blur-[7px] select-none text-[16px]">{l.sr.replace(/\S/g, '•')}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------- повтори вслух ----------

function Shadow({ task, next, setAction, store }) {
  const mic = canListen() && store.state.voiceCheck !== false;
  const [manual, setManual] = useState(!mic);
  const [phase, setPhase] = useState('listen');
  const [n, setN] = useState(0);
  const sc = useSpeechCheck(task.sr);
  useEffect(() => { const t = setTimeout(() => speak(task.sr), 350); return () => clearTimeout(t); }, [n]); // eslint-disable-line
  useEffect(() => {
    if (!manual) {
      if (sc.state === 'done' && sc.result.ok) setAction({ label: 'Дальше', onClick: () => { store.grade(null, true); next(); } });
      else if (sc.state === 'done' || sc.state === 'error') setAction({
        label: 'Ещё раз', onClick: sc.start,
        secondary: { label: 'Пропустить', onClick: () => { store.grade(null, true); next(); } },
      });
      else setAction({
        label: sc.state === 'rec' ? 'Готово' : 'Сказать', onClick: sc.state === 'rec' ? sc.stop : sc.start,
        secondary: { label: 'Без микрофона', onClick: () => { sc.reset(); setManual(true); } },
      });
      return;
    }
    if (phase === 'listen') setAction({ label: 'Я повторил(а) вслух', onClick: () => setPhase('rate') });
    else setAction({
      label: 'Получилось похоже', onClick: () => { store.grade(null, true); next(); },
      secondary: { label: 'Ещё раз', icon: <RotateCcw size={17} />, onClick: () => { setPhase('listen'); setN((x) => x + 1); } },
    });
  }, [phase, manual, sc.state]); // eslint-disable-line
  useEffect(() => { if (sc.state === 'done' && sc.result.ok) sfx.correct?.(); }, [sc.state]); // eslint-disable-line
  return (
    <div>
      <MascotSays sr="Понови наглас!" ru={manual ? 'Послушай и повтори вслух — с той же интонацией. Можно медленно.' : 'Послушай, нажми на микрофон и повтори фразу.'} size={64} className="mb-3 group-data-[compact]:hidden" />
      <p className="hidden group-data-[compact]:block text-[18px] font-black mb-3">Повтори вслух <span className="text-muted font-bold text-[14px]">— с той же интонацией</span></p>
      <div className="bg-card rounded-3xl chunk p-6 group-data-[compact]:p-4 text-center">
        <Sr text={task.sr} latin={task.forceLatin} className="block text-[26px] group-data-[compact]:text-[21px] font-black leading-snug" />
        <p className="text-[16px] text-muted font-bold mt-2 group-data-[compact]:mt-1 group-data-[compact]:text-[15px]">{task.ru}</p>
        <div className="flex justify-center gap-2 mt-5 group-data-[compact]:mt-3">
          <button onClick={() => speak(task.sr)} className={cx('h-12 px-5 rounded-2xl font-extrabold inline-flex items-center gap-2', manual ? 'btn3d bg-accent text-white [--sh:#1E4FA8]' : 'chunk chunk-press bg-card')}><Volume2 size={19} strokeWidth={2.6} /> Ещё раз</button>
          <button onClick={() => speak(task.sr, 0.6)} className="h-12 px-4 rounded-2xl chunk chunk-press bg-card font-extrabold inline-flex items-center gap-1.5"><Turtle size={18} strokeWidth={2.4} /> Медленно</button>
        </div>
      </div>
      {!manual && <SpeechPanel sc={sc} forceLatin={task.forceLatin} />}
      {manual && phase === 'rate' && (
        <p className="mt-4 group-data-[compact]:mt-2 group-data-[compact]:text-[14px] group-data-[tiny]:hidden text-center text-[15px] font-bold text-muted anim-pop">Сравни с образцом: совпали ли ударение и мелодия фразы?</p>
      )}
    </div>
  );
}

function VoiceReply({ task, next, setAction, store }) {
  const [manual, setManual] = useState(false);
  const [shown, setShown] = useState(false);
  const sc = useSpeechCheck(task.reply.sr, 0.6);
  useEffect(() => { const t = setTimeout(() => speak(task.prompt.sr), 350); return () => clearTimeout(t); }, []); // eslint-disable-line
  const done = () => { store.grade(null, true); next(); };
  useEffect(() => {
    if (manual) { setAction({ label: 'Дальше', onClick: done }); return; }
    if (sc.state === 'done' && sc.result.ok) setAction({ label: 'Дальше', onClick: done });
    else if (sc.state === 'done' || sc.state === 'error') setAction({ label: 'Ещё раз', onClick: sc.start, secondary: { label: 'Пропустить', onClick: done } });
    else setAction({
      label: sc.state === 'rec' ? 'Готово' : 'Ответить', onClick: sc.state === 'rec' ? sc.stop : sc.start,
      secondary: { label: 'Без микрофона', onClick: () => { sc.reset(); setManual(true); setShown(true); } },
    });
  }, [manual, sc.state]); // eslint-disable-line
  useEffect(() => { if (sc.state === 'done' && sc.result.ok) sfx.correct?.(); }, [sc.state]); // eslint-disable-line
  const reveal = shown || sc.state === 'done';
  return (
    <div>
      <p className="text-[20px] group-data-[compact]:text-[18px] font-black mb-3">Ответь голосом</p>
      <div className="flex gap-2 items-start">
        <span className="shrink-0 w-9 h-9 rounded-full bg-violet-soft text-violet-ink font-black flex items-center justify-center text-[14px]">{(task.prompt.s || '?')[0]}</span>
        <div className="bg-card rounded-2xl rounded-tl-md chunk px-4 py-3 flex-1 min-w-0">
          <p className="text-[12px] font-bold text-muted">{task.prompt.s}</p>
          <p className="text-[18px] font-black leading-snug"><Sr text={task.prompt.sr} latin={task.forceLatin} /> <button onClick={() => speak(task.prompt.sr)} aria-label="Прослушать" className="inline-flex align-middle text-accent-ink"><Volume2 size={18} /></button></p>
          <p className="text-[14px] text-muted font-semibold">{task.prompt.ru}</p>
        </div>
      </div>
      <div className="mt-3 flex gap-2 items-start justify-end">
        <div className="bg-accent-soft rounded-2xl rounded-tr-md px-4 py-3 max-w-[85%]">
          <p className="text-[12px] font-bold text-accent-ink">Ты{task.reply.s ? ` (${task.reply.s})` : ''}: скажи по-сербски</p>
          <p className="text-[16px] font-bold leading-snug">«{task.reply.ru}»</p>
          {reveal ? (
            <p data-reply className="text-[16px] font-black mt-1 text-accent-ink"><Sr text={task.reply.sr} latin={task.forceLatin} /> <button onClick={() => speak(task.reply.sr)} aria-label="Прослушать ответ" className="inline-flex align-middle"><Volume2 size={17} /></button></p>
          ) : (
            <button onClick={() => setShown(true)} className="mt-1 text-[13px] font-bold text-accent-ink underline underline-offset-2">Подсказка</button>
          )}
        </div>
      </div>
      {!manual && <SpeechPanel sc={sc} forceLatin={task.forceLatin} idleText="Нажми на микрофон и ответь" />}
    </div>
  );
}

// ---------- выбор ----------

const CantListenCtx = React.createContext(null);
const isAudioTask = (t) => t && ((t.type === 'choice' && t.prompt?.audio) || (t.type === 'type' && t.kind === 'dictation') || t.type === 'listen');

/** Кнопка под заданием на слух: пропустить и выключить такие задания на час */
function CantListen() {
  const cant = React.useContext(CantListenCtx);
  if (!cant) return null;
  return (
    <div className="text-center mt-1 mb-3">
      <button type="button" onClick={cant} className="inline-flex items-center gap-1.5 h-10 px-3 rounded-xl text-[14.5px] font-bold text-muted hover:bg-ink/[.05]">
        <VolumeX size={17} /> Не могу слушать
      </button>
      <p className="text-[12px] text-faint -mt-1">задания на слух выключатся на час</p>
    </div>
  );
}

function Prompt({ p, forceLatin }) {
  const script = useScript();
  useEffect(() => { if (p.audio) { const t = setTimeout(() => speak(p.audio), 300); return () => clearTimeout(t); } }, []); // eslint-disable-line
  if (p.audio) {
    return (
      <>
      <div className="flex justify-center my-4 group-data-[compact]:my-2">
        <button onClick={() => speak(p.audio)} className="btn3d w-28 h-28 group-data-[compact]:w-20 group-data-[compact]:h-20 group-data-[tiny]:w-14 group-data-[tiny]:h-14 rounded-3xl bg-accent text-white flex items-center justify-center [--sh:#1E4FA8]" aria-label="Прослушать ещё раз">
          <Volume2 size={48} strokeWidth={2.4} />
        </button>
      </div>
      <CantListen />
      </>
    );
  }
  if (p.cloze !== undefined) {
    const [a, b] = p.cloze.split('___');
    return (
      <div className="mb-6 group-data-[compact]:mb-3">
        {p.speaker && <p className="text-[13px] font-semibold text-faint mb-1"><Sr text={p.speaker} latin={forceLatin} /></p>}
        <p className="text-[22px] leading-relaxed group-data-[compact]:text-[19px] group-data-[compact]:leading-snug">
          <Sr text={a} latin={forceLatin} />
          <span className={cx('inline-block border-b-[3px] border-accent align-baseline', p.letter ? 'min-w-[22px]' : 'min-w-[80px] mx-1')}>&nbsp;</span>
          <Sr text={b || ''} latin={forceLatin} />
          {p.base && <span className="ml-2 text-[16px] text-muted">(<Sr text={p.base} />)</span>}
        </p>
        {p.ru && <p className="text-[15px] text-muted mt-2">{p.ru}</p>}
      </div>
    );
  }
  if (p.sr) {
    return (
      <div className="flex items-center gap-2 mb-6 group-data-[compact]:mb-3">
        <Sr text={p.sr} className="text-[30px] group-data-[compact]:text-[24px] group-data-[tiny]:text-[21px] font-black leading-tight" />
        <SpeakBtn text={p.sr} />
      </div>
    );
  }
  return <p className="text-[26px] font-extrabold leading-snug mb-6 group-data-[compact]:text-[21px] group-data-[compact]:mb-3 group-data-[tiny]:text-[18px] group-data-[tiny]:mb-2">{p.ru}</p>;
}

function Choice({ task, locked, grade, setAction }) {
  const [sel, setSel] = useState(null);
  const selRef = useRef(null);
  selRef.current = sel;
  const script = useScript();
  const lat = task.forceLatin || script === 'lat';
  const conv = (o) => (o.sr ? (lat ? toLatin(o.sr) : o.sr) : o.text);

  const check = useCallback(() => {
    const sel = selRef.current;
    if (sel === null) return;
    const ok = sel === task.answer;
    if (ok) speak(task.speak);
    const correct = task.options[task.answer];
    grade(ok, {
      speak: task.speak,
      correctText: conv(correct),
      body: !ok && (
        <div>
          <p className="text-[12px] uppercase tracking-wide text-faint">Правильный ответ</p>
          <p className="text-[17px] font-medium" lang="sr">{conv(correct)}</p>
          {task.rule && <p className="text-[14.5px] text-ink/80 mt-2"><Rich text={task.rule} /></p>}
        </div>
      ),
    });
  }, [task]); // eslint-disable-line

  useEffect(() => { if (!locked) setAction({ label: 'Проверить', disabled: sel === null, onClick: check }); }, [sel, locked, check]); // eslint-disable-line

  useEffect(() => {
    const onKey = (e) => {
      if (locked) return;
      const n = Number(e.key);
      if (n >= 1 && n <= task.options.length) setSel(n - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [locked, task]);

  // ответы прижаты к низу — ближе к большому пальцу; если места нет, идут сразу под вопросом
  return (
    <div className="flex-1 flex flex-col">
      <Ask>{task.ask}</Ask>
      <Prompt p={task.prompt} forceLatin={task.forceLatin} />
      <div className="mt-auto pt-4 grid gap-2.5 group-data-[compact]:gap-2 group-data-[compact]:pt-2 group-data-[tiny]:gap-1.5 group-data-[tiny]:sm:grid-cols-2">
        {task.options.map((o, i) => {
          const isSel = sel === i;
          const state = locked ? (i === task.answer ? 'ok' : isSel ? 'bad' : 'dim') : isSel ? 'sel' : 'idle';
          return (
            <button
              key={i}
              disabled={locked}
              onClick={() => { setSel(i); sfx.tap(); }}
              className={cx('chunk chunk-press flex items-center gap-3 w-full text-left rounded-2xl px-4 min-h-[60px] py-2.5 text-[18px] group-data-[compact]:min-h-[48px] group-data-[compact]:py-1.5 group-data-[compact]:text-[16px] group-data-[tiny]:min-h-[42px] group-data-[tiny]:py-1 font-bold transition-colors',
                state === 'idle' && 'bg-card hover:bg-paper',
                state === 'sel' && '!border-accent bg-accent-soft text-accent-ink',
                state === 'ok' && '!border-ok bg-ok-soft text-ok-ink anim-jelly',
                state === 'bad' && '!border-err bg-err-soft text-err-ink anim-wiggle',
                state === 'dim' && 'bg-card opacity-50 group-data-[tiny]:hidden')}
            >
              <span className={cx('w-8 h-8 shrink-0 rounded-xl border-2 text-[14px] font-black flex items-center justify-center',
                state === 'sel' ? 'border-accent text-accent-ink' : state === 'ok' ? 'border-ok text-ok' : state === 'bad' ? 'border-err text-err' : 'border-line text-faint')}>
                {state === 'ok' ? <Check size={15} strokeWidth={3} /> : state === 'bad' ? <X size={15} strokeWidth={3} /> : i + 1}
              </span>
              <span lang={o.sr ? 'sr' : 'ru'}>{conv(o)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ---------- пары ----------

function Match({ task, next, setAction, store }) {
  const left = useMemo(() => [...task.pairs].sort(() => Math.random() - 0.5), [task]);
  const right = useMemo(() => [...task.pairs].sort(() => Math.random() - 0.5), [task]);
  const [a, setA] = useState(null);
  const [b, setB] = useState(null);
  const [done, setDone] = useState({});
  const [wrong, setWrong] = useState(null);
  const [errors, setErrors] = useState(0);
  const all = Object.keys(done).length === task.pairs.length;

  useEffect(() => {
    if (a !== null && b !== null) {
      if (a === b) {
        setDone((d) => ({ ...d, [a]: true }));
        const w = task.pairs.find((p) => p.id === a);
        speak(w.sr); sfx.match();
        setA(null); setB(null);
      } else {
        setWrong([a, b]); setErrors((e) => e + 1); sfx.wrong();
        const t = setTimeout(() => { setWrong(null); setA(null); setB(null); }, 600);
        return () => clearTimeout(t);
      }
    }
  }, [a, b]); // eslint-disable-line

  useEffect(() => {
    setAction(all ? { label: errors === 0 ? 'Без ошибок! Дальше' : 'Дальше', onClick: () => { store.grade(null, errors === 0); next(); } } : null);
  }, [all]); // eslint-disable-line

  const cell = (side, p) => {
    const id = p.id;
    const isDone = done[id];
    const isSel = side === 'l' ? a === id : b === id;
    const isWrong = wrong && (side === 'l' ? wrong[0] === id : wrong[1] === id);
    return (
      <button
        key={id}
        disabled={isDone || !!wrong}
        onClick={() => (side === 'l' ? setA(id) : setB(id))}
        className={cx('chunk chunk-press w-full h-full flex items-center justify-center text-center min-h-[60px] group-data-[compact]:min-h-[46px] group-data-[compact]:py-1 group-data-[compact]:text-[15px] rounded-2xl px-3 py-2 font-bold leading-snug transition-colors',
          (side === 'l' ? p.sr : p.ru).length > 22 ? 'text-[14.5px]' : 'text-[16.5px]',
          isDone ? '!border-ok/30 bg-ok-soft text-ok-ink opacity-60' :
            isWrong ? '!border-err bg-err-soft text-err-ink animate-[shake_.3s]' :
              isSel ? '!border-accent bg-accent-soft text-accent-ink' : 'bg-card hover:bg-paper')}
      >
        {side === 'l' ? <Sr text={p.sr} className="font-medium" /> : p.ru}
      </button>
    );
  };

  return (
    <div className="flex-1 flex flex-col">
      <Ask>Соедините пары</Ask>
      <div className="mt-auto pt-4 pb-6 group-data-[compact]:pb-2 grid grid-cols-2 auto-rows-fr gap-2.5 group-data-[compact]:gap-2">
        {left.flatMap((p, i) => [cell('l', p), right[i] && cell('r', right[i])])}
      </div>
    </div>
  );
}

// ---------- сборка фразы из плиток ----------

function Tiles({ task, locked, grade, setAction }) {
  const script = useScript();
  const lat = task.forceLatin || script === 'lat';
  const [picked, setPicked] = useState([]);
  const used = new Set(picked);
  const built = picked.map((id) => task.tiles.find((t) => t.id === id).text).join(' ');
  const builtRef = useRef('');
  builtRef.current = built;

  const check = useCallback(() => {
    const res = evaluate(builtRef.current, task.answers);
    const ok = res.status === 'correct';
    if (ok) speak(task.answer);
    grade(ok, { status: res.status, speak: task.answer, correctText: lat ? toLatin(task.answer) : task.answer, body: <Analysis res={res} item={{ answers: task.answers, rule: task.rule }} kind="translate" lat={lat} hideUser /> });
  }, [task, lat]); // eslint-disable-line

  useEffect(() => { if (!locked) setAction({ label: 'Проверить', disabled: picked.length === 0, onClick: check }); }, [picked, locked, check]); // eslint-disable-line

  const tileCls = 'chunk chunk-press h-12 px-4 group-data-[compact]:h-10 group-data-[compact]:px-3 group-data-[compact]:text-[16px] group-data-[tiny]:h-9 rounded-2xl bg-card text-[17px] font-extrabold transition-colors';
  return (
    <div>
      <Ask>{task.ask || 'Соберите фразу'}</Ask>
      {task.instruction && task.source && <p className="text-[14.5px] text-muted -mt-2 mb-4 group-data-[compact]:mb-2 group-data-[compact]:text-[13.5px] group-data-[tiny]:hidden"><Rich text={task.instruction} /></p>}
      {task.source && (task.sourceError ? <ErrorSentence sr={task.source} /> : (
        <div className="flex items-center gap-2 mb-2">
          <Sr text={task.source} className="text-[20px] font-medium" />
          <SpeakBtn text={task.source.replace(/[[\]]/g, '')} />
        </div>
      ))}
      {task.ru && (
        <div className="flex items-end gap-2 mb-4 group-data-[compact]:mb-2">
          <Mascot size={64} mood="think" className="shrink-0 group-data-[compact]:hidden" />
          <div className="relative mb-3 group-data-[compact]:mb-0 group-data-[compact]:py-2 group-data-[compact]:text-[17px] group-data-[tiny]:py-1.5 group-data-[tiny]:text-[16px] rounded-2xl chunk bg-card px-4 py-2.5 text-[19px] font-extrabold leading-snug">{task.ru}</div>
        </div>
      )}

      <div className={cx('min-h-[124px] py-3 group-data-[compact]:min-h-[100px] group-data-[compact]:py-2 group-data-[compact]:mb-3 group-data-[compact]:bg-none group-data-[tiny]:min-h-[56px] flex flex-wrap content-start gap-2 mb-6 border-b-2 border-line bg-[repeating-linear-gradient(transparent,transparent_59px,#E4E3EF_59px,#E4E3EF_61px)]', locked && '!min-h-0 !mb-3')}>
        {picked.length === 0 && <span className="text-faint text-[15px] self-center mx-auto">Нажимайте на слова ниже по порядку</span>}
        {picked.map((id) => {
          const t = task.tiles.find((x) => x.id === id);
          return (
            <button key={id} disabled={locked} onClick={() => { sfx.tap(); setPicked((p) => p.filter((x) => x !== id)); }} className={cx(tileCls, 'anim-pop')} lang="sr">
              {lat ? toLatin(t.text) : t.text}
            </button>
          );
        })}
      </div>

      <div className={cx('flex flex-wrap gap-2 justify-center', locked && 'hidden')}>
        {task.tiles.map((t) => (
          <button
            key={t.id}
            disabled={locked || used.has(t.id)}
            onClick={() => { sfx.tap(); setPicked((p) => [...p, t.id]); }}
            className={cx(tileCls, used.has(t.id) ? '!bg-ink/[.05] !text-transparent !border-transparent' : 'hover:border-accent')}
            lang="sr"
          >
            {lat ? toLatin(t.text) : t.text}
          </button>
        ))}
      </div>
    </div>
  );
}

function ErrorSentence({ sr }) {
  return (
    <div className="mb-5 rounded-2xl border-2 border-dashed border-err/50 bg-err-soft/60 px-4 py-3 flex items-center gap-3">
      <span className="w-9 h-9 rounded-xl bg-err text-white flex items-center justify-center shrink-0"><AlertCircle size={20} strokeWidth={2.6} /></span>
      <Sr text={sr} className="text-[21px] font-extrabold underline decoration-wavy decoration-err/70 underline-offset-[6px]" />
    </div>
  );
}

// ---------- письменный ответ ----------

const KIND_ASK = {
  fill: 'Впишите пропущенное слово',
  translate: 'Напишите по-сербски',
  transform: 'Преобразуйте фразу',
  latin: 'Перепишите латиницей',
  dictation: 'Запишите, что услышали',
  error: 'Исправь ошибку',
  cyrillic: 'Перепишите кириллицей',
};

function TypeTask({ task, locked, grade, setAction }) {
  const script = useScript();
  const { item, kind } = task;
  const needLatin = kind === 'latin';
  const needCyr = kind === 'cyrillic';
  const lat = needLatin || (script === 'lat' && !needCyr);
  const [value, setValue] = useState('');
  const [scriptWarn, setScriptWarn] = useState(false);
  const inputRef = useRef(null);
  const valueRef = useRef('');
  valueRef.current = value;

  useEffect(() => { if (window.matchMedia?.('(pointer: fine)').matches) inputRef.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => { if (kind === 'dictation') { const t = setTimeout(() => speak(item.sr), 300); return () => clearTimeout(t); } }, []); // eslint-disable-line

  const full = (ans) => (item.sr?.includes('___') ? item.sr.replace('___', ans) : ans);

  const check = useCallback(() => {
    const res = evaluate(valueRef.current, item.answers, { requireLatin: needLatin, requireCyrillic: needCyr });
    if (res.status === 'empty') return;
    if (res.status === 'script') { setScriptWarn(true); return; }
    const ok = res.status === 'correct';
    const sp = full(res.expected || item.answers[0]);
    if (ok) speak(sp);
    grade(ok, { status: res.status, speak: sp, correctText: lat ? toLatin(full(item.answers[0])) : full(item.answers[0]), body: <Analysis res={res} item={item} kind={kind} lat={lat} /> });
  }, [item, needLatin, lat]); // eslint-disable-line

  const reveal = useCallback(() => {
    const sp = full(item.answers[0]);
    grade(false, { status: 'reveal', speak: sp, correctText: lat ? toLatin(sp) : sp, body: <Analysis res={{ status: 'reveal', expected: item.answers[0] }} item={item} kind={kind} lat={lat} /> });
  }, [item, lat]); // eslint-disable-line

  useEffect(() => {
    if (!locked) setAction({ label: 'Проверить', disabled: !value.trim(), onClick: check, secondary: { label: 'Не знаю', icon: <Eye size={17} />, onClick: reveal } });
  }, [value, locked, check, reveal]); // eslint-disable-line

  const input = (inline) => (
    <input
      ref={inputRef}
      lang="sr"
      value={value}
      readOnly={locked}
      onChange={(e) => { setValue(e.target.value); setScriptWarn(false); }}
      autoCapitalize="off" autoCorrect="off" autoComplete="off" spellCheck={false}
      enterKeyHint="done"
      placeholder={inline ? 'впишите' : needLatin ? 'Напишите латиницей…' : 'Напишите ответ…'}
      className={cx('rounded-2xl chunk bg-card px-4 text-[19px] font-bold outline-none transition-colors placeholder:text-faint placeholder:font-semibold',
        locked ? '' : 'focus:!border-accent',
        inline ? cx('h-12 group-data-[compact]:h-10 text-center align-middle', item.answers[0].length === 1 ? 'w-14 px-1' : 'w-[9.5rem] mx-1') : 'h-16 w-full group-data-[compact]:h-12')}
      aria-label="Ответ"
    />
  );

  return (
    <div>
      <Ask>{KIND_ASK[kind]}</Ask>
      {task.instruction && kind !== 'translate' && <p className="text-[14.5px] text-muted -mt-2 mb-4 group-data-[compact]:mb-2 group-data-[compact]:text-[13.5px] group-data-[tiny]:hidden"><Rich text={task.instruction} /></p>}

      {kind === 'fill' && (() => {
        const [a, b] = item.sr.split('___');
        return (
          <div className="text-[22px] leading-[3rem] group-data-[compact]:text-[19px] group-data-[compact]:leading-[2.6rem] mb-2">
            {a && <Sr text={a} />}{input(true)}{b && <Sr text={b} />}
            {item.base && <span className="ml-2 text-[16px] text-muted align-middle">(<Sr text={item.base} />)</span>}
            {item.ru && <span className="block text-[16px] text-muted font-bold leading-snug">{item.ru}</span>}
          </div>
        );
      })()}

      {kind === 'cyrillic' && (
        <div className="flex items-center gap-2 mb-5">
          <span lang="sr" className="text-[24px] font-extrabold">{item.sr}</span>
          <SpeakBtn text={item.sr} />
        </div>
      )}

      {kind === 'translate' && (
        <div className="flex items-end gap-2 mb-5 group-data-[compact]:mb-3">
          <Mascot size={64} mood="think" className="shrink-0 group-data-[compact]:hidden" />
          <div className="mb-3 group-data-[compact]:mb-0 group-data-[compact]:py-2 group-data-[compact]:text-[17px] rounded-2xl chunk bg-card px-4 py-2.5 text-[19px] font-extrabold leading-snug">{item.ru}</div>
        </div>
      )}

      {kind === 'transform' && (
        <div className="flex items-center gap-2 mb-5">
          <Sr text={item.sr} className="text-[22px] font-medium" />
          <SpeakBtn text={item.sr.replace(/[[\]]/g, '')} />
        </div>
      )}

      {kind === 'error' && <ErrorSentence sr={item.sr} />}

      {kind === 'latin' && (
        <div className="mb-5">
          <div className="flex items-center gap-2">
            <span lang="sr" className="text-[22px] font-medium">{item.sr}</span>
            <SpeakBtn text={item.sr} />
          </div>
          {item.ru && <p className="text-[14.5px] text-muted mt-1">{item.ru}</p>}
        </div>
      )}

      {kind === 'dictation' && (
        <div className="flex justify-center mb-5">
          <button onClick={() => speak(item.sr)} className="btn3d w-24 h-24 rounded-3xl bg-accent text-white flex items-center justify-center [--sh:#1E4FA8]" aria-label="Прослушать ещё раз">
            <Volume2 size={34} />
          </button>
        </div>
      )}
      {kind === 'dictation' && <CantListen />}

      {kind !== 'fill' && input(false)}

      {!locked && (
        <div className="mt-3 group-data-[compact]:mt-2">
          <LetterPad inputRef={inputRef} latin={lat} onInsert={setValue} />
        </div>
      )}

      {scriptWarn && (
        <p className="mt-4 flex gap-2 text-[15px] text-accent-ink bg-accent-soft rounded-xl px-3 py-2.5">
          <AlertCircle size={18} className="shrink-0 mt-0.5" /> {needCyr ? 'Здесь нужна кириллица: љ, њ, ђ, ћ, џ, ј — на панели ниже.' : 'Здесь нужна латиница: č, ć, đ, š, ž.'}
        </p>
      )}
    </div>
  );
}

/** Разбор ответа: что не так и как правильно */
function Analysis({ res, item, kind, lat, hideUser }) {
  const conv = (t) => (lat ? toLatin(t) : t);
  const others = item.answers.filter((a) => a !== res.expected);
  const sr = item.sr || '';
  const [pre, post] = kind === 'fill' && sr.includes('___') ? sr.split('___') : ['', ''];

  const user = !hideUser && res.user && res.status !== 'correct' && (
    <div>
      <span className="text-[12px] uppercase tracking-wide text-faint block">Ваш ответ</span>
      <span lang="sr" className="text-[16px]">
        {res.user.map((s, k) => s.word < 0 ? <span key={k}>{s.text}</span> : (
          <span key={k} className={cx(
            s.state === 'extra' && 'text-err-ink line-through decoration-err/60',
            s.state === 'moved' && 'bg-warn-soft text-warn-ink rounded px-0.5',
            s.state === 'diac' && 'underline decoration-wavy decoration-warn underline-offset-4',
          )}>{s.text}</span>
        ))}
      </span>
    </div>
  );

  if (res.status === 'correct') {
    return others.length > 0 && kind !== 'fill' ? (
      <div className="text-[14.5px] text-muted">
        <span className="text-[12px] uppercase tracking-wide text-faint block">Тоже верно</span>
        {others.slice(0, 2).map((a, k) => <span key={k} lang="sr" className="block">{conv(a)}</span>)}
      </div>
    ) : null;
  }

  return (
    <div className="space-y-2.5">
      {user}
      <div>
        <span className="text-[12px] uppercase tracking-wide text-faint block">Правильно</span>
        <span lang="sr" className="text-[17px] font-medium">
          {pre && <span className="font-normal">{conv(pre)}</span>}
          {res.exp ? res.exp.map((s, k) => {
            if (s.word < 0) return <span key={k}>{s.text}</span>;
            if (s.state === 'diac' && s.chars) return <span key={k}>{s.chars.map((c, j) => <span key={j} className={c.bad ? 'bg-warn-soft text-warn-ink rounded-sm px-[1px] font-bold' : ''}>{letter(c.ch, lat)}</span>)}</span>;
            return <span key={k} className={cx(s.state === 'missing' && 'bg-ok-soft text-ok rounded px-0.5', s.state === 'moved' && 'text-warn-ink underline underline-offset-4')}>{conv(s.text)}</span>;
          }) : conv(res.expected)}
          {post && <span className="font-normal">{conv(post)}</span>}
        </span>
      </div>
      {res.fixes?.length > 0 && (
        <ul className="text-[15px] space-y-0.5">
          {res.fixes.map((f, k) => (
            <li key={k} lang="sr">
              <span className="line-through text-muted">{f.user}</span><span className="mx-2 text-faint">→</span>
              {f.chars.map((c, j) => <span key={j} className={c.bad ? 'bg-warn-soft text-warn-ink rounded-sm px-[1px] font-bold' : 'font-medium'}>{letter(c.ch, lat)}</span>)}
            </li>
          ))}
        </ul>
      )}
      {(item.rule || res.notes?.length > 0) && (
        <div className="space-y-1 text-[14.5px] text-ink/80 bg-ink/[.03] rounded-xl px-3 py-2.5">
          {item.rule && <p><Rich text={item.rule} latin={lat} /></p>}
          {res.notes?.map((n, k) => <p key={k}><Rich text={n} latin={lat} /></p>)}
        </div>
      )}
    </div>
  );
}

// слова для рубежей серии: 5, 10, 15, 20+
const COMBO_WORDS = ['Серија!', 'Бомба!', 'Ватра!', 'Легенда!'];

/** Бейдж серии: 3–4 — золотой, 5–9 — оранжевый с огоньком, 10+ — красный, горит */
function ComboBadge({ n, small }) {
  const hot = n >= 10, warm = n >= 5;
  return (
    <span className={cx('anim-pop inline-flex items-center gap-1 rounded-lg font-extrabold whitespace-nowrap', small ? 'h-7 px-2 text-[12px]' : 'h-7 px-2 text-[12.5px]',
      hot ? 'bg-[#C8553D] text-white shadow-[0_0_0_3px_rgba(200,85,61,.25)]' : warm ? 'bg-[#FFE2C2] text-[#A4481A]' : 'bg-gold-soft text-gold-ink')}>
      {warm && <Flame size={small ? 13 : 14} strokeWidth={2.8} className={hot ? 'anim-flicker' : ''} />}подряд {n}
    </span>
  );
}

const FB_STYLE = {
  correct: { bg: 'bg-ok-soft border-ok/40', text: 'text-ok-ink', btn: 'ok' },
  diacritics: { bg: 'bg-warn-soft border-warn/40', text: 'text-warn-ink', btn: 'warn', stamp: 'Почти!', title: 'Проверь диакритику' },
  order: { bg: 'bg-warn-soft border-warn/40', text: 'text-warn-ink', btn: 'warn', stamp: 'Почти!', title: 'Слова верные, порядок — нет' },
  wrong: { bg: 'bg-err-soft border-err/40', text: 'text-err-ink', btn: 'primary', stamp: 'Не совсем так', title: 'Попробуем ещё раз чуть позже' },
  reveal: { bg: 'bg-accent-soft border-accent/40', text: 'text-accent-ink', btn: 'primary', stamp: 'Запомни', title: 'Вот правильный ответ' },
};

function FeedbackSheet({ fb, onNext }) {
  const st = FB_STYLE[fb.status] || FB_STYLE.wrong;
  return (
    <div className={cx('shrink-0 border-t-2 animate-[slideup_.22s_cubic-bezier(.2,.9,.3,1.2)]', st.bg)} role="status" aria-live="polite">
      <div className="max-w-xl mx-auto px-4 pt-4 pb-[max(14px,env(safe-area-inset-bottom))] group-data-[compact]:pt-2.5 group-data-[compact]:pb-[max(8px,env(safe-area-inset-bottom))]">
        <div className="flex items-start gap-3">
          <Mascot key={fb.status + (fb.ok ? 1 : 0)} mood={fb.milestone ? 'fire' : fb.ok ? 'yay' : fb.status === 'reveal' ? 'think' : fb.status === 'wrong' ? 'ajde' : 'hmm'} size={44} className="shrink-0 -ml-1 mt-0.5 group-data-[compact]:hidden" />
          <div className="flex-1 min-w-0 max-h-[36vh] group-data-[tiny]:max-h-[22vh] overflow-y-auto">
            <div className="flex items-center gap-2.5 flex-wrap min-h-[44px] pl-2 group-data-[compact]:min-h-9">
              <span className={cx('anim-pop inline-block -rotate-[3deg] border-[3px] border-current rounded-[10px] px-2.5 py-0.5 font-display text-[18px] font-extrabold uppercase leading-tight group-data-[compact]:text-[16px]', fb.milestone ? 'text-[#C8553D] anim-jelly' : st.text)}>{fb.milestone ? COMBO_WORDS[Math.min(Math.floor(fb.combo / 5) - 1, COMBO_WORDS.length - 1)] : fb.ok ? fb.praise : st.stamp}</span>
              {!fb.ok && <span className={cx('text-[14.5px] font-bold', st.text)}>{fb.status === 'wrong' && fb.again ? 'Вернёмся к этому в повторении' : st.title}</span>}
              {fb.xp > 0 && <span className="relative inline-flex items-center gap-1 text-[14px] font-extrabold text-gold-ink anim-pop"><Cevap size={18} />+{fb.xp}<span aria-hidden className="absolute left-1 -top-1 font-display text-[18px] text-gold-ink anim-floatup">+{fb.xp}</span></span>}
              {fb.ok && fb.combo >= 3 && <ComboBadge n={fb.combo} />}
            </div>
            {fb.body && <div className="mt-1 mb-1 font-semibold">{fb.body}</div>}
          </div>
          {fb.speak && <SpeakBtn text={fb.speak} className="!bg-card" />}
        </div>
        <Button variant={st.btn} onClick={onNext} className="mt-3 w-full h-14 text-[17px] group-data-[compact]:mt-2 group-data-[compact]:h-12 group-data-[compact]:text-[16px] group-data-[tiny]:h-11">Дальше <ArrowRight size={19} strokeWidth={2.8} /></Button>
      </div>
    </div>
  );
}

// ---------- итог ----------

function Ring({ value, size = 120, stroke = 10, color = '#2A4FA8', children }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgb(var(--ink) / .08)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(1, value))} style={{ transition: 'stroke-dashoffset .8s ease' }} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  );
}
export { Ring };

function Summary({ stats, total, start, store, onClose, nextUnit, onNextUnit, onRetry, unitId, goals, lessonId }) {
  const acc = stats.graded ? stats.correct / stats.graded : 1;
  const pass = !unitId || acc >= 0.8;
  const secs = Math.round((Date.now() - start) / 1000);
  const xp = stats.correct * XP_CORRECT + XP_FINISH + (acc === 1 ? XP_PERFECT : 0);
  const goal = todayGoal(store.state);
  const portion = store.state.activity[dayKey()]?.xp || 0;
  const [shown, setShown] = useState(0);
  const [accShown, setAccShown] = useState(0);
  const perfect = !!unitId && acc === 1 && stats.graded > 0;

  // финал по шагам: точность «набегает» с тиканьем, потом награда, потом конфетти
  useEffect(() => {
    const target = Math.round(acc * 100);
    let a = 0, v = 0, n = 0;
    const t0 = setTimeout(() => {
      const id = setInterval(() => {
        a = Math.min(target, a + Math.max(1, Math.round(target / 22)));
        setAccShown(a);
        if (n++ % 2 === 0) sfx.tick();
        if (a >= target) {
          clearInterval(id);
          const id2 = setInterval(() => { v = Math.min(xp, v + Math.max(1, Math.round(xp / 18))); setShown(v); if (v >= xp) { clearInterval(id2); if (pass) { sfx.done(); confetti(); } } }, 35);
          timers.push(id2);
        }
      }, 32);
      timers.push(id);
    }, 450);
    const timers = [t0];
    return () => timers.forEach((x) => { clearTimeout(x); clearInterval(x); });
  }, []); // eslint-disable-line

  const title = !unitId ? 'Повторение готово!' : acc === 1 ? 'Без единой ошибки!' : pass ? 'Шаг пройден!' : 'Почти! Ещё раз';
  const say = !unitId ? 'Слова разложены по интервалам' : acc === 1 ? 'Савршено! Так держать' : pass ? 'Браво! Ошибки вернутся в повторении' : 'Не одустај! Ещё круг — и всё получится';
  const goalDone = portion >= goal;
  const [showMist, setShowMist] = useState(!pass && stats.mistakes.length <= 3);
  const awards = [
    perfect && { key: 'perfect', art: <MedalArt size={68} />, title: 'Без ошибок', sub: `+${XP_PERFECT}` },
    stats.best >= 3 && { key: 'combo', art: <FlameArt n={stats.best} size={68} />, title: `${stats.best} подряд`, sub: 'лучшая серия' },
    goalDone && portion - xp < goal && { key: 'goal', art: <GoalArt size={68} />, title: 'Цель дня', sub: 'выполнена' },
  ].filter(Boolean);

  return (
    <div className="flex-1 flex flex-col text-center">
      <div className="flex-1 pt-1">
        {/* герой: Гуле, заголовок, одна строка */}
        <div className="flex justify-center"><Mascot mood={pass ? 'yay' : 'ajde'} size={116} className="anim-pop" /></div>
        <h2 className="font-display text-[27px] font-extrabold leading-tight mt-1">{title}</h2>
        <p className="text-[15px] font-semibold text-muted mt-1">{say}</p>

        {/* главная награда: чевапы крупно + цель дня */}
        {/* пройдено — зелёная плашка, не пройдено — золотая */}
        <div className={cx('mt-5 mx-auto max-w-[320px] rounded-3xl border-[1.5px] px-5 pt-4 pb-4 anim-rise', pass ? 'bg-ok-soft border-ok/60' : 'bg-gold-soft border-gold/60')} style={{ animationDelay: '.15s' }}>
          <div className="flex items-center justify-center gap-2.5">
            <Cevap size={34} />
            <span className={cx('font-display text-[44px] font-black leading-none tabular-nums', pass ? 'text-ok-ink' : 'text-gold-ink')}>+{shown}</span>
          </div>
          <div className="mt-3 h-2.5 rounded-full bg-ink/10 overflow-hidden">
            <div className={cx('h-full rounded-full transition-[width] duration-700 ease-out', pass ? 'bg-ok' : 'bg-gold')} style={{ width: `${Math.min(100, (Math.min(portion - xp + shown, goal) / goal) * 100)}%` }} />
          </div>
          <p className={cx('text-[13px] font-bold mt-1.5', pass ? 'text-ok-ink' : 'text-gold-ink')}>{goalDone ? `Цель дня выполнена · ${portion} из ${goal}` : `Цель дня: ${portion} из ${goal}`}</p>
        </div>

        {/* награды: медальоны в ряд */}
        {awards.length > 0 && (
          <div className="flex justify-center gap-4 mt-5">
            {awards.map((a, i) => (
              <div key={a.key} className="award-stamp w-[96px] flex flex-col items-center" style={{ animationDelay: `${1.3 + i * 0.3}s` }}>
                {a.art}
                <p className="font-display font-extrabold text-[14px] leading-tight mt-1">{a.title}</p>
                <p className="text-[12px] font-semibold text-muted leading-tight">{a.sub}</p>
              </div>
            ))}
          </div>
        )}

        {/* техническое — мелко и спокойно */}
        <div className="flex justify-center gap-4 mt-5 text-[14px] font-semibold text-muted">
          <span className="inline-flex items-center gap-1.5"><Target size={16} strokeWidth={2.6} className={pass ? 'text-ok' : 'text-warn'} />{accShown}% верно</span>
          <span className="inline-flex items-center gap-1.5"><Clock size={16} strokeWidth={2.6} />{Math.floor(secs / 60)}:{String(secs % 60).padStart(2, '0')}</span>
        </div>

        {pass && unitId && levelForExam(unitId) && <LevelUp level={levelForExam(unitId)} />}

        {pass && goals?.length > 0 && (
          <div className="text-left mt-5 bg-card rounded-2xl chunk p-4">
            <p className="text-[16px] font-black">Что теперь получается?</p>
            <CanDo goals={goals} lessonId={lessonId} store={store} />
          </div>
        )}

        {pass && <ReminderNudge store={store} />}

        {stats.mistakes.length > 0 && (
          <div className="text-left mt-5 bg-card rounded-2xl chunk overflow-hidden">
            <button type="button" onClick={() => setShowMist((v) => !v)} aria-expanded={showMist} className="w-full flex items-center gap-2 px-4 py-3 text-left">
              <span className="flex-1 text-[15px] font-black">Над чем поработать <span className="text-muted font-bold">· {stats.mistakes.length}</span></span>
              <ChevronDown size={19} className={cx('text-faint transition-transform', showMist && 'rotate-180')} />
            </button>
            {showMist && (
              <div className="divide-y-2 divide-line/60 border-t-2 border-line/60">
                {stats.mistakes.slice(0, 8).map((m, i) => (
                  <div key={i} className="px-4 py-2.5 text-[15px]">
                    <p className="text-muted font-semibold">{(() => { const pt = promptText(m.task); return pt.sr ? <Sr text={pt.t} /> : pt.t; })()}</p>
                    <p className="font-extrabold text-ok-ink" lang="sr">{m.correct}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* кнопки всегда видны внизу */}
      <div className="sticky bottom-0 -mx-4 -mb-5 px-4 pt-3 mt-5 pb-[max(12px,env(safe-area-inset-bottom))] bg-paper/95 backdrop-blur border-t-[1.5px] border-line/70 flex flex-col gap-2.5">
        {unitId && pass && nextUnit && (
          <Button className="h-14 text-[17px]" onClick={onNextUnit}><span className="truncate">Дальше: <UnitTitle u={nextUnit} /></span> <ArrowRight size={19} strokeWidth={2.8} className="shrink-0" /></Button>
        )}
        {unitId && !pass && <Button variant="warn" className="h-14 text-[17px]" onClick={onRetry}><RotateCcw size={18} strokeWidth={2.8} /> Ещё раз</Button>}
        <Button variant={unitId && (!pass || nextUnit) ? 'line' : 'primary'} className={unitId && (!pass || nextUnit) ? 'h-12' : 'h-14'} onClick={onClose}>{pass && unitId && levelForExam(unitId) ? (levelForExam(unitId).id === 'A1.1' ? 'Перейти мост →' : 'В новый район →') : 'На карту'}</Button>
      </div>
    </div>
  );
}

/** Флажок «цель дня» в том же стиле, что медаль и пламя */
function GoalArt({ size = 68 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 86 86" aria-hidden="true">
      <ellipse cx="43" cy="74" rx="30" ry="8" fill="#4E8A5B" />
      <rect x="30" y="14" width="4.5" height="60" rx="2" fill="#BDB8AE" />
      <path d="M34.5 16 H66 L58 27 L66 38 H34.5Z" fill="#C8553D" />
      <path d="M34.5 23.5 H61" stroke="#2D6CDF" strokeWidth="5" />
      <path d="M34.5 31 H61" stroke="#F4EFE6" strokeWidth="5" />
      <circle cx="68" cy="58" r="11" fill="#4E8A5B" />
      <path d="M62.5 58 l4 4 l7 -8" stroke="#fff" strokeWidth="3.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function CanDo({ goals, lessonId, store, dark }) {
  const st = store.state.cando[lessonId] || {};
  return (
    <ul className="space-y-1.5">
      {goals.map((g, i) => (
        <li key={i}>
          <button onClick={() => { store.toggleCando(lessonId, i); sfx.tap(); }} className={cx('w-full flex items-start gap-2.5 text-left rounded-xl px-2 py-1.5 transition-colors', dark ? 'hover:bg-white/10' : 'hover:bg-ink/[.03]')} aria-pressed={!!st[i]}>
            <span className={cx('w-6 h-6 rounded-lg flex items-center justify-center shrink-0 mt-px border-2 transition-colors',
              st[i] ? (dark ? 'bg-white border-white text-ok' : 'bg-ok border-ok text-white') : (dark ? 'border-white/60' : 'border-line'))}>
              {st[i] && <Check size={15} strokeWidth={3.5} />}
            </span>
            <span className={cx('text-[14.5px] font-bold', dark ? 'text-white' : '')}>{g}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

const STAT_C = {
  gold: 'border-gold bg-gold-soft text-gold-ink', ok: 'border-ok bg-ok-soft text-ok-ink', warn: 'border-warn bg-warn-soft text-warn-ink', accent: 'border-accent bg-accent-soft text-accent-ink',
};
function Stat({ icon, value, label, color, delay = 0 }) {
  return (
    <div className={cx('rounded-2xl border-[1.5px] py-3 anim-rise', STAT_C[color])} style={{ animationDelay: `${delay}s` }}>
      <div className="flex items-center justify-center gap-1">{icon}</div>
      <p className="font-display text-[20px] font-bold tabular-nums mt-0.5 text-ink">{value}</p>
      <p className="text-[12.5px] font-extrabold uppercase tracking-wide">{label}</p>
    </div>
  );
}

function promptText(t) {
  const p = t.prompt;
  if (t.type === 'type') return t.item.ru ? { t: t.item.ru } : { t: (t.item.sr || '').replace('___', '…'), sr: true };
  if (t.type === 'tiles') return t.ru ? { t: t.ru } : { t: t.source || '', sr: true };
  if (p?.cloze !== undefined) return { t: p.cloze.replace('___', '…'), sr: true };
  if (p?.ru) return { t: p.ru };
  if (p?.sr) return { t: p.sr, sr: true };
  return { t: 'Аудирование' };
}
