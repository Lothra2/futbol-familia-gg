import type { HazardKind } from '../core/hazards';
import { PX, PY } from '../core/proj';
import { BAYER, azar, clamp, nube, paso, rgb, type RGB } from './Suelo';

/** The traps of the pitch as pictures, painted pixel by pixel with the light of the match (it comes from the top left). Pure: no browser needed.
 *  `ax`, `ay`: the pixel that goes on the middle of the trap. */
export interface Trampa { w: number; h: number; ax: number; ay: number; cuadros: Uint8ClampedArray<ArrayBuffer>[] }
type Punto = [RGB, number] | null;

const R = (...h: string[]): RGB[] => h.map(rgb);
const AGUA = R('#1787b4', '#25a3cc', '#45c4dc', '#7fe0e2', '#c4f6ee'), ESPUMA = rgb('#f6ffff'), MOJADA = R('#a88452', '#c29c5a');
const BARRO = R('#2f1b10', '#4a2e17', '#674321', '#835a2e', '#a67a45'), BRILLO = rgb('#e8cf9e'), PASTO = rgb('#2c7a38');
const ROCA = R('#1b1018', '#33222f', '#533a46', '#7d5d64', '#b09490'), COSTRA = R('#2a0f12', '#5a1a12', '#8f2d12', '#c94a16'), LAVA = R('#e0301a', '#ff6a1a', '#ffa62c', '#ffe06a', '#fffbe0');
const NUBE = R('#7d9ad6', '#a4bbe8', '#cddbf6', '#edf3ff', '#ffffff'), BORDE = rgb('#5f7cc0');

function lienzo(w: number, h: number, ax: number, ay: number, n: number, f: (x: number, y: number, B: number, k: number) => Punto): Trampa {
  const cuadros = Array.from({ length: n }, (_, k) => {
    const d = new Uint8ClampedArray(new ArrayBuffer(w * h * 4));
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const q = f(i - ax, j - ay, BAYER[(j & 3) * 4 + (i & 3)], k); if (q) { const p = (j * w + i) * 4; d[p] = q[0][0]; d[p + 1] = q[0][1]; d[p + 2] = q[0][2]; d[p + 3] = q[1]; } }
    return d;
  });
  return { w, h, ax, ay, cuadros };
}
/** How far a pixel is from the middle, 1 at the edge; the edge is uneven (`m`) but never strays from the ellipse that the rules use. */
const lejos = (x: number, y: number, A: number, C: number, s: number, m: number): number => { const r = Math.hypot(x / A, y / C) || 1e-6, u = x / A / r, v = y / C / r; return r / (1 + m * 2 * (nube(u * 1.7 + s, v * 1.7 + s, 101) - 0.5) + m * 0.7 * (nube(u * 4.4 - s, v * 4.4 + s, 103) - 0.5)); };

/** A puddle of the reef: clear water over the sand, with the net of light that the sun draws on the bottom. Eight frames, in a loop. */
function charco(A: number, C: number, s: number): Trampa {
  const w = Math.ceil(A * 2 + 14), h = Math.ceil(C * 2 + 10), N = 8;
  return lienzo(w, h, w >> 1, h >> 1, N, (x, y, B, k) => {
    const f = (k / N) * Math.PI * 2, q = lejos(x, y, A, C, s, 0.09); if (q > 1.16) return null;
    if (q > 1) return B < (1.16 - q) * 7 ? [MOJADA[q > 1.08 ? 1 : 0], 255] : null;
    // the lip of the sand throws its shade on the water, and the far side of it shines
    if (q > 0.9) return y < -C * 0.25 ? [AGUA[0], 255] : [q > 0.95 && Math.sin(Math.atan2(y * 2, x) * 5 + f) > -0.5 ? ESPUMA : AGUA[3], 255];
    const cx = Math.cos(f) * 0.55, cy = Math.sin(f) * 0.55, a = nube(x / 7.5 + cx + s, y / 4.2 + cy, 107), b = nube(x / 7.5 - cx + 9, y / 4.2 - cy + s, 109), red = Math.abs(a - b);
    if (red < 0.035) return [AGUA[4], 255]; if (red < 0.075) return [AGUA[3], 255];
    return [paso([AGUA[0], AGUA[1], AGUA[2], AGUA[3]], clamp(0.16 + 0.7 * q - 0.3 * (y / C) * -0.5), B), 255];
  });
}

/** Mud: thick, wet and trodden. The light picks out every lump. */
function barro(A: number, C: number, s: number): Trampa {
  const w = Math.ceil(A * 2 + 22), h = Math.ceil(C * 2 + 14);
  // the marks of boots: two rows that cross it
  const huellas: [number, number][] = []; for (let i = 0; i < 9; i++) huellas.push([-A * 0.8 + i * A * 0.2, Math.sin(i * 0.8 + s) * C * 0.28 + (i % 2 ? 4 : -3)]);
  for (let i = 0; i < 6; i++) huellas.push([-A * 0.35 + i * A * 0.17 + (i % 2 ? 3 : 0), C * 0.72 - i * C * 0.27]);
  const alto = (x: number, y: number): number => {
    let z = 5.2 * nube(x / 15 + s, y / 8, 113) + 2 * nube(x / 5.5, y / 3.6 + s, 127) - 2.6 * clamp((lejos(x, y, A, C, s, 0.13) - 0.86) * -9 + 1);
    for (const [a, b] of huellas) { const d = Math.hypot((x - a) / 3.4, (y - b) / 1.9); if (d < 1.5) z += d < 1 ? -2.6 : 1.1 * (1.5 - d) * 2; } return z;
  };
  return lienzo(w, h, w >> 1, h >> 1, 1, (x, y, B) => {
    const q = lejos(x, y, A, C, s, 0.13);
    if (q > 1) {
      // splashes around, and the wet grass
      const g = nube(x / 3.6 + s, y / 2.6, 131); if (q < 1.22 && g > 0.76 + (q - 1) * 0.9) return [BARRO[g > 0.86 ? 2 : 1], 255];
      return q < 1.12 && B < (1.12 - q) * 6 ? [PASTO, 200] : null;
    }
    if (q > 0.955) return [BARRO[y > 0 ? 1 : 0], 255];
    const L = 0.42 + 0.17 * (alto(x + 1, y) - alto(x - 1, y)) + 0.24 * (alto(x, y + 1) - alto(x, y - 1)), c = nube(x / 15 + s, y / 8, 113);
    // water stands in the low parts and gives back the sky
    if (c < 0.27 && L > 0.46) return B < 0.2 ? [BRILLO, 255] : [BARRO[B < 0.75 ? 4 : 3], 255]; if (L > 1.06) return [BRILLO, 255];
    return [paso(BARRO, clamp(L), B), 255];
  });
}

/** A vent of the volcano: a ring of rock with the lava down there. Frames 0 and 1 asleep (a crust with cracks that breathe), 2 and 3 about to blow. */
function geiser(A: number, C: number, s: number): Trampa {
  const E = 1.32, K = C * 1.14, w = Math.ceil(A * 2 * E + 26), h = Math.ceil(K * 2 * E + 20);
  const alto = (x: number, y: number): number => { const q = lejos(x, y, A, K, s, 0.035); return 6.5 * Math.exp(-(((q - 0.98) / 0.2) ** 2)) + 2.2 * nube(x / 3.4 + s, y / 2.6, 137) * (q < 1.5 ? 1 : 0); };
  return lienzo(w, h, w >> 1, h >> 1, 4, (x, y, B, k) => {
    const q = lejos(x, y, A, K, s, 0.035), hot = k > 1, z = k & 1;
    if (q < 0.72) {
      if (q > 0.62 && y < 0) return [ROCA[0], 255];
      if (hot) return [paso(LAVA, clamp(1.1 - q * 1.25 + 0.35 * (nube(x / 3.4 + z * 5, y / 2.4 + s, 139) - 0.5)), B), 255];
      const g = Math.abs(nube(x / 4.2 + s, y / 3, 149) - nube(x / 4.2 + 7, y / 3 + s, 151)); return g < 0.05 + 0.03 * z ? [LAVA[z ? 2 : 1], 255] : [paso(COSTRA, clamp(0.9 - q * 1.1 + 0.25 * nube(x / 3, y / 2, 157)), B), 255];
    }
    if (q < E) { const L = 0.44 + 0.085 * (alto(x + 1, y) - alto(x - 1, y)) + 0.12 * (alto(x, y + 1) - alto(x, y - 1)); return hot && q < 0.86 ? [LAVA[B < 0.5 ? 1 : 0], 255] : [paso(ROCA, clamp(L), B), 255]; }
    // the ash around it is cracked, and glows when it is about to blow
    const a = Math.atan2(y * 1.6, x), g = Math.abs(Math.sin(a * 3.5 + s + 2.4 * nube(x / 6, y / 4, 163))); if (q < 1.95 - 0.3 * nube(a * 2, s, 167) && g < 0.13) return [hot ? LAVA[1] : ROCA[1], 255];
    if (hot && B < (1.9 - q) * 0.75) return [LAVA[0], 120]; return q < 1.5 && B < (1.5 - q) * 2.6 ? [ROCA[1], 190] : null;
  });
}

/** A springy cloud, whole and squashed: four frames, from round to flat. It floats: `ay` is where its shadow falls. */
function nubecita(A: number, C: number): Trampa {
  const w = Math.ceil(A * 2 + 16), h = Math.ceil(C * 2 + 26), S = [1, 0.82, 0.64, 0.5];
  const B0: [number, number, number][] = [[0, -9, 0.56], [-0.56, -5, 0.44], [0.57, -5, 0.44], [-0.27, -12, 0.42], [0.3, -12.5, 0.38], [-0.9, -2.5, 0.25], [0.92, -2.5, 0.24], [0, -4, 0.62]];
  const mira = (x: number, y: number, k: number): number => {
    let z = -1, l = -1; const s = S[k], e = 1 + (1 - s) * 0.34;
    for (const [a, b, r] of B0) { const Rx = r * A * e, Ry = r * A * 0.86 * s, u = (x - a * A * e) / Rx, v = (y - b * s) / Ry, d = 1 - u * u - v * v; if (d > 0) { const zz = Math.sqrt(d) * Rx; if (zz > z) { z = zz; l = clamp(0.5 - 0.42 * u - 0.6 * v + 0.12 * Math.sqrt(d)); } } }
    return l;
  };
  return lienzo(w, h, w >> 1, h - 8, S.length, (x, y, B, k) => {
    const Y = y + 3, l = mira(x, Y, k); if (l >= 0) return [paso(NUBE, clamp(l * 1.12 - (Y > -1.5 ? 0.35 : 0)), B), 255];
    return mira(x - 1, Y, k) >= 0 || mira(x + 1, Y, k) >= 0 || mira(x, Y - 1, k) >= 0 || mira(x, Y + 1, k) >= 0 ? [BORDE, 255] : null;
  });
}

/** The picture of a trap of half sizes `rx`, `ry` (world px). `s` makes each one different. */
export function pintaTrampa(kind: HazardKind, rx: number, ry: number, s: number): Trampa {
  const A = rx * PX, C = ry * PY; return kind === 'charco' ? charco(A, C, s) : kind === 'barro' ? barro(A, C, s) : kind === 'geiser' ? geiser(A, C, s) : nubecita(A, C);
}
/** What covers the boots of who stands in the mud or in the water: three frames. */
export function pintaPies(kind: 'charco' | 'barro'): Trampa {
  const T = kind === 'barro' ? BARRO : AGUA, c = kind === 'barro' ? BRILLO : ESPUMA;
  return lienzo(26, 9, 13, 4, 3, (x, y, _B, k) => { const q = Math.hypot(x / (9.5 + k), y / (3 + k * 0.4)); if (q > 1.05) return null; if (q > 0.72) return y < 0 ? null : [q > 0.9 ? c : T[3], k === 2 && azar(x, y, 7) > 0.5 ? 0 : 255]; return y < -1 ? null : [T[2], 255]; });
}
