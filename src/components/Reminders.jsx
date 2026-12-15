import React, { useState } from 'react';
import { Bell, BellOff } from 'lucide-react';
import { Button, cx } from './ui.jsx';
import Mascot from './Mascot.jsx';
import { pushSupported, pushPermission, enablePush, disablePush, testPush, snapshot, isIOS, isStandalone } from '../lib/push.js';
import { dueKeys } from '../lib/course.js';

const HOURS = [7, 8, 9, 12, 13, 17, 18, 19, 20, 21, 22];
const hh = (h) => `${String(h).padStart(2, '0')}:00`;

function why() {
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

  const turnOn = async (h = hour) => {
    setBusy(true); setMsg('');
    const r = await enablePush(h, snapshot(store.state, dueKeys(store.state).length));
    setBusy(false);
    if (r === 'ok') store.setPush({ on: true, hour: h, asked: true });
    else setMsg(r === 'denied' ? HINT.denied : 'Не получилось подключиться. Проверь интернет и попробуй ещё раз.');
  };
  const turnOff = async () => { setBusy(true); await disablePush(); store.setPush({ on: false }); setBusy(false); };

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
            {p.on && (
              <select value={hour} disabled={busy} onChange={(e) => turnOn(Number(e.target.value))} aria-label="Время напоминания"
                className="h-11 px-3 rounded-xl border-[1.5px] border-line bg-card font-bold text-[15px]">
                {HOURS.map((h) => <option key={h} value={h}>{hh(h)}</option>)}
              </select>
            )}
          </div>
          <p className="text-[12.5px] text-muted mt-1.5 leading-snug">
            {p.on ? 'Раз в день, только если ты ещё не занимался. ' : 'Одно уведомление в день, в выбранное время. '}
            {p.on && <button type="button" className="underline" onClick={async () => setMsg((await testPush()) ? 'Отправили — уведомление придёт через пару секунд.' : 'Не получилось отправить.')}>Проверить</button>}
          </p>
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
  const [hour, setHour] = useState(19);
  if (p.on || p.asked || !pushSupported() || pushPermission() === 'denied') return state === 'done' ? <Done hour={hour} /> : null;

  const yes = async () => {
    setState('busy');
    const r = await enablePush(hour, snapshot(store.state, dueKeys(store.state).length));
    store.setPush(r === 'ok' ? { on: true, hour, asked: true } : { asked: true });
    setState(r === 'ok' ? 'done' : 'no');
  };
  if (state === 'no') return null;
  return (
    <div className="mt-4 w-full rounded-2xl bg-card chunk p-3.5 text-left anim-pop">
      <div className="flex items-center gap-3">
        <Mascot mood="hello" size={46} />
        <div className="flex-1 min-w-0">
          <p className="font-bold text-[15.5px] leading-tight">Напомнить завтра?</p>
          <p className="text-[13px] text-muted leading-snug">Одно уведомление в день — только если ты ещё не занимался.</p>
        </div>
      </div>
      <div className="flex items-center gap-2 mt-3">
        <select value={hour} onChange={(e) => setHour(Number(e.target.value))} aria-label="Время напоминания" className="h-11 px-2.5 rounded-xl border-[1.5px] border-line bg-card font-bold text-[15px]">
          {HOURS.map((h) => <option key={h} value={h}>{hh(h)}</option>)}
        </select>
        <Button className="flex-1 h-11 px-3" onClick={yes} disabled={state === 'busy'}><Bell size={17} /> Напоминать</Button>
        <button type="button" onClick={() => { store.setPush({ asked: true }); setState('no'); }} className="h-11 px-2.5 text-[14px] font-bold text-muted">Не надо</button>
      </div>
    </div>
  );
}

function Done({ hour }) {
  return <p className="mt-4 text-[14px] font-semibold text-ok-ink inline-flex items-center gap-1.5"><Bell size={16} /> Гуле напомнит завтра в {hh(hour)}</p>;
}
