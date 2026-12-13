import React from 'react';

// Гуле со спины — для раннера. Лапы перебирают по очереди, тело переваливается, крылья подрагивают.
const INK = '#2A2340', OR = '#FF9A1F', HAT = '#6E7448', SW = 5;

export default function GooseBack({ size = 100, running = true, state }) {
  return (
    <svg viewBox="0 0 120 146" width={size} height={size * 146 / 120} style={{ overflow: 'visible' }} aria-hidden="true"
      className={state === 'ok' ? 'gb-hop' : state === 'bad' ? 'anim-hurt' : ''}>
      <ellipse cx="60" cy="141" rx="32" ry="5" fill="rgba(0,0,0,.18)" className={running ? 'gb-shadow' : ''} />
      {/* лапы: голень + перепончатая ступня, видна подошва */}
      <g className={running ? 'gb-leg-l' : ''}>
        <path d="M47 108v20" stroke={OR} strokeWidth="6.5" strokeLinecap="round" />
        <path d="M47 125l-13 12q13 6 26 0z" fill={OR} stroke={INK} strokeWidth={SW - 2} strokeLinejoin="round" />
      </g>
      <g className={running ? 'gb-leg-r' : ''}>
        <path d="M73 108v20" stroke={OR} strokeWidth="6.5" strokeLinecap="round" />
        <path d="M73 125l-13 12q13 6 26 0z" fill={OR} stroke={INK} strokeWidth={SW - 2} strokeLinejoin="round" />
      </g>
      <g className={running ? 'gb-waddle' : ''}>
        {/* крылья по бокам */}
        <path className={running ? 'gb-wing-l' : ''} d="M28 72C16 80 14 98 24 108C30 100 34 88 34 76Z" fill="#fff" stroke={INK} strokeWidth={SW - 1} strokeLinejoin="round" />
        <path className={running ? 'gb-wing-r' : ''} d="M92 72C104 80 106 98 96 108C90 100 86 88 86 76Z" fill="#fff" stroke={INK} strokeWidth={SW - 1} strokeLinejoin="round" />
        {/* тело */}
        <ellipse cx="60" cy="88" rx="33" ry="28" fill="#fff" stroke={INK} strokeWidth={SW} />
        {/* хвостик-пёрышки */}
        <path d="M52 108q8 12 16 0q-4 4-8 2q-4 2-8-2z" fill="#fff" stroke={INK} strokeWidth={SW - 1.5} strokeLinejoin="round" />
        <path d="M48 98q12 8 24 0" stroke={INK} strokeWidth={SW - 2} fill="none" strokeLinecap="round" opacity=".5" />
        {/* шея и затылок */}
        <path d="M51 66V40a9 9 0 0 1 18 0v26" fill="#fff" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
        <rect x="53.5" y="58" width="13" height="12" fill="#fff" />
        <circle cx="60" cy="28" r="15" fill="#fff" stroke={INK} strokeWidth={SW} />
        {/* кончик клюва выглядывает сбоку */}
        <path d="M74 30l8 2-7 3z" fill={OR} stroke={INK} strokeWidth={SW - 2.5} strokeLinejoin="round" />
        {/* шајкача, вид сзади */}
        <g transform="rotate(-8 60 14)">
          <path d="M42 18Q43 4 60 2Q77 4 78 18Q60 12 42 18Z" fill={HAT} stroke={INK} strokeWidth={SW - 1.5} strokeLinejoin="round" />
          <path d="M60 3V11" stroke={INK} strokeWidth={SW - 2.5} strokeLinecap="round" />
        </g>
      </g>
    </svg>
  );
}
