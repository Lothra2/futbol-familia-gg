import { WORLDS, type WorldId } from '../view/worlds';
import { drawFan, makeFans, poseOf, ROW_H, SEAT, type FanKind } from '../view/stadium/fans';
import { LADOS, azar, caja, css, mezcla, poligono, velo, type C } from './lienzo';

/** The stand seen from the front, for the scenes with their own picture (the scoreboard after a goal, the penalties): the people of the family on
 *  the left and those of the rivals on the right, each in the colours of their team. */
export const GRADA = 150;
const COLS = 41, FIERA: Record<string, FanKind> = { bosque: 'mapache', arrecife: 'tiburon', nubes: 'buho', volcan: 'dragon' };
/** The floor of each kingdom: its light and dark stripes and the bright edge, the colours of its pitch. */
export const piso = (reino: string): readonly [number, number, number] => { const [a, b, c] = (WORLDS[reino as WorldId] ?? WORLDS.bosque).suelo.tonos.map((q) => parseInt(q.slice(1), 16)); return [b, mezcla(a, b, 0.45), c]; };

/** Half of it, one picture: four of them cheering and two sitting down (kept). */
const GRADAS = new Map<string, HTMLCanvasElement>();
export function grada(reino: string, lado: 0 | 1, estado: 'cheer' | 'idle', k: number): HTMLCanvasElement {
  const key = `${reino}_${lado}_${estado}_${k}`; let o = GRADAS.get(key); if (o) return o;
  const w = COLS * SEAT, filas = GRADA / ROW_H, col = LADOS[lado ? reino : 'familia'] ?? LADOS.volcan, ropa = [col.c, col.c, col.l, mezcla(col.c, 0xffffff, 0.85), col.c].map((n) => css(n)); o = document.createElement('canvas'); o.width = w; o.height = GRADA + 6; const c = o.getContext('2d')!;
  caja(c, css(mezcla(col.d, 0x0b0818, 0.62)), 0, 0, w, GRADA + 6); for (let r = 0; r < filas; r++) { caja(c, css(mezcla(col.d, 0x0b0818, 0.35)), 0, r * ROW_H + 15, w, 1); caja(c, css(mezcla(col.d, 0x0b0818, 0.5)), 0, r * ROW_H + 13, w, 2); }
  for (const f of makeFans(lado ? 77 : 31, COLS, filas, lado ? { [FIERA[reino] ?? 'dragon']: 1 } : { human: 1 })) { const n = (f.col * 7 + f.row * 3) % ropa.length; drawFan(c, { ...f, shirt: ropa[n] }, poseOf(f, estado, k), f.col * SEAT, f.row * ROW_H + 5, (estado === 'idle' ? 0.62 : 0.8) + (f.row / filas) * 0.2); }
  if (GRADAS.size > 14) GRADAS.delete(GRADAS.keys().next().value!); GRADAS.set(key, o); return o;
}

/** The whole stand with its top edge at `top`. `canta`: the side that jumps in waves (nobody: they hold their breath). */
export function tribuna(c: C, reino: string, top: number, t: number, canta: 0 | 1 | null): void {
  const cx = Math.round(c.canvas.width / 2), w = COLS * SEAT;
  // (in a very wide and low window each side goes on with more of the same people)
  for (const s of [0, 1] as const) for (let n = 0; n * w < cx; n++) {
    const x0 = s ? cx + n * w : cx - (n + 1) * w;
    if (s !== canta) c.drawImage(grada(reino, s, 'idle', Math.floor(t * 1.5) % 2), x0, top);
    else for (let i = 0; i < COLS; i += 3) { const k = Math.floor(t * 7 + i * 0.35) % 4, y = Math.round(Math.abs(Math.sin(t * 9 + i * 0.5)) * -3); c.drawImage(grada(reino, s, 'cheer', k), i * SEAT, 0, 3 * SEAT, GRADA + 6, x0 + i * SEAT, top + y, 3 * SEAT, GRADA + 6); }
  }
}
/** The dark under the roof, its lights that sweep the people and the cameras that flash (`n` of them at most in a picture). */
export function luces(c: C, top: number, valla: number, t: number, n = 6): void {
  const W = c.canvas.width; velo(c, 0x0b0818, 0, W, top + 70, top - 4, 0.8);
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { const X = W / 2 + s * (W * (0.3 + i * 0.16)), a = Math.sin(t * 1.7 + i * 2 + s) * 60; poligono(c, [X - 3, -6, X + 3, -6, X + a + 34, valla, X + a - 34, valla], 'rgba(255,250,210,.09)'); }
  for (let i = 0; i < n; i++) { const f = Math.floor(t * 11) * 6 + i, x = Math.round(azar(f) * W), y = Math.round(top + 20 + azar(f * 3 + 1) * (GRADA - 30)); if (azar(f * 7 + 2) < 0.4) { caja(c, '#ffffff', x - 1, y - 1, 3, 3); caja(c, 'rgba(255,255,255,.55)', x - 4, y, 9, 1); caja(c, 'rgba(255,255,255,.55)', x, y - 4, 1, 9); } }
}
