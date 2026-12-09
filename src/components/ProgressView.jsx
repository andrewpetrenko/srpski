import React, { useState } from 'react';
import { Flame, BookOpen, Target, Zap, Volume2, VolumeX, Shield, Moon, Sun, SunMoon, GraduationCap, ListChecks, Award, Library, Map as MapIcon } from 'lucide-react';
import { Segmented, Sheet, Row } from './ui.jsx';
import { totalXp, balance, todayGoal, ACHIEVEMENTS, earned, FREEZE_COST } from '../lib/game.js';
import { AchIcon } from './Achievements.jsx';
import { CanDo } from './Session.jsx';
import { aboutSentences } from '../data/life.js';
import { UserRound, MapPin } from 'lucide-react';
import { Button } from './ui.jsx';
import { Card, Sr, cx } from './ui.jsx';
import { wordStats, keyWord } from '../lib/course.js';
import { dayKey, streakOf, freezeOffer, strength } from '../lib/srs.js';
import { UNIT_ICON, plural } from './Home.jsx';
import { LevelLadder } from './Levels.jsx';
import { levelState } from '../lib/levels.js';
import { canListen } from '../lib/listen.js';
import { MicTest } from './SpeechCheck.jsx';
import Backup from './Backup.jsx';
import { Cevap, Plate } from './Icons.jsx';
import Mascot from './Mascot.jsx';
import { sfx } from '../lib/fx.js';
import { Lock, Upload, FileJson } from 'lucide-react';

const LEVELS = [
  { k: 'mastered', label: 'Твёрдо', cls: 'bg-ok' },
  { k: 'known', label: 'Знаю', cls: 'bg-accent' },
  { k: 'learning', label: 'Изучаю', cls: 'bg-gold' },
  { k: 'new', label: 'Новые', cls: 'bg-ink/[.08]' },
];

export default function ProgressView({ startPlacement, store, course, lessons, ResetButton, openProfile, startUnit, catalog = [], openModal }) {
  const st = store.state;
  const ws = wordStats(lessons, st);
  const totalWords = Object.values(ws).reduce((a, b) => a + b, 0);
  const acts = Object.values(st.activity);
  const answers = acts.reduce((a, x) => a + (x.answers || 0), 0);
  const correct = acts.reduce((a, x) => a + (x.correct || 0), 0);
  const s = streakOf(st);
  const xpAll = totalXp(st);
  const bal = balance(st);
  const goal = todayGoal(st);
  const portion = st.activity[dayKey()]?.xp || 0;
  const offer = freezeOffer(st);
  const canFreeze = offer && !offer.cooldown && bal >= FREEZE_COST;
  const got = earned(st, course);
  const gotN = ACHIEVEMENTS.filter((a) => got[a.id]).length;

  const days = Array.from({ length: 14 }, (_, i) => {
    const t = Date.now() - (13 - i) * 864e5;
    const d = new Date(t);
    return { key: dayKey(t), label: ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'][d.getDay()], n: st.activity[dayKey(t)]?.xp || 0, today: i === 13 };
  });
  const max = Math.max(goal, ...days.map((d) => d.n));
  const monday = new Date(); monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const week = Array.from({ length: 7 }, (_, i) => { const d = new Date(monday); d.setDate(monday.getDate() + i); const k = dayKey(d.getTime()); return { k, label: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'][i], on: !!st.activity[k]?.answers, frozen: !!st.frozen?.[k], today: k === dayKey(), future: d.getTime() > Date.now() && k !== dayKey() }; });

  const [sheet, setSheet] = useState(null);
  const ls = levelState(st, course);
  const skillsAll = course.lessons.filter((x) => x.lesson.goals?.length);
  const skillsTotal = skillsAll.reduce((a, x) => a + x.lesson.goals.length, 0);
  const skillsGot = skillsAll.reduce((a, x) => a + Object.values(st.cando[x.lesson.id] || {}).filter(Boolean).length, 0);
  const close = () => setSheet(null);

  return (
    <div>
      <h1 className="font-display text-[26px] font-extrabold mb-4">Профиль</h1>

      <div className="grid grid-cols-2 gap-2 mb-3">
        <MiniStat icon={<Cevap size={22} />} value={bal} label="чевапов" />
        <MiniStat icon={<Flame size={20} strokeWidth={2.4} className="text-flame" fill="currentColor" />} value={s} label={`${plural(s, 'день', 'дня', 'дней')} подряд`} />
        <MiniStat icon={<BookOpen size={20} strokeWidth={2.4} className="text-ok" />} value={ws.known + ws.mastered} label="слов выучено" />
        <MiniStat icon={<Target size={20} strokeWidth={2.4} className="text-accent-ink" />} value={answers ? `${Math.round((correct / answers) * 100)}%` : '—'} label="точность" />
      </div>

      <Card className="mb-3 divide-y-[1.5px] divide-line/70 overflow-hidden">
        <Row icon={<GraduationCap size={19} />} title="Уровень языка" value={`${ls.current ? ls.current.id : 'старт'}${ls.target ? ` → ${ls.target.id}` : ''}`} onClick={() => setSheet('level')} />
        <Row icon={<Target size={19} />} title="Тест на уровень" value={st.placement ? st.placement.level : 'пройти'} onClick={startPlacement} />
        <Row icon={<ListChecks size={19} />} title="Умения" value={`${skillsGot} из ${skillsTotal}`} onClick={() => setSheet('skills')} />
        <Row icon={<Award size={19} />} title="Значки" value={`${gotN} из ${ACHIEVEMENTS.length}`} onClick={() => setSheet('badges')} />
        <Row icon={<Library size={19} />} title="Словарь и уроки" value={`${totalWords} слов`} onClick={() => setSheet('vocab')} />
        <Row icon={<UserRound size={19} />} title="О себе" value={st.profile ? st.profile.name || '✓' : 'заполнить'} onClick={openProfile} />
        <Row icon={<MapIcon size={19} />} title="План курса" onClick={() => setSheet('plan')} />
        <Row icon={<Shield size={19} />} title="Резервная копия" onClick={() => setSheet('backup')} />
      </Card>

      <Card className="p-4 mb-3 flex flex-col gap-4">
        <div>
          <p className="text-[13px] font-bold text-muted mb-1.5">Цель дня, чевапов</p>
          <Segmented value={goal} onChange={store.setGoal} className="w-full [&_button]:flex-1" options={[{ value: 5, label: '5' }, { value: 10, label: '10' }, { value: 20, label: '20' }]} />
        </div>
        <div>
          <p className="text-[13px] font-bold text-muted mb-1.5">Тема</p>
          <Segmented value={st.theme || 'system'} onChange={store.setTheme} className="w-full [&_button]:flex-1"
            options={[{ value: 'system', label: 'Авто' }, { value: 'light', label: 'Светлая' }, { value: 'dark', label: 'Тёмная' }]} />
        </div>
        {canListen() && (
          <div className="flex items-center justify-between gap-3">
            <button type="button" onClick={() => setSheet('mic')} className="text-left min-w-0">
              <p className="font-bold text-[15.5px]">Проверка произношения</p>
              <p className="text-[13px] text-accent-ink font-semibold">Проверить микрофон</p>
            </button>
            <button role="switch" aria-checked={st.voiceCheck !== false} aria-label="Проверка произношения" onClick={() => store.setVoiceCheck(st.voiceCheck === false)} className={cx('w-14 h-8 rounded-full p-1 transition-colors shrink-0', st.voiceCheck !== false ? 'bg-ok' : 'bg-ink/15')}>
              <span className={cx('block w-6 h-6 rounded-full bg-white shadow transition-transform', st.voiceCheck !== false && 'translate-x-6')} />
            </button>
          </div>
        )}
        <div className="flex items-center justify-between">
          <p className="font-bold text-[15.5px]">Звуки</p>
          <button role="switch" aria-checked={st.sound} aria-label="Звуки" onClick={() => store.setSound(!st.sound)} className={cx('w-14 h-8 rounded-full p-1 transition-colors', st.sound ? 'bg-ok' : 'bg-ink/15')}>
            <span className={cx('block w-6 h-6 rounded-full bg-white shadow transition-transform', st.sound && 'translate-x-6')} />
          </button>
        </div>
      </Card>

      <div className="flex justify-center mt-6"><ResetButton onReset={store.resetProgress} /></div>

      {sheet === 'level' && <Sheet title="Уровень языка" onClose={close}><LevelLadder store={store} course={course} startUnit={(u) => { close(); startUnit(u); }} bare /></Sheet>}
      {sheet === 'skills' && <Sheet title="Умения" onClose={close}><Skills store={store} course={course} /></Sheet>}
      {sheet === 'badges' && <Sheet title="Значки" onClose={close}>
      <div>
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-x-2 gap-y-5">
          {ACHIEVEMENTS.map((a) => (
            <div key={a.id} className="flex flex-col items-center text-center">
              <AchIcon a={a} got={got[a.id]} size={60} />
              <p className={cx('text-[13.5px] font-black mt-2 leading-tight', !got[a.id] && 'text-faint')}>{a.title}</p>
              <p className="text-[12px] text-muted font-bold leading-tight mt-0.5">{a.desc}</p>
            </div>
          ))}
        </div>
      </div>
      </Sheet>}
      {sheet === 'vocab' && <Sheet title="Словарь и уроки" onClose={close}>
      <div className="mb-6">
        <div className="flex h-4 rounded-full overflow-hidden bg-ink/[.06] gap-0.5">
          {LEVELS.map((l) => ws[l.k] > 0 && <div key={l.k} className={l.cls} style={{ width: `${(ws[l.k] / totalWords) * 100}%` }} />)}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-3">
          {LEVELS.map((l) => (
            <div key={l.k} className="flex items-center gap-2 text-[14px]">
              <span className={cx('w-2.5 h-2.5 rounded-full', l.cls)} /><span className="text-muted">{l.label}</span><span className="font-semibold tabular-nums ml-auto sm:ml-0">{ws[l.k]}</span>
            </div>
          ))}
        </div>
      </div>
      <div>
        <div className="space-y-5">
          {course.lessons.map(({ lesson, units, done }) => {
            const words = lesson.vocab.filter((w) => w.id);
            const known = words.filter((w) => ['known', 'mastered'].includes(strength(st.srs[keyWord(lesson, w)]))).length;
            return (
              <div key={lesson.id}>
                <div className="flex items-baseline justify-between gap-2">
                  <p className="font-medium">Урок {lesson.number}. <Sr text={lesson.title} /></p>
                  <span className="text-[13px] text-muted tabular-nums whitespace-nowrap">{done}/{units.length}</span>
                </div>
                <div className="h-2 rounded-full bg-ink/[.06] mt-1.5 overflow-hidden">
                  <div className="h-full bg-accent rounded-full" style={{ width: `${(done / units.length) * 100}%` }} />
                </div>
                <p className="text-[13px] text-muted mt-1">слов выучено: {known} из {words.length}</p>
                <ul className="mt-2 grid sm:grid-cols-2 gap-x-4 gap-y-1">
                  {units.filter((u) => u.type !== 'words').map((u) => {
                    const r = st.units[u.id];
                    const Icon = UNIT_ICON[u.type];
                    return (
                      <li key={u.id} className="flex items-center gap-2 text-[14px] py-0.5">
                        <Icon size={15} className="text-faint shrink-0" />
                        <span className="flex-1 truncate">{u.titleSr ? <Sr text={u.title} /> : u.title}</span>
                        <span className={cx('tabular-nums text-[13px] font-medium', !r ? 'text-faint' : r.best >= 0.8 ? 'text-ok' : 'text-warn')}>{r ? `${Math.round(r.best * 100)}%` : '—'}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      </div>
      </Sheet>}
      {sheet === 'plan' && <Sheet title="План курса" onClose={close}>
      <div>
        <div className="flex flex-wrap items-end justify-between gap-3 mb-3">
          <div />
          <div className="flex gap-2">
            <Button variant="line" className="h-10 px-3 text-[14px]" onClick={() => openModal?.('format')}><FileJson size={16} /> Формат</Button>
            <Button variant="soft" className="h-10 px-3 text-[14px]" onClick={() => openModal?.('import')}><Upload size={16} /> Загрузить</Button>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-1.5">
          {catalog.map((c) => (
            <div key={c.number} className="min-w-0 flex items-center gap-3 px-3 py-2 rounded-2xl bg-ink/[.035]">
              <span className="w-8 h-8 rounded-xl bg-card flex items-center justify-center text-[13px] font-bold text-faint">{c.number}</span>
              <div className="flex-1 min-w-0"><p className="text-[14.5px] font-bold text-ink/70 truncate"><Sr text={c.title} /></p><p className="text-[12px] text-faint truncate">{c.titleRu}</p></div>
              <Lock size={15} className="text-faint shrink-0" />
            </div>
          ))}
        </div>
      </div>
      </Sheet>}
      {sheet === 'mic' && <Sheet title="Проверка микрофона" onClose={close}><MicTest /></Sheet>}
      {sheet === 'backup' && <Sheet title="Резервная копия" onClose={close}><Backup store={store} bare /></Sheet>}
    </div>
  );
}

function MiniStat({ icon, value, label }) {
  return (
    <div className="rounded-2xl bg-card border-[1.5px] border-line px-3 py-2.5 flex items-center gap-2.5">
      <span className="shrink-0">{icon}</span>
      <span className="min-w-0"><span className="block font-display text-[17px] font-bold leading-tight tabular-nums">{value}</span><span className="block text-[12px] text-muted leading-tight truncate">{label}</span></span>
    </div>
  );
}

function Skills({ store, course }) {
  const st = store.state;
  const all = course.lessons.filter((x) => x.lesson.goals?.length);
  const total = all.reduce((a, x) => a + x.lesson.goals.length, 0);
  const got = all.reduce((a, x) => a + Object.values(st.cando[x.lesson.id] || {}).filter(Boolean).length, 0);
  return (
    <div>
      <p className="text-[13.5px] text-muted font-semibold mb-3">Отмечай, когда получается вживую.</p>
      <div className="h-3 rounded-full bg-ink/[.07] overflow-hidden mb-4"><div className="h-full bg-ok rounded-full" style={{ width: `${total ? (got / total) * 100 : 0}%` }} /></div>
      <div className="space-y-4">
        {all.map(({ lesson }) => (
          <div key={lesson.id}>
            <p className="text-[14px] font-black mb-1">Урок {lesson.number}. <Sr text={lesson.title} /></p>
            <CanDo goals={lesson.goals} lessonId={lesson.id} store={store} />
          </div>
        ))}
      </div>
    </div>
  );
}

function Tile({ icon, value, label, tone }) {
  return (
    <Card className="p-4">
      <div className={tone}>{icon}</div>
      <p className="text-[26px] font-black tabular-nums mt-1 leading-tight">{value}</p>
      <p className="text-[13px] text-muted font-bold leading-snug">{label}</p>
    </Card>
  );
}
