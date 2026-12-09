import React from 'react';

// Иконки нового стиля «Мој крај»: динар (бывший XP), окно (дни подряд), чашка кафы (цель дня)
export function Coin({ size = 18, className }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="10" fill="#E0A526" />
      <circle cx="12" cy="12" r="6.5" fill="none" stroke="#B9831A" strokeWidth="2" />
      <path d="M12 8.5v7M10 10h3a1.5 1.5 0 0 1 0 3h-2a1.5 1.5 0 0 0 0 3h3" stroke="#7A5510" strokeWidth="1.6" fill="none" strokeLinecap="round" />
    </svg>
  );
}

export function Window({ size = 18, lit = true, className }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="3" fill={lit ? '#C8553D' : 'rgb(var(--line2))'} />
      <path d="M12 3v18M3 12h18" stroke={lit ? '#F7E3B5' : 'rgb(var(--card))'} strokeWidth="2" />
      {lit && <><rect x="5" y="5" width="5" height="5" fill="#FFD27A" /><rect x="14" y="14" width="5" height="5" fill="#FFD27A" /></>}
    </svg>
  );
}

export function Cup({ size = 18, full = true, className }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d="M4 8h12v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z" fill={full ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" />
      <path d="M16 10h2a2.5 2.5 0 0 1 0 5h-2" fill="none" stroke="currentColor" strokeWidth="2" />
      {full && <path d="M8 5c0-1 1-1 1-2M12 5c0-1 1-1 1-2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" opacity=".55" />}
    </svg>
  );
}

export function Cups({ n, of, size = 16, className }) {
  return (
    <span className={className} style={{ display: 'inline-flex' }}>
      {Array.from({ length: of }, (_, i) => <Cup key={i} size={size} full={i < n} />)}
    </span>
  );
}

/** Чевап — валюта приложения: 1 верный ответ = 1 чевап */
export function Cevap({ size = 20, className }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
      <rect x="2" y="7" width="20" height="7" rx="3.5" fill="#9A5A35" />
      <rect x="3" y="13" width="18" height="7" rx="3.5" fill="#B06A3F" />
      <path d="M7 8v5M12 8v5M17 8v5M8 14v5M13 14v5M18 14v5" stroke="#6E3B1F" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

/** Порция на тарелке: n из goal чевапов уже на тарелке (цель дня) */
export function Plate({ n = 10, goal = 10, width = 90, className }) {
  const k = 10; // на тарелке всегда 10 «слотов», заполняем пропорционально
  const filled = Math.round(Math.min(1, n / goal) * k);
  const st = (width - 30) / k;
  return (
    <svg width={width} height={width * 0.58} viewBox={`0 0 ${width} 52`} className={className} aria-hidden="true">
      <ellipse cx={width / 2} cy="30" rx={width / 2 - 4} ry="16" fill="#E8CE9C" stroke="#C9A16E" strokeWidth="1.5" />
      {Array.from({ length: k }, (_, i) => (
        <rect key={i} x={15 + i * st} y={14 + (i % 2)} width={st - 1} height="22" rx={(st - 1) / 2}
          fill={i < filled ? (i % 2 ? '#9A5A35' : '#B06A3F') : 'none'} stroke={i < filled ? 'none' : '#C9A16E'} strokeWidth="1.2" strokeDasharray={i < filled ? undefined : '2 2'} />
      ))}
      {filled >= k && <><path d={`M14 40 Q${width / 2} 46 ${width - 14} 40`} stroke="#F2F5EF" strokeWidth="3" fill="none" /><circle cx={width - 20} cy="22" r="4" fill="#F2F5EF" /></>}
    </svg>
  );
}
