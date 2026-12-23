import { useRef, useState } from 'react';
import { FileUp, Trash2 } from 'lucide-react';
import { normaliseCode, parseCourseCredits, parseNumber, TERMS, type Letter, type Term } from '../engine';
import { parseTranscript, readPdfText, type TranscriptRow } from '../lib/transcript';
import { addSemester, findSemester, patchSemester } from '../state/actions';
import { uid } from '../state/model';
import { undo, update } from '../state/store';
import type { AppState, CourseRow } from '../state/types';
import { Button, GradeSelect, IconButton, Modal, Notice, toast } from './ui';

type Draft = TranscriptRow & { id: string };
const yearOk = (y: string) => parseNumber(y, { min: 1993, max: 2100, integer: true }).value !== null;
const problem = (r: Draft): string => [!r.term || !yearOk(r.year) ? 'semester' : '', parseCourseCredits(r.credits).value === null ? 'credits' : '', !r.grade ? 'grade' : ''].filter(Boolean).join(', ');

/** Adds checked rows to history. Rows whose code is already in that semester are skipped. */
export function mergeImport(s: AppState, rows: Draft[]): { state: AppState; added: number; skipped: number } {
  let state = s, added = 0, skipped = 0;
  for (const r of rows) {
    const term = r.term as Term, year = Number(r.year);
    state = addSemester(state, term, year);
    const sem = findSemester(state, term, year)!;
    if (normaliseCode(r.code) && sem.courses.some((c) => normaliseCode(c.code) === normaliseCode(r.code))) { skipped++; continue; }
    const course: CourseRow = { id: uid(), code: r.code, name: r.name, credits: r.credits, grade: r.grade as Letter, retakeOf: '' };
    state = patchSemester(state, sem.id, { courses: [...sem.courses, course] });
    added++;
  }
  return { state, added, skipped };
}

export function ImportDialog({ onClose }: { onClose: () => void }) {
  const file = useRef<HTMLInputElement>(null);
  const [text, setText] = useState(''), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const [rows, setRows] = useState<Draft[] | null>(null), [unread, setUnread] = useState<string[]>([]), [checked, setChecked] = useState(false);

  const read = (source: string) => {
    const r = parseTranscript(source);
    if (!r.rows.length) return setError('No course lines were found. Each course needs a code, credits and a letter grade on one line, for example “CSE101 Programming 3.0 A-”.');
    setError('');
    setUnread(r.unread);
    setRows(r.rows.map((x) => ({ ...x, id: uid() })));
  };
  const open = async (f: File) => {
    setError('');
    if (!/\.pdf$/i.test(f.name) && f.type !== 'application/pdf') return setError('Only PDF files can be read. For a photo or screenshot, type or paste the courses below.');
    if (f.size > 15e6) return setError('This PDF is over 15 MB. Try a smaller export.');
    setBusy(true);
    try {
      const t = await readPdfText(await f.arrayBuffer());
      if (t.replace(/\s/g, '').length < 20) setError('This PDF is a scan with no readable text. Paste or type the courses below.');
      else read(t);
    } catch {
      setError('This PDF could not be opened. It may be damaged or password protected.');
    } finally {
      setBusy(false);
    }
  };

  if (rows) {
    const patch = (id: string, p: Partial<Draft>) => { setChecked(false); setRows(rows.map((r) => (r.id === id ? { ...r, ...p } : r))); };
    const bad = rows.filter(problem).length;
    return (
      <Modal title="Check every row" onClose={onClose} wide>
        <Notice tone="warn">Compare this list with your transcript. Reading can miss or misplace grades, and nothing is saved until you confirm.</Notice>
        {unread.length > 0 && <Notice tone="bad" className="mt-3"><b>{unread.length} line(s) could not be read.</b> Add these by hand after importing: {unread.slice(0, 8).join('; ')}</Notice>}
        <ul className="mt-4 divide-y divide-line">
          {rows.map((r, i) => (
            <li key={r.id} className="py-3">
              <div className="grid grid-cols-6 items-center gap-2 md:grid-cols-[104px_1fr_72px_84px_112px_84px_44px]">
                <input className="input col-span-2 !px-2 md:col-span-1" aria-label={`Code, row ${i + 1}`} value={r.code} onChange={(e) => patch(r.id, { code: e.target.value.toUpperCase() })} />
                <input className="input col-span-4 !px-2 md:col-span-1" aria-label={`Name, row ${i + 1}`} value={r.name} onChange={(e) => patch(r.id, { name: e.target.value })} />
                <input className="input nums col-span-1 !px-2 md:col-span-1" inputMode="decimal" aria-label={`Credits, row ${i + 1}`} value={r.credits} aria-invalid={parseCourseCredits(r.credits).value === null} onChange={(e) => patch(r.id, { credits: e.target.value })} />
                <GradeSelect className="col-span-2 md:col-span-1" label={`Grade, row ${i + 1}`} value={r.grade} onChange={(grade) => patch(r.id, { grade })} />
                <select className="input col-span-3 !px-2 md:col-span-1" aria-label={`Semester, row ${i + 1}`} value={r.term} onChange={(e) => patch(r.id, { term: e.target.value as Term })}><option value="">Semester</option>{TERMS.map((t) => <option key={t}>{t}</option>)}</select>
                <input className="input nums col-span-3 !px-2 md:col-span-1" inputMode="numeric" maxLength={4} placeholder="Year" aria-label={`Year, row ${i + 1}`} value={r.year} onChange={(e) => patch(r.id, { year: e.target.value })} />
                <IconButton label={`Leave out row ${i + 1}`} className="col-span-3 justify-self-end md:col-span-1" onClick={() => { setChecked(false); setRows(rows.filter((x) => x.id !== r.id)); }}><Trash2 size={18} /></IconButton>
              </div>
              {problem(r) && <p className="mt-1 text-sm font-medium text-bad">Needs: {problem(r)}. {r.note} Fix it or leave the row out.</p>}
            </li>
          ))}
        </ul>
        {!rows.length && <p className="py-6 text-center text-muted">No rows left.</p>}
        <label className="mt-4 flex items-start gap-3 rounded-xl bg-sunken p-4 font-medium"><input type="checkbox" className="mt-0.5 size-5 accent-[#cc4e00]" checked={checked} onChange={(e) => setChecked(e.target.checked)} />I compared these rows with my transcript and they are correct.</label>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <Button onClick={() => { setRows(null); setChecked(false); }}>Back</Button>
          <Button kind="primary" disabled={!checked || !rows.length || bad > 0} onClick={() => {
            let r = { added: 0, skipped: 0 };
            update((s) => { const m = mergeImport(s, rows); r = m; return m.state; });
            toast(`${r.added} course(s) added${r.skipped ? `, ${r.skipped} already there and skipped` : ''}.`, undo);
            onClose();
          }}>Add {rows.length} to history</Button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title="Import a transcript" onClose={onClose}>
      <p className="text-muted">The file is read on your device and never uploaded. You check every row before anything is saved.</p>
      <input ref={file} type="file" accept=".pdf,application/pdf" className="sr-only" tabIndex={-1} aria-label="Transcript PDF" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) open(f); }} />
      <Button kind="primary" className="mt-4 w-full" disabled={busy} onClick={() => file.current!.click()}><FileUp size={18} />{busy ? 'Reading the PDF…' : 'Choose PDF transcript'}</Button>
      <label htmlFor="paste" className="mb-1.5 mt-5 block text-[15px] font-semibold">Or paste the text</label>
      <textarea id="paste" className="input !h-36 py-2.5 !text-[15px]" placeholder={'Autumn 2025\nCSE101 Introduction to Programming 3.0 A-\nMAT104 Calculus I 3.0 B+'} value={text} onChange={(e) => setText(e.target.value)} />
      <Button className="mt-2" disabled={!text.trim()} onClick={() => read(text)}>Read pasted text</Button>
      {error && <Notice tone="bad" className="mt-4">{error}</Notice>}
      <p className="mt-4 text-sm text-muted">Photos and scanned pages can’t be read yet. That is planned for a later version.</p>
    </Modal>
  );
}
