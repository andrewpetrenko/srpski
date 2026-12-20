import { useCallback, useEffect, useState } from 'react';
import { schedule, dayKey, streakOf, freezeOffer } from './srs.js';
import { XP_CORRECT, XP_FINISH, XP_PERFECT, XP_MISSION, XP_EXAM, FREEZE_COST, balance } from './game.js';
import { levelForExam } from './levels.js';

const KEY = 'srpski-shapic-v2';
const OLD_KEY = 'srpski-shapic-v1';

const initial = {
  script: 'cyr',
  srs: {},          // { [key]: { box, due, n, ok, bad, last } }
  seen: {},         // слова, с которыми уже познакомились (карточка intro)
  units: {},        // { [unitId]: { best, last, runs, done } }
  activity: {},     // { 'YYYY-MM-DD': { answers, correct, sessions } }
  goal: 10,         // чевапов в день: 5 / 10 / 20
  sound: true,
  theme: 'system', // 'system' | 'light' | 'dark'
  cev: 2,          // версия валюты: 2 = чевапы (1 за верный ответ)
  spent: 0,        // чевапы, потраченные на заморозку серии
  frozen: {},      // { 'YYYY-MM-DD': true } — дни, когда серию спас Гуле
  tourDone: false, // тур гуся при первом запуске
  stats: { sessions: 0, perfect: 0, reviews: 0, night: false },
  bestStreak: 0,
  unlocked: {},     // { [achievementId]: ts }
  profile: null,    // «О себе»: { name, g, country, nat, job, city }
  cando: {},        // самооценка умений: { [lessonId]: { [goalIndex]: true } }
  missions: {},     // { 'YYYY-MM-DD': { id, done, skip } }
  missionsDone: 0,
  tipDismissed: false,
  gooseClosed: null, // день, когда закрыли записку гуся ('YYYY-MM-DD')
  myWords: [],     // «Мой блокнот»: { id, sr, ru, tag, note, ts }
  imported: [],
};

function migrate() {
  try {
    const old = JSON.parse(localStorage.getItem(OLD_KEY) || 'null');
    if (!old) return initial;
    const s = { ...initial, script: old.script || 'cyr', imported: old.imported || [] };
    // старые ошибки → в повторение
    for (const m of Object.values(old.mistakes || {})) {
      const key = m.type === 'word' ? `w:${m.lessonId}:${m.refId}` : `i:${m.lessonId}:${m.refId}`;
      s.srs[key] = { box: 1, due: Date.now(), n: m.count, ok: 0, bad: m.count, last: m.ts };
    }
    return s;
  } catch { return initial; }
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    const s = raw ? { ...initial, ...JSON.parse(raw) } : migrate();
    // переход с динаров (10 за ответ) на чевапы (1 за ответ)
    if (raw && (JSON.parse(raw).cev || 0) < 2) {
      for (const d of Object.values(s.activity || {})) if (d.xp) d.xp = Math.round(d.xp / 10);
      s.goal = 10;
      s.cev = 2;
    }
    if (![5, 10, 20].includes(s.goal)) s.goal = 10;
    s.frozen = s.frozen || {};
    s.stats = { ...initial.stats, ...s.stats };
    return s;
  } catch { return initial; }
}

export function useStore() {
  const [state, setState] = useState(load);
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* */ } }, [state]);
  const update = useCallback((fn) => setState((s) => fn(structuredClone(s)) || s), []);

  return {
    state,
    setScript: (script) => update((s) => { s.script = script; return s; }),
    setGoal: (goal) => update((s) => { s.goal = goal; return s; }),
    setSound: (v) => update((s) => { s.sound = v; return s; }),
    // лента: ответ на вопрос поста = пост прочитан; засчитывается в цель дня и серию
    feedAnswer: (id, ok) => update((s) => {
      s.feed = { answered: {}, saved: {}, ...s.feed };
      if (id in s.feed.answered) return s;
      s.feed.answered = { ...s.feed.answered, [id]: ok };
      const d = dayKey();
      const a = { answers: 0, correct: 0, sessions: 0, xp: 0, ...s.activity[d] };
      a.answers += 1; if (ok) a.correct += 1; a.xp += ok ? 2 : 1;
      s.activity[d] = a;
      return s;
    }),
    feedSave: (id) => update((s) => {
      s.feed = { answered: {}, saved: {}, ...s.feed };
      const saved = { ...s.feed.saved };
      if (saved[id]) delete saved[id]; else saved[id] = dayKey();
      s.feed.saved = saved;
      return s;
    }),
    setHaptics: (v) => update((s) => { s.haptics = v; return s; }),
    setVoiceCheck: (v) => update((s) => { s.voiceCheck = v; return s; }),
    markBackup: () => update((s) => { s.backupAt = Date.now(); s.backupSnooze = 0; return s; }),
    snoozeBackup: (days) => update((s) => { s.backupSnooze = Date.now() + days * 864e5; return s; }),
    setPush: (patch) => update((s) => { s.push = { ...(s.push || {}), ...patch }; return s; }),
    setGameBest: (id, v) => update((s) => { s.games = { ...(s.games || {}), [id]: v }; return s; }),
    setListenOff: (until) => update((s) => { s.listenOffUntil = until; return s; }),
    setPlacementAsked: () => update((s) => { s.placementAsked = true; return s; }),
    /** Тест на уровень: засчитать юниты уровня и поставить слова в повторение на среднюю ступень */
    placeLevel: (levelId, unitIds, wordKeys, acc) => update((s) => {
      const now = Date.now();
      for (const id of unitIds) if (!s.units[id]?.done) s.units[id] = { best: acc, last: acc, runs: 1, done: true, placed: true };
      wordKeys.forEach((k, i) => { if (!s.srs[k]) s.srs[k] = { box: 2, due: now + (1 + (i % 6)) * 864e5, n: 1, ok: 1, bad: 0 }; });
      s.placement = { level: levelId, date: now };
      s.placementAsked = true;
      return s;
    }),
    dropSrs: (flag, keys) => update((s) => {
      if (s[flag]) return s;
      for (const k of keys) delete s.srs[k];
      s[flag] = true;
      return s;
    }),
    markDone: (ids) => update((s) => {
      for (const id of ids) if (!s.units[id]?.done) s.units[id] = { best: 0.8, last: 0.8, runs: 1, done: true, skipped: true };
      return s;
    }),
    migrateUnits: (flag, ids) => update((s) => {
      if (s[flag]) return s;
      for (const id of ids) if (!s.units[id]?.done) s.units[id] = { best: 1, last: 1, runs: 1, done: true };
      s[flag] = true;
      return s;
    }),
    setTheme: (v) => update((s) => { s.theme = v; return s; }),
    freezeStreak: () => update((s) => {
      const o = freezeOffer(s);
      if (!o || o.cooldown || balance(s) < FREEZE_COST) return s;
      s.frozen = { ...s.frozen, [o.day]: true };
      s.spent = (s.spent || 0) + FREEZE_COST;
      return s;
    }),
    finishTour: () => update((s) => { s.tourDone = true; return s; }),
    setProfile: (p) => update((s) => { s.profile = p; return s; }),
    toggleCando: (lessonId, i) => update((s) => { s.cando[lessonId] = { ...s.cando[lessonId], [i]: !s.cando[lessonId]?.[i] }; return s; }),
    skipMission: () => update((s) => { const d = dayKey(); const m = s.missions[d] || {}; s.missions[d] = { ...m, skip: (m.skip || 0) + 1 }; return s; }),
    completeMission: (id) => update((s) => {
      const d = dayKey();
      if (s.missions[d]?.done) return s;
      s.missions[d] = { ...s.missions[d], id, done: true };
      s.missionsDone = (s.missionsDone || 0) + 1;
      const a = { answers: 0, correct: 0, sessions: 0, xp: 0, ...s.activity[d] };
      a.xp += XP_MISSION; a.answers += 1; a.correct += 1;
      s.activity[d] = a;
      return s;
    }),
    unlock: (ids) => update((s) => { ids.forEach((id) => { s.unlocked[id] = s.unlocked[id] || Date.now(); }); return s; }),
    dismissTip: () => update((s) => { s.tipDismissed = true; return s; }),
    closeGoose: () => update((s) => { s.gooseClosed = dayKey(); return s; }),
    addWords: (list) => update((s) => {
      s.myWords = s.myWords || [];
      const have = new Set(s.myWords.map((w) => w.sr.toLowerCase()));
      for (const w of list) {
        if (!w.sr || have.has(w.sr.toLowerCase())) continue;
        have.add(w.sr.toLowerCase());
        s.myWords.unshift({ ts: Date.now(), ...w });
        if (w.ru) s.srs[`w:my:${w.id}`] = { box: 0, due: Date.now(), n: 0, ok: 0, bad: 0 };
      }
      return s;
    }),
    editWord: (id, patch) => update((s) => {
      const w = (s.myWords || []).find((x) => x.id === id);
      if (!w) return s;
      Object.assign(w, patch);
      const k = `w:my:${id}`;
      if (w.ru && !s.srs[k]) s.srs[k] = { box: 0, due: Date.now(), n: 0, ok: 0, bad: 0 };
      if (!w.ru) delete s.srs[k];
      return s;
    }),
    removeWord: (id) => update((s) => { s.myWords = (s.myWords || []).filter((x) => x.id !== id); delete s.srs[`w:my:${id}`]; return s; }),
    markSeen: (key) => update((s) => { s.seen[key] = true; return s; }),
    grade: (key, ok) => update((s) => {
      if (key) s.srs[key] = schedule(s.srs[key], ok);
      const d = dayKey();
      const a = { answers: 0, correct: 0, sessions: 0, xp: 0, ...s.activity[d] };
      a.answers += 1; if (ok) { a.correct += 1; a.xp += XP_CORRECT; }
      s.activity[d] = a;
      return s;
    }),
    finishSession: (unitId, acc) => update((s) => {
      const d = dayKey();
      { const n = new Date(); s.sessTimes = [...(s.sessTimes || []), n.getHours() * 60 + n.getMinutes()].slice(-20); } // для «умного» времени напоминаний
      const a = { answers: 0, correct: 0, sessions: 0, xp: 0, ...s.activity[d] };
      a.sessions += 1;
      a.xp += XP_FINISH + (acc === 1 ? XP_PERFECT : 0);
      s.activity[d] = a;
      s.stats.sessions += 1;
      if (acc === 1) s.stats.perfect += 1;
      if (!unitId) s.stats.reviews += 1;
      if (new Date().getHours() >= 22) s.stats.night = true;
      s.bestStreak = Math.max(s.bestStreak || 0, streakOf(s));
      if (unitId) {
        const u = s.units[unitId] || { best: 0, runs: 0 };
        if (!u.done && acc >= 0.8 && levelForExam(unitId)) a.xp += XP_EXAM; // сдан экзамен на уровень
        s.units[unitId] = { best: Math.max(u.best, acc), last: acc, runs: u.runs + 1, done: u.done || acc >= 0.8 };
      }
      return s;
    }),
    importLesson: (lesson) => update((s) => {
      s.imported = s.imported.filter((l) => l.number !== lesson.number && l.id !== lesson.id);
      s.imported.push(lesson);
      return s;
    }),
    removeImported: (id) => update((s) => { s.imported = s.imported.filter((l) => l.id !== id); return s; }),
    // Импорт резервной копии: принимаем только объект, похожий на наш прогресс
    replaceState: (obj) => {
      const data = obj && obj.app === 'srpski' ? obj.state : obj;
      if (!data || typeof data !== 'object' || !('units' in data || 'srs' in data)) return false;
      const next = structuredClone({ ...initial, ...data, stats: { ...initial.stats, ...(data.stats || {}) } });
      if ((data.cev || 0) < 2) { for (const d of Object.values(next.activity || {})) if (d.xp) d.xp = Math.round(d.xp / 10); next.goal = 10; next.cev = 2; }
      setState(next);
      return true;
    },
    resetProgress: () => update((s) => {
      const n = { ...initial, script: s.script, imported: s.imported, goal: s.goal, sound: s.sound, tipDismissed: true, myWords: s.myWords || [], srs: {} };
      for (const w of n.myWords) if (w.ru) n.srs[`w:my:${w.id}`] = { box: 0, due: Date.now(), n: 0, ok: 0, bad: 0 };
      return n;
    }),
  };
}
