import React, { useState } from 'react';
import { Flag, Check, ShieldCheck } from 'lucide-react';
import { Sheet, Button, cx } from './ui.jsx';
import Mascot from './Mascot.jsx';
import { sendReport, deviceInfo } from '../lib/report.js';

const KINDS = [
  ['translation', 'Неверный перевод'],
  ['accepted', 'Мой ответ верный, но не засчитан'],
  ['typo', 'Опечатка'],
  ['audio', 'Проблема со звуком'],
  ['other', 'Другое'],
];

/** Текстовая ссылка «Сообщить об ошибке» */
export function ReportLink({ onClick, className }) {
  return (
    <button type="button" onClick={onClick} className={cx('inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-muted hover:text-ink py-2', className)}>
      <Flag size={14} strokeWidth={2.4} /> Сообщить об ошибке
    </button>
  );
}

/** Окно сообщения. ctx — что известно о месте ошибки: where, unit, taskType, prompt, correct, answer */
export function ReportSheet({ ctx = {}, store, onClose, title = 'Сообщить об ошибке', kinds = true }) {
  const [kind, setKind] = useState(kinds ? null : 'other');
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  const [state, setState] = useState('edit'); // edit | sending | sent | queued | limit

  const send = async () => {
    if (!kind && !text.trim()) { setErr('Выбери, что не так, или напиши пару слов'); return; }
    setState('sending');
    const res = await sendReport({
      kind: kind || 'other',
      comment: text.trim(),
      ctx: { ...ctx, script: store?.state?.script, version: typeof __BUILD__ !== 'undefined' ? __BUILD__ : '?', ua: deviceInfo() },
    });
    setState(res);
  };

  if (state !== 'edit' && state !== 'sending') {
    return (
      <Sheet title={title} onClose={onClose}>
        <div className="flex flex-col items-center text-center py-2">
          <Mascot mood={state === 'sent' ? 'yay' : 'think'} size={84} />
          <p className="font-display text-[20px] font-extrabold mt-2">{state === 'sent' ? 'Спасибо!' : state === 'queued' ? 'Отправим позже' : 'Слишком много сообщений'}</p>
          <p className="text-[15px] text-muted mt-1 max-w-[300px]">
            {state === 'sent' ? 'Гуле передал сообщение автору. Исправим в ближайшем обновлении.'
              : state === 'queued' ? 'Сейчас нет связи — сообщение сохранено и уйдёт, когда появится интернет.'
              : 'Подожди несколько минут и попробуй ещё раз.'}
          </p>
          <Button className="w-full h-12 mt-5" onClick={onClose}>{state === 'sent' ? <><Check size={18} strokeWidth={3} /> Готово</> : 'Понятно'}</Button>
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet title={title} onClose={onClose}>
      {kinds && (
        <div className="flex flex-wrap gap-2 mb-4">
          {KINDS.map(([k, l]) => (
            <button key={k} type="button" onClick={() => { setKind(k); setErr(''); }}
              className={cx('px-3 py-2 rounded-xl border-[1.5px] text-[14px] font-semibold transition', kind === k ? 'border-accent bg-accent-soft text-accent-ink' : 'border-line bg-card text-ink/80')}>
              {l}
            </button>
          ))}
        </div>
      )}
      <textarea
        value={text} onChange={(e) => { setText(e.target.value); setErr(''); }} rows={3} maxLength={1500}
        placeholder={kinds ? 'Что не так? Пара слов поможет исправить быстрее' : 'Идея, пожелание или что-то не работает'}
        className="w-full rounded-2xl border-[1.5px] border-line bg-card px-3.5 py-3 text-[15.5px] leading-snug resize-none focus:outline-none focus:border-accent"
      />
      {err && <p className="text-[13.5px] font-semibold text-err-ink mt-1.5">{err}</p>}
      <p className="text-[12.5px] text-muted mt-2 flex items-start gap-1.5"><ShieldCheck size={14} className="mt-0.5 shrink-0" /> {kinds ? 'К сообщению приложим текст задания — больше ничего.' : 'Сообщение придёт автору приложения.'}</p>
      <Button className="w-full h-12 mt-4" onClick={send} disabled={state === 'sending'}>{state === 'sending' ? 'Отправляем…' : 'Отправить'}</Button>
    </Sheet>
  );
}
