import { fmt2 } from '../engine';
import { describe, expect, it } from 'vitest';
import { buildReport, type ReportKind } from '../lib/report';
import { reportToPdf } from '../lib/pdf';
import { parseTranscript } from '../lib/transcript';
import { saveCurrentSemester } from './actions';
import { blankRow, initialState, readState } from './model';
import { sampleState } from './sample';
import { readCourses, readOpening, savedCourses, selectBase, selectCalculator, selectHistory } from './selectors';

describe('state to engine', () => {
  it('skips blank rows and reports unfinished ones', () => {
    const rows = [blankRow(), { ...blankRow(), name: 'Algorithms' }, { ...blankRow(), grade: 'A' as const }, { ...blankRow(), grade: 'A' as const, credits: '-3' }];
    const r = readCourses(rows);
    expect(r.courses).toHaveLength(1);
    expect(r.incomplete).toBe(2);
  });
  it('asks for the missing half of a previous record', () => {
    expect(readOpening({ cgpa: '3.2', credits: '', earned: '' }).errors.credits).toBeTruthy();
    expect(readOpening({ cgpa: '', credits: '60', earned: '' }).errors.cgpa).toBeTruthy();
    expect(readOpening({ cgpa: '5', credits: '60', earned: '' }).opening.credits).toBe(0);
    expect(readOpening({ cgpa: '3', credits: '60', earned: '' }).opening.earned).toBeNull();
  });
  it('saving the current semester does not change the CGPA it projected', () => {
    for (const start of [sampleState(), { ...sampleState(), semesters: [], opening: { cgpa: '3.2', credits: '60', earned: '57' } }]) {
      const before = selectCalculator(start).after;
      const next = saveCurrentSemester(start, 'Spring', 2026);
      expect(selectHistory(next).total).toEqual(before);
      expect(selectCalculator(next).after).toEqual(before);
    }
  });
  const reference = () => ({
    ...initialState(),
    opening: { cgpa: '3.58', credits: '94', earned: '94' },
    current: ([['4', 'A'], ['3', 'A-'], ['3', 'B+'], ['2', 'A']] as const).map(([credits, grade]) => ({ ...blankRow(), credits, grade })),
    retakes: [{ id: 'r1', name: '', credits: '4', previous: 'B' as const, expected: 'A-' as const }, { id: 'r2', name: '', credits: '', previous: 'D' as const, expected: 'B+' as const }],
  });
  it('matches the existing IUB calculator: courses and retakes give one CGPA of 3.63 over 106 credits', () => {
    const c = selectCalculator(reference());
    expect(c.after.cgpa).toBeCloseTo((3.58 * 94 + 45 + 2.8) / 106, 12);
    expect(fmt2(c.after.cgpa)).toBe('3.63');
    expect(c.after).toMatchObject({ earned: 106, cgpaCredits: 106, attempted: 110 });
    expect(c).toMatchObject({ newCount: 4, retakeCount: 1, incompleteRetakes: 1 });
    expect(fmt2(c.withoutRetakes.cgpa)).toBe('3.60');
  });
  it('counts several retakes, and a lower grade pulls the CGPA down', () => {
    const s = reference();
    s.retakes[1].credits = '3';
    expect(selectCalculator(s).after.cgpa).toBeCloseTo((3.58 * 94 + 45 + 2.8 + 6.9) / 106, 12);
    const worse = { ...s, current: [], retakes: [{ id: 'r', name: '', credits: '3', previous: 'A' as const, expected: 'C' as const }] };
    expect(selectCalculator(worse).after.cgpa).toBeCloseTo((3.58 * 94 - 6) / 94, 12);
  });
  it('matches a retake to a saved course by code or title', () => {
    const s = sampleState();
    for (const name of ['PHY101', 'phy 101', 'PHY101 University Physics I']) {
      const c = selectCalculator({ ...s, current: [], retakes: [{ id: 'r', name, credits: '3', previous: 'B-', expected: 'A' }] });
      expect(c.after.cgpaCredits).toBe(c.before.cgpaCredits);
      expect(c.after.qualityPoints - c.before.qualityPoints).toBeCloseTo(3 * 1.3, 12);
    }
  });
  it('refuses to overwrite a saved semester', () => {
    const s = sampleState();
    expect(saveCurrentSemester(s, 'Autumn', 2025)).toBe(s);
  });
  it('sample retake is detected: MAT104 counts once', () => {
    const h = selectHistory(sampleState());
    expect(h.total.replaced).toBe(1);
    expect(h.total.attempted - h.total.cgpaCredits).toBe(3);
    expect(savedCourses(sampleState()).filter((c) => c.code === 'MAT104').map((c) => c.grade)).toEqual(['B+']);
  });
  it('simulated grades never reach the actual record', () => {
    const s = sampleState();
    const changed = { ...s, sim: { ...s.sim, scenarios: s.sim.scenarios.map((x) => ({ ...x, grades: Object.fromEntries(Object.keys(x.grades).map((k) => [k, 'F' as const])) })) } };
    expect(selectHistory(changed)).toEqual(selectHistory(s));
    expect(selectCalculator(changed)).toEqual(selectCalculator(s));
  });
  it('custom base is used only when valid', () => {
    const s = initialState();
    s.bases.planner = { mode: 'custom', cgpa: '4.5', credits: '60' };
    expect(selectBase(s, 'planner').base).toBeNull();
    expect(selectBase(s, 'planner').errors.cgpa).toBeTruthy();
  });
});

describe('saved data', () => {
  it('round-trips', () => {
    const s = sampleState();
    expect(readState(JSON.parse(JSON.stringify(s)))).toEqual(s);
  });
  it('rejects foreign files and drops bad values', () => {
    for (const bad of [null, 'x', [], {}, { version: 2, semesters: [] }]) expect(readState(bad)).toBeNull();
    const r = readState({ version: 1, semesters: [{ term: 'Winter', year: 2025 }, { term: 'Spring', year: 2025, courses: [{ name: 'X', credits: 3, grade: 'A+' }] }, { term: 'Spring', year: 2025 }] })!;
    expect(r.semesters).toHaveLength(1);
    expect(r.semesters[0].courses[0]).toMatchObject({ credits: '3', grade: '' });
  });
});

describe('transcript reader', () => {
  it('reads semesters, codes, credits and grades', () => {
    const r = parseTranscript('Name: Test Student ID 1234567\nAutumn 2024\nCSE 101 Introduction to Programming 3.00 A- 3.70 11.10\nMAT104 Calculus 2 3 C+\nSpring, 2025\n1 CSE203L Data Structures Lab 1.0 A 4.00');
    expect(r.rows).toEqual([
      { code: 'CSE101', name: 'Introduction to Programming', credits: '3', grade: 'A-', term: 'Autumn', year: '2024', note: '' },
      { code: 'MAT104', name: 'Calculus 2', credits: '3', grade: 'C+', term: 'Autumn', year: '2024', note: '' },
      { code: 'CSE203L', name: 'Data Structures Lab', credits: '1', grade: 'A', term: 'Spring', year: '2025', note: '' },
    ]);
  });
  it('reads grade-before-credits lines and maps Fall to Autumn', () => {
    const r = parseTranscript('Fall 2023\nENG101 Listening and Speaking B+ 3.0');
    expect(r.rows[0]).toMatchObject({ grade: 'B+', credits: '3', term: 'Autumn', year: '2023' });
  });
  it('shows what it could not use', () => {
    const r = parseTranscript('Summer 2024\nPHY101 Physics 3.0 W\nCSE999 Something unreadable');
    expect(r.rows[0]).toMatchObject({ grade: '' });
    expect(r.rows[0].note).toContain('W');
    expect(r.unread).toEqual(['CSE999 Something unreadable']);
  });
});

describe('reports', () => {
  const kinds: ReportKind[] = ['calculator', 'simulator', 'planner', 'history'];
  it.each(kinds)('%s builds a labelled report and a PDF', async (k) => {
    const r = buildReport(k, sampleState())!;
    expect(r.status).toBe({ history: 'Actual', simulator: 'Simulated' }[k as string] ?? 'Projected');
    const pdf = new Uint8Array(await (await reportToPdf(r)).arrayBuffer());
    expect(new TextDecoder().decode(pdf.slice(0, 5))).toBe('%PDF-');
    expect(pdf.length).toBeGreaterThan(3000);
  });
  it.each(kinds)('%s is empty for a new user', (k) => expect(buildReport(k, initialState())).toBeNull());
});
