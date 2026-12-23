import { useState, type ReactNode } from 'react';
import { compareSemesters, parseNumber, semesterLabel, TERMS, type Term } from '../engine';
import { findSemester } from '../state/actions';
import { useAppState } from '../state/store';
import { Button, Field, Modal } from './ui';

/** The semester after the newest saved one, or the current one by date. */
function suggest(semesters: { term: Term; year: number }[]): { term: Term; year: number } {
  const last = [...semesters].sort(compareSemesters).at(-1);
  if (last) {
    const i = TERMS.indexOf(last.term);
    return i === 2 ? { term: 'Spring', year: last.year + 1 } : { term: TERMS[i + 1], year: last.year };
  }
  const d = new Date();
  return { term: TERMS[Math.min(2, Math.floor(d.getMonth() / 4))], year: d.getFullYear() };
}

export function SemesterPicker({ title, action, initial, onPick, onClose, children }: { title: string; action: string; initial?: { id: string; term: Term; year: number }; onPick: (term: Term, year: number) => void; onClose: () => void; children?: ReactNode }) {
  const s = useAppState();
  const [first] = useState(() => initial ?? suggest(s.semesters));
  const [term, setTerm] = useState<Term>(first.term), [year, setYear] = useState(String(first.year));
  const y = parseNumber(year, { min: 1993, max: 2100, integer: true, name: 'Year' });
  const taken = y.value !== null ? findSemester(s, term, y.value) : undefined;
  const clash = taken && taken.id !== initial?.id;
  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); if (y.value !== null && !clash) onPick(term, y.value); }}>
        <div className="grid grid-cols-2 gap-4">
          <div><label htmlFor="term" className="mb-1.5 block text-[15px] font-semibold">Semester</label>
            <select id="term" className="input" value={term} onChange={(e) => setTerm(e.target.value as Term)}>{TERMS.map((t) => <option key={t}>{t}</option>)}</select></div>
          <Field label="Year" inputMode="numeric" maxLength={4} value={year} onChange={(e) => setYear(e.target.value)} error={y.error} />
        </div>
        {clash && <p role="alert" className="mt-3 font-medium text-bad">{semesterLabel(taken)} is already saved. Edit it in Academic History, or choose another semester.</p>}
        {children && <div className="mt-4 text-[15px] text-muted">{children}</div>}
        <div className="mt-6 flex justify-end gap-2"><Button onClick={onClose}>Cancel</Button><Button kind="primary" type="submit" disabled={y.value === null || !!clash}>{action}</Button></div>
      </form>
    </Modal>
  );
}
