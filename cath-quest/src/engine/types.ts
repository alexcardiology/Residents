/** Content schema. Everything here is plain JSON, so the instructor panel can edit, export and import it. */

export type Emotion = 'neutral' | 'happy' | 'worried' | 'pain' | 'surprised' | 'thinking' | 'stern' | 'relieved';
export type Pose = 'rest' | 'open' | 'chest' | 'point' | 'chin' | 'hold';
export type Domain = 'history' | 'medication' | 'investigations' | 'communication' | 'safety';

export interface Line {
  speaker: string;
  text: string;
  emotion?: Emotion;
  pose?: Pose;
  /** Optional recorded voice, e.g. "assets/audio/ahmed-01.mp3". Falls back to browser speech. */
  audio?: string;
}

export interface CameraState { zoom: number; x: number; y: number; duration?: number }
export interface ActorState { x: number; scale?: number; emotion?: Emotion; pose?: Pose; outfit?: string; flip?: boolean }

interface Base {
  id: string;
  /** Only runs if this flag is set ("asked_otc") or is not set ("!asked_otc"). */
  when?: string;
}

export interface ChoiceOption {
  id: string;
  text: string;
  /** 0 = wrong, 1 = best answer. Values in between are acceptable but incomplete. */
  score: number;
  /** A safety error: the learner must correct it before the story continues. */
  critical?: boolean;
  feedback: string;
  reaction?: Line;
  setFlag?: string;
  /** Extra story beats that only play on this branch. */
  then?: Step[];
}

export interface ChoiceStep extends Base {
  type: 'choice';
  domain: Domain;
  topic: string;
  prompt: string;
  points: number;
  hint: string;
  options: ChoiceOption[];
}

export type Step =
  | (Base & { type: 'say' } & Line)
  | (Base & { type: 'camera' } & CameraState)
  | (Base & { type: 'background'; background: string })
  | (Base & { type: 'actor'; actor: string; exit?: boolean } & Partial<ActorState>)
  | (Base & { type: 'prop'; prop: string; x?: number; y?: number; exit?: boolean })
  | (Base & { type: 'title'; heading: string; sub?: string; ms?: number })
  | (Base & { type: 'wait'; ms: number })
  | (Base & { type: 'flag'; flag: string })
  | ChoiceStep
  | (Base & { type: 'task'; task: Task });

/* ---------- tasks ---------- */
export interface HotspotTask {
  kind: 'hotspots'; title: string; brief: string;
  spots: { id: string; label: string; x: number; y: number; line: Line }[];
}
export interface InterviewQuestion {
  id: string; category: string; text: string; answer: string; emotion?: Emotion; pose?: Pose;
  /** What gets written in the resident's notebook. */
  fact?: string;
  points: number;
  critical?: boolean;
  /** Appears only after this question has been asked. */
  requires?: string;
  /** Shown in review if the question was not asked. */
  missed?: string;
}
export interface InterviewTask {
  kind: 'interview'; title: string; brief: string; domain: Domain; patient: string;
  categories: { id: string; label: string }[];
  questions: InterviewQuestion[];
  criticalPrompt: Line;
}
export interface Medication {
  id: string; name: string; dose: string; source: string; color: string; points: number;
  evidence: { label: string; text: string }[];
  hint: string;
  options: { id: string; text: string; score: number; critical?: boolean; feedback: string }[];
}
export interface MedicationTask { kind: 'medications'; title: string; brief: string; domain: Domain; meds: Medication[] }
export interface FileItem {
  id: string; label: string; value: string; note?: string; date?: string;
  problem: boolean; critical?: boolean; points: number; feedback: string;
}
export interface FileTask {
  kind: 'file'; title: string; brief: string; domain: Domain;
  tabs: { id: string; label: string; visual?: string; items: FileItem[] }[];
  requestBrief: string;
  requests: { id: string; label: string; verdict: 'needed' | 'optional' | 'unnecessary'; critical?: boolean; points: number; feedback: string; result?: string; alert?: boolean }[];
}
export interface ChecklistTask {
  kind: 'checklist'; title: string; brief: string; domain: Domain;
  items: { id: string; label: string; evidence: string; ok: boolean; critical?: boolean; points: number; feedback: string; fix?: string }[];
}
export interface DragDropTask {
  kind: 'dragdrop'; title: string; brief: string; domain: Domain; zone: string; points: number;
  items: { id: string; label: string; icon: string; correct: boolean; feedback: string }[];
}
export type Task = HotspotTask | InterviewTask | MedicationTask | FileTask | ChecklistTask | DragDropTask;

/* ---------- structure ---------- */
export interface Review { status: 'pending' | 'approved'; reviewer: string; date?: string; notes?: string }
export interface Scene {
  id: string; title: string; summary: string; background: string;
  review: Review; references: string[]; timeline: Step[];
}
export interface Episode { title: string; scenes: Scene[] }
export interface LevelContent {
  id: string; number: number; title: string; tagline: string; zone: string;
  objectives: string[]; topics: string[]; passingScore: number;
  achievement: string;
  episode?: Episode;
}
export interface CharacterDef {
  id: string; name: string; role: string;
  voice: { gender: 'male' | 'female'; pitch: number; rate: number };
}
export interface ContentPack { format: 'cath-quest-content'; version: number; characters: CharacterDef[]; levels: LevelContent[] }

/* ---------- performance ---------- */
export interface ItemRecord {
  sceneId: string; domain: Domain; topic: string;
  earned: number; max: number;
  /** A critical safety error was made on this item. */
  critical: boolean;
  corrected: boolean;
  note?: string;
  /** The recommended approach, shown only in the mistake review. */
  better?: string;
}
export type Records = Record<string, ItemRecord>;
export type Flags = Record<string, string>;
export type PlayMode = 'assessed' | 'practice' | 'preview';
