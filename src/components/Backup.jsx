import React, { useEffect, useRef, useState } from 'react';
import { Download, Upload, Copy, Check, X } from 'lucide-react';
import { dayKey } from '../lib/srs.js';
import { cx } from './ui.jsx';

// Резервная копия прогресса: файл или текст. Нужна, чтобы перенести прогресс
// на другое устройство или в установленное приложение (у каждого адреса своё хранилище).
/** Скачать файл с прогрессом; true — если получилось */
export function downloadBackup(store) {
  try {
    const data = JSON.stringify({ app: 'srpski', v: 2, exported: new Date().toISOString(), state: store.state });
    const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: `srpski-progress-${dayKey()}.json` });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    store.markBackup();
    return true;
  } catch { return false; }
}

/** Пора ли напомнить о копии: есть прогресс, копии не было неделю, напоминание не отложено */
export function backupDue(st) {
  const done = Object.values(st.units || {}).filter((u) => u.done).length;
  if (done < 3) return false;
  if (st.backupSnooze > Date.now()) return false;
  return !st.backupAt || Date.now() - st.backupAt > 7 * 864e5;
}

export default function Backup({ store, bare }) {
  const [persisted, setPersisted] = useState(null);
  useEffect(() => { navigator.storage?.persisted?.().then(setPersisted).catch(() => {}); }, []);
  const [mode, setMode] = useState(null); // 'export' | 'import'
  const [copied, setCopied] = useState(false);
  const [text, setText] = useState('');
  const [msg, setMsg] = useState(null);
  const fileRef = useRef(null);
  const dump = () => JSON.stringify({ app: 'srpski', v: 2, exported: new Date().toISOString(), state: store.state });

  const download = () => { if (!downloadBackup(store)) setMsg({ ok: false, t: 'Не удалось скачать файл — скопируйте текст ниже.' }); };
  const copy = async () => {
    try { await navigator.clipboard.writeText(dump()); store.markBackup(); setCopied(true); setTimeout(() => setCopied(false), 2000); }
    catch { setMsg({ ok: false, t: 'Браузер не дал скопировать — выделите текст в поле вручную.' }); }
  };
  const apply = (raw) => {
    try {
      const ok = store.replaceState(JSON.parse(raw));
      setMsg(ok ? { ok: true, t: 'Готово! Прогресс восстановлен.' } : { ok: false, t: 'Это не похоже на копию прогресса.' });
      if (ok) { setText(''); setMode(null); }
    } catch { setMsg({ ok: false, t: 'Не получилось прочитать — проверьте, что текст скопирован целиком.' }); }
  };
  const onFile = (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    const r = new FileReader(); r.onload = () => apply(String(r.result)); r.readAsText(f);
    e.target.value = '';
  };

  return (
    <div className={bare ? '' : 'rounded-3xl chunk bg-card p-5 mb-4'}>
      {!bare && <h2 className="text-[20px] font-black">Резервная копия</h2>}
      <p className="text-[14px] text-muted font-semibold mt-0.5">Прогресс хранится только на этом устройстве.</p>
      <p className="text-[13px] text-muted mt-1">
        {store.state.backupAt ? `Последняя копия: ${new Date(store.state.backupAt).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })}.` : 'Копию ещё не сохраняли.'}
        {persisted === true && ' Браузер не удалит данные сам при нехватке места.'}
      </p>
      <div className="grid grid-cols-2 gap-2 mt-3">
        <button onClick={() => { setMode(mode === 'export' ? null : 'export'); setMsg(null); }} className={cx('h-12 rounded-2xl border-2 border-b-4 font-extrabold text-[15px] flex items-center justify-center gap-2', mode === 'export' ? 'border-accent text-accent-ink bg-accent-soft' : 'border-line')}>
          <Download size={18} strokeWidth={2.6} /> Экспорт
        </button>
        <button onClick={() => { setMode(mode === 'import' ? null : 'import'); setMsg(null); }} className={cx('h-12 rounded-2xl border-2 border-b-4 font-extrabold text-[15px] flex items-center justify-center gap-2', mode === 'import' ? 'border-accent text-accent-ink bg-accent-soft' : 'border-line')}>
          <Upload size={18} strokeWidth={2.6} /> Импорт
        </button>
      </div>

      {mode === 'export' && (
        <div className="mt-3 space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <button onClick={download} className="h-11 rounded-xl bg-accent text-white font-extrabold text-[14.5px] flex items-center justify-center gap-2"><Download size={16} /> Файл</button>
            <button onClick={copy} className="h-11 rounded-xl bg-accent-soft text-accent-ink font-extrabold text-[14.5px] flex items-center justify-center gap-2">{copied ? <><Check size={16} /> Скопировано</> : <><Copy size={16} /> Текст</>}</button>
          </div>
          <textarea readOnly value={dump()} onFocus={(e) => e.target.select()} aria-label="Текст копии" className="w-full h-20 rounded-xl border-2 border-line p-2 text-[11px] font-mono text-muted" />
        </div>
      )}

      {mode === 'import' && (
        <div className="mt-3 space-y-2">
          <p className="text-[13.5px] font-bold text-warn-ink">Текущий прогресс на этом устройстве заменится копией.</p>
          <input ref={fileRef} type="file" accept="application/json,.json,.txt" onChange={onFile} className="hidden" />
          <button onClick={() => fileRef.current?.click()} className="w-full h-11 rounded-xl bg-accent text-white font-extrabold text-[14.5px] flex items-center justify-center gap-2"><Upload size={16} /> Выбрать файл</button>
          <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="…или вставьте текст копии сюда" aria-label="Вставить копию" className="w-full h-20 rounded-xl border-2 border-line p-2 text-[12px] font-mono" />
          <button disabled={!text.trim()} onClick={() => apply(text)} className="w-full h-11 rounded-xl bg-ok text-white font-extrabold text-[14.5px] disabled:opacity-40">Восстановить из текста</button>
        </div>
      )}

      {msg && (
        <p className={cx('mt-2 text-[13.5px] font-bold flex items-center gap-1.5', msg.ok ? 'text-ok-ink' : 'text-err-ink')}>
          {msg.ok ? <Check size={16} /> : <X size={16} />} {msg.t}
        </p>
      )}
    </div>
  );
}
