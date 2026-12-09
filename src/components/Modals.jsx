import React, { useEffect, useState } from 'react';
import { X, Copy } from 'lucide-react';
import { Button, cx } from './ui.jsx';
import { lessonTemplate } from '../data/lessonTemplate.js';

function Modal({ title, onClose, children }) {
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-ink/30 p-0 sm:p-6" onClick={onClose}>
      <div className="bg-card w-full sm:max-w-2xl max-h-[88vh] flex flex-col rounded-t-2xl sm:rounded-2xl shadow-xl" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={title}>
        <div className="flex items-center justify-between px-5 h-14 border-b border-line shrink-0">
          <h2 className="font-semibold text-[17px]">{title}</h2>
          <button onClick={onClose} className="w-9 h-9 rounded-full hover:bg-ink/[.05] flex items-center justify-center" aria-label="Закрыть"><X size={18} /></button>
        </div>
        <div className="p-5 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

function validateLesson(o) {
  const errs = [];
  if (!o || typeof o !== 'object') return ['Ожидается объект урока.'];
  if (!o.id || typeof o.id !== 'string' || !/^l\w+$/.test(o.id)) errs.push('id — строка вида "l3".');
  if (typeof o.number !== 'number') errs.push('number — номер урока (число).');
  if (!o.title) errs.push('title — название урока.');
  for (const k of ['vocab', 'dialogs', 'grammar', 'practice']) if (!Array.isArray(o[k])) errs.push(`${k} — массив.`);
  if (Array.isArray(o.dialogs) && !o.dialogs.length) errs.push('dialogs — нужен хотя бы один диалог.');
  if (Array.isArray(o.practice)) o.practice.forEach((p, i) => {
    if (!['fill', 'translate', 'transform', 'latin', 'error', 'cyrillic'].includes(p.kind)) errs.push(`practice[${i}].kind — fill | translate | transform | latin | error | cyrillic.`);
    if (!Array.isArray(p.items) || !p.items.length) errs.push(`practice[${i}].items — непустой массив.`);
    else p.items.forEach((it, j) => { if (!it.id || !Array.isArray(it.answers) || !it.answers.length) errs.push(`practice[${i}].items[${j}] — нужны id и answers.`); });
  });
  if (o.practice && !o.practice.length) errs.push('practice — нужен хотя бы один раздел.');
  return errs;
}

export function ImportModal({ onClose, store }) {
  const [text, setText] = useState('');
  const [msg, setMsg] = useState(null);
  const submit = (raw) => {
    try {
      const data = JSON.parse(raw);
      const list = Array.isArray(data) ? data : [data];
      for (const l of list) {
        const errs = validateLesson(l);
        if (errs.length) { setMsg({ err: true, text: `Урок ${l?.number ?? '?'}: ${errs.join(' ')}` }); return; }
      }
      list.forEach(store.importLesson);
      setMsg({ err: false, text: `Загружено уроков: ${list.length}. Они появились в списке.` });
      setText('');
    } catch (e) {
      setMsg({ err: true, text: 'Не удалось прочитать JSON: ' + e.message });
    }
  };
  return (
    <Modal title="Загрузить урок" onClose={onClose}>
      <p className="text-[14.5px] text-muted mb-3">Вставьте JSON урока (или массив уроков) либо выберите файл. Формат — кнопка «Формат» на главной.</p>
      <input type="file" accept=".json,application/json" className="block text-sm mb-3"
        onChange={async (e) => { const f = e.target.files?.[0]; if (f) submit(await f.text()); }} />
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={10} spellCheck={false}
        className="w-full rounded-xl border border-line p-3 font-mono text-[13px] outline-none focus:border-accent" placeholder='{"id": "l3", "number": 3, ...}' />
      {msg && <p className={cx('mt-2 text-[14px]', msg.err ? 'text-err' : 'text-ok')}>{msg.text}</p>}
      <div className="flex justify-between items-center mt-3 gap-2">
        <div className="text-[13px] text-muted">
          {store.state.imported.length > 0 && <>Загружено: {store.state.imported.map((l) => (
            <button key={l.id} className="ml-1 underline decoration-dotted hover:text-err" title="Удалить" onClick={() => store.removeImported(l.id)}>№{l.number} ✕</button>
          ))}</>}
        </div>
        <Button onClick={() => submit(text)} disabled={!text.trim()}>Загрузить</Button>
      </div>
    </Modal>
  );
}

export function FormatModal({ onClose }) {
  const json = JSON.stringify(lessonTemplate, null, 2);
  const [copied, setCopied] = useState(false);
  return (
    <Modal title="Формат урока (JSON)" onClose={onClose}>
      <ul className="text-[14.5px] text-ink/80 space-y-1.5 mb-4 list-disc pl-5">
        <li>Сербский текст — кириллицей; латиница строится автоматически.</li>
        <li>В русских полях сербские вставки — в <code className="bg-paper px-1 rounded">{'{скобках}'}</code>, окончание выделяется <code className="bg-paper px-1 rounded">{'{књиг[а]}'}</code>.</li>
        <li><code className="bg-paper px-1 rounded">answers</code> — все допустимые варианты; регистр, пробелы и знаки препинания не учитываются.</li>
        <li>Типы упражнений: <code className="bg-paper px-1 rounded">fill</code> (пропуск ___), <code className="bg-paper px-1 rounded">translate</code> (с русского), <code className="bg-paper px-1 rounded">transform</code>, <code className="bg-paper px-1 rounded">latin</code>.</li>
      </ul>
      <div className="relative">
        <Button variant="line" className="absolute top-2 right-2 h-8 px-2.5 text-[13px]"
          onClick={async () => { try { await navigator.clipboard.writeText(json); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* */ } }}>
          <Copy size={14} /> {copied ? 'Скопировано' : 'Копировать'}
        </Button>
        <pre className="bg-paper rounded-xl p-4 text-[12.5px] leading-relaxed overflow-x-auto max-h-[50vh]">{json}</pre>
      </div>
    </Modal>
  );
}

export function ResetButton({ onReset }) {
  const [ask, setAsk] = useState(false);
  if (!ask) return <button className="text-[13px] text-faint hover:text-err" onClick={() => setAsk(true)}>Сбросить прогресс</button>;
  return (
    <span className="text-[13px] text-muted">
      Сбросить прогресс и ошибки?
      <button className="ml-2 text-err font-medium" onClick={() => { onReset(); setAsk(false); }}>Да</button>
      <button className="ml-2" onClick={() => setAsk(false)}>Нет</button>
    </span>
  );
}
