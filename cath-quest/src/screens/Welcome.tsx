import { motion } from 'framer-motion';
import { Settings2 } from 'lucide-react';
import { Background } from '../components/art/Backgrounds';
import { DISCLAIMER } from '../content';

export function Welcome({ started, onEnter, onInstructor }: { started: boolean; onEnter: () => void; onInstructor: () => void }) {
  const up = (d: number) => ({ initial: { opacity: 0, y: 26 }, animate: { opacity: 1, y: 0 }, transition: { delay: d, duration: 1, ease: [0.22, 1, 0.36, 1] as const } });
  return (
    <main className="stage relative h-dvh w-full overflow-hidden bg-ink">
      <motion.div className="absolute left-1/2 top-1/2" style={{ width: 'max(100cqw,177.78cqh)', height: 'max(100cqh,56.25cqw)' }} initial={{ x: '-50%', y: '-50%', scale: 1.28 }} animate={{ x: '-50%', y: '-50%', scale: 1.06 }} transition={{ duration: 9, ease: 'easeOut' }}><Background id="cathlab" /></motion.div>
      <div className="absolute inset-0 bg-[linear-gradient(to_top,#050a14_12%,rgba(5,10,20,.55)_55%,rgba(5,10,20,.35))]" />
      <button type="button" onClick={onInstructor} className="absolute top-4 right-4 z-10 inline-flex min-h-11 items-center gap-2 rounded-md bg-ink/70 px-3 text-sm text-text hover:text-cyan"><Settings2 className="size-4" aria-hidden />Instructor panel</button>
      <div className="absolute inset-x-0 bottom-0 z-10 px-6 pb-8 sm:px-14 sm:pb-12">
        <motion.svg viewBox="0 0 900 90" className="mb-1 h-14 w-full max-w-3xl sm:h-20" preserveAspectRatio="xMinYMid meet" aria-hidden {...up(0.3)}><motion.path d="M0 50H210q12-20 26 0h16l8 9l12-52l14 70l9-27h30q22-32 44 0H900" fill="none" stroke="#3fd5f0" strokeWidth="4" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.5, duration: 2.6, ease: 'easeInOut' }} /></motion.svg>
        <motion.h1 {...up(1)} className="font-display text-[clamp(3.4rem,13vw,9.5rem)] leading-[.86] font-bold tracking-[-.02em]">CATH QUEST</motion.h1>
        <motion.p {...up(1.3)} className="mt-4 font-display text-xl text-text/90 sm:text-3xl">Virtual Cath Lab Academy <span className="text-soft">By ACRG</span></motion.p>
        <motion.p {...up(1.5)} className="mt-3 max-w-xl text-base text-soft sm:text-lg">From your first patient to your first PCI.</motion.p>
        <motion.div {...up(1.7)} className="mt-7 flex flex-wrap items-center gap-x-8 gap-y-5">
          <button type="button" data-testid="enter" onClick={onEnter} className="btn btn-primary min-h-14 px-9 text-lg">{started ? 'Return to the hospital' : 'Enter the hospital'}</button>
          <p className="max-w-md text-xs leading-relaxed text-soft">Alexandria Cardiology Research Group. {DISCLAIMER} Medical content is pending expert review.</p>
        </motion.div>
      </div>
    </main>
  );
}
