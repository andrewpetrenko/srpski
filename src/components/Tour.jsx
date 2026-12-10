import React, { useEffect, useLayoutEffect, useState } from 'react';
import Mascot from './Mascot.jsx';
import { Sr, cx } from './ui.jsx';

// Тур гуся при первом запуске: подсвечивает зону на главной и объясняет её
const STEPS = [
  { sel: '[data-tour="today"]', head: 'Здраво! Я Гуле.', text: 'Здесь всегда одна кнопка — следующий шаг. Нажми на меня — слово дня.' },
  { sel: '[data-tour="place"]', head: 'Это твой город', text: 'Одно место — один урок. Идём сверху вниз, экзамен открывает новый район.' },
  { sel: '[data-tour="stats"]', noScroll: true, head: 'Чевапы и дни подряд', text: 'Нажми — увидишь подробности.' },
];

export default function Tour({ onDone }) {
  const [i, setI] = useState(0);
  const [rect, setRect] = useState(null);
  const step = STEPS[i];

  useLayoutEffect(() => {
    const el = document.querySelector(step.sel);
    if (!el) { setRect(null); return undefined; }
    if (!step.noScroll) el.scrollIntoView({ block: 'center', behavior: 'instant' });
    const measure = () => { const r = el.getBoundingClientRect(); setRect({ x: r.left, y: r.top, w: r.width, h: r.height }); };
    measure();
    const t = setTimeout(measure, 120);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => { clearTimeout(t); window.removeEventListener('resize', measure); window.removeEventListener('scroll', measure, true); };
  }, [i]); // eslint-disable-line

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onDone(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onDone]);

  const vh = window.innerHeight;
  const pad = 6;
  // пузырь — под подсвеченной зоной, если там хватает места, иначе над ней
  const below = rect ? rect.y + rect.h + 230 < vh || rect.y < 240 : true;
  const top = rect ? (below ? Math.min(rect.y + rect.h + 14, vh - 230) : Math.max(12, rect.y - 230)) : vh / 3;
  const last = i === STEPS.length - 1;
  const next = () => (last ? onDone() : setI(i + 1));

  return (
    <div className="fixed inset-0 z-[80]" role="dialog" aria-modal="true" aria-label={`Знакомство, шаг ${i + 1} из ${STEPS.length}`}>
      {rect ? (
        <div className="absolute rounded-3xl pointer-events-none transition-all duration-300"
          style={{ left: rect.x - pad, top: rect.y - pad, width: rect.w + pad * 2, height: rect.h + pad * 2, boxShadow: '0 0 0 3px #E0A526, 0 0 0 4000px rgba(16,18,32,.74)' }} />
      ) : <div className="absolute inset-0 bg-[rgba(16,18,32,.74)]" />}
      <div className="absolute inset-x-0 flex justify-center px-4" style={{ top }}>
        <div className="w-full max-w-[460px] flex items-end gap-1.5">
          <Mascot mood={i === 0 ? 'hello' : i === 1 ? 'think' : 'happy'} size={72} className="shrink-0" />
          <div className="flex-1 bg-card rounded-[20px] rounded-bl-md p-3.5 mb-2 flex flex-col gap-2 shadow-pop">
            <p className="font-display text-[15px] font-bold leading-snug">{step.head}</p>
            <p className="text-[13.5px] leading-snug text-ink/80">{step.text}</p>
            <div className="flex items-center justify-between gap-2 mt-0.5">
              <div className="flex gap-1" aria-hidden>{STEPS.map((_, k) => <span key={k} className={cx('h-[7px] rounded-full', k === i ? 'w-[18px] bg-accent' : 'w-[7px] bg-line2')} />)}</div>
              <div className="flex gap-1.5">
                {!last && <button onClick={onDone} className="h-11 px-3 rounded-xl text-[13.5px] font-bold text-muted">Пропустить</button>}
                <button onClick={next} className="h-11 px-4 rounded-xl bg-accent text-white text-[14px] font-bold">{last ? 'Начать!' : 'Дальше'}</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
