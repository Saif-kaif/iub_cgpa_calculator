import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { fmt2, fmtCgpaChange, fmtCredits, semesterStats, type Letter } from '../engine';
import { GradeChart, TrendChart } from '../components/Charts';
import { loadSample } from '../components/DataDialog';
import { GradeRuler } from '../components/GradeRuler';
import { Button, Empty, GradeSelect, StatusTag } from '../components/ui';
import { selectCalculator, selectHistory } from '../state/selectors';
import { useAppState } from '../state/store';

const FEATURES = [
  ['calculator', 'CGPA Calculator', 'What is my CGPA after this semester?', 'Add courses and grades, and watch the GPA and CGPA change.'],
  ['retake', 'Retakes', 'Is it worth retaking this course?', 'Add retakes in the same calculator and see what they change.'],
  ['simulator', 'What-if Simulator', 'What if I get a B+ and not an A?', 'Put up to four sets of grades side by side.'],
  ['planner', 'Target Planner', 'What do I need for a 3.50?', 'Get the average GPA to aim for, split over your semesters.'],
  ['history', 'Academic History', 'How have I done so far?', 'Keep every semester, see trends and compare any two.'],
  ['grading', 'Grading System', 'Which grade is a 78?', 'Look up marks, letters and grade points.'],
] as const;

const link = 'inline-flex min-h-12 items-center justify-center rounded-[10px] px-6 text-base font-bold transition-colors';

export function Home() {
  return (
    <>
      <section className="bg-[#ff7d1f] text-ink">
        <div className="mx-auto grid max-w-[1280px] items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:py-20">
          <div>
            <h1 tabIndex={-1} className="text-[42px] font-extrabold !leading-[1.02] outline-none sm:text-[60px]">Calculate Your IUB CGPA Smarter.</h1>
            <p className="mt-5 max-w-lg text-lg">Your academic journey, simplified. Calculate your GPA, plan your target CGPA, simulate grades, and track your academic progress.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href="#calculator" className={`${link} bg-white text-[#b34100] hover:bg-[#ffeadb]`}>Calculate My CGPA</a>
              <button type="button" onClick={() => document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' })} className={`${link} border-2 border-ink hover:bg-white/30`}>Explore Features</button>
            </div>
          </div>
          <HeroDemo />
        </div>
      </section>
      <Dashboard />
      <section id="features" className="mx-auto max-w-[1280px] px-4 py-16 sm:px-6">
        <h2 className="mb-6 text-[32px]">What do you want to find out?</h2>
        <ul className="grid gap-x-12 md:grid-cols-2">
          {FEATURES.map(([id, name, question, text]) => (
            <li key={id} className="border-t border-line"><a href={`#${id}`} className="group flex h-full items-center gap-4 py-5">
              <span className="flex-1"><span className="block font-display text-[21px] font-bold leading-tight group-hover:text-link">{question}</span><span className="mt-1.5 block text-muted"><b className="font-semibold text-ink">{name}.</b> {text}</span></span>
              <ArrowRight aria-hidden className="shrink-0 text-link transition-transform group-hover:translate-x-1" />
            </a></li>
          ))}
        </ul>
      </section>
    </>
  );
}

/** A working four-course example, so the first screen already calculates something. */
function HeroDemo() {
  const [grades, setGrades] = useState<Letter[]>(['A', 'B+', 'A-', 'B']);
  const courses = [['Programming', 3], ['Calculus', 3], ['Physics', 3], ['Lab', 1]] as const;
  const { gpa } = semesterStats(courses.map(([, credits], i) => ({ credits, grade: grades[i] })));
  return (
    <div className="rounded-3xl bg-surface p-5 text-ink shadow-[0_24px_60px_-24px_rgb(70_25_0/.55)] sm:p-7">
      <div className="flex items-end justify-between gap-4"><p className="max-w-44 text-[15px] text-muted">Sample semester. Change a grade and watch the GPA move.</p><p className="big shrink-0 text-[64px] text-link sm:text-[104px]" aria-live="polite" aria-label={`GPA ${fmt2(gpa)}`}>{fmt2(gpa)}</p></div>
      <div className="mt-4"><GradeRuler value={gpa} label="Sample GPA" /></div>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">{courses.map(([name, credits], i) => (
        <div key={name}><span className="mb-1 block text-sm text-muted">{name}, {credits} cr</span><GradeSelect label={`${name} grade`} value={grades[i]} onChange={(g) => g && setGrades(grades.map((x, j) => (j === i ? g : x)))} /></div>
      ))}</div>
    </div>
  );
}

function Dashboard() {
  const s = useAppState();
  const h = selectHistory(s), calc = selectCalculator(s);
  const latest = h.points.at(-1), previous = h.points.at(-2);
  const projected = calc.courses.length > 0;
  return (
    <section aria-labelledby="dash" className="mx-auto max-w-[1280px] px-4 pt-14 sm:px-6">
      <h2 id="dash" className="mb-6 text-[32px]">Your dashboard</h2>
      {!h.hasRecord && !projected ? (
        <Empty title="Your results will show up here" actions={<><a href="#calculator" className={`${link} !min-h-11 bg-[#cc4e00] !px-5 text-[15px] text-white hover:bg-[#a83f00]`}>Add my courses</a><Button onClick={loadSample}>Try sample data</Button></>}>Enter your courses or save a semester, and this page fills with your CGPA, credits, grades and trend.</Empty>
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          <article className="on-brand flex flex-col justify-between gap-5 rounded-2xl bg-deep p-6 text-white lg:col-span-5">
            <div className="flex items-center justify-between"><h3 className="text-xl">Current CGPA</h3><StatusTag status="Actual" onBrand /></div>
            <div><p className="big text-[96px]">{fmt2(h.total.cgpa)}</p>
              <p className="mt-2 min-h-6 text-white">{h.total.cgpa === null ? 'Save a semester to record your first CGPA.' : previous && latest && previous.total.cgpa !== null ? `${fmtCgpaChange(previous.total.cgpa, latest.total.cgpa)} since ${previous.label}` : `Over ${fmtCredits(h.total.cgpaCredits)} credits`}</p></div>
            <GradeRuler onBrand value={h.total.cgpa} label="Current CGPA" />
          </article>
          <article className="panel p-6 lg:col-span-7">
            <h3 className="mb-2 text-xl">Summary</h3>
            <dl className="grid grid-cols-2 sm:grid-cols-3">
              {([
                ['Latest semester GPA', fmt2(latest?.stats.gpa), latest?.label ?? 'None saved'], ['Attempted credits', fmtCredits(h.total.attempted), 'Retakes included'], ['Earned credits', h.total.earned === null ? '–' : fmtCredits(h.total.earned), h.total.earned === null ? 'Not given yet' : 'Passed courses'],
                ['Courses', String(h.courses.length), 'In saved semesters'], ['Completed semesters', String(h.points.length), 'In your history'], ['Credits in CGPA', fmtCredits(h.total.cgpaCredits), 'Used as the divisor'],
              ] as const).map(([k, v, note]) => <div key={k} className="py-4 pr-4"><dt className="text-[15px] text-muted">{k}</dt><dd><span className="big mt-1.5 block text-[34px]">{v}</span><span className="mt-1 block text-sm text-muted">{note}</span></dd></div>)}
            </dl>
          </article>
          {projected && (
            <article className="panel p-6 lg:col-span-12">
              <div className="grid items-center gap-x-10 gap-y-4 lg:grid-cols-[auto_1fr]">
                <div><div className="flex items-center gap-4"><h3 className="text-xl">After this semester</h3><StatusTag status="Projected" /></div>
                  <p className="nums mt-1 text-[17px]">{calc.before.cgpa !== null && <>{fmt2(calc.before.cgpa)} becomes </>}<b className="text-2xl">{fmt2(calc.after.cgpa)}</b>, with a semester GPA of {fmt2(calc.semester.gpa)}. <a href="#calculator" className="font-semibold text-link underline">Open calculator</a></p></div>
                <GradeRuler value={calc.after.cgpa} from={calc.before.cgpa} label="Projected CGPA" fromLabel="currently" />
              </div>
            </article>
          )}
          <article className="panel p-6 lg:col-span-7"><h3 className="mb-3 text-xl">Academic progress</h3>{h.points.length > 1 ? <TrendChart points={h.points} /> : <p className="grid h-64 place-items-center rounded-xl bg-sunken p-6 text-center text-muted">Save at least two semesters to see your trend.</p>}</article>
          <article className="panel p-6 lg:col-span-5"><h3 className="mb-3 text-xl">Grade distribution</h3>{h.courses.length ? <><GradeChart courses={h.courses} /><p className="mt-2 text-sm text-muted">Every saved course, earlier attempts included.</p></> : <p className="grid h-64 place-items-center rounded-xl bg-sunken p-6 text-center text-muted">Save a semester to see your grades.</p>}</article>
        </div>
      )}
    </section>
  );
}
