import { ArrowDownToLine, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { fmt2, fmtCgpaChange, fmtCredits, parseCourseCredits, simulate } from '../engine';
import { GradeRuler } from '../components/GradeRuler';
import { BasePicker, ExportButtons } from '../components/tools';
import { POLICY_TEXT } from '../lib/report';
import { Button, confirmAction, GradeSelect, IconButton, InlineName, Notice, PageHead, StatusTag, toast } from '../components/ui';
import { blankRetake, blankSim, blankSimCourse, SCENARIO_LIMIT, uid } from '../state/model';
import { courseTitle, isStarted, readCourses, savedCourses, selectBase } from '../state/selectors';
import { undo, update, useAppState } from '../state/store';
import type { AppState, SimCourse } from '../state/types';

type Sim = AppState['sim'];

export function Simulator() {
  const s = useAppState();
  const { sim } = s;
  const { base } = selectBase(s, 'simulator');
  const set = (fn: (x: Sim) => Sim, key?: string) => update((x) => ({ ...x, sim: fn(x.sim) }), key);
  const patchCourse = (id: string, p: Partial<SimCourse>, key?: string) => set((x) => ({ ...x, courses: x.courses.map((c) => (c.id === id ? { ...c, ...p } : c)) }), key && `${id}-${key}`);

  const read = sim.scenarios.map((sc) => ({ sc, ...readCourses(sim.courses.map((c) => ({ ...c, grade: sc.grades[c.id] ?? '' }))) }));
  const { results, best, ranked } = simulate(base ?? { cgpa: 0, credits: 0, earned: 0 }, read.map((r) => ({ id: r.sc.id, courses: r.courses })), s.policy);

  const current = s.current.filter((c) => isStarted(c) && !sim.courses.some((x) => courseTitle(x) === courseTitle(c)));
  const saved = savedCourses(s).filter((c) => !sim.courses.some((x) => courseTitle(x) === courseTitle(c)));
  const isBlank = (c: SimCourse) => !c.name.trim() && !c.code.trim() && !sim.scenarios.some((x) => x.grades[c.id]);

  const addExisting = (key: string) => {
    const id = uid();
    const now = current.find((c) => c.id === key), old = saved.find((c) => c.key === key);
    const source = now ?? old;
    if (!source) return;
    const course: SimCourse = { id, code: source.code, name: source.name, credits: source.credits, retakeOf: now ? now.retakeOf : old!.grade };
    set((x) => ({
      courses: [...x.courses.filter((c) => !isBlank(c)), course],
      // The first scenario starts from the grade on record, the others start open.
      scenarios: x.scenarios.map((sc, i) => (i === 0 && source.grade ? { ...sc, grades: { ...sc.grades, [id]: source.grade } } : sc)),
    }));
  };
  const reset = async () => {
    if (sim.courses.some((c) => !isBlank(c)) && !(await confirmAction({ title: 'Reset the simulation?', body: 'This clears every scenario. Your actual record isn’t affected.', action: 'Reset simulation', danger: true }))) return;
    set(blankSim);
    toast('Simulation reset.', undo);
  };
  const sendToCalculator = async (id: string) => {
    const r = read.find((x) => x.sc.id === id)!;
    if (!(await confirmAction({ title: `Use ${r.sc.name} in the calculator?`, body: 'Its courses and grades will replace the courses and retakes in the calculator. Saved semesters stay as they are.', action: 'Use these grades' }))) return;
    const graded = sim.courses.filter((c) => r.sc.grades[c.id]);
    const again = graded.filter((c) => c.retakeOf).map((c) => ({ id: uid(), name: courseTitle(c), credits: c.credits, previous: c.retakeOf, expected: r.sc.grades[c.id] ?? '' as const }));
    update((x) => ({ ...x, retakes: again.length ? again : [blankRetake()], current: graded.filter((c) => !c.retakeOf).map((c) => ({ id: uid(), code: c.code, name: c.name, credits: c.credits, grade: r.sc.grades[c.id] ?? '', retakeOf: c.retakeOf })) }));
    toast('Grades copied to the CGPA Calculator.', undo);
    location.hash = 'calculator';
  };

  return (
    <>
      <PageHead title="What-if Simulator" actions={<><ExportButtons kind="simulator" /><Button onClick={reset}><RotateCcw size={18} />Reset Simulation</Button></>}>Try different grades side by side. Nothing here changes your real record.</PageHead>
      <section className="panel mb-6 p-5 sm:p-6"><BasePicker tool="simulator" /></section>

      <section aria-label="Scenario results" className="on-brand grid gap-px overflow-hidden rounded-2xl bg-white/40 text-white sm:grid-cols-2 xl:auto-cols-fr xl:grid-flow-col xl:grid-cols-none">
        {read.map(({ sc, courses }, i) => {
          const r = results[i], isBest = best.includes(sc.id);
          return (
            <article key={sc.id} className="bg-deep p-5 sm:p-6">
              <div className="flex min-h-7 items-center justify-between gap-2"><h2 className="truncate text-xl">{sc.name}</h2>{isBest && <span className="shrink-0 rounded-full bg-white px-3 py-0.5 text-sm font-bold text-[#b34100]">{best.length > 1 ? 'Tied best' : 'Best'}</span>}</div>
              <p className="big mt-4 text-[56px]" data-testid={`sim-${i}`}>{fmt2(courses.length ? r.total.cgpa : null)}</p>
              <p className="mt-1.5 min-h-12 text-[15px] text-white">{!courses.length ? 'Choose grades below.' : r.total.inconsistent ? 'The replaced grades don’t fit your current CGPA.' : r.change === null ? 'CGPA from these courses only.' : `${fmtCgpaChange(base?.cgpa, r.total.cgpa)} from current ${fmt2(base?.cgpa)}`}{courses.length > 0 && <><br />Course GPA {fmt2(r.semester.gpa)}, {fmtCredits(r.semester.attempted)} credits</>}</p>
              <div className="mt-3"><GradeRuler onBrand value={courses.length ? r.total.cgpa : null} from={base?.cgpa} label={`${sc.name} CGPA`} fromLabel="currently" /></div>
            </article>
          );
        })}
      </section>
      <div className="mt-2 flex justify-end"><StatusTag status="Simulated" /></div>
      {ranked > 0 && ranked < read.length && <Notice className="mt-3">Only scenarios with the same number of graded courses are ranked.</Notice>}

      <section className="panel mt-4 p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl">Courses and grades</h2>
          <Button disabled={sim.scenarios.length >= SCENARIO_LIMIT} onClick={() => set((x) => {
            const free = [...'ABCD'].map((l) => `Scenario ${l}`).find((n) => !x.scenarios.some((sc) => sc.name === n)) ?? 'New scenario';
            return { ...x, scenarios: [...x.scenarios, { id: uid(), name: free, grades: { ...x.scenarios.at(-1)?.grades } }] };
          })}><Plus size={18} />{sim.scenarios.length >= SCENARIO_LIMIT ? `Limit of ${SCENARIO_LIMIT} scenarios` : 'Add scenario'}</Button>
        </div>
        <div className="grid gap-2 border-b border-line pb-3 sm:grid-cols-2 xl:grid-cols-4">
          {sim.scenarios.map((sc) => (
            <div key={sc.id} className="flex items-center rounded-xl bg-sunken py-1 pl-4 pr-1">
              <InlineName label={`Name of ${sc.name}`} value={sc.name} onChange={(name) => set((x) => ({ ...x, scenarios: x.scenarios.map((y) => (y.id === sc.id ? { ...y, name } : y)) }))} />
              <IconButton label={`Use ${sc.name} in the calculator`} disabled={!sim.courses.some((c) => sc.grades[c.id])} onClick={() => sendToCalculator(sc.id)}><ArrowDownToLine size={18} /></IconButton>
              <IconButton label={`Remove ${sc.name}`} disabled={sim.scenarios.length < 2} onClick={() => { set((x) => ({ ...x, scenarios: x.scenarios.filter((y) => y.id !== sc.id) })); toast(`${sc.name} removed.`, undo); }}><Trash2 size={18} /></IconButton>
            </div>
          ))}
        </div>
        <ul className="divide-y divide-line">
          {sim.courses.map((c, i) => {
            const cr = parseCourseCredits(c.credits), who = courseTitle(c) === 'Untitled course' ? `course ${i + 1}` : courseTitle(c);
            return (
              <li key={c.id} className="py-4">
                <div className="grid gap-3 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:items-end">
                  <div className="grid grid-cols-[1fr_84px_44px] items-end gap-2">
                    <label className="text-sm font-semibold text-muted">Course {i + 1}<input className="input mt-1 font-normal" maxLength={120} placeholder="Course name" value={c.code && !c.name ? c.code : c.name} onChange={(e) => patchCourse(c.id, { name: e.target.value, ...(c.code && !c.name ? { code: '' } : {}) }, 'name')} /></label>
                    <label className="text-sm font-semibold text-muted">Credits<input className="input nums mt-1 font-normal" inputMode="decimal" maxLength={6} value={c.credits} aria-invalid={!!cr.error} onChange={(e) => patchCourse(c.id, { credits: e.target.value }, 'credits')} /></label>
                    <IconButton label={`Remove ${who}`} onClick={() => set((x) => ({ ...x, courses: x.courses.filter((y) => y.id !== c.id) }))}><Trash2 size={18} /></IconButton>
                  </div>
                  <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${sim.scenarios.length > 2 ? 'auto-fit, minmax(96px, 1fr)' : '2, minmax(0, 1fr)'})` }}>
                    {sim.scenarios.map((sc) => (
                      <div key={sc.id}><span className="block truncate text-sm font-semibold text-muted">{sc.name}</span><GradeSelect className="mt-1" label={`${sc.name} grade for ${who}`} value={sc.grades[c.id] ?? ''} onChange={(g) => set((x) => ({ ...x, scenarios: x.scenarios.map((y) => (y.id === sc.id ? { ...y, grades: { ...y.grades, [c.id]: g } } : y)) }))} /></div>
                    ))}
                  </div>
                </div>
                {cr.error && <p role="alert" className="mt-2 text-sm font-medium text-bad">{cr.error}</p>}
                {c.retakeOf && <p className="mt-2 text-sm text-muted">{c.code && `${c.code}. `}Already on your record with {c.retakeOf}. {POLICY_TEXT[s.policy].short}</p>}
              </li>
            );
          })}
        </ul>
        {!sim.courses.length && <p className="py-6 text-center text-muted">No courses in the simulation. Add one to start.</p>}
        <div className="mt-2 flex flex-wrap gap-2">
          <Button onClick={() => set((x) => ({ ...x, courses: [...x.courses, blankSimCourse()] }))}><Plus size={18} />Add future course</Button>
          {(current.length > 0 || saved.length > 0) && (
            <select aria-label="Add an existing course" className="input !w-auto max-w-full font-semibold" value="" onChange={(e) => addExisting(e.target.value)}>
              <option value="">Add existing course</option>
              {current.length > 0 && <optgroup label="This semester">{current.map((c) => <option key={c.id} value={c.id}>{courseTitle(c)}{c.grade && ` (${c.grade})`}</option>)}</optgroup>}
              {saved.length > 0 && <optgroup label="Already on record">{saved.map((c) => <option key={c.key} value={c.key}>{courseTitle(c)} ({c.grade})</option>)}</optgroup>}
            </select>
          )}
        </div>
      </section>
    </>
  );
}
