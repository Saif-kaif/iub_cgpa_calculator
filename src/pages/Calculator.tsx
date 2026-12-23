import { useState } from 'react';
import { RotateCcw, Save } from 'lucide-react';
import { fmt2, fmtCgpaChange, fmtCredits, normaliseCode, semesterLabel } from '../engine';
import { CourseTable } from '../components/CourseTable';
import { RetakeTable } from '../components/RetakeTable';
import { GradeRuler } from '../components/GradeRuler';
import { SemesterPicker } from '../components/SemesterPicker';
import { ExportButtons, PolicyPicker } from '../components/tools';
import { Button, confirmAction, Field, Notice, PageHead, StatusTag, toast } from '../components/ui';
import { saveCurrentSemester } from '../state/actions';
import { blankRetake, blankRow } from '../state/model';
import { isRetakeStarted, isStarted, readOpening, savedCourses, selectCalculator } from '../state/selectors';
import { undo, update, useAppState } from '../state/store';

export function OpeningFields() {
  const s = useAppState();
  const { errors } = readOpening(s.opening);
  const set = (k: 'cgpa' | 'credits' | 'earned') => (e: { target: { value: string } }) => update((x) => ({ ...x, opening: { ...x.opening, [k]: e.target.value } }), `opening-${k}`);
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <Field label="Previous CGPA" inputMode="decimal" placeholder="e.g. 3.25" maxLength={6} value={s.opening.cgpa} error={errors.cgpa} hint="0.00 to 4.00" onChange={set('cgpa')} />
      <Field label="Credits in that CGPA" inputMode="decimal" placeholder="e.g. 60" maxLength={6} value={s.opening.credits} error={errors.credits} hint="Failed courses count here." onChange={set('credits')} />
      <Field label="Earned credits (optional)" inputMode="decimal" placeholder="e.g. 57" maxLength={6} value={s.opening.earned} error={errors.earned} hint="Passed courses only. Doesn’t affect CGPA." onChange={set('earned')} />
    </div>
  );
}

export function Calculator() {
  const s = useAppState();
  const calc = selectCalculator(s), known = savedCourses(s);
  const [saving, setSaving] = useState(false), [showErrors, setShowErrors] = useState(false);
  const { semester, before, after } = calc;
  const hasBefore = before.cgpa !== null;
  const has = calc.courses.length > 0;

  const reset = async () => {
    if ((s.current.some(isStarted) || s.retakes.some(isRetakeStarted)) && !(await confirmAction({ title: 'Reset this semester?', body: 'This clears the courses and retakes in the calculator. Your saved semesters and previous CGPA stay.', action: 'Reset everything here', danger: true }))) return;
    update((x) => ({ ...x, current: [blankRow(), blankRow(), blankRow(), blankRow()], retakes: [blankRetake()] }));
    setShowErrors(false);
    toast('Courses and retakes cleared.', undo);
  };

  return (
    <>
      <PageHead title="CGPA & Retake Calculator" actions={<ExportButtons kind="calculator" />}>Add your new courses and your retakes. Both count in one CGPA, updated as you type.</PageHead>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          <section className="panel p-5 sm:p-6">
            <h2 className="mb-4 text-xl">Before this semester</h2>
            {s.semesters.length ? (
              <p>Your {s.semesters.length} saved semester{s.semesters.length > 1 ? 's' : ''} give a CGPA of <b className="nums">{fmt2(before.cgpa)}</b> over <b className="nums">{fmtCredits(before.cgpaCredits)}</b> CGPA credits. <a href="#history" className="font-semibold text-link underline">Edit in Academic History</a></p>
            ) : (
              <><OpeningFields /><p className="mt-4 text-[15px] text-muted">First semester? Leave these blank.</p></>
            )}
          </section>
          <section className="panel p-5 sm:p-6">
            <h2 className="mb-1 text-xl">New courses</h2>
            <p className="mb-4 text-[15px] text-muted">Courses you are taking for the first time.</p>
            <CourseTable rows={s.current} showErrors={showErrors} allowRetake={false}
              earlier={(code) => { const k = normaliseCode(code); return k ? known.find((c) => normaliseCode(c.code) === k) : undefined; }}
              onChange={(current, key) => update((x) => ({ ...x, current }), key)} />
            {calc.incomplete > 0 && <Notice tone="warn" className="mt-4">{calc.incomplete} course{calc.incomplete > 1 ? 's are' : ' is'} missing valid credits or a grade, so {calc.incomplete > 1 ? 'they aren’t' : 'it isn’t'} counted yet.</Notice>}
          </section>
          <section id="retakes" className="panel p-5 sm:p-6">
            <h2 className="mb-1 text-xl">Retakes</h2>
            <p className="mb-4 text-[15px] text-muted">Courses already inside your previous CGPA that you are repeating. Choose the old and the new grade.</p>
            <RetakeTable />
            {calc.incompleteRetakes > 0 && <Notice tone="warn" className="mt-4">{calc.incompleteRetakes} retake{calc.incompleteRetakes > 1 ? 's need' : ' needs'} credits and both grades before {calc.incompleteRetakes > 1 ? 'they count' : 'it counts'}.</Notice>}
            {after.inconsistent && <Notice tone="bad" className="mt-4">{before.cgpaCredits > 0 ? 'The retakes don’t fit your previous CGPA. Check the previous grades and the previous credits.' : 'Enter your previous CGPA and credits first. A retake replaces a grade that is already in them.'}</Notice>}
          </section>
          <section className="panel p-5 sm:p-6">
            <div className="flex flex-wrap gap-2">
              <Button kind="primary" disabled={!has || after.inconsistent} onClick={() => { if (calc.incomplete || calc.incompleteRetakes) { setShowErrors(true); toast('Finish or remove the incomplete rows first.'); } else setSaving(true); }}><Save size={18} />Save to Academic History</Button>
              <Button onClick={reset}><RotateCcw size={18} />Reset</Button>
            </div>
            <div className="mt-6 border-t border-line pt-5"><PolicyPicker /></div>
          </section>
        </div>

        <aside aria-label="Results" className="on-brand rounded-2xl bg-deep p-5 text-white sm:p-6 lg:sticky lg:top-22">
          <div className="flex items-center justify-between"><h2 className="text-xl">Updated CGPA</h2><StatusTag status="Projected" onBrand /></div>
          <p className="big mt-4 text-[76px]" data-testid="cgpa">{fmt2(after.cgpa)}</p>
          <p className="mt-2 min-h-6 font-semibold text-white" aria-live="polite">{!has ? 'Choose a grade to see your result.' : !hasBefore ? 'Your first semester sets your CGPA.' : `${fmtCgpaChange(before.cgpa, after.cgpa)} from ${fmt2(before.cgpa)}`}</p>
          <div className="my-5"><GradeRuler onBrand value={after.cgpa} from={before.cgpa} label="Updated CGPA" fromLabel="previously" /></div>
          {calc.retakeCount > 0 && !after.inconsistent && (
            <ol className="nums mb-4 grid grid-cols-3 gap-2 text-center text-sm" aria-label="How the CGPA changes">
              {([['Before', before.cgpa], ['+ New courses', calc.withoutRetakes.cgpa], ['+ Retakes', after.cgpa]] as const).map(([k, v]) => <li key={k} className="rounded-xl bg-white/14 px-1 py-2.5"><span className="block">{k}</span><b className="mt-0.5 block text-xl">{fmt2(v)}</b></li>)}
            </ol>
          )}
          <dl className="nums divide-y divide-white/30 text-[15px]">
            {([
              ['New courses counted', String(calc.newCount)], ['Retakes counted', String(calc.retakeCount)], ['Semester GPA', fmt2(semester.gpa)], ['Semester quality points', fmt2(semester.qualityPoints)], ['Semester credits', fmtCredits(semester.attempted)],
              ['Credits in CGPA', fmtCredits(after.cgpaCredits)], ['Total attempted credits', fmtCredits(after.attempted)], ['Total earned credits', after.earned === null ? 'Not given' : fmtCredits(after.earned)],
            ] as const).map(([k, v]) => <div key={k} className="flex justify-between gap-3 py-2.5"><dt className="text-white">{k}</dt><dd className="font-bold" data-testid={k}>{v}</dd></div>)}
          </dl>
          {after.earned === null && <p className="mt-3 text-sm text-white">Add your previous earned credits to see the total. This semester earns {fmtCredits(semester.earned)}.</p>}
          {after.replaced > 0 && <p className="mt-3 text-sm text-white">{after.replaced} earlier attempt{after.replaced > 1 ? 's' : ''} left out by the retake setting.</p>}
        </aside>
      </div>

      <div className="on-brand sticky bottom-3 z-30 mt-4 flex items-center justify-around rounded-2xl bg-deep px-4 py-2.5 text-white shadow-xl ring-1 ring-white/20 lg:hidden" aria-hidden>
        <span>GPA <b className="big ml-1.5 text-2xl">{fmt2(semester.gpa)}</b></span><span>CGPA <b className="big ml-1.5 text-2xl">{fmt2(after.cgpa)}</b></span>
      </div>

      {saving && (
        <SemesterPicker title="Save this semester" action="Save semester" onClose={() => setSaving(false)} onPick={(term, year) => {
          update((x) => saveCurrentSemester(x, term, year));
          setSaving(false);
          setShowErrors(false);
          toast(`${semesterLabel({ term, year })} saved.`, undo);
          location.hash = 'history';
        }}>These {calc.newCount} new courses and {calc.retakeCount} retakes become part of your actual record, and the calculator clears for the next semester.</SemesterPicker>
      )}
    </>
  );
}
