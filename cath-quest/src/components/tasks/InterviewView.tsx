import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Activity, Ban, ClipboardList, Droplets, NotebookPen, Pill, Stethoscope, type LucideIcon } from 'lucide-react';
import type { InterviewQuestion, InterviewTask } from '../../engine/types';
import type { TaskApi } from '../../engine/taskApi';
import { Panel } from '../ui/Panel';

const ICONS: Record<string, LucideIcon> = { complaint: Activity, pmh: ClipboardList, procedures: Stethoscope, meds: Pill, allergy: Ban, bleeding: Droplets };

export function InterviewView({ task, stepId, api }: { task: InterviewTask; stepId: string; api: TaskApi }) {
  const [cat, setCat] = useState(task.categories[0].id);
  const [asked, setAsked] = useState<string[]>([]);
  const [closed, setClosed] = useState(false);
  const open = (q: InterviewQuestion) => !q.requires || asked.includes(q.requires);
  const facts = asked.map((id) => task.questions.find((q) => q.id === id)!).filter((q) => q.fact);
  const gaps = task.questions.filter((q) => q.critical && !asked.includes(q.id));

  const ask = (q: InterviewQuestion) => {
    api.sfx('tap');
    api.say({ speaker: task.patient, text: q.answer, emotion: q.emotion, pose: q.pose });
    if (asked.includes(q.id)) return;
    setAsked((a) => [...a, q.id]); api.setFlag(`asked_${q.id}`);
    if (closed && q.critical) api.correct(`${stepId}:${q.id}`);
  };
  const finish = () => {
    if (!closed) {
      setClosed(true);
      for (const q of task.questions) if (q.points) {
        const got = asked.includes(q.id);
        api.record(`${stepId}:${q.id}`, { domain: task.domain, topic: q.text, earned: got ? q.points : 0, max: q.points, critical: !got && !!q.critical, note: got ? undefined : q.missed });
      }
    }
    if (gaps.length) { api.sfx('alert'); api.say(task.criticalPrompt); } else api.done();
  };
  const visible = task.questions.filter((q) => q.category === cat && open(q));
  return (
    <Panel title={task.title} brief={task.brief} size="lg" footer={<><span className="mr-auto text-sm text-soft">{asked.length} {asked.length === 1 ? 'question' : 'questions'} asked</span><button type="button" data-testid="task-done" className="btn btn-primary" disabled={!asked.length} onClick={finish}>End the interview</button></>}>
      <div role="tablist" aria-label="Question categories" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {task.categories.map((c) => { const Icon = ICONS[c.id] ?? ClipboardList; const fresh = task.questions.filter((q) => q.category === c.id && open(q) && !asked.includes(q.id)).length; return (
          <button key={c.id} type="button" role="tab" aria-selected={cat === c.id} data-testid="cat" onClick={() => setCat(c.id)} className={`flex min-h-12 items-center gap-2.5 rounded-lg border px-3 text-left text-sm font-medium ${cat === c.id ? 'border-cyan bg-cyan/12 text-text' : 'border-line bg-raise/40 text-soft hover:text-text'}`}>
            <Icon className="size-4 shrink-0 text-cyan" aria-hidden /><span className="min-w-0 flex-1">{c.label}</span>{fresh > 0 && <span className="size-2 shrink-0 rounded-full bg-cyan" aria-label={`${fresh} unasked`} />}
          </button>); })}
      </div>
      <ul className="mt-4 grid gap-2">
        <AnimatePresence initial={false} mode="popLayout">
          {visible.map((q) => <motion.li key={q.id} layout initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }}>
            <button type="button" data-testid="question" data-asked={asked.includes(q.id)} onClick={() => ask(q)} className={`min-h-12 w-full rounded-lg border px-4 py-3 text-left text-[15px] leading-snug ${asked.includes(q.id) ? 'border-line/60 text-soft' : 'border-line bg-raise/60 hover:border-cyan'}`}>
              “{q.text}”{q.requires && !asked.includes(q.id) && <span className="ml-2 text-xs text-cyan">follow-up</span>}
            </button></motion.li>)}
        </AnimatePresence>
      </ul>
      <section className="mt-6">
        <h3 className="flex items-center gap-2 text-base font-semibold"><NotebookPen className="size-4 text-cyan" aria-hidden />Your notes</h3>
        {facts.length === 0 ? <p className="mt-2 text-sm text-soft">What he tells you will be written here.</p>
          : <ul className="mt-3 rounded-lg bg-paper px-4 py-3 text-sm text-pen">{facts.map((q) => <motion.li key={q.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="border-b border-pen/10 py-1.5 last:border-0">{q.fact}</motion.li>)}</ul>}
      </section>
    </Panel>
  );
}
