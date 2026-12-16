import React, { createContext, useContext, useEffect, useRef } from 'react';
import { Volume2, X, ChevronRight } from 'lucide-react';
import { toLatin, latinOf } from '../lib/translit.js';
import { haptic } from '../lib/haptics.js';
import { speak } from '../lib/speech.js';

export const ScriptCtx = createContext({ script: 'cyr' });
export const useScript = () => useContext(ScriptCtx).script;

export const cx = (...a) => a.filter(Boolean).join(' ');

/** Сербский текст в текущем письме. [[...]] — иностранная вставка курсивом; [..] — подсветка окончания. */
export function Sr({ text, latin, className, hl = true }) {
  const script = useScript();
  const lat = latin || script === 'lat';
  const conv = (t) => (lat ? toLatin(t) : t);
  const parts = [];
  const re = /\[\[(.+?)\]\]|\[(.+?)\]/g;
  let last = 0, m, k = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) parts.push(conv(text.slice(last, m.index)));
    if (m[1]) parts.push(<i key={k++} className="text-muted">{m[1]}</i>);
    else parts.push(<span key={k++} className={hl ? 'hl' : ''}>{conv(m[2])}</span>);
    last = re.lastIndex;
  }
  if (last < text.length) parts.push(conv(text.slice(last)));
  return <span lang="sr" className={className}>{parts}</span>;
}

/** Русский текст со вставками {сербского} и {!как есть} */
export function Rich({ text, className, latin }) {
  if (!text) return null;
  const out = [];
  const re = /\{(.+?)\}/g;
  let last = 0, m, k = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const inner = m[1];
    if (inner.startsWith('!')) out.push(<span key={k++} lang="sr" className="font-medium">{inner.slice(1)}</span>);
    else out.push(<Sr key={k++} text={inner} latin={latin} className="font-medium text-ink" />);
    last = re.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return <span className={className}>{out}</span>;
}

export function SpeakBtn({ text, className, size = 18, label = 'Озвучить' }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={(e) => { e.stopPropagation(); speak(text); }}
      className={cx('inline-flex items-center justify-center rounded-full text-accent-ink bg-accent-soft hover:brightness-95 active:scale-95 transition w-9 h-9 shrink-0', className)}
    >
      <Volume2 size={size} strokeWidth={2.4} />
    </button>
  );
}

const BTN = {
  primary: 'btn3d bg-accent text-white [--sh:#1E4FA8] disabled:bg-line2 disabled:text-white',
  ok: 'btn3d bg-ok text-white [--sh:#2F6B3D]',
  warn: 'btn3d bg-warn text-white [--sh:#9A6A12]',
  err: 'btn3d bg-err text-white [--sh:#9E3F2B]',
  gold: 'btn3d bg-gold text-ink [--sh:#B9831A]',
  soft: 'btn3d bg-accent-soft text-accent-ink [--sh:rgb(var(--accent-soft-sh))]',
  ghost: 'text-muted hover:text-ink hover:bg-ink/[.04]',
  line: 'btn3d bg-card text-ink border-2 border-line [--sh:rgb(var(--line))] hover:bg-paper',
};

// Лёгкая вибрация — только на основные (цветные) кнопки: «Проверить», «Дальше», «Начать»…
const MAIN = new Set(['primary', 'ok', 'warn', 'gold']);

export function Button({ children, variant = 'primary', className, onPointerDown, ...p }) {
  const down = (e) => { if (MAIN.has(variant) && !p.disabled) haptic.tap(); onPointerDown?.(e); };
  return (
    <button type="button" onPointerDown={down} className={cx('inline-flex items-center justify-center gap-2 rounded-2xl px-5 h-12 font-display text-[17px] font-extrabold tracking-[.005em] select-none', BTN[variant], className)} {...p}>
      {children}
    </button>
  );
}

export function Segmented({ value, onChange, options, className, size = 'md' }) {
  return (
    <div className={cx('inline-flex p-1 rounded-2xl bg-ink/[.06]', className)} role="tablist">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cx(
            'rounded-xl font-extrabold transition-all whitespace-nowrap',
            size === 'sm' ? 'px-2.5 h-7 text-[13px]' : 'px-3.5 h-9 text-[14px]',
            value === o.value ? 'bg-card text-ink shadow-[0_2px_0_rgba(31,27,61,.12)]' : 'text-muted hover:text-ink',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export const Card = ({ className, children, ...p }) => (
  <div className={cx('bg-card rounded-3xl chunk', className)} {...p}>{children}</div>
);

/** Кириллическая буква в текущем письме (для посимвольной подсветки) */
export function letter(ch, lat) {
  if (!lat) return ch;
  const l = latinOf(ch);
  return ch !== ch.toLowerCase() ? l[0].toUpperCase() + l.slice(1) : l;
}

const CYR_KEYS = ['љ', 'њ', 'ђ', 'ћ', 'џ', 'ј', 'ч', 'ш', 'ж'];
const LAT_KEYS = ['č', 'ć', 'đ', 'š', 'ž', 'dž', 'lj', 'nj'];

/** Панель быстрого ввода сербских букв */
export function LetterPad({ inputRef, onInsert, latin }) {
  const keys = latin ? LAT_KEYS : CYR_KEYS;
  const insert = (k) => {
    const el = inputRef.current;
    if (!el) return;
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? el.value.length;
    const v = el.value.slice(0, start) + k + el.value.slice(end);
    onInsert(v);
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(start + k.length, start + k.length); });
  };
  return (
    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar -mx-4 px-4 py-0.5" aria-label="Вставить сербскую букву">
      <span className="shrink-0 text-[13px] text-faint font-bold mr-0.5 group-data-[compact]:hidden">Нет на клавиатуре?</span>
      {keys.map((k) => (
        <button
          key={k}
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => insert(k)}
          title={`Вставить «${k}»`}
          className="shrink-0 min-w-[36px] h-9 group-data-[compact]:h-8 group-data-[compact]:min-w-[34px] px-2 rounded-xl chunk chunk-press bg-card text-[16px] font-extrabold text-ink hover:border-accent/40 hover:text-accent-ink"
          lang="sr"
        >
          {k}
        </button>
      ))}
    </div>
  );
}

export function useLatestRef(v) {
  const r = useRef(v);
  r.current = v;
  return r;
}

/** Шторка снизу (на широком экране — окно по центру) */
export function Sheet({ title, onClose, children, footer }) {
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-ink/40 sm:p-6" onClick={onClose}>
      <div className="anim-pop bg-card w-full sm:max-w-lg max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-3xl shadow-xl" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={title}>
        <div className="flex items-center justify-between pl-5 pr-3 h-14 border-b-[1.5px] border-line shrink-0">
          <h2 className="font-display font-bold text-[17px]">{title}</h2>
          <button onClick={onClose} className="w-10 h-10 rounded-xl hover:bg-ink/[.05] flex items-center justify-center" aria-label="Закрыть"><X size={20} /></button>
        </div>
        <div className="p-5 overflow-y-auto">{children}</div>
        {footer && <div className="px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] border-t-[1.5px] border-line shrink-0">{footer}</div>}
      </div>
    </div>
  );
}


/** Строка-список: иконка, название, значение справа, по нажатию — шторка */
export function Row({ icon, title, value, onClick, children }) {
  return (
    <button type="button" onClick={onClick} className="w-full flex items-center gap-3 px-4 min-h-[56px] text-left hover:bg-ink/[.02] active:bg-ink/[.04]">
      {icon && <span className="w-9 h-9 rounded-xl bg-accent-soft text-accent-ink flex items-center justify-center shrink-0">{icon}</span>}
      <span className="flex-1 min-w-0 font-bold text-[15.5px] leading-tight">{title}</span>
      {value != null && <span className="text-[14px] font-semibold text-muted tabular-nums shrink-0">{value}</span>}
      {children}
      <ChevronRight size={18} className="text-faint shrink-0" />
    </button>
  );
}

/** Слово с ударением: ударная гласная подчёркнута цветом вместо знака ́ (во всём приложении одинаково) */
export function AccWord({ text, className }) {
  const lat = useScript() === 'lat';
  const conv = (t) => (lat ? toLatin(t) : t);
  const out = []; let buf = '';
  const chars = [...String(text || '')];
  chars.forEach((c, i) => {
    if (c === '\u0301') return;
    if (chars[i + 1] === '\u0301') {
      if (buf) out.push(conv(buf)); buf = '';
      out.push(<span key={i} className="text-accent underline decoration-[0.09em] underline-offset-[0.2em]">{conv(c)}</span>);
    } else buf += c;
  });
  if (buf) out.push(conv(buf));
  return <span lang="sr" className={className}>{out}</span>;
}
