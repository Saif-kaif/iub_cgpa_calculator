/** IUB grading scale. This is the only place grade points are defined. */
export const GRADE_SCALE = [
  { letter: 'A', point: 4.0, min: 90, max: 100 },
  { letter: 'A-', point: 3.7, min: 85, max: 89 },
  { letter: 'B+', point: 3.3, min: 80, max: 84 },
  { letter: 'B', point: 3.0, min: 75, max: 79 },
  { letter: 'B-', point: 2.7, min: 70, max: 74 },
  { letter: 'C+', point: 2.3, min: 65, max: 69 },
  { letter: 'C', point: 2.0, min: 60, max: 64 },
  { letter: 'C-', point: 1.7, min: 55, max: 59 },
  { letter: 'D+', point: 1.3, min: 50, max: 54 },
  { letter: 'D', point: 1.0, min: 45, max: 49 },
  { letter: 'F', point: 0.0, min: 0, max: 44 },
] as const;

export type Letter = (typeof GRADE_SCALE)[number]['letter'];
export const LETTERS: readonly Letter[] = GRADE_SCALE.map((g) => g.letter);
export const MAX_GPA = 4;

const POINTS = Object.fromEntries(GRADE_SCALE.map((g) => [g.letter, g.point])) as Record<Letter, number>;

export const gradePoint = (letter: Letter): number => POINTS[letter];
export const isLetter = (v: unknown): v is Letter => typeof v === 'string' && Object.hasOwn(POINTS, v);
export const isPassing = (letter: Letter): boolean => letter !== 'F';

/** Letter for a numerical mark. Bands are continuous: 89.5 is below 90, so it is an A-. */
export function letterForMark(mark: number): Letter | null {
  if (!Number.isFinite(mark) || mark < 0 || mark > 100) return null;
  return GRADE_SCALE.find((g) => mark >= g.min)!.letter;
}
