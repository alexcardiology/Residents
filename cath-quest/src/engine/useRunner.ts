import { useCallback, useEffect, useReducer } from 'react';
import type { Flags, Line, Scene, Step } from './types';
import { allowed, applyStep, express, initialStage, isInteractive, type StageState } from './stage';

export interface RunnerState { queue: Step[]; stage: StageState }
export type RunnerAction =
  | { type: 'advance'; from: Step; insert?: Step[] }
  | { type: 'drop'; from: Step }
  | { type: 'skip'; flags: Flags }
  | { type: 'express'; line: Line };

/**
 * The timeline is a queue. A decision pauses it; its branch is inserted at the front, then the story resumes.
 * `advance` names the step it came from, so late timers and double clicks cannot skip a beat.
 */
export function runnerReducer(s: RunnerState, a: RunnerAction): RunnerState {
  if (a.type === 'express') return { ...s, stage: express(s.stage, a.line.speaker, a.line.emotion, a.line.pose) };
  if (a.type === 'advance') {
    if (s.queue[0] !== a.from) return s;
    return { queue: [...(a.insert ?? []), ...s.queue.slice(1)], stage: applyStep(s.stage, a.from) };
  }
  // A step whose condition is not met is removed without touching the stage.
  if (a.type === 'drop') return s.queue[0] === a.from ? { ...s, queue: s.queue.slice(1) } : s;
  let { queue, stage } = s;
  const flags = { ...a.flags };
  while (queue.length && !(isInteractive(queue[0]) && allowed(queue[0], flags))) {
    const step = queue[0];
    if (allowed(step, flags)) { stage = applyStep(stage, step); if (step.type === 'flag') flags[step.flag] = 'skip'; }
    queue = queue.slice(1);
  }
  return { queue, stage };
}

export function useRunner(scene: Scene, flags: Flags, setFlag: (f: string) => void, onDone: () => void) {
  const [state, dispatch] = useReducer(runnerReducer, scene, (s): RunnerState => ({ queue: s.timeline, stage: initialStage(s) }));
  const current = state.queue[0] as Step | undefined;
  const advance = useCallback((from: Step, insert?: Step[]) => dispatch({ type: 'advance', from, insert }), []);

  useEffect(() => {
    if (!current) { onDone(); return; }
    if (!allowed(current, flags)) { dispatch({ type: 'drop', from: current }); return; }
    if (current.type === 'title' || current.type === 'wait') {
      const t = window.setTimeout(() => advance(current), current.ms ?? 2600);
      return () => window.clearTimeout(t);
    }
    if (current.type === 'say') { dispatch({ type: 'express', line: current }); return; }
    if (isInteractive(current)) return;
    if (current.type === 'flag') setFlag(current.flag);
    advance(current);
    // Only a new step should trigger this effect.
  }, [current]);

  const skip = () => {
    for (const q of state.queue) { if (isInteractive(q) && allowed(q, flags)) break; if (q.type === 'flag' && allowed(q, flags)) setFlag(q.flag); }
    dispatch({ type: 'skip', flags });
  };

  return { stage: state.stage, current, advance, skip, react: (line: Line) => dispatch({ type: 'express', line }) };
}
