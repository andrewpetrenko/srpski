// Сервис-воркер «Српски с Гуле»: приложение открывается без интернета,
// а при наличии сети всегда загружается свежая версия (network-first для страницы).
const CACHE = 'srpski-v7';
const CORE = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png', './favicon-32.png', './fonts/fonts.css', './fonts/golos-text-cyrillic-400-normal.woff2', './fonts/golos-text-cyrillic-700-normal.woff2', './fonts/nunito-cyrillic-900-normal.woff2'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

// Страница: сначала сеть (до 4 с), иначе — копия из кэша. Ответ из сети сохраняем на будущее.
async function page(req) {
  const cache = await caches.open(CACHE);
  const net = fetch(req).then((res) => { if (res.ok) cache.put('./index.html', res.clone()); return res; });
  const timeout = new Promise((resolve) => setTimeout(resolve, 4000));
  try {
    const res = await Promise.race([net, timeout]);
    if (res) return res;
  } catch { /* сеть недоступна */ }
  return (await cache.match('./index.html')) || (await cache.match('./')) || net;
}

// Иконки, манифест и шрифты: отдаём из кэша сразу, обновляем в фоне.
async function asset(req) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(req);
  const net = fetch(req).then((res) => { if (res.ok || res.type === 'opaque') cache.put(req, res.clone()); return res; }).catch(() => cached);
  return cached || net;
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (req.mode === 'navigate') { e.respondWith(page(req)); return; }
  if (url.origin === self.location.origin || url.hostname === 'cdn.jsdelivr.net') e.respondWith(asset(req));
});

// ---------- напоминания ----------
// Сервер присылает «пустой» пуш; текст под этого пользователя берём у сервера.
const API = 'https://srpski-gule.andrewpetrenko1.workers.dev';
self.addEventListener('push', (e) => {
  e.waitUntil((async () => {
    let msg = { title: 'Српски с Гуле', body: 'Гуле ждёт: 5 минут — и день засчитан.' };
    try {
      const sub = await self.registration.pushManager.getSubscription();
      if (sub) {
        const r = await fetch(`${API}/push/msg`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint }) });
        const d = await r.json();
        if (d.title) msg = d;
      }
    } catch { /* без сети — общий текст */ }
    await self.registration.showNotification(msg.title, {
      body: msg.body, icon: './icon-192.png', badge: './favicon-32.png', tag: 'daily', renotify: false, data: { url: './' },
    });
  })());
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const open = all.find((c) => c.url.startsWith(self.registration.scope));
    if (open) return open.focus();
    return self.clients.openWindow(self.registration.scope);
  })());
});
