import { Check, MapPin } from 'lucide-react';
import type { HotspotTask } from '../../engine/types';
import { Panel } from '../ui/Panel';

export function HotspotMarkers({ task, seen, onPick }: { task: HotspotTask; seen: string[]; onPick: (id: string) => void }) {
  return <>{task.spots.map((s) => (
    <button key={s.id} type="button" onClick={() => onPick(s.id)} aria-label={s.label} style={{ left: `${s.x}%`, top: `${s.y}%` }}
      className={`absolute z-10 grid size-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 backdrop-blur ${seen.includes(s.id) ? 'border-good bg-good/25 text-good' : 'cq-pulse border-cyan bg-cyan/25 text-white'}`}>
      {seen.includes(s.id) ? <Check className="size-5" /> : <MapPin className="size-5" />}
    </button>))}</>;
}

export function HotspotPanel({ task, seen, onPick, onDone }: { task: HotspotTask; seen: string[]; onPick: (id: string) => void; onDone: () => void }) {
  const left = task.spots.length - seen.length;
  return (
    <Panel title={task.title} brief={task.brief} footer={<button type="button" data-testid="task-done" className="btn btn-primary" disabled={left > 0} onClick={onDone}>{left > 0 ? `${left} left to explore` : 'Go and meet the patient'}</button>}>
      <ul className="grid gap-2">{task.spots.map((s) => (
        <li key={s.id}><button type="button" data-testid="spot" onClick={() => onPick(s.id)} className="flex min-h-12 w-full items-center gap-3 rounded-lg border border-line bg-raise/50 px-4 text-left hover:border-cyan">
          {seen.includes(s.id) ? <Check className="size-5 text-good" aria-hidden /> : <MapPin className="size-5 text-cyan" aria-hidden />}{s.label}
        </button></li>))}</ul>
    </Panel>
  );
}
