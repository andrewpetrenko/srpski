import React, { useRef, useState } from 'react';
import { MapPin, UserRound, ShieldCheck, BookOpen, MessagesSquare, Puzzle, Type, Trophy, Check, RotateCcw, Flame, Plus, BookOpenText } from 'lucide-react';
import { Sr, Rich, Button, SpeakBtn, cx, Sheet } from './ui.jsx';
import { MISSIONS } from '../data/life.js';
import { sfx, confetti } from '../lib/fx.js';
import { downloadBackup, backupDue } from './Backup.jsx';
import Mascot from './Mascot.jsx';
import { noteOfDay } from '../data/goose.js';
import CityMap from './CityMap.jsx';
import { Cevap, Plate } from './Icons.jsx';
import { PLACE_RU } from '../data/city.js';
import { balance, todayGoal, FREEZE_COST, XP_MISSION } from '../lib/game.js';
import { UNIT_META } from '../lib/course.js';
import { LEVELS, examId } from '../lib/levels.js';
import { dayKey, streakOf, freezeOffer } from '../lib/srs.js';

import { PhotoButton } from './MyWords.jsx';
export const UNIT_ICON = { words: BookOpen, dialog: MessagesSquare, grammar: Puzzle, latin: Type, final: Trophy, about: UserRound, check: ShieldCheck, story: BookOpenText };

export const THEMES = [
  { main: '#C8553D', dark: '#9E3F2B', soft: null },
  { main: '#4E8A5B', dark: '#2F6B3D', soft: null },
  { main: '#3E4A80', dark: '#2A3360', soft: null },
  { main: '#B9831A', dark: '#8A5F10', soft: null },
];
const mix = (c) => `color-mix(in srgb, ${c} 14%, rgb(var(--card)))`;
THEMES.forEach((t) => { t.soft = mix(t.main); });
export const themeOf = (n) => (n === 0 ? { main: '#3E7C8C', dark: '#2C5E6B', soft: mix('#3E7C8C') } : THEMES[(((n - 1) % THEMES.length) + THEMES.length) % THEMES.length]);

export const stars = (best) => (best >= 1 ? 3 : best >= 0.9 ? 2 : best >= 0.8 ? 1 : 0);

const levelOfLesson = (n) => LEVELS.findIndex((lv) => n >= lv.from && n <= lv.to);

/** Состояние района: места (= уроки), ворота-экзамен, текущее место */
export function districtState(li, course, st, catalog = []) {
  const lv = LEVELS[li];
  const nextLesson = course.next?.lessonNumber;
  const places = [];
  let seenNow = false;
  for (let n = lv.from; n <= lv.to; n++) {
    const l = course.lessons.find((x) => x.lesson.number === n);
    if (!l) {
      const c = catalog.find((x) => x.number === n);
      places.push({ n, title: c?.title || `Урок ${n}`, sub: 'скоро', state: 'soon', lessonId: null });
      continue;
    }
    const units = l.units.filter((u) => u.type !== 'check');
    const done = units.filter((u) => st.units[u.id]?.done).length;
    const total = units.length;
    let state;
    if (done === total) state = 'done';
    else if (!seenNow && (nextLesson === n || nextLesson == null || nextLesson > n)) { state = nextLesson === n || nextLesson == null ? 'now' : 'open'; if (state === 'now') seenNow = true; }
    else state = seenNow ? 'locked' : 'open';
    places.push({ n, title: l.lesson.title, lessonId: l.lesson.id, done, total, pct: total ? done / total : 0, state,
      sub: state === 'done' ? `✓ ${done}/${total}` : state === 'now' ? `${done}/${total} · ты здесь` : state === 'open' ? `${done}/${total}` : '' });
  }
  const exam = course.flat.find((u) => u.id === examId(lv)) || null;
  const allDone = places.every((p) => p.state === 'done');
  const gate = { label: lv.id, state: exam && st.units[exam.id]?.done ? 'done' : exam && allDone ? 'ready' : 'locked', unit: exam };
  return { lv, places, gate };
}

export default function Home({ store, course, catalog, startUnit, startReview, dueCount, openPlace, nb }) {
  const st = store.state;
  const next = course.next;
  const curLi = (() => {
    if (next) { const i = levelOfLesson(next.lessonNumber); if (i >= 0) return i; }
    const i = LEVELS.findIndex((lv) => !st.units[examId(lv)]?.done);
    return i < 0 ? LEVELS.length - 1 : i;
  })();
  const shown = Math.min(LEVELS.length - 1, curLi + 1);
  const districts = LEVELS.slice(0, shown + 1).map((_, i) => districtState(i, course, st, catalog));
  const restNames = LEVELS.slice(shown + 1);
  const lv = LEVELS[curLi];
  const goal = todayGoal(st);
  const portion = st.activity[dayKey()]?.xp || 0;
  const s = streakOf(st);
  const placeOf = (u) => course.lessons.find((x) => x.lesson.id === u.lessonId)?.lesson;
  const api = useRef(null);
  const [curVisible, setCurVisible] = useState(true);
  const [sheet, setSheet] = useState(null); // 'cev' | 'streak' | 'goose'
  const offer = freezeOffer(st);
  const canFreeze = !!offer && !offer.cooldown && balance(st) >= FREEZE_COST;
  const gooseNew = st.gooseClosed !== dayKey();

  return (
    <div className="max-w-[480px] mx-auto">
      <header className="sticky top-14 z-10 -mx-4 px-4 py-2 bg-paper/95 backdrop-blur border-b-[1.5px] border-line/70 flex items-center gap-2">
        <div className="flex-1 min-w-0">
          <h1 className="font-display text-[19px] font-extrabold leading-tight truncate"><Sr text={lv.district} /></h1>
          <p className="text-[11.5px] font-bold text-muted leading-tight">{lv.id}</p>
        </div>
        <div data-tour="stats" className="flex gap-1.5 shrink-0">
          <button onClick={() => setSheet('cev')} aria-label={`Чевапы: ${balance(st)}, сегодня ${portion} из ${goal}`}
            className="h-11 px-2.5 rounded-xl bg-card border-[1.5px] border-line flex items-center gap-1.5">
            <Cevap size={22} />
            <span className="flex flex-col items-start gap-[3px]">
              <span className="font-display text-[13px] font-bold leading-none tabular-nums">{balance(st)}</span>
              <span className="block w-11 h-[5px] rounded-full bg-line overflow-hidden"><span className={cx('block h-full rounded-full', portion >= goal ? 'bg-ok' : 'bg-accent')} style={{ width: `${Math.min(100, (portion / goal) * 100)}%` }} /></span>
            </span>
          </button>
          <button onClick={() => setSheet('streak')} aria-label={`${s} ${plural(s, 'день', 'дня', 'дней')} подряд`}
            className="relative h-11 px-2.5 rounded-xl bg-card border-[1.5px] border-line flex items-center gap-1.5">
            <Flame size={19} strokeWidth={2.4} className={s > 0 ? 'text-flame' : 'text-faint'} fill={s > 0 ? 'currentColor' : 'none'} />
            <span className="font-display text-[13px] font-bold leading-none tabular-nums">{s}</span>
            {canFreeze && <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-flame border-2 border-paper" aria-label="Серию можно спасти" />}
          </button>
        </div>
      </header>

      <div data-tour="map" className="-mx-4 bg-map">
        <CityMap course={course} st={st} curLi={curLi} districts={districts} restNames={restNames}
          onPlace={openPlace} onGate={(u) => u && startUnit(u)} api={api} onCurVisible={setCurVisible} />
      </div>
      <div className="h-40" />

      <div className="fixed inset-x-0 bottom-[calc(72px+env(safe-area-inset-bottom))] sm:bottom-4 z-10 px-3 pointer-events-none">
        <div className="max-w-[456px] mx-auto relative pointer-events-auto">
          {!curVisible && (
            <button onClick={() => api.current?.scrollToCurrent()} className="absolute -top-14 left-1/2 -translate-x-1/2 h-11 px-4 rounded-full bg-accent text-white text-[14px] font-bold shadow-lg whitespace-nowrap">
              К текущему месту
            </button>
          )}
          {(backupDue(st) || Date.now() - (st.backupAt || 0) < 6000) && <BackupNudge store={store} />}
          <Today next={next} dueCount={dueCount} place={next ? placeOf(next) : null} startUnit={startUnit} startReview={startReview}
            anyDone={course.anyDone} gooseNew={gooseNew} onGoose={() => { setSheet('goose'); store.closeGoose(); }} />
        </div>
      </div>

      {sheet === 'cev' && <CevSheet store={store} onClose={() => setSheet(null)} />}
      {sheet === 'streak' && <StreakSheet store={store} onClose={() => setSheet(null)} />}
      {sheet === 'goose' && <GooseSheet store={store} course={course} nb={nb} onClose={() => setSheet(null)} />}
    </div>
  );
}

/** «Сегодня»: одна главная кнопка. Повторение идёт первым, если слова пора освежить. */
/** Раз в неделю: «сохрани копию прогресса» — одна кнопка скачивает файл */
function BackupNudge({ store }) {
  const [done, setDone] = useState(false);
  const last = store.state.backupAt;
  const days = last ? Math.floor((Date.now() - last) / 864e5) : null;
  return (
    <div className="mb-2 rounded-2xl bg-card chunk pl-3 pr-2 py-2 flex items-center gap-2.5 anim-pop">
      <span className="w-9 h-9 shrink-0 rounded-xl bg-accent-soft text-accent-ink flex items-center justify-center"><ShieldCheck size={19} /></span>
      <span className="flex-1 min-w-0">
        <span className="block text-[14.5px] font-extrabold leading-tight">{done ? 'Прогресс сохранён' : 'Сохрани прогресс'}</span>
        <span className="block text-[12.5px] text-muted leading-tight">{done ? 'файл в «Загрузках»' : days === null ? 'файл на случай очистки' : `копия — ${days} ${plural(days, 'день', 'дня', 'дней')} назад`}</span>
      </span>
      {!done && <button onClick={() => store.snoozeBackup(3)} className="h-9 px-2.5 rounded-xl text-[13.5px] font-bold text-muted">Позже</button>}
      {!done && <button onClick={() => setDone(downloadBackup(store))} className="h-9 px-3 rounded-xl bg-accent text-white text-[13.5px] font-extrabold">Сохранить</button>}
    </div>
  );
}

function Today({ next, dueCount, place, startUnit, startReview, anyDone, gooseNew, onGoose }) {
  const review = dueCount > 0;
  const title = review ? `Повторение · ${dueCount} ${plural(dueCount, 'слово', 'слова', 'слов')}`
    : next ? (next.type === 'check' ? next.title : <>{place && `${PLACE_RU[place.number] || ''} · `}{next.titleSr ? <Sr text={next.title} /> : next.title}</>) : 'Все места пройдены';
  const sub = review ? '≈3 мин' : next ? (next.type === 'check' ? 'нужно 80%' : `≈${UNIT_META[next.type].min} мин`) : '';
  return (
    <section data-tour="today" aria-label="Сегодня" className="rounded-[22px] bg-night text-night-ink pl-2 pr-2.5 py-2.5 flex items-center gap-2.5 shadow-[0_10px_24px_-10px_rgba(16,18,32,.55)]">
      <button onClick={onGoose} aria-label="Гуле: слово и задание дня" className="relative shrink-0 w-12 h-12 rounded-2xl bg-white/10 flex items-center justify-center">
        <Mascot size={42} />
        {gooseNew && <span className="absolute top-0.5 right-0.5 w-3 h-3 rounded-full bg-accent border-2 border-night" />}
      </button>
      <div className="flex-1 min-w-0">
        <p className="font-display text-[14.5px] font-bold leading-tight line-clamp-2">{title}</p>
        {sub && <p className="text-[12px] text-night-muted leading-snug">{sub}</p>}
      </div>
      {(review || next) && (
        <button onClick={review ? startReview : () => startUnit(next)} className="btn3d h-12 px-5 rounded-2xl bg-accent text-white text-[15.5px] font-bold shrink-0">
          {review || !anyDone || next?.type === 'check' ? 'Начать' : 'Дальше'}
        </button>
      )}
    </section>
  );
}

const GOALS = [[5, 'Спокойно'], [10, 'Десятка'], [20, 'Серьёзно']];

function CevSheet({ store, onClose }) {
  const st = store.state;
  const goal = todayGoal(st);
  const portion = st.activity[dayKey()]?.xp || 0;
  const days = Array.from({ length: 14 }, (_, i) => { const t = Date.now() - (13 - i) * 864e5; return { k: dayKey(t), n: st.activity[dayKey(t)]?.xp || 0, today: i === 13 }; });
  const max = Math.max(goal, ...days.map((d) => d.n));
  return (
    <Sheet title={`${balance(st)} ${plural(balance(st), 'чевап', 'чевапа', 'чевапов')}`} onClose={onClose}>
      <div className="flex items-center gap-3">
        <Plate n={portion} goal={goal} width={96} />
        <div>
          <p className="font-display text-[17px] font-bold">{portion >= goal ? 'Цель дня есть' : `Сегодня ${portion} из ${goal}`}</p>
          <p className="text-[13px] text-muted">1 верный ответ — 1 чевап</p>
        </div>
        {portion >= goal && <Mascot mood="cevap" size={64} className="ml-auto shrink-0" />}
      </div>
      <div className="mt-4 h-24 flex items-end gap-1 relative" aria-label="Чевапы за 2 недели">
        <span className="absolute inset-x-0 border-t-[1.5px] border-dashed border-accent/50" style={{ bottom: `${(goal / max) * 100}%` }} aria-hidden="true" />
        {days.map((d) => <div key={d.k} className={cx('flex-1 rounded-t-md', d.today ? 'bg-accent' : d.n >= goal ? 'bg-[#9A5A35]' : d.n ? 'bg-[#B06A3F]/60' : 'bg-ink/[.06]')} style={{ height: `${Math.max(4, (d.n / max) * 100)}%` }} />)}
      </div>
      <p className="text-[13px] font-bold text-muted mt-5 mb-2">Цель на день</p>
      <div className="grid grid-cols-3 gap-2">
        {GOALS.map(([v, l]) => (
          <button key={v} onClick={() => store.setGoal(v)} aria-pressed={goal === v} className={cx('rounded-2xl border-2 py-2.5 flex flex-col items-center', goal === v ? 'border-accent bg-accent-soft text-accent-ink' : 'border-line')}>
            <span className="font-display text-[17px] font-bold">{v}</span><span className="text-[12.5px] text-muted">{l}</span>
          </button>
        ))}
      </div>
    </Sheet>
  );
}

function StreakSheet({ store, onClose }) {
  const st = store.state;
  const s = streakOf(st);
  const offer = freezeOffer(st);
  const bal = balance(st);
  const monday = new Date(); monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const week = Array.from({ length: 7 }, (_, i) => { const d = new Date(monday); d.setDate(monday.getDate() + i); const k = dayKey(d.getTime()); return { k, label: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'][i], on: !!st.activity[k]?.answers, frozen: !!st.frozen?.[k], today: k === dayKey() }; });
  return (
    <Sheet title={`${s} ${plural(s, 'день', 'дня', 'дней')} подряд`} onClose={onClose}>
      <div className="flex justify-center -mt-1 mb-3"><Mascot mood={offer ? 'oh' : s > 0 ? 'fire' : 'think'} size={88} /></div>
      <div className="flex justify-between" aria-label="Эта неделя">
        {week.map((d) => (
          <span key={d.k} className="flex flex-col items-center gap-1">
            <span className={cx('w-9 h-9 rounded-full flex items-center justify-center', d.on ? 'bg-flame text-white' : d.frozen ? 'bg-violet-soft border-2 border-violet' : d.today ? 'border-2 border-dashed border-accent' : 'bg-line/70')}>
              {d.on ? <Check size={16} strokeWidth={3} /> : d.frozen ? <Cevap size={16} /> : null}
            </span>
            <span className={cx('text-[11.5px] font-bold', d.today ? 'text-accent-ink' : 'text-faint')}>{d.label}</span>
          </span>
        ))}
      </div>
      <p className="text-[13px] text-muted mt-3">Рекорд — {Math.max(st.bestStreak || 0, s)}</p>
      {offer && !offer.cooldown && (
        <div className="mt-4 rounded-2xl bg-gold-soft p-3">
          <p className="font-bold text-[15px]">Вчера пропуск</p>
          <Button className="w-full h-11 mt-2.5 text-[15px] !bg-night" disabled={bal < FREEZE_COST} onClick={() => { store.freezeStreak(); sfx.honk(); }}>
            {bal >= FREEZE_COST ? `Спасти серию · −${FREEZE_COST}` : `Нужно ${FREEZE_COST} чевапов`}
          </Button>
          <p className="text-[12.5px] text-muted mt-2 text-center">раз в неделю</p>
        </div>
      )}
    </Sheet>
  );
}

function GooseSheet({ store, course, nb, onClose }) {
  const n = noteOfDay();
  const word = n.type === 'word';
  return (
    <Sheet title={word ? 'Слово дня' : 'Факт дня'} onClose={onClose}>
      <div className="flex items-start gap-3">
        <Mascot mood={word ? 'happy' : 'think'} size={56} className="shrink-0" />
        <div className="min-w-0">
          {word ? (
            <div className="flex items-center gap-1.5"><p className="text-[22px] font-black leading-tight"><Sr text={n.sr} /></p><SpeakBtn text={n.sr} size={16} className="w-8 h-8 shrink-0" /></div>
          ) : <p className="text-[18px] font-black leading-tight">{n.title}</p>}
          {word && <p className="text-[14px] text-muted font-bold">{n.ru}</p>}
          <p className="text-[14px] leading-snug mt-1"><Rich text={n.text} /></p>
        </div>
      </div>
      <div className="mt-5"><MissionCard store={store} course={course} /></div>
      {nb && (
        <div className="flex gap-2">
          <Button variant="soft" className="flex-1 h-11 text-[15px] px-3" onClick={() => { onClose(); nb.add(); }}><Plus size={18} strokeWidth={3} /> Записать</Button>
          <PhotoButton onFile={(f) => { onClose(); nb.photo(f); }} className="flex-1 h-11 text-[15px] px-3" />
        </div>
      )}
    </Sheet>
  );
}

function MissionCard({ store, course }) {
  const st = store.state;
  const d = dayKey();
  const started = course.lessons.filter((x) => x.units.some((u) => st.units[u.id]));
  const maxN = Math.max(1, ...started.map((x) => x.lesson.number));
  const list = MISSIONS.filter((m) => m.lesson <= maxN);
  const today = st.missions[d] || {};
  const seed = [...d].reduce((a, c) => a * 31 + c.charCodeAt(0), 7);
  const m = today.done ? MISSIONS.find((x) => x.id === today.id) || list[0] : list[(Math.abs(seed) + (today.skip || 0)) % list.length];
  const done = !!today.done;
  return (
    <div className={cx('rounded-3xl p-4 mb-3 border-[1.5px]', done ? 'bg-ok-soft border-ok/40' : 'bg-card border-line')}>
      <div className="flex items-center gap-2 mb-2">
        <span className={cx('w-9 h-9 rounded-xl flex items-center justify-center text-white', done ? 'bg-ok' : 'bg-err')}>{done ? <Check size={19} strokeWidth={3} /> : <MapPin size={19} strokeWidth={2.6} />}</span>
        <div className="flex-1">
          <p className="text-[12.5px] font-black uppercase tracking-wider text-err-ink">{done ? 'Задание выполнено' : 'Задание дня'}</p>
          <p className="text-[13.5px] font-bold text-muted">{m.where}</p>
        </div>
        {!done && <span className="text-[13px] font-black text-gold-ink inline-flex items-center gap-1"><Cevap size={16} />+{XP_MISSION}</span>}
      </div>
      <div className="flex items-center gap-2">
        <p className="flex-1 font-display text-[18px] font-bold leading-snug"><Sr text={m.sr} /></p>
        <SpeakBtn text={m.sr.replace(/…/g, '')} />
      </div>
      {!done && <p className="text-[14px] text-muted font-bold mt-0.5">{m.ru}</p>}
      {!done && (
        <div className="flex gap-2 mt-3">
          <Button variant="ok" className="flex-1" onClick={() => { store.completeMission(m.id); sfx.done(); confetti(1800); }}><Check size={18} strokeWidth={3} /> Сделал(а)!</Button>
          {list.length > 1 && <Button variant="line" onClick={store.skipMission}>Другое</Button>}
        </div>
      )}
    </div>
  );
}


export function plural(n, one, few, many) {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}


