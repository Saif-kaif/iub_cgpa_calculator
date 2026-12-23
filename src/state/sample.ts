import type { Letter, Term } from '../engine';
import { blankSim, initialState, uid } from './model';
import type { AppState, CourseRow } from './types';

const row = (code: string, name: string, credits: number, grade: Letter): CourseRow => ({ id: uid(), code, name, credits: String(credits), grade, retakeOf: '' });
const sem = (term: Term, year: number, courses: CourseRow[]) => ({ id: uid(), term, year, courses });

/** Invented record for trying the app. The interface labels it as sample data. */
export function sampleState(): AppState {
  const s = initialState();
  const current = [
    row('CSE303', 'Database Management', 3, 'A'),
    row('CSE303L', 'Database Management Lab', 1, 'A'),
    row('CSE211', 'Algorithms', 3, 'A-'),
    row('MAT212', 'Probability and Statistics', 3, 'B+'),
  ];
  const sim = blankSim();
  sim.courses = current.slice(0, 3).map(({ grade: _g, ...c }) => ({ ...c, id: uid() }));
  const grades: Letter[][] = [['A', 'B+', 'A-'], ['A-', 'A', 'B']];
  sim.scenarios.forEach((sc, i) => sim.courses.forEach((c, j) => (sc.grades[c.id] = grades[i][j])));
  return {
    ...s,
    semesters: [
      sem('Autumn', 2024, [row('CSE101', 'Introduction to Programming', 3, 'B+'), row('CSE101L', 'Programming Lab', 1, 'A-'), row('MAT104', 'Calculus I', 3, 'C'), row('ENG101', 'Listening and Speaking', 3, 'B+')]),
      sem('Spring', 2025, [row('CSE104', 'Electrical Circuit Analysis', 3, 'B'), row('CSE203', 'Data Structures', 3, 'A-'), row('CSE203L', 'Data Structures Lab', 1, 'A'), row('PHY101', 'University Physics I', 3, 'B-')]),
      sem('Summer', 2025, [row('MAT104', 'Calculus I', 3, 'B+'), row('CSE201', 'Discrete Mathematics', 3, 'A-'), row('ENG102', 'English Reading Skills', 3, 'B')]),
      sem('Autumn', 2025, [row('CSE210', 'Electronics I', 3, 'B+'), row('CSE213', 'Object Oriented Programming', 3, 'A'), row('CSE213L', 'OOP Lab', 1, 'A'), row('MAT203', 'Linear Algebra', 3, 'A-')]),
    ],
    current,
    retakes: [{ id: uid(), name: 'PHY101 University Physics I', credits: '3', previous: 'B-', expected: 'A-' }],
    sim,
    planner: { target: '3.60', remaining: '60', semesters: '5', plan: Array.from({ length: 5 }, () => ({ credits: '12', gpa: '' })) },
    sample: true,
  };
}
