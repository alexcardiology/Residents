import type { ContentPack, Scene, Step, Task } from '../engine/types';
import { defaultContent } from '../content';
import { createStore } from './createStore';
import { read, remove, write } from './persist';

const KEY = 'cath-quest:content:v1';

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const TASK_LISTS: Record<Task['kind'], string[]> = {
  hotspots: ['spots'], interview: ['categories', 'questions'], medications: ['meds'], file: ['tabs', 'requests'], checklist: ['items'], dragdrop: ['items'],
};
const REQUIRED: Record<Step['type'], [string, string][]> = {
  say: [['speaker', 'string'], ['text', 'string']], camera: [['zoom', 'number'], ['x', 'number'], ['y', 'number']],
  background: [['background', 'string']], actor: [['actor', 'string']], prop: [['prop', 'string']], title: [['heading', 'string']],
  wait: [['ms', 'number']], flag: [['flag', 'string']], choice: [['prompt', 'string'], ['points', 'number'], ['domain', 'string']], task: [],
};

/** Returns a list of problems. An empty list means the pack is safe to play. */
export function validateContent(v: unknown): string[] {
  const errs: string[] = [];
  if (!isObj(v) || v.format !== 'cath-quest-content') return ['This is not a Cath Quest content file.'];
  if (!Array.isArray(v.levels) || !v.levels.length) errs.push('The file has no levels.');
  if (!Array.isArray(v.characters) || !v.characters.every((c) => isObj(c) && typeof c.id === 'string' && typeof c.name === 'string' && isObj(c.voice))) errs.push('The character list is missing or incomplete.');
  const ids = new Set<string>();
  const unique = (id: unknown, where: string) => {
    if (typeof id !== 'string' || !id) errs.push(`${where}: missing id.`);
    else if (ids.has(id)) errs.push(`${where}: the id "${id}" is used twice.`);
    else ids.add(id);
  };
  const steps = (list: unknown, where: string) => {
    if (!Array.isArray(list)) { errs.push(`${where}: timeline is missing.`); return; }
    list.forEach((s, i) => {
      const at = `${where}, step ${i + 1}`;
      if (!isObj(s) || !(String(s.type) in REQUIRED)) { errs.push(`${at}: unknown step type.`); return; }
      unique(s.id, at);
      for (const [k, t] of REQUIRED[s.type as Step['type']]) if (typeof s[k] !== t) errs.push(`${at}: "${k}" should be a ${t}.`);
      if (s.type === 'choice') {
        const opts = Array.isArray(s.options) ? s.options.filter(isObj) : [];
        if (opts.length < 2) errs.push(`${at}: a decision needs at least two options.`);
        if (!opts.some((o) => Number(o.score) > 0 && !o.critical)) errs.push(`${at}: at least one option must be acceptable.`);
        if (new Set(opts.map((o) => o.id)).size !== opts.length) errs.push(`${at}: two options share the same id.`);
        opts.forEach((o) => { if (o.then) steps(o.then, `${at}, branch`); });
      }
      if (s.type === 'task') {
        const t = s.task;
        if (!isObj(t) || !(String(t.kind) in TASK_LISTS)) { errs.push(`${at}: unknown task.`); return; }
        for (const k of TASK_LISTS[t.kind as Task['kind']]) {
          const rows = t[k];
          if (!Array.isArray(rows) || !rows.length || !rows.every((r) => isObj(r) && typeof r.id === 'string')) { errs.push(`${at}: "${k}" is missing or incomplete.`); continue; }
          if (new Set(rows.map((r) => r.id)).size !== rows.length) errs.push(`${at}: two entries in "${k}" share the same id.`);
          if (k === 'meds' && !rows.every((r) => Array.isArray(r.evidence) && Array.isArray(r.options) && r.options.some((o: unknown) => isObj(o) && Number(o.score) > 0 && !o.critical))) errs.push(`${at}: every medicine needs evidence and at least one acceptable option.`);
          if (k === 'tabs' && !rows.every((r) => Array.isArray(r.items))) errs.push(`${at}: every file tab needs items.`);
        }
      }
    });
  };
  if (Array.isArray(v.levels)) v.levels.forEach((l, li) => {
    if (!isObj(l)) { errs.push(`Level ${li + 1} is not readable.`); return; }
    unique(l.id, `Level ${li + 1}`);
    if (typeof l.title !== 'string' || typeof l.passingScore !== 'number' || !Array.isArray(l.objectives) || !Array.isArray(l.topics)) errs.push(`Level ${li + 1}: title, passing score, objectives or topics missing.`);
    if (l.episode === undefined) return;
    if (!isObj(l.episode) || !Array.isArray(l.episode.scenes) || !l.episode.scenes.length) { errs.push(`Level ${li + 1}: episode has no scenes.`); return; }
    l.episode.scenes.forEach((s, si) => {
      const at = `Level ${li + 1}, scene ${si + 1}`;
      if (!isObj(s)) { errs.push(`${at} is not readable.`); return; }
      unique(s.id, at);
      if (typeof s.title !== 'string' || typeof s.background !== 'string') errs.push(`${at}: title or background missing.`);
      if (!isObj(s.review) || !Array.isArray(s.references)) errs.push(`${at}: review status or references missing.`);
      steps(s.timeline, at);
    });
  });
  return errs;
}

const stored = read<ContentPack | null>(KEY, null);
const usable = stored && validateContent(stored).length === 0 ? stored : null;

export const contentStore = createStore<ContentPack>(usable ?? defaultContent, (v) => {
  if (v === defaultContent) remove(KEY); else write(KEY, v);
});

export const restoreDefaultContent = () => contentStore.set(() => defaultContent);

/** Any edit to a scene sends it back to pending review. */
export function editScene(levelId: string, sceneId: string, fn: (s: Scene) => Scene) {
  contentStore.set((c) => ({
    ...c,
    levels: c.levels.map((l) => l.id !== levelId || !l.episode ? l : {
      ...l, episode: { ...l.episode, scenes: l.episode.scenes.map((s) => s.id !== sceneId ? s : { ...fn(s), review: { ...s.review, status: 'pending' as const, date: undefined } }) },
    }),
  }));
}
export function setReview(levelId: string, sceneId: string, approved: boolean) {
  contentStore.set((c) => ({
    ...c,
    levels: c.levels.map((l) => l.id !== levelId || !l.episode ? l : {
      ...l, episode: { ...l.episode, scenes: l.episode.scenes.map((s) => s.id !== sceneId ? s : { ...s, review: { ...s.review, status: approved ? 'approved' as const : 'pending' as const, date: approved ? new Date().toISOString().slice(0, 10) : undefined } }) },
    }),
  }));
}
export function editLevel(levelId: string, patch: Partial<ContentPack['levels'][number]>) {
  contentStore.set((c) => ({ ...c, levels: c.levels.map((l) => (l.id === levelId ? { ...l, ...patch } : l)) }));
}
export function moveScene(levelId: string, index: number, by: number) {
  contentStore.set((c) => ({
    ...c,
    levels: c.levels.map((l) => {
      if (l.id !== levelId || !l.episode) return l;
      const scenes = [...l.episode.scenes]; const to = index + by;
      if (to < 0 || to >= scenes.length) return l;
      [scenes[index], scenes[to]] = [scenes[to], scenes[index]];
      return { ...l, episode: { ...l.episode, scenes } };
    }),
  }));
}
