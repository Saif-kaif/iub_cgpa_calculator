import { MAX_GPA } from './grades';

export type Parsed = { value: number; error?: undefined } | { value: null; error?: string };

/** Parse a typed number. Blank gives value null and no error. */
export function parseNumber(text: string, { min = 0, max = Infinity, name = 'Value', integer = false } = {}): Parsed {
  const t = text.trim();
  if (!t) return { value: null };
  if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(t)) return { value: null, error: `${name} must be a number.` };
  const value = Number(t);
  if (value < min) return { value: null, error: min === 0 ? `${name} can't be negative.` : `${name} must be at least ${min}.` };
  if (value > max) return { value: null, error: `${name} can't be more than ${max}.` };
  if (integer && !Number.isInteger(value)) return { value: null, error: `${name} must be a whole number.` };
  return { value };
}

export const MAX_COURSE_CREDITS = 20;
export const MAX_TOTAL_CREDITS = 300;
export const parseCgpa = (t: string, name = 'CGPA') => parseNumber(t, { max: MAX_GPA, name });
export const parseCourseCredits = (t: string) => parseNumber(t, { max: MAX_COURSE_CREDITS, name: 'Credits' });
export const parseTotalCredits = (t: string, name = 'Credits') => parseNumber(t, { max: MAX_TOTAL_CREDITS, name });
