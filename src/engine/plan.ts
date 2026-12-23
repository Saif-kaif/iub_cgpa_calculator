import { MAX_GPA } from './grades';

const EPS = 1e-9;

export interface TargetInput { currentCgpa: number; currentCredits: number; targetCgpa: number; remainingCredits: number }
export type TargetStatus = 'achieved' | 'reachable' | 'unattainable';
export interface TargetResult {
  status: TargetStatus;
  /** Unrounded. May be below 0 or above 4. */
  requiredGpa: number;
  /** CGPA if every remaining credit is an A. */
  bestPossible: number;
  /** Smallest number of all-A credits that reaches the target. null = no number does. */
  minCreditsAtMax: number | null;
}

export function requiredGpa({ currentCgpa, currentCredits, targetCgpa, remainingCredits }: TargetInput): number {
  return (targetCgpa * (currentCredits + remainingCredits) - currentCgpa * currentCredits) / remainingCredits;
}

export function planTarget(input: TargetInput): TargetResult {
  const { currentCgpa, currentCredits, targetCgpa, remainingCredits } = input;
  const required = requiredGpa(input);
  const bestPossible = (currentCgpa * currentCredits + MAX_GPA * remainingCredits) / (currentCredits + remainingCredits);
  const gap = currentCredits * (targetCgpa - currentCgpa);
  const minCreditsAtMax = gap <= EPS ? 0 : targetCgpa >= MAX_GPA - EPS ? null : gap / (MAX_GPA - targetCgpa);
  const status: TargetStatus =
    currentCredits > 0 && currentCgpa >= targetCgpa - EPS ? 'achieved' : required > MAX_GPA + EPS ? 'unattainable' : 'reachable';
  return { status, requiredGpa: required, bestPossible, minCreditsAtMax };
}

/** Split credits over semesters in whole credits where possible; earlier semesters take the remainder. */
export function distributeCredits(total: number, semesters: number): number[] {
  const n = Math.floor(semesters);
  if (!(total > 0) || n < 1) return [];
  const base = Math.floor(total / n);
  const extra = total - base * n;
  const whole = Math.floor(extra);
  const out = Array.from({ length: n }, (_, i) => base + (i < whole ? 1 : 0));
  out[whole < n ? whole : n - 1] += extra - whole;
  return out;
}

export interface PlannedSemester { credits: number; /** null = use whatever average is still needed */ gpa: number | null }
export interface SemesterPlan {
  /** Average needed in the semesters without a fixed GPA. null when every semester is fixed. */
  neededInOpen: number | null;
  rows: { credits: number; gpa: number; fixed: boolean; cgpaAfter: number }[];
  finalCgpa: number;
  meetsTarget: boolean;
}

/** Semester-wise plan. GPAs the student fixes are kept; the rest share what is still needed. */
export function planSemesters(current: { cgpa: number; credits: number }, target: number, semesters: readonly PlannedSemester[]): SemesterPlan {
  const total = semesters.reduce((s, x) => s + x.credits, 0);
  const openCredits = semesters.reduce((s, x) => s + (x.gpa === null ? x.credits : 0), 0);
  const fixedQp = semesters.reduce((s, x) => s + (x.gpa === null ? 0 : x.gpa * x.credits), 0);
  const needed = openCredits > 0 ? (target * (current.credits + total) - current.cgpa * current.credits - fixedQp) / openCredits : null;
  const openGpa = needed === null ? 0 : Math.min(MAX_GPA, Math.max(0, needed));
  let qp = current.cgpa * current.credits, credits = current.credits;
  const rows = semesters.map((s) => {
    const gpa = s.gpa ?? openGpa;
    qp += gpa * s.credits;
    credits += s.credits;
    return { credits: s.credits, gpa, fixed: s.gpa !== null, cgpaAfter: credits > 0 ? qp / credits : 0 };
  });
  const finalCgpa = credits > 0 ? qp / credits : 0;
  return { neededInOpen: needed, rows, finalCgpa, meetsTarget: finalCgpa >= target - 1e-9 };
}
