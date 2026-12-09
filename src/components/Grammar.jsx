import React from 'react';
import { AlertTriangle, Info } from 'lucide-react';
import { Rich, Sr, SpeakBtn, Card } from './ui.jsx';

export default function Grammar({ lesson }) {
  return (
    <div className="space-y-4">
      {lesson.grammar.map((g, i) => <GrammarCard key={i} g={g} />)}

      {lesson.falseFriends?.length > 0 && (
        <section className="pt-4">
          <div className="flex items-center gap-2 mb-1">
            <AlertTriangle size={18} className="text-warn" />
            <h3 className="text-[18px] font-semibold">Ложные друзья переводчика</h3>
          </div>
          <p className="text-muted text-[15px] mb-3">Слова, которые выглядят знакомо, но значат другое.</p>
          <div className="grid sm:grid-cols-2 gap-3">
            {lesson.falseFriends.map((f, i) => (
              <Card key={i} className="p-4">
                <div className="flex items-center justify-between gap-2">
                  <Sr text={f.sr} className="text-[18px] font-semibold" />
                  <SpeakBtn text={f.sr} size={16} className="w-8 h-8" />
                </div>
                <dl className="mt-1 text-[14.5px] grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5">
                  <dt className="text-faint">кажется</dt><dd className="text-muted line-through decoration-err/50">{f.looks}</dd>
                  <dt className="text-faint">значит</dt><dd className="font-medium text-ok-ink">{f.means}</dd>
                </dl>
                {f.note && <p className="text-[13.5px] text-muted mt-2"><Rich text={f.note} /></p>}
              </Card>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export function GrammarCard({ g, className }) {
  return (
    <Card className={"p-5 " + (g.culture ? '!border-gold/60 bg-gold-soft/40 ' : '') + (className || "")}>
      {g.culture && <p className="text-[12px] font-black uppercase tracking-wider text-gold-ink mb-1">Српска култура</p>}
          <h3 className="text-[18px] font-semibold mb-2">{g.title}</h3>
          {g.text && <p className="text-[15.5px] leading-relaxed text-ink/85"><Rich text={g.text} /></p>}

          {g.schema && (
            <div className="mt-3 rounded-xl bg-paper px-4 py-3 space-y-1.5">
              {g.schema.map((s, k) => <p key={k} className="text-[15.5px]"><Rich text={s} /></p>)}
            </div>
          )}

          {g.table && (
            <div className="mt-3 overflow-x-auto -mx-1 px-1">
              <table className="w-full text-[15px] border-collapse">
                <thead>
                  <tr>{g.table.head.map((h, k) => <th key={k} className="text-left font-medium text-muted text-[13px] pb-2 pr-3 border-b border-line align-bottom"><Rich text={h} /></th>)}</tr>
                </thead>
                <tbody>
                  {g.table.rows.map((r, k) => (
                    <tr key={k} className="border-b border-line/60 last:border-0">
                      {r.map((c, j) => <td key={j} className={'py-2 pr-3 align-top ' + (j === 0 && g.table.head[0] === '' ? 'text-muted text-[13px] whitespace-nowrap' : '')}><Rich text={c} /></td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {g.examples && (
            <ul className="mt-3 space-y-2">
              {g.examples.map((e, k) => (
                <li key={k} className="flex items-start gap-2">
                  <div className="flex-1">
                    <Sr text={e.sr} className="block text-[15.5px]" />
                    <span className="block text-[14px] text-muted">{e.ru}</span>
                  </div>
                  <SpeakBtn text={e.sr} size={16} className="w-8 h-8" />
                </li>
              ))}
            </ul>
          )}

          {g.note && (
            <p className="mt-3 flex gap-2 text-[14.5px] text-ink/80 bg-accent-soft/60 rounded-xl px-3 py-2.5">
              <Info size={17} className="text-accent-ink shrink-0 mt-0.5" />
              <span><Rich text={g.note} /></span>
            </p>
          )}
        </Card>
  );
}
