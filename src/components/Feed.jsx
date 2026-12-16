import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Volume2, Languages, Bookmark, Check, ChevronDown, Square } from 'lucide-react';
import { Sr, cx } from './ui.jsx';
import Mascot from './Mascot.jsx';
import { WordPop } from './Story.jsx';
import { buildDict } from '../lib/mywords.js';
import { storySegments } from '../lib/story.js';
import { speakQueue } from '../lib/speech.js';
import { dayKey } from '../lib/srs.js';
import { sfx } from '../lib/fx.js';
import { REPORT_URL } from '../lib/report.js';
import { POSTS, DATED, KINDS, FEED_GLOSS, feedDay, postsForDay } from '../data/feed.js';

const API = REPORT_URL.replace(/\/report$/, '');
const LIVE_KEY = 'srpski-feed-live';

/** Живые посты с сервера (курс, погода) — раз в день, с запасом в памяти телефона */
function useLive() {
  const today = dayKey();
  const [live, setLive] = useState(() => {
    try { const c = JSON.parse(localStorage.getItem(LIVE_KEY) || 'null'); return c?.day === today ? c.posts : []; } catch { return []; }
  });
  useEffect(() => {
    if (live.length) return;
    fetch(`${API}/feed/live`).then((r) => r.json()).then((d) => {
      if (!d?.posts?.length) return;
      setLive(d.posts);
      try { localStorage.setItem(LIVE_KEY, JSON.stringify({ day: today, posts: d.posts })); } catch { /* */ }
    }).catch(() => {});
  }, []); // eslint-disable-line
  return live;
}

const mmdd = (d) => d.slice(5);
const shiftDay = (day, k) => { const t = new Date(`${day}T12:00:00`); t.setDate(t.getDate() + k); return dayKey(t.getTime()); };
const human = (day, today) => {
  const diff = feedDay(today) - feedDay(day);
  if (diff === 1) return 'Вчера';
  return new Date(`${day}T12:00:00`).toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' });
};

/** Все посты дня: праздник, живые (только сегодня), 5 из банка */
export function postsOf(day, live = []) {
  const out = [];
  if (DATED[mmdd(day)]) out.push(DATED[mmdd(day)]);
  out.push(...live);
  out.push(...postsForDay(feedDay(day)));
  return out;
}

/** Сколько постов сегодня ещё не прочитано — для точки на вкладке */
export function unreadToday(st) {
  const day = dayKey();
  const ans = st.feed?.answered || {};
  return postsOf(day).filter((p) => !(p.id in ans)).length;
}

export default function FeedPage({ store, lessons }) {
  const today = dayKey();
  const live = useLive();
  const dict = useMemo(() => buildDict(lessons || []), [lessons]);
  const [past, setPast] = useState(2); // сколько прошлых дней показать
  const todayPosts = postsOf(today, live);
  const ans = store.state.feed?.answered || {};
  const done = todayPosts.filter((p) => p.id in ans).length;
  const startN = feedDay(today);

  return (
    <div className="max-w-[560px] mx-auto">
      <div className="flex items-end justify-between gap-3 mb-1">
        <h1 className="font-display text-[24px] font-extrabold leading-tight">Лента</h1>
        <p className="text-[13.5px] font-bold text-muted pb-1">{new Date().toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })}</p>
      </div>
      <div className="flex items-center gap-2.5 mb-4">
        <div className="flex-1 h-2 rounded-full bg-ink/[.07] overflow-hidden"><div className="h-full rounded-full bg-ok transition-[width] duration-500" style={{ width: `${(done / Math.max(1, todayPosts.length)) * 100}%` }} /></div>
        <p className="text-[13px] font-bold text-muted shrink-0">{done === todayPosts.length ? 'Всё прочитано 🎉' : `${done} из ${todayPosts.length} сегодня`}</p>
      </div>

      <div className="space-y-4">
        {todayPosts.map((p) => <PostCard key={p.id} post={p} store={store} dict={dict} />)}
      </div>

      <div className="flex flex-col items-center text-center py-6">
        <Mascot mood={done === todayPosts.length ? 'yay' : 'sleep'} size={64} />
        <p className="text-[14px] font-bold text-muted mt-1">Новые посты — завтра утром</p>
      </div>

      {Array.from({ length: Math.min(past, startN) }, (_, i) => shiftDay(today, -(i + 1))).map((day) => (
        <section key={day} className="mb-4">
          <h2 className="text-[13px] font-black uppercase tracking-[.08em] text-muted mb-2 px-1">{human(day, today)}</h2>
          <div className="space-y-4">{postsOf(day).map((p) => <PostCard key={`${day}-${p.id}`} post={p} store={store} dict={dict} />)}</div>
        </section>
      ))}
      {past < startN && (
        <div className="flex justify-center pb-4"><button type="button" onClick={() => setPast((n) => n + 3)} className="h-11 px-4 rounded-xl border-[1.5px] border-line bg-card font-bold text-[14px] inline-flex items-center gap-1.5"><ChevronDown size={17} /> Показать раньше</button></div>
      )}
    </div>
  );
}

// Перемешиваем варианты ответа одинаково для одного поста
function shuffled(options, seed) {
  let h = 0; for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return options.map((o, i) => ({ o, i, k: (h = (h * 1103515245 + 12345) >>> 0) })).sort((a, b) => a.k - b.k);
}

function PostCard({ post, store, dict }) {
  const kind = KINDS[post.kind] || KINDS.zivot;
  const gloss = useMemo(() => ({ ...FEED_GLOSS, ...post.gloss }), [post]);
  const segs = useMemo(() => post.lines.map((l) => storySegments(l.sr, gloss, dict)), [post, gloss, dict]);
  const [ru, setRu] = useState(false);
  const [playing, setPlaying] = useState(-1);
  const [word, setWord] = useState(null);
  const stopRef = useRef(null);
  useEffect(() => () => stopRef.current?.(), []);
  const answered = store.state.feed?.answered?.[post.id];
  const saved = !!store.state.feed?.saved?.[post.id];
  const opts = useMemo(() => (post.q ? shuffled(post.q.options, post.id) : []), [post]);
  const [pick, setPick] = useState(null);

  const play = () => {
    stopRef.current?.();
    if (playing >= 0) { setPlaying(-1); return; }
    stopRef.current = speakQueue([post.title, ...post.lines.map((l) => l.sr)].map((t) => t.replace(/[„“”«»]/g, '')), (k) => setPlaying(k), 0.9);
  };

  const sentence = (i) => (
    <span className={cx('rounded-md transition-colors box-decoration-clone', playing === i + 1 && 'bg-accent-soft')}>
      {segs[i].map((g, j) => (g.word
        ? <span key={j} className="whitespace-nowrap">{g.head && <Sr text={g.head} hl={false} />}<button type="button" onClick={() => setWord({ ...g.word, text: g.text, line: i, from: 'из ленты' })} className="rounded hover:bg-ink/[.06] active:bg-accent-soft underline decoration-dotted decoration-line2 underline-offset-[5px]"><Sr text={g.text} hl={false} /></button>{g.tail && <Sr text={g.tail} hl={false} />}</span>
        : <span key={j}><Sr text={g.text} hl={false} /></span>))}
    </span>
  );

  const answer = (i) => {
    if (answered !== undefined || pick !== null) return;
    const ok = i === 0;
    setPick(i);
    ok ? sfx.correct(1) : sfx.wrong();
    store.feedAnswer(post.id, ok);
  };

  return (
    <article className="bg-card rounded-3xl chunk overflow-hidden">
      <header className="flex items-center gap-2.5 px-4 pt-3.5">
        <span className="w-10 h-10 rounded-full flex items-center justify-center text-[20px] shrink-0" style={{ background: `${kind.color}26` }} aria-hidden="true">{kind.emoji}</span>
        <div className="flex-1 min-w-0">
          <p className="font-bold text-[14.5px] leading-tight">Гуле <span className="text-muted font-semibold">· {kind.ru}</span></p>
          <p className="text-[12.5px] text-muted font-semibold leading-tight">уровень {post.level}{answered !== undefined && <span className="text-ok-ink"> · прочитано ✓</span>}</p>
        </div>
        <button type="button" onClick={() => store.feedSave(post.id)} aria-pressed={saved} aria-label={saved ? 'Убрать из сохранённых' : 'Сохранить'} className={cx('w-10 h-10 rounded-full flex items-center justify-center', saved ? 'text-gold' : 'text-faint')}>
          <Bookmark size={20} strokeWidth={2.4} fill={saved ? 'currentColor' : 'none'} />
        </button>
      </header>

      <div className="px-4 pt-3 pb-1">
        <h3 className={cx('font-display text-[19px] font-extrabold leading-snug rounded-md', playing === 0 && 'bg-accent-soft')}><Sr text={post.title} hl={false} /></h3>
        {ru ? (
          <div className="mt-1.5 space-y-2">
            {post.lines.map((l, i) => (
              <div key={i}>
                <p className="text-[17px] leading-[1.6] font-medium">{sentence(i)}</p>
                <p className="text-[14.5px] text-muted leading-snug">{l.ru}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-1.5 text-[17px] leading-[1.65] font-medium">
            {post.lines.map((l, i) => <React.Fragment key={i}>{sentence(i)}{i < post.lines.length - 1 ? ' ' : ''}</React.Fragment>)}
          </p>
        )}
      </div>

      <div className="flex items-center gap-1 px-2.5 py-1.5">
        <button type="button" onClick={play} className={cx('h-10 px-3 rounded-xl inline-flex items-center gap-1.5 text-[14px] font-bold', playing >= 0 ? 'text-err' : 'text-accent-ink')}>
          {playing >= 0 ? <Square size={16} fill="currentColor" /> : <Volume2 size={18} strokeWidth={2.4} />}{playing >= 0 ? 'Стоп' : 'Слушать'}
        </button>
        <button type="button" onClick={() => setRu(!ru)} aria-pressed={ru} className={cx('h-10 px-3 rounded-xl inline-flex items-center gap-1.5 text-[14px] font-bold', ru ? 'text-accent-ink bg-accent-soft' : 'text-muted')}>
          <Languages size={18} strokeWidth={2.4} />Перевод
        </button>
      </div>

      {post.q && (
        <div className="border-t-[1.5px] border-line/60 px-4 py-3 bg-ink/[.02]">
          <p className="text-[14px] font-bold mb-2">{post.q.q}</p>
          <div className="flex flex-wrap gap-2">
            {opts.map(({ o, i }) => {
              const shownPick = pick ?? (answered === undefined ? null : answered ? 0 : -1);
              const state = shownPick === null ? 'idle' : i === 0 ? 'ok' : i === shownPick ? 'bad' : 'off';
              return (
                <button key={i} type="button" onClick={() => answer(i)} disabled={state !== 'idle'}
                  className={cx('px-3 py-2 rounded-xl border-[1.5px] text-[14px] font-semibold text-left transition-colors',
                    state === 'idle' && 'border-line bg-card active:bg-accent-soft',
                    state === 'ok' && 'border-ok bg-ok-soft text-ok-ink',
                    state === 'bad' && 'border-err bg-err-soft text-err-ink',
                    state === 'off' && 'border-line/60 text-muted opacity-60')}>
                  {state === 'ok' && <Check size={14} strokeWidth={3} className="inline -mt-0.5 mr-1" />}{o}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {word && <WordPop word={word} store={store} ru={post.lines[word.line].ru} onClose={() => setWord(null)} />}
    </article>
  );
}
