import type { Flags, LevelContent, Records } from '../engine/types';
import { createStore } from './createStore';
import { read, write } from './persist';

export interface LevelRun { records: Records; flags: Flags; done: string[] }
export interface LevelProgress { completed: boolean; best: number; xp: number; run: LevelRun }
export interface Progress {
  name: string;
  settings: { voice: boolean; subtitles: boolean; auto: boolean; sfx: boolean };
  demoUnlock: boolean;
  levels: Record<string, LevelProgress>;
}

const KEY = 'cath-quest:progress:v1';
export const emptyRun = (): LevelRun => ({ records: {}, flags: {}, done: [] });
export const emptyLevel = (): LevelProgress => ({ completed: false, best: 0, xp: 0, run: emptyRun() });
export const freshProgress = (): Progress => ({ name: '', settings: { voice: true, subtitles: true, auto: true, sfx: true }, demoUnlock: false, levels: {} });

const saved = read<Partial<Progress>>(KEY, {});
const base = freshProgress();
export const progressStore = createStore<Progress>(
  { ...base, ...saved, settings: { ...base.settings, ...saved.settings }, levels: saved.levels ?? {} },
  (v) => { write(KEY, v); },
);

export const levelOf = (p: Progress, id: string): LevelProgress => p.levels[id] ?? emptyLevel();

export function updateLevel(id: string, fn: (l: LevelProgress) => LevelProgress) {
  progressStore.set((p) => ({ ...p, levels: { ...p.levels, [id]: fn(levelOf(p, id)) } }));
}

/** A level opens when it is first, when the one before it is completed, or in demonstration mode. */
export const isUnlocked = (p: Progress, levels: LevelContent[], index: number) =>
  index === 0 || p.demoUnlock || levelOf(p, levels[index - 1].id).completed;

/** Clears one scene so it can be replayed without old answers or flags leaking in. */
export function clearScene(run: LevelRun, sceneId: string): LevelRun {
  return {
    records: Object.fromEntries(Object.entries(run.records).filter(([, r]) => r.sceneId !== sceneId)),
    flags: Object.fromEntries(Object.entries(run.flags).filter(([, s]) => s !== sceneId)),
    done: run.done.filter((d) => d !== sceneId),
  };
}

export const totalXp = (p: Progress) => Object.values(p.levels).reduce((a, l) => a + l.xp, 0);

/** Completed levels count fully; the level in progress counts by scenes finished. */
export function overallProgress(p: Progress, levels: LevelContent[]) {
  const parts = levels.map((l) => {
    const lp = levelOf(p, l.id);
    if (lp.completed) return 1;
    const scenes = l.episode?.scenes ?? [];
    return scenes.length ? (scenes.filter((s) => lp.run.done.includes(s.id)).length / scenes.length) * 0.99 : 0;
  });
  return Math.floor((parts.reduce((a, b) => a + b, 0) / Math.max(1, levels.length)) * 100);
}

export const resetProgress = () => progressStore.set((p) => ({ ...freshProgress(), settings: p.settings }));
