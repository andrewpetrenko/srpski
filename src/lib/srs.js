// Интервальное повторение по системе Лейтнера: 6 коробок.
// Верный ответ — в следующую коробку, ошибка — обратно в первую (повтор через 10 минут).
const DAY = 864e5;
export const INTERVALS = [0, 1, 3, 7, 16, 35].map((d) => d * DAY);

export function schedule(prev, ok, now = Date.now()) {
  const s = { box: 0, n: 0, ok: 0, bad: 0, ...prev };
  s.n += 1;
  s.last = now;
  if (ok) {
    s.ok += 1;
    s.box = Math.min(5, s.box + 1);
    s.due = now + INTERVALS[s.box];
  } else {
    s.bad += 1;
    s.box = 1;
    s.due = now + 10 * 60e3;
  }
  return s;
}

export const isDue = (s, now = Date.now()) => !!s && s.due <= now;

/** new — не встречалось; learning — коробки 1–2; known — 3–4; mastered — 5 */
export function strength(s) {
  if (!s) return 'new';
  if (s.box >= 5) return 'mastered';
  if (s.box >= 3) return 'known';
  return 'learning';
}

export const dayKey = (t = Date.now()) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export function streak(activity, now = Date.now(), frozen = {}) {
  const on = (t) => !!activity[dayKey(t)]?.answers || !!frozen?.[dayKey(t)];
  let n = 0;
  let t = now;
  if (!on(t)) t -= DAY; // сегодня ещё не занимались — серия не прерывается
  while (on(t)) { n += 1; t -= DAY; }
  return n;
}
export const streakOf = (st, now = Date.now()) => streak(st.activity, now, st.frozen);

/**
 * Можно ли «спасти» серию: вчера пропуск, позавчера занимался, и за последние 7 дней заморозки не было.
 * Возвращает день, который заморозится, и длину серии, которую он сохранит.
 */
export function freezeOffer(st, now = Date.now()) {
  const y = dayKey(now - DAY);
  if (st.activity[y]?.answers || st.frozen?.[y]) return null;
  const before = streak(st.activity, now - 2 * DAY, st.frozen);
  if (before < 2) return null;
  const recent = Object.keys(st.frozen || {}).some((k) => now - new Date(k + 'T12:00').getTime() < 7 * DAY);
  return { day: y, keeps: before, cooldown: recent };
}
