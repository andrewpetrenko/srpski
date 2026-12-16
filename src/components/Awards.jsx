import React from 'react';
import { cx } from './ui.jsx';

/** Золотая медаль со звездой и лентами цветов сербского флага */
export function MedalArt({ size = 84 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 86 86" aria-hidden="true" className="award-shine">
      <path d="M30 50 L22 82 L33 75 L38 84 L44 54Z" fill="#2D6CDF" />
      <path d="M56 50 L64 82 L53 75 L48 84 L42 54Z" fill="#C8553D" />
      <circle cx="43" cy="36" r="27" fill="#F2B53A" />
      <circle cx="43" cy="36" r="21" fill="#FFD36B" />
      <path d="M43 22 L47.5 31.5 L58 32.8 L50.3 40 L52.3 50.4 L43 45.3 L33.7 50.4 L35.7 40 L28 32.8 L38.5 31.5Z" fill="#F2B53A" />
      <circle cx="64" cy="14" r="3" fill="#FFE7A3" className="award-spark" />
      <circle cx="18" cy="20" r="2.2" fill="#FFE7A3" className="award-spark" style={{ animationDelay: '.4s' }} />
      <circle cx="70" cy="34" r="1.8" fill="#FFE7A3" className="award-spark" style={{ animationDelay: '.8s' }} />
    </svg>
  );
}

/** Пламя серии: от 3 — жёлтое, от 5 — оранжевое, от 10 — красное с искрами */
export function FlameArt({ n, size = 84 }) {
  const t = n >= 10 ? ['#C8553D', '#FF8A3D', '#FFE3A1'] : n >= 5 ? ['#E0703F', '#FFB547', '#FFF1C4'] : ['#E0A526', '#FFD36B', '#FFF6D8'];
  const s = n >= 10 ? 1 : n >= 5 ? 0.92 : 0.84;
  return (
    <svg width={size} height={size} viewBox="0 0 86 86" aria-hidden="true" className={n >= 10 ? 'anim-flicker' : ''}>
      <g transform={`translate(43 80) scale(${s}) translate(-43 -80)`}>
        <path d="M43 6 C52 22 66 30 66 52 C66 68 56 80 43 80 C30 80 20 68 20 52 C20 40 28 32 32 24 C34 34 38 38 42 38 C40 26 40 16 43 6Z" fill={t[0]} />
        <path d="M43 30 C49 40 56 46 56 58 C56 69 50 76 43 76 C36 76 30 69 30 58 C30 50 35 46 38 40 C39 46 41 48 43 48 C42 42 42 36 43 30Z" fill={t[1]} />
        <ellipse cx="43" cy="63" rx="10" ry="11" fill={t[2]} />
        <text x="43" y="70" textAnchor="middle" fontFamily="Nunito, sans-serif" fontWeight="900" fontSize={n >= 100 ? 14 : 19} fill="#5A2A12">{n}</text>
      </g>
      {n >= 10 && <>
        <circle cx="16" cy="30" r="2.4" fill="#FFB547" className="award-spark" />
        <circle cx="72" cy="22" r="2" fill="#FFB547" className="award-spark" style={{ animationDelay: '.5s' }} />
      </>}
    </svg>
  );
}

const TONE = {
  gold: 'bg-gold-soft border-gold/70 text-gold-ink',
  flame: 'bg-err-soft border-err/60 text-err-ink',
};

/** Карточка награды: картинка, название, подпись. Появляется «печатью» с задержкой */
export function AwardCard({ art, title, sub, tone = 'gold', delay = 0 }) {
  return (
    <div className={cx('award-stamp rounded-2xl border-[1.5px] px-2.5 pt-3 pb-3 text-center flex flex-col items-center', TONE[tone])} style={{ animationDelay: `${delay}s` }}>
      {art}
      <p className="font-display font-extrabold text-[15.5px] leading-tight mt-1.5">{title}</p>
      {sub && <p className="text-[12.5px] font-semibold opacity-80 mt-0.5 leading-tight">{sub}</p>}
    </div>
  );
}

/** Сетка наград на экране итогов: 1 награда — по центру, 2+ — по две в ряд, все одного размера */
export function AwardGrid({ children }) {
  const items = React.Children.toArray(children).filter(Boolean);
  if (!items.length) return null;
  return (
    <div className={cx('grid gap-2.5 mt-3', items.length === 1 ? 'grid-cols-1 max-w-[200px] mx-auto w-full' : 'grid-cols-2')}>
      {items}
    </div>
  );
}
