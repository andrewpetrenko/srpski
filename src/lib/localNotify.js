// Напоминания внутри Android-приложения: локальные уведомления, без сервера и интернета.
// При каждом запуске и после занятия расписание пересобирается на ~2 месяца вперёд.
import { LocalNotifications } from '@capacitor/local-notifications';
import { kindFor, pickText } from './notifyTexts.js';

const BASE_ID = 7000;
// через сколько дней после последнего занятия напоминать: каждый день неделю, потом раз в 3 дня, потом раз в неделю
const DAYS = [0, 1, 2, 3, 4, 5, 6, 7, 10, 13, 16, 19, 22, 25, 28, 35, 42, 49, 56];

export async function nativePermission() {
  try { return (await LocalNotifications.checkPermissions()).display; } catch { return 'denied'; }
}

export async function nativeEnable() {
  try { return (await LocalNotifications.requestPermissions()).display === 'granted' ? 'ok' : 'denied'; } catch { return 'error'; }
}

export async function nativeCancel() {
  try {
    const { notifications } = await LocalNotifications.getPending();
    const mine = notifications.filter((n) => n.id >= BASE_ID && n.id < BASE_ID + 100);
    if (mine.length) await LocalNotifications.cancel({ notifications: mine.map((n) => ({ id: n.id })) });
  } catch { /* нечего отменять */ }
}

/** snap: { lastDay, today, streak, due, quiz, place } */
export async function nativeSchedule(hour, snap) {
  if ((await nativePermission()) !== 'granted') return;
  await nativeCancel();
  const now = new Date();
  const practicedToday = snap.lastDay === snap.today;
  const list = [];
  let last = '';
  // день 0 — сегодня (если ещё не занимался и время не прошло), дальше — дни после последнего занятия
  for (const k of DAYS) {
    const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + k, hour, 0, 0);
    if (at <= now) continue;
    if (k === 0 && practicedToday) continue;
    const away = practicedToday ? k : k + 1; // сколько дней без занятий будет в тот день
    const kind = kindFor({ away, streak: away === 1 ? snap.streak : 0, due: snap.due });
    const m = pickText(kind, { ...snap, streak: snap.streak }, last);
    last = m.id;
    list.push({ id: BASE_ID + list.length, title: m.title, body: m.body, schedule: { at, allowWhileIdle: true }, isExactNotification: false, smallIcon: 'ic_stat_gule', iconColor: '#2D6CDF' });
  }
  // точные будильники не нужны: на Android 12+ они требуют отдельного разрешения и открывают системный экран
  try { if (list.length) await LocalNotifications.schedule({ notifications: list }); } catch { /* без разрешения или ошибка системы */ }
}

/** Проверка: при необходимости спрашиваем разрешение, шлём уведомление сразу. → 'ok' | 'denied' | 'error: …' */
export async function nativeTest(snap) {
  let perm = await nativePermission();
  if (perm !== 'granted') perm = (await nativeEnable()) === 'ok' ? 'granted' : 'denied';
  if (perm !== 'granted') return 'denied';
  const m = pickText(kindFor({ away: 1, streak: snap.streak, due: snap.due }), snap, '');
  try {
    await LocalNotifications.schedule({ notifications: [{ id: BASE_ID + 99, title: m.title, body: m.body, isExactNotification: false, smallIcon: 'ic_stat_gule', iconColor: '#2D6CDF' }] });
    return 'ok';
  } catch (e) { return `error: ${e?.message || e}`; }
}
