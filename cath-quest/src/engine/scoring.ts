import type { Domain, ItemRecord, Records, Scene } from './types';

export const DOMAINS: { id: Domain; label: string }[] = [
  { id: 'history', label: 'Clinical history' },
  { id: 'medication', label: 'Medication assessment' },
  { id: 'investigations', label: 'Investigations' },
  { id: 'communication', label: 'Patient communication' },
  { id: 'safety', label: 'Patient safety' },
];

export const pct = (earned: number, max: number) => (max > 0 ? Math.round((earned / max) * 100) : 0);

export interface Performance {
  overall: number;
  domains: { id: Domain; label: string; score: number; assessed: boolean }[];
  mistakes: (ItemRecord & { id: string })[];
  uncorrected: number;
  criticalErrors: number;
  complete: boolean;
  passed: boolean;
  xp: number;
}

/** Overall is points earned / points available. An uncorrected critical error always fails the level. */
export function assess(records: Records, scenes: Scene[], done: string[], passingScore: number): Performance {
  const ids = new Set(scenes.map((s) => s.id));
  const rows = Object.entries(records).filter(([, r]) => ids.has(r.sceneId)).map(([id, r]) => ({ id, ...r }));
  const sum = (xs: ItemRecord[]) => [xs.reduce((a, r) => a + r.earned, 0), xs.reduce((a, r) => a + r.max, 0)] as const;
  const [earned, max] = sum(rows);
  const overall = pct(earned, max);
  const uncorrected = rows.filter((r) => r.critical && !r.corrected).length;
  const complete = scenes.length > 0 && scenes.every((s) => done.includes(s.id));
  return {
    overall,
    domains: DOMAINS.map((d) => {
      const own = rows.filter((r) => r.domain === d.id);
      return { ...d, score: pct(...sum(own)), assessed: own.length > 0 };
    }),
    mistakes: rows.filter((r) => r.earned < r.max || r.critical),
    uncorrected,
    criticalErrors: rows.filter((r) => r.critical).length,
    complete,
    // Compare unrounded so 79.6% does not pass an 80% bar.
    passed: complete && uncorrected === 0 && max > 0 && (earned / max) * 100 >= passingScore,
    xp: Math.round(earned * 10),
  };
}
