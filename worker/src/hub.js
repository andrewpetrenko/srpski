// Одно хранилище на всё приложение: ключи VAPID и подписки на напоминания.
import { makeVapid, sendPush } from './push.js';
import { kindFor, pickText } from '../../src/lib/notifyTexts.js';
import { livePosts } from './live.js';

const SUBJECT = 'https://andrewpetrenko.github.io/srpski/';

// Локальные дата и час пользователя по его часовому поясу
function localNow(tz) {
  try {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map((x) => [x.type, x.value]));
    return { day: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour) };
  } catch { return localNow('Europe/Belgrade'); }
}
const daysBetween = (a, b) => (a && b ? Math.round((Date.parse(b) - Date.parse(a)) / 864e5) : 999);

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
    if (!row) { const m = pickText('daily', {}); return { title: m.title, body: m.body }; }
    const away = daysBetween(row.last_active, localNow(row.tz || 'Europe/Belgrade').day);
    const m = pickText(kindFor({ away: away === 999 ? 0 : away, streak: row.streak, due: row.due }), row, row.last_msg);
    this.sql.exec('UPDATE subs SET last_msg = ? WHERE endpoint = ?', m.id, row.endpoint);
    return { title: m.title, body: m.body };
  }

  async fetch(req) {
    const url = new URL(req.url);
    const body = req.method === 'POST' ? await req.json().catch(() => ({})) : {};
    const ok = (d = {}) => Response.json({ ok: true, ...d });

    if (url.pathname === '/vapid') return ok({ key: (await this.vapid()).pub });
    if (url.pathname === '/feed/live') {
      const day = localNow('Europe/Belgrade').day;
      let c = await this.state.storage.get('live');
      if (!c || c.day !== day || !c.posts.length) {
        const posts = await livePosts(day);
        if (posts.length) { c = { day, posts }; await this.state.storage.put('live', c); } else c = c?.day === day ? c : { day, posts: [] };
      }
      return ok({ day: c.day, posts: c.posts });
    }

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
