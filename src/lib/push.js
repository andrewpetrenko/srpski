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

/** Что сервер знает о прогрессе: последний день занятий, серия, сколько слов ждут повторения */
export function snapshot(st, due = 0) {
  const days = Object.keys(st.activity || {}).filter((d) => (st.activity[d]?.answers || st.activity[d]?.sessions)).sort();
  return { lastDay: days[days.length - 1] || '', streak: streakOf(st), due, today: dayKey() };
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

export async function testPush() {
  try { const sub = await subscription(false); if (!sub) return false; const r = await post('/push/test', { endpoint: sub.endpoint }); return r.ok; } catch { return false; }
}
