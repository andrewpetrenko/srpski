import React, { useRef, useState } from 'react';
import { sfx } from '../lib/fx.js';
import { X } from 'lucide-react';
import { Sr, Rich, SpeakBtn, cx } from './ui.jsx';
import { GOOSE_NAME, noteOfDay } from '../data/goose.js';

// Гуле — белый гусь в шајкаче (сербская народная шапка). Оригинальный персонаж приложения.
// Простые формы и толстый тёмный контур: узнаётся и на 24 px. В профиль — один глаз.
const INK = '#2A2340';
const OR = '#FF9A1F';
const OR2 = '#E07A0E';
const HAT = '#6E7448';
const SW = 5;

const BODY = 'M6 58C18 66 26 64 36 62C48 60 58 62 63 57C66 48 62 38 62 28C62 14 72 6 83 7C93 8 97 18 93 28C90 35 82 40 80 48C78 56 82 62 89 70C97 80 97 95 85 102C70 110 40 110 27 102C17 95 15 82 21 74C15 70 10 66 6 58Z';

const line = { stroke: INK, strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' };

const EYES = {
  dot: <circle cx="80" cy="21" r="4.2" fill={INK} />,
  happy: <path d="M74 22q5-6 10 0" {...line} strokeWidth={SW} />,
  wow: <><circle cx="79" cy="21" r="7" fill="#fff" stroke={INK} strokeWidth={SW - 1} /><circle cx="80" cy="21" r="3" fill={INK} /></>,
  side: <><circle cx="78" cy="21" r="6.5" fill="#fff" stroke={INK} strokeWidth={SW - 1.5} /><circle cx="75" cy="20" r="3" fill={INK} /></>,
  up: <><circle cx="79" cy="21" r="6.5" fill="#fff" stroke={INK} strokeWidth={SW - 1.5} /><circle cx="81" cy="18" r="3" fill={INK} /></>,
  sleep: <path d="M74 20q5 5 10 0" {...line} strokeWidth={SW} />,
  sad: <><circle cx="80" cy="23" r="4" fill={INK} /><path d="M73 14l12 3" {...line} strokeWidth={SW - 1} /></>,
  angry: <><circle cx="80" cy="22" r="4.2" fill={INK} /><path d="M72 12l13 6" {...line} strokeWidth={SW} /></>,
  wink: <path d="M74 21h10" {...line} strokeWidth={SW} />,
};

const beakProps = { fill: OR, stroke: INK, strokeWidth: SW, strokeLinejoin: 'round' };
const BEAKS = {
  shut: <path d="M90 21Q112 20 120 27Q112 34 90 33Z" {...beakProps} />,
  open: <><path d="M90 17Q110 15 120 20L92 29Z" {...beakProps} strokeWidth={SW - 1.5} /><path d="M92 31L115 38Q106 44 90 39Z" {...beakProps} strokeWidth={SW - 1.5} fill={OR2} /></>,
  honk: <><path d="M90 15Q110 9 122 12L92 28Z" {...beakProps} strokeWidth={SW - 1.5} /><path d="M92 31L120 42Q108 48 90 39Z" {...beakProps} strokeWidth={SW - 1.5} fill={OR2} /></>,
  down: <path d="M90 23Q110 26 116 34Q108 38 90 33Z" {...beakProps} />,
};

const Hat = ({ dx = 0, dy = 0, rot = -10, className }) => (
  <g transform={`translate(${dx} ${dy}) rotate(${rot} 77 6)`} className={className}>
    <path d="M59 14Q60 1 77 -1Q94 1 95 14Q77 8 59 14Z" fill={HAT} stroke={INK} strokeWidth={SW - 1.5} strokeLinejoin="round" /><path d="M77 0V8" stroke={INK} strokeWidth={SW - 2.5} strokeLinecap="round" />
  </g>
);
const Body = () => <path d={BODY} fill="#fff" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />;
const Feet = () => <path d="M42 101L31 112H53ZM64 101L53 112H75Z" fill={OR} stroke={INK} strokeWidth={SW - 1.5} strokeLinejoin="round" />;
const Wing = () => <path d="M30 80q18 14 40 0" {...line} strokeWidth={SW - 1} />;
const WingWave = ({ className }) => <path className={className} d="M58 72C70 60 84 54 98 56C92 64 80 74 66 80Z" fill="#fff" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />;
const WingUp = () => <path d="M40 72C26 62 18 46 22 30C34 40 48 54 56 68Z" fill="#fff" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />;
const Shadow = ({ rx = 36 }) => <ellipse cx="54" cy="114" rx={rx} ry="4" fill="rgba(31,27,61,.12)" />;
const Dashes = ({ d }) => <path d={d} {...line} strokeWidth="3.5" />;
const Label = ({ x, y, size, fill = INK, rot = 0, children }) => (
  <text x={x} y={y} fontSize={size} fontWeight="900" fill={fill} fontFamily="system-ui,sans-serif" textAnchor="middle" transform={`rotate(${rot} ${x} ${y})`}>{children}</text>
);

// Старые названия настроений → новые реакции
const ALIAS = { wow: 'curious', sad: 'oh' };
const POKES = [
  { mood: 'pop', sound: 'boing', ms: 1000 },
  { mood: 'hatflip', sound: 'whoosh', ms: 1100 },
  { mood: 'sneeze', sound: 'sneeze', ms: 1300 },
];

/** Реакции: happy, think, curious, hello, yay, hmm, ajde, honk, cevap, fire, oh, sleep; по нажатию — pop, hatflip, sneeze */
function Pose({ mood, big }) {
  switch (mood) {
    case 'pop': // глаз выкатывается на пружинке, клюв нараспашку
      return (
        <>
          <Shadow />
          <g className="goose-boing"><Body /><Feet /><Wing />{BEAKS.open}
            <g className="g-eyepop">
              <circle cx="80" cy="18" r="13" fill="#fff" stroke={INK} strokeWidth={SW - 1} />
              <circle cx="83" cy="19" r="3.4" fill={INK} />
            </g>
            <Hat dy={-8} rot={-24} />
          </g>
          <Dashes d="M64 2L58 -6M98 -4L104 -12M74 -8L74 -16" />
        </>
      );
    case 'hatflip': // подбрасывает шапку, она делает сальто и падает обратно
      return (
        <>
          <Shadow /><Body /><Feet /><Wing />{BEAKS.shut}{EYES.up}
          <g className="g-hatflip"><Hat rot={-10} /></g>
        </>
      );
    case 'sneeze': // набирает воздух… «апчхи!» — и летит пёрышко
      return (
        <>
          <Shadow />
          <g className="g-sneeze"><Body /><Feet /><Wing /><g className="g-sneeze-beak">{BEAKS.open}</g>
            <path d="M73 17l9 4-9 4" {...line} strokeWidth={SW - 1} />
            <Hat rot={-10} />
          </g>
          <g className="g-puff"><circle cx="124" cy="22" r="6" fill="#DDE3F0" /><circle cx="132" cy="14" r="4" fill="#DDE3F0" /><circle cx="133" cy="28" r="3.5" fill="#DDE3F0" /></g>
          <path className="g-feather" d="M40 52c6-8 16-10 22-8-4 6-12 10-22 8zM41 52l18-6" fill="#fff" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
        </>
      );
    case 'hello':
      return <><Shadow /><Body /><Feet /><WingWave className="g-wave" />{BEAKS.shut}{EYES.happy}<Hat /></>;
    case 'yay':
      return (
        <>
          <Shadow rx={28} />
          <g className="g-jump"><g transform="translate(0 -10)"><Body /><Feet /><WingUp />{BEAKS.open}{EYES.happy}</g><Hat dx={8} dy={-22} rot={18} /></g>
          <Dashes d="M100 2L108 -6M106 14L116 10M96 -6L98 -16" />
        </>
      );
    case 'hmm':
      return (
        <>
          <Shadow />
          <g className="g-sway"><g transform="rotate(-6 60 100)"><Body /><Feet /><Wing />{BEAKS.shut}{EYES.side}<Hat dx={-2} rot={-18} /></g></g>
          <Label x={108} y={4} size={22} fill="#2D6CDF">?</Label>
        </>
      );
    case 'ajde':
      return (
        <>
          <Shadow /><Body /><Feet /><WingWave className="g-wave" />{BEAKS.shut}{EYES.wink}<Hat rot={-4} />
          {big && <Label x={20} y={30} size={15} fill="#2D6CDF" rot={-8}>ајде!</Label>}
        </>
      );
    case 'honk':
      return (
        <>
          <Shadow />
          <g className="g-shake"><g transform="rotate(10 50 100)"><Body /><Feet /><Wing />{BEAKS.honk}{EYES.angry}<Hat dx={-2} dy={2} rot={-4} /></g></g>
          <Dashes d="M110 -2L116 -8M114 10L122 8M112 22L120 26" />
        </>
      );
    case 'cevap':
      return (
        <>
          <Shadow /><Body /><Feet /><Wing />{BEAKS.shut}{EYES.happy}<Hat />
          <rect x="108" y="23" width="22" height="9" rx="4.5" fill="#9A5B2E" stroke={INK} strokeWidth="3" />
          {big && <Label x={30} y={24} size={13} fill="#9A5B2E">ммм</Label>}
        </>
      );
    case 'fire':
      return (
        <>
          <Shadow /><Body /><Feet /><Wing />{BEAKS.shut}{EYES.happy}<Hat rot={-20} />
          <path className="g-flicker" d="M24 50c-8-10 2-16 0-26 8 6 12 12 10 20 4-2 4-6 4-8 6 8 4 18-4 20-4 2-8 0-10-6z" fill="#C8553D" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
        </>
      );
    case 'think':
      return (
        <>
          <Shadow /><Body /><Feet /><Wing />{BEAKS.shut}{EYES.up}<Hat />
          <circle cx="106" cy="4" r="3.5" fill="#C9CEE0" /><circle cx="114" cy="-6" r="5" fill="#C9CEE0" />
        </>
      );
    case 'curious':
      return <><Shadow /><Body /><Feet /><Wing />{BEAKS.open}{EYES.wow}<Hat /></>;
    case 'oh':
      return (
        <>
          <Shadow />
          <g transform="translate(2 4)"><Body /><Feet /><Wing />{BEAKS.down}{EYES.sad}</g>
          <Hat dx={-2} dy={8} rot={6} />
          <path d="M78 33q4 6 0 9q-4-3 0-9z" fill="#7CC3FF" stroke={INK} strokeWidth="2" />
        </>
      );
    case 'sleep':
      return (
        <>
          <Shadow />
          <g className="g-breathe"><g transform="translate(0 12) rotate(-8 60 100)"><Body /><Wing />{BEAKS.down}{EYES.sleep}<Hat rot={0} /></g></g>
          <Label x={104} y={6} size={13}>z</Label><Label x={114} y={-6} size={17}>z</Label>
        </>
      );
    default: // happy
      return <><Shadow /><Body /><Feet /><Wing />{BEAKS.shut}{EYES.happy}<Hat /></>;
  }
}

export default function Mascot({ mood = 'happy', size = 96, className }) {
  // Пасхалка: нажми на гуся — по очереди: глаз выкатывается, шапка-сальто, «апчхи!»
  const [poke, setPoke] = useState(null); // { k, act }
  const n = useRef(0);
  const timer = useRef(null);
  const onPoke = () => {
    const act = POKES[n.current++ % POKES.length];
    sfx[act.sound]?.();
    clearTimeout(timer.current);
    setPoke({ k: n.current, act: act.mood });
    timer.current = setTimeout(() => setPoke(null), act.ms);
  };
  const m = poke ? poke.act : ALIAS[mood] || mood;
  return (
    <svg viewBox="0 0 120 120" width={size} height={size} style={{ overflow: 'visible' }} className={cx('cursor-pointer select-none [-webkit-tap-highlight-color:transparent]', className)} aria-hidden="true" onClick={onPoke}>
      <g key={poke?.k || 0}><Pose mood={m} big={size >= 64} /></g>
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
