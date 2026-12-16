import React, { useMemo, useState } from 'react';
import { ChevronDown, RotateCcw, Check, X } from 'lucide-react';
import { Sr, SpeakBtn, Segmented, Card, Button, cx, Rich, AccWord } from './ui.jsx';

export default function Vocab({ lesson, store }) {
  const [mode, setMode] = useState('list');
  return (
    <div>
      <div className="flex items-center justify-between gap-3 mb-4">
        <div>
          <p className="text-muted text-[15px] font-bold">{lesson.vocab.filter((w) => w.id).length} слов и выражений</p>
          <p className="text-faint text-[13px] font-bold">Подчёркнута ударная гласная</p>
        </div>
        <Segmented value={mode} onChange={setMode} options={[{ value: 'list', label: 'Список' }, { value: 'cards', label: 'Карточки' }]} />
      </div>
      {mode === 'list' ? <WordList lesson={lesson} /> : <Flashcards lesson={lesson} store={store} />}
    </div>
  );
}

function WordList({ lesson }) {
  const [open, setOpen] = useState(null);
  const groups = useMemo(() => {
    const g = [];
    for (const w of lesson.vocab) {
      if (w.group) g.push({ title: w.group, words: [] });
      else (g[g.length - 1] || g[g.push({ title: '', words: [] }) - 1]).words.push(w);
    }
    return g;
  }, [lesson]);

  return (
    <div className="space-y-6">
      {groups.map((g) => (
        <section key={g.title}>
          {g.title && <h3 className="text-[13px] font-semibold uppercase tracking-wide text-faint mb-2 px-1">{g.title}</h3>}
          <Card className="divide-y divide-line/70 overflow-hidden">
            {g.words.map((w) => {
              const isOpen = open === w.id;
              return (
                <div key={w.id}>
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => setOpen(isOpen ? null : w.id)}
                    onKeyDown={(e) => e.key === 'Enter' && setOpen(isOpen ? null : w.id)}
                    className="flex items-center gap-2 pl-4 pr-2 py-3 cursor-pointer hover:bg-ink/[.015]"
                  >
                    <div className="flex-1 min-w-0 sm:flex sm:items-baseline sm:gap-4">
                      <AccWord text={w.acc || w.sr} className="block sm:w-[46%] text-[17px] font-extrabold" />
                      <span className="block text-muted text-[15px]">{w.ru}</span>
                    </div>
                    <SpeakBtn text={w.sr} />
                    <ChevronDown size={18} className={cx('text-faint transition-transform shrink-0', isOpen && 'rotate-180')} />
                  </div>
                  {isOpen && (
                    <div className="px-4 pb-4 -mt-1">
                      {w.note && <p className="text-[14px] text-muted mb-2"><Rich text={w.note} /></p>}
                      {w.ex && (
                        <div className="flex items-start gap-2 rounded-xl bg-paper px-3 py-2.5">
                          <div className="flex-1">
                            <Sr text={w.ex.sr} className="block text-[15px]" />
                            <span className="block text-[14px] text-muted mt-0.5">{w.ex.ru}</span>
                          </div>
                          <SpeakBtn text={w.ex.sr} size={16} className="w-8 h-8" />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </Card>
        </section>
      ))}
    </div>
  );
}

function Flashcards({ lesson, store }) {
  const all = useMemo(() => lesson.vocab.filter((w) => w.id), [lesson]);
  const [dir, setDir] = useState('sr');
  const [deck, setDeck] = useState(all);
  const [i, setI] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [missed, setMissed] = useState([]);

  const restart = (words) => { setDeck(words); setI(0); setFlipped(false); setMissed([]); };
  const answer = (known) => {
    const w = deck[i];
    store.grade(`w:${lesson.id}:${w.id}`, known);
    if (!known) setMissed((m) => [...m, w]);
    setFlipped(false);
    setI(i + 1);
  };

  const done = i >= deck.length;
  const w = deck[i];

  return (
    <div className="max-w-lg mx-auto">
      <div className="flex items-center justify-between mb-3">
        <Segmented size="sm" value={dir} onChange={(d) => { setDir(d); restart(all); }}
          options={[{ value: 'sr', label: 'Сербский → русский' }, { value: 'ru', label: 'Русский → сербский' }]} />
        <span className="text-sm text-muted tabular-nums">{Math.min(i + 1, deck.length)} / {deck.length}</span>
      </div>
      <div className="h-1 rounded-full bg-ink/[.06] mb-5 overflow-hidden">
        <div className="h-full bg-accent transition-all" style={{ width: `${(i / deck.length) * 100}%` }} />
      </div>

      {!done ? (
        <>
          <Card
            role="button"
            tabIndex={0}
            onClick={() => setFlipped(!flipped)}
            onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && (e.preventDefault(), setFlipped(!flipped))}
            className="min-h-[240px] flex flex-col items-center justify-center text-center px-6 py-8 cursor-pointer select-none"
          >
            {dir === 'sr' ? <AccWord text={w.acc || w.sr} className="text-[28px] font-black leading-tight" /> : <span className="text-[24px] font-medium leading-snug">{w.ru}</span>}
            {flipped ? (
              <div className="mt-5 pt-5 border-t border-line w-full">
                {dir === 'sr' ? <p className="text-[20px] text-ink">{w.ru}</p> : <AccWord text={w.acc || w.sr} className="text-[24px] font-black" />}
                {w.ex && <p className="mt-3 text-[14px] text-muted"><Sr text={w.ex.sr} /> — {w.ex.ru}</p>}
              </div>
            ) : (
              <p className="mt-6 text-sm text-faint">Нажмите, чтобы проверить себя</p>
            )}
            <div className="mt-4"><SpeakBtn text={w.sr} /></div>
          </Card>
          <div className="grid grid-cols-2 gap-3 mt-4">
            <Button variant="line" onClick={() => answer(false)}><X size={18} className="text-err" /> Не помню</Button>
            <Button variant="line" onClick={() => answer(true)}><Check size={18} className="text-ok" /> Помню</Button>
          </div>
        </>
      ) : (
        <Card className="p-6 text-center">
          <p className="text-[20px] font-semibold">Готово</p>
          <p className="text-muted mt-1">Помню {deck.length - missed.length} из {deck.length}. Забытые слова добавлены в «Повторение».</p>
          <div className="flex flex-wrap justify-center gap-2 mt-5">
            {missed.length > 0 && <Button onClick={() => restart(missed)}><RotateCcw size={16} /> Только забытые ({missed.length})</Button>}
            <Button variant="soft" onClick={() => restart(all)}>Все слова заново</Button>
          </div>
        </Card>
      )}
    </div>
  );
}
