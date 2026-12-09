import React from 'react';
import { BookOpen, Home as HomeIcon, ShoppingBasket, Coffee, Bus, Stethoscope, FileText, Briefcase, Lock, Signpost, Clock, Wallet, Sun, Gift, Landmark, School, Users, Train, Phone, Wine, Check } from 'lucide-react';
import { Sr, cx } from './ui.jsx';

// Иконка места по номеру урока (просто чтобы места на карте различались)
const PLACE_ICON = [Signpost, HomeIcon, ShoppingBasket, Clock, Wallet, Coffee, HomeIcon, Bus, Stethoscope, FileText, BookOpen, Briefcase, Clock, Sun, Gift, Landmark, School, Users, Train, Phone, Wine];
export const placeIcon = (n) => PLACE_ICON[n] || BookOpen;

const W = 358;
const XS = [70, 182, 92, 196, 66, 180, 100, 192];

/**
 * Карта района. places: [{ n, title, sub, state: 'done'|'now'|'locked'|'soon', lessonId, pct }]
 * gate: { state: 'locked'|'ready'|'done', label }
 */
export default function MapView({ district, places, gate, fogNext, fogAfter, onPlace, onGate, compact }) {
  const step = compact ? 60 : 70;
  const H = Math.max(compact ? 300 : 360, 170 + places.length * step + 30);
  const pts = places.map((p, i) => ({ ...p, x: XS[i % XS.length], y: H - 52 - i * step }));
  const gx = 234; const gy = 138;
  const doneIdx = pts.reduce((a, p, i) => (p.state === 'done' ? i : a), -1);
  const nowIdx = pts.findIndex((p) => p.state === 'now');
  const lastReached = nowIdx >= 0 ? nowIdx : doneIdx;
  const route = (arr) => arr.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join(' ');
  const solid = pts.slice(0, lastReached + 1);
  const dashed = [...pts.slice(Math.max(lastReached, 0)), { x: gx, y: gy }];
  const pc = (x, y) => ({ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%` });

  return (
    <section aria-label={`Карта района ${district}`} className="relative w-full rounded-3xl overflow-hidden border-[1.5px] border-line bg-map" style={{ aspectRatio: `${W} / ${H}` }}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 w-full h-full" aria-hidden="true">
        <path d={`M-10 50 C60 32 110 80 180 62 S300 14 370 32 L370 -10 L-10 -10 Z`} fill="rgb(var(--map-water))" />
        <path d={`M0 150 L256 134 L270 ${H} L0 ${H} Z`} fill="rgb(var(--map-open))" />
        <path d={`M196 ${H - 70} C224 ${H - 82} 250 ${H - 62} 246 ${H - 34} C242 ${H - 6} 204 ${H} 188 ${H - 22} C174 ${H - 42} 178 ${H - 62} 196 ${H - 70} Z`} fill="rgb(var(--map-park))" />
        <g stroke="rgb(var(--card))" strokeWidth="7" fill="none" strokeLinecap="round" opacity=".9">
          <path d={`M0 ${H - 96} L262 ${H - 112}`} /><path d={`M118 140 L132 ${H}`} /><path d={`M0 ${Math.round(H * 0.55)} L255 ${Math.round(H * 0.55) - 14}`} /><path d={`M226 134 L238 ${H}`} />
        </g>
        <g stroke="rgb(var(--card))" strokeWidth="3.5" fill="none" opacity=".75">
          <path d={`M36 150 L48 ${H}`} /><path d={`M160 140 L170 ${H}`} /><path d="M0 104 L358 96" /><path d={`M300 0 L308 ${H}`} /><path d={`M0 ${H - 30} L265 ${H - 44}`} />
        </g>
        <path d={`M0 150 L256 134 L270 ${H}`} fill="none" stroke="#C8553D" strokeWidth="2.5" strokeDasharray="7 6" />
        {dashed.length > 1 && <path d={route(dashed)} fill="none" stroke="rgb(var(--faint))" strokeWidth="4" strokeDasharray="2 9" strokeLinecap="round" />}
        {solid.length > 1 && <path d={route(solid)} fill="none" stroke="#C8553D" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />}
      </svg>

      {/* туман над закрытыми районами */}
      <div className="fog absolute left-0 top-0 w-full" style={{ height: `${(140 / H) * 100}%`, borderBottomRightRadius: 60 }} />
      <div className="fog absolute right-0" style={{ top: `${(124 / H) * 100}%`, bottom: 0, width: `${(96 / W) * 100}%`, borderTopLeftRadius: 50 }} />
      {fogNext && (
        <div className="absolute left-1/2 -translate-x-1/2 flex items-center gap-1.5 bg-night text-night-ink px-3 py-1.5 rounded-xl whitespace-nowrap" style={{ top: `${(40 / H) * 100}%` }}>
          <Lock size={14} strokeWidth={2.6} /><span className="text-[12.5px] font-bold"><Sr text={fogNext} /> · после экзамена</span>
        </div>
      )}
      {fogAfter && (
        <div className="absolute flex flex-col items-center gap-0.5 text-muted text-center" style={{ right: '1%', width: '24%', top: `${((H - 64) / H) * 100}%` }}>
          <Lock size={15} strokeWidth={2.6} /><span className="text-[11.5px] font-bold leading-tight"><Sr text={fogAfter} /></span>
        </div>
      )}

      {/* ворота-экзамен */}
      <button type="button" onClick={gate.state === 'ready' ? onGate : undefined} disabled={gate.state !== 'ready'}
        aria-label={`Экзамен ${gate.label}${gate.state === 'done' ? ', сдан' : gate.state === 'ready' ? ', открыт' : ', откроется после всех мест'}`}
        className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1" style={pc(gx, gy)}>
        <span className={cx('w-11 h-11 rounded-[13px] rotate-45 flex items-center justify-center', gate.state === 'ready' ? 'bg-accent anim-pulse' : 'bg-night')}>
          <span className="-rotate-45 font-display text-[10.5px] font-extrabold text-[#E0A526]">{gate.state === 'done' ? <Check size={18} strokeWidth={3} /> : gate.label}</span>
        </span>
      </button>

      {/* места */}
      {pts.map((p) => {
        const Icon = placeIcon(p.n);
        const big = p.state === 'now';
        const clickable = p.state === 'done' || p.state === 'now' || p.state === 'open';
        return (
          <div key={p.n} className="absolute flex items-center gap-1.5" style={{ ...pc(p.x, p.y), transform: `translate(-${big ? 32 : 22}px, -50%)` }}>
            <button type="button" disabled={!clickable} onClick={() => clickable && onPlace(p.lessonId)}
              aria-label={`Место ${p.n}: ${p.title}${p.state === 'done' ? ', пройдено' : p.state === 'now' || p.state === 'open' ? `, ${p.sub}` : p.state === 'soon' ? ', скоро' : ', закрыто'}`}
              className={cx('shrink-0 flex items-center justify-center transition active:scale-95',
                big ? 'w-16 h-16 rounded-full' : 'w-11 h-11 rounded-[14px]',
                p.state === 'done' && 'bg-ok text-white shadow-[0_2px_0_#2F6B3D]',
                p.state === 'open' && 'bg-card border-2 border-accent text-accent-ink',
                (p.state === 'locked' || p.state === 'soon') && 'bg-card border-[2.5px] border-dashed border-line2 text-faint')}
              style={big ? { background: `conic-gradient(#C8553D 0 ${Math.round((p.pct || 0) * 100)}%, rgba(200,85,61,.22) 0 100%)` } : undefined}>
              {big ? (
                <span className="w-[52px] h-[52px] rounded-[17px] bg-accent border-[3px] border-card flex items-center justify-center text-white shadow-[0_2px_0_#9E3F2B]"><Icon size={24} strokeWidth={2.4} /></span>
              ) : p.state === 'done' || p.state === 'open' ? <Icon size={20} strokeWidth={2.4} /> : <Lock size={15} strokeWidth={2.6} />}
            </button>
            <span className={cx('flex flex-col rounded-lg px-1.5 py-0.5 bg-map-open/95 max-w-[150px]', compact && 'max-w-[118px]')}>
              <span className={cx('font-bold leading-tight truncate', compact ? 'text-[11.5px]' : 'text-[12.5px]', p.state === 'locked' || p.state === 'soon' ? 'text-muted' : 'text-ink')}>{p.n} · <Sr text={p.title} /></span>
              {p.sub && (big || !compact) && <span className={cx('text-[11px] font-bold leading-tight truncate', p.state === 'done' ? 'text-ok-ink' : big ? 'text-accent-ink' : 'text-faint')}>{p.sub}</span>}
            </span>
          </div>
        );
      })}
    </section>
  );
}
