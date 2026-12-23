import { useState } from 'react';
import { fmt2, GRADE_SCALE, gradePoint, letterForMark, parseNumber } from '../engine';
import { GREEN_BOOK } from '../components/tools';
import { Field, PageHead } from '../components/ui';

export function Grading() {
  const [mark, setMark] = useState('');
  const m = parseNumber(mark, { max: 100, name: 'Mark' });
  const letter = m.value === null ? null : letterForMark(m.value);
  return (
    <>
      <PageHead title="IUB Grading System">Every calculation in this app uses this scale.</PageHead>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section className="panel overflow-hidden">
          <table className="data"><caption className="sr-only">IUB marks, letter grades and grade points</caption>
            <thead><tr><th className="!pl-5">Letter grade</th><th>Marks</th><th className="hidden w-2/5 sm:table-cell" aria-hidden /><th className="r !pr-5">Grade point</th></tr></thead>
            <tbody>{GRADE_SCALE.map((g) => (
              <tr key={g.letter} className={letter === g.letter ? 'bg-good-bg' : ''} aria-current={letter === g.letter || undefined}>
                <td className="!pl-5 font-display text-2xl font-extrabold">{g.letter}</td>
                <td className="nums">{g.min}–{g.max}</td>
                <td className="hidden sm:table-cell" aria-hidden><div className="h-2 rounded-full bg-sunken"><div className="h-2 rounded-full bg-brand" style={{ width: `${g.point * 25}%` }} /></div></td>
                <td className="r !pr-5 text-lg font-bold">{fmt2(g.point)}</td>
              </tr>
            ))}</tbody></table>
        </section>
        <aside className="space-y-6">
          <section className="on-brand rounded-2xl bg-deep p-5 text-white sm:p-6">
            <h2 className="mb-4 text-xl">Find a grade from a mark</h2>
            <Field label="Mark out of 100" inputMode="decimal" maxLength={6} placeholder="e.g. 78" value={mark} onChange={(e) => setMark(e.target.value)} aria-invalid={!!m.error} />
            <p className="mt-4 min-h-14" aria-live="polite">{m.error ?? (letter ? <><span className="big text-[56px]">{letter}</span><span className="nums ml-3 text-lg">{fmt2(gradePoint(letter))} grade points</span></> : 'Type a mark to see its letter grade.')}</p>
          </section>
          <section className="panel p-5 text-[15px] sm:p-6">
            <h2 className="mb-2 text-xl">How it’s calculated</h2>
            <p><b>Quality points</b> are course credits × grade point.</p>
            <p className="mt-2"><b>GPA</b> is a semester’s quality points ÷ its credits.</p>
            <p className="mt-2"><b>CGPA</b> is all counted quality points ÷ all counted credits.</p>
            <p className="mt-3 text-muted">An F counts in the CGPA with 0 points but earns no credits. Only displayed results are rounded.</p>
            <p className="mt-3"><a className="font-semibold text-link underline" href={GREEN_BOOK} target="_blank" rel="noreferrer">IUB Green Book, Autumn 2026</a></p>
          </section>
        </aside>
      </div>
    </>
  );
}
