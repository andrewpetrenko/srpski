// Игровой слой: очки опыта, уровни, достижения.
import { streakOf } from './srs.js';

// Валюта — чевапы: 1 верный ответ = 1 чевап. «Десятка» (10) — обычная цель дня.
export const XP_CORRECT = 1;
export const XP_FINISH = 0;
export const XP_PERFECT = 2;
export const XP_MISSION = 3;
export const XP_EXAM = 50;
export const FREEZE_COST = 10;

/** Уровень n требует 50·n·(n+1) XP суммарно: 100, 300, 600, 1000… */
export function levelInfo(total) {
  let n = 0;
  while (50 * (n + 1) * (n + 2) <= total) n += 1;
  const from = 50 * n * (n + 1);
  const to = 50 * (n + 1) * (n + 2);
  return { level: n + 1, into: total - from, need: to - from, pct: (total - from) / (to - from) };
}

export const totalXp = (st) => Object.values(st.activity).reduce((a, d) => a + (d.xp || 0), 0);
/** Чевапы на руках: заработано минус потрачено на заморозку серии */
export const balance = (st) => Math.max(0, totalXp(st) - (st.spent || 0));
export const todayGoal = (st) => [5, 10, 20].includes(st.goal) ? st.goal : 10;

export const ACHIEVEMENTS = [
  { id: 'first', title: 'Первый шаг', desc: 'Пройти первое занятие', icon: 'Footprints', color: 'accent' },
  { id: 'perfect', title: 'Без ошибок', desc: 'Занятие без единой ошибки', icon: 'Gem', color: 'violet' },
  { id: 'streak3', title: 'Три дня', desc: '3 дня подряд', icon: 'Flame', color: 'flame' },
  { id: 'streak7', title: 'Неделя', desc: '7 дней подряд', icon: 'Flame', color: 'err' },
  { id: 'words25', title: 'Первые слова', desc: '25 слов отвечены верно', icon: 'BookOpen', color: 'ok' },
  { id: 'words100', title: 'Словарь', desc: '100 слов отвечены верно', icon: 'Library', color: 'ok' },
  { id: 'latin', title: 'Латиница', desc: 'Пройти занятие по латинице', icon: 'Type', color: 'accent' },
  { id: 'review', title: 'Повторение', desc: 'Завершить повторение', icon: 'RotateCcw', color: 'gold' },
  { id: 'lesson1', title: 'Урок 1', desc: 'Пройти весь урок 1', icon: 'Trophy', color: 'gold' },
  { id: 'lesson2', title: 'Урок 2', desc: 'Пройти весь урок 2', icon: 'Trophy', color: 'gold' },
  { id: 'lesson3', title: 'Урок 3', desc: 'Пройти весь урок 3', icon: 'Trophy', color: 'gold' },
  { id: 'lesson4', title: 'Урок 4', desc: 'Пройти весь урок 4', icon: 'Trophy', color: 'gold' },
  { id: 'lesson5', title: 'Урок 5', desc: 'Пройти весь урок 5', icon: 'Trophy', color: 'gold' },
  { id: 'lesson6', title: 'Урок 6', desc: 'Пройти весь урок 6', icon: 'Trophy', color: 'gold' },
  { id: 'xp1000', title: 'Пир', desc: 'Собрать 300 чевапов', icon: 'Coins', color: 'gold' },
  { id: 'life5', title: 'Настоящая жизнь', desc: '5 заданий дня в реальной жизни', icon: 'MapPin', color: 'err' },
  { id: 'check', title: 'Экзамен', desc: 'Сдать контрольную точку', icon: 'ShieldCheck', color: 'violet' },
  { id: 'mywords10', title: 'Свой словарь', desc: 'Записать 10 своих слов в блокнот', icon: 'NotebookPen', color: 'gold' },
  { id: 'night', title: 'Сова', desc: 'Заниматься после 22:00', icon: 'Moon', color: 'violet' },
];

/** Какие достижения сейчас выполнены */
export function earned(st, course) {
  const words = Object.entries(st.srs).filter(([k, s]) => k.startsWith('w:') && s.ok > 0).length;
  const s = Math.max(streakOf(st), st.bestStreak || 0);
  const lessonDone = (n) => { const l = course.lessons.find((x) => x.lesson.number === n); return !!l && l.done === l.units.length; };
  return {
    first: (st.stats?.sessions || 0) >= 1,
    perfect: (st.stats?.perfect || 0) >= 1,
    streak3: s >= 3,
    streak7: s >= 7,
    words25: words >= 25,
    words100: words >= 100,
    latin: course.flat.some((u) => (u.type === 'latin' || u.latin?.length) && st.units[u.id]?.done),
    review: (st.stats?.reviews || 0) >= 1,
    lesson1: lessonDone(1),
    lesson2: lessonDone(2),
    lesson3: lessonDone(3),
    lesson4: lessonDone(4),
    lesson5: lessonDone(5),
    lesson6: lessonDone(6),
    xp1000: totalXp(st) >= 300,
    night: !!st.stats?.night,
    mywords10: (st.myWords || []).length >= 10,
    life5: (st.missionsDone || 0) >= 5,
    check: course.flat.some((u) => u.type === 'check' && st.units[u.id]?.done),
  };
}
