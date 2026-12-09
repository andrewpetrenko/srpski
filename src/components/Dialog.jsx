import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Play, Square, Languages } from 'lucide-react';
import { Sr, SpeakBtn, Card, cx, Button } from './ui.jsx';
import { speakQueue } from '../lib/speech.js';

export default function Dialog({ lesson }) {
  const [id, setId] = useState(lesson.dialogs[0]?.id);
  const d = lesson.dialogs.find((x) => x.id === id) || lesson.dialogs[0];
  if (!d) return <p className="text-[15px] text-muted">В этом уроке нет диалогов.</p>;
  return (
    <div>
      <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 pb-1 mb-4">
        {lesson.dialogs.map((x) => (
          <button
            key={x.id}
            onClick={() => setId(x.id)}
            className={cx('shrink-0 h-9 px-3.5 rounded-full text-sm font-medium border transition-colors',
              x.id === id ? 'bg-accent text-white border-accent' : 'bg-card border-line text-ink hover:border-faint')}
          >
            <Sr text={x.title} latin={x.forceLatin} />
          </button>
        ))}
      </div>
      <DialogLines key={d.id} d={d} />
    </div>
  );
}

export function DialogLines({ d }) {
  const [shown, setShown] = useState({});
  const [all, setAll] = useState(false);
  const [playing, setPlaying] = useState(-1);
  const stopRef = useRef(null);

  useEffect(() => () => stopRef.current?.(), []);

  const lines = d.lines;
  const sides = useMemo(() => {
    const order = [];
    for (const l of lines) if (l.s && !order.includes(l.s)) order.push(l.s);
    return Object.fromEntries(order.map((s, i) => [s, i % 2 === 0 ? 'left' : 'right']));
  }, [lines]);

  function stop() { stopRef.current?.(); stopRef.current = null; }
  function play() {
    if (playing >= 0) return stop();
    const idx = lines.map((l, i) => (l.sr ? i : -1)).filter((i) => i >= 0);
    stopRef.current = speakQueue(idx.map((i) => lines[i].sr), (k) => setPlaying(k < 0 ? -1 : idx[k]));
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-[22px] font-semibold leading-tight"><Sr text={d.title} latin={d.forceLatin} /></h2>
          <p className="text-muted text-[15px]">{d.titleRu}{d.forceLatin && <span className="ml-2 text-[12px] font-medium px-2 py-0.5 rounded-full bg-accent-soft text-accent-ink align-middle">как в чате — латиницей</span>}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="line" className="h-9 px-3 text-sm" onClick={() => setAll(!all)}>
            <Languages size={16} /> {all ? 'Скрыть перевод' : 'Весь перевод'}
          </Button>
          <Button variant={playing >= 0 ? 'primary' : 'soft'} className="h-9 px-3 text-sm" onClick={play}>
            {playing >= 0 ? <><Square size={14} /> Стоп</> : <><Play size={14} /> Слушать</>}
          </Button>
        </div>
      </div>

      <p className="text-sm text-faint mb-3">Нажмите на реплику, чтобы увидеть перевод.</p>

      <div className="space-y-3">
        {lines.map((l, i) => {
          if (l.divider) return <div key={i} className="flex justify-center py-1 text-faint tracking-[0.4em]">···</div>;
          const open = all || shown[i];
          const toggle = () => setShown((s) => ({ ...s, [i]: !s[i] }));
          if (!l.s) {
            return (
              <div key={i} onClick={toggle} className={cx('flex gap-2 cursor-pointer rounded-xl px-1 py-1', playing === i && 'bg-accent-soft')}>
                <div className="flex-1">
                  <Sr text={l.sr} latin={d.forceLatin} className="text-[17px] leading-relaxed" />
                  {open && <p className="text-[15px] text-muted mt-1">{l.ru}</p>}
                </div>
                <SpeakBtn text={l.sr} size={16} className="w-8 h-8" />
              </div>
            );
          }
          const right = sides[l.s] === 'right';
          return (
            <div key={i} className={cx('flex', right ? 'justify-end' : 'justify-start')}>
              <div className={cx('max-w-[88%] sm:max-w-[78%]', right && 'text-right')}>
                <div className={cx('text-[12px] font-semibold text-faint mb-1 px-1')}><Sr text={l.s} latin={d.forceLatin} /></div>
                <div
                  role="button"
                  tabIndex={0}
                  onClick={toggle}
                  onKeyDown={(e) => e.key === 'Enter' && toggle()}
                  className={cx('inline-flex items-start gap-1 text-left rounded-2xl pl-4 pr-1.5 py-2 cursor-pointer transition-colors',
                    right ? 'bg-accent-soft rounded-tr-md' : 'bg-card border border-line/70 shadow-card rounded-tl-md',
                    playing === i && 'ring-2 ring-accent')}
                >
                  <div className="py-1">
                    <Sr text={l.sr} latin={d.forceLatin} className="text-[17px] leading-snug" />
                    {open && <p className="text-[14.5px] text-muted mt-1.5 leading-snug">{l.ru}</p>}
                  </div>
                  <SpeakBtn text={l.sr} size={16} className="w-8 h-8" />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
