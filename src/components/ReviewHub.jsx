import React, { useState } from 'react';
import { RotateCcw, Target, BookOpen, CheckCircle2, Info } from 'lucide-react';
import { Card, Button, Sr, Sheet } from './ui.jsx';
import { PLACE_RU } from '../data/city.js';
import { dueKeys, weakKeys, keyWord } from '../lib/course.js';
import { plural } from './Home.jsx';
import Mascot from './Mascot.jsx';
import { NotebookCard } from './MyWords.jsx';

const DAY = 864e5;

export default function ReviewHub({ store, lessons, startReview, startWeak, startLessonWords, nb, go, startMine }) {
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
  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h1 className="font-display text-[24px] font-extrabold leading-tight">Повторение</h1>
        <button onClick={() => setInfo(true)} aria-label="Как это работает" className="w-10 h-10 rounded-xl border-[1.5px] border-line bg-card flex items-center justify-center text-muted"><Info size={19} strokeWidth={2.4} /></button>
      </div>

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
            <p className="font-semibold text-[16px]">{all.length ? 'Всё повторено' : 'Пока пусто'}</p>
            {all.length > 0 && <span className="ml-auto text-[13px] text-muted">завтра: {forecast.tomorrow}</span>}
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
