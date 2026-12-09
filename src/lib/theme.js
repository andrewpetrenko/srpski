// Тема оформления: 'system' следует настройке устройства, 'light' / 'dark' — выбор пользователя.
import { useEffect, useState } from 'react';

const mq = () => window.matchMedia?.('(prefers-color-scheme: dark)');

export function useDark(theme) {
  const [sysDark, setSysDark] = useState(() => !!mq()?.matches);
  useEffect(() => {
    const m = mq(); if (!m) return undefined;
    const on = (e) => setSysDark(e.matches);
    m.addEventListener?.('change', on);
    return () => m.removeEventListener?.('change', on);
  }, []);
  const dark = theme === 'dark' || (theme !== 'light' && sysDark);
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#18171F' : '#F7F1E6');
  }, [dark]);
  return dark;
}
