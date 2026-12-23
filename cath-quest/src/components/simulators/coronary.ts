/**
 * Schematic coronary tree in a simple 3D space: x = patient's left, y = head, z = anterior.
 * A teaching sketch, not derived from imaging. Pending expert review.
 */
export type P3 = [number, number, number];
export interface Vessel { id: string; name: string; note: string; width: number; pts: P3[] }
export const VESSELS: Vessel[] = [
  { id: 'lm', name: 'Left main', note: 'Short trunk from the left sinus, dividing into the LAD and circumflex.', width: 12, pts: [[0.08, 0.6, 0.1], [0.2, 0.62, 0.13], [0.3, 0.6, 0.15]] },
  { id: 'lad', name: 'Left anterior descending', note: 'Runs in the anterior interventricular groove towards the apex.', width: 9, pts: [[0.3, 0.6, 0.15], [0.4, 0.5, 0.4], [0.45, 0.2, 0.6], [0.55, -0.2, 0.7], [0.7, -0.6, 0.6]] },
  { id: 'dg', name: 'Diagonal branch', note: 'Arises from the LAD and supplies the anterolateral wall.', width: 5, pts: [[0.42, 0.42, 0.46], [0.66, 0.18, 0.5], [0.84, -0.15, 0.45]] },
  { id: 'cx', name: 'Left circumflex', note: 'Runs in the left atrioventricular groove.', width: 8, pts: [[0.3, 0.6, 0.15], [0.52, 0.48, -0.05], [0.62, 0.2, -0.28], [0.5, -0.15, -0.5]] },
  { id: 'om', name: 'Obtuse marginal', note: 'Arises from the circumflex and supplies the lateral wall.', width: 5, pts: [[0.59, 0.33, -0.18], [0.84, 0, -0.16], [0.9, -0.35, 0]] },
  { id: 'rca', name: 'Right coronary artery', note: 'Runs in the right atrioventricular groove towards the crux.', width: 9, pts: [[-0.05, 0.5, 0.25], [-0.35, 0.42, 0.45], [-0.5, 0.05, 0.4], [-0.4, -0.35, 0.1], [-0.05, -0.5, -0.25]] },
  { id: 'pda', name: 'Posterior descending', note: 'Arises from the RCA in most people; dominance varies.', width: 5, pts: [[-0.05, -0.5, -0.25], [0.2, -0.6, 0], [0.45, -0.68, 0.2]] },
];
/** Projects onto the detector. LAO and cranial are positive. LAO moves the detector to the patient's left. */
export function project([x, y, z]: P3, lao: number, cran: number): [number, number] {
  const a = (lao * Math.PI) / 180; const c = (cran * Math.PI) / 180;
  return [x * Math.cos(a) - z * Math.sin(a), y * Math.cos(c) - (x * Math.sin(a) + z * Math.cos(a)) * Math.sin(c)];
}
export function smooth(p: [number, number][]) {
  return p.reduce((d, [x, y], i) => { if (!i) return `M${x} ${y}`; const [px, py] = p[i - 1]; const [ax, ay] = p[i - 2] ?? p[i - 1]; const [nx, ny] = p[i + 1] ?? p[i]; return `${d}C${px + (x - ax) / 6} ${py + (y - ay) / 6} ${x - (nx - px) / 6} ${y - (ny - py) / 6} ${x} ${y}`; }, '');
}
export const angleLabel = (lao: number, cran: number) => [lao ? `${lao > 0 ? 'LAO' : 'RAO'} ${Math.abs(lao)}\u00b0` : 'AP', cran ? `${cran > 0 ? 'Cranial' : 'Caudal'} ${Math.abs(cran)}\u00b0` : ''].filter(Boolean).join(', ');
