import React, { useRef, useState } from 'react';
import { sfx } from '../lib/fx.js';
import { X } from 'lucide-react';
import { Sr, Rich, SpeakBtn, cx } from './ui.jsx';
import { GOOSE_NAME, noteOfDay } from '../data/goose.js';

// Гуле — гусь в шајкаче (сербская народная шапка). Оригинальный персонаж приложения.
const INK = '#2A2340';
const LINE = '#C9CEE0';

const BEAK = {
  happy: (
    <>
      <path d="M83 38 Q95 36 103 41 Q95 44 84 43 Z" fill="#FF9A1F" stroke="#D9700A" strokeWidth="2" strokeLinejoin="round" />
      <path d="M84 43 Q94 47 101 43 Q94 50 85 47 Z" fill="#F07E0E" stroke="#D9700A" strokeWidth="2" strokeLinejoin="round" />
    </>
  ),
  wow: (
    <>
      <path d="M83 36 Q95 31 104 35 Q95 40 84 41 Z" fill="#FF9A1F" stroke="#D9700A" strokeWidth="2" strokeLinejoin="round" />
      <path d="M84 45 Q96 50 103 54 Q93 55 84 49 Z" fill="#F07E0E" stroke="#D9700A" strokeWidth="2" strokeLinejoin="round" />
      <path d="M85 41 Q92 45 84 45 Z" fill="#B23A48" />
    </>
  ),
  sad: (
    <path d="M83 40 Q94 41 100 48 Q92 48 84 45 Z" fill="#FF9A1F" stroke="#D9700A" strokeWidth="2" strokeLinejoin="round" />
  ),
  think: (
    <path d="M83 39 Q95 38 102 42 Q94 46 84 45 Z" fill="#FF9A1F" stroke="#D9700A" strokeWidth="2" strokeLinejoin="round" />
  ),
};

function Eyes({ mood }) {
  // «косые» глаза разного размера — главный источник комичности
  if (mood === 'happy') {
    return (
      <>
        <path d="M61 34 Q65 29 69 34" stroke={INK} strokeWidth="3.2" fill="none" strokeLinecap="round" />
        <path d="M73 33 Q77 28.5 81 33" stroke={INK} strokeWidth="3.2" fill="none" strokeLinecap="round" />
      </>
    );
  }
  const look = mood === 'think' ? [-1.5, -2] : mood === 'sad' ? [0, 1.5] : [1, 0];
  return (
    <>
      <circle cx="65" cy="33" r={mood === 'wow' ? 7 : 6} fill="#fff" stroke={INK} strokeWidth="2" />
      <circle cx="77" cy="32" r={mood === 'wow' ? 6 : 5} fill="#fff" stroke={INK} strokeWidth="2" />
      <circle cx={66 + look[0]} cy={34 + look[1]} r="2.8" fill={INK} />
      <circle cx={77.5 + look[0]} cy={32.5 + look[1]} r="2.4" fill={INK} />
      {mood === 'sad' && (
        <>
          <path d="M59 29 L71 31" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
          <path d="M72 30 L82 28" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
        </>
      )}
    </>
  );
}

// Глаза-спиральки на время прыжка: крутятся в разные стороны
function DizzyEyes() {
  const spiral = (x, y, r) => `M${x} ${y} m-${r * 0.25} 0 a${r * 0.25} ${r * 0.25} 0 1 1 ${r * 0.5} 0 a${r * 0.5} ${r * 0.5} 0 1 1 -${r} 0 a${r * 0.75} ${r * 0.75} 0 1 1 ${r * 1.5} 0`;
  return (
    <>
      <circle cx="65" cy="33" r="7" fill="#fff" stroke={INK} strokeWidth="2" />
      <circle cx="77" cy="32" r="6" fill="#fff" stroke={INK} strokeWidth="2" />
      <path className="goose-spin" d={spiral(65, 33, 6)} stroke={INK} strokeWidth="1.8" fill="none" strokeLinecap="round" />
      <path className="goose-spin-rev" d={spiral(77, 32, 5)} stroke={INK} strokeWidth="1.8" fill="none" strokeLinecap="round" />
    </>
  );
}

export default function Mascot({ mood = 'happy', size = 96, className }) {
  // Пасхалка: нажми на гуся — подпрыгнет, глаза закрутятся, скажет «га-га»
  const [boing, setBoing] = useState(0);
  const timer = useRef(null);
  const poke = () => {
    sfx.honk();
    clearTimeout(timer.current);
    setBoing((b) => b + 1);
    timer.current = setTimeout(() => setBoing(0), 800);
  };
  return (
    <svg viewBox="0 0 120 120" width={size} height={size} style={{ overflow: 'visible' }} className={cx('cursor-pointer select-none [-webkit-tap-highlight-color:transparent]', className)} aria-hidden="true" onClick={poke}>
      <ellipse cx="58" cy="114" rx="32" ry="4" fill="rgba(31,27,61,.10)" />
      <g key={boing} className={boing ? 'goose-boing' : undefined}>
      {/* лапы */}
      <path d="M44 104 L38 112 L50 112 Z" fill="#FF9A1F" stroke="#D9700A" strokeWidth="2" strokeLinejoin="round" />
      <path d="M64 104 L58 112 L70 112 Z" fill="#FF9A1F" stroke="#D9700A" strokeWidth="2" strokeLinejoin="round" />
      {/* хвост и тело */}
      <path d="M28 86 L14 74 L22 92 Z" fill="#fff" stroke={LINE} strokeWidth="2" strokeLinejoin="round" />
      <ellipse cx="56" cy="88" rx="34" ry="20" fill="#fff" stroke={LINE} strokeWidth="2" />
      <path d="M36 86 Q50 74 70 84 Q58 98 38 94 Z" fill="#E8EBF5" stroke={LINE} strokeWidth="2" strokeLinejoin="round" />
      {/* шея и голова */}
      <path d="M62 82 Q56 62 62 44 L80 44 Q74 62 82 80 Z" fill="#fff" />
      <path d="M62 82 Q56 62 62 44" stroke={LINE} strokeWidth="2" fill="none" />
      <path d="M80 44 Q74 62 82 80" stroke={LINE} strokeWidth="2" fill="none" />
      <circle cx="71" cy="36" r="16" fill="#fff" stroke={LINE} strokeWidth="2" />
      {/* бабочка-галстук в цветах триколора */}
      <path d="M64 58 L71 62 L64 66 Z" fill="#C6363C" />
      <path d="M78 58 L71 62 L78 66 Z" fill="#0C4076" />
      <circle cx="71" cy="62" r="2.2" fill="#F1F1F1" stroke={LINE} />
      <circle cx="82" cy="44" r="3.5" fill="#F4A3A8" opacity=".7" />
      {boing ? <DizzyEyes /> : <Eyes mood={mood} />}
      {BEAK[boing ? 'wow' : mood] || BEAK.happy}
      {mood === 'sad' && <path d="M58 40 q3 5 0 7 q-3 -2 0 -7z" fill="#7CC3FF" />}
      {mood === 'think' && <circle cx="98" cy="22" r="3" fill="#C9CEE0" />}
      {mood === 'think' && <circle cx="106" cy="14" r="4.5" fill="#C9CEE0" />}
      {/* шајкача, набекрень */}
      <g transform="translate(-1 -6) rotate(-12 71 22)">
        <path d="M54 26 Q71 15 88 26 L85 31 Q71 25 57 31 Z" fill="#6E7448" stroke="#4E5330" strokeWidth="2" strokeLinejoin="round" />
        <path d="M58 25 Q63 12 71 18 Q79 12 84 25 Q71 20 58 25 Z" fill="#81885A" stroke="#4E5330" strokeWidth="2" strokeLinejoin="round" />
        <path d="M71 18 L71 23" stroke="#4E5330" strokeWidth="2" strokeLinecap="round" />
      </g>
      </g>
    </svg>
  );
}

/** Талисман с репликой: сербская фраза + перевод */
export function MascotSays({ sr, ru, mood = 'happy', size = 76, className, tone = 'white' }) {
  return (
    <div className={cx('flex items-end gap-2', className)}>
      <Mascot mood={mood} size={size} className="shrink-0 anim-float group-data-[compact]:hidden" />
      <div className={cx('relative mb-6 group-data-[compact]:mb-0 group-data-[compact]:py-2 rounded-2xl px-4 py-2.5 chunk', tone === 'white' ? 'bg-card' : 'bg-accent-soft border-accent/20')}>
        <span className={cx('absolute -left-[9px] bottom-3 w-4 h-4 rotate-45 border-l-2 border-b-2 group-data-[compact]:hidden', tone === 'white' ? 'bg-card border-line' : 'bg-accent-soft border-accent/20')} />
        <p className="relative text-[17px] font-extrabold leading-snug"><Sr text={sr} /></p>
        {ru && <p className="relative text-[13.5px] text-muted font-semibold group-data-[tiny]:hidden">{ru}</p>}
      </div>
    </div>
  );
}

/** Ежедневная записка от гуся: слово или факт. Закрывается крестиком до завтра. */
export function GooseNote({ onClose, intro, className }) {
  const n = noteOfDay();
  const word = n.type === 'word';
  return (
    <div className={cx('flex items-end gap-2', className)}>
      <Mascot mood={word ? 'happy' : 'think'} size={72} className="shrink-0 anim-float w-[52px] h-[52px] min-[360px]:w-[72px] min-[360px]:h-[72px]" />
      <div className="relative flex-1 min-w-0 mb-4 rounded-2xl chunk bg-card pl-4 pr-10 py-3">
        <span className="absolute -left-[9px] bottom-4 w-4 h-4 rotate-45 bg-card border-l-2 border-b-2 border-line" />
        <button onClick={onClose} aria-label="Закрыть записку" className="absolute right-1.5 top-1.5 w-8 h-8 rounded-full flex items-center justify-center text-faint hover:bg-ink/[.05] active:scale-95">
          <X size={18} strokeWidth={2.6} />
        </button>
        <p className="relative text-[12px] font-extrabold uppercase tracking-wider text-accent-ink">
          {intro ? `Привет! Я ${GOOSE_NAME} · ` : ''}{word ? 'Слово дня' : 'Факт дня'}
        </p>
        {word ? (
          <>
            <div className="relative flex items-center gap-1.5 mt-0.5">
              <p className="text-[20px] font-black leading-tight"><Sr text={n.sr} /></p>
              <SpeakBtn text={n.sr} size={16} className="w-8 h-8 shrink-0" />
            </div>
            <p className="relative text-[14px] text-muted font-bold leading-snug">{n.ru}</p>
          </>
        ) : (
          <p className="relative text-[18px] font-black leading-tight mt-0.5">{n.title}</p>
        )}
        <p className="relative text-[14px] text-ink/80 font-semibold leading-snug mt-1"><Rich text={n.text} /></p>
      </div>
    </div>
  );
}
