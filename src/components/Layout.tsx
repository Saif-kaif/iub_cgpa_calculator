import { useEffect, useState, type ReactNode } from 'react';
import { Database, Menu, Redo2, Undo2, X } from 'lucide-react';
import type { PageId } from '../App';
import { SITE } from '../site';
import { initialState } from '../state/model';
import { redo, undo, update, useStore } from '../state/store';
import { DataDialog } from './DataDialog';
import { Button, IconButton, Notice, toast } from './ui';

export const NAV: { id: PageId; label: string }[] = [
  { id: 'home', label: 'Home' }, { id: 'calculator', label: 'CGPA & Retake Calculator' }, { id: 'simulator', label: 'What-if Simulator' },
  { id: 'planner', label: 'Target Planner' }, { id: 'history', label: 'Academic History' }, { id: 'grading', label: 'Grading System' },
];

export function Layout({ page, children }: { page: PageId; children: ReactNode }) {
  const { state, past, future, storageOk } = useStore();
  const [menu, setMenu] = useState(false), [data, setData] = useState(false);
  useEffect(() => setMenu(false), [page]);
  useEffect(() => {
    if (!menu) return;
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setMenu(false);
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, [menu]);
  return (
    <>
      <a href="#main" onClick={(e) => { e.preventDefault(); document.querySelector<HTMLElement>('main h1')?.focus(); }} className="fixed left-3 top-3 z-50 -translate-y-24 rounded-lg bg-surface px-4 py-2 font-semibold focus:translate-y-0">Skip to content</a>
      <div className="sticky top-0 z-40 border-b border-line bg-surface">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center gap-2 px-4 sm:px-6">
          <a href="#home" className="mr-auto flex items-center gap-2.5 font-display text-[17px] font-extrabold tracking-tight xl:mr-3">
            <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden><rect width="34" height="34" rx="9" fill="#cc4e00" /><path d="M7 22h20M9 22v-4M14 22v-6M19 22v-4M24 22v-6" stroke="#fff" strokeWidth="2" strokeLinecap="round" /><circle cx="21.5" cy="10.5" r="3.5" fill="#ffd9bd" /></svg>
            <span className="max-w-24 leading-[1.05]">{SITE.name}</span>
          </a>
          <nav aria-label="Main" className="mr-auto hidden xl:block"><ul className="flex">{NAV.map((n) => (
            <li key={n.id}><a href={`#${n.id}`} aria-current={page === n.id ? 'page' : undefined} className="flex h-16 items-center whitespace-nowrap border-b-3 border-transparent px-2.5 pt-[3px] text-[15px] font-semibold text-muted hover:text-ink aria-[current]:border-brand aria-[current]:text-ink">{n.label}</a></li>
          ))}</ul></nav>
          <IconButton label="Undo" onClick={undo} disabled={!past.length}><Undo2 size={20} /></IconButton>
          <IconButton label="Redo" onClick={redo} disabled={!future.length}><Redo2 size={20} /></IconButton>
          <IconButton label="Backup and data" onClick={() => setData(true)}><Database size={20} /></IconButton>
          <IconButton className="xl:hidden" label={menu ? 'Close menu' : 'Open menu'} aria-expanded={menu} aria-controls="menu" onClick={() => setMenu(!menu)}>{menu ? <X size={22} /> : <Menu size={22} />}</IconButton>
        </div>
        {menu && (
          <nav id="menu" aria-label="Main" className="absolute inset-x-0 top-full border-b border-line bg-surface shadow-xl xl:hidden"><ul className="mx-auto max-w-[1280px] p-3">{NAV.map((n) => (
            <li key={n.id}><a href={`#${n.id}`} onClick={() => setMenu(false)} aria-current={page === n.id ? 'page' : undefined} className="flex min-h-12 items-center rounded-lg px-3 text-[17px] font-semibold hover:bg-sunken aria-[current]:bg-sunken aria-[current]:text-link">{n.label}</a></li>
          ))}</ul></nav>
        )}
      </div>
      {(state.sample || !storageOk) && (
        <div className="mx-auto max-w-[1280px] space-y-2 px-4 pt-4 sm:px-6">
          {!storageOk && <Notice tone="warn">This browser is blocking storage, so your entries will be lost when you close the page. Download a backup from the data menu.</Notice>}
          {state.sample && <Notice className="items-center"><div className="flex flex-wrap items-center justify-between gap-2"><span>You’re looking at sample data. The grades are invented.</span><Button className="!min-h-10" onClick={() => { update(() => initialState()); toast('Sample data cleared.', undo); }}>Clear sample data</Button></div></Notice>}
        </div>
      )}
      <main id="main" className={page === 'home' ? '' : 'mx-auto max-w-[1280px] px-4 pb-24 sm:px-6'}>{children}</main>
      <Footer />
      {data && <DataDialog onClose={() => setData(false)} />}
    </>
  );
}

function Footer() {
  return (
    <footer className="border-t border-line bg-sunken">
      <div className="mx-auto grid max-w-[1280px] gap-8 px-4 py-12 text-[15px] text-muted sm:px-6 md:grid-cols-3">
        <section><h2 className="mb-2 text-lg text-ink">About</h2><p>A free CGPA tool for IUB students. Everything is calculated in your browser, and your grades are stored only on this device.</p></section>
        <section><h2 className="mb-2 text-lg text-ink">Disclaimer</h2><p>Unofficial, and not affiliated with or endorsed by Independent University, Bangladesh. Results are estimates. Your official transcript is the only authoritative record.</p></section>
        <section><h2 className="mb-2 text-lg text-ink">Contact</h2>
          {SITE.contactEmail && <p className="mb-2">About this tool: <a className="font-semibold text-link underline" href={`mailto:${SITE.contactEmail}`}>{SITE.contactEmail}</a></p>}
          <p>For grades, retakes or your transcript, contact the IUB Registrar’s Office through <a className="font-semibold text-link underline" href="https://iub.ac.bd" target="_blank" rel="noreferrer">iub.ac.bd</a>.</p></section>
      </div>
      <p className="border-t border-line px-4 py-5 text-center text-sm text-muted">© {new Date().getFullYear()} {SITE.owner || SITE.name}</p>
    </footer>
  );
}
