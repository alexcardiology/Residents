import type { ActorState, CameraState, Flags, Scene, Step } from './types';

export interface StageState {
  background: string;
  camera: CameraState;
  actors: Record<string, ActorState>;
  props: Record<string, { x: number; y: number }>;
}

export const HOME_CAMERA: CameraState = { zoom: 1, x: 50, y: 50, duration: 1.4 };

export const initialStage = (scene: Scene): StageState => ({ background: scene.background, camera: HOME_CAMERA, actors: {}, props: {} });

export const allowed = (step: { when?: string }, flags: Flags) =>
  !step.when || (step.when.startsWith('!') ? !(step.when.slice(1) in flags) : step.when in flags);

/** Steps that hold the timeline until the learner acts. */
export const isInteractive = (s: Step) => s.type === 'choice' || s.type === 'task';

/** Pure stage update, so a scene can be fast-forwarded to exactly the state it would have reached. */
export function applyStep(stage: StageState, step: Step): StageState {
  switch (step.type) {
    case 'background': return { ...stage, background: step.background };
    case 'camera': return { ...stage, camera: { zoom: step.zoom, x: step.x, y: step.y, duration: step.duration ?? 1.6 } };
    case 'actor': {
      const actors = { ...stage.actors };
      if (step.exit) delete actors[step.actor];
      else {
        const { x, scale, emotion, pose, outfit, flip } = step;
        const patch = Object.fromEntries(Object.entries({ x, scale, emotion, pose, outfit, flip }).filter(([, v]) => v !== undefined));
        actors[step.actor] = { ...(actors[step.actor] ?? { x: 50 }), ...patch };
      }
      return { ...stage, actors };
    }
    case 'prop': {
      const props = { ...stage.props };
      if (step.exit) delete props[step.prop];
      else props[step.prop] = { x: step.x ?? 50, y: step.y ?? 50 };
      return { ...stage, props };
    }
    case 'say': return express(stage, step.speaker, step.emotion, step.pose);
    default: return stage;
  }
}

export function express(stage: StageState, id: string, emotion?: ActorState['emotion'], pose?: ActorState['pose']): StageState {
  const a = stage.actors[id];
  if (!a) return stage;
  return { ...stage, actors: { ...stage.actors, [id]: { ...a, emotion: emotion ?? a.emotion, pose: pose ?? 'rest' } } };
}
