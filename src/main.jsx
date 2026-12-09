import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './index.css';
createRoot(document.getElementById('root')).render(<App />);

// Офлайн-режим и установка на телефон. Не регистрируем внутри iframe (например, в превью Claude)
// и на небезопасных адресах — там сервис-воркеры не нужны или недоступны.
const secure = location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
if ('serviceWorker' in navigator && secure && window.self === window.top) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch(() => {}); });
}
