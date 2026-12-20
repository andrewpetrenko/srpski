import React, { useEffect, useState } from 'react';
import { Bell, BellOff } from 'lucide-react';
import { Button, cx } from './ui.jsx';
import Mascot from './Mascot.jsx';
import { pushSupported, pushPermission, enablePush, disablePush, testPush, snapshot, isIOS, isStandalone, habit, reminderHour, hh, hm } from '../lib/push.js';
import { dueKeys } from '../lib/course.js';
import { isNative } from '../lib/native.js';
import { nativeEnable, nativeCancel, nativeSchedule, nativeTest, nativePermission } from '../lib/localNotify.js';

const HOURS = [7, 8, 9, 12, 13, 17, 18, 19, 20, 21, 22];

function why() {
  if (isNative()) return null;
  if (pushSupported()) return pushPermission() === 'denied' ? 'denied' : null;
  if (isIOS() && !isStandalone()) return 'ios';
  return 'unsupported';
}

const HINT = {
  ios: 'На iPhone напоминания работают, когда приложение добавлено на экран «Домой»: «Поделиться» → «На экран Домой».',
  unsupported: 'Этот браузер не умеет показывать уведомления. Открой приложение в Chrome.',
  denied: 'Уведомления запрещены в настройках браузера. Разреши их для сайта (значок замка в адресной строке → «Уведомления»), потом включи здесь.',
};

/** Блок в настройках профиля */
export function ReminderSettings({ store }) {
  const p = store.state.push || {};
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const block = why();
  const hour = p.hour ?? 19;

  const auto = p.auto !== false;
  const hb = habit(store.state);
  // напоминания включены, но система их не пускает (новый телефон, копия из браузера, запрет в настройках)
  const [perm, setPerm] = useState('granted');
  useEffect(() => {
    if (!p.on) return;
    if (isNative()) nativePermission().then(setPerm); else setPerm(pushSupported() ? Notification.permission : 'denied');
  }, [p.on, busy]);
  const DENIED = isNative()
    ? 'Android не разрешает приложению уведомления. Открой Настройки → Приложения → Српски с Гуле → Уведомления и включи их.'
    : HINT.denied;
  const test = async () => {
    setBusy(true); setMsg('');
    const snap = snapshot(store.state, dueKeys(store.state).length);
    const r = isNative() ? await nativeTest(snap) : await testPush(reminderHour(store.state), snap);
    if (r === 'ok' && isNative()) await nativeSchedule(reminderHour(store.state), snap); // заодно пересобираем расписание
    setBusy(false);
    setMsg(r === 'ok' ? 'Отправили — уведомление придёт через пару секунд.' : r === 'denied' ? DENIED : `Не получилось отправить (${r.replace(/^error: /, '')}). Напиши автору — разберёмся.`);
  };
  const turnOn = async (patch = {}) => {
    setBusy(true); setMsg('');
    const next = { ...store.state, push: { ...p, ...patch } };
    const snap = snapshot(store.state, dueKeys(store.state).length);
    let r;
    if (isNative()) { r = await nativeEnable(); if (r === 'ok') await nativeSchedule(reminderHour(next), snap); }
    else r = await enablePush(reminderHour(next), snap);
    setBusy(false);
    if (r === 'ok') store.setPush({ on: true, asked: true, hour, ...patch });
    else setMsg(r === 'denied' ? (isNative() ? 'Android не разрешает приложению уведомления. Открой Настройки → Приложения → Српски с Гуле → Уведомления и включи их.' : HINT.denied) : 'Не получилось подключиться. Проверь интернет и попробуй ещё раз.');
  };
  const turnOff = async () => { setBusy(true); if (isNative()) await nativeCancel(); else await disablePush(); store.setPush({ on: false }); setBusy(false); };

  return (
    <div>
      <p className="text-[13px] font-bold text-muted mb-1.5">Напоминание о занятиях</p>
      {block && !p.on ? <p className="text-[13.5px] text-muted leading-snug">{HINT[block]}</p> : (
        <>
          <div className="flex items-center gap-2">
            <button type="button" disabled={busy} onClick={() => (p.on ? turnOff() : turnOn())}
              className={cx('h-11 px-3.5 rounded-xl border-[1.5px] font-bold text-[15px] inline-flex items-center gap-2 transition', p.on ? 'border-accent bg-accent-soft text-accent-ink' : 'border-line bg-card')}>
              {p.on ? <Bell size={17} /> : <BellOff size={17} />}{p.on ? 'Включено' : 'Выключено'}
            </button>
            {p.on && !auto && (
              <select value={hour} disabled={busy} onChange={(e) => turnOn({ hour: Number(e.target.value) })} aria-label="Время напоминания"
                className="h-11 px-3 rounded-xl border-[1.5px] border-line bg-card font-bold text-[15px]">
                {HOURS.map((h) => <option key={h} value={h}>{hh(h)}</option>)}
              </select>
            )}
          </div>
          {p.on && (
            <label className="flex items-center gap-2.5 mt-2.5 cursor-pointer">
              <input type="checkbox" checked={auto} disabled={busy} onChange={(e) => turnOn({ auto: e.target.checked })} className="w-5 h-5 accent-[#2D6CDF]" />
              <span className="text-[14.5px] font-semibold">Подстраиваться под мою привычку</span>
            </label>
          )}
          <p className="text-[12.5px] text-muted mt-1.5 leading-snug">
            {!p.on ? 'Одно уведомление в день — только если ты ещё не занимался.'
              : auto && hb ? `Гуле напоминает около ${hh(hb.hour)} — обычно ты занимаешься в ${hm(hb.typical)}. `
              : auto ? `Пока занятий мало — напоминаем в ${hh(hour)}. Через несколько занятий подстроимся под твоё время. `
              : 'Раз в день, только если ты ещё не занимался. '}
            {p.on && <button type="button" disabled={busy} className="underline" onClick={test}>Проверить</button>}
          </p>
          {p.on && perm !== 'granted' && !msg && (
            <div className="mt-2 rounded-xl bg-warn-soft text-warn-ink px-3 py-2.5 text-[13.5px] font-semibold leading-snug">
              Уведомления сейчас не приходят: нет разрешения.
              <button type="button" disabled={busy} onClick={() => turnOn()} className="block mt-1.5 font-extrabold underline">Разрешить уведомления</button>
            </div>
          )}
          {msg && <p className="text-[13px] font-semibold text-muted mt-1">{msg}</p>}
        </>
      )}
    </div>
  );
}

/** Предложение после занятия: «Напомнить завтра?» — показываем один раз */
export function ReminderNudge({ store }) {
  const p = store.state.push || {};
  const [state, setState] = useState('ask');
  const hour = 19;
  if (p.on || p.asked || (!isNative() && (!pushSupported() || pushPermission() === 'denied'))) return state === 'done' ? <Done /> : null;

  const yes = async () => {
    setState('busy');
    const snap = snapshot(store.state, dueKeys(store.state).length);
    let r;
    if (isNative()) { r = await nativeEnable(); if (r === 'ok') await nativeSchedule(reminderHour(store.state), snap); }
    else r = await enablePush(reminderHour(store.state), snap);
    store.setPush(r === 'ok' ? { on: true, hour, auto: true, asked: true } : { asked: true });
    setState(r === 'ok' ? 'done' : 'no');
  };
  if (state === 'no') return null;
  return (
    <div className="mt-4 w-full rounded-2xl bg-card chunk p-3.5 text-left anim-pop">
      <div className="flex items-center gap-3">
        <Mascot mood="hello" size={46} />
        <div className="flex-1 min-w-0">
          <p className="font-bold text-[15.5px] leading-tight">Напомнить, если забудешь?</p>
          <p className="text-[13px] text-muted leading-snug">Гуле подстроится под время, когда ты обычно занимаешься, и напишет, только если в этот день занятия не было.</p>
        </div>
      </div>
      <div className="flex items-center gap-2 mt-3">
        <Button className="flex-1 h-11 px-3" onClick={yes} disabled={state === 'busy'}><Bell size={17} /> Напоминать</Button>
        <button type="button" onClick={() => { store.setPush({ asked: true }); setState('no'); }} className="h-11 px-2.5 text-[14px] font-bold text-muted">Не надо</button>
      </div>
    </div>
  );
}

function Done() {
  return <p className="mt-4 text-[14px] font-semibold text-ok-ink inline-flex items-center gap-1.5"><Bell size={16} /> Готово — Гуле напомнит, если забудешь</p>;
}
