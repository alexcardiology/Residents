import type { ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Background } from '../components/art/Backgrounds';
import { Character } from '../components/art/Character';
import { Gurney } from '../components/art/Props';
import type { CameraState, Emotion } from './types';
import type { StageState } from './stage';

const EASE = [0.33, 0, 0.2, 1] as const;
/** The backdrop always covers the stage at 16:9. On narrow screens the camera pans across what is cropped. */
const COVER = { width: 'max(100cqw, 177.78cqh)', height: 'max(100cqh, 56.25cqw)' };

export function Stage({ stage, speaker, emotion, camera, overlay, children, cinematic }: {
  stage: StageState; speaker?: string; emotion?: Emotion; camera?: CameraState; overlay?: ReactNode; children?: ReactNode; cinematic: boolean;
}) {
  const cam = camera ?? stage.camera;
  const move = { duration: cam.duration ?? 1.6, ease: EASE };
  const bgZoom = 1 + (cam.zoom - 1) * 0.6;
  const actors = Object.entries(stage.actors);
  return (
    <div className="stage relative h-full w-full overflow-hidden bg-ink">
      <AnimatePresence>
        <motion.div key={stage.background} className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.9 }}>
          <motion.div className="absolute" style={COVER} initial={false}
            animate={{ left: `${cam.x}%`, top: `${cam.y}%`, x: `${-cam.x}%`, y: `${-cam.y}%`, scale: bgZoom, originX: cam.x / 100, originY: cam.y / 100 }} transition={move}>
            <Background id={stage.background} />
            {overlay}
          </motion.div>
        </motion.div>
      </AnimatePresence>
      <motion.div className="pointer-events-none absolute inset-0" initial={false} animate={{ scale: camera ? 1 : cam.zoom, originX: cam.x / 100, originY: cam.y / 100 }} transition={move}>
        <AnimatePresence>
          {stage.props.gurney && (
            <motion.div key="gurney" className="absolute bottom-[4%] left-1/2 aspect-[900/560] w-[min(94cqw,118cqh)]" initial={{ x: '-110%', opacity: 0 }} animate={{ x: '-50%', opacity: 1 }} exit={{ opacity: 0, x: '10%' }} transition={{ duration: 2.6, ease: 'easeOut' }}>
              <Gurney speaker={speaker} emotion={emotion} />
            </motion.div>)}
          {actors.map(([id, a]) => {
            const quiet = actors.length > 1 && !!speaker && speaker !== id && !!stage.actors[speaker];
            return (
              <motion.div key={id} className="absolute bottom-[-3%] aspect-[400/560]" style={{ height: `calc(min(84cqh, 128cqw) * ${a.scale ?? 1})`, zIndex: speaker === id ? 2 : 1 }}
                initial={{ opacity: 0, left: `${a.x}%`, x: '-50%', y: 36 }} animate={{ opacity: camera ? 0 : 1, left: `${a.x}%`, x: '-50%', y: 0, scale: quiet ? 0.965 : 1, filter: quiet ? 'brightness(.62)' : 'brightness(1)' }}
                exit={{ opacity: 0, y: 24 }} transition={{ duration: 0.75, ease: EASE }}>
                <Character id={id} emotion={a.emotion} pose={a.pose} outfit={a.outfit} speaking={speaker === id} className="h-full w-full object-contain" />
              </motion.div>);
          })}
        </AnimatePresence>
      </motion.div>
      <div className="vignette pointer-events-none absolute inset-0" />
      {(['top', 'bottom'] as const).map((side) => (
        <motion.div key={side} className={`pointer-events-none absolute inset-x-0 bg-black ${side === 'top' ? 'top-0' : 'bottom-0'}`} initial={false} animate={{ height: cinematic ? '6.5%' : '0%' }} transition={{ duration: 0.8, ease: EASE }} />))}
      {children}
    </div>
  );
}
