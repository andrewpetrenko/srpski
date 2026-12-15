// Сообщения об ошибках → сервер (Cloudflare Worker) → Telegram автору.
// Без сети сообщение ждёт в очереди и уходит при следующем запуске.
export const REPORT_URL = 'https://srpski-gule.andrewpetrenko1.workers.dev/report';
const QK = 'srpski-report-queue';

const readQ = () => { try { return JSON.parse(localStorage.getItem(QK) || '[]'); } catch { return []; } };
const writeQ = (q) => { try { localStorage.setItem(QK, JSON.stringify(q.slice(-20))); } catch { /* нет места */ } };

async function post(p) {
  const r = await fetch(REPORT_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(p) });
  if (r.status === 429) return 'limit';
  if (!r.ok) throw new Error(String(r.status));
  return 'sent';
}

/** 'sent' | 'queued' | 'limit' */
export async function sendReport(p) {
  try { return await post(p); } catch { writeQ([...readQ(), p]); return 'queued'; }
}

export async function flushReports() {
  const q = readQ();
  if (!q.length || !navigator.onLine) return;
  const left = [];
  for (const p of q) { try { await post(p); } catch { left.push(p); } }
  writeQ(left);
}

/** Короткое описание устройства без лишних подробностей */
export function deviceInfo() {
  const ua = navigator.userAgent || '';
  const os = /Android [\d.]+/.exec(ua)?.[0] || /iPhone OS [\d_]+/.exec(ua)?.[0]?.replace(/_/g, '.') || (/Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) ? 'macOS' : 'другое');
  const br = /(Chrome|Firefox|Safari|SamsungBrowser)\/[\d]+/.exec(ua)?.[0] || '';
  const pwa = window.matchMedia?.('(display-mode: standalone)').matches ? ' · с главного экрана' : '';
  return `${os} · ${br}${pwa} · ${window.innerWidth}×${window.innerHeight}`;
}
