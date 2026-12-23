import { useRef, useState } from 'react';
import { Copy, Download, FlaskConical, Trash2, Upload } from 'lucide-react';
import { dateStamp, saveFile } from '../lib/download';
import { initialState, readState } from '../state/model';
import { sampleState } from '../state/sample';
import { isEmptyState } from '../state/selectors';
import { getState, undo, update } from '../state/store';
import { Button, confirmAction, Modal, Notice, toast } from './ui';

export async function loadSample() {
  if (!isEmptyState(getState()) && !(await confirmAction({ title: 'Replace your entries?', body: 'Sample data will replace everything you have entered. You can undo this until you close the page.', action: 'Load sample data' }))) return;
  update(() => sampleState());
  toast('Sample data loaded.', undo);
}

export function DataDialog({ onClose }: { onClose: () => void }) {
  const file = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const [text, setText] = useState('');
  const json = () => JSON.stringify(getState(), null, 2);
  const restore = async (raw: string) => {
    let next;
    try { next = readState(JSON.parse(raw)); } catch { next = null; }
    if (!next) return setError('That isn’t a backup from this calculator. Choose the .json file you downloaded here.');
    setError('');
    if (!isEmptyState(getState()) && !(await confirmAction({ title: 'Restore this backup?', body: `It holds ${next.semesters.length} saved semester(s) and will replace everything on this device.`, action: 'Restore backup' }))) return;
    const s = next;
    update(() => s);
    toast('Backup restored.', undo);
    onClose();
  };
  const section = 'border-t border-line pt-5 mt-5';
  return (
    <Modal title="Backup and data" onClose={onClose}>
      <p className="text-muted">Your entries save automatically in this browser. Clearing browser data removes them, so keep a backup.</p>
      <div className={section}>
        <h3 className="mb-3 text-lg">Back up</h3>
        <div className="flex flex-wrap gap-2">
          <Button kind="primary" onClick={() => saveFile(`iub-cgpa-backup-${dateStamp()}.json`, new Blob([json()], { type: 'application/json' })).catch((e: Error) => setError(`${e.message} Use “Copy backup text” and paste it somewhere safe.`))}><Download size={18} />Download backup</Button>
          <Button onClick={() => navigator.clipboard.writeText(json()).then(() => toast('Backup text copied.'), () => setError('The browser blocked copying.'))}><Copy size={18} />Copy backup text</Button>
        </div>
      </div>
      <div className={section}>
        <h3 className="mb-3 text-lg">Restore</h3>
        <input ref={file} type="file" accept=".json,application/json" className="sr-only" tabIndex={-1} aria-label="Backup file" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) restore(await f.text()); }} />
        <Button onClick={() => file.current!.click()}><Upload size={18} />Choose backup file</Button>
        <label className="mt-3 block text-[15px] font-semibold" htmlFor="paste-backup">Or paste backup text</label>
        <textarea id="paste-backup" className="input mt-1.5 !h-20 py-2 text-sm" value={text} onChange={(e) => setText(e.target.value)} />
        <Button className="mt-2" disabled={!text.trim()} onClick={() => restore(text)}>Restore from text</Button>
      </div>
      {error && <Notice tone="bad" className="mt-4">{error}</Notice>}
      <div className={`${section} flex flex-wrap gap-2`}>
        <Button onClick={() => { onClose(); loadSample(); }}><FlaskConical size={18} />Load sample data</Button>
        <Button className="!text-bad" onClick={async () => {
          if (!(await confirmAction({ title: 'Erase everything?', body: 'This removes your saved semesters, courses, scenarios and plans from this browser. You can undo it until you close the page.', action: 'Erase everything', danger: true }))) return;
          update(() => initialState());
          toast('Everything erased.', undo);
          onClose();
        }}><Trash2 size={18} />Erase everything</Button>
      </div>
    </Modal>
  );
}
