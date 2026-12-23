import { describe, expect, it } from 'vitest';
import {
  cumulative, distributeCredits, EMPTY_OPENING, extremes, fmt2, fmtCgpaChange, fmtChange, fmtCreditChange, fmtRequired, GRADE_SCALE, gradeDistribution,
  gradePoint, letterForMark, LETTERS, parseCgpa, parseCourseCredits, parseNumber, planSemesters, planTarget, progression,
  requiredGpa, semesterStats, simulate, type EngineCourse, type HistorySemester, type Opening,
} from './index';

const c = (credits: number, grade: EngineCourse['grade'], code?: string, retakeOf?: EngineCourse['grade']): EngineCourse => ({ credits, grade, code, retakeOf });
const open = (cgpa: number, credits: number, earned: number | null = credits): Opening => ({ cgpa, credits, earned });

describe('grading scale', () => {
  it('has the exact IUB points', () => {
    expect(GRADE_SCALE.map((g) => [g.letter, g.point])).toEqual([
      ['A', 4], ['A-', 3.7], ['B+', 3.3], ['B', 3], ['B-', 2.7], ['C+', 2.3], ['C', 2], ['C-', 1.7], ['D+', 1.3], ['D', 1], ['F', 0],
    ]);
  });
  it('maps every whole mark to the band that contains it', () => {
    for (let m = 0; m <= 100; m++) {
      const g = GRADE_SCALE.find((x) => m >= x.min && m <= x.max)!;
      expect(letterForMark(m)).toBe(g.letter);
    }
  });
  it('handles boundaries and rejects marks outside 0–100', () => {
    expect(letterForMark(44)).toBe('F');
    expect(letterForMark(45)).toBe('D');
    expect(letterForMark(89.99)).toBe('A-');
    expect(letterForMark(90)).toBe('A');
    for (const bad of [-1, 100.1, NaN, Infinity]) expect(letterForMark(bad)).toBeNull();
  });
});

describe('semester GPA', () => {
  it('weights by credits', () => {
    const s = semesterStats([c(3, 'A'), c(4, 'B'), c(1, 'C')]);
    expect(s.qualityPoints).toBe(26);
    expect(s.gpa).toBe(3.25);
  });
  it.each(LETTERS)('a single %s gives its own grade point', (l) => {
    expect(semesterStats([c(3, l)]).gpa).toBeCloseTo(gradePoint(l), 12);
  });
  it('counts an F in attempted credits but not in earned credits', () => {
    const s = semesterStats([c(3, 'A'), c(3, 'F')]);
    expect(s).toMatchObject({ attempted: 6, earned: 3, gpa: 2 });
  });
  it('has no GPA for no courses or zero credits', () => {
    expect(semesterStats([]).gpa).toBeNull();
    expect(semesterStats([c(0, 'A')]).gpa).toBeNull();
    expect(semesterStats([c(0, 'F'), c(3, 'B')]).gpa).toBe(3);
  });
});

describe('cumulative CGPA', () => {
  it('follows (previous QP + current QP) / (previous credits + current credits)', () => {
    const r = cumulative(open(3.2, 60), [[c(3, 'A'), c(3, 'B+'), c(3, 'A-')]]);
    expect(r.cgpa).toBeCloseTo((3.2 * 60 + 33) / 69, 12);
    expect(r.cgpaCredits).toBe(69);
  });
  it('equals the semester GPA for a first semester', () => {
    expect(cumulative(EMPTY_OPENING, [[c(3, 'A'), c(3, 'B')]]).cgpa).toBe(3.5);
  });
  it('is null with no credits at all', () => {
    expect(cumulative(EMPTY_OPENING, []).cgpa).toBeNull();
    expect(cumulative(EMPTY_OPENING, [[c(0, 'A')]]).cgpa).toBeNull();
  });
  it('keeps CGPA credits, attempted credits and earned credits separate', () => {
    const r = cumulative(open(3, 30, 27), [[c(3, 'F'), c(3, 'A')]]);
    expect(r).toMatchObject({ cgpaCredits: 36, attempted: 36, earned: 30 });
  });
  it('never guesses earned credits that were not given', () => {
    expect(cumulative(open(3, 30, null), [[c(3, 'A')]]).earned).toBeNull();
  });
  it('does not round intermediate values', () => {
    const sems = Array.from({ length: 9 }, () => [c(3, 'A-'), c(4, 'B+'), c(1, 'C-')]);
    const oneBlock = semesterStats(sems.flat()).gpa!;
    expect(cumulative(EMPTY_OPENING, sems).cgpa).toBeCloseTo(oneBlock, 12);
  });
});

describe('retake policies', () => {
  const sems = [[c(3, 'C', 'CSE 303'), c(3, 'A', 'MAT101')], [c(3, 'B', 'cse-303')]];
  it('latest: the new grade replaces the old one', () => {
    const r = cumulative(EMPTY_OPENING, sems, 'latest');
    expect(r).toMatchObject({ cgpa: 3.5, cgpaCredits: 6, attempted: 9, earned: 6, replaced: 1 });
  });
  it('latest: a worse new grade still replaces', () => {
    const worse = [[c(3, 'B', 'X1')], [c(3, 'F', 'X1')]];
    expect(cumulative(EMPTY_OPENING, worse, 'latest')).toMatchObject({ cgpa: 0, earned: 0 });
    expect(cumulative(EMPTY_OPENING, worse, 'highest')).toMatchObject({ cgpa: 3, earned: 3 });
  });
  it('all: both attempts count, but credits are earned once', () => {
    const r = cumulative(EMPTY_OPENING, sems, 'all');
    expect(r).toMatchObject({ cgpa: 3, cgpaCredits: 9, attempted: 9, earned: 6 });
  });
  it('handles three attempts', () => {
    const three = [[c(3, 'F', 'X1')], [c(3, 'B', 'X1')], [c(3, 'C', 'X1')]];
    expect(cumulative(EMPTY_OPENING, three, 'latest').cgpa).toBe(2);
    expect(cumulative(EMPTY_OPENING, three, 'highest').cgpa).toBe(3);
    expect(cumulative(EMPTY_OPENING, three, 'all').cgpa).toBeCloseTo(5 / 3, 12);
  });
  it('never merges courses without a code, or duplicates inside one semester', () => {
    expect(cumulative(EMPTY_OPENING, [[c(3, 'A')], [c(3, 'B')]]).cgpaCredits).toBe(6);
    expect(cumulative(EMPTY_OPENING, [[c(3, 'A', 'X1'), c(3, 'B', 'X1')]]).cgpaCredits).toBe(6);
  });
  it('replaces a grade that sits inside the opening record', () => {
    const r = cumulative(open(3, 30, 27), [[c(3, 'A', undefined, 'F')]], 'latest');
    expect(r.cgpa).toBeCloseTo((90 + 12) / 30, 12);
    expect(r).toMatchObject({ cgpaCredits: 30, earned: 30, attempted: 33 });
  });
  it('gives the same answer whether the first attempt is listed or in the opening record', () => {
    const listed = cumulative(EMPTY_OPENING, [[c(3, 'C', 'A1'), c(4, 'B+', 'B1')], [c(3, 'A-', 'A1')]]);
    const first = semesterStats([c(3, 'C'), c(4, 'B+')]);
    const carried = cumulative(open(first.gpa!, 7, 7), [[c(3, 'A-', 'A1', 'C')]]);
    expect(carried.cgpa).toBeCloseTo(listed.cgpa!, 12);
    expect(carried.earned).toBe(listed.earned);
  });
  it('flags a retake that cannot fit inside the opening record', () => {
    const r = cumulative(open(2, 2), [[c(3, 'A', undefined, 'C')]]);
    expect(r.inconsistent).toBe(true);
    expect(r.cgpa).toBeNull();
  });
});

describe('what-if simulator', () => {
  const run = (list: EngineCourse[][]) => simulate(open(3, 60), list.map((courses, i) => ({ id: String.fromCharCode(65 + i), courses })), 'latest');
  it('compares the example scenarios', () => {
    const r = run([[c(3, 'A'), c(3, 'B+'), c(3, 'A-')], [c(3, 'A-'), c(3, 'A'), c(3, 'B')]]);
    expect(r.results[0].total.cgpa).toBeCloseTo((180 + 33) / 69, 12);
    expect(r.results[1].total.cgpa).toBeCloseTo((180 + 32.1) / 69, 12);
    expect(r.best).toEqual(['A']);
  });
  it('reports ties and negative changes', () => {
    const r = run([[c(3, 'C')], [c(3, 'C')]]);
    expect(r.best).toEqual(['A', 'B']);
    expect(r.results[0].change).toBeLessThan(0);
  });
  it('ranks only scenarios with the same number of graded courses', () => {
    const r = run([[c(3, 'A'), c(3, 'A')], [c(3, 'B'), c(3, 'B')], [c(3, 'A')]]);
    expect(r.best).toEqual(['A']);
    expect(r.ranked).toBe(2);
    expect(run([[c(3, 'A'), c(3, 'A')], [c(3, 'A')]]).best).toEqual([]);
  });
  it('leaves its inputs untouched', () => {
    const base = Object.freeze(open(3, 60));
    const courses = Object.freeze([Object.freeze(c(3, 'A'))]);
    expect(() => simulate(base, [{ id: 'A', courses }], 'latest')).not.toThrow();
  });
});

describe('target planner', () => {
  const t = (currentCgpa: number, currentCredits: number, targetCgpa: number, remainingCredits: number) => ({ currentCgpa, currentCredits, targetCgpa, remainingCredits });
  it('uses the required GPA formula, and reaching it reaches the target', () => {
    const req = requiredGpa(t(3.2, 90, 3.4, 40));
    expect(req).toBeCloseTo(3.85, 12);
    expect((3.2 * 90 + req * 40) / 130).toBeCloseTo(3.4, 12);
  });
  it('separates reachable, unattainable and achieved', () => {
    expect(planTarget(t(3.2, 90, 3.4, 40)).status).toBe('reachable');
    expect(planTarget(t(2.5, 100, 3.5, 20)).status).toBe('unattainable');
    expect(planTarget(t(3.6, 90, 3.5, 40)).status).toBe('achieved');
    expect(planTarget(t(3.5, 90, 3.5, 40)).status).toBe('achieved');
  });
  it('treats exactly 4.00 as reachable', () => {
    const r = planTarget(t(3, 60, 3.5, 60));
    expect(r.requiredGpa).toBeCloseTo(4, 12);
    expect(r.status).toBe('reachable');
  });
  it('works for a new student', () => {
    expect(planTarget(t(0, 0, 3.5, 30))).toMatchObject({ status: 'reachable', requiredGpa: 3.5 });
  });
  it('finds how many all-A credits would be enough', () => {
    expect(planTarget(t(3, 60, 3.5, 10)).minCreditsAtMax).toBeCloseTo(60, 12);
    expect(planTarget(t(3, 60, 4, 10)).minCreditsAtMax).toBeNull();
  });
  it('distributes credits without losing any', () => {
    for (const [total, n] of [[40, 3], [15, 4], [10.5, 3], [2, 5], [7.5, 1], [31.5, 2]]) {
      const parts = distributeCredits(total, n);
      expect(parts).toHaveLength(n);
      expect(parts.reduce((a, b) => a + b, 0)).toBeCloseTo(total, 12);
    }
    expect(distributeCredits(0, 3)).toEqual([]);
    expect(distributeCredits(10, 0)).toEqual([]);
  });
  it('rebalances open semesters around a fixed GPA', () => {
    const p = planSemesters({ cgpa: 3.2, credits: 90 }, 3.4, [{ credits: 20, gpa: 3.8 }, { credits: 20, gpa: null }]);
    expect(p.neededInOpen).toBeCloseTo(3.9, 12);
    expect(p.finalCgpa).toBeCloseTo(3.4, 12);
    expect(p.meetsTarget).toBe(true);
    const low = planSemesters({ cgpa: 3.2, credits: 90 }, 3.4, [{ credits: 20, gpa: 3.0 }, { credits: 20, gpa: null }]);
    expect(low.neededInOpen).toBeGreaterThan(4);
    expect(low.meetsTarget).toBe(false);
  });
});

describe('academic history', () => {
  const sems: HistorySemester[] = [
    { id: 'c', term: 'Autumn', year: 2025, courses: [c(3, 'B')] },
    { id: 'a', term: 'Spring', year: 2025, courses: [c(3, 'A')] },
    { id: 'b', term: 'Summer', year: 2025, courses: [c(3, 'C')] },
  ];
  it('orders semesters by date and accumulates', () => {
    const p = progression(EMPTY_OPENING, sems, 'latest');
    expect(p.map((x) => x.label)).toEqual(['Spring 2025', 'Summer 2025', 'Autumn 2025']);
    expect(p.map((x) => x.total.cgpa)).toEqual([4, 3, 3]);
  });
  it('finds highest and lowest semesters only when they differ', () => {
    expect(extremes(progression(EMPTY_OPENING, sems, 'latest'))).toEqual({ highest: ['a'], lowest: ['b'] });
    expect(extremes(progression(EMPTY_OPENING, sems.slice(0, 1), 'latest'))).toEqual({ highest: [], lowest: [] });
    expect(extremes([])).toEqual({ highest: [], lowest: [] });
  });
  it('counts every letter', () => {
    const d = gradeDistribution([c(3, 'A'), c(3, 'A'), c(3, 'F')]);
    expect(d).toHaveLength(11);
    expect(d[0].count).toBe(2);
    expect(d[10].count).toBe(1);
  });
});

describe('validation and display', () => {
  it('rejects impossible values', () => {
    for (const bad of ['4.01', '-1', 'abc', '3.5.5', '1e3', 'NaN']) expect(parseCgpa(bad).error).toBeTruthy();
    for (const ok of ['0', '4', '4.00', '3.', '.5', ' 3.25 ']) expect(parseCgpa(ok).error).toBeUndefined();
    expect(parseCgpa('')).toEqual({ value: null });
    expect(parseCourseCredits('21').error).toBeTruthy();
    expect(parseNumber('2.5', { integer: true }).error).toBeTruthy();
  });
  it('rounds only for display', () => {
    expect(fmt2(3.695)).toBe('3.70');
    expect(fmt2(1.005)).toBe('1.01');
    expect(fmt2(-0.001)).toBe('0.00');
    expect(fmt2(null)).toBe('–');
    expect(fmtChange(-0.054)).toBe('−0.05');
    expect(fmtChange(0.12)).toBe('+0.12');
    expect(fmtCgpaChange(3.4051, 3.4149)).toBe('0.00');
    expect(fmtCgpaChange(3.4149, 3.4151)).toBe('+0.01');
    expect(fmtCreditChange(-1.5)).toBe('−1.5');
    expect(fmtRequired(3.331)).toBe('3.34');
    expect(fmtRequired(3.85)).toBe('3.85');
  });
});
