import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { backupDue } from './components/Backup.jsx';
import { flushReports } from './lib/report.js';
import FeedPage, { unreadToday } from './components/Feed.jsx';
import { ReportLink, ReportSheet } from './components/Report.jsx';
import { pingPush, snapshot, reminderHour } from './lib/push.js';
import { isNative } from './lib/native.js';
import { nativeSchedule } from './lib/localNotify.js';
import { Map as MapIcon, RotateCcw, NotebookPen, UserRound, ArrowLeft, Sun, Moon, Newspaper } from 'lucide-react';
import Place from './components/Place.jsx';
import Tour from './components/Tour.jsx';
import { useDark } from './lib/theme.js';
import { AchIcon } from './components/Achievements.jsx';
import { setSound } from './lib/fx.js';
import { setHaptics } from './lib/haptics.js';
import { earned, ACHIEVEMENTS } from './lib/game.js';
import { dayKey, streak } from './lib/srs.js';
import Mascot from './components/Mascot.jsx';
import ProfileModal from './components/Profile.jsx';
import { useStore } from './lib/store.js';
import { voiceStatus } from './lib/speech.js';
import { buildUnits, wordSplit, stepSplit, buildSession, taskForKey, withIntros, dueKeys, weakKeys, shuffle, keyWord, buildPlacement } from './lib/course.js';
import { LEVELS } from './lib/levels.js';
import { canListen } from './lib/listen.js';
import { WelcomeSheet, PlacementResult } from './components/Placement.jsx';
import { ScriptCtx, Segmented, Sr, cx } from './components/ui.jsx';
import Home, { UnitTitle } from './components/Home.jsx';
import ReviewHub from './components/ReviewHub.jsx';
import { WordSheet, PhotoSheet, NotebookPage } from './components/MyWords.jsx';
import { StoryPage } from './components/Story.jsx';
import Runner from './components/games/Runner.jsx';
import { storyOf } from './data/stories.js';
import { buildDict, myLesson, keyMy } from './lib/mywords.js';
import { PLACE_RU } from './data/city.js';
import ProgressView from './components/ProgressView.jsx';
import Session from './components/Session.jsx';
import Vocab from './components/Vocab.jsx';
import Dialog from './components/Dialog.jsx';
import Grammar from './components/Grammar.jsx';
import { ImportModal, FormatModal, ResetButton } from './components/Modals.jsx';
import lesson0 from './data/lesson0.js';
import lesson1 from './data/lesson1.js';
import lesson2 from './data/lesson2.js';
import lesson3 from './data/lesson3.js';
import lesson4 from './data/lesson4.js';
import lesson5 from './data/lesson5.js';
import lesson6 from './data/lesson6.js';
import lesson7 from './data/lesson7.js';
import lesson8 from './data/lesson8.js';
import lesson9 from './data/lesson9.js';
import lesson10 from './data/lesson10.js';
import lesson11 from './data/lesson11.js';
import lesson12 from './data/lesson12.js';
import lesson13 from './data/lesson13.js';
import lesson14 from './data/lesson14.js';
import lesson15 from './data/lesson15.js';
import lesson16 from './data/lesson16.js';
import { catalog } from './data/catalog.js';

const BUILT_IN = [lesson0, lesson1, lesson2, lesson3, lesson4, lesson5, lesson6, lesson7, lesson8, lesson9, lesson10, lesson11, lesson12, lesson13, lesson14, lesson15, lesson16];

const TABS = [
  { id: 'learn', label: 'Карта', Icon: MapIcon },
  { id: 'feed', label: 'Лента', Icon: Newspaper },
  { id: 'words', label: 'Слова', Icon: NotebookPen },
  { id: 'progress', label: 'Профиль', Icon: UserRound },
];

// Маршрут в hash: #learn | #review | #progress | #ref-l1-vocab
function parseHash() {
  const h = (location.hash || '').slice(1);
  const m = h.match(/^ref-(l\w+?)-(vocab|dialog|grammar)$/);
  if (m) return { tab: 'ref', lessonId: m[1], part: m[2] };
  const pm = h.match(/^place-(l\w+)$/);
  if (pm) return { tab: 'place', lessonId: pm[1] };
  const sm = h.match(/^story-(l\w+)$/);
  if (sm) return { tab: 'story', lessonId: sm[1] };
  if (h === 'review') return { tab: 'words' }; // старая вкладка «Повторение» теперь внутри «Слов»
  return { tab: TABS.some((t) => t.id === h) ? h : 'learn' };
}

const hasVoice = (st) => ['sr', 'near'].includes(voiceStatus()) && !(st?.listenOffUntil > Date.now());

export default function App() {
  const store = useStore();
  const st = store.state;
  const [route, setRoute] = useState(parseHash);
  const [modal, setModal] = useState(null);
  const [game, setGame] = useState(null);
  const [session, setSession] = useState(null);

  useEffect(() => {
    const on = () => { setRoute(parseHash()); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  const go = (h) => { try { location.hash = h; } catch { /* */ } setRoute(parseHash()); window.scrollTo(0, 0); };

  const lessons = useMemo(() => {
    const imp = st.imported.filter((l) => !BUILT_IN.some((b) => b.number === l.number));
    return [...BUILT_IN, ...imp].sort((a, b) => a.number - b.number);
  }, [st.imported]);

  const course = useMemo(() => {
    const ls = lessons.map((lesson) => {
      const units = buildUnits(lesson, lessons).map((u) => ({ ...u, lessonNumber: lesson.number }));
      return { lesson, units, done: units.filter((u) => st.units[u.id]?.done).length };
    });
    const flat = ls.flatMap((x) => x.units);
    // вводный урок 0 не навязываем тем, кто уже начал основные уроки
    const mainStarted = ls.some((x) => x.lesson.number >= 1 && x.units.some((u) => st.units[u.id]));
    const pool = mainStarted ? ls.filter((x) => x.lesson.number >= 1).flatMap((x) => x.units) : flat;
    return { lessons: ls, flat, next: pool.find((u) => !st.units[u.id]?.done) || flat.find((u) => !st.units[u.id]?.done) || null, anyDone: flat.some((u) => st.units[u.id]) };
  }, [lessons, st.units]);

  // уроки, открытые на карте: пройденные, начатые и текущий
  const openLessons = useMemo(() => {
    const nx = course.next?.lessonNumber;
    return course.lessons.filter((x) => nx == null || x.lesson.number <= nx || x.units.some((u) => st.units[u.id])).map((x) => x.lesson);
  }, [course, st.units]);

  // шаги со словами стали короче (по 6 слов вместо 9): переносим пройденное
  useEffect(() => {
    if (st.split6) return;
    const ids = [];
    for (const l of lessons) {
      const oldG = wordSplit(l, 9), newG = wordSplit(l);
      oldG.forEach((parts, gi) => {
        const doneWords = new Set(parts.filter((p) => st.units[p.id]?.done).flatMap((p) => p.words.map((w) => w.id)));
        (newG[gi] || []).forEach((p) => { if (p.words.every((w) => doneWords.has(w.id))) ids.push(p.id); });
      });
    }
    store.migrateUnits('split6', ids);
  }, []); // eslint-disable-line

  // уроки стали короткими смешанными шагами: шаг засчитан, если все его слова были пройдены в старых шагах «Слова»
  useEffect(() => {
    if (st.steps2) return;
    const ids = [];
    for (const l of lessons) {
      if (!l.dialogs?.length) continue;
      const all = !!(st.units[`${l.id}:final`]?.done || st.units[`${l.id}:check`]?.done);
      const doneWords = new Set(wordSplit(l).flat().filter((p) => st.units[p.id]?.done).flatMap((p) => p.words.map((w) => w.id)));
      for (const s of stepSplit(l)) if (all || s.words.every((w) => doneWords.has(w.id))) ids.push(s.id);
    }
    store.migrateUnits('steps2', ids);
  }, []); // eslint-disable-line

  // сообщения об ошибках, отправленные без сети
  useEffect(() => { flushReports(); const on = () => flushReports(); window.addEventListener('online', on); return () => window.removeEventListener('online', on); }, []);

  // просим браузер не удалять данные сайта сам при нехватке места
  useEffect(() => { try { navigator.storage?.persist?.().catch(() => {}); } catch { /* нет поддержки */ } }, []);

  // чистим повторение от слов, которые не изучались (попали через старую кнопку «Учить» или карточки словаря)
  useEffect(() => {
    if (st.srsClean1) return;
    const keep = new Set();
    for (const l of lessons) for (const part of wordSplit(l).flat()) if (st.units[part.id]?.done) part.words.forEach((w) => keep.add(keyWord(l, w)));
    const drop = Object.keys(st.srs).filter((k) => k.startsWith('w:') && !k.startsWith('w:my:') && !st.seen?.[k] && !keep.has(k));
    store.dropSrs('srsClean1', drop);
  }, []); // eslint-disable-line

  // в уроке 1 появился шаг «Страны»: если урок уже пройден — засчитываем (слова доступны в повторении и словаре)
  useEffect(() => {
    if (st.countries1) return;
    const l1 = course.lessons.find((x) => x.lesson.id === 'l1');
    const done = st.units['l1:final']?.done;
    store.migrateUnits('countries1', done && l1 ? l1.units.filter((u) => u.type === 'words' && u.words.some((w) => ['w70', 'w77'].includes(w))).map((u) => u.id) : []);
  }, []); // eslint-disable-line

  // истории появились в уже пройденных уроках: засчитываем, чтобы урок не стал «недопройденным» (читать можно на полке)
  useEffect(() => {
    if (st.stories1) return;
    const ids = course.lessons.filter((x) => x.units.some((u) => u.type === 'story') && x.units.every((u) => u.type === 'story' || u.type === 'check' || st.units[u.id]?.done))
      .flatMap((x) => x.units.filter((u) => u.type === 'story').map((u) => u.id));
    store.migrateUnits('stories1', ids);
  }, []); // eslint-disable-line

  const due = dueKeys(st);
  const feedUnread = unreadToday(st);

  // для текстов уведомлений: слово из повторения («помнишь, как будет «рынок»?») и текущий урок
  const pushExtra = () => {
    const words = due.filter((k) => k.startsWith('w:') && !k.startsWith('w:my:')).map((k) => {
      const [, lid, wid] = k.split(':');
      const w = lessons.find((l) => l.id === lid)?.vocab.find((x) => x.id === wid);
      return w?.ru?.split(/[;(,/]/)[0].trim();
    }).filter((x) => x && x.length <= 22);
    const ln = course.next ? lessons.find((l) => l.number === course.next.lessonNumber) : null;
    return { quiz: words[Math.floor(Math.random() * words.length)] || '', place: ln ? PLACE_RU[ln.number] || '' : '' };
  };

  // напоминания: после каждого занятия сообщаем серверу, что сегодня уже занимались
  const pushOn = st.push?.on;
  const todayAnswers = st.activity?.[dayKey()]?.answers || 0;
  useEffect(() => {
    if (!pushOn) return;
    const t = setTimeout(() => {
      const snap = snapshot(st, due.length, pushExtra());
      if (isNative()) nativeSchedule(reminderHour(st), snap); else pingPush(reminderHour(st), snap);
    }, 1500);
    return () => clearTimeout(t);
  }, [pushOn, todayAnswers > 0, st.push?.hour, st.push?.auto, (st.sessTimes || []).length, session === null]); // eslint-disable-line

  useEffect(() => { setSound(st.sound); }, [st.sound]);
  useEffect(() => { setHaptics(st.haptics); }, [st.haptics]);
  const dark = useDark(st.theme);

  // достижения: новые — во всплывающее уведомление
  const [toast, setToast] = useState(null);
  useEffect(() => {
    const got = earned(st, course);
    const fresh = ACHIEVEMENTS.filter((a) => got[a.id] && !st.unlocked[a.id]);
    if (fresh.length) {
      store.unlock(fresh.map((a) => a.id));
      setToast(fresh[0]);
    }
  }, [st, course]); // eslint-disable-line
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 3800); return () => clearTimeout(t); }, [toast]);

  const [pendingUnit, setPendingUnit] = useState(null);
  const startUnit = useCallback((unit, stOverride, extra = {}) => {
    const s0 = stOverride || st;
    if (unit.type === 'about' && !s0.profile) { setPendingUnit(unit); setModal('profile'); return; }
    const lesson = lessons.find((l) => l.id === unit.lessonId);
    const tasks = buildSession(unit, lesson, s0, { voice: hasVoice(s0), lessons, mic: canListen() && s0.voiceCheck !== false });
    const i = course.flat.findIndex((u) => u.id === unit.id);
    setSession({ id: Date.now(), unit, title: <UnitTitle u={unit} />, tasks, nextUnit: course.flat[i + 1] || null, goals: unit.type === 'final' || unit.type === 'check' ? lesson.goals : null, skip: extra.skip ? lesson.id : null });
  }, [lessons, st, course]);
  useEffect(() => { // профиль заполнен — запускаем отложенное занятие «О себе»
    if (pendingUnit && st.profile && modal !== 'profile') { const u = pendingUnit; setPendingUnit(null); startUnit(u); }
  }, [st.profile, modal]); // eslint-disable-line

  // Тест на уровень: блоки по районам, от первого несданного
  const [placement, setPlacement] = useState(null); // { li, passed: [{id, acc}], last: {li, acc, pass}, view }
  const availCount = LEVELS.filter((lv) => lessons.some((l) => l.number === lv.to)).length;
  const levelLessons = (lv) => lessons.filter((l) => l.number >= lv.from && l.number <= lv.to);
  const startPlacement = (li, keep) => {
    const lv = LEVELS[li];
    const tasks = buildPlacement(levelLessons(lv), { voice: hasVoice(st) });
    setPlacement((p) => ({ passed: keep && p ? p.passed : [], li, view: null }));
    setSession({ id: Date.now(), unit: null, title: `Тест на уровень · ${lv.id}`, tasks, placement: li });
  };
  const startPlacementAuto = () => {
    const li = LEVELS.slice(0, availCount).findIndex((lv) => !st.units[`l${lv.to}:check`]?.done);
    startPlacement(li < 0 ? 0 : li);
  };
  const onPlacementDone = (acc) => {
    const li = session.placement;
    const lv = LEVELS[li];
    const pass = acc >= 0.75;
    if (pass) {
      const ls = levelLessons(lv);
      const unitIds = course.flat.filter((u) => ls.some((l) => l.id === u.lessonId)).map((u) => u.id);
      const wordKeys = ls.flatMap((l) => l.vocab.filter((w) => w.id).map((w) => keyWord(l, w)));
      store.placeLevel(lv.id, unitIds, wordKeys, acc);
    } else store.setPlacementAsked();
    setSession(null);
    setPlacement((p) => ({ ...p, view: 'result', last: { li, acc, pass }, passed: pass ? [...(p?.passed || []), { id: lv.id, acc }] : (p?.passed || []) }));
  };

  // «Мой блокнот»: свои слова живут как виртуальный урок 'my'
  const dict = useMemo(() => buildDict(lessons), [lessons]);
  const allLessons = useMemo(() => [...lessons, myLesson(st.myWords, lessons)], [lessons, st.myWords]);
  const [wordSheet, setWordSheet] = useState(null); // { word } | null
  const [photoFile, setPhotoFile] = useState(null);
  const photoInput = useRef(null);
  const nb = { add: (w) => setWordSheet({ word: w || null }), edit: (w) => setWordSheet({ word: w }), photo: (f) => setPhotoFile(f) };

  const startKeys = (keys, title) => {
    const tasks = withIntros(shuffle(keys).map((k) => taskForKey(k, allLessons, st, { voice: hasVoice(st) })).filter(Boolean).slice(0, 20), allLessons, st);
    if (tasks.length) setSession({ id: Date.now(), unit: null, title, tasks });
  };
  const startReview = () => startKeys(dueKeys(st).slice(0, 20), 'Повторение');
  const startWeak = () => startKeys(weakKeys(st), 'Слабые места');
  const startMine = () => startKeys(shuffle((st.myWords || []).filter((w) => w.ru)).slice(0, 20).map(keyMy), 'Мои слова');
  // только слова, которые уже встречались в шагах урока (есть в интервальном повторении)
  const startLessonWords = (l) => startKeys(shuffle(l.vocab.filter((w) => w.id && st.srs[keyWord(l, w)])).slice(0, 12).map((w) => keyWord(l, w)), 'Слова урока');

  const refLesson = route.tab === 'ref' || route.tab === 'place' ? lessons.find((l) => l.id === route.lessonId) : null;
  const activeTab = route.tab === 'ref' || route.tab === 'place' ? 'learn' : route.tab === 'story' ? 'words' : route.tab;

  return (
    <ScriptCtx.Provider value={{ script: st.script }}>
      <div className="min-h-screen pb-24 sm:pb-12">
        {route.tab !== 'place' && route.tab !== 'ref' && <header className="sticky top-0 z-20 bg-paper/95 backdrop-blur border-b-[1.5px] border-line/80">
          <div className="max-w-3xl mx-auto px-4 h-14 flex items-center gap-2.5 min-[380px]:gap-4">
            <button onClick={() => go('learn')} className="flex items-center gap-1.5 text-[18px] sm:text-[20px] font-black tracking-tight whitespace-nowrap" aria-label="На главную">
              <Mascot size={34} className="-my-1" /><span className="font-display text-[17px] font-extrabold"><Sr text="Српски с Гуле" /></span>
            </button>
            <nav className="hidden sm:flex items-center gap-1 ml-2">
              {TABS.map((t) => (
                <button key={t.id} onClick={() => go(t.id)} className={cx('relative h-10 px-3 rounded-xl text-[15px] font-extrabold inline-flex items-center gap-1.5 transition-colors border-2',
                  activeTab === t.id ? 'bg-night text-night-ink border-transparent' : 'text-muted hover:text-ink border-transparent')}>
                  <t.Icon size={16} />{t.label}
                  {t.id === 'words' && due.length > 0 && <Badge n={due.length} />}
                  {t.id === 'feed' && feedUnread > 0 && <Dot className="top-1.5 right-1 !bg-accent" label="Новые посты" />}
                  {t.id === 'progress' && backupDue(st) && <Dot />}
                </button>
              ))}
            </nav>
          </div>
        </header>}

        <main className="max-w-3xl mx-auto px-4 pt-6">
          {route.tab === 'learn' && (
            <Home key={st.placement?.date || 0} store={store} course={course} catalog={catalog.filter((c) => !lessons.some((l) => l.number === c.number))}
              startUnit={startUnit} startReview={startReview} dueCount={due.length}
              openPlace={(id) => go(`place-${id}`)} nb={nb} goProfile={() => go('progress')} />
          )}
          {route.tab === 'feed' && <FeedPage store={store} lessons={lessons} />}
          {route.tab === 'words' && <NotebookPage review={<ReviewHub bare startGame={() => setGame('runner')} store={store} lessons={lessons} startReview={startReview} startWeak={startWeak} />} store={store} nb={nb} go={go} startMine={startMine} lessons={openLessons} lockedCount={lessons.length - openLessons.length} startLessonWords={startLessonWords} />}
          {route.tab === 'progress' && <ProgressView store={store} course={course} lessons={lessons} ResetButton={ResetButton} openProfile={() => setModal('profile')} startUnit={startUnit} catalog={catalog.filter((c) => !lessons.some((l) => l.number === c.number))} openModal={setModal} startPlacement={startPlacementAuto} />}
          {route.tab === 'ref' && refLesson && <Reference lesson={refLesson} part={route.part} store={store} go={go} />}
          {route.tab === 'story' && storyOf(route.lessonId) && <StoryPage story={storyOf(route.lessonId)} lessons={lessons} store={store} go={go} />}
          {route.tab === 'place' && refLesson && <Place lesson={refLesson} course={course} store={store} startUnit={startUnit} go={go} />}
        </main>

        {/* нижняя навигация на телефоне */}
        <nav className="sm:hidden fixed bottom-0 inset-x-0 z-20 bg-paper border-t-[1.5px] border-line pb-[env(safe-area-inset-bottom)]">
          <div className="grid grid-cols-4">
            {TABS.map((t) => (
              <button key={t.id} onClick={() => go(t.id)} className={cx('relative h-16 flex flex-col items-center justify-center gap-0.5 text-[12px] font-extrabold', activeTab === t.id ? 'text-ink' : 'text-faint')}>
                <span className={cx('relative w-14 h-8 rounded-xl flex items-center justify-center', activeTab === t.id && 'bg-night text-night-ink')}><t.Icon size={22} strokeWidth={activeTab === t.id ? 2.8 : 2.2} />{t.id === 'words' && due.length > 0 && <Badge n={due.length} className="-top-1.5 -right-3" />}{t.id === 'progress' && backupDue(st) && <Dot className="top-0.5 right-3" />}{t.id === 'feed' && feedUnread > 0 && activeTab !== 'feed' && <Dot className="top-0.5 right-3 !bg-accent" label="Новые посты" />}</span>
                {t.label}
              </button>
            ))}
          </div>
        </nav>
      </div>

      {game === 'runner' && <Runner store={store} lessons={lessons} onClose={() => setGame(null)} />}
      {session && (
        <Session
          key={session.id}
          title={session.title}
          tasks={session.tasks}
          unitId={session.unit?.id}
          nextUnit={session.nextUnit}
          goals={session.goals}
          lessonId={session.unit?.lessonId}
          store={store}
          onClose={() => setSession(null)}
          onFinished={session.placement !== undefined ? onPlacementDone : session.skip ? (acc) => {
            // «Знаю это»: проверка места сдана — засчитываем все шаги места
            if (acc < 0.8) return;
            const l = course.lessons.find((x) => x.lesson.id === session.skip);
            if (l) store.markDone(l.units.filter((u) => u.type !== 'check' || u.id === session.unit.id).map((u) => u.id));
          } : undefined}
          onRetry={() => startUnit(session.unit)}
          onNextUnit={() => startUnit(session.nextUnit)}
        />
      )}

      {wordSheet && <WordSheet key={wordSheet.word?.id || 'new'} store={store} dict={dict} word={wordSheet.word} onClose={() => setWordSheet(null)} />}
      {photoFile && (
        <PhotoSheet key={photoFile.name + photoFile.lastModified + photoFile.size} store={store} dict={dict} file={photoFile}
          onClose={() => setPhotoFile(null)} onRetake={() => photoInput.current?.click()} />
      )}
      <input ref={photoInput} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) setPhotoFile(f); }} />

      {toast && (
        <div className="fixed top-3 inset-x-0 z-[70] flex justify-center px-4 pointer-events-none">
          <div className="anim-pop pointer-events-auto flex items-center gap-3 bg-card rounded-2xl chunk shadow-pop pl-3 pr-5 py-3">
            <AchIcon a={toast} size={48} />
            <div><p className="text-[12px] font-black uppercase tracking-wider text-gold-ink">Новое достижение</p><p className="text-[17px] font-black leading-tight">{toast.title}</p><p className="text-[13px] text-muted font-bold">{toast.desc}</p></div>
          </div>
        </div>
      )}
      {!st.placementAsked && !course.anyDone && !session && !placement && route.tab === 'learn' && (
        <WelcomeSheet onScratch={store.setPlacementAsked} onTest={() => { store.setPlacementAsked(); startPlacement(0); }} />
      )}
      {placement?.view === 'result' && (
        <PlacementResult p={placement} availCount={availCount}
          onContinue={() => startPlacement(placement.last.li + 1, true)}
          onClose={() => { setPlacement(null); go('learn'); }} />
      )}
      {!st.tourDone && (st.placementAsked || course.anyDone) && !placement && route.tab === 'learn' && !session && !modal && <Tour onDone={store.finishTour} />}
      {modal === 'import' && <ImportModal onClose={() => setModal(null)} store={store} />}
      {modal === 'format' && <FormatModal onClose={() => setModal(null)} />}
      {modal === 'profile' && <ProfileModal store={store} onClose={() => { setModal(null); setPendingUnit(null); }} onSaved={() => setModal(null)} />}
    </ScriptCtx.Provider>
  );
}

const Dot = ({ className = 'top-1.5 right-1', label = 'Пора сохранить копию' }) => <span className={cx('absolute w-2.5 h-2.5 rounded-full bg-err ring-2 ring-paper', className)} aria-label={label} />;

function Badge({ n, className }) {
  return <span className={cx('absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-err text-white text-[11px] leading-[18px] text-center tabular-nums font-semibold', className)}>{n > 99 ? '99+' : n}</span>;
}

function Reference({ lesson, part, store, go }) {
  const hasDialogs = lesson.dialogs?.length > 0;
  const opts = [{ value: 'vocab', label: 'Слова' }, ...(hasDialogs ? [{ value: 'dialog', label: 'Диалоги' }] : []), { value: 'grammar', label: 'Грамматика' }];
  const cur = part === 'dialog' && !hasDialogs ? 'vocab' : part;
  const [report, setReport] = useState(false);
  return (
    <div className="max-w-[520px] mx-auto">
      <div className="flex items-start gap-3 mb-4">
        <button onClick={() => go(`place-${lesson.id}`)} aria-label="Назад к уроку" className="w-11 h-11 -ml-1 rounded-2xl flex items-center justify-center shrink-0 text-ink active:bg-ink/[.06]"><ArrowLeft size={24} strokeWidth={2.4} /></button>
        <div className="min-w-0 pt-0.5">
          <h1 className="font-display text-[24px] font-extrabold leading-tight">Справочник урока</h1>
          <p className="text-[14px] font-semibold text-muted leading-snug truncate">{PLACE_RU[lesson.number] || <Sr text={lesson.title} />}{PLACE_RU[lesson.number] && <> · <Sr text={lesson.title} /></>}</p>
        </div>
      </div>
      <Segmented value={cur} onChange={(p) => go(`ref-${lesson.id}-${p}`)} className="w-full [&_button]:flex-1 mb-5" options={opts} />
      {cur === 'vocab' && <Vocab lesson={lesson} store={store} />}
      {cur === 'dialog' && <Dialog lesson={lesson} />}
      {cur === 'grammar' && <Grammar lesson={lesson} />}
      <div className="flex justify-center mt-6"><ReportLink onClick={() => setReport(true)} /></div>
      {report && <ReportSheet ctx={{ where: `урок ${lesson.id} · справочник · ${opts.find((o) => o.value === cur)?.label}` }} store={store} onClose={() => setReport(false)} />}
    </div>
  );
}
