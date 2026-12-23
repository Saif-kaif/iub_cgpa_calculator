import { Plus, Trash2 } from 'lucide-react';
import { fmt2, fmtChange, gradePoint, parseCourseCredits } from '../engine';
import { blankRetake, uid } from '../state/model';
import { courseTitle, isRetakeStarted, matchSaved, savedCourses } from '../state/selectors';
import { update, useAppState } from '../state/store';
import type { RetakeRow } from '../state/types';
import { Button, GradeSelect, IconButton } from './ui';

/** Courses being repeated this semester. They count in the same CGPA as the new courses. */
export function RetakeTable() {
  const s = useAppState(), known = savedCourses(s);
  const set = (retakes: RetakeRow[], key?: string) => update((x) => ({ ...x, retakes }), key);
  const patch = (id: string, p: Partial<RetakeRow>, key?: string) => set(s.retakes.map((r) => (r.id === id ? { ...r, ...p } : r)), key && `${id}-${key}`);
  const parsed = s.retakes.map((r) => {
    const credits = parseCourseCredits(r.credits).value;
    return credits !== null && r.previous && r.expected ? { credits, previous: r.previous, expected: r.expected } : null;
  });
  const options = known.filter((c) => c.grade !== 'A' && !s.retakes.some((r) => matchSaved([c], r.name)));
  return (
    <>
            <ul className="divide-y divide-line">
              {s.retakes.map((r, i) => {
                const cr = parseCourseCredits(r.credits), p = parsed[i], who = r.name || `retake ${i + 1}`;
                const diff = p && p.credits * gradePoint(p.expected) - p.credits * gradePoint(p.previous);
                return (
                  <li key={r.id} className="py-4 first:pt-0">
                    <div className="grid grid-cols-[1fr_1fr_1fr_44px] items-end gap-3 md:grid-cols-[minmax(0,1fr)_84px_112px_112px_44px]">
                      <label className="col-span-3 text-sm font-semibold text-muted md:col-span-1">Course name or code<input className="input mt-1 font-normal" maxLength={120} value={r.name} onChange={(e) => patch(r.id, { name: e.target.value }, 'name')} /></label>
                      <IconButton className="md:order-last" label={`Remove ${who}`} onClick={() => set(s.retakes.filter((x) => x.id !== r.id))}><Trash2 size={18} /></IconButton>
                      <label className="text-sm font-semibold text-muted">Credits<input className="input nums mt-1 font-normal" inputMode="decimal" maxLength={6} value={r.credits} aria-invalid={!!cr.error} onChange={(e) => patch(r.id, { credits: e.target.value }, 'credits')} /></label>
                      <div><span className="block text-sm font-semibold text-muted">Previous</span><GradeSelect className="mt-1" label={`Previous grade of ${who}`} value={r.previous} onChange={(previous) => patch(r.id, { previous })} /></div>
                      <div><span className="block text-sm font-semibold text-muted">New</span><GradeSelect className="mt-1" label={`New grade of ${who}`} value={r.expected} onChange={(expected) => patch(r.id, { expected })} /></div>
                    </div>
                    {matchSaved(known, r.name) && <p className="mt-2 text-sm text-muted">Found in {matchSaved(known, r.name)!.where} with {matchSaved(known, r.name)!.grade}. That saved grade is the one replaced.</p>}
                    {cr.error && <p role="alert" className="mt-2 text-sm font-medium text-bad">{cr.error}</p>}
                    {p && <p className="nums mt-2.5 text-[15px] text-muted">Grade point {fmt2(gradePoint(p.previous))} to {fmt2(gradePoint(p.expected))}. Quality points <b className={diff! > 0 ? 'text-good' : diff! < 0 ? 'text-bad' : 'text-ink'}>{fmtChange(diff)}</b></p>}
                  </li>
                );
              })}
            </ul>
            {!s.retakes.length && <p className="pb-4 text-muted">No retakes. Add one if you are repeating a course.</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              <Button onClick={() => set([...s.retakes, blankRetake()])}><Plus size={18} />Add retake</Button>
              {options.length > 0 && (
                <select aria-label="Add a retake from saved courses" className="input !w-auto max-w-full font-semibold" value="" onChange={(e) => {
                  const c = options.find((o) => o.key === e.target.value)!;
                  set([...s.retakes.filter(isRetakeStarted), { id: uid(), name: courseTitle(c), credits: c.credits, previous: c.grade, expected: '' }]);
                }}><option value="">Add from my courses</option>{options.map((c) => <option key={c.key} value={c.key}>{courseTitle(c)} ({c.grade})</option>)}</select>
              )}
            </div>
    </>
  );
}
