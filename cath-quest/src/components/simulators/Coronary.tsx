import { useState } from 'react';
import { angleLabel, project, smooth, VESSELS } from './coronary';

const PRESETS: [string, number, number][] = [['LAO', 40, 0], ['RAO', -30, 0], ['RAO cranial', -30, 30], ['RAO caudal', -30, -25], ['LAO cranial', 40, 25], ['LAO caudal', 45, -30]];

export function AngioView({ lao, cran, selected, onSelect, zoom = 1, xray = false }: { lao: number; cran: number; selected?: string; onSelect?: (id: string) => void; zoom?: number; xray?: boolean }) {
  const map = (id: string) => smooth(VESSELS.find((v) => v.id === id)!.pts.map((p) => { const [x, y] = project(p, lao, cran); return [200 + (x - 0.15) * 170, 165 - y * 170] as [number, number]; }));
  return (
    <svg viewBox="0 0 400 330" className={`w-full rounded-lg border border-line ${xray ? 'bg-[radial-gradient(circle,#c4ced3,#75848d)]' : 'bg-[radial-gradient(circle,#14304a,#060d19)]'}`} role={onSelect ? 'group' : 'img'} aria-label={`Schematic coronary tree, ${angleLabel(lao, cran)}`}>
      <g transform={`translate(200 165) scale(${zoom}) translate(-200 -165)`} fill="none" strokeLinecap="round" strokeLinejoin="round">
        {VESSELS.map((v) => { const d = map(v.id); const on = selected === v.id; return <g key={v.id} onClick={() => onSelect?.(v.id)} style={{ cursor: onSelect ? 'pointer' : undefined }}><path d={d} stroke="transparent" strokeWidth="26" /><path d={d} stroke={on ? '#f6b85c' : xray ? '#222b32' : '#b83a48'} strokeWidth={v.width} opacity={xray ? 0.86 : 1} />{!xray && <path d={d} stroke={on ? '#ffe0ab' : '#f08d92'} strokeWidth={v.width / 3} opacity=".8" />}</g>; })}
      </g>
    </svg>);
}

export function CArmSimulator() {
  const [lao, setLao] = useState(0); const [cran, setCran] = useState(0);
  return (
    <div className="grid gap-5 md:grid-cols-2">
      <div>
        <svg viewBox="0 0 400 330" className="w-full rounded-lg border border-line bg-[linear-gradient(#0f2136,#060d19)]" role="img" aria-label={`C-arm at ${angleLabel(lao, cran)}`}>
          <path d="M70 178h260" stroke="#5fa7bf" strokeWidth="10" strokeLinecap="round" /><ellipse cx="200" cy="154" rx="62" ry="22" fill="#c98f68" /><path d="M182 292h36v24h-36Z" fill="#6d8699" />
          <g transform={`rotate(${lao} 200 160)`} style={{ transition: 'transform .25s' }}><path d="M200 40A120 120 0 0 0 200 280" fill="none" stroke="#dbe8f0" strokeWidth="18" /><g transform={`translate(0 ${-Math.abs(cran) * 0.12}) skewX(${cran * 0.35})`}><rect x="160" y="26" width="80" height="34" rx="6" fill="#eef5f9" /></g><rect x="172" y="262" width="56" height="34" rx="8" fill="#eef5f9" /><path d="M200 262L166 60h68Z" fill="#3fd5f0" opacity=".16" /></g>
          <text x="16" y="30" fill="#9db2c7" fontSize="13">Seen from the patient&#8217;s feet</text>
        </svg>
        {([['RAO to LAO', lao, setLao, 60], ['Caudal to cranial', cran, setCran, 45]] as const).map(([l, v, set, max]) => <label key={l} className="mt-4 block text-sm"><span className="flex justify-between"><span>{l}</span><span className="tabular-nums text-cyan">{v}°</span></span><input type="range" min={-max} max={max} step={5} value={v} onChange={(e) => set(Number(e.target.value))} className="mt-2 w-full accent-cyan" /></label>)}
      </div>
      <div><AngioView lao={lao} cran={cran} xray /><p className="mt-2 font-display text-lg font-semibold">{angleLabel(lao, cran)}</p><div className="mt-2 flex flex-wrap gap-2">{PRESETS.map(([n, a, c]) => <button key={n} type="button" className="min-h-10 rounded-md border border-line px-3 text-sm hover:border-cyan" onClick={() => { setLao(a); setCran(c); }}>{n}</button>)}</div></div>
    </div>);
}

export function CoronaryExplorer() {
  const [id, setId] = useState('lad'); const [lao, setLao] = useState(-10); const [zoom, setZoom] = useState(1); const v = VESSELS.find((x) => x.id === id)!;
  return (
    <div className="grid gap-5 md:grid-cols-[1.2fr_1fr]"><AngioView lao={lao} cran={0} zoom={zoom} selected={id} onSelect={setId} />
      <div><div className="flex flex-wrap gap-2">{VESSELS.map((x) => <button key={x.id} type="button" aria-pressed={x.id === id} onClick={() => setId(x.id)} className={`min-h-10 rounded-md border px-3 text-sm ${x.id === id ? 'border-warn text-warn' : 'border-line hover:border-cyan'}`}>{x.name}</button>)}</div><h4 className="mt-4 text-xl font-semibold">{v.name}</h4><p className="mt-1 text-sm text-soft">{v.note}</p>
        <label className="mt-4 block text-sm">Rotate<input type="range" min={-90} max={90} value={lao} onChange={(e) => setLao(Number(e.target.value))} className="mt-1 w-full accent-cyan" /></label><label className="mt-3 block text-sm">Zoom<input type="range" min={1} max={2.4} step={0.1} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="mt-1 w-full accent-cyan" /></label></div></div>);
}
