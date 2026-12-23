/** Tiny synthesised interface sounds, so no audio files are needed. */
let ctx: AudioContext | undefined;
export type Sfx = 'tap' | 'good' | 'bad' | 'alert' | 'win';
const NOTES: Record<Sfx, [number, number, number][]> = {
  tap: [[620, 0, 0.05]], good: [[523, 0, 0.1], [784, 0.09, 0.16]], bad: [[220, 0, 0.16], [185, 0.12, 0.2]],
  alert: [[880, 0, 0.1], [880, 0.18, 0.1], [880, 0.36, 0.14]], win: [[523, 0, 0.14], [659, 0.12, 0.14], [784, 0.24, 0.14], [1047, 0.36, 0.4]],
};
export function playSfx(name: Sfx, on: boolean) {
  if (!on || typeof AudioContext === 'undefined') return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    for (const [f, at, dur] of NOTES[name]) {
      const osc = ctx.createOscillator(); const g = ctx.createGain(); const t = ctx.currentTime + at;
      osc.type = 'sine'; osc.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g).connect(ctx.destination); osc.start(t); osc.stop(t + dur + 0.03);
    }
  } catch { /* sound is decorative */ }
}
