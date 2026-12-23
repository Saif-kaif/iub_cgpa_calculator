import { cumulative, semesterStats, type CumulativeStats, type EngineCourse, type Opening, type RetakePolicy, type SemesterStats } from './cgpa';

export interface ScenarioResult { id: string; semester: SemesterStats; total: CumulativeStats; change: number | null }

export function simulate(current: Opening, scenarios: readonly { id: string; courses: readonly EngineCourse[] }[], policy: RetakePolicy) {
  const results: ScenarioResult[] = scenarios.map((s) => {
    const total = cumulative(current, [s.courses], policy);
    return {
      id: s.id,
      semester: semesterStats(s.courses),
      total,
      change: total.cgpa !== null && current.credits > 0 ? total.cgpa - current.cgpa : null,
    };
  });
  // A scenario with fewer graded courses isn't comparable, so only the fullest ones are ranked.
  const most = Math.max(0, ...results.map((r) => r.semester.courses));
  const ranked = most > 0 ? results.filter((r) => r.semester.courses === most && r.total.cgpa !== null) : [];
  const top = ranked.length > 1 ? Math.max(...ranked.map((r) => r.total.cgpa!)) : null;
  /** All scenarios sharing the best CGPA, so ties are reported as ties. */
  const best = top === null ? [] : ranked.filter((r) => Math.abs(r.total.cgpa! - top) < 1e-9).map((r) => r.id);
  return { results, best, ranked: ranked.length };
}
