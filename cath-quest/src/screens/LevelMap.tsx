import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Award, Check, Lock, Play, RotateCcw, Settings2, X } from 'lucide-react';
import type { ContentPack } from '../engine/types';
import { isUnlocked, levelOf, overallProgress, progressStore, resetProgress as resetAll, totalXp } from '../store/progress';
import type { PlayRequest } from './Episode';

/** The journey is drawn as a coronary artery. Contrast fills the vessel as levels are completed. */
const WIDE = { w: 1000, h: 520, pts: [[70, 400], [178, 300], [300, 372], [418, 268], [520, 372], [640, 292], [586, 150], [716, 88], [838, 168], [930, 300]] };
const TALL = { w: 360, h: 1180, pts: [[92, 60], [230, 160], [110, 280], [236, 390], [96, 500], [226, 616], [106, 730], [240, 842], [110, 956], [226, 1080]] };
const BRANCHES_W = 'M178 300Q150 210 190 130M418 268Q400 170 340 100M520 372Q560 450 650 470M716 88Q800 40 880 56M838 168Q900 190 960 170M300 372Q290 440 220 486';

function vessel(pts: number[][]) {
  return pts.reduce((d, [x, y], i) => { if (!i) return `M${x} ${y}`; const [px, py] = pts[i - 1]; const [ax, ay] = pts[i - 2] ?? pts[i - 1]; const [nx, ny] = pts[i + 1] ?? pts[i]; return `${d}C${px + (x - ax) / 6} ${py + (y - ay) / 6} ${x - (nx - px) / 6} ${y - (ny - py) / 6} ${x} ${y}`; }, '');
}
const useWide = () => { const q = '(min-width: 820px)'; const [w, set] = useState(() => matchMedia(q).matches); useEffect(() => { const m = matchMedia(q); const f = () => set(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []); return w; };

export function LevelMap({ content, onPlay, onResults, onInstructor, onHome }: { content: ContentPack; onPlay: (r: PlayRequest) => void; onResults: (levelId: string) => void; onInstructor: () => void; onHome: () => void }) {
  const p = progressStore.use(); const wide = useWide(); const M = wide ? WIDE : TALL;
  const levels = content.levels;
  const frontier = Math.max(0, levels.findIndex((l) => !levelOf(p, l.id).completed));
  const [sel, setSel] = useState<string | null>(null);
  const [confirmReset, setConfirm] = useState(false);
  const level = levels.find((l) => l.id === sel); const li = levels.findIndex((l) => l.id === sel);
  const lp = level && levelOf(p, level.id); const open = level && isUnlocked(p, levels, li);
  const scenes = level?.episode?.scenes ?? []; const doneCount = scenes.filter((s) => lp?.run.done.includes(s.id)).length;
  const progress = overallProgress(p, levels); const fill = levels.every((l) => levelOf(p, l.id).completed) ? 1 : frontier / Math.max(1, levels.length - 1);
  const path = vessel(M.pts);
  useEffect(() => { const f = (e: KeyboardEvent) => { if (e.key === 'Escape') { setSel(null); setConfirm(false); } }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, []);

  return (
    <main className="relative flex h-dvh flex-col overflow-hidden bg-[radial-gradient(ellipse_at_60%_30%,#12304d_0%,#081425_55%,#050a14_100%)]">
      <header className="z-10 flex flex-wrap items-center gap-x-8 gap-y-3 px-5 py-4 sm:px-8">
        <button type="button" onClick={onHome} className="text-left"><span className="block font-display text-2xl leading-none font-bold">CATH QUEST</span><span className="text-xs text-soft">Virtual Cath Lab Academy, By ACRG</span></button>
        <div className="flex flex-1 items-center gap-3 max-sm:order-3 max-sm:basis-full sm:max-w-sm"><div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="Journey progress"><motion.div className="h-full bg-cyan" animate={{ width: `${progress}%` }} /></div><span className="text-sm tabular-nums">{progress}%</span><span className="font-display text-base font-semibold text-warn tabular-nums">{totalXp(p)} XP</span></div>
        <div className="ml-auto flex gap-2"><button type="button" className="icon-btn" aria-label="Reset progress" title="Reset progress" onClick={() => setConfirm(true)}><RotateCcw className="size-4" /></button><button type="button" className="icon-btn" aria-label="Instructor panel" title="Instructor panel" onClick={onInstructor}><Settings2 className="size-4" /></button></div>
      </header>

      <div className="relative min-h-0 flex-1 overflow-y-auto">
        <div className="relative mx-auto" style={wide ? { width: 'min(100%, calc((100dvh - 100px) * 1.92))', aspectRatio: `${M.w}/${M.h}`, maxWidth: 1500 } : { width: 'min(100%, 400px)', aspectRatio: `${M.w}/${M.h}` }}>
          <svg viewBox={`0 0 ${M.w} ${M.h}`} className="absolute inset-0 h-full w-full" aria-hidden>
            {wide && <><path d={BRANCHES_W} fill="none" stroke="#1d3a57" strokeWidth="9" strokeLinecap="round" /><path d={BRANCHES_W} fill="none" stroke="#274d70" strokeWidth="3" strokeLinecap="round" /></>}
            <path d={path} fill="none" stroke="#1b3652" strokeWidth="24" strokeLinecap="round" /><path d={path} fill="none" stroke="#2a5075" strokeWidth="18" strokeLinecap="round" /><path d={path} fill="none" stroke="#0b1a2d" strokeWidth="12" strokeLinecap="round" />
            <motion.path d={path} fill="none" stroke="#3fd5f0" strokeWidth="11" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: Math.max(0.002, fill) }} transition={{ duration: 1.8, ease: 'easeInOut' }} style={{ filter: 'drop-shadow(0 0 8px rgba(63,213,240,.7))' }} />
            {frontier < M.pts.length - 1 && fill < 1 && <path d={vessel(M.pts.slice(0, frontier + 2)).replace(/^.*(?=C)/, `M${M.pts[frontier].join(' ')}`)} fill="none" stroke="#3fd5f0" strokeOpacity=".55" strokeWidth="3" strokeLinecap="round" className="cq-flow" />}
          </svg>
          {levels.map((l, i) => { const pt = M.pts[i]; if (!pt) return null; const x = levelOf(p, l.id); const un = isUnlocked(p, levels, i); const here = i === frontier && un; return (
            <motion.button key={l.id} type="button" data-testid={`level-${l.number}`} onClick={() => setSel(l.id)} initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.12 * i, duration: 0.5 }}
              style={{ left: `${(pt[0] / M.w) * 100}%`, top: `${(pt[1] / M.h) * 100}%`, x: '-50%', y: here ? -36 : -26 }} className="group absolute flex w-36 flex-col items-center text-center" aria-label={`Level ${l.number}, ${l.title}${un ? '' : ', locked'}`}>
              <span className={`grid place-items-center rounded-full border-[3px] font-display font-bold transition-transform group-hover:scale-110 ${here ? 'cq-pulse size-[72px] border-cyan bg-[#0e4458] text-3xl' : 'size-[52px] text-xl'} ${x.completed ? 'border-good bg-[#114436] text-good' : !here && un ? 'border-cyan bg-[#0e3448] text-text' : !un ? 'border-[#31506e] bg-[#0d1c30] text-soft/70' : ''}`}>
                {x.completed ? <Check className="size-6" /> : un ? l.number : <Lock className="size-4" />}
              </span>
              <span className={`mt-1.5 font-display text-sm leading-tight font-semibold [text-shadow:0_1px_5px_#050a14,0_0_10px_#050a14] ${un ? 'text-text' : 'text-soft'}`}>{l.title}</span>
              {x.completed && <span className="text-xs text-good tabular-nums">Best {x.best}%</span>}
            </motion.button>); })}
        </div>
      </div>

      <AnimatePresence>
        {level && lp && <motion.aside key="info" role="dialog" aria-label={level.title} initial={{ x: wide ? 60 : 0, y: wide ? 0 : 60, opacity: 0 }} animate={{ x: 0, y: 0, opacity: 1 }} exit={{ opacity: 0, x: wide ? 60 : 0, y: wide ? 0 : 60 }} transition={{ duration: 0.35 }}
          className="absolute z-30 flex flex-col overflow-hidden border-line bg-panel/97 shadow-2xl backdrop-blur max-md:inset-x-0 max-md:bottom-0 max-md:max-h-[84%] max-md:rounded-t-xl max-md:border-t md:inset-y-0 md:right-0 md:w-[430px] md:border-l">
          <div className="min-h-0 flex-1 overflow-y-auto p-6 sm:p-8">
            <button type="button" className="icon-btn float-right" aria-label="Close" onClick={() => setSel(null)}><X className="size-4" /></button>
            <p className="text-sm text-cyan">Level {level.number}, {level.zone}</p><h2 className="mt-1 text-3xl leading-tight font-semibold">{level.title}</h2><p className="mt-2 text-soft">{level.tagline}</p>
            <h3 className="mt-6 text-base font-semibold">You will learn to</h3><ul className="mt-2 grid list-disc gap-1.5 pl-5 text-sm leading-relaxed text-text/90 marker:text-cyan">{level.objectives.map((o) => <li key={o}>{o}</li>)}</ul>
            {scenes.length > 0 ? <><h3 className="mt-6 text-base font-semibold">{level.episode!.title}</h3><ul className="mt-2 divide-y divide-line/70 border-y border-line/70">{scenes.map((s) => { const d = lp.run.done.includes(s.id); return <li key={s.id} className="flex min-h-12 items-center gap-3 py-1.5 text-sm">{d ? <Check className="size-4 shrink-0 text-good" aria-label="Done" /> : <span className="size-4 shrink-0 rounded-full border border-soft/40" />}<span className="flex-1">{s.title}</span>{d && <button type="button" className="min-h-10 px-2 text-cyan hover:underline" onClick={() => onPlay({ levelId: level.id, mode: 'assessed', sceneId: s.id, single: true })}>Retry</button>}</li>; })}</ul></>
              : <><h3 className="mt-6 text-base font-semibold">Topics</h3><p className="mt-2 text-sm leading-relaxed text-text/85">{level.topics.join(', ')}</p></>}
          </div>
          <div className="grid gap-2.5 border-t border-line p-5 sm:px-8">
            {!open ? <p className="flex items-center gap-2 text-sm text-soft"><Lock className="size-4" aria-hidden />Complete {levels[li - 1].title} to unlock this level.</p>
              : !level.episode ? <p className="text-sm text-soft">You have unlocked this level. Its episode is still in production.</p>
              : <>
                <button type="button" data-testid="play" autoFocus className="btn btn-primary min-h-12" onClick={() => { if (doneCount === scenes.length) onResults(level.id); else onPlay({ levelId: level.id, mode: 'assessed' }); }}>{doneCount === scenes.length ? <><Award className="size-5" aria-hidden />View performance</> : <><Play className="size-5" aria-hidden />{doneCount ? `Resume (${doneCount} of ${scenes.length} scenes done)` : 'Start the episode'}</>}</button>
                <button type="button" className="btn btn-ghost" onClick={() => onPlay({ levelId: level.id, mode: 'practice', sceneId: scenes[0].id })}>Practice without scoring</button>
                <p className="text-center text-xs text-soft">Passing score {level.passingScore}%. {scenes.every((s) => s.review.status === 'approved') ? 'Content approved by expert review.' : 'Medical content pending expert review.'}</p></>}
          </div>
        </motion.aside>}
        {confirmReset && <motion.div key="reset" className="absolute inset-0 z-40 grid place-items-center bg-ink/80 p-5" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}><div role="alertdialog" aria-label="Reset progress" className="w-full max-w-sm rounded-xl border border-line bg-panel p-6"><h2 className="text-2xl font-semibold">Reset your progress?</h2><p className="mt-2 text-sm text-soft">Scores, XP, answers and unlocked levels on this device will be deleted. This cannot be undone.</p><div className="mt-6 flex justify-end gap-3"><button type="button" autoFocus className="btn btn-ghost" onClick={() => setConfirm(false)}>Keep it</button><button type="button" className="btn btn-danger" onClick={() => { resetAll(); setConfirm(false); setSel(null); }}>Reset progress</button></div></div></motion.div>}
      </AnimatePresence>
    </main>
  );
}
