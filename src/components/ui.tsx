import { useEffect, useId, useRef, useState, useSyncExternalStore, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react';
import { CircleAlert, CircleCheck, Info, TriangleAlert, X } from 'lucide-react';
import { getState, useAppState } from '../state/store';
import { LETTERS, gradePoint, type Letter } from '../engine';

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(' ');

type Kind = 'primary' | 'secondary' | 'quiet' | 'danger' | 'light' | 'outlineLight';
const KINDS: Record<Kind, string> = {
  primary: 'bg-[#cc4e00] text-white hover:bg-[#a83f00]',
  secondary: 'border border-field bg-surface text-ink hover:border-brand hover:text-link',
  quiet: 'text-link hover:bg-sunken',
  danger: 'bg-[#b3261e] text-white hover:bg-[#8f1d17]',
  light: 'bg-white text-[#b34100] hover:bg-[#ffeadb]',
  outlineLight: 'border border-white/45 text-white hover:bg-white/12',
};
export function Button({ kind = 'secondary', className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { kind?: Kind }) {
  return <button type="button" {...p} className={cx('inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] px-4 text-[15px] font-semibold transition-colors disabled:opacity-45', KINDS[kind], className)} />;
}
export function IconButton({ label, className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return <button type="button" aria-label={label} title={label} {...p} className={cx('inline-grid size-11 shrink-0 place-items-center rounded-[10px] text-muted transition-colors hover:bg-sunken hover:text-ink disabled:opacity-35', className)} />;
}

export function Field({ label, hint, error, ...p }: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: ReactNode; error?: string }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[15px] font-semibold">{label}</label>
      <input id={id} autoComplete="off" className="input nums" aria-invalid={!!error} aria-describedby={error || hint ? `${id}-h` : undefined} {...p} />
      {(error || hint) && <p id={`${id}-h`} className={cx('mt-1.5 text-sm', error ? 'font-medium text-bad' : 'text-muted')}>{error || hint}</p>}
    </div>
  );
}

export function GradeSelect({ value, onChange, label, empty = 'Grade', className }: { value: Letter | ''; onChange: (l: Letter | '') => void; label: string; empty?: string; className?: string }) {
  return (
    <select className={cx('input font-semibold', className)} aria-label={label} value={value} onChange={(e) => onChange(e.target.value as Letter | '')}>
      <option value="">{empty}</option>
      {LETTERS.map((l) => <option key={l} value={l} title={gradePoint(l).toFixed(2)}>{l}</option>)}
    </select>
  );
}

const NOTICE = {
  info: ['bg-sunken text-ink', Info], good: ['bg-good-bg text-good', CircleCheck], warn: ['bg-warn-bg text-warn', TriangleAlert], bad: ['bg-bad-bg text-bad', CircleAlert],
} as const;
export function Notice({ tone = 'info', children, className }: { tone?: keyof typeof NOTICE; children: ReactNode; className?: string }) {
  const [style, Icon] = NOTICE[tone];
  return <div role={tone === 'bad' ? 'alert' : undefined} className={cx('flex gap-2.5 rounded-xl px-4 py-3 text-[15px]', style, className)}><Icon size={19} className="mt-0.5 shrink-0" aria-hidden /><div className="flex-1">{children}</div></div>;
}

/** Marks a number as real, expected or hypothetical. */
export function StatusTag({ status, onBrand }: { status: 'Actual' | 'Projected' | 'Simulated'; onBrand?: boolean }) {
  const dot = { Actual: 'bg-accent', Projected: 'border-2 border-current', Simulated: 'border-2 border-dashed border-current' }[status];
  return <span className={cx('inline-flex items-center gap-1.5 text-sm font-semibold', onBrand ? 'text-white' : 'text-muted')}><span className={cx('size-2.5 rounded-full', dot)} aria-hidden />{status}</span>;
}

export function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  const name = useId();
  return (
    <fieldset>
      <legend className="mb-1.5 text-[15px] font-semibold">{label}</legend>
      <div className="flex flex-wrap gap-1 rounded-xl bg-sunken p-1">
        {options.map((o) => (
          <label key={o.value} className={cx('flex min-h-10 flex-auto cursor-pointer items-center justify-center rounded-lg px-3 text-center text-[15px] font-semibold leading-tight has-focus-visible:outline-3 has-focus-visible:outline-brand', value === o.value ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink')}>
            <input type="radio" className="sr-only" name={name} checked={value === o.value} onChange={() => onChange(o.value)} />{o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function PageHead({ title, children, actions }: { title: string; children: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-7 flex flex-wrap items-end justify-between gap-4 pt-9">
      <div className="max-w-2xl"><h1 tabIndex={-1} className="text-[32px] outline-none sm:text-[40px]">{title}</h1><p className="mt-2 text-[17px] text-muted">{children}</p></div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

export function Empty({ title, children, actions }: { title: string; children: ReactNode; actions?: ReactNode }) {
  return <div className="rounded-2xl border border-dashed border-field px-6 py-10 text-center"><h3 className="text-xl">{title}</h3><p className="mx-auto mt-2 max-w-md text-muted">{children}</p>{actions && <div className="mt-5 flex flex-wrap justify-center gap-2">{actions}</div>}</div>;
}

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current!;
    if (!d.open) d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog ref={ref} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => e.target === ref.current && onClose()}
      className={cx('max-h-[90dvh] w-[calc(100%-24px)] overflow-y-auto rounded-2xl bg-surface p-0 shadow-2xl', wide ? 'max-w-4xl' : 'max-w-lg')}>
      <div className="p-5 sm:p-6">
        <div className="mb-3 flex items-start justify-between gap-3"><h2 id={id} className="pt-1.5 text-2xl">{title}</h2><IconButton label="Close" onClick={onClose}><X size={20} /></IconButton></div>
        {children}
      </div>
    </dialog>
  );
}

/* ---- Confirmations and messages, callable from anywhere ---- */
interface Ask { title: string; body: string; action: string; danger?: boolean; resolve: (ok: boolean) => void }
interface Msg { text: string; undo?: () => void; at: number; state: unknown }
let ask: Ask | null = null, msg: Msg | null = null, timer: ReturnType<typeof setTimeout>;
const subs = new Set<() => void>();
const emit = () => subs.forEach((s) => s());
const sub = (s: () => void) => (subs.add(s), () => void subs.delete(s));
export const confirmAction = (a: Omit<Ask, 'resolve'>) => new Promise<boolean>((resolve) => { ask = { ...a, resolve }; emit(); });
export function toast(text: string, undo?: () => void) {
  msg = { text, undo, at: Date.now(), state: getState() };
  emit();
  clearTimeout(timer);
  timer = setTimeout(() => { msg = null; emit(); }, 7000);
}
export function Overlays() {
  const a = useSyncExternalStore(sub, () => ask), m = useSyncExternalStore(sub, () => msg);
  const now = useAppState();
  const done = (ok: boolean) => { a?.resolve(ok); ask = null; emit(); };
  const hide = () => { msg = null; emit(); };
  return (
    <>
      {a && (
        <Modal title={a.title} onClose={() => done(false)}>
          <p className="text-muted">{a.body}</p>
          <div className="mt-6 flex flex-wrap justify-end gap-2"><Button onClick={() => done(false)}>Cancel</Button><Button kind={a.danger ? 'danger' : 'primary'} onClick={() => done(true)}>{a.action}</Button></div>
        </Modal>
      )}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex justify-center px-4 md:bottom-6">
        {m && (
          <div key={m.at} className="on-brand pointer-events-auto flex max-w-lg items-center gap-3 rounded-xl bg-ink py-2 pl-4 pr-2 text-[15px] text-white shadow-xl ring-1 ring-white/15">
            <span className="flex-1">{m.text}</span>
            {/* Undo belongs to this message only until something else changes. */}
            {m.undo && m.state === now && <button type="button" className="min-h-10 rounded-lg px-3 font-semibold hover:bg-white/15" onClick={() => { m.undo!(); hide(); }}>Undo</button>}
            <button type="button" aria-label="Dismiss" className="grid size-10 place-items-center rounded-lg hover:bg-white/15" onClick={hide}><X size={18} /></button>
          </div>
        )}
      </div>
    </>
  );
}

/** Text input that only commits real edits, for renaming in place. */
export function InlineName({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  return <input aria-label={label} maxLength={40} value={draft} onChange={(e) => setDraft(e.target.value)} onBlur={() => (draft.trim() ? draft !== value && onChange(draft.trim()) : setDraft(value))} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
    className="-ml-2 h-11 w-full rounded-lg border border-transparent bg-transparent px-2 font-display text-lg font-bold hover:border-field focus:border-field" />;
}
