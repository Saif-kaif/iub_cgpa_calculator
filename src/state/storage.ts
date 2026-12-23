import { readState } from './model';
import type { AppState } from './types';

/**
 * Where records are kept. To add cloud sync, write another adapter with these
 * three methods and pass it to `initStore` in main.tsx. Nothing else changes.
 */
export interface StorageAdapter {
  load(): Promise<AppState | null>;
  save(state: AppState): Promise<void>;
  /** Called when the record changes somewhere else (another tab, another device). */
  subscribe?(onChange: (state: AppState) => void): void;
}

const KEY = 'iub-cgpa/v1';

export const localStorageAdapter: StorageAdapter = {
  async load() {
    const text = localStorage.getItem(KEY);
    if (!text) return null;
    try {
      return readState(JSON.parse(text));
    } catch {
      return null;
    }
  },
  async save(state) {
    localStorage.setItem(KEY, JSON.stringify(state));
  },
  subscribe(onChange) {
    addEventListener('storage', (e) => {
      if (e.key !== KEY || !e.newValue) return;
      try {
        const next = readState(JSON.parse(e.newValue));
        if (next) onChange(next);
      } catch { /* another tab wrote something unreadable; keep what we have */ }
    });
  },
};
