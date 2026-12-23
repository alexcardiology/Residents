import { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Croissant, FileHeart, FileSignature, HeartPulse, Package, Pill, TableProperties, Watch, type LucideIcon } from 'lucide-react';
import type { DragDropTask } from '../../engine/types';
import type { TaskApi } from '../../engine/taskApi';
import { Panel } from '../ui/Panel';

const ICONS: Record<string, LucideIcon> = { file: FileHeart, consent: FileSignature, chart: TableProperties, monitor: HeartPulse, pill: Pill, food: Croissant, watch: Watch };

export function DragDropView({ task, stepId, api }: { task: DragDropTask; stepId: string; api: TaskApi }) {
  const zone = useRef<HTMLDivElement>(null);
  const dragged = useRef(false);
  const [inZone, setIn] = useState<string[]>([]);
  const [over, setOver] = useState(false);
  const [done, setDone] = useState(false);
  const hit = (x: number, y: number) => { const r = zone.current?.getBoundingClientRect(); return !!r && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; };
  const put = (id: string, on: boolean) => { api.sfx('tap'); setIn((z) => (on ? (z.includes(id) ? z : [...z, id]) : z.filter((x) => x !== id))); };
  const wrong = task.items.filter((i) => i.correct !== inZone.includes(i.id));
  const submit = () => {
    api.record(stepId, { domain: task.domain, topic: task.title, earned: task.points * (1 - wrong.length / task.items.length), max: task.points, note: wrong.length ? wrong.map((w) => `${w.label}: ${w.feedback}`).join(' ') : undefined });
    api.sfx(wrong.length ? 'bad' : 'good'); setDone(true);
  };
  const card = (id: string) => { const i = task.items.find((x) => x.id === id)!; const Icon = ICONS[i.icon] ?? Package; const placed = inZone.includes(id); const right = placed === i.correct; return (
    <motion.li key={id} layout={!done} className="relative">
      <motion.button type="button" data-testid="drag-item" data-correct={i.correct} data-placed={placed} drag={!done} dragSnapToOrigin dragElastic={0.2} dragMomentum={false} whileDrag={{ scale: 1.06, zIndex: 50 }} style={{ touchAction: 'none' }} disabled={done}
        onDragStart={() => { dragged.current = true; }}
        onDrag={(e) => { const p = e as PointerEvent; setOver(hit(p.clientX, p.clientY)); }}
        onDragEnd={(e) => { const p = e as PointerEvent; put(id, hit(p.clientX, p.clientY)); setOver(false); window.setTimeout(() => { dragged.current = false; }, 0); }}
        onClick={() => { if (!dragged.current) put(id, !placed); }}
        className={`flex min-h-14 w-full cursor-grab items-center gap-3 rounded-lg border px-3 py-2 text-left text-sm font-medium active:cursor-grabbing ${done ? (right ? 'border-good/50 bg-good/10' : 'border-bad/60 bg-bad/10') : 'border-line bg-raise hover:border-cyan'}`}>
        <Icon className="size-6 shrink-0 text-cyan" aria-hidden /><span>{i.label}{done && <span className="mt-0.5 block text-xs font-normal text-soft">{i.feedback}</span>}</span>
      </motion.button></motion.li>); };
  const grid = 'grid grid-cols-1 gap-2 sm:grid-cols-2';
  return (
    <Panel title={task.title} brief={task.brief} size="lg" footer={done ? <button type="button" data-testid="task-done" className="btn btn-primary" onClick={api.done}>Continue</button> : <button type="button" data-testid="submit-drag" className="btn btn-primary" disabled={!inZone.length} onClick={submit}>Ready to leave</button>}>
      <div ref={zone} data-testid="zone" className={`min-h-36 rounded-xl border-2 border-dashed p-3 transition-colors ${over ? 'border-cyan bg-cyan/15' : 'border-soft/40 bg-ink/40'}`}>
        <h3 className="mb-2 text-base font-semibold text-soft">{task.zone}</h3>{inZone.length ? <ul className={grid}>{inZone.map(card)}</ul> : <p className="py-5 text-center text-sm text-soft">Drop items here</p>}
      </div>
      <h3 className="mt-5 mb-2 text-base font-semibold text-soft">At the bedside</h3>
      <ul className={grid}>{task.items.filter((i) => !inZone.includes(i.id)).map((i) => card(i.id))}</ul>
    </Panel>
  );
}
