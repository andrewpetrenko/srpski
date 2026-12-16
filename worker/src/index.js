// Сообщения об ошибках из приложения → Telegram автору; напоминания о занятиях (Web Push) — в hub.js.
import { Hub } from './hub.js';
export { Hub };
// Секреты (задаются в GitHub → передаются при публикации): TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID.

const ORIGINS = ['https://andrewpetrenko.github.io', 'https://localhost', 'http://localhost:5173', 'http://localhost:4173'];
const KINDS = {
  translation: 'Неверный перевод',
  accepted: 'Мой ответ правильный, но не засчитан',
  typo: 'Опечатка',
  audio: 'Проблема со звуком',
  other: 'Другое',
  test: 'Проверка связи',
};

// простая защита от потока сообщений: не больше 10 в 10 минут с одного адреса (в пределах одного экземпляра)
const hits = new Map();
function limited(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < 600e3);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > 10;
}

const cut = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

function cors(origin) {
  const ok = ORIGINS.includes(origin);
  return {
    'Access-Control-Allow-Origin': ok ? origin : ORIGINS[0],
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

function json(data, status, origin) {
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', ...cors(origin) } });
}

export default {
  async scheduled(event, env, ctx) {
    const hub = env.HUB.get(env.HUB.idFromName('main'));
    ctx.waitUntil(hub.tick());
  },

  async fetch(req, env) {
    const url = new URL(req.url);
    const origin = req.headers.get('Origin') || '';
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(origin) });
    if (req.method === 'GET' && url.pathname === '/') return json({ ok: true, app: 'srpski-gule' }, 200, origin);
    // напоминания: всё хранится в одном Durable Object
    if (url.pathname === '/vapid' || url.pathname.startsWith('/push/') || url.pathname.startsWith('/feed/')) {
      if (origin && !ORIGINS.includes(origin)) return json({ ok: false, error: 'origin' }, 403, origin);
      const hub = env.HUB.get(env.HUB.idFromName('main'));
      const res = await hub.fetch(req);
      const out = new Response(res.body, res);
      for (const [k, v] of Object.entries(cors(origin))) out.headers.set(k, v);
      return out;
    }
    if (req.method !== 'POST' || url.pathname !== '/report') return json({ ok: false, error: 'not found' }, 404, origin);

    if (origin && !ORIGINS.includes(origin)) return json({ ok: false, error: 'origin' }, 403, origin);
    const ip = req.headers.get('CF-Connecting-IP') || 'x';
    if (limited(ip)) return json({ ok: false, error: 'too many' }, 429, origin);

    const raw = await req.text();
    if (raw.length > 8000) return json({ ok: false, error: 'too large' }, 413, origin);
    let r;
    try { r = JSON.parse(raw); } catch { return json({ ok: false, error: 'bad json' }, 400, origin); }
    const c = r.ctx || {};

    const lines = [
      `🪿 ${KINDS[r.kind] || KINDS.other}`,
      r.comment && `💬 ${cut(r.comment, 1500)}`,
      '',
      c.where && `Где: ${cut(c.where, 200)}`,
      c.unit && `Шаг: ${cut(c.unit, 80)}${c.taskType ? ` · ${cut(c.taskType, 30)}` : ''}`,
      c.prompt && `Задание: ${cut(c.prompt, 400)}`,
      c.correct && `Правильный ответ: ${cut(c.correct, 300)}`,
      c.answer && `Ответ ученика: ${cut(c.answer, 300)}`,
      `Письмо: ${c.script === 'lat' ? 'латиница' : 'кириллица'} · версия ${cut(c.version || '?', 20)}`,
      c.ua && `Устройство: ${cut(c.ua, 160)}`,
    ].filter((l) => l !== undefined && l !== false && l !== null);

    const tg = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text: lines.join('\n').slice(0, 4000), disable_web_page_preview: true }),
    });
    if (!tg.ok) return json({ ok: false, error: 'telegram', status: tg.status }, 502, origin);
    return json({ ok: true }, 200, origin);
  },
};
