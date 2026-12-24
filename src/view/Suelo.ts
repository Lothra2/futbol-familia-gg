import type Phaser from 'phaser';
import { AREA_BIG, CENTER, GOAL, MID, PENALTY_X, PITCH } from '../core/field';
import { BOUNDS, PK, PX, PY } from '../core/proj';
import type { Orilla, World } from './worlds';

/** The ground of a kingdom. It is painted once, pixel by pixel, and drawn in slices of four rows, each stretched around the middle of the view with
 *  the same perspective the players and the lines have (core/proj.ts): the grass stays under the boots instead of sliding away from them.
 *  `pintaSuelo` is pure, so the tests and the tools can look at it without a browser. */

/** What the slices need beyond the box the camera sees: the far rows shrink towards the middle and show more of the sides. */
const SOBRA = 64;
const FILA = 4;
export const SUELO = { x0: Math.floor(BOUNDS.x0) - SOBRA, y0: Math.floor(BOUNDS.y0), w: Math.ceil(BOUNDS.x1 - BOUNDS.x0) + SOBRA * 2 + 2, h: Math.ceil(BOUNDS.y1 - BOUNDS.y0) } as const;

export type RGB = [number, number, number];
export const rgb = (h: string): RGB => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const mezcla = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const clamp = (v: number, a = 0, b = 1): number => (v < a ? a : v > b ? b : v);
/** The ordered pattern that a console uses to mix two tones. */
export const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
export const azar = (x: number, y: number, s: number): number => { let h = (x * 374761393 + y * 668265263 + s * 974634777) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
/** Smooth noise, 0..1. */
export const nube = (x: number, y: number, s: number): number => {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = azar(xi, yi, s), b = azar(xi + 1, yi, s), c = azar(xi, yi + 1, s), d = azar(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};

/** The tones of a ground from its three keys: nine steps, the middle one is the plain ground. */
function rampa(oscuro: string, medio: string, claro: string): RGB[] {
  const o = rgb(oscuro), m = rgb(medio), c = rgb(claro); return Array.from({ length: 9 }, (_, i) => (i < 4 ? mezcla(o, m, i / 4) : mezcla(m, c, (i - 4) / 4)));
}
/** How far outside the lines a point is (world px), going round the corners. */
export const fueraDe = (x: number, y: number): number => Math.hypot(Math.max(0, -x, x - PITCH.w), Math.max(0, y - PITCH.d));
/** How worn the ground is, 0..1: the mouth of the goals, the spot of the penalties, the kick-off and the run of the linesman. */
export function gasto(x: number, y: number): number {
  const g = (cx: number, cy: number, rx: number, ry: number): number => Math.exp(-(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2)); let w = 0;
  for (const s of [0, 1]) { const X = (d: number): number => (s ? PITCH.w - d : d); w = Math.max(w, g(X(6), MID, 26, (GOAL.y1 - GOAL.y0) * 0.62), 0.55 * g(X(PENALTY_X), MID, 9, 8), 0.35 * g(X(AREA_BIG.len * 0.5), MID, 60, 70)); }
  return Math.max(w, 0.6 * g(CENTER.x, CENTER.y, 13, 11), 0.22 * g(CENTER.x, CENTER.y, 60, 50));
}

/** Everything that lies on the ground of a kingdom, as RGBA. `luz` gets only what gives light or moves (lava, foam): it is drawn on top on its own. */
export function pintaSuelo(w: World, W: number = SUELO.w, H: number = SUELO.h): { suelo: Uint8ClampedArray<ArrayBuffer>; luz: Uint8ClampedArray<ArrayBuffer> | null } {
  const S = w.suelo, out = new Uint8ClampedArray(new ArrayBuffer(W * H * 4)), viva = S.orilla.viva ? new Uint8ClampedArray(new ArrayBuffer(W * H * 4)) : null;
  const R = rampa(...S.tonos), G = rampa(...S.gasto), F = rampa(...S.fuera), O = pintor(S.orilla, viva, W);
  const x0 = SUELO.x0, y0 = SUELO.y0, hierba = S.tipo === 'hierba';
  for (let j = 0; j < H; j++) {
    const y = (j + y0) / PY, by = Math.floor(y / 25);
    for (let i = 0; i < W; i++) {
      const X = i + x0, x = X / PX, d = fueraDe(x, y), B = BAYER[(j & 3) * 4 + (i & 3)], k = j * W + i; let c: RGB;
      // the light: the two ways the mower goes, wide clouds of tone, and the blades (or the grains) one by one
      const bx = Math.floor((x - PITCH.w / 2) / 48 + 64), n = nube(x / 96, y / 64, 3) + 0.5 * nube(x / 40, y / 30, 7);
      let L = 4 + (d > 0 || y < 0 ? -1.1 : ((by & 1 ? 0.55 : -0.55) + (bx & 1 ? 0.42 : -0.42)) * S.siega) + (n - 0.75) * S.manto;
      const col = azar(i, 0, 5) > 0.5 ? 1 : 0, h = azar(i, (j + col) >> 1, 11);
      if (hierba) { if (h > 0.955) L += 1.5; else if (h < 0.05) L -= 1.4; } else { const q = azar(i, j, 13); if (q > 0.985) L += 1.7; else if (q < 0.02) L -= 1.5; else if (S.tipo === 'arena') L += 0.5 * Math.sin(y * 0.55 + 5 * nube(x / 34, y / 20, 17)); }
      if (d < S.orilla.desde) {
        const g = y < 0 ? 0 : gasto(x, y) * (0.55 + 0.9 * nube(x / 9, y / 7, 19)); const ramp = d > 0 || y < 0 ? F : B < g * 0.95 ? G : R;
        c = ramp[clamp(Math.floor(L + B - 0.5 + 0.5), 0, 8)];
        // where the grass ends it hangs over what comes next
        if (d > S.orilla.desde - 1.6 && B < 0.6) c = F[1];
      } else c = O(x, y, d, i, j, B);
      // the river of lava lights the ground at its side
      if (viva && S.orilla.viva === 'brilla' && d < S.orilla.desde + 8) {
        const q = 1 - (Math.min(x, PITCH.w - x) + 26) / 130, u = Math.floor(Math.max(0, q) ** 1.6 * 9 + B) / 9; if (u > 0) { const p = k * 4; if (!viva[p + 3]) { viva[p] = 255; viva[p + 1] = 96; viva[p + 2] = 28; viva[p + 3] = 118 * u; } }
      }
      const p = k * 4; out[p] = c[0]; out[p + 1] = c[1]; out[p + 2] = c[2]; out[p + 3] = 255;
    }
  }
  return { suelo: out, luz: viva };
}

/** The step `t` (0..1) of a ramp, mixing two tones with the checker (`B`: its threshold here). */
export const paso = (cs: RGB[], t: number, B: number): RGB => cs[clamp(Math.floor(t * (cs.length - 1) + B), 0, cs.length - 1)];
/** What surrounds the field, by how far it is from the lines: an athletics track, the sea, the sky or a river of lava. */
function pintor(o: Orilla, viva: Uint8ClampedArray | null, W: number): (x: number, y: number, d: number, i: number, j: number, B: number) => RGB {
  const T = o.tonos.map(rgb), pon = (i: number, j: number, c: RGB, a: number): void => { const p = (j * W + i) * 4; viva![p] = c[0]; viva![p + 1] = c[1]; viva![p + 2] = c[2]; viva![p + 3] = a; };
  switch (o.tipo) {
    case 'pista': return (x, y, d, i, j, B) => {
      const e = d - o.desde; if (e < 1.6) return T[4];
      if (e < 36) { const c = (e % 8.6) < 0.9 && e > 2 ? T[4] : null; if (c) return c; const q = azar(i, j, 23) + (nube(x / 30, y / 30, 29) - 0.5) * 0.5; return q > 0.86 ? T[2] : q < 0.1 ? T[0] : T[1]; }
      if (e < 37.4) return T[4]; return B < 0.35 + 0.4 * nube(x / 12, y / 12, 31) ? T[3] : T[5];
    };
    case 'mar': return (x, y, d, i, j, B) => {
      const onda = 3.2 * Math.sin(y * 0.09 + x * 0.05) + 5 * (nube(x / 22, y / 22, 37) - 0.5), e = d - o.desde + onda;
      if (e < 7) return paso([T[0], T[1]], e / 7, B);                                     // wet sand
      if (e < 9.4) { if (viva) pon(i, j, T[5], 255); return T[1]; }                        // the foam (it comes and goes)
      const q = (e - 9) / 46 + 0.16 * (nube(x / 14, y / 7, 41) - 0.5), cresta = Math.sin(e * 0.52 + 6 * nube(x / 26, y / 40, 43)) > 0.965 && azar(i >> 3, j, 47) > 0.45;
      if (cresta && e > 13 && viva) pon(i, j, T[5], 150); return paso([T[2], T[3], T[4]], clamp(q), B);
    };
    case 'cielo': return (x, y, d, i, j, B) => {
      // the edge of a cloud: round puffs, lit from above, and the sky far below
      const e = d - o.desde; let m = -9; for (let k = -1; k <= 1; k++) { const s = Math.round((y + x) / 17) + k, cx = azar(s, 1, 53) * 9 - 4, r = 15 + 13 * azar(s, 2, 59), u = y + x - s * 17; m = Math.max(m, Math.sqrt(Math.max(0, r * r - u * u)) + cx - e + 6); }
      if (m > 0) { const luz = clamp(m / 16) * 0.62 + 0.45 * nube(x / 8, y / 6, 61); return paso([T[2], T[1], T[0]], clamp(luz), B); }
      if (m > -2.5) return T[3]; const lejos = nube(x / 26, y / 9, 67); if (lejos > 0.74) return B < (lejos - 0.74) * 6 ? T[1] : T[4]; return paso([T[4], T[5]], clamp(e / 60), B);
    };
    case 'lava': return (x, y, d, i, j, B) => {
      const e = d - o.desde + 7 * (nube(x / 15, y / 15, 71) - 0.5), a = nube(x / 11, y / 9, 73), b = nube(x / 11 + 40, y / 9 + 9, 79), grieta = Math.abs(a - b);
      if (e > 22 && e < 47) { const v = nube(x / 13 + y / 60, y / 26, 83), q = clamp(v * 1.1 - 0.05), c = paso([T[3], T[4], T[5]], q, B); if (viva) pon(i, j, c, 235); return azar(i >> 1, j >> 1, 89) > 0.93 && v < 0.5 ? T[1] : c; }
      if (e > 19 && e < 50) return e < 20.5 || e > 48.5 ? T[2] : T[0];
      if (grieta < 0.018 && e > 3) { if (viva) pon(i, j, T[4], 210); return T[3]; }
      if (grieta < 0.05 && e > 3) return T[0]; const L = nube(x / 7, y / 5, 97) + (B - 0.5) * 0.35; return L > 0.66 ? T[2] : L < 0.3 ? T[0] : T[1];
    };
  }
}

/** The painted ground on the screen. */
export class Suelo {
  private readonly filas: Phaser.GameObjects.Image[] = []; private readonly vivas: Phaser.GameObjects.Image[] = [];
  private t = 0;
  constructor(scene: Phaser.Scene, id: string, private readonly mundo: World) {
    const key = `suelo_${id}`, claves = [key];
    if (!scene.textures.exists(key)) {
      const p = pintaSuelo(mundo);
      for (const [k, d] of [[key, p.suelo], [`${key}_luz`, p.luz]] as const) if (d) {
        const t = scene.textures.createCanvas(k, SUELO.w, SUELO.h)!; t.getContext().putImageData(new ImageData(d, SUELO.w, SUELO.h), 0, 0); t.refresh();
        for (let i = 0; i * FILA < SUELO.h; i++) t.add(`f${i}`, 0, 0, i * FILA, SUELO.w, Math.min(FILA, SUELO.h - i * FILA));
      }
    }
    if (scene.textures.exists(`${key}_luz`)) claves.push(`${key}_luz`);
    for (const k of claves) for (let i = 0; i * FILA < SUELO.h; i++) (k === key ? this.filas : this.vivas).push(scene.add.image(0, SUELO.y0 + i * FILA, k, `f${i}`).setOrigin(0, 0).setDepth(k === key ? 1 : 1.2).setVisible(false));
    if (mundo.suelo.orilla.viva === 'brilla') for (const v of this.vivas) v.setBlendMode(1).setDepth(99.4);   // it gives light: the hour does not darken it
  }
  /** Lays the slices the camera sees (`cx`, `cy`: the middle of the view, `W` x `H` its size), and moves the sea or makes the lava breathe. */
  update(dt: number, cx: number, cy: number, H: number): void {
    this.t += dt; const viva = this.mundo.suelo.orilla.viva;
    for (let i = 0; i < this.filas.length; i++) {
      const y = SUELO.y0 + i * FILA, ve = y + FILA > cy - H / 2 - 8 && y < cy + H / 2 + 8, f = this.filas[i], v = this.vivas[i];
      if (f.visible !== ve) { f.setVisible(ve); v?.setVisible(ve); } if (!ve) continue;
      const s = 1 + PK * ((y + FILA / 2 - cy) / H), x = cx + (SUELO.x0 - cx) * s; f.setPosition(x, y).setScale(s, 1);
      if (!v) continue;
      if (viva === 'brilla') v.setPosition(x, y).setScale(s, 1).setAlpha(0.42 + 0.26 * Math.sin(this.t * 1.7 + y * 0.03) + 0.1 * Math.sin(this.t * 5.3 + y * 0.11));
      else { const va = Math.sin(this.t * 0.9 + y * 0.021) * 3.2; v.setPosition(cx + (SUELO.x0 - cx) * s + va * (SUELO.x0 + SUELO.w / 2 > cx ? -1 : 1), y).setScale(s, 1).setAlpha(0.72 + 0.28 * Math.cos(this.t * 0.9 + y * 0.021)); }
    }
  }
  destroy(): void { for (const f of [...this.filas, ...this.vivas]) f.destroy(); }
}
