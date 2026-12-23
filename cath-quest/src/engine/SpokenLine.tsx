import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronRight } from 'lucide-react';
import type { CharacterDef, Line } from './types';
import { speakLine } from './voice';
import { progressStore } from '../store/progress';

/** Plays one line. Each word lights up as it is said. */
export function SpokenLine({ line, who, onDone, onSpeaking, compact }: { compact: boolean; line: Line; who?: CharacterDef; onDone: () => void; onSpeaking: (on: boolean) => void }) {
  const { settings } = progressStore.use();
  const [word, setWord] = useState(0);
  const [ended, setEnded] = useState(false);
  const cb = useRef({ onDone, onSpeaking }); cb.current = { onDone, onSpeaking };
  const cancel = useRef<() => void>(() => {});
  const auto = useRef(settings.auto); auto.current = settings.auto;

  useEffect(() => {
    let t: number | undefined;
    setEnded(false); setWord(0); cb.current.onSpeaking(true);
    const stop = speakLine(line.text, who, {
      voice: settings.voice, audio: line.audio, onWord: setWord,
      onEnd: () => { setEnded(true); cb.current.onSpeaking(false); if (auto.current) t = window.setTimeout(() => cb.current.onDone(), 650); },
    });
    cancel.current = () => { stop(); window.clearTimeout(t); };
    return () => { cancel.current(); cb.current.onSpeaking(false); };
  }, [line, who, settings.voice]);

  const next = () => { cancel.current(); cb.current.onDone(); };
  // Never leave the learner with neither sound nor text.
  const show = settings.subtitles || !settings.voice;
  return (
    <motion.button type="button" onClick={next} data-testid="line" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}
      className={`group absolute z-20 mx-auto flex max-w-3xl items-end gap-3 rounded-lg bg-ink/75 px-4 text-left backdrop-blur-md sm:gap-4 sm:px-6 sm:py-4 ${compact ? 'inset-x-2 bottom-2 py-2 lg:inset-x-3 lg:bottom-[5%]' : 'inset-x-3 bottom-[8%] py-3'}`} aria-label={`${who?.name ?? ''}: ${line.text}. Continue`}>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-baseline gap-x-2"><b className="font-display text-base font-semibold text-cyan">{who?.name ?? line.speaker}</b><span className={`text-xs text-soft ${compact ? 'max-lg:hidden' : ''}`}>{who?.role}</span></span>
        {show && <span className={`block sm:text-lg sm:leading-relaxed ${compact ? 'text-[13.5px] leading-snug' : 'text-[15px] leading-relaxed'}`}>{line.text.split(/\s+/).map((w, i) => <span key={i} className={`transition-colors duration-200 ${ended || i <= word ? 'text-text' : 'text-soft/55'}`}>{w} </span>)}</span>}
      </span>
      <ChevronRight className={`mb-1 size-5 shrink-0 text-cyan transition-opacity ${ended ? 'opacity-100' : 'opacity-45 group-hover:opacity-100'}`} aria-hidden />
    </motion.button>
  );
}
