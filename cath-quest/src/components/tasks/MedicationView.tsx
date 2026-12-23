import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Check, Eye } from 'lucide-react';
import type { Medication, MedicationTask } from '../../engine/types';
import type { TaskApi } from '../../engine/taskApi';
import { Panel } from '../ui/Panel';
import { HINT_FACTOR, Options } from './Options';

function Bottle({ med, className }: { med: Medication; className?: string }) {
  return <svg viewBox="0 0 80 104" className={className} aria-hidden><ellipse cx="40" cy="99" rx="30" ry="4" fill="#000" opacity=".35" /><rect x="18" y="4" width="44" height="18" rx="4" fill="#f5f9fc" /><path d="M26 4v18M34 4v18M42 4v18M50 4v18" stroke="#b8c8d6" strokeWidth="2" /><rect x="11" y="22" width="58" height="76" rx="9" fill={med.color} /><rect x="11" y="22" width="13" height="76" rx="6" fill="#fff" opacity=".35" /><rect x="11" y="42" width="58" height="36" fill="#fdfefe" /><rect x="17" y="49" width="38" height="5" fill="#1c2836" /><rect x="17" y="59" width="46" height="3" fill="#8fa2b5" /><rect x="17" y="66" width="30" height="3" fill="#8fa2b5" /></svg>;
}

export function MedicationView({ task, stepId, api }: { task: MedicationTask; stepId: string; api: TaskApi }) {
  const [openId, setOpen] = useState<string | null>(null);
  const [read, setRead] = useState<Record<string, number[]>>({});
  const [decided, setDecided] = useState<Record<string, string>>({});
  const med = task.meds.find((m) => m.id === openId);
  const left = task.meds.length - Object.keys(decided).length;

  if (med) {
    const seen = read[med.id] ?? []; const ready = seen.length >= med.evidence.length; const id = `${stepId}:${med.id}`;
    return (
      <Panel key={med.id} title={med.name} brief={`${med.dose}. ${med.source}.`} size="lg">
        <button type="button" data-testid="back" className="mb-4 inline-flex min-h-11 items-center gap-2 text-sm text-soft hover:text-cyan" onClick={() => setOpen(null)}><ArrowLeft className="size-4" aria-hidden />All medicines</button>
        <div className="grid gap-2 sm:grid-cols-2">
          {med.evidence.map((e, i) => { const on = seen.includes(i); return (
            <button key={e.label} type="button" data-testid="evidence" aria-expanded={on} onClick={() => { if (!on) { api.sfx('tap'); setRead((r) => ({ ...r, [med.id]: [...(r[med.id] ?? []), i] })); } }}
              className={`rounded-lg border p-4 text-left ${on ? 'border-line bg-ink/40' : 'border-dashed border-cyan/50 bg-cyan/5 hover:bg-cyan/10'}`}>
              <span className="flex items-center gap-2 font-display font-semibold text-cyan">{!on && <Eye className="size-4" aria-hidden />}{e.label}</span>
              {on ? <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-1 block text-sm leading-relaxed">{e.text}</motion.span> : <span className="mt-1 block text-sm text-soft">Select to read</span>}
            </button>); })}
        </div>
        <h3 className="mt-6 mb-3 text-lg font-semibold">Your decision</h3>
        {decided[med.id] ? <p className="rounded-lg border border-line bg-raise/50 p-4 text-[15px]">{decided[med.id]}</p>
          : !ready ? <p className="text-sm text-soft">Read all the clinical information first.</p>
          : <Options key={med.id} options={med.options} hint={med.hint} practice={api.practice} continueLabel="Write it on the chart"
              onPick={(o, first, hinted) => {
                if (first) api.record(id, { domain: task.domain, topic: med.name, earned: med.points * o.score * (hinted ? HINT_FACTOR : 1), max: med.points, critical: !!o.critical, note: o.score < 1 ? o.feedback : 'You used a hint for this decision.', better: med.options.find((x) => x.score === 1)?.text });
                else if (!o.critical) api.correct(id);
                api.sfx(o.critical ? 'alert' : o.score >= 1 ? 'good' : 'bad');
              }}
              onContinue={(o) => { setDecided((d) => ({ ...d, [med.id]: o.text })); setOpen(null); }} />}
      </Panel>);
  }
  return (
    <Panel key="tray" title={task.title} brief={task.brief} size="lg" footer={<button type="button" data-testid="task-done" className="btn btn-primary" disabled={left > 0} onClick={api.done}>{left > 0 ? `${left} still to decide` : 'Sign the chart'}</button>}>
      <ul className="grid grid-cols-2 gap-3 rounded-xl border border-line bg-gradient-to-b from-[#2c4259] to-[#16263a] p-3 sm:grid-cols-3 sm:p-5 xl:grid-cols-4">
        {task.meds.map((m, i) => <motion.li key={m.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}>
          <button type="button" data-testid="med" onClick={() => { api.sfx('tap'); setOpen(m.id); }} className="group relative flex w-full flex-col items-center rounded-lg px-2 py-3 hover:bg-white/8">
            <Bottle med={m} className={`h-24 transition-transform group-hover:-translate-y-1 ${decided[m.id] ? 'opacity-55' : ''}`} />
            <span className="mt-2 font-display font-semibold">{m.name}</span><span className="text-center text-xs text-soft">{m.dose}</span>
            {decided[m.id] && <span className="absolute top-2 right-2 grid size-7 place-items-center rounded-full bg-good text-ink"><Check className="size-4" aria-label="Decided" /></span>}
          </button></motion.li>)}
      </ul>
    </Panel>
  );
}
