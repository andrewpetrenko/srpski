import React, { useState } from 'react';
import { X } from 'lucide-react';
import { Button, Segmented, Sr, cx } from './ui.jsx';
import Mascot from './Mascot.jsx';
import { COUNTRIES, NATIONALITY, JOBS, CITIES, aboutSentences } from '../data/life.js';

const Select = ({ label, value, onChange, options }) => (
  <label className="block">
    <span className="text-[13px] font-extrabold text-muted">{label}</span>
    <select value={value} onChange={(e) => onChange(Number(e.target.value))} className="mt-1 w-full h-12 rounded-2xl chunk bg-card px-3 text-[16px] font-bold outline-none focus:!border-accent">
      {options.map((o, i) => <option key={i} value={i}>{o}</option>)}
    </select>
  </label>
);

/** Конструктор «О себе»: по анкете собираются личные фразы для занятия */
export default function ProfileModal({ store, onClose, onSaved }) {
  const [p, setP] = useState(store.state.profile || { name: '', g: 'm', country: 0, nat: 0, job: 0, city: 0 });
  const set = (k) => (v) => setP((x) => ({ ...x, [k]: v }));
  const g = p.g === 'f' ? 1 : 0;
  const preview = p.name.trim() ? aboutSentences({ ...p, name: p.name.trim() }) : [];

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-ink/40 sm:p-6" onClick={onClose}>
      <div className="bg-paper w-full sm:max-w-lg max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-3xl" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="О себе">
        <div className="flex items-center gap-2 px-5 pt-4 pb-2">
          <Mascot size={44} />
          <div className="flex-1"><p className="font-black text-[19px] leading-tight">Расскажи о себе</p><p className="text-[13px] text-muted font-bold">Из ответов соберу фразы про тебя</p></div>
          <button onClick={onClose} className="w-9 h-9 rounded-full hover:bg-ink/[.05] flex items-center justify-center" aria-label="Закрыть"><X size={19} /></button>
        </div>
        <div className="px-5 pb-5 overflow-y-auto space-y-3">
          <label className="block">
            <span className="text-[13px] font-extrabold text-muted">Как тебя зовут (так, как представляешься сербам)</span>
            <input value={p.name} onChange={(e) => set('name')(e.target.value)} placeholder="Андреј" lang="sr" className="mt-1 w-full h-12 rounded-2xl chunk bg-card px-3 text-[16px] font-bold outline-none focus:!border-accent" />
          </label>
          <div>
            <span className="text-[13px] font-extrabold text-muted block mb-1">Род — для окончаний</span>
            <Segmented value={p.g} onChange={(v) => setP((x) => ({ ...x, g: v, nat: 0 }))} options={[{ value: 'm', label: 'Мужской' }, { value: 'f', label: 'Женский' }]} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Select label="Откуда" value={p.country} onChange={set('country')} options={COUNTRIES.map((c) => c.ru)} />
            <Select label="Национальность" value={p.nat} onChange={set('nat')} options={NATIONALITY[p.g].map((c) => c.ru)} />
            <Select label="Профессия" value={p.job} onChange={set('job')} options={JOBS.map((j) => j.ru[g])} />
            <Select label="Где живёшь" value={p.city} onChange={set('city')} options={CITIES.map((c) => c.ru.replace(/е$/, 'е'))} />
          </div>
          {preview.length > 0 && (
            <div className="rounded-2xl bg-card chunk p-4">
              <p className="text-[13px] font-black text-accent-ink uppercase tracking-wide mb-1.5">Твоя история</p>
              {preview.map((x, i) => <p key={i} className="text-[15.5px] font-bold"><Sr text={x.sr} /> <span className="text-muted font-semibold text-[13.5px]">— {x.ru}</span></p>)}
            </div>
          )}
          <Button className="w-full h-14 text-[17px]" disabled={!p.name.trim()} onClick={() => { store.setProfile({ ...p, name: p.name.trim() }); onSaved?.(); }}>
            Сохранить
          </Button>
        </div>
      </div>
    </div>
  );
}
