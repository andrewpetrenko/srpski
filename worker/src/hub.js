// Одно хранилище на всё приложение: ключи VAPID и подписки на напоминания.
import { makeVapid, sendPush } from './push.js';

const SUBJECT = 'https://andrewpetrenko.github.io/srpski/';

// Локальные дата и час пользователя по его часовому поясу
function localNow(tz) {
  try {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map((x) => [x.type, x.value]));
    return { day: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour) };
  } catch { return localNow('Europe/Belgrade'); }
}
const daysBetween = (a, b) => (a && b ? Math.round((Date.parse(b) - Date.parse(a)) / 864e5) : 999);

// Тексты от лица Гуле: [заголовок, текст]. {n} — серия, {d} — «дней»/«дня», {quiz} — слово из повторения, {place} — урок.
const TEXTS = {
  daily: [
    ['Гуле съел твой учебник 🪿', 'Шучу. Но 5 минут сербского всё равно нужны'],
    ['Срочно: в Белграде заметили человека без сербского', 'Это был ты? Исправим за 5 минут'],
    ['Ајде, бре!', 'Гуле уже сварил кафу и ждёт тебя на занятие'],
    ['Продавщица в пекаре опять спросит что-то быстро…', 'Подготовься — Гуле знает, что она скажет'],
    ['Гуле выучил новое слово. А ты?', 'Одно короткое занятие — и вы снова на равных'],
    ['Это не спам, это гусь', 'А гуси просто так не пишут. 5 минут сербского?'],
  ],
  streak: [
    ['🔥 {n} {d} подряд… было бы обидно, да?', 'Одно занятие — и серия жива'],
    ['Гуле нервно ходит кругами', 'Твоя серия в {n} {d} сгорит в полночь'],
    ['SOS! Серия тонет 🛟', '{n} {d} подряд. Спасти — 5 минут'],
    ['Полако, но не настолько', 'Серия ждёт хотя бы одного занятия сегодня'],
  ],
  review: [
    ['Слова начали тебя забывать 😱', 'Напомни им о себе — 3 минуты повторения'],
    ['Гуле нашёл под диваном пару сербских слов', 'Кажется, это твои. Повторим?'],
    ['Твой сербский немного запылился', 'Гуле принёс тряпочку. 3 минуты — и как новый'],
    ['Тест: помнишь, как будет «{quiz}»?', 'Проверь себя — там ещё пара таких', 'quiz'],
  ],
  away: [
    ['Гуле скучает 🪿', 'Даже начал разговаривать с голубями. Вернись на 5 минут'],
    ['Гуле подал в розыск', 'Последний раз тебя видели на уроке «{place}». Вернёшься?', 'place'],
    ['Нема проблема!', 'Перерыв — это нормально. Начнём с лёгкого повторения'],
    ['Твой сербский ждёт у подъезда', 'Он принёс бурек. Неудобно отказывать'],
  ],
};

export class Hub {
  constructor(state) {
    this.state = state;
    this.sql = state.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS subs (
      endpoint TEXT PRIMARY KEY, hour INTEGER, tz TEXT, last_active TEXT, streak INTEGER, due INTEGER,
      last_sent TEXT, created TEXT, fails INTEGER DEFAULT 0)`);
    for (const col of ['quiz TEXT', 'place TEXT', 'last_msg TEXT']) { try { this.sql.exec(`ALTER TABLE subs ADD COLUMN ${col}`); } catch { /* уже есть */ } }
  }

  async vapid() {
    let v = await this.state.storage.get('vapid');
    if (!v) { v = await makeVapid(); await this.state.storage.put('vapid', v); }
    return v;
  }

  // Текст уведомления: ситуация → случайный вариант, не повторяя прошлый
  message(row) {
    if (!row) { const t = TEXTS.daily[Math.floor(Math.random() * TEXTS.daily.length)]; return { title: t[0], body: t[1] }; }
    const away = daysBetween(row.last_active, localNow(row.tz || 'Europe/Belgrade').day);
    const kind = away >= 7 && away < 999 ? 'away' : row.streak >= 2 && away === 1 ? 'streak' : row.due >= 10 ? 'review' : 'daily';
    const pool = TEXTS[kind].map((t, i) => ({ t, id: `${kind}${i}` })).filter(({ t, id }) => (!t[2] || row[t[2]]) && id !== row.last_msg);
    const pick = pool[Math.floor(Math.random() * pool.length)] || { t: TEXTS.daily[0], id: 'daily0' };
    const fill = (x) => x.replace(/\{n\}/g, row.streak).replace(/\{d\}/g, plural(row.streak, 'день', 'дня', 'дней')).replace(/\{quiz\}/g, row.quiz || '').replace(/\{place\}/g, row.place || '');
    this.sql.exec('UPDATE subs SET last_msg = ? WHERE endpoint = ?', pick.id, row.endpoint);
    return { title: fill(pick.t[0]), body: fill(pick.t[1]) };
  }

  async fetch(req) {
    const url = new URL(req.url);
    const body = req.method === 'POST' ? await req.json().catch(() => ({})) : {};
    const ok = (d = {}) => Response.json({ ok: true, ...d });

    if (url.pathname === '/vapid') return ok({ key: (await this.vapid()).pub });

    const ep = String(body.endpoint || '').slice(0, 1000);
    if (!/^https:\/\//.test(ep)) return Response.json({ ok: false, error: 'endpoint' }, { status: 400 });

    if (url.pathname === '/push/subscribe' || url.pathname === '/push/ping') {
      const hour = Math.min(23, Math.max(0, Number(body.hour ?? 19) | 0));
      const tz = String(body.tz || 'Europe/Belgrade').slice(0, 64);
      const exists = this.sql.exec('SELECT endpoint FROM subs WHERE endpoint = ?', ep).toArray().length > 0;
      if (!exists && url.pathname === '/push/ping') return Response.json({ ok: false, error: 'unknown' }, { status: 404 });
      if (exists) {
        this.sql.exec('UPDATE subs SET hour = ?, tz = ?, last_active = ?, streak = ?, due = ?, quiz = ?, place = ?, fails = 0 WHERE endpoint = ?',
          hour, tz, String(body.lastDay || '').slice(0, 10), Number(body.streak) | 0, Number(body.due) | 0, String(body.quiz || '').slice(0, 30), String(body.place || '').slice(0, 40), ep);
      } else {
        this.sql.exec('INSERT INTO subs (endpoint, hour, tz, last_active, streak, due, last_sent, created, quiz, place) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          ep, hour, tz, String(body.lastDay || '').slice(0, 10), Number(body.streak) | 0, Number(body.due) | 0, '', new Date().toISOString(), String(body.quiz || '').slice(0, 30), String(body.place || '').slice(0, 40));
      }
      return ok();
    }
    if (url.pathname === '/push/unsubscribe') { this.sql.exec('DELETE FROM subs WHERE endpoint = ?', ep); return ok(); }
    if (url.pathname === '/push/msg') {
      const row = this.sql.exec('SELECT * FROM subs WHERE endpoint = ?', ep).toArray()[0];
      return ok(this.message(row));
    }
    if (url.pathname === '/push/test') {
      const status = await sendPush(ep, await this.vapid(), SUBJECT);
      return ok({ status });
    }
    return Response.json({ ok: false, error: 'not found' }, { status: 404 });
  }

  // Раз в 30 минут: кому наступил выбранный час, кто сегодня ещё не занимался и не получал напоминания
  async tick() {
    const vapid = await this.vapid();
    const rows = this.sql.exec('SELECT * FROM subs').toArray();
    let sent = 0;
    for (const r of rows) {
      const now = localNow(r.tz);
      if (now.hour < r.hour || now.hour > r.hour + 1) continue;
      if (r.last_sent === now.day || r.last_active === now.day) continue;
      const away = daysBetween(r.last_active, now.day);
      // давно не заходил — напоминаем реже: после недели раз в 3 дня, после месяца раз в неделю
      if (away > 30 && away % 7) continue;
      if (away > 7 && away <= 30 && away % 3) continue;
      let status = 0;
      try { status = await sendPush(r.endpoint, vapid, SUBJECT); } catch { status = 0; }
      if (status === 404 || status === 410 || (status >= 400 && r.fails >= 5)) {
        this.sql.exec('DELETE FROM subs WHERE endpoint = ?', r.endpoint);
      } else if (status >= 200 && status < 300) {
        this.sql.exec('UPDATE subs SET last_sent = ?, fails = 0 WHERE endpoint = ?', now.day, r.endpoint); sent++;
      } else {
        this.sql.exec('UPDATE subs SET fails = fails + 1 WHERE endpoint = ?', r.endpoint);
      }
    }
    return sent;
  }
}

function plural(n, one, few, many) {
  const m10 = n % 10, m100 = n % 100;
  return m10 === 1 && m100 !== 11 ? one : m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20) ? few : many;
}
