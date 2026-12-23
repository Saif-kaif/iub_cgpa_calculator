import { gradePoint, isPassing, type Letter } from './grades';

/**
 * How a repeated course counts toward CGPA.
 *  latest  - only the most recent attempt counts (IUB Green Book, Autumn 2026)
 *  highest - only the best attempt counts
 *  all     - every attempt counts
 */
export type RetakePolicy = 'latest' | 'highest' | 'all';

export interface EngineCourse {
  /** Used to recognise the same course in different semesters. */
  code?: string;
  credits: number;
  grade: Letter;
  /** Earlier grade for this course, when that attempt is already inside the opening record. */
  retakeOf?: Letter | null;
}

/** Record carried in from before the listed semesters. */
export interface Opening {
  cgpa: number;
  /** Credits included in the CGPA. Not the same thing as earned credits. */
  credits: number;
  /** Credits passed. null = the student has not told us. */
  earned: number | null;
}

export interface SemesterStats {
  courses: number;
  attempted: number;
  earned: number;
  qualityPoints: number;
  gpa: number | null;
}

export interface CumulativeStats {
  cgpa: number | null;
  /** Credits in the CGPA denominator. */
  cgpaCredits: number;
  qualityPoints: number;
  /** Every credit registered, repeats included. */
  attempted: number;
  /** null when earlier earned credits are unknown. */
  earned: number | null;
  /** Number of attempts left out of the CGPA by the retake policy. */
  replaced: number;
  /** True when the retakes remove more than the opening record contains. */
  inconsistent: boolean;
}

export const EMPTY_OPENING: Opening = { cgpa: 0, credits: 0, earned: 0 };
const EPS = 1e-9;

export const qualityPoints = (credits: number, grade: Letter): number => credits * gradePoint(grade);
export const normaliseCode = (code?: string): string => (code ?? '').replace(/[^a-z0-9]/gi, '').toUpperCase();

export function semesterStats(courses: readonly EngineCourse[]): SemesterStats {
  let attempted = 0, earned = 0, qp = 0;
  for (const c of courses) {
    attempted += c.credits;
    qp += qualityPoints(c.credits, c.grade);
    if (isPassing(c.grade)) earned += c.credits;
  }
  return { courses: courses.length, attempted, earned, qualityPoints: qp, gpa: attempted > 0 ? qp / attempted : null };
}

interface Attempt { credits: number; grade: Letter; fromOpening: boolean }

function countedAttempts(attempts: Attempt[], policy: RetakePolicy): Attempt[] {
  if (policy === 'all' || attempts.length < 2) return attempts;
  if (policy === 'latest') return [attempts[attempts.length - 1]];
  let best = attempts[0];
  for (const a of attempts) if (gradePoint(a.grade) >= gradePoint(best.grade)) best = a;
  return [best];
}

/**
 * Cumulative result over an opening record plus semesters in chronological order.
 * Every calculator in the app goes through this function. Nothing is rounded here.
 */
export function cumulative(
  opening: Opening,
  semesters: readonly (readonly EngineCourse[])[],
  policy: RetakePolicy = 'latest',
): CumulativeStats {
  const groups = new Map<string, Attempt[]>();
  let attempted = opening.credits;
  let unnamed = 0;

  for (const semester of semesters) {
    const seen = new Map<string, number>();
    for (const c of semester) {
      attempted += c.credits;
      const code = normaliseCode(c.code);
      // The same code twice in one semester is not a retake, so keep the two apart.
      const nth = seen.get(code) ?? 0;
      seen.set(code, nth + 1);
      const key = code ? `${code}#${nth}` : `?${unnamed++}`;
      let group = groups.get(key);
      if (!group) {
        group = c.retakeOf ? [{ credits: c.credits, grade: c.retakeOf, fromOpening: true }] : [];
        groups.set(key, group);
      }
      group.push({ credits: c.credits, grade: c.grade, fromOpening: false });
    }
  }

  let qp = opening.cgpa * opening.credits;
  let credits = opening.credits;
  let earned = opening.earned;
  let replaced = 0;

  for (const attempts of groups.values()) {
    const counted = countedAttempts(attempts, policy);
    replaced += attempts.length - counted.length;
    for (const a of attempts) {
      const counts = counted.includes(a);
      if (a.fromOpening && !counts) {
        qp -= qualityPoints(a.credits, a.grade);
        credits -= a.credits;
      } else if (!a.fromOpening && counts) {
        qp += qualityPoints(a.credits, a.grade);
        credits += a.credits;
      }
    }
    if (earned !== null) {
      // A course is earned once at most, however many times it was taken.
      for (const a of attempts) if (a.fromOpening && isPassing(a.grade)) earned -= a.credits;
      const passed = counted.filter((a) => isPassing(a.grade));
      if (passed.length) earned += passed[passed.length - 1].credits;
    }
  }

  const inconsistent =
    credits < -EPS || qp < -EPS || qp > credits * 4 + 1e-6 || (earned !== null && earned < -EPS);
  return {
    cgpa: credits > EPS && !inconsistent ? qp / credits : null,
    cgpaCredits: credits,
    qualityPoints: qp,
    attempted,
    earned,
    replaced,
    inconsistent,
  };
}
