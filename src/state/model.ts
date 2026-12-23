import { isLetter, TERMS, type Letter, type Term } from '../engine';
import type { AppState, CourseRow, RetakeRow, Scenario, SimCourse, ToolBase } from './types';

export const uid = (): string => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-3);
export const blankRow = (): CourseRow => ({ id: uid(), code: '', name: '', credits: '3', grade: '', retakeOf: '' });
export const blankRetake = (): RetakeRow => ({ id: uid(), name: '', credits: '3', previous: '', expected: '' });
export const blankSimCourse = (): SimCourse => ({ id: uid(), code: '', name: '', credits: '3', retakeOf: '' });
export const SCENARIO_LIMIT = 4;

const base = (mode: ToolBase['mode']): ToolBase => ({ mode, cgpa: '', credits: '' });
export function blankSim(): AppState['sim'] {
  return {
    courses: [blankSimCourse(), blankSimCourse(), blankSimCourse()],
    scenarios: [{ id: uid(), name: 'Scenario A', grades: {} }, { id: uid(), name: 'Scenario B', grades: {} }],
  };
}

export const initialState = (): AppState => ({
  version: 1,
  opening: { cgpa: '', credits: '', earned: '' },
  semesters: [],
  current: [blankRow(), blankRow(), blankRow(), blankRow()],
  retakes: [blankRetake()],
  sim: blankSim(),
  planner: { target: '', remaining: '', semesters: '', plan: [] },
  bases: { simulator: base('record'), planner: base('after') },
  policy: 'latest',
  sample: false,
});

/* ---- Reading untrusted JSON (local storage or a backup file) ---- */
type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : {});
const list = (v: unknown, max = 200): unknown[] => (Array.isArray(v) ? v.slice(0, max) : []);
const str = (v: unknown, max = 120): string => (typeof v === 'string' ? v.slice(0, max) : typeof v === 'number' && Number.isFinite(v) ? String(v) : '');
const letter = (v: unknown): Letter | '' => (isLetter(v) ? v : '');

const row = (v: unknown): CourseRow => {
  const o = obj(v);
  return { id: str(o.id) || uid(), code: str(o.code, 20), name: str(o.name), credits: str(o.credits, 8), grade: letter(o.grade), retakeOf: letter(o.retakeOf) };
};

/** Returns a clean state, or null when the data is not one of ours. */
export function readState(raw: unknown): AppState | null {
  const o = obj(raw);
  if (o.version !== 1 || !Array.isArray(o.semesters)) return null;
  const d = initialState();
  const opening = obj(o.opening), planner = obj(o.planner), sim = obj(o.sim), bases = obj(o.bases);
  const seen = new Set<string>();
  const semesters = list(o.semesters, 60).flatMap((v) => {
    const s = obj(v), term = s.term as Term, year = Number(s.year), key = `${term} ${year}`;
    if (!TERMS.includes(term) || !Number.isInteger(year) || year < 1990 || year > 2100 || seen.has(key)) return [];
    seen.add(key);
    return [{ id: str(s.id) || uid(), term, year, courses: list(s.courses).map(row) }];
  });
  const courses = list(sim.courses).map((v): SimCourse => {
    const { grade: _grade, ...rest } = row(v);
    return rest;
  });
  const scenarios = list(sim.scenarios, SCENARIO_LIMIT).map((v, i): Scenario => {
    const s = obj(v), g = obj(s.grades);
    return { id: str(s.id) || uid(), name: str(s.name, 40) || `Scenario ${'ABCD'[i]}`, grades: Object.fromEntries(courses.map((c) => [c.id, letter(g[c.id])])) };
  });
  const readBase = (v: unknown, def: ToolBase): ToolBase => {
    const b = obj(v);
    return { mode: b.mode === 'record' || b.mode === 'after' || b.mode === 'custom' ? b.mode : def.mode, cgpa: str(b.cgpa, 8), credits: str(b.credits, 8) };
  };
  const simulator = readBase(bases.simulator, d.bases.simulator);
  if (simulator.mode === 'after') simulator.mode = 'record';
  return {
    version: 1,
    opening: { cgpa: str(opening.cgpa, 8), credits: str(opening.credits, 8), earned: str(opening.earned, 8) },
    semesters,
    current: Array.isArray(o.current) ? list(o.current).map(row) : d.current,
    retakes: list(o.retakes).map((v) => {
      const r = obj(v);
      return { id: str(r.id) || uid(), name: str(r.name), credits: str(r.credits, 8), previous: letter(r.previous), expected: letter(r.expected) };
    }),
    sim: scenarios.length ? { courses, scenarios } : d.sim,
    planner: {
      target: str(planner.target, 8), remaining: str(planner.remaining, 8), semesters: str(planner.semesters, 4),
      plan: list(planner.plan, 20).map((v) => ({ credits: str(obj(v).credits, 8), gpa: str(obj(v).gpa, 8) })),
    },
    bases: { simulator, planner: readBase(bases.planner, d.bases.planner) },
    policy: o.policy === 'highest' || o.policy === 'all' ? o.policy : 'latest',
    sample: o.sample === true,
  };
}
