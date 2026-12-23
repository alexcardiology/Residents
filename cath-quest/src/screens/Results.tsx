import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Download, RotateCcw } from 'lucide-react';
import type { LevelContent } from '../engine/types';
import { assess } from '../engine/scoring';
import { playSfx } from '../engine/sfx';
import { emptyRun, progressStore, updateLevel, type LevelRun } from '../store/progress';
import { DISCLAIMER } from '../content';
import type { PlayRequest } from './Episode';

function Certificate({ level, score, name }: { level: LevelContent; score: number; name: string }) {
  const ref = useRef<SVGSVGElement>(null);
  const save = () => {
    const src = new XMLSerializer().serializeToString(ref.current!);
    const img = new Image();
    img.onload = () => { const c = document.createElement('canvas'); c.width = 1600; c.height = 1000; c.getContext('2d')!.drawImage(img, 0, 0, 1600, 1000); const a = document.createElement('a'); a.href = c.toDataURL('image/png'); a.download = `cath-quest-level-${level.number}.png`; a.click(); };
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(src)}`;
  };
  return (
    <div>
      <svg ref={ref} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500" width="1600" height="1000" className="h-auto w-full rounded-lg" role="img" aria-label={`Achievement: ${level.achievement}`} fontFamily="Saira Variable, Segoe UI, Arial, sans-serif">
        <defs><linearGradient id="ctBg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#12304d" /><stop offset="1" stopColor="#060d19" /></linearGradient></defs>
        <rect width="800" height="500" fill="url(#ctBg)" /><rect x="18" y="18" width="764" height="464" fill="none" stroke="#3fd5f0" strokeOpacity=".5" />
        <path d="M18 392H260q8-13 16 0h10l5 6l8-34l9 46l6-18h20q14-21 28 0H782" fill="none" stroke="#3fd5f0" strokeWidth="2.5" />
        <g fill="#e8f1f8"><text x="56" y="82" fontSize="24" fontWeight="700">CATH QUEST</text><text x="56" y="104" fontSize="13" fill="#9db2c7">Virtual Cath Lab Academy, By ACRG</text><text x="56" y="190" fontSize="50" fontWeight="700">{level.achievement}</text><text x="56" y="246" fontSize="17" fill="#9db2c7">Awarded to</text><text x="56" y="282" fontSize="30" fontWeight="600">{name || 'Cardiology resident'}</text><text x="56" y="322" fontSize="17" fill="#9db2c7">for completing Level {level.number}, {level.title}</text><text x="744" y="104" fontSize="52" fontWeight="700" fill="#3fd5f0" textAnchor="end">{score}%</text></g>
        <g fill="#9db2c7" fontSize="11.5"><text x="56" y="440">{new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</text><text x="56" y="460">Completion of an educational simulation. Not evidence of clinical or procedural competence.</text></g>
      </svg>
      <div className="mt-3 flex flex-wrap gap-3"><input className="field max-w-xs" maxLength={36} placeholder="Your name for the certificate" aria-label="Your name for the certificate" value={name} onChange={(e) => { const v = e.target.value; progressStore.set((p) => ({ ...p, name: v })); }} /><button type="button" className="btn btn-ghost" onClick={save}><Download className="size-4" aria-hidden />Save image</button></div>
    </div>
  );
}

export function Results({ level, run, practice, onMap, onPlay }: { level: LevelContent; run: LevelRun; practice: boolean; onMap: () => void; onPlay: (r: PlayRequest) => void }) {
  const { name, settings } = progressStore.use();
  const scenes = level.episode!.scenes;
  const perf = assess(run.records, scenes, run.done, level.passingScore);
  const [shown, setShown] = useState(0);
  const passed = perf.passed && !practice;

  useEffect(() => {
    if (practice || !perf.complete) return;
    updateLevel(level.id, (l) => ({ ...l, completed: l.completed || perf.passed, best: Math.max(l.best, perf.overall), xp: Math.max(l.xp, perf.xp) }));
    playSfx(perf.passed ? 'win' : 'bad', settings.sfx);
    // Commit once per visit; the values are derived from the finished run.
  }, [practice, level.id, perf.complete, perf.passed, perf.overall, perf.xp]); // eslint-disable-line

  useEffect(() => { const start = performance.now(); let f = 0; const tick = (t: number) => { const k = Math.min(1, (t - start) / 1300); setShown(Math.round(perf.overall * (1 - (1 - k) ** 3))); if (k < 1) f = requestAnimationFrame(tick); }; f = requestAnimationFrame(tick); return () => cancelAnimationFrame(f); }, [perf.overall]);

  const missing = scenes.filter((s) => !run.done.includes(s.id));
  const verdict = practice ? 'Practice complete' : perf.passed ? 'Mr. Ahmed is ready. So are you.' : !perf.complete ? 'Some scenes are not finished' : perf.uncorrected ? 'A safety error is still uncorrected' : 'Not cleared yet';
  const weak = perf.domains.filter((d) => d.assessed && d.score < level.passingScore);
  return (
    <main className="h-dvh overflow-y-auto bg-[radial-gradient(ellipse_at_20%_0%,#12304d,#081425_50%,#050a14)]">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-10 sm:px-8 lg:grid-cols-[1fr_1.15fr] lg:gap-14">
        <section>
          <p className="text-sm text-cyan">Level {level.number}, {level.title}</p>
          <h1 className="mt-1 text-4xl leading-tight font-semibold" data-testid="verdict" data-passed={passed}>{verdict}</h1>
          <div className="mt-6 flex items-end gap-5"><span data-testid="overall" className={`font-display text-8xl leading-none font-bold tabular-nums ${perf.passed ? 'text-good' : 'text-warn'}`}>{shown}<span className="text-4xl">%</span></span><p className="pb-2 text-sm leading-relaxed text-soft">Passing score {level.passingScore}%<br />{practice ? 'Practice earns no XP' : `${perf.xp} XP earned`}<br />{perf.criticalErrors ? `${perf.criticalErrors} critical ${perf.criticalErrors === 1 ? 'error' : 'errors'}, ${perf.criticalErrors - perf.uncorrected} corrected` : 'No critical errors'}</p></div>
          <ul className="mt-8 grid gap-4">{perf.domains.map((d, i) => <li key={d.id}><div className="flex justify-between text-sm"><span>{d.label}</span><span className="tabular-nums">{d.assessed ? `${d.score}%` : 'Not assessed'}</span></div><div className="relative mt-1.5 h-2 rounded-full bg-line"><motion.div className={`h-full rounded-full ${d.score >= level.passingScore ? 'bg-good' : 'bg-warn'}`} initial={{ width: 0 }} animate={{ width: `${d.score}%` }} transition={{ delay: 0.2 + i * 0.12, duration: 0.9 }} /><span className="absolute -top-1 h-4 w-0.5 bg-text/70" style={{ left: `${level.passingScore}%` }} aria-hidden /></div></li>)}</ul>
          <p className="mt-6 text-sm leading-relaxed text-soft">{weak.length ? <>Revise: <b className="font-semibold text-text">{weak.map((w) => w.label.toLowerCase()).join(', ')}</b>.</> : 'Every area is at or above the passing score.'}</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <button type="button" data-testid="to-map" className="btn btn-primary" onClick={onMap}>{passed ? 'Continue the journey' : 'Back to the map'}</button>
            {!practice && missing.length > 0 && <button type="button" className="btn btn-ghost" onClick={() => onPlay({ levelId: level.id, mode: 'assessed' })}>Finish {missing[0].title}</button>}
            <button type="button" className="btn btn-ghost" onClick={() => { if (!practice) updateLevel(level.id, (l) => ({ ...l, run: emptyRun() })); onPlay({ levelId: level.id, mode: practice ? 'practice' : 'assessed', sceneId: scenes[0].id }); }}><RotateCcw className="size-4" aria-hidden />Replay the level</button>
          </div>
        </section>
        <section className="grid content-start gap-9">
          {passed && <Certificate level={level} score={perf.overall} name={name} />}
          <div><h2 className="text-2xl font-semibold">Mistake review</h2>
            {perf.mistakes.length === 0 ? <p className="mt-2 text-soft">Nothing to correct. Every decision was the recommended one.</p>
              : scenes.map((s) => { const rows = perf.mistakes.filter((m) => m.sceneId === s.id); if (!rows.length) return null; return (
                <div key={s.id} className="mt-5"><div className="flex items-center justify-between gap-3 border-b border-line pb-2"><h3 className="text-lg font-semibold">{s.title}</h3>{!practice && <button type="button" className="min-h-10 shrink-0 px-2 text-sm text-cyan hover:underline" onClick={() => onPlay({ levelId: level.id, mode: 'assessed', sceneId: s.id, single: true })}>Retry this scene</button>}</div>
                  <ul>{rows.map((m) => <li key={m.id} className="border-b border-line/50 py-3 text-sm leading-relaxed last:border-0"><p className="font-medium">{m.topic} {m.critical && <span className="ml-1 rounded bg-bad/20 px-1.5 py-0.5 text-xs text-bad">Critical{m.corrected ? ', corrected' : ''}</span>}</p>{m.note && <p className="mt-1 text-soft">{m.note}</p>}{m.better && <p className="mt-1"><span className="text-good">Recommended: </span>{m.better}</p>}</li>)}</ul></div>); })}
          </div>
          <p className="text-xs leading-relaxed text-soft">{DISCLAIMER} {scenes.some((s) => s.review.status !== 'approved') && 'Medical content is pending review by Dr. Mohamed Alaa.'}</p>
        </section>
      </div>
    </main>
  );
}
