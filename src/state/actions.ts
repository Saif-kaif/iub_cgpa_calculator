import type { Term } from '../engine';
import { blankRetake, blankRow, uid } from './model';
import { isRetakeStarted, isStarted, retakeToCourse, savedCourses } from './selectors';
import type { AppState, CourseRow, Semester } from './types';

export const findSemester = (s: AppState, term: Term, year: number): Semester | undefined => s.semesters.find((x) => x.term === term && x.year === year);

export function addSemester(s: AppState, term: Term, year: number, courses: CourseRow[] = []): AppState {
  if (findSemester(s, term, year)) return s;
  return { ...s, semesters: [...s.semesters, { id: uid(), term, year, courses }] };
}

/** Move the calculator's courses into the actual record, and clear the calculator so they can't count twice. */
export function saveCurrentSemester(s: AppState, term: Term, year: number): AppState {
  if (findSemester(s, term, year)) return s;
  const next = addSemester(s, term, year, [
    ...s.current.filter(isStarted),
    ...s.retakes.filter(isRetakeStarted).map((r) => retakeToCourse(r, savedCourses(s))),
  ]);
  return { ...next, current: [blankRow(), blankRow(), blankRow(), blankRow()], retakes: [blankRetake()] };
}

export const patchSemester = (s: AppState, id: string, patch: Partial<Semester>): AppState => ({
  ...s, semesters: s.semesters.map((x) => (x.id === id ? { ...x, ...patch } : x)),
});
