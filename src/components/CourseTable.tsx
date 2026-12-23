import { useRef, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { fmt2, gradePoint, normaliseCode, parseCourseCredits, qualityPoints, type Letter } from '../engine';
import { blankRow } from '../state/model';
import { courseTitle, duplicateCodes, isStarted } from '../state/selectors';
import type { CourseRow } from '../state/types';
import { Button, GradeSelect, IconButton } from './ui';

interface Props {
  rows: CourseRow[];
  onChange: (rows: CourseRow[], mergeKey?: string) => void;
  /** Earlier grade for a course code, when it is already in saved history. */
  earlier?: (code: string) => { grade: Letter; where: string } | undefined;
  /** Offer "already in my previous CGPA" for courses not found in saved history. */
  allowRetake: boolean;
  showErrors?: boolean;
}

export function CourseTable({ rows, onChange, earlier, allowRetake, showErrors }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [marking, setMarking] = useState<string | null>(null);
  const dup = duplicateCodes(rows);
  const patch = (id: string, p: Partial<CourseRow>, key?: string) => onChange(rows.map((r) => (r.id === id ? { ...r, ...p } : r)), key && `${id}-${key}`);
  const add = () => {
    onChange([...rows, blankRow()]);
    setTimeout(() => {
      const names = box.current?.querySelectorAll<HTMLInputElement>('.c-name input');
      names?.[names.length - 1]?.focus();
    });
  };
  return (
    <div ref={box}>
      <div className="course course-head border-b border-line pb-2 text-sm font-semibold text-muted" aria-hidden>
        <span>Course name</span><span>Code</span><span>Credits</span><span>Grade</span><span className="text-right">Point</span><span className="text-right">Quality</span><span />
      </div>
      <ul className="md:mt-2">
        {rows.map((r, i) => {
          const credits = parseCourseCredits(r.credits), who = r.name || r.code || `course ${i + 1}`;
          const known = earlier?.(r.code), started = isStarted(r);
          const errors = [
            credits.error,
            started && showErrors && !r.credits.trim() && 'Enter the credits.',
            started && showErrors && !r.grade && 'Choose a grade.',
          ].filter(Boolean) as string[];
          const isDup = dup.has(normaliseCode(r.code));
          return (
            <li key={r.id}>
              <div className="course md:py-1">
                <div className="c-name"><input className="input" aria-label={`Name of course ${i + 1}`} placeholder="Course name" maxLength={120} value={r.name} onChange={(e) => patch(r.id, { name: e.target.value }, 'name')} onKeyDown={(e) => e.key === 'Enter' && add()} /></div>
                <div className="c-code"><input className="input" aria-label={`Code of ${who} (optional)`} placeholder="Code" maxLength={20} value={r.code} onChange={(e) => patch(r.id, { code: e.target.value.toUpperCase() }, 'code')} onKeyDown={(e) => e.key === 'Enter' && add()} /></div>
                <div className="c-credits"><input className="input nums" inputMode="decimal" aria-label={`Credits of ${who}`} placeholder="Credits" maxLength={6} value={r.credits} aria-invalid={!!credits.error} onChange={(e) => patch(r.id, { credits: e.target.value }, 'credits')} onKeyDown={(e) => e.key === 'Enter' && add()} /></div>
                <div className="c-grade"><GradeSelect label={`Grade of ${who}`} value={r.grade} onChange={(grade) => patch(r.id, { grade })} /></div>
                <span className="c-point nums text-[15px] md:text-right"><span className="text-muted md:hidden">Grade point </span>{r.grade ? fmt2(gradePoint(r.grade)) : '–'}</span>
                <span className="c-qp nums text-right text-[15px] font-semibold"><span className="font-normal text-muted md:hidden">Quality points </span>{r.grade && credits.value !== null ? fmt2(qualityPoints(credits.value, r.grade)) : '–'}</span>
                <IconButton className="c-del hover:!text-bad" label={`Remove ${r.name || r.code ? courseTitle(r) : `course ${i + 1}`}`} onClick={() => onChange(rows.filter((x) => x.id !== r.id))}><Trash2 size={18} /></IconButton>
              </div>
              {(errors.length > 0 || isDup || known || (started && (allowRetake || r.retakeOf))) && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pb-2 text-sm max-md:pt-2">
                  {errors.length > 0 && <span role="alert" className="font-medium text-bad">{errors.join(' ')}</span>}
                  {isDup && <span className="font-medium text-warn">This code is listed twice. Both rows count.</span>}
                  {known ? <span className="text-muted">Retake. {known.grade} in {known.where}.</span> : allowRetake && started && !r.retakeOf && marking !== r.id ? (
                    <button type="button" className="min-h-8 font-semibold text-link hover:underline" onClick={() => setMarking(r.id)}>Mark as retake</button>
                  ) : (allowRetake || r.retakeOf) && started && (
                    <label className="flex items-center gap-2 text-muted">Retake. Earlier grade
                      <select className="h-8 rounded-md border border-field bg-surface px-1.5 text-ink" value={r.retakeOf} onChange={(e) => patch(r.id, { retakeOf: e.target.value as Letter | '' })}>
                        <option value="">Not a retake</option>
                        {['A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D+', 'D', 'F'].map((l) => <option key={l}>{l}</option>)}
                      </select>
                    </label>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {!rows.length && <p className="py-6 text-center text-muted">No courses yet. Add your first one.</p>}
      <Button className="mt-3" onClick={add}><Plus size={18} />Add course</Button>
    </div>
  );
}
