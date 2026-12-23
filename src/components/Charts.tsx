import { Bar, BarChart, CartesianGrid, LabelList, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { fmt2, gradeDistribution, type HistoryPoint, type Letter } from '../engine';

const axis = { fontSize: 13, fill: 'var(--muted)' };
const tip = { background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 10, color: 'var(--ink)', fontSize: 14 };

export function TrendChart({ points }: { points: HistoryPoint[] }) {
  const data = points.map((p) => ({ label: p.label, GPA: p.stats.gpa, CGPA: p.total.cgpa }));
  const values = data.flatMap((d) => [d.GPA, d.CGPA]).filter((v): v is number => v !== null);
  const floor = Math.max(0, Math.floor((Math.min(...values, 4) - 0.15) * 2) / 2);
  const ticks = Array.from({ length: Math.round((4 - floor) * 2) + 1 }, (_, i) => floor + i / 2);
  return (
    <figure aria-label={`GPA and CGPA by semester. ${data.map((d) => `${d.label}: GPA ${fmt2(d.GPA)}, CGPA ${fmt2(d.CGPA)}`).join('. ')}`}>
      <div className="mb-2 flex gap-5 text-sm font-semibold text-muted" aria-hidden>
        <span className="flex items-center gap-2"><span className="h-0.5 w-5 bg-brand" />CGPA</span>
        <span className="flex items-center gap-2"><span className="w-5 border-t-2 border-dashed border-accent" />Semester GPA</span>
      </div>
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 10, right: 26, bottom: 0, left: -22 }} accessibilityLayer>
            <CartesianGrid vertical={false} stroke="var(--line)" />
            <XAxis dataKey="label" tick={axis} tickLine={false} axisLine={{ stroke: 'var(--field)' }} padding={{ left: 24, right: 12 }} tickMargin={9} height={36} minTickGap={12} interval="preserveStartEnd" />
            <YAxis domain={[floor, 4]} ticks={ticks} tickFormatter={(v: number) => v.toFixed(1)} tick={axis} tickLine={false} axisLine={false} />
            <Tooltip contentStyle={tip} formatter={(v) => fmt2(Number(v))} cursor={{ stroke: 'var(--field)' }} />
            <Line dataKey="GPA" name="Semester GPA" stroke="var(--accent)" strokeWidth={2} strokeDasharray="6 4" dot={{ r: 4, fill: 'var(--accent)', stroke: 'var(--surface)', strokeWidth: 2, strokeDasharray: '' }} isAnimationActive={false} connectNulls />
            <Line dataKey="CGPA" stroke="var(--brand)" strokeWidth={2.5} dot={{ r: 4.5, fill: 'var(--brand)', stroke: 'var(--surface)', strokeWidth: 2 }} isAnimationActive={false} connectNulls />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
}

export function GradeChart({ courses }: { courses: { grade: Letter }[] }) {
  const data = gradeDistribution(courses);
  return (
    <figure className="h-64" aria-label={`Grades: ${data.filter((d) => d.count).map((d) => `${d.count} ${d.letter}`).join(', ')}`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 22, right: 0, bottom: 0, left: 0 }} barCategoryGap="22%" accessibilityLayer>
          <XAxis dataKey="letter" tick={axis} tickLine={false} axisLine={{ stroke: 'var(--field)' }} interval={0} />
          <YAxis hide allowDecimals={false} domain={[0, 'dataMax']} />
          <Tooltip contentStyle={tip} cursor={{ fill: 'var(--sunken)' }} formatter={(v) => [v, 'Courses']} />
          <Bar dataKey="count" fill="var(--brand)" radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={false}>
            <LabelList dataKey="count" position="top" formatter={(v) => (Number(v) ? String(v) : '')} style={{ fill: 'var(--ink)', fontSize: 14, fontWeight: 600 }} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </figure>
  );
}
