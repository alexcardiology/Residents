import { describe, expect, it } from 'vitest';
import { defaultContent } from '../content';
import { validateContent } from '../store/content';
import { clearScene, freshProgress, isUnlocked, overallProgress } from '../store/progress';
import { assess } from './scoring';
import { runnerReducer } from './useRunner';
import { initialStage } from './stage';
import type { ItemRecord, Step } from './types';

const scenes = defaultContent.levels[0].episode!.scenes;
const ids = scenes.map((s) => s.id);
const rec = (p: Partial<ItemRecord> = {}): ItemRecord => ({ sceneId: 's2', domain: 'history', topic: 't', earned: 10, max: 10, critical: false, corrected: false, ...p });

describe('scoring', () => {
  it('passes at the bar and fails just below it without rounding up', () => {
    expect(assess({ a: rec({ earned: 80, max: 100 }) }, scenes, ids, 80).passed).toBe(true);
    const near = assess({ a: rec({ earned: 79.6, max: 100 }) }, scenes, ids, 80);
    expect([near.overall, near.passed]).toEqual([80, false]);
  });
  it('blocks an uncorrected critical error whatever the score', () => {
    const r = { a: rec({ earned: 99, max: 99 }), b: rec({ earned: 0, max: 1, critical: true }) };
    expect(assess(r, scenes, ids, 80).passed).toBe(false);
    expect(assess({ ...r, b: { ...r.b, corrected: true } }, scenes, ids, 80).passed).toBe(true);
  });
  it('needs every scene finished', () => expect(assess({ a: rec() }, scenes, ids.slice(1), 80).passed).toBe(false));
});

describe('timeline runner', () => {
  const say = (id: string, when?: string): Step => ({ id, type: 'say', speaker: 'ahmed', text: id, when });
  const choice = scenes[1].timeline.find((s) => s.type === 'choice')!;
  const start = (queue: Step[]) => ({ queue, stage: initialStage(scenes[1]) });
  it('plays a branch before the story resumes, and ignores a stale advance', () => {
    const a = say('a'); const b = say('b'); const branch = say('branch');
    const s1 = runnerReducer(start([a, b]), { type: 'advance', from: a, insert: [branch] });
    expect(s1.queue.map((q) => q.id)).toEqual(['branch', 'b']);
    expect(runnerReducer(s1, { type: 'advance', from: a })).toBe(s1);
  });
  it('fast-forwards to the next decision but never past it', () => {
    expect(runnerReducer(start([say('a'), choice, say('b')]), { type: 'skip', flags: {} }).queue[0]).toBe(choice);
  });
});

describe('content', () => {
  it('ships valid content that is entirely pending review', () => {
    expect(validateContent(defaultContent)).toEqual([]);
    expect(scenes).toHaveLength(7);
    expect(scenes.every((s) => s.review.status === 'pending' && s.references.length === 0)).toBe(true);
  });
  it('survives a JSON round trip', () => expect(validateContent(JSON.parse(JSON.stringify(defaultContent)))).toEqual([]));
  it('rejects damaged files', () => {
    expect(validateContent({})).toHaveLength(1);
    const bad = JSON.parse(JSON.stringify(defaultContent)); bad.levels[0].episode.scenes[1].timeline.find((s: Step) => s.type === 'choice').options = [];
    expect(validateContent(bad).length).toBeGreaterThan(0);
  });
  it('never makes a safety error the best answer', () => {
    for (const s of scenes) for (const t of s.timeline) if (t.type === 'choice') {
      expect(t.options.filter((o) => o.score === 1)).toHaveLength(1);
      expect(t.options.some((o) => o.critical && o.score > 0)).toBe(false);
    }
  });
});

describe('progress', () => {
  const { levels } = defaultContent;
  it('unlocks level 2 only after level 1', () => {
    const p = freshProgress();
    expect([isUnlocked(p, levels, 0), isUnlocked(p, levels, 1)]).toEqual([true, false]);
    p.levels.l1 = { completed: true, best: 90, xp: 100, run: { records: {}, flags: {}, done: ids } };
    expect([isUnlocked(p, levels, 1), isUnlocked(p, levels, 2), overallProgress(p, levels)]).toEqual([true, false, 10]);
  });
  it('clears only the replayed scene', () => {
    const run = clearScene({ records: { a: rec(), b: rec({ sceneId: 's3' }) }, flags: { x: 's2', y: 's3' }, done: ['s2', 's3'] }, 's2');
    expect([Object.keys(run.records), Object.keys(run.flags), run.done]).toEqual([['b'], ['y'], ['s3']]);
  });
});
