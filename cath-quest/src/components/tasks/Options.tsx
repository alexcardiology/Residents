import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Lightbulb, RotateCcw } from 'lucide-react';
import { Feedback, TONE_TEXT, toneOf } from '../ui/Panel';

export interface Opt { id: string; text: string; score: number; critical?: boolean; feedback: string }

const shuffle = <T,>(xs: T[]) => { const a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/** Shared decision control: critical errors must be corrected here before the learner can go on. */
export function Options<T extends Opt>({ options, hint, practice, onPick, onContinue, continueLabel = 'Continue' }: {
  options: T[]; hint: string; practice: boolean; onPick: (o: T, first: boolean, hinted: boolean) => void; onContinue: (o: T) => void; continueLabel?: string;
}) {
  const [order] = useState(() => shuffle(options));
  const [tried, setTried] = useState<string[]>([]);
  const [picked, setPicked] = useState<T | null>(null);
  const [hint1, setHint] = useState(false);
  const result = useRef<HTMLDivElement>(null);
  // On small screens the feedback would otherwise open below the fold.
  useEffect(() => { if (picked) result.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [picked]);
  const pick = (o: T) => { setPicked(o); setTried((t) => [...t, o.id]); onPick(o, tried.length === 0, hint1); };
  const mustRetry = !!picked?.critical;
  const canRetry = !!picked && (mustRetry || (practice && picked.score < 1));
  return (
    <div>
      <ul className="grid gap-2.5">
        {order.map((o, i) => {
          const chosen = picked?.id === o.id;
          return (
            <motion.li key={o.id} initial={{ opacity: 0, x: 18 }} animate={{ opacity: picked && !chosen ? 0.35 : 1, x: 0 }} transition={{ delay: picked ? 0 : 0.08 * i }}>
              <button type="button" data-testid="option" data-score={o.score} disabled={!!picked || tried.includes(o.id)} onClick={() => pick(o)}
                className={`w-full rounded-lg border px-4 py-3 text-left text-[15px] leading-relaxed transition-colors ${chosen ? (toneOf(o.score, o.critical) === 'good' ? 'border-good bg-good/10' : toneOf(o.score, o.critical) === 'warn' ? 'border-warn bg-warn/10' : 'border-bad bg-bad/10') : tried.includes(o.id) ? 'border-line line-through opacity-50' : 'border-line bg-raise/50 enabled:hover:border-cyan enabled:hover:bg-raise'}`}>
                {o.text}
              </button>
            </motion.li>);
        })}
      </ul>
      <div ref={result} className="mt-4 grid gap-3 pb-1">
        {!picked && (hint1 ? <Feedback tone="warn" title="Dr. Hassan">{hint}</Feedback>
          : <button type="button" className="inline-flex min-h-11 items-center gap-2 justify-self-start text-sm text-soft hover:text-cyan" onClick={() => setHint(true)}><Lightbulb className="size-4" aria-hidden />Ask Dr. Hassan for a hint{!practice && tried.length === 0 && ' (reduces the score for this decision)'}</button>)}
        {picked && <Feedback tone={toneOf(picked.score, picked.critical)} title={TONE_TEXT(picked.score, picked.critical)}>{picked.feedback}</Feedback>}
        {picked && <div className="flex flex-wrap gap-3">
          {canRetry && <button type="button" data-testid="retry" className={`btn ${mustRetry ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setPicked(null)}><RotateCcw className="size-4" aria-hidden />Choose again</button>}
          {!mustRetry && <button type="button" data-testid="continue" className="btn btn-primary" onClick={() => onContinue(picked)}>{continueLabel}</button>}
        </div>}
      </div>
    </div>
  );
}
/** Hints cost a quarter of the points. */
export const HINT_FACTOR = 0.75;
