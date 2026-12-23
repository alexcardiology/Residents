import { useState } from 'react';

const ITEMS = [
  { id: 'sheath', name: 'Introducer sheath', use: 'Keeps access to the artery open and lets catheters be exchanged.', spec: 'Sized in French. The number describes the inner diameter.', art: 'M10 40h70M80 30v20h16v-20ZM96 40h20M88 50v18' },
  { id: 'diag', name: 'Diagnostic catheter', use: 'Preshaped tube used to inject contrast at the coronary ostium.', spec: 'Sized in French by outer diameter. The shape is chosen for the vessel and anatomy.', art: 'M10 24h84q22 0 18 20q-6 20-24 10' },
  { id: 'guide', name: 'Guiding catheter', use: 'Supports and delivers wires, balloons and stents during PCI.', spec: 'Larger inner lumen and more support than a diagnostic catheter.', art: 'M10 24h80q28 0 24 24q-6 18-26 8M10 32h78q18 0 16 14' },
  { id: 'wire', name: 'Guidewire', use: 'Leads catheters through the vessels, or crosses a lesion in PCI.', spec: 'Described by diameter, length, tip shape and support.', art: 'M10 54h70q30 0 30-22q0-12-12-10q-8 4-2 12' },
  { id: 'balloon', name: 'Balloon catheter', use: 'Expands inside a narrowing.', spec: 'Described by inflated diameter and length.', art: 'M6 40h26q6-14 20-14h32q14 0 20 14q-6 14-20 14h-32q-14 0-20-14M104 40h14' },
  { id: 'stent', name: 'Coronary stent', use: 'Metal scaffold that holds a treated segment open.', spec: 'Described by expanded diameter and length.', art: 'M14 24l12 32l12-32l12 32l12-32l12 32l12-32l12 32l12-32M14 24h96M14 56h96' },
];
export function EquipmentExplorer() {
  const [id, setId] = useState('sheath'); const [tray, setTray] = useState<string[]>([]); const it = ITEMS.find((x) => x.id === id)!;
  const add = (x: string) => setTray((t) => (t.includes(x) ? t : [...t, x]));
  return (
    <div className="grid gap-5 md:grid-cols-[1.3fr_1fr]">
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">{ITEMS.map((x) => <li key={x.id}><button type="button" draggable onDragStart={(e) => e.dataTransfer.setData('text', x.id)} aria-pressed={x.id === id} onClick={() => setId(x.id)} className={`w-full rounded-lg border bg-gradient-to-b from-[#3b536b] to-[#1a2c40] p-3 text-sm ${x.id === id ? 'border-cyan' : 'border-line hover:border-cyan/60'}`}><svg viewBox="0 0 124 78" className="w-full" aria-hidden><path d={x.art} fill="none" stroke="#dff3fb" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" /></svg>{x.name}</button></li>)}</ul>
      <div><h4 className="text-xl font-semibold">{it.name}</h4><p className="mt-1 text-sm">{it.use}</p><p className="mt-2 text-sm text-soft">{it.spec}</p><button type="button" className="btn btn-ghost mt-4" onClick={() => add(id)}>Place on the tray</button>
        <div onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); const d = e.dataTransfer.getData('text'); if (ITEMS.some((x) => x.id === d)) add(d); }} className="mt-4 min-h-20 rounded-lg border-2 border-dashed border-soft/40 p-3 text-sm">{tray.length ? <ul className="flex flex-wrap gap-2">{tray.map((t) => <li key={t}><button type="button" className="min-h-10 rounded bg-raise px-3" aria-label={`Remove ${ITEMS.find((x) => x.id === t)!.name}`} onClick={() => setTray(tray.filter((q) => q !== t))}>{ITEMS.find((x) => x.id === t)!.name} ×</button></li>)}</ul> : <span className="text-soft">Sterile tray: drag a device here</span>}</div></div>
    </div>);
}
