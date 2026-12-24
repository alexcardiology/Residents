import { useRef, useState } from 'react';
import { ArrowLeft, ChevronDown, ChevronUp, Download, Play, Upload } from 'lucide-react';
import type { ContentPack, Scene, Step } from '../engine/types';
import { contentStore, editLevel, editScene, moveScene, restoreDefaultContent, setReview, validateContent } from '../store/content';
import { progressStore, resetProgress, updateLevel } from '../store/progress';
import { DISCLAIMER } from '../content';
import { JsonEditor } from '../components/ui/JsonEditor';
import { ConfirmButton } from '../components/ui/ConfirmButton';
import { Feedback } from '../components/ui/Panel';
import { CathLabMonitor, type Vitals } from '../components/simulators/CathLabMonitor';
import { CArmSimulator, CoronaryExplorer } from '../components/simulators/Coronary';
import { EquipmentExplorer } from '../components/simulators/EquipmentExplorer';
import { PciSimulator } from '../components/simulators/PciSimulator';
import type { PlayRequest } from './Episode';

const TABS = [['scenes', 'Scenes'], ['levels', 'Levels and progress'], ['files', 'Import and export'], ['sims', 'Future simulators']] as const;
const TYPE: Record<Step['type'], string> = { say: 'Dialogue', camera: 'Camera', background: 'Background', actor: 'Character', prop: 'Prop', title: 'Title card', wait: 'Pause', flag: 'Flag', choice: 'Decision', task: 'Task' };
const describe = (s: Step) => (s.type === 'say' ? s.text : s.type === 'choice' ? s.prompt : s.type === 'task' ? s.task.title : s.type === 'title' ? s.heading : s.type === 'actor' ? `${s.actor} ${s.exit ? 'leaves' : 'enters'}` : s.type === 'background' ? s.background : s.type === 'camera' ? `Zoom ${s.zoom}` : '');
const SIMS = [['monitor', 'Cath lab monitor'], ['equipment', 'Equipment explorer'], ['carm', 'C-arm simulator'], ['coronary', 'Coronary anatomy'], ['pci', 'PCI concept']] as const;
const VITALS: Record<Vitals['status'], Vitals> = { stable: { hr: 66, sys: 134, dia: 80, spo2: 97, status: 'stable' }, watch: { hr: 104, sys: 98, dia: 60, spo2: 93, status: 'watch' }, critical: { hr: 132, sys: 72, dia: 40, spo2: 86, status: 'critical' } };

function SceneEditor({ levelId, scene }: { levelId: string; scene: Scene }) {
  const [all, setAll] = useState(false); const [openStep, setOpen] = useState<string | null>(null);
  const steps = scene.timeline.filter((s) => all || ['say', 'choice', 'task', 'title'].includes(s.type));
  const ok = scene.review.status === 'approved';
  return (
    <div className="grid min-w-0 gap-5">
      <div className={`flex flex-wrap items-center gap-3 rounded-lg border p-4 ${ok ? 'border-good/50 bg-good/8' : 'border-warn/50 bg-warn/8'}`}>
        <p className="flex-1 text-sm">{ok ? `Approved by ${scene.review.reviewer} on ${scene.review.date}.` : `Pending expert review by ${scene.review.reviewer}.`}<span className="block text-soft">Any edit to this scene returns it to pending.</span></p>
        {ok ? <button type="button" className="btn btn-ghost" onClick={() => setReview(levelId, scene.id, false)}>Return to pending</button>
          : <ConfirmButton testId="approve" tone="btn-ghost" label={`Approve as ${scene.review.reviewer}`} question={`Only ${scene.review.reviewer} should approve this scene.`} yes="Approve scene" onConfirm={() => setReview(levelId, scene.id, true)} />}
      </div>
      <div className="grid gap-3 sm:grid-cols-2"><label className="text-sm"><span className="mb-1 block text-soft">Scene title</span><input className="field" value={scene.title} onChange={(e) => editScene(levelId, scene.id, (s) => ({ ...s, title: e.target.value }))} /></label><label className="text-sm"><span className="mb-1 block text-soft">References, one per line</span><textarea className="field" rows={2} placeholder="None added yet" value={scene.references.join('\n')} onChange={(e) => editScene(levelId, scene.id, (s) => ({ ...s, references: e.target.value ? e.target.value.split('\n') : [] }))} /></label></div>
      <div><div className="mb-2 flex items-center justify-between gap-3"><h3 className="text-lg font-semibold">Timeline</h3><label className="flex min-h-10 items-center gap-2 text-sm text-soft"><input type="checkbox" className="size-4 accent-cyan" checked={all} onChange={(e) => setAll(e.target.checked)} />Show camera and staging</label></div>
        <ul className="grid grid-cols-[minmax(0,1fr)] gap-1.5">{steps.map((s) => <li key={s.id} className="rounded-md border border-line bg-panel"><button type="button" data-testid="step" aria-expanded={openStep === s.id} onClick={() => setOpen(openStep === s.id ? null : s.id)} className="flex min-h-11 w-full items-center gap-3 px-3 text-left text-sm hover:bg-raise/50"><span className={`w-20 shrink-0 text-xs ${s.type === 'choice' || s.type === 'task' ? 'text-warn' : 'text-cyan'}`}>{TYPE[s.type]}</span><span className="min-w-0 flex-1 truncate">{describe(s)}</span></button>
          {openStep === s.id && <div className="border-t border-line p-4"><JsonEditor value={s as unknown as Record<string, unknown>} onChange={(n) => editScene(levelId, scene.id, (sc) => ({ ...sc, timeline: sc.timeline.map((x) => (x.id === s.id ? (n as unknown as Step) : x)) }))} /></div>}</li>)}</ul></div>
    </div>);
}

function Files() {
  const content = contentStore.use(); const input = useRef<HTMLInputElement>(null); const [msg, setMsg] = useState<{ tone: 'good' | 'bad'; title: string; lines: string[] } | null>(null);
  const problems = validateContent(content);
  const save = () => { const url = URL.createObjectURL(new Blob([JSON.stringify(content, null, 2)], { type: 'application/json' })); const a = document.createElement('a'); a.href = url; a.download = `cath-quest-content-${new Date().toISOString().slice(0, 10)}.json`; a.click(); window.setTimeout(() => URL.revokeObjectURL(url), 2000); };
  const load = async (f: File) => {
    let data: unknown; try { data = JSON.parse(await f.text()); } catch { setMsg({ tone: 'bad', title: 'Import failed', lines: ['The file is not valid JSON. Your current content has not changed.'] }); return; }
    const errs = validateContent(data);
    if (errs.length) setMsg({ tone: 'bad', title: 'Import failed. Your current content has not changed.', lines: errs.slice(0, 8) });
    else { contentStore.set(() => data as ContentPack); setMsg({ tone: 'good', title: 'Content imported', lines: [`${f.name} is now in use.`] }); }
  };
  return (
    <div className="grid max-w-2xl gap-6">
      {problems.length > 0 && <Feedback tone="bad" title="The edited content has problems">After a reload the app would go back to the original content. Fix these first:<ul className="mt-2 list-disc pl-5">{problems.slice(0, 6).map((p) => <li key={p}>{p}</li>)}</ul></Feedback>}
      <section><h2 className="text-2xl font-semibold">Educational content</h2><p className="mt-1 text-sm text-soft">One JSON file holds every scenario, line of dialogue, question, feedback text, reference and review status. Edits are saved in this browser only, so export a copy to share or back up.</p><div className="mt-4 flex flex-wrap gap-3"><button type="button" data-testid="export" className="btn btn-primary" onClick={save}><Download className="size-4" aria-hidden />Export JSON</button><button type="button" className="btn btn-ghost" onClick={() => input.current?.click()}><Upload className="size-4" aria-hidden />Import JSON</button><input ref={input} data-testid="import" type="file" accept="application/json,.json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void load(f); e.target.value = ''; }} /></div></section>
      {msg && <Feedback tone={msg.tone} title={msg.title}><ul className={msg.lines.length > 1 ? 'list-disc pl-5' : ''}>{msg.lines.map((l) => <li key={l}>{l}</li>)}</ul></Feedback>}
      <section className="border-t border-line pt-6"><h2 className="text-xl font-semibold">Original content</h2><p className="mt-1 text-sm text-soft">Discards every edit and import in this browser.</p><div className="mt-4"><ConfirmButton label="Restore original content" question="Discard all content edits in this browser?" yes="Discard edits" onConfirm={() => { restoreDefaultContent(); setMsg(null); }} /></div></section>
    </div>);
}

export function Instructor({ onBack, onPlay }: { onBack: () => void; onPlay: (r: PlayRequest) => void }) {
  const content = contentStore.use(); const progress = progressStore.use();
  const [tab, setTab] = useState<(typeof TABS)[number][0]>('scenes');
  const playable = content.levels.filter((l) => l.episode); const level = playable[0]; const scenes = level?.episode?.scenes ?? [];
  const [sid, setSid] = useState(scenes[0]?.id); const scene = scenes.find((s) => s.id === sid) ?? scenes[0];
  const [sim, setSim] = useState<(typeof SIMS)[number][0]>('monitor'); const [vit, setVit] = useState<Vitals['status']>('stable');
  return (
    <main className="h-dvh overflow-y-auto bg-deep"><div className="mx-auto max-w-6xl px-4 py-5 sm:px-8">
      <header className="flex items-center gap-4"><button type="button" className="icon-btn" aria-label="Back to the map" onClick={onBack}><ArrowLeft className="size-4" /></button><div><h1 className="text-2xl leading-tight font-semibold">Instructor panel</h1><p className="text-xs text-soft">Edits are saved in this browser. Anyone using it can open this panel.</p></div></header>
      <nav role="tablist" className="mt-5 flex gap-1 overflow-x-auto border-b border-line">{TABS.map(([id, l]) => <button key={id} type="button" role="tab" aria-selected={tab === id} data-testid={`tab-${id}`} onClick={() => setTab(id)} className={`min-h-11 shrink-0 border-b-2 px-4 font-display font-semibold ${tab === id ? 'border-cyan text-text' : 'border-transparent text-soft hover:text-text'}`}>{l}</button>)}</nav>
      <div className="py-6">
        {tab === 'scenes' && scene && <div className="grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
          <div className="min-w-0"><h2 className="mb-2 text-lg font-semibold">{level.title}</h2><ul className="grid grid-cols-[minmax(0,1fr)] gap-1.5">{scenes.map((s, i) => <li key={s.id} className={`flex items-center rounded-md border ${s.id === scene.id ? 'border-cyan bg-cyan/10' : 'border-line bg-panel'}`}><button type="button" data-testid="scene-row" className="min-h-12 min-w-0 flex-1 px-3 text-left text-sm" onClick={() => setSid(s.id)}><span className="block truncate">{s.title}</span><span className={`text-xs ${s.review.status === 'approved' ? 'text-good' : 'text-warn'}`}>{s.review.status === 'approved' ? 'Approved' : 'Pending review'}</span></button><button type="button" className="grid size-9 place-items-center text-soft hover:text-cyan disabled:opacity-25" aria-label={`Move ${s.title} up`} disabled={!i} onClick={() => moveScene(level.id, i, -1)}><ChevronUp className="size-4" /></button><button type="button" className="grid size-9 place-items-center text-soft hover:text-cyan disabled:opacity-25" aria-label={`Move ${s.title} down`} disabled={i === scenes.length - 1} onClick={() => moveScene(level.id, i, 1)}><ChevronDown className="size-4" /></button><button type="button" data-testid="test-scene" className="grid size-9 place-items-center text-cyan hover:text-text" aria-label={`Test ${s.title}`} title="Test this scene" onClick={() => onPlay({ levelId: level.id, mode: 'preview', sceneId: s.id, single: true })}><Play className="size-4" /></button></li>)}</ul><p className="mt-3 text-xs leading-relaxed text-soft">The story was written in this order. After moving a scene, test the ones around it.</p></div>
          <SceneEditor key={scene.id} levelId={level.id} scene={scene} /></div>}
        {tab === 'levels' && <div className="grid gap-7">
          <section className="flex flex-wrap items-center gap-4"><label className="flex min-h-11 flex-1 items-center gap-3"><input type="checkbox" data-testid="demo-unlock" className="size-5 accent-cyan" checked={progress.demoUnlock} onChange={(e) => { const v = e.target.checked; progressStore.set((p) => ({ ...p, demoUnlock: v })); }} /><span>Unlock every level for demonstration</span></label><ConfirmButton label="Reset all progress" question="Delete all scores, XP and unlocked levels in this browser?" yes="Delete progress" onConfirm={resetProgress} /></section>
          <ul className="divide-y divide-line border-y border-line">{content.levels.map((l) => { const done = progress.levels[l.id]?.completed; return <li key={l.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3 text-sm"><span className="w-6 font-display text-lg font-semibold text-cyan">{l.number}</span><span className="min-w-40 flex-1">{l.title}<span className="block text-xs text-soft">{l.episode ? `${l.episode.scenes.length} scenes` : 'No episode yet'}{done ? ', completed' : ''}</span></span><label className="flex items-center gap-2">Passing score<input type="number" min={0} max={100} className="field w-20" value={l.passingScore} onChange={(e) => editLevel(l.id, { passingScore: Math.max(0, Math.min(100, Number(e.target.value) || 0)) })} />%</label><button type="button" className="btn btn-ghost" onClick={() => updateLevel(l.id, (x) => ({ ...x, completed: !x.completed }))}>{done ? 'Mark incomplete' : 'Mark complete'}</button></li>; })}</ul></div>}
        {tab === 'files' && <Files />}
        {tab === 'sims' && <div><p className="max-w-2xl text-sm text-soft">Working prototypes of the components planned for later levels. All shapes and values are schematic and pending expert review. {DISCLAIMER}</p>
          <div className="my-5 flex flex-wrap gap-2">{SIMS.map(([id, l]) => <button key={id} type="button" data-testid={`sim-${id}`} aria-pressed={sim === id} onClick={() => setSim(id)} className={`min-h-11 rounded-md border px-4 text-sm ${sim === id ? 'border-cyan bg-cyan/12' : 'border-line text-soft hover:text-text'}`}>{l}</button>)}</div>
          {sim === 'monitor' && <div className="max-w-3xl"><CathLabMonitor vitals={VITALS[vit]} /><div className="mt-4 flex gap-2">{([['stable', 'Stable'], ['watch', 'Deteriorating'], ['critical', 'Critical']] as const).map(([s, l]) => <button key={s} type="button" aria-pressed={vit === s} className={`btn ${vit === s ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setVit(s)}>{l}</button>)}</div></div>}
          {sim === 'equipment' && <EquipmentExplorer />}{sim === 'carm' && <CArmSimulator />}{sim === 'coronary' && <CoronaryExplorer />}{sim === 'pci' && <div className="max-w-3xl"><PciSimulator /></div>}</div>}
      </div></div></main>);
}
