import {
  cumulative, EMPTY_OPENING, normaliseCode, parseCgpa, parseCourseCredits, parseTotalCredits, progression, semesterLabel,
  semesterStats, compareSemesters, type CumulativeStats, type EngineCourse, type Letter, type Opening,
} from '../engine';
import type { AppState, CourseRow, OpeningFields, RetakeRow, ToolKey } from './types';

/** Turns typed text into engine input. This is the only bridge between the form state and the engine. */

export const isStarted = (r: CourseRow): boolean => !!(r.name.trim() || r.code.trim() || r.grade || r.retakeOf);

export function readCourses(rows: readonly CourseRow[]): { courses: EngineCourse[]; incomplete: number } {
  const courses: EngineCourse[] = [];
  let incomplete = 0;
  for (const r of rows) {
    const credits = parseCourseCredits(r.credits).value;
    if (credits !== null && r.grade) courses.push({ code: r.code, credits, grade: r.grade, retakeOf: r.retakeOf || null });
    else if (isStarted(r)) incomplete++;
  }
  return { courses, incomplete };
}

export function readOpening(f: OpeningFields): { opening: Opening; errors: { cgpa?: string; credits?: string; earned?: string } } {
  const cgpa = parseCgpa(f.cgpa, 'Previous CGPA');
  const credits = parseTotalCredits(f.credits, 'CGPA credits');
  const earned = parseTotalCredits(f.earned, 'Earned credits');
  const errors = { cgpa: cgpa.error, credits: credits.error, earned: earned.error };
  if (cgpa.value !== null && credits.value === null) errors.credits ??= 'Add the credits this CGPA covers.';
  if (cgpa.value === null && (credits.value ?? 0) > 0) errors.cgpa ??= 'Add the CGPA for these credits.';
  if (cgpa.value === null || !credits.value) return { opening: EMPTY_OPENING, errors };
  return { opening: { cgpa: cgpa.value, credits: credits.value, earned: earned.value }, errors };
}

export const sortedSemesters = (s: AppState) => [...s.semesters].sort(compareSemesters);

export function selectHistory(s: AppState) {
  const { opening } = readOpening(s.opening);
  const semesters = sortedSemesters(s);
  const points = progression(opening, semesters.map((x) => ({ ...x, courses: readCourses(x.courses).courses })), s.policy);
  const total: CumulativeStats = points.at(-1)?.total ?? cumulative(opening, [], s.policy);
  const courses = semesters.flatMap((x) => readCourses(x.courses).courses);
  return { opening, semesters, points, total, courses, hasRecord: opening.credits > 0 || points.length > 0 };
}

export const isRetakeStarted = (r: RetakeRow): boolean => !!(r.name.trim() || r.previous || r.expected);

/** The saved course a retake row refers to, matched by title or by a leading course code. */
export function matchSaved(known: readonly KnownCourse[], name: string): KnownCourse | undefined {
  const title = name.trim(), whole = normaliseCode(title), first = normaliseCode(title.split(/\s+/)[0]);
  if (!title) return undefined;
  return known.find((c) => courseTitle(c) === title || (normaliseCode(c.code) && [whole, first].includes(normaliseCode(c.code))));
}

/** A retake is a normal course that also knows its earlier grade. */
export function retakeToCourse(r: RetakeRow, known: readonly KnownCourse[]): CourseRow {
  const saved = matchSaved(known, r.name);
  return { id: r.id, code: saved?.code ?? '', name: saved ? saved.name : r.name, credits: r.credits, grade: r.expected, retakeOf: r.previous };
}

export function selectCalculator(s: AppState) {
  const { opening } = readOpening(s.opening);
  const known = savedCourses(s);
  const fresh = readCourses(s.current);
  const startedRetakes = s.retakes.filter(isRetakeStarted);
  const readyRetakes = startedRetakes.filter((r) => r.previous && r.expected);
  const again = readCourses(readyRetakes.map((r) => retakeToCourse(r, known)));
  const courses = [...fresh.courses, ...again.courses];
  const incomplete = fresh.incomplete;
  const incompleteRetakes = startedRetakes.length - again.courses.length;
  const s0 = sortedSemesters(s).map((x) => readCourses(x.courses).courses);
  return {
    courses, incomplete, incompleteRetakes,
    newCount: fresh.courses.length,
    retakeCount: again.courses.length,
    /** Result with the new courses only, so the effect of the retakes can be shown. */
    withoutRetakes: cumulative(opening, [...s0, fresh.courses], s.policy),
    semester: semesterStats(courses),
    before: cumulative(opening, s0, s.policy),
    after: cumulative(opening, [...s0, courses], s.policy),
  };
}

const asOpening = (t: CumulativeStats): Opening | null => (t.cgpa === null ? null : { cgpa: t.cgpa, credits: t.cgpaCredits, earned: t.earned });

/** The CGPA and credits a planning tool starts from. */
export function selectBase(s: AppState, tool: ToolKey): { base: Opening | null; errors: { cgpa?: string; credits?: string } } {
  const b = s.bases[tool];
  if (b.mode !== 'custom') {
    const calc = selectCalculator(s);
    return { base: asOpening(b.mode === 'after' ? calc.after : calc.before), errors: {} };
  }
  const cgpa = parseCgpa(b.cgpa, 'Current CGPA'), credits = parseTotalCredits(b.credits, 'CGPA credits');
  const errors = { cgpa: cgpa.error, credits: credits.error };
  if (cgpa.value === null || credits.value === null) return { base: null, errors };
  return { base: { cgpa: cgpa.value, credits: credits.value, earned: null }, errors };
}

export interface KnownCourse { key: string; code: string; name: string; credits: string; grade: Letter; where: string }

/** Latest completed attempt of each saved course. */
export function savedCourses(s: AppState): KnownCourse[] {
  const map = new Map<string, KnownCourse>();
  for (const sem of sortedSemesters(s)) {
    for (const c of sem.courses) {
      if (!c.grade || parseCourseCredits(c.credits).value === null) continue;
      const key = normaliseCode(c.code) || c.id;
      map.delete(key);
      map.set(key, { key: c.id, code: c.code, name: c.name, credits: c.credits, grade: c.grade, where: semesterLabel(sem) });
    }
  }
  return [...map.values()];
}

/** Codes that appear more than once in one list; usually a typing slip. */
export function duplicateCodes(rows: readonly { code: string }[]): Set<string> {
  const seen = new Set<string>(), dup = new Set<string>();
  for (const r of rows) {
    const c = normaliseCode(r.code);
    if (c && seen.has(c)) dup.add(c);
    seen.add(c);
  }
  return dup;
}

export const courseTitle = (c: { code: string; name: string }): string =>
  [c.code.trim(), c.name.trim()].filter(Boolean).join(' ') || 'Untitled course';

export function isEmptyState(s: AppState): boolean {
  return !s.semesters.length && !s.opening.cgpa && !s.opening.credits && !s.opening.earned && !s.current.some(isStarted) && !s.retakes.some(isRetakeStarted);
}
