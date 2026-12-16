import React, { useState } from 'react';
import { Flame, BookOpen, Target, Zap, Volume2, VolumeX, Shield, Moon, Sun, SunMoon, GraduationCap, ListChecks, Award, Library, Map as MapIcon, MessageCircle } from 'lucide-react';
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
import Backup, { backupDue } from './Backup.jsx';
import { ReportSheet } from './Report.jsx';
import { ReminderSettings } from './Reminders.jsx';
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
        <Row icon={<Award size={19} />} title="Достижения" value={`${gotN} из ${ACHIEVEMENTS.length}`} onClick={() => setSheet('badges')} />
        <Row icon={<UserRound size={19} />} title="О себе" value={st.profile ? st.profile.name || '✓' : 'заполнить'} onClick={openProfile} />
        <Row icon={<MessageCircle size={19} />} title="Написать автору" onClick={() => setSheet('feedback')} />
        <Row icon={<Shield size={19} />} title="Резервная копия" value={backupDue(st) ? <span className="inline-flex items-center gap-1.5 text-err font-bold"><span className="w-2 h-2 rounded-full bg-err" />пора</span> : st.backupAt ? 'сохранена' : ''} onClick={() => setSheet('backup')} />
      </Card>

      <Card className="p-4 mb-3 flex flex-col gap-4">
        <div>
          <p className="text-[13px] font-bold text-muted mb-1.5">Цель дня, чевапов</p>
          <Segmented value={goal} onChange={store.setGoal} className="w-full [&_button]:flex-1" options={[{ value: 5, label: '5' }, { value: 10, label: '10' }, { value: 20, label: '20' }]} />
        </div>
        <ReminderSettings store={store} />
        <div>
          <p className="text-[13px] font-bold text-muted mb-1.5">Сербский текст</p>
          <Segmented value={st.script} onChange={store.setScript} className="w-full [&_button]:flex-1"
            options={[{ value: 'cyr', label: 'Кириллица' }, { value: 'lat', label: 'Latinica' }]} />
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
        <div className="flex items-center justify-between">
          <p className="font-bold text-[15.5px]">Вибрация</p>
          <button role="switch" aria-checked={st.haptics !== false} aria-label="Вибрация" onClick={() => store.setHaptics(st.haptics === false)} className={cx('w-14 h-8 rounded-full p-1 transition-colors', st.haptics !== false ? 'bg-ok' : 'bg-ink/15')}>
            <span className={cx('block w-6 h-6 rounded-full bg-white shadow transition-transform', st.haptics !== false && 'translate-x-6')} />
          </button>
        </div>
      </Card>

      <div className="flex justify-center items-center gap-5 mt-6">
        <button type="button" onClick={() => openModal?.('import')} className="text-[14px] font-semibold text-muted">Загрузить свой урок</button>
        <ResetButton onReset={store.resetProgress} />
      </div>

      {sheet === 'feedback' && <ReportSheet title="Написать автору" kinds={false} ctx={{ where: 'профиль' }} store={store} onClose={close} />}
      {sheet === 'level' && <Sheet title="Уровень языка" onClose={close}>
        <LevelLadder store={store} course={course} startUnit={(u) => { close(); startUnit(u); }} bare />
        <Button variant="soft" className="w-full h-12 mt-4" onClick={() => { close(); startPlacement(); }}><Target size={18} /> {st.placement ? `Пройти тест заново · было ${st.placement.level}` : 'Пройти тест на уровень'}</Button>
      </Sheet>}
      {sheet === 'badges' && <Sheet title="Достижения" onClose={close}>
      <p className="text-[13px] font-bold text-muted mb-3">Значки · {gotN} из {ACHIEVEMENTS.length}</p>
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
      <p className="text-[13px] font-bold text-muted mt-8 mb-2">Умения · {skillsGot} из {skillsTotal}</p>
      <Skills store={store} course={course} />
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
