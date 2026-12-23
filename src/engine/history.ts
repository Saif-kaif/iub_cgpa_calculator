import { cumulative, semesterStats, type CumulativeStats, type EngineCourse, type Opening, type RetakePolicy, type SemesterStats } from './cgpa';
import { LETTERS, type Letter } from './grades';

export const TERMS = ['Spring', 'Summer', 'Autumn'] as const;
export type Term = (typeof TERMS)[number];

export interface HistorySemester { id: string; term: Term; year: number; courses: readonly EngineCourse[] }
export interface HistoryPoint { id: string; label: string; stats: SemesterStats; total: CumulativeStats }

export const semesterLabel = (s: { term: Term; year: number }): string => `${s.term} ${s.year}`;
export const compareSemesters = (a: { term: Term; year: number }, b: { term: Term; year: number }): number =>
  a.year - b.year || TERMS.indexOf(a.term) - TERMS.indexOf(b.term);

/** Per-semester GPA with the CGPA as it stood at the end of that semester. */
export function progression(opening: Opening, semesters: readonly HistorySemester[], policy: RetakePolicy): HistoryPoint[] {
  const sorted = [...semesters].sort(compareSemesters);
  return sorted.map((s, i) => ({
    id: s.id,
    label: semesterLabel(s),
    stats: semesterStats(s.courses),
    total: cumulative(opening, sorted.slice(0, i + 1).map((x) => x.courses), policy),
  }));
}

/** Ids of the highest and lowest GPA semesters. Empty until two semesters differ. */
export function extremes(points: readonly HistoryPoint[]): { highest: string[]; lowest: string[] } {
  const graded = points.filter((p) => p.stats.gpa !== null);
  const gpas = graded.map((p) => p.stats.gpa!);
  const hi = Math.max(...gpas), lo = Math.min(...gpas);
  if (graded.length < 2 || hi - lo < 1e-9) return { highest: [], lowest: [] };
  const at = (v: number) => graded.filter((p) => Math.abs(p.stats.gpa! - v) < 1e-9).map((p) => p.id);
  return { highest: at(hi), lowest: at(lo) };
}

export function gradeDistribution(courses: readonly { grade: Letter }[]): { letter: Letter; count: number }[] {
  return LETTERS.map((letter) => ({ letter, count: courses.filter((c) => c.grade === letter).length }));
}
