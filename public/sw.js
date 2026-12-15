// Сервис-воркер «Српски с Гуле»: приложение открывается без интернета,
// а при наличии сети всегда загружается свежая версия (network-first для страницы).
const CACHE = 'srpski-v6';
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
