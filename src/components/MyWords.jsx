import React, { useEffect, useMemo, useRef, useState } from 'react';
import { X, Plus, Camera, Search, Trash2, ChevronLeft, NotebookPen, ScanText, Check, RotateCcw, Loader2, ChevronDown, Lock, BookOpenText } from 'lucide-react';
import { Button, Card, Sr, SpeakBtn, cx, useScript, Sheet } from './ui.jsx';
import Mascot from './Mascot.jsx';
import { plural } from './Home.jsx';
import { storyOf } from '../data/stories.js';
import { TAGS, tagOf, toCyr, lookup, chipsFromText, newId, keyMy } from '../lib/mywords.js';
import { recognize } from '../lib/ocr.js';
import { strength } from '../lib/srs.js';
import { toLatin } from '../lib/translit.js';
import { sfx } from '../lib/fx.js';
import { PLACE_RU } from '../data/city.js';

const isIOS = () => typeof navigator !== 'undefined' && /iPhone|iPad|iPod/.test(navigator.userAgent);
const STRENGTH = { new: ['новое', 0], learning: ['учу', 1], known: ['знаю', 2], mastered: ['выучено', 3] };

const inputCls = 'w-full h-12 rounded-2xl border-2 border-line bg-paper px-4 text-[17px] font-semibold outline-none focus:border-accent placeholder:text-faint placeholder:font-medium';

function TagPicker({ value, onChange }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {TAGS.map((t) => (
        <button key={t.id} type="button" onClick={() => onChange(t.id)} aria-pressed={value === t.id}
          className={cx('h-9 px-3 rounded-xl text-[14px] font-bold border-2 transition-colors', value === t.id ? 'bg-night text-night-ink border-transparent' : 'border-line text-muted hover:text-ink')}>
          <span className="mr-1" aria-hidden>{t.emoji}</span>{t.label}
        </button>
      ))}
    </div>
  );
}

/** Подсказка перевода из уроков / словаря вывесок */
function Suggest({ hit, onUse }) {
  if (!hit) return null;
  return (
    <button type="button" onClick={onUse} className="mt-2 w-full text-left rounded-xl bg-ok-soft px-3 py-2 text-[14px] font-semibold flex items-center gap-2">
      <Check size={16} strokeWidth={3} className="text-ok shrink-0" />
      <span className="flex-1 min-w-0">{hit.exact ? 'Знаю это слово' : 'Это форма слова'} <b><Sr text={hit.sr} /></b> — {hit.ru} <span className="text-muted">· {hit.src}</span></span>
    </button>
  );
}

// ---------- форма слова ----------
export function WordSheet({ store, dict, word, onClose }) {
  const editing = !!word?.id && (store.state.myWords || []).some((w) => w.id === word.id);
  const [sr, setSr] = useState(word?.sr || '');
  const [ru, setRu] = useState(word?.ru || '');
  const [tag, setTag] = useState(word?.tag || 'other');
  const [note, setNote] = useState(word?.note || '');
  const [moreOpen, setMoreOpen] = useState(!!word?.note);
  const script = useScript();
  const srRef = useRef(null);
  useEffect(() => { if (!editing && !word?.sr) setTimeout(() => srRef.current?.focus(), 250); }, []); // eslint-disable-line

  const cyr = toCyr(sr.trim());
  const hit = cyr.length >= 2 ? lookup(dict, cyr) : null;
  const dup = !editing && cyr && (store.state.myWords || []).find((w) => w.sr.toLowerCase() === cyr.toLowerCase());
  const typedLatin = /[a-zčćšžđ]/i.test(sr);
  const preview = typedLatin ? cyr : script === 'lat' ? toLatin(cyr) : '';

  const save = () => {
    if (!cyr || dup) return;
    const data = { sr: cyr, ru: ru.trim(), tag, note: note.trim() };
    if (editing) store.editWord(word.id, data); else store.addWords([{ id: newId(), ...data }]);
    sfx.correct?.();
    onClose(true);
  };
  const remove = () => { store.removeWord(word.id); onClose(true); };

  return (
    <Sheet title={editing ? 'Слово' : 'Новое слово'} onClose={() => onClose(false)} footer={
      <div className="flex gap-2">
        {editing && <Button variant="line" className="px-4" onClick={remove} aria-label="Удалить"><Trash2 size={18} /></Button>}
        <Button className="flex-1" disabled={!cyr || !!dup} onClick={save}>{editing ? 'Сохранить' : 'Добавить в блокнот'}</Button>
      </div>
    }>
      <label className="block text-[13px] font-bold text-muted mb-1.5" htmlFor="nw-sr">Слово или фраза по-сербски</label>
      <input id="nw-sr" ref={srRef} className={inputCls} value={sr} onChange={(e) => setSr(e.target.value)} lang="sr"
        autoCapitalize="off" autoCorrect="off" spellCheck={false} autoComplete="off" placeholder="например, попуст" enterKeyHint="next" />
      {preview && <p className="text-[13px] text-muted mt-1.5">{typedLatin ? 'Сохраню кириллицей: ' : 'Латиницей: '}<b className="text-ink">{preview}</b></p>}
      {dup && <p className="text-[13px] text-err-ink font-bold mt-1.5">Это слово уже в блокноте</p>}
      {!sr && !editing && (
        <p className="text-[13px] text-muted mt-1.5 flex items-start gap-1.5"><ScanText size={15} className="shrink-0 mt-0.5" />
          <span>{isIOS() ? '«Сканировать текст» — над клавиатурой' : 'Google Lens — на клавиатуре'}</span>
        </p>
      )}
      <Suggest hit={hit && (hit.ru !== ru || (!hit.exact && hit.sr !== cyr)) ? hit : null} onUse={() => { setRu(hit.ru); if (!hit.exact) setSr(hit.sr); }} />

      <label className="block text-[13px] font-bold text-muted mt-4 mb-1.5" htmlFor="nw-ru">Перевод</label>
      <input id="nw-ru" className={inputCls} value={ru} onChange={(e) => setRu(e.target.value)} placeholder="по-русски" autoComplete="off" enterKeyHint="done"
        onKeyDown={(e) => e.key === 'Enter' && save()} />
      
      <p className="text-[13px] font-bold text-muted mt-4 mb-1.5">Где встретил</p>
      <TagPicker value={tag} onChange={setTag} />

      {moreOpen ? (
        <>
          <label className="block text-[13px] font-bold text-muted mt-4 mb-1.5" htmlFor="nw-note">Заметка</label>
          <textarea id="nw-note" rows={2} className={cx(inputCls, 'h-auto py-2.5 text-[15px] resize-none')} value={note} onChange={(e) => setNote(e.target.value)} placeholder="где видел, пример фразы…" />
        </>
      ) : (
        <button type="button" onClick={() => setMoreOpen(true)} className="mt-4 text-[14px] font-bold text-accent-ink">+ Заметка</button>
      )}
    </Sheet>
  );
}

// ---------- слова с фото ----------
const STAGE = { lib: 'Загружаю распознавание…', model: 'Загружаю сербский словарь (≈3 МБ, только в первый раз)…', read: 'Читаю текст…' };

export function PhotoSheet({ store, dict, file, onClose, onRetake }) {
  const [state, setState] = useState({ phase: 'work', stage: 'lib', p: 0 });
  const [text, setText] = useState('');
  const [picked, setPicked] = useState([]); // [{ key, sr, ru }]
  const [tag, setTag] = useState('sign');
  const [showText, setShowText] = useState(false);
  const url = useMemo(() => URL.createObjectURL(file), [file]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);

  useEffect(() => {
    let alive = true;
    recognize(file, (x) => alive && setState((s) => ({ ...s, ...x })))
      .then((t) => { if (!alive) return; setText(t); setState({ phase: 'done' }); })
      .catch((e) => alive && setState({ phase: 'error', net: e?.message === 'net' || !navigator.onLine }));
    return () => { alive = false; };
  }, [file]);

  const have = new Set((store.state.myWords || []).map((w) => w.sr.toLowerCase()));
  const chips = useMemo(() => chipsFromText(text, dict), [text, dict]);
  const toggle = (w) => {
    sfx.tap?.();
    setPicked((p) => (p.some((x) => x.key === w) ? p.filter((x) => x.key !== w) : [...p, (() => { const h = lookup(dict, w); return { key: w, sr: h && !h.exact && !w.includes(' ') ? h.sr : w, ru: h?.ru || '' }; })()]));
  };
  const patch = (key, f) => setPicked((p) => p.map((x) => (x.key === key ? { ...x, ...f } : x)));
  const save = () => {
    store.addWords(picked.map((x) => ({ id: newId(), sr: toCyr(x.sr.trim()), ru: x.ru.trim(), tag, note: '' })));
    sfx.correct?.();
    onClose(true);
  };

  return (
    <Sheet title="Слова с фото" onClose={() => onClose(false)} footer={state.phase === 'done' && chips.length > 0 && (
      <Button className="w-full" disabled={!picked.length} onClick={save}>
        {picked.length ? `Добавить ${picked.length} ${plural(picked.length, 'слово', 'слова', 'слов')}` : 'Выбери слова'}
      </Button>
    )}>
      <div className="flex gap-3 items-start">
        <img src={url} alt="Фото" className="w-20 h-20 rounded-2xl object-cover border-[1.5px] border-line shrink-0" />
        <div className="flex-1 min-w-0 pt-1">
          {state.phase === 'work' && (
            <>
              <p className="text-[15px] font-bold flex items-center gap-2"><Loader2 size={18} className="animate-spin shrink-0" />{STAGE[state.stage]}</p>
              <div className="h-2 rounded-full bg-line mt-3 overflow-hidden"><div className="h-full bg-accent rounded-full transition-all" style={{ width: `${Math.round((state.stage === 'read' ? 50 + state.p * 50 : state.p * 50))}%` }} /></div>
            </>
          )}
          {state.phase === 'done' && chips.length > 0 && <p className="text-[15px] font-semibold">Выбери нужные слова</p>}
          {state.phase === 'done' && !chips.length && (
            <div>
              <p className="text-[15px] font-bold">Не нашёл сербских слов</p>
              <p className="text-[14px] text-muted mt-1">Сними ближе и ровнее, при хорошем свете.</p>
            </div>
          )}
          {state.phase === 'error' && (
            <div>
              <p className="text-[15px] font-bold">{state.net ? 'Нужен интернет для первого запуска' : 'Не получилось распознать'}</p>
              <p className="text-[14px] text-muted mt-1">{state.net ? 'Распознавание скачивается один раз (≈3 МБ), потом работает без сети.' : 'Попробуй другое фото или впиши слово вручную.'}</p>
            </div>
          )}
        </div>
      </div>

      {(state.phase === 'error' || (state.phase === 'done' && !chips.length)) && (
        <Button variant="line" className="w-full mt-4" onClick={onRetake}><Camera size={18} /> Другое фото</Button>
      )}

      {state.phase === 'done' && chips.length > 0 && (
        <>
          <div className="flex flex-wrap gap-2 mt-4">
            {chips.map((w) => {
              const on = picked.some((x) => x.key === w);
              const known = !!lookup(dict, w);
              const saved = have.has(w);
              return (
                <button key={w} type="button" onClick={() => !saved && toggle(w)} disabled={saved} aria-pressed={on}
                  className={cx('h-10 px-3.5 rounded-xl text-[16px] font-bold border-2 inline-flex items-center gap-1.5 transition-colors',
                    saved ? 'border-line text-faint line-through' : on ? 'bg-accent text-white border-transparent' : 'bg-paper border-line hover:border-accent')}>
                  {on && <Check size={15} strokeWidth={3} />}<Sr text={w} />
                  {known && !on && !saved && <span className="w-1.5 h-1.5 rounded-full bg-ok" aria-label="есть перевод" />}
                </button>
              );
            })}
          </div>

          {picked.length > 0 && (
            <div className="mt-5">
              <p className="text-[13px] font-bold text-muted mb-2">Проверь слово и перевод</p>
              <div className="flex flex-col gap-2">
                {picked.map((x) => (
                  <div key={x.key} className="flex gap-2 items-center">
                    <input className={cx(inputCls, 'h-11 text-[15px] px-3 flex-1 min-w-0')} value={x.sr} onChange={(e) => patch(x.key, { sr: e.target.value })} lang="sr" autoCapitalize="off" autoCorrect="off" spellCheck={false} aria-label="Слово" />
                    <input className={cx(inputCls, 'h-11 text-[15px] px-3 flex-1 min-w-0')} value={x.ru} onChange={(e) => patch(x.key, { ru: e.target.value })} placeholder="перевод" aria-label="Перевод" />
                    <button type="button" onClick={() => toggle(x.key)} className="w-9 h-9 rounded-xl text-muted hover:bg-ink/[.05] flex items-center justify-center shrink-0" aria-label="Убрать"><X size={18} /></button>
                  </div>
                ))}
              </div>
              <p className="text-[13px] font-bold text-muted mt-4 mb-1.5">Где встретил</p>
              <TagPicker value={tag} onChange={setTag} />
            </div>
          )}

          <button type="button" onClick={() => setShowText((v) => !v)} className="mt-5 text-[14px] font-bold text-muted inline-flex items-center gap-1">
            Распознанный текст <ChevronDown size={16} className={cx('transition-transform', showText && 'rotate-180')} />
          </button>
          {showText && <pre className="mt-2 whitespace-pre-wrap font-sans text-[14px] bg-paper rounded-xl p-3 border-[1.5px] border-line"><Sr text={text.trim()} hl={false} /></pre>}
        </>
      )}
    </Sheet>
  );
}

/** Кнопка камеры: открывает системный выбор «Снять фото / Медиатека» */
export function PhotoButton({ onFile, className, variant = 'line', children, compact }) {
  const ref = useRef(null);
  return (
    <>
      <input ref={ref} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onFile(f); }} />
      {compact ? (
        <button type="button" onClick={() => ref.current?.click()} className={className} aria-label="Слова с фото"><Camera size={19} strokeWidth={2.4} /></button>
      ) : (
        <Button variant={variant} className={className} onClick={() => ref.current?.click()}><Camera size={18} strokeWidth={2.4} className="shrink-0" /><span className="whitespace-nowrap">{children || 'С фото'}</span></Button>
      )}
    </>
  );
}

const reviewable = (words) => (words || []).filter((w) => w.ru);

// ---------- карточка во вкладке повторения ----------
export function NotebookCard({ store, nb, go, startMine }) {
  const words = store.state.myWords || [];
  const ready = reviewable(words).length;
  return (
    <Card className="p-4 mb-3">
      <button type="button" onClick={() => go('words')} className="w-full flex items-center gap-3 text-left">
        <span className="w-12 h-12 rounded-2xl bg-gold text-ink flex items-center justify-center shrink-0"><NotebookPen size={22} strokeWidth={2.6} /></span>
        <span className="flex-1 min-w-0">
          <span className="block font-black text-[16px]">Мой блокнот</span>
          {words.length > 0 && <span className="block text-[13.5px] text-muted">{words.length} {plural(words.length, 'слово', 'слова', 'слов')}</span>}
        </span>
        <ChevronLeft size={20} className="rotate-180 text-faint shrink-0" />
      </button>
      {words.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-3">
          {words.slice(0, 6).map((w) => <span key={w.id} className="h-8 px-2.5 rounded-lg bg-paper border-[1.5px] border-line text-[14px] font-bold inline-flex items-center"><Sr text={w.sr} /></span>)}
          {words.length > 6 && <span className="h-8 px-2 text-[14px] font-bold text-muted inline-flex items-center">ещё {words.length - 6}</span>}
        </div>
      )}
      <div className="flex gap-2 mt-3">
        <Button variant="soft" className="flex-1 h-11 text-[15px] px-3" onClick={() => nb.add()}><Plus size={18} strokeWidth={3} /> Слово</Button>
        <PhotoButton onFile={nb.photo} className="flex-1 h-11 text-[15px] px-3" />
        {ready > 0 && <Button variant="line" className="h-11 px-3" onClick={startMine} aria-label="Повторить мои слова" title="Повторить мои слова"><RotateCcw size={18} strokeWidth={2.6} /></Button>}
      </div>
    </Card>
  );
}

// ---------- страница блокнота ----------
/** Вкладка «Слова»: свои слова из жизни, слова уроков и поиск по всему словарю */
export function NotebookPage({ review, store, nb, go, startMine, lessons = [], lockedCount = 0, startLessonWords }) {
  const st = store.state;
  const words = st.myWords || [];
  const [q, setQ] = useState('');
  const [tag, setTag] = useState(null);
  const ready = reviewable(words).length;
  const usedTags = TAGS.filter((t) => words.some((w) => (w.tag || 'other') === t.id));
  const qq = q.trim().toLowerCase();
  const match = (sr, ru) => sr.toLowerCase().includes(toCyr(qq)) || toLatin(sr).toLowerCase().includes(qq) || (ru || '').toLowerCase().includes(qq);
  const list = words.filter((w) => (!tag || (w.tag || 'other') === tag) && (!qq || match(w.sr, w.ru)));
  const lessonHits = qq.length >= 2 ? lessons.flatMap((l) => l.vocab.filter((w) => w.id && match(w.sr, w.ru)).map((w) => ({ l, w }))).slice(0, 30) : [];

  const myRow = (w) => {
    const s = st.srs[keyMy(w)];
    const [lbl, lvl] = !w.ru ? ['нужен перевод', -1] : !s || !s.n ? STRENGTH.new : STRENGTH[strength(s)];
    return (
      <div key={w.id} className="flex items-center gap-2 pl-4 pr-2 py-2.5">
        <button type="button" onClick={() => nb.edit(w)} className="flex-1 min-w-0 text-left">
          <p className="font-bold text-[16.5px] leading-snug"><Sr text={w.sr} /> <span className="text-[13px]" aria-label={tagOf(w.tag).label}>{tagOf(w.tag).emoji}</span></p>
          <p className={cx('text-[14px] leading-snug truncate', w.ru ? 'text-muted' : 'text-warn-ink font-bold')}>{w.ru || 'добавь перевод'}</p>
        </button>
        <span className="flex flex-col items-end gap-1 shrink-0" title={lbl}>
          <span className="flex gap-0.5" aria-label={lbl}>{[0, 1, 2].map((i) => <span key={i} className={cx('w-2 h-2 rounded-full', lvl > i ? 'bg-ok' : 'bg-line')} />)}</span>
          <span className="text-[11px] font-semibold text-faint">{lbl}</span>
        </span>
        <SpeakBtn text={w.sr} />
      </div>
    );
  };

  return (
    <div>
      <h1 className="font-display text-[24px] font-extrabold leading-tight mb-4">Слова</h1>
      {review && (
        <section className="mb-7">
          <h2 className="text-[13px] font-black uppercase tracking-[.08em] text-muted mb-2 px-1">Тренировка</h2>
          {review}
        </section>
      )}

      <h2 className="text-[13px] font-black uppercase tracking-[.08em] text-muted mb-2 px-1">Словарь</h2>
      <div className="relative mb-5">
        <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-faint" />
        <input className={cx(inputCls, 'pl-10 h-11 text-[15px]')} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Поиск: сербский или русский" aria-label="Поиск по словарю" type="search" />
      </div>

      {qq ? (
        <>
          {list.length > 0 && (
            <>
              <h2 className="text-[15px] font-black mb-2 px-1">Мои слова</h2>
              <Card className="divide-y-[1.5px] divide-line/70 mb-4">{list.map(myRow)}</Card>
            </>
          )}
          {lessonHits.length > 0 && (
            <>
              <h2 className="text-[15px] font-black mb-2 px-1">Из уроков</h2>
              <Card className="divide-y-[1.5px] divide-line/70">
                {lessonHits.map(({ l, w }) => (
                  <div key={l.id + w.id} className="flex items-center gap-2 pl-4 pr-2 py-2.5">
                    <button type="button" onClick={() => go(`ref-${l.id}-vocab`)} className="flex-1 min-w-0 text-left">
                      <p className="font-bold text-[16px] leading-snug"><Sr text={w.sr} /></p>
                      <p className="text-[13.5px] text-muted leading-snug truncate">{w.ru} · {PLACE_RU[l.number] || `урок ${l.number}`}</p>
                    </button>
                    <SpeakBtn text={w.sr} />
                  </div>
                ))}
              </Card>
            </>
          )}
          {!list.length && !lessonHits.length && (
            <Card className="p-4 flex items-center gap-3">
              <p className="flex-1 text-[14.5px] text-muted">Такого слова пока нет</p>
              <Button variant="soft" className="h-10 px-3 text-[14px]" onClick={() => nb.add({ sr: q.trim() })}><Plus size={16} strokeWidth={3} /> Записать</Button>
            </Card>
          )}
        </>
      ) : (
        <>
          <div className="flex items-center justify-between mb-2 px-1">
            <h3 className="text-[17px] font-black">Мои слова{words.length ? <span className="text-muted font-semibold"> · {words.length}</span> : ''}</h3>
            <div className="flex gap-1.5">
              {ready > 0 && <button onClick={startMine} aria-label="Повторить мои слова" className="h-9 px-3 rounded-xl bg-accent-soft text-accent-ink text-[14px] font-bold inline-flex items-center gap-1.5"><RotateCcw size={15} strokeWidth={2.6} /> Повторить</button>}
              <PhotoButton compact onFile={nb.photo} className="w-9 h-9 rounded-xl bg-accent-soft text-accent-ink flex items-center justify-center" />
              <button type="button" onClick={() => nb.add()} aria-label="Записать слово" className="h-9 px-3 rounded-xl bg-accent-soft text-accent-ink text-[14px] font-bold inline-flex items-center gap-1"><Plus size={16} strokeWidth={3} />{ready > 0 ? '' : 'Слово'}</button>
            </div>
          </div>
          {words.length === 0 ? (
            <Card className="p-4 flex items-center gap-3 mb-6">
              <Mascot mood="think" size={52} />
              <p className="text-[14.5px] text-muted">Встретил слово на вывеске, в магазине или в чате? Нажми «+» или сфотографируй.</p>
            </Card>
          ) : (
            <>
              {usedTags.length > 1 && (
                <div className="flex gap-1.5 overflow-x-auto -mx-4 px-4 pb-2 mb-1">
                  <button onClick={() => setTag(null)} className={cx('h-8 px-3 rounded-lg text-[13.5px] font-bold border-[1.5px] shrink-0', !tag ? 'bg-night text-night-ink border-transparent' : 'border-line text-muted')}>Все</button>
                  {usedTags.map((t) => (
                    <button key={t.id} onClick={() => setTag(tag === t.id ? null : t.id)} className={cx('h-8 px-3 rounded-lg text-[13.5px] font-bold border-[1.5px] shrink-0', tag === t.id ? 'bg-night text-night-ink border-transparent' : 'border-line text-muted')}>
                      {t.emoji} {t.label}
                    </button>
                  ))}
                </div>
              )}
              <Card className="divide-y-[1.5px] divide-line/70 mb-6">{list.map(myRow)}</Card>
            </>
          )}

          {lessons.length > 0 && (
            <>
              <h3 className="text-[17px] font-black mb-2 px-1">Слова уроков</h3>
              <Card className="divide-y-[1.5px] divide-line/70">
                {lessons.map((l) => {
                  const ws = l.vocab.filter((w) => w.id);
                  const learned = ws.filter((w) => (st.srs[`w:${l.id}:${w.id}`]?.box || 0) >= 3).length;
                  const met = ws.filter((w) => st.srs[`w:${l.id}:${w.id}`]).length;
                  return (
                    <div key={l.id} className="flex items-center gap-3 px-4 py-2.5">
                      <button type="button" onClick={() => go(`ref-${l.id}-vocab`)} className="flex-1 min-w-0 text-left">
                        <p className="font-bold text-[15.5px] truncate">{PLACE_RU[l.number] || <Sr text={l.title} />}</p>
                        <p className="text-[13px] text-muted">{met ? `выучено ${learned} из ${met}` : 'слова ещё впереди'}{met && met < ws.length ? ` · ещё ${ws.length - met} впереди` : ''}</p>
                      </button>
                      {met > 0 && <Button variant="line" className="h-9 px-3 text-sm" onClick={() => startLessonWords(l)}>Повторить</Button>}
                    </div>
                  );
                })}
                {lockedCount > 0 && (
                  <div className="flex items-center gap-3 px-4 py-3 text-muted">
                    <Lock size={16} className="shrink-0" />
                    <p className="text-[14px] font-semibold">Ещё {lockedCount} {plural(lockedCount, 'урок', 'урока', 'уроков')} {lockedCount % 10 === 1 && lockedCount % 100 !== 11 ? 'откроется' : 'откроются'} на карте</p>
                  </div>
                )}
              </Card>
            </>
          )}
          {lessons.some((l) => storyOf(l.id)) && (
            <>
              <h2 className="text-[13px] font-black uppercase tracking-[.08em] text-muted mb-2 px-1 mt-7">Истории</h2>
              <Card className="divide-y-[1.5px] divide-line/70">
                {lessons.filter((l) => storyOf(l.id)).map((l) => (
                  <button key={l.id} type="button" onClick={() => go(`story-${l.id}`)} className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-ink/[.02]">
                    <BookOpenText size={20} className="text-violet-ink shrink-0" />
                    <span className="flex-1 min-w-0">
                      <span className="block font-bold text-[15.5px] truncate"><Sr text={storyOf(l.id).title} hl={false} /></span>
                      <span className="block text-[13px] text-muted truncate">{storyOf(l.id).titleRu}</span>
                    </span>
                  </button>
                ))}
              </Card>
            </>
          )}
        </>
      )}
    </div>
  );
}

/** Тонкая полоска на главной: быстро записать слово */
export function QuickAdd({ nb }) {
  return (
    <div className="rounded-2xl bg-card border-[1.5px] border-line pl-4 pr-2 py-2 mb-3 flex items-center gap-2">
      <NotebookPen size={18} className="text-gold-ink shrink-0" />
      <p className="flex-1 min-w-0 text-[14px] font-semibold text-muted leading-tight">Встретил новое слово?</p>
      <button type="button" onClick={() => nb.add()} className="h-9 px-3 rounded-xl bg-accent-soft text-accent-ink text-[14px] font-bold inline-flex items-center gap-1 shrink-0"><Plus size={16} strokeWidth={3} />Записать</button>
      <PhotoButton compact onFile={nb.photo} className="w-9 h-9 rounded-xl bg-accent-soft text-accent-ink flex items-center justify-center shrink-0" />
    </div>
  );
}
