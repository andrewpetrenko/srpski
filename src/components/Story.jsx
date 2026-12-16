import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Volume2, X, Turtle, Languages, Plus, Check } from 'lucide-react';
import { Sr, SpeakBtn, Sheet, Button, cx } from './ui.jsx';
import { buildDict, newId } from '../lib/mywords.js';
import { storySegments } from '../lib/story.js';
import { speakQueue } from '../lib/speech.js';

/** Чтение истории: озвучка с подсветкой предложения, нажатие на слово — перевод, кнопка «Перевод» — по предложениям */
export function StoryReader({ story, lessons, store }) {
  const dict = useMemo(() => buildDict(lessons || []), [lessons]);
  const segs = useMemo(() => story.lines.map((l) => storySegments(l.sr, story.gloss, dict)), [story, dict]);
  const [playing, setPlaying] = useState(-1);
  const [slow, setSlow] = useState(false);
  const [showRu, setShowRu] = useState(false);
  const [word, setWord] = useState(null);
  const stopRef = useRef(null);
  useEffect(() => () => stopRef.current?.(), []);

  const play = (from = 0) => {
    stopRef.current?.();
    if (playing >= 0 && from === 0) { setPlaying(-1); return; }
    const lines = story.lines.slice(from).map((l) => l.sr.replace(/[„“”]/g, ''));
    stopRef.current = speakQueue(lines, (k) => setPlaying(k < 0 ? -1 : k + from), slow ? 0.7 : 0.9);
  };

  const sentence = (i) => (
    <span key={i} className={cx('rounded-md transition-colors box-decoration-clone', playing === i && 'bg-accent-soft')}>
      {segs[i].map((g, j) => (g.word
        ? <span key={j} className="whitespace-nowrap">{g.head && <Sr text={g.head} hl={false} />}<button type="button" onClick={() => setWord({ ...g.word, text: g.text, line: i })} className="rounded hover:bg-ink/[.06] active:bg-accent-soft underline decoration-dotted decoration-line2 underline-offset-[5px]"><Sr text={g.text} hl={false} /></button>{g.tail && <Sr text={g.tail} hl={false} />}</span>
        : <span key={j}><Sr text={g.text} hl={false} /></span>))}
    </span>
  );

  return (
    <div>
      <div className="flex items-center gap-2 mb-4">
        <button type="button" onClick={() => play(0)} className={cx('btn3d h-12 px-4 rounded-2xl text-white inline-flex items-center gap-2 font-extrabold text-[15px] [--sh:#1E4FA8]', playing >= 0 ? 'bg-err' : 'bg-accent')}>
          {playing >= 0 ? <><X size={20} strokeWidth={3} />Стоп</> : <><Volume2 size={20} strokeWidth={2.6} />Слушать</>}
        </button>
        <button type="button" onClick={() => setSlow(!slow)} aria-pressed={slow} aria-label="Медленно" title="Медленно" className={cx('h-12 w-12 rounded-2xl chunk chunk-press inline-flex items-center justify-center shrink-0', slow ? '!border-accent bg-accent-soft text-accent-ink' : 'bg-card')}>
          <Turtle size={20} strokeWidth={2.4} />
        </button>
        <button type="button" onClick={() => setShowRu(!showRu)} aria-pressed={showRu} className={cx('h-12 px-3 rounded-2xl chunk chunk-press font-bold text-[14px] inline-flex items-center gap-1.5 ml-auto', showRu ? '!border-accent bg-accent-soft text-accent-ink' : 'bg-card')}>
          <Languages size={18} strokeWidth={2.4} />Перевод
        </button>
      </div>

      {showRu ? (
        <div className="space-y-3">
          {story.lines.map((l, i) => (
            <div key={i}>
              <p className="text-[18px] leading-[1.6] font-medium">{sentence(i)}</p>
              <p className="text-[14.5px] text-muted leading-snug mt-0.5">{l.ru}</p>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-[18.5px] leading-[1.75] font-medium">
          {story.lines.map((l, i) => <React.Fragment key={i}>{sentence(i)}{i < story.lines.length - 1 ? ' ' : ''}</React.Fragment>)}
        </p>
      )}
      <p className="text-[13px] text-faint mt-4">Нажми на слово — увидишь перевод</p>

      {word && <WordPop word={word} store={store} ru={story.lines[word.line].ru} onClose={() => setWord(null)} />}
    </div>
  );
}

export function WordPop({ word, store, ru, onClose }) {
  const mine = store?.state.myWords || [];
  const srText = word.text.toLowerCase();
  const already = mine.some((w) => w.sr.toLowerCase() === srText || w.sr.toLowerCase() === (word.sr || '').toLowerCase());
  const [added, setAdded] = useState(false);
  const add = () => {
    store.addWords([{ id: newId(), sr: word.base ? word.sr : srText, ru: word.ru || '', tag: 'other', note: word.base ? '' : (word.from || 'из истории') }]);
    setAdded(true);
  };
  return (
    <Sheet title="Слово" onClose={onClose}
      footer={store && (
        already || added
          ? <p className="h-12 flex items-center justify-center gap-2 font-bold text-ok-ink"><Check size={18} strokeWidth={3} />В «Моих словах»</p>
          : <Button className="w-full" onClick={add} disabled={!word.ru}><Plus size={18} strokeWidth={3} />В мои слова</Button>
      )}>
      <div className="flex items-center gap-3">
        <p className="text-[26px] font-bold leading-tight flex-1"><Sr text={word.text} hl={false} /></p>
        <SpeakBtn text={word.text} />
      </div>
      {word.ru
        ? <p className="text-[18px] font-semibold mt-1">{word.ru}</p>
        : <p className="text-[15px] text-muted mt-1">Перевода пока нет — смотри перевод предложения ниже.</p>}
      {word.base && <p className="text-[13.5px] text-muted mt-1">Форма слова <b><Sr text={word.sr} hl={false} /></b></p>}
      {word.src && <p className="text-[13px] text-faint mt-1">Из словаря: {word.src}</p>}
      <div className="mt-4 rounded-2xl bg-paper px-4 py-3">
        <p className="text-[12px] font-black text-faint uppercase tracking-wide mb-0.5">Предложение</p>
        <p className="text-[15px] text-muted leading-snug">{ru}</p>
      </div>
    </Sheet>
  );
}

/** Отдельная страница истории (полка во вкладке «Слова») */
export function StoryPage({ story, lessons, store, go, back = 'words' }) {
  return (
    <div className="pb-6">
      <button type="button" onClick={() => go(back)} className="h-10 -ml-2 px-2 rounded-xl inline-flex items-center gap-1.5 font-bold text-muted hover:bg-ink/[.04] mb-2"><ArrowLeft size={20} />Назад</button>
      <h1 className="font-display font-black text-[26px] leading-tight"><Sr text={story.title} hl={false} /></h1>
      <p className="text-[15px] text-muted mb-5">{story.titleRu}</p>
      <StoryReader story={story} lessons={lessons} store={store} />
    </div>
  );
}
