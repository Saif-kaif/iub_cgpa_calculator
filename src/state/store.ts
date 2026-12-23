import { useSyncExternalStore } from 'react';
import { initialState } from './model';
import type { StorageAdapter } from './storage';
import type { AppState } from './types';

interface Store { state: AppState; past: AppState[]; future: AppState[]; storageOk: boolean }

const LIMIT = 100;
const MERGE_MS = 900;
let store: Store = { state: initialState(), past: [], future: [], storageOk: true };
let adapter: StorageAdapter | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let lastKey: string | undefined;
let lastAt = 0;
const listeners = new Set<() => void>();

function set(next: Partial<Store>, persist = true) {
  store = { ...store, ...next };
  listeners.forEach((l) => l());
  if (persist && adapter) {
    clearTimeout(timer);
    timer = setTimeout(flush, 150);
  }
}

function flush() {
  if (timer === undefined || !adapter) return;
  clearTimeout(timer);
  timer = undefined;
  adapter.save(store.state).then(
    () => store.storageOk || set({ storageOk: true }, false),
    () => store.storageOk && set({ storageOk: false }, false),
  );
}

export async function initStore(a: StorageAdapter): Promise<void> {
  adapter = a;
  try {
    const saved = await a.load();
    if (saved) store = { ...store, state: saved };
    a.subscribe?.((state) => set({ state, past: [], future: [] }, false));
  } catch {
    store = { ...store, storageOk: false };
  }
  addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => document.hidden && flush());
}

export const getState = (): AppState => store.state;

/**
 * Change the state. Edits sharing a `mergeKey` in quick succession become one undo step,
 * so undo removes a typed word and not a single letter.
 */
export function update(fn: (s: AppState) => AppState, mergeKey?: string): void {
  const next = fn(store.state);
  if (next === store.state) return;
  const now = Date.now();
  const merge = mergeKey !== undefined && mergeKey === lastKey && now - lastAt < MERGE_MS && store.past.length > 0;
  lastKey = mergeKey;
  lastAt = now;
  set({ state: next, past: merge ? store.past : [...store.past, store.state].slice(-LIMIT), future: [] });
}

export function undo(): void {
  const prev = store.past.at(-1);
  if (!prev) return;
  lastKey = undefined;
  set({ state: prev, past: store.past.slice(0, -1), future: [store.state, ...store.future] });
}

export function redo(): void {
  const [next, ...rest] = store.future;
  if (!next) return;
  lastKey = undefined;
  set({ state: next, past: [...store.past, store.state], future: rest });
}

const subscribe = (l: () => void) => (listeners.add(l), () => void listeners.delete(l));
export const useStore = (): Store => useSyncExternalStore(subscribe, () => store);
export const useAppState = (): AppState => useSyncExternalStore(subscribe, () => store.state);
