import { useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'framer-motion';
import { contentStore } from './store/content';
import { levelOf, progressStore, type LevelRun } from './store/progress';
import { Episode, type PlayRequest } from './screens/Episode';
import { Instructor } from './screens/Instructor';
import { LevelMap } from './screens/LevelMap';
import { Results } from './screens/Results';
import { Welcome } from './screens/Welcome';

type Screen = { name: 'welcome' } | { name: 'map' } | { name: 'instructor' } | { name: 'episode'; req: PlayRequest } | { name: 'results'; levelId: string; practice?: LevelRun };

export function App() {
  const content = contentStore.use(); const progress = progressStore.use();
  const [screen, go] = useState<Screen>({ name: 'welcome' });
  const [n, setN] = useState(0);
  const nav = (s: Screen) => { setN((x) => x + 1); go(s); };
  const play = (req: PlayRequest) => nav({ name: 'episode', req });
  const find = (id: string) => content.levels.find((l) => l.id === id);
  const map = () => nav({ name: 'map' });

  const view = (() => {
    if (screen.name === 'welcome') return <Welcome started={Object.keys(progress.levels).length > 0} onEnter={map} onInstructor={() => nav({ name: 'instructor' })} />;
    if (screen.name === 'instructor') return <Instructor onBack={map} onPlay={play} />;
    const level = screen.name === 'episode' ? find(screen.req.levelId) : screen.name === 'results' ? find(screen.levelId) : undefined;
    if (screen.name === 'episode' && level?.episode) { const { req } = screen; return <Episode req={req} content={content} level={level} onExit={() => nav({ name: req.mode === 'preview' ? 'instructor' : 'map' })} onFinished={(run) => nav({ name: 'results', levelId: level.id, practice: req.mode === 'practice' ? run : undefined })} />; }
    if (screen.name === 'results' && level?.episode) return <Results level={level} run={screen.practice ?? levelOf(progress, level.id).run} practice={!!screen.practice} onMap={map} onPlay={play} />;
    return <LevelMap content={content} onPlay={play} onResults={(levelId) => nav({ name: 'results', levelId })} onInstructor={() => nav({ name: 'instructor' })} onHome={() => nav({ name: 'welcome' })} />;
  })();

  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence mode="wait"><motion.div key={n} className="h-full" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.35 }}>{view}</motion.div></AnimatePresence>
    </MotionConfig>
  );
}
