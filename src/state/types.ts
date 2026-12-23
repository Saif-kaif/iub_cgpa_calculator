import type { Letter, RetakePolicy, Term } from '../engine';

/** Number fields stay as typed text, so half-typed values like "3." survive. They are parsed in selectors.ts. */
export interface CourseRow { id: string; code: string; name: string; credits: string; grade: Letter | ''; retakeOf: Letter | '' }
export interface OpeningFields { cgpa: string; credits: string; earned: string }
export interface Semester { id: string; term: Term; year: number; courses: CourseRow[] }
export interface RetakeRow { id: string; name: string; credits: string; previous: Letter | ''; expected: Letter | '' }
export interface SimCourse { id: string; code: string; name: string; credits: string; retakeOf: Letter | '' }
export interface Scenario { id: string; name: string; grades: Record<string, Letter | ''> }
export type BaseMode = 'record' | 'after' | 'custom';
export interface ToolBase { mode: BaseMode; cgpa: string; credits: string }
export type ToolKey = 'simulator' | 'planner';

export interface AppState {
  version: 1;
  /** Actual record from before the first saved semester. */
  opening: OpeningFields;
  /** Actual saved semesters. */
  semesters: Semester[];
  /** This semester, not saved yet. Projected. */
  current: CourseRow[];
  /** Retakes this semester. They count in the same CGPA as `current`. */
  retakes: RetakeRow[];
  /** Simulated only. Never read by the actual record. */
  sim: { courses: SimCourse[]; scenarios: Scenario[] };
  planner: { target: string; remaining: string; semesters: string; plan: { credits: string; gpa: string }[] };
  bases: Record<ToolKey, ToolBase>;
  policy: RetakePolicy;
  sample: boolean;
}
