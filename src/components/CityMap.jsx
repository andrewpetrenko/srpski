import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Lock, Check, Play } from 'lucide-react';
import { Sr, cx } from './ui.jsx';
import Mascot from './Mascot.jsx';
import { LEVELS } from '../lib/levels.js';
import { PLACE_RU, buildingOf, LANDMARK } from '../data/city.js';
import { buildingSvg, landmarkSvg, topBridgeSvg } from './cityArt.js';

// Карта города 2.0: весь путь — одна улица снизу вверх. Каждый район — несколько мест (уроков),
// на выходе из района — ориентир-экзамен (мост, крепость…). Впереди — карандашный набросок.
const W = 360;
const S = 120;      // шаг между местами
const XL = 120, XR = 240; // точки на дороге; здания — снаружи поворота

function layout(districts, hasCap) {
  const nodes = [];
  const segs = [];
  let u = 40; // сверху: подпись района, затем его места, внизу — ориентир-экзамен
  let gi = 0;
  districts.forEach((d, di) => {
    const labelU = u;
    u += di === 0 ? 110 : 112;
    const firstSide = gi % 2 ? 'R' : 'L';
    const start = u;
    const places = d.places.map((p) => {
      const side = gi % 2 ? 'R' : 'L';
      const n = { kind: 'place', p, di, side, x: side === 'L' ? XL : XR, u };
      gi += 1; u += S; nodes.push(n);
      return n;
    });
    const gateU = u + (di === 0 ? 10 : 20);
    const gate = { kind: 'gate', di, x: W / 2, u: gateU, river: di === 0 };
    nodes.push(gate);
    segs.push({ di, d, start, labelU, gateU, places, gate, labelSide: firstSide === 'L' ? 'R' : 'L' });
    u = gateU + (di === 0 ? 90 : 110);
  });
  const capU = u;
  if (hasCap) u += 150; else u += 30;
  return { nodes, segs, H: u, capU };
}

const smooth = (pts) => pts.map((p, i) => {
  if (!i) return `M${p.x} ${p.y}`;
  const a = pts[i - 1]; const m = (a.y + p.y) / 2;
  return `C${a.x} ${m} ${p.x} ${m} ${p.x} ${p.y}`;
}).join(' ');

// Отрезок улицы между двумя точками — та же кривая, что в smooth(): точка на доле пути f (по длине)
const bez = (a, p, t) => {
  const m = (a.y + p.y) / 2; const u = 1 - t;
  return { x: u * u * u * a.x + 3 * u * u * t * a.x + 3 * u * t * t * p.x + t * t * t * p.x, y: u * u * u * a.y + 3 * u * u * t * m + 3 * u * t * t * m + t * t * t * p.y };
};
function along(a, p, f) {
  const N = 48; const pts = []; let len = 0; let prev = a; const acc = [0];
  for (let i = 1; i <= N; i++) { const q = bez(a, p, i / N); len += Math.hypot(q.x - prev.x, q.y - prev.y); acc.push(len); pts.push(q); prev = q; }
  const want = f * len; let i = acc.findIndex((x) => x >= want); if (i <= 0) return { t: 0, ...a };
  const t = (i - 1 + (want - acc[i - 1]) / Math.max(1e-6, acc[i] - acc[i - 1])) / N;
  return { t, ...bez(a, p, t) };
}
// Часть отрезка до t (де Кастельжо) — как путь SVG
function partial(a, p, t) {
  const m = (a.y + p.y) / 2;
  const P = [a, { x: a.x, y: m }, { x: p.x, y: m }, p];
  const L = (q, r) => ({ x: q.x + (r.x - q.x) * t, y: q.y + (r.y - q.y) * t });
  const q0 = L(P[0], P[1]), q1 = L(P[1], P[2]), r0 = L(q0, q1), e = bez(a, p, t);
  return `M${a.x} ${a.y} C${q0.x} ${q0.y} ${r0.x} ${r0.y} ${e.x} ${e.y}`;
}

export default function CityMap({ course, st, curLi, districts, restNames, onPlace, onGate, api, onCurVisible }) {
  const wrap = useRef(null);
  const curEl = useRef(null);
  const [k, setK] = useState(1);
  const L = useMemo(() => layout(districts, restNames.length > 0), [districts, restNames.length]);
  const { H } = L;
  const Y = (u) => u;

  useLayoutEffect(() => {
    const el = wrap.current; if (!el) return undefined;
    const on = () => setK(el.clientWidth / W);
    on();
    const ro = new ResizeObserver(on); ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // прокрутка к текущему месту
  const scrollToCurrent = (smoothScroll) => {
    const el = curEl.current; if (!el) return;
    const r = el.getBoundingClientRect();
    window.scrollTo({ top: Math.max(0, window.scrollY + r.top - window.innerHeight * 0.36), behavior: smoothScroll ? 'smooth' : 'auto' });
  };
  if (api) api.current = { scrollToCurrent: () => scrollToCurrent(true) };
  useEffect(() => { const t = setTimeout(() => scrollToCurrent(false), 30); return () => clearTimeout(t); }, []); // eslint-disable-line
  useEffect(() => {
    const el = curEl.current; if (!el || !onCurVisible) return undefined;
    const io = new IntersectionObserver(([e]) => onCurVisible(e.isIntersecting), { rootMargin: '-60px 0px -200px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [k]); // eslint-disable-line

  // точки маршрута
  const road = [{ x: W / 2, y: -10 }];
  let reached = 0;
  L.nodes.forEach((n) => {
    const y = Y(n.u);
    road.push({ x: n.x, y, n });
    const lit = n.kind === 'place' ? ['done', 'now'].includes(n.p.state) : districts[n.di].gate.state === 'done';
    if (lit) reached = road.length - 1;
  });
  const lastVisible = L.segs.findIndex((s) => s.di > curLi);
  const sketchFrom = lastVisible < 0 ? road.length : road.findIndex((p) => p.n && p.n.di > curLi && p.n.kind === 'place');
  road.push({ x: W / 2, y: Y(L.capU) + 40 });
  // текущее место: линия доходит до него не сразу, а по шагам — точки на улице перед ним
  const nowRi = road.findIndex((q) => q.n && q.n.kind === 'place' && q.n.p.state === 'now');
  const nowP = nowRi > 0 ? road[nowRi].n.p : null;
  const steps = nowP && nowP.total > 1 ? nowP.total : 0;
  let front = null; let dots = []; let partD = null;
  if (steps) {
    const a = road[nowRi - 1], b = road[nowRi];
    const f = nowP.done / steps;
    dots = Array.from({ length: steps - 1 }, (_, i) => ({ ...along(a, b, (i + 1) / steps), on: i + 1 <= nowP.done }));
    if (f > 0) { const q = along(a, b, f); front = q; partD = partial(a, b, q.t); }
    if (reached >= nowRi) reached = nowRi - 1;
  }
  const solid = road.slice(0, reached + 1);
  const visible = road.slice(0, sketchFrom < 0 ? road.length : sketchFrom);
  const pencil = road.slice(Math.max(0, (sketchFrom < 0 ? road.length : sketchFrom) - 1));

  const nowNode = L.nodes.find((n) => n.kind === 'place' && n.p.state === 'now') || L.nodes.find((n) => n.kind === 'gate' && districts[n.di].gate.state === 'ready');

  return (
    <div ref={wrap} className="relative w-full overflow-hidden" style={{ height: H * k }}>
      <div className="absolute left-0 top-0 origin-top-left" style={{ width: W, height: H, transform: `scale(${k})` }}>
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="absolute inset-0" aria-hidden="true">
          {/* кварталы и парки — просто фон */}
          {L.segs.map((s) => {
            const sk = s.di > curLi;
            const y0 = Math.min(Y(s.labelU), Y(s.gateU)), y1 = Math.max(Y(s.labelU), Y(s.gateU));
            return (
              <g key={s.di} opacity={sk ? 0.5 : 1}>
                {Array.from({ length: Math.floor((y1 - y0) / 150) }, (_, i) => y0 + 90 + i * 150).map((y, i) => (
                  <path key={i} d={`M-10 ${y} L${W + 10} ${y - 18}`} stroke="rgb(var(--map-open))" strokeWidth="9" />
                ))}
                {s.places.map((n, i) => (i % 3 === 1) && (
                  <rect key={i} x={n.side === 'L' ? W - 26 : -22} y={Y(n.u) + 34} width="48" height="54" rx="10" fill="rgb(var(--map-open))" />
                ))}
                {!sk && <circle cx={s.labelSide === 'L' ? 18 : W - 18} cy={Y(s.start + S * 1.5)} r="34" fill="rgb(var(--map-park))" />}
              </g>
            );
          })}
          {/* реки у мостов */}
          {L.segs.filter((s) => s.gate.river || LANDMARK[s.d.lv.id]?.art === 'bridge2').map((s) => {
            const y = Y(s.gateU) + (s.gate.river ? 0 : 34);
            return <path key={s.di} d={`M-10 ${y - 26} C80 ${y - 40} 150 ${y - 12} 230 ${y - 24} S330 ${y - 36} 370 ${y - 26} L370 ${y + 24} C300 ${y + 34} 240 ${y + 10} 160 ${y + 22} S40 ${y + 34} -10 ${y + 24} Z`} fill="rgb(var(--map-water))" />;
          })}
          {/* улица */}
          <path d={smooth(visible)} fill="none" stroke="rgb(var(--card))" strokeWidth="18" strokeLinecap="round" opacity=".95" />
          {pencil.length > 1 && <path d={smooth(pencil)} fill="none" stroke="rgb(var(--faint))" strokeWidth="2" strokeDasharray="1 7" strokeLinecap="round" opacity=".8" />}
          {visible.length > 1 && <path d={smooth(visible)} fill="none" stroke="rgb(var(--faint))" strokeWidth="4" strokeDasharray="2 10" strokeLinecap="round" />}
          {solid.length > 1 && <path d={smooth(solid)} fill="none" stroke="#2D6CDF" strokeWidth="6" strokeLinecap="round" />}
          {partD && <path d={partD} fill="none" stroke="#2D6CDF" strokeWidth="6" strokeLinecap="round" />}
          {dots.map((d, i) => <circle key={i} cx={d.x} cy={d.y} r={d.on ? 5.5 : 4.5} fill={d.on ? '#2D6CDF' : 'rgb(var(--card))'} stroke={d.on ? 'rgb(var(--card))' : '#2D6CDF'} strokeOpacity={d.on ? 1 : 0.55} strokeWidth={d.on ? 2 : 2.5} />)}
        </svg>

        {/* названия районов */}
        {L.segs.map((s) => {
          const sk = s.di > curLi;
          const done = s.di < curLi;
          const y = Y(s.labelU);
          const lv = s.d.lv;
          const prev = LEVELS[s.di - 1];
          return (
            <div key={`n${s.di}`} className={cx('absolute flex flex-col gap-1 max-w-[180px]', s.labelSide === 'L' ? 'items-start text-left' : 'items-end text-right')}
              style={{ top: y - 30, ...(s.labelSide === 'L' ? { left: 14 } : { right: 14 }) }}>
              <span className={cx('font-display font-bold leading-none', sk ? 'text-[21px] text-faint' : 'text-[15px] text-muted')}><Sr text={lv.district} /></span>
              <span className={cx('text-[11.5px] font-semibold leading-tight', sk ? 'text-faint' : 'text-muted')}>{lv.id}{done ? ' ✓' : ''}</span>
              {sk && s.di === curLi + 1 && prev && (
                <span className="mt-0.5 inline-flex items-center gap-1 bg-night text-night-ink px-2 py-1 rounded-lg text-[11.5px] font-bold whitespace-nowrap">
                  <Lock size={12} strokeWidth={2.8} />{s.di === 1 ? 'За мостом' : `После ${prev.id}`}
                </span>
              )}
            </div>
          );
        })}

        {/* ориентиры-экзамены */}
        {L.segs.map((s) => {
          const g = s.d.gate;
          const sk = s.di > curLi;
          const lm = LANDMARK[s.d.lv.id] || { name: 'Экзамен', art: 'fortress' };
          const y = Y(s.gateU);
          const status = g.state === 'done' ? 'сдан' : g.state === 'ready' ? 'начать' : 'закрыт';
          const isCur = nowNode === s.gate;
          return (
            <div key={`g${s.di}`}>
              {g.state === 'ready' && <span className="absolute rounded-full bg-accent/20 anim-pulse" style={{ left: s.gate.x - 64, top: y - 64, width: 128, height: 128 }} aria-hidden="true" />}
              <button type="button" disabled={g.state !== 'ready'} onClick={() => onGate(g.unit)} ref={isCur ? curEl : undefined}
                aria-label={`${lm.name}: экзамен ${s.d.lv.id}, ${status}`}
                className={cx('absolute -translate-x-1/2 -translate-y-1/2', sk ? 'text-faint' : '')}
                style={{ left: s.gate.x, top: y }}>
                <span className={cx('block', g.state === 'locked' && !sk && 'opacity-90')} dangerouslySetInnerHTML={{ __html: s.gate.river ? topBridgeSvg(g.state === 'locked') : landmarkSvg(lm.art, sk) }} />
                {!s.gate.river && g.state === 'locked' && !sk && (
                  <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-7 h-7 rounded-lg bg-night text-night-ink flex items-center justify-center"><Lock size={14} strokeWidth={2.8} /></span>
                )}
              </button>
              <button type="button" disabled={g.state !== 'ready'} onClick={() => onGate(g.unit)} tabIndex={-1} aria-hidden="true"
                className={cx('absolute flex flex-col rounded-xl px-2.5 py-1.5 text-left',
                  sk ? 'border-[1.5px] border-dashed border-line2 text-faint bg-transparent' : g.state === 'done' ? 'bg-ok text-white' : g.state === 'ready' ? 'bg-accent text-white shadow-lg' : 'bg-night text-night-ink')}
                style={s.gate.river ? { left: 12, top: y - 16 } : { left: W / 2 - 75, top: y + 44 }}>
                <span className="text-[12.5px] font-bold whitespace-nowrap inline-flex items-center gap-1">{g.state === 'done' && <Check size={13} strokeWidth={3.2} />}{lm.name} · {s.d.lv.id}</span>
                {g.state === 'ready' && <span className="text-[11.5px] font-bold whitespace-nowrap">Сдать экзамен</span>}
              </button>
            </div>
          );
        })}

        {/* места: точка на дороге, здание снаружи поворота, подпись с другой стороны */}
        {L.nodes.filter((n) => n.kind === 'place').map((n) => {
          const p = n.di > curLi && n.p.state !== 'done' ? { ...n.p, state: n.p.state === 'soon' ? 'soon' : 'locked' } : n.p;
          const y = Y(n.u);
          const sk = n.di > curLi || p.state === 'soon' || p.state === 'locked';
          const clickable = ['done', 'now', 'open'].includes(p.state);
          const isNow = p.state === 'now';
          const ru = PLACE_RU[p.n] || `Урок ${p.n}`;
          const status = p.state === 'done' ? 'пройдено' : isNow || p.state === 'open' ? `${p.done}/${p.total}` : p.state === 'soon' ? 'скоро' : '';
          const go = () => clickable && onPlace(p.lessonId);
          const L_ = n.side === 'L';
          const gap = isNow ? 46 : 30;
          const r = 30; const c = 2 * Math.PI * r;
          return (
            <div key={`p${p.n}`}>
              <button type="button" tabIndex={-1} aria-hidden="true" disabled={!clickable} onClick={go}
                className={cx('absolute block', sk && 'text-faint')} style={{ left: L_ ? n.x - 112 : n.x + 30, top: y - 40 }}
                dangerouslySetInnerHTML={{ __html: buildingSvg(buildingOf(p.n), sk) }} />
              {isNow && <span className="absolute rounded-full bg-accent/15 anim-pulse" style={{ left: n.x - 56, top: y - 56, width: 112, height: 112 }} aria-hidden="true" />}
              <button type="button" disabled={!clickable} onClick={go} ref={isNow ? curEl : undefined} data-tour={isNow ? 'place' : undefined}
                aria-label={`Место ${p.n}: ${ru}${status ? `, ${status}` : sk ? ', закрыто' : ''}`}
                className="absolute flex items-center justify-center transition active:scale-95"
                style={{ left: n.x - (isNow ? 36 : 21), top: y - (isNow ? 36 : 21), width: isNow ? 72 : 42, height: isNow ? 72 : 42 }}>
                {isNow ? (
                  <>
                    <svg width="72" height="72" viewBox="0 0 72 72" className="absolute inset-0" aria-hidden="true">
                      <circle cx="36" cy="36" r={r} fill="rgb(var(--map))" stroke="#2D6CDF" strokeOpacity=".22" strokeWidth="7" />
                      <circle cx="36" cy="36" r={r} fill="none" stroke="#2D6CDF" strokeWidth="7" strokeLinecap="round" strokeDasharray={`${c * Math.max(0.03, p.pct || 0)} ${c}`} transform="rotate(-90 36 36)" />
                    </svg>
                    <span className="relative w-[46px] h-[46px] rounded-full bg-accent text-white font-display font-extrabold text-[17px] flex items-center justify-center shadow-[0_3px_0_#1E4FA8]">{p.n}</span>
                  </>
                ) : p.state === 'done' ? (
                  <span className="w-[42px] h-[42px] rounded-full bg-ok text-white flex items-center justify-center shadow-[0_3px_0_#2F6B3D]"><Check size={20} strokeWidth={3.4} /></span>
                ) : p.state === 'open' ? (
                  <span className="w-[42px] h-[42px] rounded-full bg-card border-[3px] border-accent text-accent-ink font-display font-bold text-[15px] flex items-center justify-center">{p.n}</span>
                ) : (
                  <span className="w-[38px] h-[38px] rounded-full bg-map border-[2.5px] border-dashed border-line2 text-faint flex items-center justify-center"><Lock size={15} strokeWidth={2.8} /></span>
                )}
              </button>
              {isNow && !front && <span className="absolute pointer-events-none" style={{ left: L_ ? n.x - 92 : n.x + 52, top: y - 80 }}><Mascot size={40} mood={new Date().getHours() < 6 ? 'sleep' : 'happy'} /></span>}
              <button type="button" tabIndex={-1} aria-hidden="true" disabled={!clickable} onClick={go}
                className={cx('absolute flex flex-col rounded-xl px-2.5 py-1.5 max-w-[168px]', L_ ? 'text-left items-start' : 'text-right items-end',
                  sk ? 'border-[1.5px] border-dashed border-line2 bg-transparent' : 'bg-card/95 border-[1.5px] border-line shadow-sm')}
                style={{ top: y - 23, ...(L_ ? { left: n.x + gap } : { right: W - n.x + gap }) }}>
                <span className={cx('text-[13px] font-bold leading-tight inline-flex items-center gap-1', sk ? 'text-faint' : 'text-ink')}>{p.state === 'done' && <Check size={14} strokeWidth={3.2} className="text-ok shrink-0" />}{ru}</span>
                <span className={cx('text-[11.5px] font-semibold leading-tight mt-0.5', isNow ? 'text-accent-ink' : 'text-muted', sk && '!text-faint')}><Sr text={p.title} />{(isNow || p.state === 'open') ? ` · ${p.done}/${p.total}` : ''}</span>
              </button>
            </div>
          );
        })}

        {front && <span className="absolute pointer-events-none transition-all duration-700" style={{ left: front.x - 20, top: front.y - 44 }} aria-hidden="true"><Mascot size={40} mood={new Date().getHours() < 6 ? 'sleep' : 'happy'} /></span>}

        {/* дальние районы — под облаком */}
        {restNames.length > 0 && (
          <div className="absolute inset-x-0 bottom-0 flex flex-col items-center justify-end text-center pb-6" style={{ height: 150, background: 'linear-gradient(to top, rgb(var(--paper)) 50%, rgb(var(--paper) / 0))' }}>
            <span className="text-[13px] font-semibold text-faint px-6 leading-snug inline-flex flex-wrap justify-center gap-x-2">
              <Lock size={13} className="self-center" />{restNames.map((r) => <span key={r.id}><Sr text={r.district} /></span>)}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
