import { useState } from 'react';
import { ChevronDown, FileUp, Pencil, Plus, Trash2 } from 'lucide-react';
import { extremes, fmt2, fmtCgpaChange, fmtChange, fmtCreditChange, fmtCredits, semesterLabel, type HistoryPoint } from '../engine';
import { TrendChart } from '../components/Charts';
import { CourseTable } from '../components/CourseTable';
import { loadSample } from '../components/DataDialog';
import { ImportDialog } from '../components/ImportDialog';
import { SemesterPicker } from '../components/SemesterPicker';
import { ExportButtons, PolicyPicker } from '../components/tools';
import { Button, confirmAction, Empty, IconButton, Notice, PageHead, StatusTag, toast } from '../components/ui';
import { addSemester, findSemester, patchSemester } from '../state/actions';
import { blankRow } from '../state/model';
import { readCourses, selectHistory } from '../state/selectors';
import { getState, undo, update, useAppState } from '../state/store';
import { OpeningFields } from './Calculator';

export function History() {
  const s = useAppState();
  const h = selectHistory(s), ex = extremes(h.points);
  const [adding, setAdding] = useState(false), [importing, setImporting] = useState(false);
  const [open, setOpen] = useState<string | null>(null), [renaming, setRenaming] = useState<string | null>(null);
  const editing = s.semesters.find((x) => x.id === renaming);
  const openingUsed = !!(s.opening.cgpa || s.opening.credits);

  return (
    <>
      <PageHead title="Academic History" actions={<><ExportButtons kind="history" /><Button onClick={() => setImporting(true)}><FileUp size={18} />Import transcript</Button><Button kind="primary" onClick={() => setAdding(true)}><Plus size={18} />Add semester</Button></>}>Your actual record, semester by semester. It saves in this browser as you type.</PageHead>

      {!h.semesters.length ? (
        <Empty title="No semesters saved yet" actions={<><Button kind="primary" onClick={() => setAdding(true)}><Plus size={18} />Add semester</Button><Button onClick={loadSample}>Try sample data</Button></>}>Add a semester here, import a transcript, or save one from the CGPA Calculator.</Empty>
      ) : (
        <>
          <section className="panel p-5 sm:p-6">
            <div className="mb-5 flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
              {([['CGPA', fmt2(h.total.cgpa)], ['CGPA credits', fmtCredits(h.total.cgpaCredits)], ['Attempted credits', fmtCredits(h.total.attempted)], ['Earned credits', h.total.earned === null ? 'Not given' : fmtCredits(h.total.earned)]] as const).map(([k, v], i) => (
                <div key={k}><p className="text-[15px] text-muted">{k}</p><p className={`big mt-1 ${i ? 'text-3xl' : 'text-[52px] text-link'}`} data-testid={`history-${k}`}>{v}</p></div>
              ))}
              <StatusTag status="Actual" />
            </div>
            {h.points.length > 1 ? <TrendChart points={h.points} /> : <p className="rounded-xl bg-sunken p-4 text-muted">Add a second semester to see your GPA and CGPA trend.</p>}
          </section>

          <section className="mt-8">
            <h2 className="mb-4 text-2xl">Semesters</h2>
            <ul className="space-y-3">
              {h.semesters.map((sem, i) => {
                const p = h.points[i], isOpen = open === sem.id, bad = readCourses(sem.courses).incomplete;
                return (
                  <li key={sem.id} className="panel">
                    <div className="flex items-center gap-1 py-2 pl-2 pr-2 sm:pr-4">
                      <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : sem.id)} className="grid flex-1 grid-cols-3 items-center gap-x-4 gap-y-1 rounded-xl p-3 text-left hover:bg-sunken sm:grid-cols-[1.7fr_1fr_1fr_1fr]">
                        <span className="col-span-3 flex flex-wrap items-center gap-x-3 sm:col-span-1"><ChevronDown size={19} aria-hidden className={`-mr-1 text-muted transition-transform ${isOpen ? 'rotate-180' : ''}`} /><b className="font-display text-lg">{p.label}</b>
                          {ex.highest.includes(sem.id) && <span className="text-sm font-semibold text-good">Highest GPA</span>}{ex.lowest.includes(sem.id) && <span className="text-sm font-semibold text-warn">Lowest GPA</span>}</span>
                        <span className="nums"><span className="block text-sm text-muted">GPA</span><b>{fmt2(p.stats.gpa)}</b></span>
                        <span className="nums"><span className="block text-sm text-muted">CGPA</span><b>{fmt2(p.total.cgpa)}</b></span>
                        <span className="nums"><span className="block text-sm text-muted">Earned / taken</span><b>{fmtCredits(p.stats.earned)} / {fmtCredits(p.stats.attempted)}</b></span>
                      </button>
                      <div className="flex max-sm:flex-col">
                        <IconButton label={`Change semester of ${p.label}`} onClick={() => setRenaming(sem.id)}><Pencil size={18} /></IconButton>
                        <IconButton label={`Delete ${p.label}`} onClick={async () => {
                          if (!(await confirmAction({ title: `Delete ${p.label}?`, body: `This removes its ${sem.courses.length} course(s) from your record.`, action: 'Delete semester', danger: true }))) return;
                          update((x) => ({ ...x, semesters: x.semesters.filter((y) => y.id !== sem.id) }));
                          toast(`${p.label} deleted.`, undo);
                        }}><Trash2 size={18} /></IconButton>
                      </div>
                    </div>
                    {isOpen && (
                      <div className="border-t border-line p-4 sm:p-6">
                        <CourseTable rows={sem.courses} showErrors allowRetake={h.opening.credits > 0}
                          onChange={(courses, key) => update((x) => patchSemester(x, sem.id, { courses }), key)} />
                        <p className="nums mt-4 text-[15px] text-muted">Quality points {fmt2(p.stats.qualityPoints)}. Changes save automatically.</p>
                      </div>
                    )}
                    {bad > 0 && <Notice tone="warn" className="m-4 mt-0">{bad} course(s) here need credits or a grade and aren’t counted.</Notice>}
                  </li>
                );
              })}
            </ul>
            {h.total.replaced > 0 && <Notice className="mt-4">{h.total.replaced} earlier attempt(s) of retaken courses are left out of the CGPA by your retake setting. Courses are matched by code.</Notice>}
            {h.total.inconsistent && <Notice tone="bad" className="mt-4">Your retakes don’t fit the starting record below. Check its CGPA and credits.</Notice>}
          </section>

          {h.points.length > 1 && <Compare points={h.points} />}
        </>
      )}

      <div className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <section className="panel p-5 sm:p-6">
          <h2 className="mb-1 text-xl">Starting record</h2>
          <p className="mb-4 text-[15px] text-muted">For credits from before your first semester listed here. {openingUsed && h.semesters.length ? 'Don’t include semesters listed above, or they count twice.' : 'Leave blank if every semester is listed.'}</p>
          <OpeningFields />
        </section>
        <section className="panel p-5 sm:p-6"><PolicyPicker /></section>
      </div>

      {adding && <SemesterPicker title="Add a semester" action="Add semester" onClose={() => setAdding(false)} onPick={(term, year) => {
        update((x) => addSemester(x, term, year, [blankRow(), blankRow(), blankRow(), blankRow()]));
        setOpen(findSemester(getState(), term, year)!.id);
        setAdding(false);
      }} />}
      {editing && <SemesterPicker title={`Change ${semesterLabel(editing)}`} action="Save" initial={editing} onClose={() => setRenaming(null)} onPick={(term, year) => { update((x) => patchSemester(x, editing.id, { term, year })); setRenaming(null); }} />}
      {importing && <ImportDialog onClose={() => setImporting(false)} />}
    </>
  );
}

function Compare({ points }: { points: HistoryPoint[] }) {
  const [ids, setIds] = useState([points.at(-2)!.id, points.at(-1)!.id]);
  const a = points.find((p) => p.id === ids[0]) ?? points.at(-2)!, b = points.find((p) => p.id === ids[1]) ?? points.at(-1)!;
  const rows: [string, string, string, string][] = [
    ['GPA', fmt2(a.stats.gpa), fmt2(b.stats.gpa), fmtCgpaChange(a.stats.gpa, b.stats.gpa)],
    ['CGPA after', fmt2(a.total.cgpa), fmt2(b.total.cgpa), fmtCgpaChange(a.total.cgpa, b.total.cgpa)],
    ['Quality points', fmt2(a.stats.qualityPoints), fmt2(b.stats.qualityPoints), fmtChange(b.stats.qualityPoints - a.stats.qualityPoints)],
    ['Credits taken', fmtCredits(a.stats.attempted), fmtCredits(b.stats.attempted), fmtCreditChange(b.stats.attempted - a.stats.attempted)],
    ['Credits earned', fmtCredits(a.stats.earned), fmtCredits(b.stats.earned), fmtCreditChange(b.stats.earned - a.stats.earned)],
    ['Courses', String(a.stats.courses), String(b.stats.courses), fmtCreditChange(b.stats.courses - a.stats.courses)],
  ];
  const pick = (i: 0 | 1, sel: HistoryPoint) => (
    <select aria-label={i ? 'Second semester' : 'First semester'} className="input font-semibold" value={sel.id} onChange={(e) => setIds(i ? [a.id, e.target.value] : [e.target.value, b.id])}>
      {points.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
    </select>
  );
  return (
    <section className="panel mt-8 p-5 sm:p-6">
      <h2 className="mb-4 text-2xl">Compare two semesters</h2>
      <div className="mb-3 grid max-w-xl grid-cols-2 gap-3">{pick(0, a)}{pick(1, b)}</div>
      <table className="data"><thead><tr><th /><th className="r">{a.label}</th><th className="r">{b.label}</th><th className="r">Change</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r[0]}><td className="font-semibold">{r[0]}</td><td className="r">{r[1]}</td><td className="r">{r[2]}</td><td className={`r font-bold ${r[3].startsWith('+') ? 'text-good' : r[3].startsWith('−') ? 'text-bad' : ''}`}>{r[3]}</td></tr>)}</tbody></table>
    </section>
  );
}
