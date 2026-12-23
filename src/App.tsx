import { useEffect, useState } from 'react';
import { Layout } from './components/Layout';
import { Overlays } from './components/ui';
import { redo, undo } from './state/store';
import { Calculator } from './pages/Calculator';
import { Grading } from './pages/Grading';
import { History } from './pages/History';
import { Home } from './pages/Home';
import { Planner } from './pages/Planner';
import { Simulator } from './pages/Simulator';

const PAGES = { home: Home, calculator: Calculator, simulator: Simulator, planner: Planner, history: History, grading: Grading };
export type PageId = keyof typeof PAGES;
const read = (): PageId => {
  const h = location.hash.slice(1);
  if (h === 'retake') return 'calculator';
  return Object.hasOwn(PAGES, h) ? (h as PageId) : 'home';
};

/** #retake opens the calculator at its retake section. */
const showRetakes = () => {
  if (location.hash === '#retake') setTimeout(() => document.getElementById('retakes')?.scrollIntoView(), 60);
};

export function App() {
  const [page, setPage] = useState<PageId>(read);
  useEffect(() => {
    showRetakes();
    const onHash = () => {
      setPage(read());
      scrollTo(0, 0);
      showRetakes();
      setTimeout(() => document.querySelector<HTMLElement>('main h1')?.focus({ preventScroll: true }));
    };
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || document.querySelector('dialog[open]')) return;
      const k = e.key.toLowerCase();
      if (k === 'z') { e.preventDefault(); (e.shiftKey ? redo : undo)(); }
      if (k === 'y') { e.preventDefault(); redo(); }
    };
    addEventListener('hashchange', onHash);
    addEventListener('keydown', onKey);
    return () => { removeEventListener('hashchange', onHash); removeEventListener('keydown', onKey); };
  }, []);
  const Page = PAGES[page];
  return <div id="app"><Layout page={page}><Page key={page} /></Layout><Overlays /></div>;
}
