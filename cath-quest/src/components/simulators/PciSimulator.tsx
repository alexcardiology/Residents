import { useState } from 'react';

const STEPS = [['Cross the lesion with the wire', 'The guidewire passes the narrowing and rests in the distal vessel.'], ['Position the balloon', 'The balloon follows the wire until it lies across the lesion.'], ['Inflate the balloon', 'The balloon expands and opens the narrowed segment.'], ['Position the stent', 'The mounted stent is moved into place across the lesion.'], ['Deploy the stent', 'The stent is expanded against the vessel wall.'], ['Remove the devices', 'Balloon and wire are withdrawn, and the result is assessed.']];

export function PciSimulator() {
  const [s, setS] = useState(0);
  const open = s >= 5 ? 0 : s >= 3 ? 16 : 40; const ease = { transition: 'all 1s cubic-bezier(.3,0,.2,1)' };
  const wall = (y: number, k: number) => `M0 ${y}H270C320 ${y} 320 ${y + k * open} 360 ${y + k * open}S400 ${y} 450 ${y}H720`;
  const balloon = s === 2 || s === 3; const stent = s >= 4; const big = s === 3 ? 34 : s === 5 ? 42 : 8;
  return (
    <div><svg viewBox="0 0 720 220" className="w-full rounded-lg border border-line bg-[#0b1626]" role="img" aria-label={`Schematic artery. ${s ? STEPS[s - 1][1] : 'A narrowing blocks part of the vessel.'}`}>
      <path d="M0 46H720V174H0Z" fill="#7c1f2b" /><path d="M0 110H720" stroke="#f0888f" strokeWidth={104 - open * 1.3} opacity=".3" className="cq-flow" style={{ strokeDasharray: '14 40' }} />
      <path d={`${wall(60, 1)}V30H0Z`} fill="#d99a7a" style={ease} /><path d={`${wall(160, -1)}V190H0Z`} fill="#d99a7a" style={ease} /><path d={`M270 60C320 60 320 ${60 + open} 360 ${60 + open}S400 60 450 60ZM270 160C320 160 320 ${160 - open} 360 ${160 - open}S400 160 450 160Z`} fill="#f2d58a" style={ease} />
      <path d="M-20 110H700q14 0 12-10" stroke="#e8f1f8" strokeWidth="3" fill="none" pathLength={1} strokeDasharray="1" strokeDashoffset={s >= 1 && s < 6 ? 0 : 1} style={ease} />
      {(balloon || s === 4 || s === 5) && <rect x="280" y={110 - big} width="160" height={big * 2} rx={Math.min(30, big)} fill="#7fd6ee" opacity=".55" style={ease} />}
      {stent && <g style={{ ...ease, transformOrigin: '360px 110px', transform: `scaleY(${s >= 5 ? 1 : 0.24})` }} stroke="#e8f1f8" strokeWidth="2.6" fill="none">{[0, 1, 2, 3, 4, 5, 6].map((i) => <path key={i} d={`M${286 + i * 22} 64l11 15l-11 15l11 16l-11 16l11 15l-11 15M${308 + i * 22} 64l-11 15l11 15l-11 16l11 16l-11 15l11 15`} />)}</g>}
    </svg>
      <p className="mt-3 min-h-6 text-sm text-soft">{s ? STEPS[s - 1][1] : 'A narrowing limits flow through this schematic vessel.'}</p>
      <div className="mt-3 flex gap-3"><button type="button" className="btn btn-primary" onClick={() => setS(s >= 6 ? 0 : s + 1)}>{s >= 6 ? 'Start again' : STEPS[s][0]}</button>{s > 0 && s < 6 && <button type="button" className="btn btn-ghost" onClick={() => setS(s - 1)}>Step back</button>}</div></div>);
}
