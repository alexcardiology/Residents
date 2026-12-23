import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronDown, TriangleAlert } from 'lucide-react';
import type { ChecklistTask } from '../../engine/types';
import type { TaskApi } from '../../engine/taskApi';
import { Feedback, Panel } from '../ui/Panel';

export function ChecklistView({ task, stepId, api }: { task: ChecklistTask; stepId: string; api: TaskApi }) {
  const [open, setOpen] = useState<string | null>(null);
  const [marks, setMarks] = useState<Record<string, 'ok' | 'action'>>({});
  const [graded, setGraded] = useState(false);
  const [redo, setRedo] = useState<string[]>([]);
  const [finished, setFinished] = useState(false);
  const left = task.items.filter((i) => !marks[i.id]).length;
  const mark = (id: string, m: 'ok' | 'action') => { api.sfx('tap'); setMarks((x) => ({ ...x, [id]: m })); const i = task.items.findIndex((t) => t.id === id); setOpen(task.items.slice(i + 1).find((t) => !marks[t.id])?.id ?? null); };
  const submit = () => {
    if (!graded) {
      for (const i of task.items) { const right = (marks[i.id] === 'ok') === i.ok; api.record(`${stepId}:${i.id}`, { domain: task.domain, topic: `Checklist: ${i.label}`, earned: right ? i.points : i.ok ? i.points / 2 : 0, max: i.points, critical: !right && !!i.critical, note: right ? undefined : i.ok ? `This item was complete. ${i.feedback}` : i.feedback }); }
      setGraded(true);
    }
    const gaps = task.items.filter((i) => i.critical && !i.ok && marks[i.id] !== 'action');
    if (gaps.length) {
      setRedo(gaps.map((g) => g.id)); setMarks((m) => Object.fromEntries(Object.entries(m).filter(([k]) => !gaps.some((g) => g.id === k)))); setOpen(gaps[0].id);
      api.sfx('alert'); api.say({ speaker: 'nurse', text: 'Doctor, I cannot let him go yet. You confirmed something that is not safe. Read the evidence again.', emotion: 'stern', pose: 'point' }); return;
    }
    task.items.filter((i) => i.critical).forEach((i) => api.correct(`${stepId}:${i.id}`));
    setFinished(true); setOpen(null); api.sfx('good');
  };
  return (
    <Panel title={task.title} brief={finished ? 'Every problem has been dealt with.' : task.brief} size="lg" footer={finished ? <button type="button" data-testid="task-done" className="btn btn-primary" onClick={api.done}>Continue</button>
      : <button type="button" data-testid="submit-checklist" className="btn btn-primary" disabled={left > 0} onClick={submit}>{left > 0 ? `${left} to inspect` : 'Sign the checklist'}</button>}>
      {redo.length > 0 && !finished && <div className="mb-4"><Feedback tone="bad" title="Not safe to sign yet">Sister Mona has sent {redo.length === 1 ? 'one item' : `${redo.length} items`} back to you.</Feedback></div>}
      <ul className="grid gap-2">{task.items.map((i) => { const m = marks[i.id]; const exp = open === i.id; return (
        <li key={i.id} className={`rounded-lg border ${finished && !i.ok ? 'border-good/50 bg-good/8' : redo.includes(i.id) && !m ? 'border-bad' : exp ? 'border-cyan/60 bg-raise/60' : 'border-line bg-raise/35'}`}>
          <button type="button" data-testid="check-item" aria-expanded={exp} onClick={() => setOpen(exp ? null : i.id)} className="flex min-h-13 w-full items-center gap-3 px-4 text-left">
            <span className={`grid size-6 shrink-0 place-items-center rounded border ${m === 'ok' || finished ? 'border-good bg-good text-ink' : m === 'action' ? 'border-warn bg-warn text-ink' : 'border-soft/50 text-soft/60'}`}>{m === 'action' && !finished ? <TriangleAlert className="size-4" /> : <Check className="size-4" />}</span>
            <span className="flex-1 font-medium">{i.label}</span><span className={`text-xs ${m === 'action' ? 'text-warn' : 'text-soft'}`}>{finished ? (i.ok ? 'Complete' : 'Resolved') : m === 'ok' ? 'Confirmed' : m === 'action' ? 'Needs action' : 'Inspect'}</span><ChevronDown className={`size-4 text-soft transition-transform ${exp ? 'rotate-180' : ''}`} aria-hidden />
          </button>
          <AnimatePresence initial={false}>{(exp || (finished && !i.ok)) && <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden"><div className="px-4 pb-4">
            <p className="rounded bg-paper px-4 py-3 text-sm leading-relaxed text-pen">{finished ? i.ok ? i.evidence : i.fix ?? i.feedback : i.evidence}</p>
            {!finished && <div className="mt-3 flex flex-wrap gap-2"><button type="button" data-testid="mark-ok" data-right={i.ok} className="btn btn-ghost" onClick={() => mark(i.id, 'ok')}><Check className="size-4 text-good" aria-hidden />Confirm</button><button type="button" data-testid="mark-action" data-right={!i.ok} className="btn btn-ghost" onClick={() => mark(i.id, 'action')}><TriangleAlert className="size-4 text-warn" aria-hidden />Needs action</button></div>}
          </div></motion.div>}</AnimatePresence>
        </li>); })}</ul>
    </Panel>
  );
}
