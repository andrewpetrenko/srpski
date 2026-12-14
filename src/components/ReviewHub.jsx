import React, { useState } from 'react';
import { RotateCcw, Target, BookOpen, CheckCircle2, Info, Play, ChevronRight } from 'lucide-react';
import { Card, Button, Sr, Sheet } from './ui.jsx';
import { PLACE_RU } from '../data/city.js';
import { dueKeys, weakKeys, keyWord } from '../lib/course.js';
import { plural } from './Home.jsx';
import Mascot from './Mascot.jsx';
import { NotebookCard } from './MyWords.jsx';

const DAY = 864e5;

export default function ReviewHub({ store, lessons, startReview, startWeak, startGame, bare }) {
  const st = store.state;
  const now = Date.now();
  const due = dueKeys(st, now);
  const weak = weakKeys(st);
  const all = Object.values(st.srs);
  const endOfToday = new Date(); endOfToday.setHours(23, 59, 59, 999);
  const forecast = {
    today: all.filter((s) => s.due > now && s.due <= endOfToday.getTime()).length,
    tomorrow: all.filter((s) => s.due > endOfToday.getTime() && s.due <= endOfToday.getTime() + DAY).length,
    week: all.filter((s) => s.due > endOfToday.getTime() + DAY && s.due <= endOfToday.getTime() + 7 * DAY).length,
  };

  const [info, setInfo] = useState(false);
  const infoSheet = info && (
    <Sheet title="Как работает повторение" onClose={() => setInfo(false)}>
      <p className="text-[15px] leading-snug">Слово возвращается, когда ты начинаешь его забывать. Ответил верно — следующий раз позже: 1 → 3 → 7 → 16 → 35 дней. Ошибся — спросим снова через 10 минут. За один раз — не больше 20 слов.</p>
      {all.length > 0 && (
        <div className="grid grid-cols-3 gap-2 mt-4 text-center">
          {[['позже сегодня', forecast.today], ['завтра', forecast.tomorrow], ['на неделе', forecast.week]].map(([l, n]) => (
            <div key={l} className="rounded-2xl bg-paper py-2"><p className="text-[20px] font-black tabular-nums">{n}</p><p className="text-[12px] text-muted">{l}</p></div>
          ))}
        </div>
      )}
    </Sheet>
  );

  if (bare) {
    const batch = Math.min(due.length, 20);
    return (
      <Card className="divide-y-[1.5px] divide-line/70 overflow-hidden">
        <div className="flex items-center gap-3 pl-3 pr-3 py-3">
          <Mascot mood={due.length ? 'think' : all.length ? 'happy' : 'sleep'} size={46} />
          <button type="button" onClick={() => setInfo(true)} className="flex-1 min-w-0 text-left">
            <span className="block font-extrabold text-[16px] leading-tight">{due.length ? 'Повторение' : all.length ? 'Всё повторено' : 'Повторять пока нечего'}</span>
            <span className="block text-[13px] text-muted leading-snug mt-0.5">
              {due.length ? `${due.length > batch ? `${batch} из ${due.length}` : `${batch} ${plural(batch, 'слово', 'слова', 'слов')}`} · ≈${Math.max(1, Math.round(batch / 4))} мин`
                : all.length ? `завтра вернутся: ${forecast.tomorrow}` : 'слова из уроков вернутся сюда, когда начнёшь их забывать'}
            </span>
          </button>
          {due.length > 0 && <Button className="h-11 px-4 shrink-0" onClick={startReview}>Начать</Button>}
        </div>
        {weak.length > 0 && (
          <button type="button" onClick={startWeak} className="w-full flex items-center gap-3 px-3 py-3 text-left active:bg-ink/[.03]">
            <span className="w-[46px] flex justify-center shrink-0"><span className="w-10 h-10 rounded-xl bg-err-soft text-err-ink flex items-center justify-center"><Target size={20} strokeWidth={2.6} /></span></span>
            <span className="flex-1 min-w-0">
              <span className="block font-bold text-[15.5px] leading-tight">Слабые места</span>
              <span className="block text-[13px] text-muted leading-snug">{weak.length} {plural(weak.length, 'слово', 'слова', 'слов')} с ошибками</span>
            </span>
            <ChevronRight size={19} className="text-faint shrink-0" />
          </button>
        )}
        {startGame && (
          <button type="button" onClick={startGame} className="w-full flex items-center gap-3 px-3 py-3 text-left active:bg-ink/[.03]">
            <span className="w-[46px] flex justify-center shrink-0"><span className="w-10 h-10 rounded-xl bg-gradient-to-b from-[#2B3A78] to-[#F2A65A] flex items-end justify-center overflow-hidden"><Mascot size={34} /></span></span>
            <span className="flex-1 min-w-0">
              <span className="block font-bold text-[15.5px] leading-tight">Бег по Кнез Михаиловој</span>
              <span className="block text-[13px] text-muted leading-snug">игра{store.state.games?.runner ? ` · рекорд ${store.state.games.runner}/20` : ' · повтори слова на бегу'}</span>
            </span>
            <Play size={18} fill="currentColor" className="text-gold-ink shrink-0" />
          </button>
        )}
        {infoSheet}
      </Card>
    );
  }

  return (
    <div>
      {!bare && <div className="flex items-center justify-between mb-4">
        <h1 className="font-display text-[24px] font-extrabold leading-tight">Повторение</h1>
        <button onClick={() => setInfo(true)} aria-label="Как это работает" className="w-10 h-10 rounded-xl border-[1.5px] border-line bg-card flex items-center justify-center text-muted"><Info size={19} strokeWidth={2.4} /></button>
      </div>}

      <Card className="p-4 mb-3">
        {due.length > 0 ? (
          <div className="flex items-center gap-3">
            <Mascot mood="think" size={52} />
            <div className="flex-1">
              <p className="text-[26px] font-black tabular-nums leading-none">{due.length}</p>
              <p className="text-[13.5px] text-muted mt-0.5">{plural(due.length, 'слово', 'слова', 'слов')} пора повторить</p>
            </div>
            <Button className="h-12 px-5" onClick={startReview}>Начать</Button>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <Mascot mood={all.length ? 'happy' : 'sleep'} size={52} />
            <div className="flex-1 min-w-0">
              <p className="font-extrabold text-[16px] leading-tight">{all.length ? 'Всё повторено' : 'Повторять пока нечего'}</p>
              <p className="text-[13px] text-muted leading-snug mt-0.5">{all.length ? `завтра вернутся: ${forecast.tomorrow}` : 'Слова из уроков вернутся сюда, когда начнёшь их забывать'}</p>
            </div>
            {bare && all.length > 0 && <button onClick={() => setInfo(true)} aria-label="Как работает повторение" className="w-9 h-9 shrink-0 rounded-xl flex items-center justify-center text-muted"><Info size={19} strokeWidth={2.4} /></button>}
          </div>
        )}
      </Card>

      {weak.length > 0 && (
        <Card className="px-4 py-3 mb-3 flex items-center gap-3">
          <span className="w-10 h-10 rounded-xl bg-err text-white flex items-center justify-center shrink-0"><Target size={20} strokeWidth={2.8} /></span>
          <p className="flex-1 font-bold text-[15.5px]">Слабые места <span className="text-muted font-semibold">· {weak.length}</span></p>
          <Button variant="soft" className="h-9 px-3 text-sm" onClick={startWeak}>Тренировать</Button>
        </Card>
      )}

      {startGame && (
        <button type="button" onClick={startGame} className="w-full mb-3 rounded-2xl overflow-hidden text-left btn3d [--sh:#141A33] bg-[#1B2140] text-white flex items-center gap-3 pl-4 pr-3 py-3">
          <span className="relative w-12 h-12 shrink-0 rounded-xl bg-gradient-to-b from-[#2B3A78] to-[#F2A65A] flex items-end justify-center overflow-hidden"><span className="anim-run"><Mascot size={40} /></span></span>
          <span className="flex-1 min-w-0">
            <span className="block text-[12px] font-black uppercase tracking-wider text-[#FFD27A]">Игра</span>
            <span className="block font-extrabold text-[16px] leading-tight">Бег по Кнез Михаиловој</span>
            <span className="block text-[13px] text-white/60">{store.state.games?.runner ? `рекорд ${store.state.games.runner}/20` : 'повтори слова на бегу'}</span>
          </span>
          <Play size={22} fill="currentColor" className="text-[#FFD27A] shrink-0" />
        </button>
      )}

      {info && (
        <Sheet title="Как работает повторение" onClose={() => setInfo(false)}>
          <p className="text-[15px] leading-snug">Слово возвращается, когда ты начинаешь его забывать. Ответил верно — следующий раз позже: 1 → 3 → 7 → 16 → 35 дней. Ошибся — спросим снова через 10 минут.</p>
          {all.length > 0 && (
            <div className="grid grid-cols-3 gap-2 mt-4 text-center">
              {[['позже сегодня', forecast.today], ['завтра', forecast.tomorrow], ['на неделе', forecast.week]].map(([l, n]) => (
                <div key={l} className="rounded-2xl bg-paper py-2"><p className="text-[20px] font-black tabular-nums">{n}</p><p className="text-[12px] text-muted">{l}</p></div>
              ))}
            </div>
          )}
        </Sheet>
      )}

    </div>
  );
}
