import { useEffect, useRef } from 'react';

export interface Vitals { hr: number; sys: number; dia: number; spo2: number; status: 'stable' | 'watch' | 'critical' }
const g = (x: number, m: number, s: number, a: number) => a * Math.exp(-((x - m) ** 2) / (2 * s * s));
/** Schematic waveforms by phase of the cardiac cycle (0 to 1). */
const WAVES = {
  ecg: (p: number) => g(p, 0.16, 0.025, 0.14) - g(p, 0.265, 0.008, 0.14) + g(p, 0.285, 0.009, 1) - g(p, 0.308, 0.01, 0.24) + g(p, 0.52, 0.045, 0.26),
  art: (p: number) => { const q = (p + 0.6) % 1; return q < 0.12 ? Math.sin((q / 0.12) * Math.PI / 2) * 0.9 : 0.9 * Math.exp(-(q - 0.12) * 2.2) + g(q, 0.42, 0.03, 0.1); },
  pleth: (p: number) => { const q = (p + 0.5) % 1; return 0.85 * Math.sin(Math.min(1, q / 0.2) * Math.PI / 2) * Math.exp(-Math.max(0, q - 0.2) * 2.6) + g(q, 0.5, 0.05, 0.09); },
};
const ROWS = [['ecg', '#48e0a4'], ['art', '#ff7a86'], ['pleth', '#3fd5f0']] as const;

export function CathLabMonitor({ vitals }: { vitals: Vitals }) {
  const ref = useRef<HTMLCanvasElement>(null); const v = useRef(vitals); v.current = vitals;
  useEffect(() => {
    const c = ref.current!; const x = c.getContext('2d')!; let f = 0; let last = performance.now(); let head = 0; let phase = 0; let prev: number[] = [];
    x.fillStyle = '#040a12'; x.fillRect(0, 0, c.width, c.height);
    const draw = (t: number) => {
      const dt = Math.min(0.05, (t - last) / 1000); last = t;
      for (let i = 0; i < 4; i++) {
        phase = (phase + (dt / 4) * (v.current.hr / 60)) % 1; const nx = head + (dt / 4) * 150;
        x.fillStyle = '#040a12'; x.fillRect(nx, 0, 16, c.height);
        const ys = ROWS.map(([k], r) => { const h = c.height / 3; return h * (r + 0.84) - WAVES[k](phase) * h * 0.66; });
        if (prev.length) ROWS.forEach(([, col], r) => { x.strokeStyle = col; x.lineWidth = 2.4; x.lineCap = 'round'; x.beginPath(); x.moveTo(head, prev[r]); x.lineTo(nx, ys[r]); x.stroke(); });
        prev = ys; head = nx; if (head > c.width) { head = 0; prev = []; }
      }
      f = requestAnimationFrame(draw);
    };
    f = requestAnimationFrame(draw); return () => cancelAnimationFrame(f);
  }, []);
  const ring = vitals.status === 'critical' ? 'border-bad' : vitals.status === 'watch' ? 'border-warn' : 'border-line';
  return (
    <div className={`grid grid-cols-[1fr_auto] overflow-hidden rounded-lg border-2 bg-[#040a12] ${ring}`}>
      <canvas ref={ref} width={720} height={330} className="h-full w-full" role="img" aria-label="Schematic ECG, arterial pressure and pulse oximetry waveforms" />
      <dl className="grid content-around gap-2 px-4 py-3 text-right font-display font-bold tabular-nums"><div className="text-[#48e0a4]"><dt className="text-xs font-normal">Heart rate</dt><dd className="text-4xl">{vitals.hr}</dd></div><div className="text-[#ff7a86]"><dt className="text-xs font-normal">Blood pressure</dt><dd className="text-3xl">{vitals.sys}/{vitals.dia}</dd></div><div className="text-cyan"><dt className="text-xs font-normal">SpO₂</dt><dd className="text-4xl">{vitals.spo2}</dd></div></dl>
    </div>
  );
}
