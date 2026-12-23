import { useSyncExternalStore } from 'react';

export function createStore<T>(initial: T, onChange: (v: T) => void) {
  let state = initial;
  const subs = new Set<() => void>();
  const get = () => state;
  const set = (fn: (s: T) => T) => { state = fn(state); onChange(state); subs.forEach((f) => f()); };
  const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
  return { get, set, use: () => useSyncExternalStore(subscribe, get, get) };
}
