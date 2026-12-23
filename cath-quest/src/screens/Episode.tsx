import { useCallback, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Captions, CaptionsOff, FastForward, Hand, LogOut, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import type { ContentPack, LevelContent, PlayMode } from '../engine/types';
import type { LevelRun } from '../store/progress';
import { progressStore } from '../store/progress';
import { ScenePlayer } from '../engine/ScenePlayer';
import { useSession } from '../engine/useSession';

export interface PlayRequest { levelId: string; mode: PlayMode; sceneId?: string; single?: boolean }

export function Episode({ req, content, level, onExit, onFinished }: { req: PlayRequest; content: ContentPack; level: LevelContent; onExit: () => void; onFinished: (run: LevelRun) => void }) {
  const scenes = level.episode!.scenes;
  const session = useSession(level.id, req.mode);
  const [index, setIndex] = useState(() => Math.max(0, scenes.findIndex((s) => (req.sceneId ? s.id === req.sceneId : !session.run.done.includes(s.id)))));
  const [attempt, setAttempt] = useState(0);
  const [ended, setEnded] = useState(false);
  const { settings } = progressStore.use();
  const set = (k: keyof typeof settings) => progressStore.set((p) => ({ ...p, settings: { ...p.settings, [k]: !p.settings[k] } }));
  const scene = scenes[index];
  const notes = scenes.flatMap((s) => s.timeline).flatMap((s) => (s.type === 'task' && s.task.kind === 'interview' ? s.task.questions : [])).filter((q) => q.fact && `asked_${q.id}` in session.run.flags).map((q) => q.fact!);
  const next = useCallback(() => setEnded(true), []);
  const isLast = req.single || index === scenes.length - 1;
  const sceneRows = Object.values(session.run.records).filter((r) => r.sceneId === scene.id);
  const errors = sceneRows.filter((r) => r.critical).length;

  const tools: [keyof typeof settings, string, typeof Volume2, typeof Volume2][] = [['voice', 'Voice', Volume2, VolumeX], ['subtitles', 'Subtitles', Captions, CaptionsOff], ['auto', 'Automatic dialogue', FastForward, Hand]];
  return (
    <main className="relative h-dvh w-full overflow-hidden bg-ink">
      <AnimatePresence mode="wait">
        <motion.div key={`${scene.id}-${attempt}`} className="h-full" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.6 }}>
          <ScenePlayer scene={scene} characters={content.characters} notes={notes} session={session} mode={req.mode} onDone={next} />
        </motion.div>
      </AnimatePresence>

      <header className="pointer-events-none absolute inset-x-0 top-0 z-40 flex items-start gap-3 p-3 sm:p-4">
        <button type="button" className="icon-btn pointer-events-auto" onClick={onExit} aria-label="Leave the episode"><LogOut className="size-4" /></button>
        <div className="min-w-0 pt-0.5 [text-shadow:0_1px_6px_#000]">
          <p className="truncate font-display text-base font-semibold">{scene.title}</p>
          <div className="mt-1.5 flex gap-1.5" role="img" aria-label={`Scene ${index + 1} of ${scenes.length}`}>{scenes.map((s, i) => <span key={s.id} className={`h-1 rounded-full transition-all ${i === index ? 'w-7 bg-cyan' : session.run.done.includes(s.id) ? 'w-3.5 bg-good' : 'w-3.5 bg-soft/40'}`} />)}</div>
        </div>
        {req.mode !== 'assessed' && <span className="hidden rounded bg-warn px-2 py-1 text-xs font-semibold text-ink sm:block">{req.mode === 'practice' ? 'Practice: not scored' : 'Instructor preview'}</span>}
        <div className="pointer-events-auto ml-auto flex gap-1.5">
          <button type="button" className="icon-btn" aria-label="Restart this scene" title="Restart this scene" onClick={() => { setEnded(false); setAttempt((a) => a + 1); }}><RotateCcw className="size-4" /></button>
          {tools.map(([k, label, On, Off]) => <button key={k} type="button" className={`icon-btn ${settings[k] ? 'text-cyan' : ''} ${k === 'auto' ? 'max-sm:hidden' : ''}`} aria-pressed={settings[k]} aria-label={label} title={`${label}: ${settings[k] ? 'on' : 'off'}`} onClick={() => set(k)}>{settings[k] ? <On className="size-4" /> : <Off className="size-4" />}</button>)}
        </div>
      </header>

      <AnimatePresence>
        {ended && (
          <motion.div className="absolute inset-0 z-50 grid place-items-center bg-ink/85 p-5 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.div role="dialog" aria-label="Scene complete" initial={{ y: 24 }} animate={{ y: 0 }} className="w-full max-w-md text-center">
              <h2 className="text-3xl font-semibold">Scene complete</h2>
              <p className="mt-2 text-lg text-cyan">{scene.title}</p>
              <p className="mt-3 text-sm text-soft">{sceneRows.length === 0 ? 'No decisions were scored in this scene.' : errors ? `${errors} critical ${errors === 1 ? 'error' : 'errors'} corrected along the way.` : 'No critical safety errors.'}</p>
              <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-center">
                <button type="button" className="btn btn-ghost" onClick={() => { setEnded(false); setAttempt((a) => a + 1); }}>Replay scene</button>
                <button type="button" autoFocus data-testid="next-scene" className="btn btn-primary" onClick={() => { if (isLast) { if (req.mode === 'preview') onExit(); else onFinished(session.run); } else { setEnded(false); setIndex(index + 1); } }}>{!isLast ? `Next: ${scenes[index + 1].title}` : req.mode === 'preview' ? 'Back to instructor panel' : 'See your performance'}</button>
              </div>
            </motion.div>
          </motion.div>)}
      </AnimatePresence>
    </main>
  );
}
