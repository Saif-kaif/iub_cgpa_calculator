import {
  fmt2, fmtCgpaChange, fmtChange, fmtCredits, fmtRequired, gradePoint, parseCourseCredits, parseCgpa, parseNumber, parseTotalCredits, planSemesters,
  planTarget, qualityPoints, semesterLabel, simulate, type RetakePolicy,
} from '../engine';
import { courseTitle, readCourses, selectBase, selectCalculator, selectHistory } from '../state/selectors';
import type { AppState, CourseRow } from '../state/types';

export type ReportKind = 'calculator' | 'simulator' | 'planner' | 'history';
export interface ReportTable { title: string; head: string[]; rows: string[][]; /** Index of the first number column. */ numbersFrom: number }
/** One description of a report. Both the PDF and the print view are drawn from it. */
export interface Report { title: string; status: 'Actual' | 'Projected' | 'Simulated'; meaning: string; summary: [string, string][]; tables: ReportTable[]; notes: string[] }

export const POLICY_TEXT: Record<RetakePolicy, { name: string; short: string }> = {
  latest: { name: 'Latest grade counts', short: 'The new grade replaces the old one, even if it is lower.' },
  highest: { name: 'Highest grade counts', short: 'The better of the grades counts.' },
  all: { name: 'Every attempt counts', short: 'Old and new grades both stay in the CGPA.' },
};

const courseRows = (rows: CourseRow[]) => rows.filter((r) => r.grade && parseCourseCredits(r.credits).value !== null).map((r) => {
  const cr = parseCourseCredits(r.credits).value!, g = r.grade as Exclude<CourseRow['grade'], ''>;
  return [courseTitle(r), fmtCredits(cr), g, fmt2(gradePoint(g)), fmt2(qualityPoints(cr, g))];
});
const COURSE_HEAD = ['Course', 'Credits', 'Grade', 'Grade point', 'Quality points'];
const retakeRows = (s: AppState) => s.retakes.flatMap((r) => {
  const cr = parseCourseCredits(r.credits).value;
  if (cr === null || !r.previous || !r.expected) return [];
  const a = gradePoint(r.previous), b = gradePoint(r.expected);
  return [[r.name.trim() || 'Untitled course', fmtCredits(cr), `${r.previous} (${fmt2(a)})`, `${r.expected} (${fmt2(b)})`, fmtChange(cr * b - cr * a)]];
});
const policyNote = (s: AppState) => `Retake method used: ${POLICY_TEXT[s.policy].name}. ${POLICY_TEXT[s.policy].short}`;
const MEANING = {
  Actual: 'Built from the grades saved in Academic History.',
  Projected: 'Includes grades that are expected or not yet saved.',
  Simulated: 'Hypothetical grades only. Not part of any record.',
};

/** null when there is nothing to report yet. */
export function buildReport(kind: ReportKind, s: AppState): Report | null {
  const make = (title: string, status: Report['status'], rest: Pick<Report, 'summary' | 'tables'>, notes: string[] = []): Report =>
    ({ title, status, meaning: MEANING[status], ...rest, notes: [...(s.sample ? ['This report contains sample data.'] : []), ...notes] });

  if (kind === 'history') {
    const h = selectHistory(s);
    if (!h.hasRecord) return null;
    const last = h.points.at(-1);
    return make('Academic record', 'Actual', {
      summary: [
        ['CGPA', fmt2(h.total.cgpa)], ['Latest semester GPA', fmt2(last?.stats.gpa)], ['CGPA credits', fmtCredits(h.total.cgpaCredits)],
        ['Attempted credits', fmtCredits(h.total.attempted)], ['Earned credits', h.total.earned === null ? 'Not given' : fmtCredits(h.total.earned)], ['Semesters saved', String(h.points.length)],
      ],
      tables: [
        ...(h.opening.credits ? [{ title: 'Record before the first saved semester', head: ['CGPA', 'CGPA credits', 'Earned credits'], numbersFrom: 0, rows: [[fmt2(h.opening.cgpa), fmtCredits(h.opening.credits), h.opening.earned === null ? 'Not given' : fmtCredits(h.opening.earned)]] }] : []),
        ...(h.points.length ? [{ title: 'Semester summary', head: ['Semester', 'GPA', 'CGPA', 'Credits', 'Earned'], numbersFrom: 1, rows: h.points.map((p) => [p.label, fmt2(p.stats.gpa), fmt2(p.total.cgpa), fmtCredits(p.stats.attempted), fmtCredits(p.stats.earned)]) }] : []),
        ...h.semesters.filter((x) => courseRows(x.courses).length).map((x) => ({ title: semesterLabel(x), head: COURSE_HEAD, numbersFrom: 1, rows: courseRows(x.courses) })),
      ],
    }, [policyNote(s)]);
  }

  if (kind === 'calculator') {
    const c = selectCalculator(s);
    if (!c.courses.length) return null;
    return make('Semester and CGPA calculation', 'Projected', {
      summary: [
        ['Semester GPA', fmt2(c.semester.gpa)], ['Updated CGPA', fmt2(c.after.cgpa)], ['Previous CGPA', fmt2(c.before.cgpa)],
        ['Courses and retakes', `${c.newCount} + ${c.retakeCount}`], ['CGPA credits', fmtCredits(c.after.cgpaCredits)], ['Attempted credits', fmtCredits(c.after.attempted)], ['Earned credits', c.after.earned === null ? 'Not given' : fmtCredits(c.after.earned)],
      ],
      tables: [
        ...(c.newCount ? [{ title: 'Courses this semester', head: COURSE_HEAD, numbersFrom: 1, rows: courseRows(s.current) }] : []),
        ...(c.retakeCount ? [{ title: 'Retakes', head: ['Course', 'Credits', 'Previous', 'New', 'Quality point change'], numbersFrom: 1, rows: retakeRows(s) }] : []),
      ],
    }, [policyNote(s), ...(c.incomplete + c.incompleteRetakes ? [`${c.incomplete + c.incompleteRetakes} unfinished row(s) left out.`] : [])]);
  }

  if (kind === 'simulator') {
    const { base } = selectBase(s, 'simulator');
    const list = s.sim.scenarios.map((x) => ({ ...x, ...readCourses(s.sim.courses.map((c) => ({ ...c, grade: x.grades[c.id] ?? '' }))) }));
    if (!list.some((x) => x.courses.length)) return null;
    const { results, best } = simulate(base ?? { cgpa: 0, credits: 0, earned: 0 }, list.filter((x) => x.courses.length), s.policy);
    const name = (id: string) => list.find((x) => x.id === id)!.name;
    return make('What-if comparison', 'Simulated', {
      summary: [['Current CGPA', fmt2(base?.cgpa)], ...results.map((r): [string, string] => [name(r.id), fmt2(r.total.cgpa)])],
      tables: [
        { title: 'Scenario results', head: ['Scenario', 'GPA', 'CGPA', 'Change', ''], numbersFrom: 1, rows: results.map((r) => [name(r.id), fmt2(r.semester.gpa), fmt2(r.total.cgpa), r.change === null ? '–' : fmtCgpaChange(base?.cgpa, r.total.cgpa), best.includes(r.id) ? (best.length > 1 ? 'Tied best' : 'Best') : '']) },
        { title: 'Grades', head: ['Course', 'Credits', ...list.map((x) => x.name)], numbersFrom: 1, rows: s.sim.courses.filter((c) => list.some((x) => x.grades[c.id])).map((c) => [courseTitle(c), c.credits, ...list.map((x) => x.grades[c.id] || '–')]) },
      ],
    }, [policyNote(s)]);
  }

  const { base } = selectBase(s, 'planner');
  const target = parseCgpa(s.planner.target).value, remaining = parseTotalCredits(s.planner.remaining).value;
  if (!base || target === null || !remaining) return null;
  const t = planTarget({ currentCgpa: base.cgpa, currentCredits: base.credits, targetCgpa: target, remainingCredits: remaining });
  const sems = s.planner.plan.map((p) => ({ credits: parseTotalCredits(p.credits).value ?? 0, gpa: parseCgpa(p.gpa).value }));
  const plan = sems.length ? planSemesters(base, target, sems) : null;
  return make('Target CGPA plan', 'Projected', {
    summary: [
      ['Current CGPA', fmt2(base.cgpa)], ['Target CGPA', fmt2(target)], ['Remaining credits', fmtCredits(remaining)],
      ['Required average GPA', t.requiredGpa <= 0 ? 'None' : fmtRequired(t.requiredGpa)], ['Status', { achieved: 'Already achieved', reachable: 'Reachable', unattainable: 'Not attainable' }[t.status]], ['Highest possible CGPA', fmt2(t.bestPossible)],
    ],
    tables: plan ? [{ title: 'Semester plan', head: ['Semester', 'Credits', 'GPA', 'CGPA after'], numbersFrom: 1, rows: plan.rows.map((r, i) => [`Semester ${i + 1}`, fmtCredits(r.credits), fmtRequired(r.gpa), fmt2(r.cgpaAfter)]) }] : [],
  }, ['Required GPAs are rounded up to two decimals.']);
}

/** Keeps numeric parsing for scenario names etc. out of the pages. */
export const parsePositiveInt = (t: string, max: number) => parseNumber(t, { min: 1, max, integer: true, name: 'Semesters' });
