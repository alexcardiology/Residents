import type { ReactNode } from 'react';
import { motion } from 'framer-motion';

/** Side panel on desktop, bottom sheet on phones. The patient always stays in view beside it. */
export function Panel({ title, brief, size = 'md', children, footer }: { title: string; brief?: string; size?: 'md' | 'lg'; children: ReactNode; footer?: ReactNode }) {
  return (
    <motion.section aria-label={title} initial={{ opacity: 0, y: 28 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className={`z-30 flex min-h-0 shrink-0 flex-col border-line bg-panel max-lg:rounded-t-xl max-lg:border-t lg:h-full lg:border-l ${size === 'lg' ? 'h-[65%] lg:w-[min(58%,860px)]' : 'max-h-[64%] lg:max-h-none lg:w-[min(42%,500px)]'}`}>
      <header className="shrink-0 px-5 pt-4 pb-3 lg:px-7 lg:pt-20">
        <h2 className="text-xl font-semibold sm:text-2xl">{title}</h2>
        {brief && <p className="mt-1.5 max-w-prose text-sm leading-relaxed text-soft">{brief}</p>}
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5 lg:px-7" data-scroll>{children}</div>
      {footer && <footer className="flex shrink-0 flex-wrap items-center justify-end gap-3 border-t border-line px-5 py-3 lg:px-7 lg:py-4">{footer}</footer>}
    </motion.section>
  );
}

export type Tone = 'good' | 'warn' | 'bad';
const TONES: Record<Tone, string> = { good: 'border-good/50 bg-good/10', warn: 'border-warn/50 bg-warn/10', bad: 'border-bad/60 bg-bad/10' };
const LABEL: Record<Tone, string> = { good: 'text-good', warn: 'text-warn', bad: 'text-bad' };
export const toneOf = (score: number, critical?: boolean): Tone => (critical || score <= 0 ? 'bad' : score >= 1 ? 'good' : 'warn');
export const TONE_TEXT = (score: number, critical?: boolean) => (critical ? 'Safety error: this must be corrected' : score >= 1 ? 'Strong decision' : score >= 0.5 ? 'Reasonable, but incomplete' : 'Think this through again');

export function Feedback({ tone, title, children }: { tone: Tone; title: string; children: ReactNode }) {
  return (
    <motion.div role="status" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={`rounded-lg border p-4 ${TONES[tone]}`}>
      <p className={`font-display text-base font-semibold ${LABEL[tone]}`}>{title}</p>
      <div className="mt-1 text-sm leading-relaxed text-text/90">{children}</div>
    </motion.div>
  );
}
