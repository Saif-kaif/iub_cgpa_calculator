import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, Printer } from 'lucide-react';
import { fmt2, fmtCredits, type RetakePolicy } from '../engine';
import { canPrint, dateStamp, saveFile } from '../lib/download';
import { DISCLAIMER, hasUnsupportedText, reportToPdf } from '../lib/pdf';
import { buildReport, POLICY_TEXT, type Report, type ReportKind } from '../lib/report';
import { selectBase, selectCalculator } from '../state/selectors';
import { update, useAppState } from '../state/store';
import type { BaseMode, ToolKey } from '../state/types';
import { Button, Field, Segmented, toast } from './ui';

export const GREEN_BOOK = 'https://ar.iub.edu.bd/xmlui/bitstream/handle/11348/1600/green-book-autumn-2026.pdf?sequence=1';

/** Which CGPA a planning tool starts from. */
export function BasePicker({ tool }: { tool: ToolKey }) {
  const s = useAppState();
  const b = s.bases[tool], { base, errors } = selectBase(s, tool), calc = selectCalculator(s);
  const set = (p: Partial<typeof b>, key?: string) => update((x) => ({ ...x, bases: { ...x.bases, [tool]: { ...x.bases[tool], ...p } } }), key && `${tool}-${key}`);
  const options: { value: BaseMode; label: string }[] = [
    { value: 'record', label: 'Before this semester' },
    ...(tool === 'simulator' ? [] : [{ value: 'after' as const, label: 'After this semester' }]),
    { value: 'custom', label: 'My own numbers' },
  ];
  return (
    <div className="space-y-4">
      <Segmented label="Start from" value={b.mode} options={options} onChange={(mode) => set({ mode })} />
      {b.mode === 'custom' ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Current CGPA" inputMode="decimal" placeholder="e.g. 3.25" maxLength={6} value={b.cgpa} error={errors.cgpa} onChange={(e) => set({ cgpa: e.target.value }, 'cgpa')} />
          <Field label="CGPA credits" inputMode="decimal" placeholder="e.g. 75" maxLength={6} value={b.credits} error={errors.credits} hint="Credits counted in that CGPA." onChange={(e) => set({ credits: e.target.value }, 'credits')} />
        </div>
      ) : base ? (
        <p className="text-[15px] text-muted">CGPA <b className="nums text-ink">{fmt2(base.cgpa)}</b> over <b className="nums text-ink">{fmtCredits(base.credits)}</b> credits, {b.mode === 'after' && calc.courses.length ? 'including the courses now in the CGPA Calculator.' : 'from your record.'}</p>
      ) : (
        <p className="text-[15px] text-muted">No record yet. Add your CGPA in the <a className="font-semibold text-link underline" href="#calculator">CGPA Calculator</a>, or choose “My own numbers”.</p>
      )}
    </div>
  );
}

export function PolicyPicker() {
  const { policy } = useAppState();
  return (
    <div>
      <label htmlFor="policy" className="mb-1.5 block text-[15px] font-semibold">How retakes count</label>
      <select id="policy" className="input" value={policy} onChange={(e) => update((s) => ({ ...s, policy: e.target.value as RetakePolicy }))}>
        {(Object.keys(POLICY_TEXT) as RetakePolicy[]).map((k) => <option key={k} value={k}>{POLICY_TEXT[k].name}</option>)}
      </select>
      <p className="mt-1.5 text-sm text-muted">{POLICY_TEXT[policy].short} This setting applies across the whole app.</p>
      <p className="mt-2 text-sm text-muted">
        IUB’s <a className="font-semibold text-link underline" href={GREEN_BOOK} target="_blank" rel="noreferrer">Green Book, Autumn 2026</a> says the latest grade counts. Rules can change or differ for you, so check with your department or the Registrar.
      </p>
    </div>
  );
}

export function ExportButtons({ kind }: { kind: ReportKind }) {
  const s = useAppState();
  const report = buildReport(kind, s);
  const [busy, setBusy] = useState(false);
  const [printing, setPrinting] = useState<Report | null>(null);
  const title = report ? undefined : 'Enter some results first';
  const pdf = async () => {
    if (!report) return;
    setBusy(true);
    try {
      await saveFile(`iub-cgpa-${kind}-${dateStamp()}.pdf`, await reportToPdf(report));
      if (hasUnsupportedText(report)) toast('PDF ready. Some course names use letters the PDF font lacks, shown as “?”.');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'The PDF could not be made.');
    } finally {
      setBusy(false);
    }
  };
  const print = () => {
    setPrinting(report);
    setTimeout(() => { window.print(); setPrinting(null); }, 60);
  };
  return (
    <>
      <Button onClick={pdf} disabled={!report || busy} title={title}><Download size={18} />{busy ? 'Preparing…' : 'Export PDF'}</Button>
      {canPrint && <Button onClick={print} disabled={!report} title={title}><Printer size={18} />Print</Button>}
      {printing && createPortal(<PrintView r={printing} />, document.body)}
    </>
  );
}

function PrintView({ r }: { r: Report }) {
  return (
    <div className="print-only">
      <h1 className="text-2xl">{r.title}</h1>
      <p>{r.status} result. {r.meaning} {new Date().toLocaleDateString('en-GB', { dateStyle: 'long' })}</p>
      <dl className="my-5 grid grid-cols-3 gap-3">{r.summary.map(([k, v]) => <div key={k}><dt className="text-sm">{k}</dt><dd className="text-xl font-bold">{v}</dd></div>)}</dl>
      {r.tables.map((t) => (
        <section key={t.title} className="mb-5"><h2 className="text-lg">{t.title}</h2>
          <table className="data"><thead><tr>{t.head.map((h, i) => <th key={i} className={i >= t.numbersFrom && t.numbersFrom ? 'r' : ''}>{h}</th>)}</tr></thead>
            <tbody>{t.rows.map((row, i) => <tr key={i}>{row.map((c, j) => <td key={j} className={j >= t.numbersFrom && t.numbersFrom ? 'r' : ''}>{c}</td>)}</tr>)}</tbody></table>
        </section>
      ))}
      {[...r.notes, DISCLAIMER].map((n) => <p key={n} className="mt-1 text-sm">{n}</p>)}
    </div>
  );
}
