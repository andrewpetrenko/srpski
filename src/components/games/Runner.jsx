import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { X, Heart, Play, RotateCcw, Flame, ChevronLeft, ChevronRight } from 'lucide-react';
import Mascot from '../Mascot.jsx';
import GooseBack from './GooseBack.jsx';
import { Sr, Button, cx } from '../ui.jsx';
import { sfx, confetti } from '../../lib/fx.js';
import { speak } from '../../lib/speech.js';
import { keyWord, shuffle, wordSplit } from '../../lib/course.js';

// «Бег по Кнез Михаиловој»: Гуле бежит по улице, впереди три таблички со словами.
// Сверху — слово по-русски, нужно перебежать на дорожку с сербским переводом.
// Свайп влево/вправо, нажатие на левую/правую часть экрана или стрелки.

const ROWS = 20;          // слов за забег
const HEARTS = 3;
const HIT_Y = 0.78;       // где ворота «встречаются» с Гуле (0 — горизонт, 1 — низ экрана); ниже — кнопки управления
const SPEED0 = 0.28;      // доля пути в секунду
const SPEED_MAX = 0.62;

/** Слова, которые человек уже встречал (есть в интервальном повторении) */
export function runnerPool(st, lessons) {
  const out = [];
  for (const l of lessons) {
    // слово считается пройденным, если его карточку показывали или шаг со словом пройден (в т.ч. тестом на уровень)
    const stepDone = new Set();
    for (const part of wordSplit(l).flat()) if (st.units?.[part.id]?.done) part.words.forEach((w) => stepDone.add(w.id));
    for (const w of l.vocab || []) {
    if (!w.id) continue;
    const key = keyWord(l, w);
    if (!st.srs?.[key]) continue;
    if (!st.seen?.[key] && !stepDone.has(w.id)) continue;
    const sr = w.sr.split(' / ')[0];
    const ru = w.ru.split(/[;(]/)[0].split(' / ')[0].trim();
    if (sr.length > 18 || !ru) continue;
    out.push({ key, sr, ru });
    }
  }
  return out;
}

function makeRow(pool, prev) {
  const cand = pool.filter((w) => w.key !== prev);
  const target = cand[Math.floor(Math.random() * cand.length)];
  const others = shuffle(pool.filter((w) => w.key !== target.key && w.ru !== target.ru && w.sr !== target.sr)).slice(0, 2);
  const words = shuffle([target, ...others]);
  return { target, words, answer: words.indexOf(target), y: 0, judged: null };
}

// перспектива: y (0..1) → экранная координата и масштаб
const persp = (y, H) => {
  const top = H * 0.24, bottom = H * 1.02;
  const t = y * y * 0.55 + y * 0.45; // ускоряется ближе к зрителю
  return { sy: top + (bottom - top) * t, s: 0.32 + 0.68 * t };
};

export default function Runner({ store, lessons, onClose }) {
  const pool = useMemo(() => runnerPool(store.state, lessons), []); // eslint-disable-line
  const best = store.state.games?.runner || 0;
  const [phase, setPhase] = useState('intro'); // intro | run | over
  const [lane, setLane] = useState(1);
  const [row, setRow] = useState(null);
  const [hearts, setHearts] = useState(HEARTS);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [n, setN] = useState(0);
  const [flash, setFlash] = useState(null); // 'ok' | 'bad'
  const [dist, setDist] = useState(0);
  const [size, setSize] = useState({ W: 390, H: 760 });
  const box = useRef(null);
  const st = useRef({});
  st.current = { lane, row, hearts, score, combo, n, phase };
  const speed = useRef(SPEED0);
  const prevKey = useRef(null);
  const mistakes = useRef([]);

  useEffect(() => {
    const r = () => box.current && setSize({ W: box.current.clientWidth, H: box.current.clientHeight });
    r(); window.addEventListener('resize', r); return () => window.removeEventListener('resize', r);
  }, []);

  const start = () => {
    speed.current = SPEED0; mistakes.current = [];
    setHearts(HEARTS); setScore(0); setCombo(0); setN(0); setLane(1);
    setRow(makeRow(pool)); setPhase('run');
  };

  const finish = useCallback((sc) => {
    setPhase('over');
    if (sc > (store.state.games?.runner || 0)) store.setGameBest('runner', sc);
    if (sc >= ROWS * 0.8) { sfx.done(); confetti(); }
  }, [store]);

  // игровой цикл
  useEffect(() => {
    if (phase !== 'run') return;
    let raf, last = performance.now(), gap = 0;
    const tick = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (document.hidden) { raf = requestAnimationFrame(tick); return; }
      setDist((d) => d + dt * speed.current);
      const s = st.current;
      if (!s.row) {
        gap -= dt;
        if (gap <= 0) {
          if (s.n >= ROWS || s.hearts <= 0) { finish(s.score); return; }
          setRow(makeRow(pool, prevKey.current));
        }
        raf = requestAnimationFrame(tick); return;
      }
      const y = s.row.y + dt * speed.current;
      if (!s.row.judged && y >= HIT_Y) {
        const ok = s.lane === s.row.answer;
        store.grade(s.row.target.key, ok);
        if (ok) {
          sfx.correct(s.combo + 1); speak(s.row.target.sr);
          setScore((v) => v + 1); setCombo((c) => c + 1);
          speed.current = Math.min(SPEED_MAX, speed.current * 1.045);
          if ((s.combo + 1) % 5 === 0) sfx.combo(s.combo + 1);
        } else {
          sfx.wrong(); speak(s.row.target.sr);
          mistakes.current.push(s.row.target);
          setHearts((h) => h - 1); setCombo(0);
          speed.current = Math.max(SPEED0, speed.current * 0.9);
        }
        setFlash(ok ? 'ok' : 'bad'); setTimeout(() => setFlash(null), 380);
        setN((v) => v + 1);
        setRow({ ...s.row, y, judged: ok ? 'ok' : 'bad' });
      } else if (y > 1.15) {
        prevKey.current = s.row.target.key;
        setRow(null); gap = 0.25;
      } else {
        setRow({ ...s.row, y });
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, pool, store, finish]);

  // управление
  const move = (d) => setLane((l) => { const v = Math.max(0, Math.min(2, l + d)); if (v !== l) sfx.tap(); return v; });
  useEffect(() => {
    const k = (e) => {
      if (e.key === 'ArrowLeft') move(-1);
      if (e.key === 'ArrowRight') move(1);
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, []); // eslint-disable-line
  const touch = useRef(null);
  const onDown = (e) => { touch.current = { x: e.clientX, y: e.clientY, t: Date.now() }; };
  const onUp = (e) => {
    if (phase !== 'run' || !touch.current) return;
    const dx = e.clientX - touch.current.x;
    if (Math.abs(dx) > 28) move(dx > 0 ? 1 : -1);
    touch.current = null;
  };

  const { W, H } = size;
  const laneX = (i, s) => W / 2 + (i - 1) * W * 0.32 * s;
  const gy = persp(HIT_Y, H);

  return (
    <div className="fixed inset-0 z-40 bg-[#1B2140] select-none touch-none overflow-hidden" role="dialog" aria-label="Игра «Бег по Кнез Михаиловој»">
      <div ref={box} className="absolute inset-0" onPointerDown={onDown} onPointerUp={onUp}>
        <Street W={W} H={H} dist={dist} />

        {/* арка-ворота поперёк улицы: три прохода, над каждым — слово */}
        {row && (() => {
          const { sy, s } = persp(row.y, H);
          const half = W * 0.48 * s;            // половина ширины дороги на этой глубине
          const lw = (half * 2) / 3;            // ширина одного прохода
          const gh = W * 0.62 * s;              // высота ворот
          const left = W / 2 - half;
          const post = Math.max(4, 12 * s);
          const z = Math.round(row.y * 100) + (row.y > HIT_Y ? 100 : 0);
          return (
            <div className="absolute left-0 top-0 pointer-events-none" style={{ transform: `translate(${left}px, ${sy - gh}px)`, width: half * 2, height: gh, zIndex: z }}>
              {/* столбы */}
              {[0, 1, 2, 3].map((k) => (
                <div key={k} className="absolute bottom-0 rounded-t-sm" style={{ left: k * lw - post / 2, width: post, height: gh, background: 'linear-gradient(90deg,#8C6B45,#A9845A 50%,#7A5C3A)' }} />
              ))}
              {/* перекладина с флажками */}
              <div className="absolute inset-x-0 top-0 rounded-md" style={{ height: Math.max(6, 16 * s), left: -post / 2, right: -post / 2, background: '#7A5C3A' }} />
              <svg className="absolute left-0" style={{ top: Math.max(6, 16 * s) - 1 }} width={half * 2} height={18 * s} viewBox={`0 0 ${half * 2} 18`} preserveAspectRatio="none">
                {Array.from({ length: 12 }, (_, k) => <path key={k} d={`M${(k * half * 2) / 12} 0h${(half * 2) / 12}l-${half / 12} 16z`} fill={['#C8553D', '#2F4FA0', '#FFFFFF'][k % 3]} className={row.judged === 'ok' ? 'anim-jelly' : ''} />)}
              </svg>
              {/* слова над проходами */}
              {row.words.map((w, i) => {
                const right = i === row.answer;
                const state = row.judged ? (right ? 'ok' : i === lane && row.judged === 'bad' ? 'bad' : 'dim') : null;
                const fs = Math.min(23, (W * 0.29 - 22) / (Math.max(...w.sr.split(' ').map((x) => x.length)) * 0.6));
                return (
                  <div key={i} className="absolute flex justify-center" style={{ left: i * lw + post / 2, width: lw - post, top: Math.max(6, 16 * s) + 16 * s }}>
                    <div style={{ width: W * 0.27, fontSize: fs, transform: `scale(${s})`, transformOrigin: '50% 0' }} className={cx('px-2 py-2.5 rounded-xl border-[3px] text-center font-extrabold leading-[1.15] shadow-[0_5px_0_rgba(0,0,0,.25)] transition-colors',
                      state === 'ok' ? 'bg-[#4E8A5B] border-[#3F7A4C] text-white' : state === 'bad' ? 'bg-[#C8553D] border-[#A8432F] text-white' : state === 'dim' ? 'bg-white/60 border-white/40 text-[#22263A]/60' : 'bg-white border-[#D8CDBA] text-[#22263A]')}>
                      <Sr text={w.sr} hl={false} />
                    </div>
                  </div>
                );
              })}
              {/* подсветка прохода после ответа */}
              {row.judged && <div className="absolute bottom-0" style={{ left: row.answer * lw + post / 2, width: lw - post, height: gh * 0.55, background: 'linear-gradient(0deg, rgba(78,138,91,.45), transparent)' }} />}
            </div>
          );
        })()}

        {/* Гуле */}
        <div className="absolute left-0 top-0 pointer-events-none transition-transform duration-150 ease-out" style={{ transform: `translate(${laneX(lane, gy.s)}px, ${gy.sy - 6}px) translate(-50%, -100%)`, zIndex: 95 }}>
          <div key={flash || 'run'}>
            <GooseBack size={Math.round(W * 0.24)} running={phase === 'run'} state={flash} />
          </div>
        </div>
        {flash === 'ok' && <div className="absolute pointer-events-none font-display text-[28px] font-black text-[#FFD27A] anim-floatup" style={{ left: laneX(lane, gy.s), top: gy.sy - W * 0.3, zIndex: 96 }}>+1</div>}
        {flash === 'bad' && <div className="absolute inset-0 pointer-events-none bg-[#C8553D]/25 z-[97]" />}
      </div>

      {/* верхняя панель */}
      <div className="absolute top-0 inset-x-0 z-[98] pt-[max(10px,env(safe-area-inset-top))] px-3 pointer-events-none">
        <div className="flex items-center gap-2">
          <button onClick={onClose} aria-label="Выйти" className="pointer-events-auto w-10 h-10 rounded-xl bg-white/10 text-white flex items-center justify-center"><X size={22} /></button>
          <div className="flex gap-1">{Array.from({ length: HEARTS }, (_, i) => <Heart key={i} size={22} className={i < hearts ? 'fill-[#FF6B6B] text-[#FF6B6B]' : 'text-white/25'} />)}</div>
          <div className="ml-auto flex items-center gap-2">
            {combo >= 3 && <span key={combo} className="anim-pop inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-[#C8553D] text-white text-[13px] font-extrabold"><Flame size={14} />{combo}</span>}
            <span className="h-8 px-3 rounded-lg bg-white/10 text-white font-display font-black text-[17px] tabular-nums flex items-center">{score}<span className="text-white/50 text-[13px] ml-1">/{ROWS}</span></span>
          </div>
        </div>
        {phase === 'run' && row && (
          <div key={row.target.key} className="mt-3 text-center anim-pop">
            <p className="text-[13px] font-bold text-white/60 uppercase tracking-wider">беги к слову</p>
            <p className="font-display font-black text-[30px] leading-tight text-white drop-shadow">{row.target.ru}</p>
          </div>
        )}
      </div>

      {/* управление: большие кнопки и точки дорожек */}
      {phase === 'run' && (
        <div className="absolute inset-x-0 z-[98] px-5 flex items-center justify-between" style={{ bottom: 'calc(env(safe-area-inset-bottom) + max(48px, 9vh))' }}>
          <button aria-label="Влево" onPointerDown={(e) => { e.stopPropagation(); move(-1); }} className="w-[80px] h-[80px] rounded-full bg-white/90 text-[#22263A] shadow-[0_6px_0_rgba(0,0,0,.25)] active:translate-y-1 active:shadow-[0_2px_0_rgba(0,0,0,.25)] flex items-center justify-center disabled:opacity-40" disabled={lane === 0}>
            <ChevronLeft size={44} strokeWidth={3.2} />
          </button>
          <div className="flex gap-2.5" aria-hidden>{[0, 1, 2].map((i) => <span key={i} className={cx('w-3.5 h-3.5 rounded-full transition-colors', i === lane ? 'bg-white' : 'bg-white/30')} />)}</div>
          <button aria-label="Вправо" onPointerDown={(e) => { e.stopPropagation(); move(1); }} className="w-[80px] h-[80px] rounded-full bg-white/90 text-[#22263A] shadow-[0_6px_0_rgba(0,0,0,.25)] active:translate-y-1 active:shadow-[0_2px_0_rgba(0,0,0,.25)] flex items-center justify-center disabled:opacity-40" disabled={lane === 2}>
            <ChevronRight size={44} strokeWidth={3.2} />
          </button>
        </div>
      )}

      {phase === 'intro' && (
        <Overlay>
          <Mascot mood="hello" size={110} />
          <h2 className="font-display text-[26px] font-black mt-2">Бег по Кнез Михаиловој</h2>
          <p className="text-[15.5px] text-white/75 mt-2 leading-snug">Сверху — слово по-русски. Пробеги через ворота с сербским переводом. Кнопки <b className="text-white">◀ ▶</b> внизу или свайп влево-вправо.</p>
          <p className="text-[14px] text-white/55 mt-2">{ROWS} слов · 3 жизни · с каждым ответом подряд — быстрее</p>
          {pool.length < 6
            ? <p className="mt-5 text-[15px] font-bold text-[#FFD27A]">Нужно хотя бы 6 знакомых слов — пройди пару шагов со словами на карте.</p>
            : <Button className="mt-6 h-14 w-full text-[18px]" onClick={start}><Play size={20} fill="currentColor" /> Побежали!</Button>}
          {best > 0 && <p className="text-[13.5px] text-white/55 mt-3">Рекорд: {best}</p>}
        </Overlay>
      )}

      {phase === 'over' && (
        <Overlay>
          <Mascot mood={score >= ROWS * 0.8 ? 'yay' : hearts <= 0 ? 'ajde' : 'happy'} size={110} />
          <h2 className="font-display text-[28px] font-black mt-2">{hearts <= 0 ? 'Финиш раньше времени' : score === ROWS ? 'Без единой ошибки!' : 'Финиш!'}</h2>
          <p className="font-display text-[48px] font-black leading-none mt-2 tabular-nums">{score}<span className="text-white/40 text-[24px]">/{ROWS}</span></p>
          <p className="text-[14px] text-white/60 mt-1">{score > best ? 'Новый рекорд!' : `Рекорд: ${Math.max(best, score)}`}</p>
          {mistakes.current.length > 0 && (
            <div className="mt-4 w-full text-left rounded-2xl bg-white/10 px-4 py-3">
              <p className="text-[13px] font-black text-white/60 uppercase tracking-wide mb-1">Запомни</p>
              {mistakes.current.slice(0, 5).map((w) => <p key={w.key} className="text-[15.5px]"><b><Sr text={w.sr} hl={false} /></b> <span className="text-white/60">— {w.ru}</span></p>)}
            </div>
          )}
          <div className="flex gap-2.5 w-full mt-5">
            <Button variant="line" className="flex-1 h-14" onClick={onClose}>Выйти</Button>
            <Button className="flex-1 h-14" onClick={start}><RotateCcw size={18} /> Ещё раз</Button>
          </div>
        </Overlay>
      )}
    </div>
  );
}

function Overlay({ children }) {
  return (
    <div className="absolute inset-0 z-[99] bg-[#1B2140]/80 backdrop-blur-sm flex items-center justify-center px-6">
      <div className="w-full max-w-sm flex flex-col items-center text-center text-white anim-pop">{children}</div>
    </div>
  );
}

/** Улица: небо, дома по бокам, брусчатка и разметка, которые «едут» навстречу */
function Street({ W, H, dist }) {
  const hor = H * 0.24;
  const topW = W * 0.34, botW = W * 1.25;
  const xs = (k, w) => W / 2 + k * w / 2;
  // объекты по краям: дома и фонари, повторяются с фазой
  const items = [];
  for (let i = 0; i < 7; i++) {
    const y = ((i / 7 + dist * 0.9) % 1);
    const { sy, s } = persp(y, H);
    const side = i % 2 ? 1 : -1;
    const x = W / 2 + side * (W * 0.62) * s;
    items.push({ y, sy, s, x, side, i });
  }
  const dash = (dist * 900) % 60;
  return (
    <svg width={W} height={H} className="absolute inset-0">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2B3A78" /><stop offset="1" stopColor="#F2A65A" /></linearGradient>
        <linearGradient id="road" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#B9A88C" /><stop offset="1" stopColor="#E8DCC4" /></linearGradient>
      </defs>
      <rect width={W} height={hor + 2} fill="url(#sky)" />
      {/* силуэт Калемегдана на горизонте */}
      <path d={`M0 ${hor}L${W * 0.08} ${hor - 14}L${W * 0.16} ${hor - 10}L${W * 0.2} ${hor - 26}L${W * 0.22} ${hor - 26}L${W * 0.24} ${hor - 12}L${W * 0.7} ${hor - 12}L${W * 0.72} ${hor - 34}L${W * 0.74} ${hor - 34}L${W * 0.76} ${hor - 14}L${W} ${hor - 8}L${W} ${hor}Z`} fill="#3B3360" opacity=".8" />
      <rect y={hor} width={W} height={H - hor} fill="#6E8F5A" />
      <path d={`M${xs(-1, topW)} ${hor}L${xs(1, topW)} ${hor}L${xs(1, botW)} ${H}L${xs(-1, botW)} ${H}Z`} fill="url(#road)" />
      {[-1 / 3, 1 / 3].map((k) => (
        <line key={k} x1={xs(k * 2, topW)} y1={hor} x2={xs(k * 2, botW)} y2={H} stroke="#FFFFFF" strokeOpacity=".75" strokeWidth="5" strokeDasharray="34 26" strokeDashoffset={-dash} />
      ))}
      {items.sort((a, b) => a.y - b.y).map((o) => (
        <g key={o.i} transform={`translate(${o.x} ${o.sy}) scale(${o.s})`}>
          {o.i % 3 === 0
            ? <g><rect x={-3} y={-120} width={6} height={120} fill="#3B3360" /><circle cx={0} cy={-124} r={9} fill="#FFD27A" /></g>
            : <g>
                <rect x={o.side > 0 ? -10 : -80} y={-150} width={90} height={150} fill={['#E9C9A0', '#D9A58A', '#C9D6E0', '#EADBB8'][o.i % 4]} stroke="#7A6A55" strokeWidth="3" />
                {[0, 1, 2].map((r) => [0, 1].map((c) => <rect key={`${r}${c}`} x={(o.side > 0 ? -10 : -80) + 14 + c * 36} y={-136 + r * 44} width={22} height={28} fill="#5B7FA8" />))}
              </g>}
        </g>
      ))}
    </svg>
  );
}
