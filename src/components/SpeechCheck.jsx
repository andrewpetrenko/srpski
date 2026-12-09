import React, { useEffect, useRef, useState } from 'react';
import { Mic } from 'lucide-react';
import { Sr, cx } from './ui.jsx';
import { listen, compareSpeech, LISTEN_ERRORS } from '../lib/listen.js';
import { toLatin } from '../lib/translit.js';
import { useScript } from './ui.jsx';

/** Состояние проверки произношения: idle → rec → done | error */
export function useSpeechCheck(target, pass = 0.7) {
  const [state, setState] = useState('idle');
  const [partial, setPartial] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const stopRef = useRef(null);
  useEffect(() => () => stopRef.current?.(), []);
  const start = () => {
    window.speechSynthesis?.cancel();
    setState('rec'); setPartial(''); setResult(null); setError(null);
    stopRef.current = listen({
      onPartial: setPartial,
      onDone: (alts) => { const r = compareSpeech(target, alts, pass); setResult(r); setState('done'); },
      onError: (code) => { setError(code); setState('error'); },
    });
  };
  const stop = () => stopRef.current?.();
  const reset = () => { stop(); setState('idle'); setResult(null); setError(null); setPartial(''); };
  return { state, partial, result, error, start, stop, reset };
}

/** Кнопка микрофона и результат: какие слова распознаны */
export function SpeechPanel({ sc, forceLatin, compact, idleText }) {
  const script = useScript();
  const show = (t) => (forceLatin || script === 'lat' ? toLatin(t) : t);
  return (
    <div className="mt-4 group-data-[compact]:mt-2 flex flex-col items-center text-center">
      <button type="button" onClick={sc.state === 'rec' ? sc.stop : sc.start} aria-label={sc.state === 'rec' ? 'Остановить запись' : 'Сказать фразу'}
        className={cx('relative w-20 h-20 group-data-[compact]:w-16 group-data-[compact]:h-16 rounded-full flex items-center justify-center text-white transition-colors',
          sc.state === 'rec' ? 'bg-err' : 'bg-accent btn3d [--sh:#1E4FA8]')}>
        {sc.state === 'rec' && <span className="absolute inset-0 rounded-full bg-err/40 animate-ping" aria-hidden="true" />}
        <Mic size={compact ? 28 : 34} strokeWidth={2.4} className="relative" />
      </button>
      <p className="mt-2 text-[13.5px] font-bold text-muted min-h-[20px]">
        {sc.state === 'idle' && (idleText || 'Нажми и скажи фразу')}
        {sc.state === 'rec' && (sc.partial ? show(sc.partial) : 'Слушаю…')}
        {sc.state === 'error' && <span className="text-err-ink">{LISTEN_ERRORS[sc.error] || LISTEN_ERRORS.error}</span>}
        {sc.state === 'done' && (sc.result.ok ? <span className="text-ok-ink">Похоже! Нажми ещё раз, чтобы повторить</span> : 'Нажми, чтобы попробовать ещё раз')}
      </p>
      {sc.state === 'done' && (
        <div className={cx('mt-3 w-full rounded-2xl px-4 py-3 text-left anim-pop', sc.result.ok ? 'bg-ok-soft' : 'bg-warn-soft')}>
          <p className="text-[17px] font-black leading-snug">
            {sc.result.words.map((w, i) => (w.word >= 0
              ? <span key={i} className={w.hit ? 'text-ok-ink' : 'text-err-ink underline decoration-2 decoration-dotted underline-offset-4'}>{show(w.text)}</span>
              : <span key={i}>{w.text}</span>))}
          </p>
          <p className="text-[13px] text-muted mt-1">Я услышал: «{show(sc.result.heard) || '…'}»</p>
        </div>
      )}
    </div>
  );
}

/** Отдельная проверка микрофона (для профиля) */
export function MicTest() {
  const phrase = 'Добар дан, како сте?';
  const sc = useSpeechCheck(phrase);
  return (
    <div>
      <p className="text-[14.5px] text-muted">Скажи фразу — посмотрим, что распознает телефон.</p>
      <p className="text-[22px] font-black mt-3 text-center"><Sr text={phrase} /></p>
      <SpeechPanel sc={sc} />
    </div>
  );
}
