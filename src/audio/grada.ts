import { Filtro, ruido, type Sonido } from './instrumentos';

/** The stands. A crowd is many people shouting the same vowel at different heights and not quite together: each one is a throat (a saw) and a mouth
 *  (three bands). Computed a voice at a time, so the engine can do it little by little without the game noticing. Pure, like the rest. */

type Vocal = 'a' | 'e' | 'o' | 'u';
const BOCA: Record<Vocal, [number, number, number]> = { a: [820, 1250, 2700], e: [500, 1950, 2700], o: [490, 880, 2500], u: [340, 760, 2350] };
export interface Grito {
  dur: number; voces: number;
  /** The height of the shout: [second, times the natural voice of each one]. */
  tono: [number, number][];
  /** The mouth: [second, vowel]. */
  boca: [number, Vocal][];
  sube: number; baja: number;
  /** How ragged they come in, seconds; and how much air there is in the voices. */
  tarde: number; aire: number; v?: number;
}
export const GRITOS: Record<string, Grito> = {
  /** ¡Gooool! */
  gol: { dur: 3.6, voces: 34, tono: [[0, 1], [0.25, 1.35], [1.6, 1.42], [3.6, 1.05]], boca: [[0, 'o'], [2.8, 'o'], [3.6, 'u']], sube: 0.12, baja: 1.5, tarde: 0.22, aire: 0.5 },
  /** ¡Uuuuh! The one that nearly went in. */
  uy: { dur: 1.5, voces: 26, tono: [[0, 1.2], [0.2, 1.32], [1.5, 0.82]], boca: [[0, 'u'], [1.5, 'o']], sube: 0.09, baja: 0.8, tarde: 0.14, aire: 0.4 },
  /** Ooooh… A power that is being charged: it climbs. */
  oh: { dur: 1.7, voces: 24, tono: [[0, 0.85], [1.4, 1.5], [1.7, 1.55]], boca: [[0, 'u'], [0.9, 'o'], [1.7, 'a']], sube: 1.2, baja: 0.3, tarde: 0.3, aire: 0.35 },
  /** ¡Aaah! A goal against. */
  ay: { dur: 1.9, voces: 24, tono: [[0, 1.15], [0.3, 1.1], [1.9, 0.62]], boca: [[0, 'a'], [1.9, 'o']], sube: 0.08, baja: 1.2, tarde: 0.16, aire: 0.35 },
  /** ¡Olé! */
  ole: { dur: 0.95, voces: 28, tono: [[0, 1], [0.28, 1.02], [0.4, 1.4], [0.95, 1.18]], boca: [[0, 'o'], [0.28, 'o'], [0.4, 'e'], [0.95, 'e']], sube: 0.05, baja: 0.3, tarde: 0.07, aire: 0.3 },
};
export const RITMO = 22050;
const entre = (p: [number, number][], t: number): number => { let k = 0; while (k < p.length - 2 && t > p[k + 1][0]) k++; const [a, b] = [p[k], p[Math.min(k + 1, p.length - 1)]]; return b[0] <= a[0] ? a[1] : a[1] + (b[1] - a[1]) * Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0]))); };

/** Men, women and children. */
const garganta = (r: number, rnd: () => number): number => (r < 0.4 ? 118 + rnd() * 26 : r < 0.75 ? 205 + rnd() * 34 : 285 + rnd() * 45);

/** The shout, a voice at a time: each `next()` adds one; the last one returns the sound. */
export function* gritar(g: Grito, seed = 9): Generator<void, Sonido> {
  const n = Math.ceil(g.dur * RITMO), l = new Float32Array(n), r = new Float32Array(n), rnd = ruido(seed);
  for (let k = 0; k < g.voces; k++) {
    const f0 = garganta((k + 0.5) / g.voces, rnd), t0 = Math.abs(rnd()) * g.tarde, pan = rnd() * 0.8, vib = 4.6 + rnd(), hondo = 0.012 + 0.008 * rnd(), amp = 0.7 + 0.3 * rnd(), sube = g.sube * (0.8 + 0.3 * rnd()), afina = 1 + 0.03 * rnd(), aire = g.aire * (0.6 + 0.4 * rnd());
    const gl = Math.sqrt((1 - pan) / 2) * amp, gr = Math.sqrt((1 + pan) / 2) * amp, F = [0, 1, 2].map(() => new Filtro(RITMO, 500, 6)), talla = f0 > 190 ? 1.13 : 1; let ph = Math.abs(rnd());
    for (let i = Math.floor(t0 * RITMO); i < n; i++) {
      const t = i / RITMO, u = t - t0;
      if (i % 64 === 0) { let q = 0; while (q < g.boca.length - 2 && t > g.boca[q + 1][0]) q++; const A = g.boca[q], B = g.boca[Math.min(q + 1, g.boca.length - 1)], w = B[0] <= A[0] ? 0 : Math.max(0, Math.min(1, (t - A[0]) / (B[0] - A[0]))); for (let j = 0; j < 3; j++) F[j].pon((BOCA[A[1]][j] * (1 - w) + BOCA[B[1]][j] * w) * talla, 5 + j * 2); }
      ph += (f0 * afina * entre(g.tono, t) * (1 + hondo * Math.sin(TAU * vib * u))) / RITMO; ph -= Math.floor(ph);
      const x = (1 - 2 * ph) * (1 - aire * 0.5) + rnd() * aire * 0.6; F[0].lp(x); F[1].lp(x); F[2].lp(x);
      const y = F[0].v1 * 0.3 + F[1].v1 * 0.17 + F[2].v1 * 0.08, e = Math.min(1, u / sube) * Math.min(1, (g.dur - t) / g.baja);
      l[i] += y * e * gl; r[i] += y * e * gr;
    }
    yield;
  }
  return normal({ l, r }, g.v ?? 0.55);
}
const TAU = Math.PI * 2;
function normal(s: Sonido, techo: number): Sonido { let p = 1e-6; for (const c of [s.l, s.r!]) for (const v of c) p = Math.max(p, Math.abs(v)); const g = techo / p; for (const c of [s.l, s.r!]) for (let i = 0; i < c.length; i++) c[i] *= g; return s; }

/** The murmur of the stands: people talking over each other, five seconds that go round without a seam. */
export function* murmurar(voces = 26, seed = 4): Generator<void, Sonido> {
  const n = 5 * RITMO, cruza = Math.floor(0.6 * RITMO), l = new Float32Array(n), r = new Float32Array(n), rnd = ruido(seed), V: Vocal[] = ['a', 'e', 'o', 'u'];
  for (let k = 0; k < voces; k++) {
    const f0 = garganta((k + 0.5) / voces, rnd), pan = rnd() * 0.9, gl = Math.sqrt((1 - pan) / 2), gr = Math.sqrt((1 + pan) / 2), F = [0, 1, 2].map(() => new Filtro(RITMO, 500, 5)); let ph = 0, sil = 0, silT = 0, larga = 0.2, fuerza = 0, tono = 1;
    for (let i = 0; i < n + cruza; i++) {
      const t = i / RITMO;
      if (t >= silT) { sil = t; larga = 0.12 + Math.abs(rnd()) * 0.16; silT = t + larga + (Math.abs(rnd()) < 0.2 ? 0.35 : 0.02); fuerza = 0.4 + 0.6 * Math.abs(rnd()); tono = 1 + 0.13 * rnd(); const b = BOCA[V[Math.floor(Math.abs(rnd()) * 3.99)]]; for (let j = 0; j < 3; j++) F[j].pon(b[j], 4.5); }
      const u = (t - sil) / larga; ph += (f0 * tono * (1 - 0.06 * u)) / RITMO; ph -= Math.floor(ph);
      const x = (1 - 2 * ph) * 0.75 + rnd() * 0.3; F[0].lp(x); F[1].lp(x); F[2].lp(x);
      const y = (F[0].v1 * 0.3 + F[1].v1 * 0.14 + F[2].v1 * 0.05) * (u < 1 ? Math.sin(Math.PI * u) : 0) * fuerza, w = i < cruza ? i / cruza : i >= n ? 1 - (i - n) / cruza : 1, q = i % n;
      l[q] += y * gl * w; r[q] += y * gr * w;
    }
    yield;
  }
  return normal({ l, r }, 0.5);
}
/** Runs one of the above to the end. */
export const completo = (g: Generator<void, Sonido>): Sonido => { for (;;) { const s = g.next(); if (s.done) return s.value; } };
