import type { Domain, Line } from './types';
import type { Sfx } from './sfx';

export interface NewRecord { domain: Domain; topic: string; earned: number; max: number; critical?: boolean; note?: string; better?: string }
/** What a task may do. Tasks never touch the store or the timeline directly. */
export interface TaskApi {
  practice: boolean;
  /** Notes the resident wrote during the interview, for tasks that ask to compare against them. */
  notes: string[];
  /** First answer counts. Later calls for the same id are ignored. */
  record: (id: string, r: NewRecord) => void;
  /** Marks a critical error as corrected. */
  correct: (id: string) => void;
  setFlag: (flag: string) => void;
  say: (line: Line) => void;
  sfx: (s: Sfx) => void;
  done: () => void;
}
