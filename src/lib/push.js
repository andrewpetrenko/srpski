// Ежедневные напоминания (Web Push). Сервер решает, КОГДА напомнить; текст сервис-воркер берёт у сервера.
import { REPORT_URL } from './report.js';
import { streakOf, dayKey } from './srs.js';

const API = REPORT_URL.replace(/\/report$/, '');
const TZ = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Belgrade'; } catch { return 'Europe/Belgrade'; } };

export const pushSupported = () => typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
export const pushPermission = () => (pushSupported() ? Notification.permission : 'unsupported');
export const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent);
export const isStandalone = () => window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone;

const fromB64u = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
const post = (path, data) => fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });

// ---------- «умное» время: через 2 часа после обычного времени занятий ----------
const QUIET_FROM = 9, QUIET_TO = 21;
export const hh = (h) => `${String(h).padStart(2, '0')}:00`;
export const hm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

/** Обычное время занятий (медиана последних занятий) → час напоминания. null — данных мало или расписания нет. */
export function habit(st) {
  const t = (st.sessTimes || []).slice(-20);
  if (t.length < 5) return null;
  const s = [...t].sort((a, b) => a - b);
  const q = (p) => s[Math.min(s.length - 1, Math.floor(p * (s.length - 1) + 0.5))];
  if (q(0.75) - q(0.25) > 240) return null; // занимается когда попало — привычки нет
  const typical = Math.round(q(0.5) / 30) * 30;
  const hour = Math.min(QUIET_TO, Math.max(QUIET_FROM, Math.round((typical + 120) / 60)));
  return { typical, hour };
}

/** Час, в который сервер должен напомнить сейчас */
export function reminderHour(st) {
  const p = st.push || {};
  if (p.auto !== false) { const h = habit(st); if (h) return h.hour; }
  return p.hour ?? 19;
}

/** Что сервер знает о прогрессе: последний день занятий, серия, сколько слов ждут повторения */
export function snapshot(st, due = 0, extra = {}) {
  const days = Object.keys(st.activity || {}).filter((d) => (st.activity[d]?.answers || st.activity[d]?.sessions)).sort();
  return { lastDay: days[days.length - 1] || '', streak: streakOf(st), due, today: dayKey(), ...extra };
}

async function subscription(create) {
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub && create) {
    const { key } = await (await fetch(API + '/vapid')).json();
    sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: fromB64u(key) });
  }
  return sub;
}

/** Включить: спросить разрешение, подписаться, сообщить серверу час напоминания. → 'ok' | 'denied' | 'error' */
export async function enablePush(hour, snap) {
  if (!pushSupported()) return 'error';
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') return 'denied';
  try {
    const sub = await subscription(true);
    const r = await post('/push/subscribe', { endpoint: sub.endpoint, hour, tz: TZ(), ...snap });
    return r.ok ? 'ok' : 'error';
  } catch { return 'error'; }
}

export async function disablePush() {
  try {
    const sub = await subscription(false);
    if (sub) { post('/push/unsubscribe', { endpoint: sub.endpoint }).catch(() => {}); await sub.unsubscribe(); }
  } catch { /* уже отписаны */ }
}

/** После занятия и при запуске: обновить серверу прогресс (и час). Если сервер подписку забыл — подписаться заново. */
export async function pingPush(hour, snap) {
  if (!pushSupported() || Notification.permission !== 'granted') return;
  try {
    const sub = await subscription(true);
    const body = { endpoint: sub.endpoint, hour, tz: TZ(), ...snap };
    const r = await post('/push/ping', body);
    if (r.status === 404) await post('/push/subscribe', body);
  } catch { /* нет сети — обновим в следующий раз */ }
}

/** Проверка: если разрешения или подписки нет (новый телефон, восстановленная копия) — подключаемся заново. → 'ok' | 'denied' | 'error: …' */
export async function testPush(hour, snap) {
  if (!pushSupported()) return 'error: браузер не поддерживает уведомления';
  try {
    if (Notification.permission !== 'granted' && (await Notification.requestPermission()) !== 'granted') return 'denied';
    let sub = await subscription(false);
    if (!sub) { const r = await enablePush(hour, snap); if (r !== 'ok') return r === 'denied' ? 'denied' : 'error: не удалось подписаться'; sub = await subscription(false); }
    let r = await post('/push/test', { endpoint: sub.endpoint });
    if (r.status === 404) { await post('/push/subscribe', { endpoint: sub.endpoint, hour, tz: TZ(), ...snap }); r = await post('/push/test', { endpoint: sub.endpoint }); }
    if (!r.ok) return `error: сервер ответил ${r.status}`;
    const j = await r.json().catch(() => ({}));
    // подписка протухла (браузер её сбросил) — подписываемся заново и пробуем ещё раз
    if (j.status === 404 || j.status === 410) {
      await sub.unsubscribe().catch(() => {});
      const e = await enablePush(hour, snap); if (e !== 'ok') return 'error: не удалось переподписаться';
      const s2 = await subscription(false); r = await post('/push/test', { endpoint: s2.endpoint });
      return r.ok ? 'ok' : `error: сервер ответил ${r.status}`;
    }
    if (j.status && j.status >= 400) return `error: пуш-сервис ответил ${j.status}`;
    return 'ok';
  } catch (e) { return `error: ${e?.message || 'нет сети'}`; }
}
