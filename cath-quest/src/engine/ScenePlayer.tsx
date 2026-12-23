import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { FastForward } from 'lucide-react';
import type { CharacterDef, Line, PlayMode, Scene } from './types';
import type { TaskApi } from './taskApi';
import type { Session } from './useSession';
import { isInteractive } from './stage';
import { playSfx } from './sfx';
import { SpokenLine } from './SpokenLine';
import { Stage } from './Stage';
import { useRunner } from './useRunner';
import { progressStore } from '../store/progress';
import { ChoiceTask } from '../components/tasks/ChoiceTask';
import { HotspotMarkers, HotspotPanel } from '../components/tasks/HotspotTaskView';
import { InterviewView } from '../components/tasks/InterviewView';
import { MedicationView } from '../components/tasks/MedicationView';
import { FileView } from '../components/tasks/FileView';
import { ChecklistView } from '../components/tasks/ChecklistView';
import { DragDropView } from '../components/tasks/DragDropView';

/** Plays one scene: runs its timeline, pauses for each decision, then carries on with the branch that was chosen. */
export function ScenePlayer({ scene, characters, notes, session, mode, onDone }: { scene: Scene; notes: string[]; characters: CharacterDef[]; session: Session; mode: PlayMode; onDone: () => void }) {
  const { settings } = progressStore.use();
  const finished = useRef(false);
  const { begin } = session;
  // Declared before the runner so that old answers are cleared before the first step runs.
  useEffect(() => { begin(scene.id); }, [begin, scene.id]);

  const end = useCallback(() => { if (finished.current) return; finished.current = true; session.finish(scene.id); onDone(); }, [session, scene.id, onDone]);
  const { stage, current, advance, skip, react } = useRunner(scene, session.run.flags, (f) => session.flag(f, scene.id), end);
  const [aside, setAside] = useState<Line | null>(null);
  const [talking, setTalking] = useState(false);
  const [spots, setSpots] = useState<string[]>([]);
  const [spot, setSpot] = useState<string | null>(null);

  const line: Line | null = aside ?? (current?.type === 'say' ? current : null);
  const interactive = !!current && isInteractive(current);
  const who = useMemo(() => characters.find((c) => c.id === line?.speaker), [characters, line?.speaker]);
  const say = (l: Line) => { setAside({ ...l }); react(l); };
  const go = () => { setAside(null); setSpot(null); if (current) advance(current); };

  const api: TaskApi = {
    practice: mode !== 'assessed', notes,
    record: (id, r) => session.record(id, { ...r, critical: !!r.critical, sceneId: scene.id, corrected: false, earned: Math.round(r.earned * 100) / 100 }),
    correct: session.correct,
    setFlag: (f) => session.flag(f, scene.id),
    say, sfx: (s) => playSfx(s, settings.sfx), done: go,
  };

  const hs = current?.type === 'task' && current.task.kind === 'hotspots' ? current.task : null;
  const pickSpot = (id: string) => { const s = hs!.spots.find((x) => x.id === id)!; api.sfx('tap'); setSpots((v) => (v.includes(id) ? v : [...v, id])); setSpot(id); say(s.line); };
  const focus = hs?.spots.find((s) => s.id === spot);

  const panel = !current ? null : current.type === 'choice' ? <ChoiceTask key={current.id} step={current} api={api} onContinue={(o) => { setAside(null); advance(current, o.then); }} />
    : current.type !== 'task' ? null : (() => {
      const t = current.task; const p = { key: current.id, stepId: current.id, api };
      switch (t.kind) {
        case 'hotspots': return <HotspotPanel key={current.id} task={t} seen={spots} onPick={pickSpot} onDone={go} />;
        case 'interview': return <InterviewView {...p} key={p.key} task={t} />;
        case 'medications': return <MedicationView {...p} key={p.key} task={t} />;
        case 'file': return <FileView {...p} key={p.key} task={t} />;
        case 'checklist': return <ChecklistView {...p} key={p.key} task={t} />;
        case 'dragdrop': return <DragDropView {...p} key={p.key} task={t} />;
      }
    })();

  return (
    <div className="flex h-full w-full flex-col lg:flex-row">
      <div className="relative min-h-0 min-w-0 flex-1">
        <Stage stage={stage} cinematic={!interactive} speaker={talking ? line?.speaker : undefined} emotion={line?.emotion}
          camera={hs ? (focus ? { zoom: 1.7, x: focus.x, y: focus.y, duration: 1.2 } : { zoom: 1, x: 50, y: 50, duration: 1 }) : undefined}
          overlay={hs ? <HotspotMarkers task={hs} seen={spots} onPick={pickSpot} /> : undefined}>
          <AnimatePresence>
            {current?.type === 'title' && (
              <motion.div key={current.id} className="absolute inset-0 z-20 grid place-items-center bg-ink/45 px-6 text-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.8 }}>
                <motion.div initial={{ scale: 0.96 }} animate={{ scale: 1.02 }} transition={{ duration: 4, ease: 'linear' }}>
                  <h2 className="font-display text-3xl font-semibold sm:text-5xl">{current.heading}</h2>{current.sub && <p className="mt-3 text-base text-cyan sm:text-xl">{current.sub}</p>}
                </motion.div>
              </motion.div>)}
          </AnimatePresence>
          {line && <SpokenLine key={aside ? 'aside' : current!.id} line={line} who={who} compact={interactive} onSpeaking={setTalking} onDone={() => { if (aside) setAside(null); else if (current) advance(current); }} />}
          {!interactive && current && <button type="button" data-testid="skip" onClick={() => { setAside(null); skip(); }} className="absolute right-3 bottom-[1%] z-20 inline-flex min-h-10 items-center gap-2 px-3 text-sm text-soft hover:text-cyan"><FastForward className="size-4" aria-hidden />Skip to next decision</button>}
        </Stage>
      </div>
      {panel}
    </div>
  );
}
