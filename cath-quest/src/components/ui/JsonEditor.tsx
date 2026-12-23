import { useState } from 'react';
import { ChevronDown, ChevronUp, Copy, Trash2 } from 'lucide-react';

type Json = unknown;
const LABELS: Record<string, string> = { text: 'Text', prompt: 'Question', hint: 'Mentor hint', feedback: 'Feedback', score: 'Score, 0 to 1', critical: 'Critical safety error', points: 'Points', reaction: 'Character reaction', options: 'Answer choices', answer: 'Patient answer', fact: 'Notebook entry', missed: 'Review note if missed', ok: 'Item is genuinely complete', problem: 'Is a problem to flag', correct: 'Belongs on the trolley', evidence: 'Evidence', meds: 'Medicines', questions: 'Questions', requires: 'Unlocked by question id', ms: 'Duration, ms', when: 'Only if flag', then: 'Branch steps', audio: 'Audio file path', task: 'Task', heading: 'Title', sub: 'Subtitle' };
const SELECTS: Record<string, string[]> = { emotion: ['neutral', 'happy', 'worried', 'pain', 'surprised', 'thinking', 'stern', 'relieved'], pose: ['rest', 'open', 'chest', 'point', 'chin', 'hold'], domain: ['history', 'medication', 'investigations', 'communication', 'safety'], verdict: ['needed', 'optional', 'unnecessary'] };
/** Structural keys that the engine depends on. Visible in the exported JSON, but not editable here. */
const LOCKED = new Set(['id', 'type', 'kind', 'setFlag', 'icon', 'visual', 'requires', 'patient']);
const label = (k: string) => LABELS[k] ?? k.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase());
const summary = (v: Json, i: number) => { if (v && typeof v === 'object') { const o = v as Record<string, unknown>; for (const k of ['label', 'name', 'text', 'prompt', 'heading', 'title']) if (typeof o[k] === 'string') return o[k] as string; } return `Item ${i + 1}`; };
const cut = (s: string) => (s.length > 90 ? `${s.slice(0, 88)}…` : s);

export function JsonEditor({ value, onChange }: { value: Record<string, Json>; onChange: (v: Record<string, Json>) => void }) {
  return <div className="grid gap-3">{Object.entries(value).filter(([k, v]) => !LOCKED.has(k) && v !== undefined).map(([k, v]) => <Field key={k} k={k} v={v} set={(n) => onChange({ ...value, [k]: n })} />)}</div>;
}

function Num({ v, set }: { v: number; set: (n: number) => void }) {
  const [raw, setRaw] = useState(String(v));
  return <input type="number" step="any" className="field" value={raw} onChange={(e) => { setRaw(e.target.value); const n = Number(e.target.value); if (e.target.value !== '' && Number.isFinite(n)) set(n); }} onBlur={() => setRaw(String(v))} />;
}

function Field({ k, v, set }: { k: string; v: Json; set: (n: Json) => void }) {
  if (typeof v === 'boolean') return <label className="flex min-h-10 items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-cyan" checked={v} onChange={(e) => set(e.target.checked)} />{label(k)}</label>;
  if (typeof v === 'number') return <label className="block max-w-48 text-sm"><span className="mb-1 block text-soft">{label(k)}</span><Num v={v} set={set} /></label>;
  if (typeof v === 'string') return <label className="block text-sm"><span className="mb-1 block text-soft">{label(k)}</span>{SELECTS[k] ? <select className="field max-w-56" value={v} onChange={(e) => set(e.target.value)}>{SELECTS[k].map((o) => <option key={o}>{o}</option>)}</select> : v.length > 60 || ['text', 'answer', 'feedback', 'hint', 'evidence', 'prompt'].includes(k) ? <textarea className="field" rows={Math.min(6, Math.ceil(v.length / 70) + 1)} value={v} onChange={(e) => set(e.target.value)} /> : <input className="field" value={v} onChange={(e) => set(e.target.value)} />}</label>;
  if (Array.isArray(v)) return <fieldset className="min-w-0"><legend className="mb-1.5 text-sm text-soft">{label(k)}</legend><List v={v} set={set} /></fieldset>;
  if (v && typeof v === 'object') return <fieldset className="min-w-0 border-l-2 border-line pl-4"><legend className="mb-1.5 text-sm font-medium text-cyan">{label(k)}</legend><JsonEditor value={v as Record<string, Json>} onChange={set} /></fieldset>;
  return null;
}

export function List({ v, set, minimum = 1 }: { v: Json[]; set: (n: Json[]) => void; minimum?: number }) {
  const [open, setOpen] = useState<number | null>(null);
  const swap = (i: number, j: number) => { if (j < 0 || j >= v.length) return; const n = [...v]; [n[i], n[j]] = [n[j], n[i]]; setOpen(null); set(n); };
  /** Copies get fresh ids at every depth, so validation and scoring keep working. */
  const fresh = (x: Json): Json => { const tag = Math.random().toString(36).slice(2, 7); const walk = (y: Json): Json => (Array.isArray(y) ? y.map(walk) : y && typeof y === 'object' ? Object.fromEntries(Object.entries(y).map(([a, b]) => [a, a === 'id' ? `${b}-${tag}` : walk(b)])) : y); return walk(x); };
  const tool = 'grid size-9 shrink-0 place-items-center rounded text-soft hover:text-cyan disabled:opacity-25';
  return <ul className="grid grid-cols-[minmax(0,1fr)] gap-1.5">{v.map((x, i) => { const obj = !!x && typeof x === 'object'; const s = cut(summary(x, i)); const id = obj ? (x as { id?: string }).id : undefined; return (
    <li key={id ?? i} className="rounded-md border border-line bg-ink/35"><div className="flex items-center gap-0.5 pr-1">
      {obj ? <button type="button" aria-expanded={open === i} className="min-h-10 min-w-0 flex-1 truncate px-3 text-left text-sm hover:text-cyan" onClick={() => setOpen(open === i ? null : i)}>{s}</button> : <input className="field m-1 flex-1" aria-label={`Item ${i + 1}`} value={String(x)} onChange={(e) => set(v.map((q, j) => (j === i ? e.target.value : q)))} />}
      <button type="button" className={tool} aria-label={`Move up: ${s}`} disabled={!i} onClick={() => swap(i, i - 1)}><ChevronUp className="size-4" /></button><button type="button" className={tool} aria-label={`Move down: ${s}`} disabled={i === v.length - 1} onClick={() => swap(i, i + 1)}><ChevronDown className="size-4" /></button>
      <button type="button" className={tool} aria-label={`Duplicate: ${s}`} onClick={() => set([...v.slice(0, i + 1), fresh(x), ...v.slice(i + 1)])}><Copy className="size-3.5" /></button><button type="button" className={`${tool} hover:text-bad`} aria-label={`Delete: ${s}`} disabled={v.length <= minimum} onClick={() => { setOpen(null); set(v.filter((_, j) => j !== i)); }}><Trash2 className="size-3.5" /></button></div>
      {open === i && obj && <div className="border-t border-line p-4"><JsonEditor value={x as Record<string, Json>} onChange={(n) => set(v.map((q, j) => (j === i ? n : q)))} /></div>}</li>); })}</ul>;
}
