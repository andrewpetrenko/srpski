import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './index.css';
import { isNative } from './lib/native.js';
createRoot(document.getElementById('root')).render(<App />);

// Офлайн-режим и установка на телефон. Не регистрируем внутри iframe (например, в превью Claude)
// и на небезопасных адресах — там сервис-воркеры не нужны или недоступны.
const secure = location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
// В приложении из APK (Capacitor) файлы и так лежат внутри — сервис-воркер не нужен.
if ('serviceWorker' in navigator && secure && window.self === window.top && !isNative()) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch(() => {}); });
}
