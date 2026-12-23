import { useCallback, useState } from 'react';
import type { ItemRecord, PlayMode } from './types';
import { clearScene, emptyRun, levelOf, progressStore, updateLevel, type LevelRun } from '../store/progress';

/** Assessed play is saved. Practice and instructor preview stay in memory and never change the learner's record. */
export function useSession(levelId: string, mode: PlayMode) {
  const progress = progressStore.use();
  const [local, setLocal] = useState<LevelRun>(emptyRun);
  const saved = mode === 'assessed';
  const run = saved ? levelOf(progress, levelId).run : local;
  const update = useCallback((fn: (r: LevelRun) => LevelRun) => { if (saved) updateLevel(levelId, (l) => ({ ...l, run: fn(l.run) })); else setLocal(fn); }, [saved, levelId]);
  return {
    run,
    begin: useCallback((sceneId: string) => update((r) => clearScene(r, sceneId)), [update]),
    record: useCallback((id: string, rec: ItemRecord) => update((r) => (id in r.records ? r : { ...r, records: { ...r.records, [id]: rec } })), [update]),
    correct: useCallback((id: string) => update((r) => (r.records[id]?.critical ? { ...r, records: { ...r.records, [id]: { ...r.records[id], corrected: true } } } : r)), [update]),
    flag: useCallback((f: string, sceneId: string) => update((r) => (f in r.flags ? r : { ...r, flags: { ...r.flags, [f]: sceneId } })), [update]),
    finish: useCallback((sceneId: string) => update((r) => (r.done.includes(sceneId) ? r : { ...r, done: [...r.done, sceneId] })), [update]),
  };
}
export type Session = ReturnType<typeof useSession>;
