import { fmt2, GRADE_SCALE } from '../engine';

/**
 * The 0–4 scale with every IUB grade at its true position.
 * The same picture appears wherever a CGPA is shown, so positions become familiar.
 */
export function GradeRuler({ value, from, label, fromLabel, onBrand }: { value: number | null; from?: number | null; label: string; fromLabel?: string; onBrand?: boolean }) {
  const pct = (v: number) => `${(Math.min(4, Math.max(0, v)) / 4) * 100}%`;
  const moved = value !== null && from != null && Math.abs(value - from) > 1e-9;
  const up = moved && value! > from!;
  const text = value === null ? `${label}: not available yet` : `${label} ${fmt2(value)} out of 4.00${moved ? `, ${fromLabel ?? 'before'} ${fmt2(from)}` : ''}`;
  const tone = onBrand ? { track: 'bg-white/30', tick: 'bg-white/70', letter: 'text-white', fill: 'bg-[#ffc9a3]', dot: 'bg-white ring-[#7a2c00]', from: 'bg-deep ring-white', up: 'bg-white', down: 'bg-[#5c1f00]' }
    : { track: 'bg-line', tick: 'bg-field', letter: 'text-muted', fill: 'bg-brand', dot: 'bg-surface ring-brand', from: 'bg-surface ring-muted', up: 'bg-[#1f9d63]', down: 'bg-[#b3261e]' };
  return (
    <div role="img" aria-label={text} className="px-2.5 pt-2">
      <div className={`relative h-2.5 rounded-full ${tone.track}`}>
        {value !== null && <div className={`absolute inset-y-0 left-0 rounded-full transition-[width] duration-300 ${tone.fill}`} style={{ width: pct(moved ? Math.min(value, from!) : value) }} />}
        {moved && <div className={`absolute inset-y-0 transition-all duration-300 ${up ? tone.up : tone.down}`} style={{ left: pct(Math.min(value!, from!)), width: `calc(${pct(Math.max(value!, from!))} - ${pct(Math.min(value!, from!))})` }} />}
        {moved && <span className={`absolute top-1/2 size-3.5 -translate-1/2 rounded-full ring-2 ${tone.from}`} style={{ left: pct(from!) }} />}
        {value !== null && <span className={`absolute top-1/2 size-5 -translate-1/2 rounded-full ring-4 transition-[left] duration-300 ${tone.dot}`} style={{ left: pct(value) }} />}
      </div>
      <div className="relative mt-3 h-8">
        {GRADE_SCALE.map((g) => (
          <span key={g.letter} className={`absolute flex -translate-x-1/2 flex-col items-center text-[13px] font-semibold leading-none ${tone.letter}`} style={{ left: pct(g.point) }}>
            <span className={`mb-1.5 h-2 w-px ${tone.tick}`} />{g.letter}
          </span>
        ))}
      </div>
    </div>
  );
}
