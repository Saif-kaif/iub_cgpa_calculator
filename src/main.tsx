import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './index.css';
import { localStorageAdapter } from './state/storage';
import { initStore } from './state/store';

await initStore(localStorageAdapter);
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
