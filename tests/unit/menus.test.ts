import { describe, expect, it } from 'vitest';
import { vecino, type Flecha } from '../../src/ui/foco';
import { nes } from '../../src/ui/lienzo';
import { puestos } from '../../src/ui/vivos';
import { FORMATIONS } from '../../src/core/field';

/** The menus: walking over the buttons with a stick or the arrows, and the little board of the team. */
const caja = (x: number, y: number, w = 40, h = 20) => ({ left: x, top: y, right: x + w, bottom: y + h, width: w, height: h });
describe('the nearest button in each direction (ui/foco.ts)', () => {
  //  0 1 2
  //  3 4 5
  //    6
  const B = [caja(0, 0), caja(50, 0), caja(100, 0), caja(0, 40), caja(50, 40), caja(100, 40), caja(50, 80)];
  const va = (i: number, d: 'Left' | 'Right' | 'Up' | 'Down'): number => vecino(B[i], B, `Arrow${d}` as Flecha);
  it('goes to the one beside it', () => { expect(va(4, 'Left')).toBe(3); expect(va(4, 'Right')).toBe(5); expect(va(4, 'Up')).toBe(1); expect(va(4, 'Down')).toBe(6); });
  it('takes the nearest one when nobody is straight ahead', () => { expect(va(3, 'Down')).toBe(6); expect(va(5, 'Down')).toBe(6); });
  it('says that there is nobody at the edge', () => { expect(va(0, 'Left')).toBeLessThan(0); expect(va(6, 'Down')).toBeLessThan(0); });
});
describe('the board of the team (ui/vivos.ts)', () => {
  for (const form of Object.keys(FORMATIONS) as (keyof typeof FORMATIONS)[]) for (const [W, H] of [[114, 96], [100, 96], [104, 120]]) it(`${form} fits in ${W}x${H}`, () => {
    const p = puestos(form, W, H); expect(p).toHaveLength(FORMATIONS[form].length);
    for (const [x, y] of p) { expect(x).toBeGreaterThanOrEqual(12); expect(x).toBeLessThanOrEqual(W - 12); expect(y).toBeGreaterThanOrEqual(38); expect(y).toBeLessThanOrEqual(H - 9); }
    // the name of the one at the back never falls on the hair of the one in front
    for (let i = 0; i < p.length; i++) for (let j = 0; j < p.length; j++) if (Math.abs(p[i][0] - p[j][0]) < 10 && p[j][1] > p[i][1]) expect(p[j][1] - p[i][1]).toBeGreaterThanOrEqual(46);
  });
});
it('the capital letters of the NES type keep their accent over them', () => { expect(nes('PARTIDO RÁPIDO')).toBe('PARTIDO R<u class="ac">A</u>PIDO'); expect(nes('AÑO 1')).toBe('AÑO 1'); });
