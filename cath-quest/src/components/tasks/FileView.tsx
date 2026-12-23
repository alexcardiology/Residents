import { useState } from 'react';
import { motion } from 'framer-motion';
import { Flag, Printer } from 'lucide-react';
import type { FileTask } from '../../engine/types';
import type { TaskApi } from '../../engine/taskApi';
import { Feedback, Panel } from '../ui/Panel';
import { EchoFan, EcgStrip } from '../art/Clinical';

export function FileView({ task, stepId, api }: { task: FileTask; stepId: string; api: TaskApi }) {
  const [phase, setPhase] = useState<'review' | 'request' | 'results'>('review');
  const [tab, setTab] = useState(task.tabs[0].id);
  const [seen, setSeen] = useState([task.tabs[0].id]);
  const [flags, setFlags] = useState<string[]>([]);
  const [missed, setMissed] = useState<string[]>([]);
  const [graded, setGraded] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [reqGraded, setReqGraded] = useState(false);
  const [printing, setPrinting] = useState(false);
  const items = task.tabs.flatMap((t) => t.items);
  const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  const key = (id: string) => `${stepId}:${id}`;

  const submitReview = () => {
    if (!graded) {
      for (const i of items) if (i.problem) { const got = flags.includes(i.id); api.record(key(i.id), { domain: task.domain, topic: `File: ${i.label}`, earned: got ? i.points : 0, max: i.points, critical: !got && !!i.critical, note: got ? undefined : i.feedback }); }
      const wrong = items.filter((i) => !i.problem && flags.includes(i.id));
      api.record(key('precision'), { domain: task.domain, topic: 'Flagging only what matters', earned: Math.max(0, 2 - wrong.length), max: 2, note: wrong.length ? `You also flagged entries that were acceptable: ${wrong.map((w) => w.label).join(', ')}.` : undefined });
      setGraded(true);
    }
    const gaps = items.filter((i) => i.critical && !flags.includes(i.id));
    items.filter((i) => i.critical && flags.includes(i.id)).forEach((i) => api.correct(key(i.id)));
    setMissed(gaps.map((g) => g.id));
    if (gaps.length) { api.sfx('alert'); return; }
    api.sfx('good'); setPhase('request');
  };
  const submitRequests = () => {
    if (!reqGraded) {
      for (const r of task.requests) if (r.points) { const on = picked.includes(r.id); const ok = r.verdict === 'needed' ? on : !on; api.record(key(`req-${r.id}`), { domain: task.domain, topic: `Request: ${r.label}`, earned: ok ? r.points : 0, max: r.points, critical: !ok && !!r.critical, note: ok ? undefined : r.feedback }); }
      setReqGraded(true);
    }
    const gaps = task.requests.filter((r) => r.critical && !picked.includes(r.id));
    setMissed(gaps.map((g) => g.id));
    if (gaps.length) { api.sfx('alert'); return; }
    task.requests.filter((r) => r.critical).forEach((r) => api.correct(key(`req-${r.id}`)));
    setPhase('results'); setPrinting(true);
    window.setTimeout(() => { setPrinting(false); api.sfx('alert'); }, 1900);
  };

  if (phase === 'results') return (
    <Panel key="results" title="Results" brief="The laboratory has processed your requests." size="lg" footer={<button type="button" data-testid="task-done" className="btn btn-primary" disabled={printing} onClick={api.done}>{printing ? 'Waiting for the laboratory' : 'Discuss with Dr. Hassan'}</button>}>
      {printing ? <div className="grid place-items-center gap-3 py-14 text-soft"><motion.span animate={{ y: [0, -5, 0] }} transition={{ repeat: Infinity, duration: 0.6 }}><Printer className="size-10 text-cyan" aria-hidden /></motion.span>Processing samples</div>
        : <ul className="grid gap-2.5">{task.requests.filter((r) => picked.includes(r.id) || r.verdict === 'needed').map((r, i) => (
          <motion.li key={r.id} initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.25 }} className={`rounded-lg px-4 py-3 text-pen ${r.alert ? 'bg-[#ffe1dd]' : 'bg-paper'}`}>
            <p className="font-display font-semibold">{r.label}{!picked.includes(r.id) && <span className="ml-2 text-xs font-normal text-[#8a4b12]">added by Dr. Hassan</span>}</p>
            {r.result && <p className={`mt-0.5 text-[15px] font-medium ${r.alert ? 'text-[#a81e2d]' : ''}`}>{r.result}</p>}<p className="mt-1 text-sm text-pen/75">{r.feedback}</p>
          </motion.li>))}</ul>}
    </Panel>);

  if (phase === 'request') return (
    <Panel key="request" title="Request investigations" brief={task.requestBrief} size="lg" footer={<button type="button" data-testid="submit-requests" className="btn btn-primary" onClick={submitRequests}>Send {picked.length || 'no'} {picked.length === 1 ? 'request' : 'requests'}</button>}>
      {missed.length > 0 && <div className="mb-4"><Feedback tone="bad" title="Safety check">You flagged a result that is out of date, but have not asked for a new one. What must be current before contrast?</Feedback></div>}
      <ul className="grid gap-2 sm:grid-cols-2">{task.requests.map((r) => { const on = picked.includes(r.id); return (
        <li key={r.id}><label className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-lg border px-4 py-2 ${on ? 'border-cyan bg-cyan/12' : 'border-line bg-raise/50 hover:border-cyan/60'}`}><input type="checkbox" data-testid="request" data-verdict={r.verdict} checked={on} onChange={() => { api.sfx('tap'); setPicked((p) => toggle(p, r.id)); }} className="size-5 accent-cyan" />{r.label}</label></li>); })}</ul>
    </Panel>);

  const cur = task.tabs.find((t) => t.id === tab)!; const unread = task.tabs.length - seen.length;
  return (
    <Panel title={task.title} brief={task.brief} size="lg" footer={<><span className="mr-auto text-sm text-soft">{flags.length} flagged</span><button type="button" data-testid="submit-review" className="btn btn-primary" disabled={unread > 0} onClick={submitReview}>{unread > 0 ? `${unread} ${unread === 1 ? 'tab' : 'tabs'} not opened` : 'Finish the review'}</button></>}>
      {missed.length > 0 && <div className="mb-4"><Feedback tone="bad" title="Something unsafe is still in this file">Look again at: {task.tabs.filter((t) => t.items.some((i) => missed.includes(i.id))).map((t) => t.label).join(', ')}. Compare it with your interview notes and check the dates.</Feedback></div>}
      <div role="tablist" aria-label="File sections" className="flex gap-1 overflow-x-auto pl-2">{task.tabs.map((t) => <button key={t.id} type="button" role="tab" data-testid="file-tab" aria-selected={tab === t.id} onClick={() => { api.sfx('tap'); setTab(t.id); setSeen((s) => (s.includes(t.id) ? s : [...s, t.id])); }} className={`min-h-11 shrink-0 rounded-t-lg px-4 font-display text-sm font-semibold ${tab === t.id ? 'bg-paper text-pen' : 'bg-[#b9b09a] text-pen/80 hover:bg-[#cfc7b4]'}`}>{t.label}</button>)}</div>
      <motion.div key={tab} initial={{ opacity: 0.4, y: 6 }} animate={{ opacity: 1, y: 0 }} className="rounded-lg rounded-tl-none bg-paper p-4 text-pen sm:p-5">
        {cur.visual === 'ecg' && <EcgStrip />}{cur.visual === 'echo' && <EchoFan />}
        <ul>{cur.items.map((i) => { const on = flags.includes(i.id); return (
          <li key={i.id} className={`flex items-center gap-3 border-b border-pen/12 py-2.5 last:border-0 ${on ? '-mx-2 rounded bg-[#ffd9d4] px-2' : ''}`}>
            <span className="min-w-0 flex-1"><span className="block text-xs text-pen/65">{i.label}</span><span className="block text-[15px] font-medium">{i.value}</span>{i.date && <span className="text-xs text-pen/65">{i.date}</span>}</span>
            <button type="button" data-testid="flag" data-problem={i.problem} aria-pressed={on} aria-label={`Flag ${i.label}`} onClick={() => { api.sfx('tap'); setFlags((f) => toggle(f, i.id)); }} className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-md border px-3 text-sm font-medium ${on ? 'border-[#a81e2d] bg-[#a81e2d] text-white' : 'border-pen/30 hover:border-[#a81e2d] hover:text-[#a81e2d]'}`}><Flag className="size-4" aria-hidden />{on ? 'Flagged' : 'Flag'}</button>
          </li>); })}</ul>
      </motion.div>
      {api.notes.length > 0 && <details className="mt-4 rounded-lg border border-line bg-raise/40 px-4"><summary className="flex min-h-11 cursor-pointer items-center font-medium text-cyan">Compare with your interview notes</summary><ul className="grid list-disc gap-1.5 pb-4 pl-5 text-sm leading-relaxed">{api.notes.map((n) => <li key={n}>{n}</li>)}</ul></details>}
    </Panel>
  );
}
