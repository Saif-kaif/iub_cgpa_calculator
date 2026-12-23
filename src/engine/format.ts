/** Display rounding. The tiny nudge keeps binary noise (3.6949999…) from flipping a true half. */
export const round2 = (v: number): number => Math.round((v + Math.sign(v) * 1e-9) * 100) / 100;
export const fmt2 = (v: number | null | undefined): string => (v == null || !Number.isFinite(v) ? '–' : (round2(v) || 0).toFixed(2));
/** Rounded up, so earning the displayed GPA is always enough. */
export const fmtRequired = (v: number): string => (Math.ceil((v - 1e-9) * 100) / 100 || 0).toFixed(2);
export const fmtCredits = (v: number | null | undefined): string => (v == null ? '–' : String(round2(v) || 0));
/** Change between two displayed CGPAs, so "3.41 to 3.45" always reads +0.04. */
export const fmtCgpaChange = (before: number | null | undefined, after: number | null | undefined): string =>
  before == null || after == null ? '–' : fmtChange(round2(after) - round2(before));
export const fmtCreditChange = (v: number): string => `${v > 0 ? '+' : v < 0 ? '−' : ''}${fmtCredits(Math.abs(v))}`;
export function fmtChange(v: number | null | undefined): string {
  if (v == null) return '–';
  const r = round2(v);
  return r === 0 ? '0.00' : `${r > 0 ? '+' : '−'}${Math.abs(r).toFixed(2)}`;
}
