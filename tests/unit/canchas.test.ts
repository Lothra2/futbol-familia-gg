import { describe, expect, it } from 'vitest';
import { AREA_BIG, CENTER, GOAL, MID, PITCH } from '../../src/core/field';
import { layoutHazards, type World as Mundo } from '../../src/core/hazards';
import { PX, PY } from '../../src/core/proj';
import { SUELO, fueraDe, gasto, pintaSuelo } from '../../src/view/Suelo';
import { WORLDS } from '../../src/view/worlds';
import { pintaPies, pintaTrampa } from '../../src/view/trampas';

const MUNDOS: Mundo[] = ['bosque', 'arrecife', 'nubes', 'volcan'];
const lum = (d: Uint8ClampedArray, p: number): number => 0.3 * d[p] + 0.59 * d[p + 1] + 0.11 * d[p + 2];
/** The pixel of a world point. */
const en = (x: number, y: number): number => (Math.round(y * PY - SUELO.y0) * SUELO.w + Math.round(x * PX - SUELO.x0)) * 4;

describe('el piso de cada reino', () => {
  const pisos = Object.fromEntries(MUNDOS.map((w) => [w, pintaSuelo(WORLDS[w])]));
  it('cubre todo lo que ve la cámara, sin huecos', () => {
    for (const w of MUNDOS) { const d = pisos[w].suelo; expect(d.length).toBe(SUELO.w * SUELO.h * 4); for (let p = 3; p < d.length; p += 4 * 97) expect(d[p]).toBe(255); }
  });
  it('es parejo dentro de las líneas: ni matas ni manchas que compitan con los jugadores', () => {
    for (const w of MUNDOS) {
      const d = pisos[w].suelo, bloques: number[] = [];
      // the mean light of every block of 24 x 24 px inside the field
      for (let y = 6; y + 24 < PITCH.d; y += 24) for (let x = 6; x + 20 < PITCH.w; x += 20) { let s = 0, n = 0; for (let j = 0; j < 24; j += 2) for (let i = 0; i < 18; i += 2) { s += lum(d, en(x + i, y + j)); n++; } bloques.push(s / n); }
      const m = bloques.reduce((a, b) => a + b, 0) / bloques.length, dif = Math.max(...bloques.map((b) => Math.abs(b - m)));
      expect(dif / m, w).toBeLessThan(0.2);
    }
  });
  it('afuera es otra cosa: pista, mar, nubes o lava', () => {
    for (const w of MUNDOS) { const d = pisos[w].suelo; let dif = 0; for (let y = 20; y < 380; y += 12) { const a = en(PITCH.w + 34, y), b = en(PITCH.w - 60, y); dif += Math.abs(d[a] - d[b]) + Math.abs(d[a + 1] - d[b + 1]) + Math.abs(d[a + 2] - d[b + 2]); } expect(dif / 30, w).toBeGreaterThan(60); }
    expect(pisos.volcan.luz).not.toBeNull(); expect(pisos.arrecife.luz).not.toBeNull(); expect(pisos.bosque.luz).toBeNull();
  });
  it('se gasta donde más se juega', () => {
    expect(gasto(8, MID)).toBeGreaterThan(0.8); expect(gasto(PITCH.w - 8, MID)).toBeGreaterThan(0.8); expect(gasto(CENTER.x, CENTER.y)).toBeGreaterThan(0.4); expect(gasto(AREA_BIG.len + 90, 30)).toBeLessThan(0.05);
    expect(fueraDe(100, 100)).toBe(0); expect(fueraDe(-10, GOAL.y0)).toBe(10); expect(fueraDe(PITCH.w + 3, PITCH.d + 4)).toBe(5);
  });
});

describe('las trampas pintadas', () => {
  it('se ven donde de verdad están: la pintura cubre la elipse de las reglas y casi no se sale', () => {
    for (const w of MUNDOS) for (const [i, h] of layoutHazards(w).entries()) {
      const t = pintaTrampa(h.kind, h.rx, h.ry, 3.7 + i * 2.9), A = h.rx * PX, C = h.ry * PY, d = t.cuadros[0]; let dentro = 0, pintado = 0, lejos = 0;
      for (let j = 0; j < t.h; j++) for (let k = 0; k < t.w; k++) { const q = Math.hypot((k - t.ax) / A, (j - t.ay) / C), on = d[(j * t.w + k) * 4 + 3] > 0; if (q <= 0.85) { dentro++; if (on) pintado++; } if (q > 2.1 && on) lejos++; }
      // (a cloud floats over its shadow, so it only has to be there)
      if (h.kind !== 'nube') { expect(pintado / dentro, h.kind).toBeGreaterThan(0.97); expect(lejos / dentro, h.kind).toBeLessThan(0.06); } else expect(pintado).toBeGreaterThan(60);
    }
  });
  it('avisan: el géiser caliente brilla más que el dormido y el agua se mueve', () => {
    const luz = (d: Uint8ClampedArray): number => { let s = 0; for (let p = 0; p < d.length; p += 4) if (d[p + 3]) s += lum(d, p); return s; };
    const g = pintaTrampa('geiser', 13, 9, 3.7); expect(g.cuadros).toHaveLength(4); expect(luz(g.cuadros[2])).toBeGreaterThan(luz(g.cuadros[0]) * 1.3);
    const c = pintaTrampa('charco', 22, 12, 3.7); expect(c.cuadros).toHaveLength(8); expect(c.cuadros[0]).not.toEqual(c.cuadros[4]);
    const n = pintaTrampa('nube', 15, 9, 1); const alto = (d: Uint8ClampedArray): number => { for (let j = 0; j < n.h; j++) for (let i = 0; i < n.w; i++) if (d[(j * n.w + i) * 4 + 3]) return n.h - j; return 0; }; expect(alto(n.cuadros[3])).toBeLessThan(alto(n.cuadros[0]) - 5);
    for (const k of ['barro', 'charco'] as const) expect(pintaPies(k).cuadros).toHaveLength(3);
  });
});
