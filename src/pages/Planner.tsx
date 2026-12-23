import { distributeCredits, fmt2, fmtCredits, fmtRequired, parseCgpa, parseTotalCredits, planSemesters, planTarget } from '../engine';
import { GradeRuler } from '../components/GradeRuler';
import { BasePicker, ExportButtons } from '../components/tools';
import { Button, Field, Notice, PageHead, StatusTag } from '../components/ui';
import { parsePositiveInt } from '../lib/report';
import { selectBase } from '../state/selectors';
import { update, useAppState } from '../state/store';
import type { AppState } from '../state/types';

type P = AppState['planner'];
const spread = (remaining: string, semesters: string): P['plan'] =>
  distributeCredits(parseTotalCredits(remaining).value ?? 0, parsePositiveInt(semesters, 20).value ?? 0).map((c) => ({ credits: fmtCredits(c), gpa: '' }));

export function Planner() {
  const s = useAppState(), p = s.planner;
  const { base } = selectBase(s, 'planner');
  const set = (patch: Partial<P>, key: string) => update((x) => ({ ...x, planner: { ...x.planner, ...patch } }), `plan-${key}`);
  const target = parseCgpa(p.target, 'Target CGPA'), remaining = parseTotalCredits(p.remaining, 'Remaining credits'), count = parsePositiveInt(p.semesters, 20);
  const remainingError = remaining.error ?? (remaining.value === 0 ? 'Remaining credits must be more than 0.' : undefined);
  const t = base && target.value !== null && remaining.value ? planTarget({ currentCgpa: base.cgpa, currentCredits: base.credits, targetCgpa: target.value, remainingCredits: remaining.value }) : null;

  const rows = p.plan.map((r) => ({ credits: parseTotalCredits(r.credits), gpa: parseCgpa(r.gpa, 'GPA') }));
  const planned = rows.reduce((a, r) => a + (r.credits.value ?? 0), 0);
  const off = remaining.value ? planned - remaining.value : 0;
  const plan = t && base && rows.length ? planSemesters(base, target.value!, rows.map((r) => ({ credits: r.credits.value ?? 0, gpa: r.gpa.value }))) : null;
  const patchRow = (i: number, x: Partial<P['plan'][number]>, key: string) => set({ plan: p.plan.map((r, j) => (j === i ? { ...r, ...x } : r)) }, `${i}-${key}`);

  return (
    <>
      <PageHead title="Target CGPA Planner" actions={<ExportButtons kind="planner" />}>Find the average GPA your remaining semesters need to reach the CGPA you want.</PageHead>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-6">
          <section className="panel space-y-6 p-5 sm:p-6">
            <BasePicker tool="planner" />
            <div className="grid gap-4 border-t border-line pt-5 sm:grid-cols-3">
              <Field label="Target CGPA" inputMode="decimal" placeholder="e.g. 3.50" maxLength={6} value={p.target} error={target.error} onChange={(e) => set({ target: e.target.value }, 'target')} />
              <Field label="Remaining credits" inputMode="decimal" placeholder="e.g. 45" maxLength={6} value={p.remaining} error={remainingError} onChange={(e) => set({ remaining: e.target.value, plan: spread(e.target.value, p.semesters) }, 'remaining')} />
              <Field label="Semesters left (optional)" inputMode="numeric" placeholder="e.g. 4" maxLength={2} value={p.semesters} error={count.error} onChange={(e) => set({ semesters: e.target.value, plan: spread(p.remaining, e.target.value) }, 'semesters')} />
            </div>
          </section>
          {p.plan.length > 0 && (
            <section className="panel p-5 sm:p-6">
              <div className="mb-1 flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl">Semester plan</h2><Button kind="quiet" onClick={() => set({ plan: spread(p.remaining, p.semesters) }, 'even')}>Spread evenly</Button></div>
              <p className="mb-4 text-[15px] text-muted">Change the credits, or fix the GPA you expect in one semester and the others adjust.</p>
              <div className="overflow-x-auto"><table className="data"><thead><tr><th>Semester</th><th>Credits</th><th>GPA</th><th className="r">CGPA</th></tr></thead><tbody>
                {p.plan.map((r, i) => (
                  <tr key={i}>
                    <td className="font-semibold">{i + 1}</td>
                    <td><input className="input nums !w-[68px] sm:!w-20" inputMode="decimal" maxLength={5} aria-label={`Credits in semester ${i + 1}`} value={r.credits} aria-invalid={!!rows[i].credits.error} onChange={(e) => patchRow(i, { credits: e.target.value }, 'c')} /></td>
                    <td><input className="input nums !w-[68px] sm:!w-24" inputMode="decimal" maxLength={5} aria-label={`GPA in semester ${i + 1}`} placeholder={plan ? fmtRequired(plan.rows[i].gpa) : ''} value={r.gpa} aria-invalid={!!rows[i].gpa.error} onChange={(e) => patchRow(i, { gpa: e.target.value }, 'g')} /></td>
                    <td className="r font-bold">{plan ? fmt2(plan.rows[i].cgpaAfter) : '–'}</td>
                  </tr>
                ))}
              </tbody></table></div>
              {rows.some((r) => r.credits.error || r.gpa.error) && <Notice tone="bad" className="mt-4">{rows.map((r) => r.credits.error ?? r.gpa.error).find(Boolean)}</Notice>}
              {Math.abs(off) > 1e-9 && <Notice tone="warn" className="mt-4">The plan has {fmtCredits(planned)} credits, {fmtCredits(Math.abs(off))} {off > 0 ? 'more' : 'fewer'} than the {fmtCredits(remaining.value)} you have left.</Notice>}
              {plan && (plan.meetsTarget ? <Notice tone="good" className="mt-4">This plan ends at {fmt2(plan.finalCgpa)}, which meets your target of {fmt2(target.value)}.</Notice>
                : <Notice tone="warn" className="mt-4">This plan ends at {fmt2(plan.finalCgpa)}, below your target of {fmt2(target.value)}.{plan.neededInOpen !== null && plan.neededInOpen > 4 && ` The open semesters would need ${fmtRequired(plan.neededInOpen)}, above the 4.00 maximum.`}</Notice>)}
            </section>
          )}
        </div>

        <aside aria-label="Results" className="on-brand rounded-2xl bg-deep p-5 text-white sm:p-6 lg:sticky lg:top-22">
          <div className="flex items-center justify-between"><h2 className="text-xl">Average GPA you need</h2><StatusTag status="Projected" onBrand /></div>
          <p className="big mt-4 text-[76px]" data-testid="required">{t ? (t.requiredGpa <= 0 ? '0.00' : fmtRequired(t.requiredGpa)) : '–'}</p>
          {t ? (
            <Notice className="mt-4" tone={t.status === 'unattainable' ? 'bad' : 'good'}>
              {t.status === 'achieved' && <><b>Target already reached.</b> Your CGPA of {fmt2(base!.cgpa)} meets {fmt2(target.value)}. {t.requiredGpa > 0 ? `Average at least ${fmtRequired(t.requiredGpa)} to stay there.` : 'You would stay above it whatever your remaining grades.'}</>}
              {t.status === 'reachable' && <><b>Reachable.</b> Average {fmtRequired(t.requiredGpa)} or better over your next {fmtCredits(remaining.value)} credits.</>}
              {t.status === 'unattainable' && <><b>Not attainable in {fmtCredits(remaining.value)} credits.</b> It needs more than the 4.00 maximum. With all A grades you would reach {fmt2(t.bestPossible)}.{t.minCreditsAtMax !== null ? ` Your target would take about ${Math.ceil(t.minCreditsAtMax - 1e-9)} credits of A.` : ''}</>}
            </Notice>
          ) : <p className="mt-2 text-white">{base ? 'Enter a target CGPA and your remaining credits.' : 'Set your current CGPA first.'}</p>}
          <div className="my-5"><GradeRuler onBrand value={target.value ?? base?.cgpa ?? null} from={base?.cgpa} label={target.value === null ? 'Current CGPA' : 'Target CGPA'} fromLabel="currently" /></div>
          <dl className="nums divide-y divide-white/30 text-[15px]">
            {([['Current CGPA', fmt2(base?.cgpa)], ['Target CGPA', fmt2(target.value)], ['Current CGPA credits', fmtCredits(base?.credits)], ['Remaining credits', fmtCredits(remaining.value)], ['Highest possible CGPA', fmt2(t?.bestPossible)]] as const).map(([k, v]) => <div key={k} className="flex justify-between gap-3 py-2.5"><dt className="text-white">{k}</dt><dd className="font-bold">{v}</dd></div>)}
          </dl>
          <p className="mt-3 text-sm text-white">The needed GPA is rounded up, so meeting it is always enough.</p>
        </aside>
      </div>
    </>
  );
}
