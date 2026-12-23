/** Schematic teaching illustrations. Replace with real, anonymised recordings after expert review. */
export function EcgStrip() {
  const beat = (x: number, y: number) => `L${x} ${y}h12q6 -9 12 0h7l3 5l5 -42l6 50l4 -13h14q10 -17 20 0h9`;
  return <figure className="mb-4"><svg viewBox="0 0 600 170" className="w-full rounded border border-[#e6b3ab] bg-[#fff6f4]" role="img" aria-label="Schematic ECG rhythm strip showing a regular rhythm with a P wave before every QRS complex">
    <g stroke="#f3cdc7" strokeWidth=".7">{[...Array(61)].map((_, i) => <path key={i} d={`M${i * 10} 0V170`} strokeWidth={i % 5 ? 0.6 : 1.3} />)}{[...Array(18)].map((_, i) => <path key={i} d={`M0 ${i * 10}H600`} strokeWidth={i % 5 ? 0.6 : 1.3} />)}</g>
    <path d={`M0 95${[0, 1, 2, 3, 4, 5].map((i) => beat(8 + i * 98, 95)).join('')}`} fill="none" stroke="#1a2430" strokeWidth="2" strokeLinejoin="round" />
    <text x="10" y="20" fontSize="13" fill="#1a2430" fontWeight="600">II</text></svg>
    <figcaption className="mt-1 text-xs text-pen/65">Schematic rhythm strip, for illustration only</figcaption></figure>;
}
export function EchoFan() {
  return <figure className="mb-4"><svg viewBox="0 0 600 220" className="w-full rounded bg-[#05080d]" role="img" aria-label="Schematic apical echocardiogram view with beating ventricles">
    <defs><radialGradient id="ecF" cx=".5" cy="0" r="1"><stop offset="0" stopColor="#c9d4dc" stopOpacity=".6" /><stop offset="1" stopColor="#46545f" stopOpacity=".2" /></radialGradient></defs>
    <path d="M300 8L462 190Q300 236 138 190Z" fill="url(#ecF)" /><g fill="#05080d" stroke="#a9b8c2" strokeWidth="5"><path d="M316 50Q372 74 368 134H308Q304 82 316 50Z"><animateTransform attributeName="transform" type="scale" values="1 1;.985 .95;1 1" dur=".91s" repeatCount="indefinite" /></path><path d="M288 58Q246 82 248 134H296Q300 88 288 58Z" /><path d="M310 144h54q8 42-26 46q-32-2-28-46ZM296 144h-46q-8 38 22 44q28-4 24-44Z" /></g>
    <g fill="#cfe0ea" fontSize="13"><text x="330" y="104">LV</text><text x="262" y="110">RV</text><text x="326" y="172">LA</text><text x="260" y="170">RA</text></g></svg>
    <figcaption className="mt-1 text-xs text-pen/65">Schematic view, for illustration only</figcaption></figure>;
}
