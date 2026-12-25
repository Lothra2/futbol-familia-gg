import type Phaser from 'phaser';
import type { SpecialKind } from '../core/state';
import { depthAt, iwx, sy, wx } from '../core/proj';
import { POWER_COL } from './ballmoves';
import { tonoDe, type Tono } from './estela';

/** The show of a power, start to end, on top of the match that goes on: the pitch goes dark and whoever loads it burns in the colour of his power,
 *  the blow is an impact frame of a manga with its lines, the ball leaves a trail of its own (a rainbow, a wave, bolts from the sky...) and marks
 *  on the grass, and when it gets there it blows up. Everything is drawn by code with whole pixels. It only draws: it never touches the match. */

type G = Phaser.GameObjects.Graphics;
/** A point of the way of the ball: in the world, and where that is on the screen this frame (the perspective moves with the camera). */
interface Punto { X: number; Y: number; Z: number; x: number; y: number; g: number }
/** What flies off a power. */
type Forma = 'px' | 'cruz' | 'hoja' | 'gota' | 'brasa' | 'bomba' | 'pluma' | 'roca' | 'polvo';
interface Mota { x: number; y: number; vx: number; vy: number; g: number; t: number; dur: number; s: number; col: number; f: Forma; piso: number; marca: Marca['f'] | ''; fase: number }
/** What a power leaves on the grass for a few seconds (`x`, `y` in the world). */
interface Marca { x: number; y: number; f: 'quema' | 'fuego' | 'agua' | 'luz' | 'hoja'; t: number; dur: number; s: number; col: number }
interface Onda { x: number; y: number; t: number; dur: number; r0: number; r1: number; w: number; col: number }
interface Rayo { pts: number[]; t: number }
interface Bomba { con?: SpecialKind; kind: SpecialKind; x: number; y: number; gy: number; t: number; k: number; /** Behind whoever stands on this line of the pitch. */ tras?: number }
interface Fugaz { x0: number; y0: number; x1: number; y1: number; t: number; dur: number }

/** Who loads a power and how full it is (`x`, `y` his feet on the screen, `g` the ground under him, `wy` his place in the world), and the ball of a
 *  power that flies, in the world, with where it is going to come down. */
export interface Escena {
  carga: { kind: SpecialKind; x: number; y: number; g: number; wy: number; u: number; alto: number } | null;
  /** `con`: the power of the mate that goes with it (el poder doble). */
  vuelo: { kind: SpecialKind; X: number; Y: number; Z: number; u: number; fin?: { x: number; y: number }; con?: SpecialKind } | null;
}

/** Each power: the three tones of its trail (edge, middle, core), what flies off it and what it leaves on the ground. */
const ESTILO: Record<SpecialKind, { t: readonly [number, number, number]; f: Forma; cols: readonly number[]; marca: Marca['f'] }> = {
  arcoiris: { t: [0xff5ea8, 0xffe45c, 0xffffff], f: 'cruz', cols: [0xff5e7e, 0xffb23f, 0xffe45c, 0x5ddb43, 0x4cc9e8, 0xb98cff], marca: 'luz' },
  burbuja: { t: [0x4cc9e8, 0xbff3ff, 0xffffff], f: 'bomba', cols: [0xffffff, 0xbff3ff, 0x7fe0ff], marca: 'agua' },
  canonazo: { t: [0xff5a1e, 0xffb52e, 0xfff6c8], f: 'brasa', cols: [0xffe45c, 0xff8a2a, 0xffffff], marca: 'quema' },
  estrellas: { t: [0x7a3ad8, 0xc79bff, 0xffffff], f: 'cruz', cols: [0xffe45c, 0xffffff, 0xd8b8ff], marca: 'luz' },
  carrera: { t: [0x2a8ad8, 0x9fdcff, 0xffffff], f: 'polvo', cols: [0xe6dccf, 0xffffff, 0xc8b8a0], marca: 'quema' },
  relampago: { t: [0xffb800, 0xffe95c, 0xffffff], f: 'px', cols: [0xffffff, 0xfff08a, 0xffd447], marca: 'quema' },
  llamarada: { t: [0xd8281a, 0xff8a2a, 0xfff3b0], f: 'brasa', cols: [0xffe45c, 0xff8a2a, 0xff5e1a], marca: 'fuego' },
  ola: { t: [0x1d5fd0, 0x3f9dff, 0xe8faff], f: 'gota', cols: [0xffffff, 0xbfeaff, 0x5ab4ff], marca: 'agua' },
  picada: { t: [0x7fc8f0, 0xe8faff, 0xffffff], f: 'pluma', cols: [0xffffff, 0xfff3b0, 0xbfe8ff], marca: 'luz' },
  hojas: { t: [0x1f8a34, 0x5ddb43, 0xe6ffc0], f: 'hoja', cols: [0x5ddb43, 0x2a9a3a, 0xffb23f, 0xe8d23a], marca: 'hoja' },
};
const ARCO = [0xff5e7e, 0xffb23f, 0xffe45c, 0x5ddb43, 0x4cc9e8, 0xb98cff];
const TINTA = 0x0b0724, BLANCO = 0xffffff;
/** A number between 0 and 1 that only depends on `n` (what flickers must not change with every frame of the screen). */
const azar = (n: number): number => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const rnd = (a: number, b: number): number => a + Math.random() * (b - a);

// ------------------------------------------------------------------------------------------------ the aura
export const AURA_W = 72, AURA_H = 92, AURA_N = 8;
/** Frame `f` of the fire that surrounds whoever loads his power: tongues that rise and go out, a rim in the colour, white fire inside it and, where he
 *  stands, only a veil of light (he must be seen). No edge smoothing. The feet are at the middle of the bottom. Pure. */
export function pintaAura(d: Uint8ClampedArray, ancho: number, x0: number, tono: Tono, f: number): void {
  const ph = f / AURA_N, L: [x: number, w: number, h: number, s: number][] = [];
  for (let i = 0; i < 11; i++) {
    const x = (i - 5) * 5.4, mid = 1 - Math.abs(i - 5) / 6.2, w = 0.5 + 0.5 * Math.sin((ph + i * 0.381) * Math.PI * 2);
    L.push([x, 7.5 + 3 * mid, 22 + 48 * mid ** 0.8 + 13 * w, i]);
  }
  for (let y = 0; y < AURA_H; y++) for (let x = 0; x < AURA_W; x++) {
    const up = AURA_H - 6 - y, X = x + 0.5 - AURA_W / 2; let v = -1;
    if (up >= -5) for (const [cx, w, h, s] of L) {
      const u = up / h; if (u > 1) continue;
      const sway = Math.sin((ph * 2 + s * 0.29) * Math.PI * 2 + up * 0.11) * 3.4 * Math.max(0, u), half = w * Math.pow(1 - Math.max(0, u), 0.62) * (up < 0 ? 1 + up / 6 : 1);
      if (half <= 0) continue;
      v = Math.max(v, 1 - Math.abs(X - cx - sway) / half);
    }
    // sparks that let go of the tips
    for (let k = 0; k < 6; k++) { const q = (ph + k / 6) % 1, sx = (azar(k) - 0.5) * 48 + Math.sin(q * 9 + k) * 3, sY = 30 + q * 56; if (Math.abs(X - sx) + Math.abs(up - sY) < 2.6 * (1 - q)) v = Math.max(v, 0.6); }
    if (v <= 0) continue;
    const veil = v > 0.66 && up < 62, c = tono[veil ? 1 : v > 0.36 ? 0 : v > 0.16 ? 1 : 2], i = (y * ancho + x0 + x) * 4;
    d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = veil ? 96 : 255;
  }
}

// ------------------------------------------------------------------------------------------------ the show
export class Poder {
  /** From the settings: no flashes, no shakes, no lines. */
  suave = false;
  private velo: G; private luz: G; private suelo: G; private marcas: G; private lineas: G; private cinta: G; private frente: G; private tras: G; private foco: G;
  private aura: Phaser.GameObjects.Image | null = null;
  private osc = 0; private t = 0; private motas: Mota[] = []; private marcasL: Marca[] = []; private ondas: Onda[] = []; private rayos: Rayo[] = []; private bombas: Bomba[] = []; private fugaces: Fugaz[] = [];
  private pts: Punto[] = []; private vino: SpecialKind | null = null; private echa = 0; private paso = 0; private col = 0xffffff; private codo = -1; private cargaT = 0; private aros: { x: number; y: number; ux: number; uy: number; t: number }[] = [];
  /** The impact frame: seconds since the blow (9 = long ago), and the lines round the ball. */
  private golpeT = 9; private focoT = 0; private focoD = 0.4; private focoP = { x: 0, y: 0 }; private quedaT = 9;
  private tem = { t: 0, d: 1, a: 0 };

  constructor(private scene: Phaser.Scene) {
    const g = (d: number): G => scene.add.graphics().setDepth(d);
    this.marcas = g(3.6); this.velo = g(100).setScrollFactor(0); this.luz = g(101).setBlendMode(1 /* ADD */); this.suelo = g(102); this.lineas = g(199); this.cinta = g(300); this.frente = g(900); this.tras = g(200);
    this.foco = g(3100).setScrollFactor(0);
  }

  /** How much the camera shakes now, px. */
  temblor(): { x: number; y: number } {
    const T = this.tem; if (T.t <= 0) return { x: 0, y: 0 };
    const k = T.a * (T.t / T.d), n = Math.floor(T.t * 40);
    return { x: Math.round((azar(n) - 0.5) * 2 * k), y: Math.round((azar(n + 50) - 0.5) * 2 * k) };
  }
  tiembla(a: number, d: number): void { if (this.suave || a < this.tem.a * (this.tem.t / this.tem.d)) return; this.tem = { t: d, d, a }; }
  /** The dark of the pitch now, 0 to 1 (the ball and the players shine more in it). */
  get oscuridad(): number { return this.osc; }

  // ---------------------------------------------------------------- moments
  /** The blow: an impact frame, lines to the ball, a ring on the grass and what the power throws. (`x`, `y`) is the ball, `g` the ground, `dir` where it goes. */
  sale(kind: SpecialKind, x: number, y: number, g: number, dir: number, fuerza = 1): void {
    const S = ESTILO[kind]; this.golpeT = 0; this.focoT = this.focoD = 0.34 + 0.1 * fuerza; this.focoP = { x, y }; this.col = POWER_COL[kind];
    this.ondas.push({ x, y: g, t: 0, dur: 0.42, r0: 8, r1: 120 + 40 * fuerza, w: 6, col: BLANCO }, { x, y: g, t: -0.07, dur: 0.5, r0: 8, r1: 90 + 40 * fuerza, w: 5, col: S.t[0] });
    for (let i = 0; i < 26; i++) { const a = rnd(-0.9, 0.9), v = rnd(70, 260) * (0.7 + 0.4 * fuerza); this.mota(kind, x, y, -dir * Math.cos(a) * v * 0.6 + dir * rnd(0, 60), Math.sin(a) * v - 40, g); }
    for (let i = 0; i < 12; i++) this.echaMota({ x: x + rnd(-14, 14), y: g - 2, vx: rnd(-110, 110), vy: rnd(-190, -70), g: 420, t: 0, dur: rnd(0.4, 0.8), s: i % 3 ? 2 : 3, col: i % 2 ? 0x6a5a48 : 0x8f7a5c, f: 'roca', piso: g, marca: '', fase: 0 });
    this.pon({ x, y: g, f: S.marca === 'agua' ? 'agua' : 'quema', t: 0, dur: 4.5, s: 15, col: S.t[0] });
    this.tiembla(3 + 2 * fuerza, 0.4);
  }
  /** It has got there: it blows up. `k`: how big (a goal is the biggest). `tras`: behind whoever stands on this line of the pitch (the one who stopped it is seen). */
  llega(kind: SpecialKind, x: number, y: number, g: number, k = 1, tras?: number, con?: SpecialKind): void {
    const S = ESTILO[kind]; if (con) { k *= 1.12; this.bombas.push({ kind: con, x: x - 18, y: y - 14, gy: g, t: -0.12, k: k * 0.72, tras }, { kind, x: x + 20, y: y - 6, gy: g, t: -0.22, k: k * 0.6, tras }); for (let i = 0; i < 26; i++) { const a = Math.random() * Math.PI * 2, v = rnd(60, 260); this.mota(con, x, y, Math.cos(a) * v, Math.sin(a) * v * 0.8 - 60, g + rnd(-8, 8), rnd(0.5, 1.1)); } }
    this.bombas.push({ kind, x, y, gy: g, t: 0, k, tras }); this.col = POWER_COL[kind];
    this.ondas.push({ x, y: g, t: 0, dur: 0.5, r0: 14, r1: 170 * k, w: 8, col: BLANCO }, { x, y: g, t: -0.08, dur: 0.6, r0: 10, r1: 140 * k, w: 6, col: S.t[0] }, { x, y: g, t: -0.18, dur: 0.6, r0: 8, r1: 100 * k, w: 3, col: S.t[1] });
    for (let i = 0; i < 40 * k; i++) { const a = Math.random() * Math.PI * 2, v = rnd(50, 270) * k; this.mota(kind, x, y, Math.cos(a) * v, Math.sin(a) * v * 0.8 - 60, g + rnd(-8, 8), rnd(0.5, 1.1)); }
    for (let i = 0; i < 16; i++) this.echaMota({ x: x + rnd(-16, 16), y: g - 4, vx: rnd(-150, 150), vy: rnd(-260, -90), g: 460, t: 0, dur: rnd(0.5, 1), s: i % 3 ? 2 : 4, col: i % 2 ? 0x6a5a48 : 0xb0a08a, f: 'roca', piso: g + rnd(-3, 5), marca: '', fase: 0 });
    this.pon({ x, y: g, f: S.marca === 'agua' ? 'agua' : 'quema', t: 0, dur: 6, s: 26 * k, col: S.t[0] });
    if (kind === 'relampago') for (let i = -1; i <= 1; i++) this.rayo(x + i * 22, g);
    this.focoT = this.focoD = 0.3; this.focoP = { x, y }; this.golpeT = 0.02; this.quedaT = 0; this.tiembla(4 + 3 * k, 0.55);
  }
  /** Somebody takes it away from him before it leaves: the fire goes out all at once and what it was made of falls to the grass. */
  rompe(kind: SpecialKind, x: number, y: number, g: number): void {
    const S = ESTILO[kind]; for (let i = 0; i < 34; i++) { const a = Math.random() * Math.PI * 2, v = rnd(40, 200); this.mota(kind, x + Math.cos(a) * 12, y - 24 + Math.sin(a) * 18, Math.cos(a) * v, Math.sin(a) * v * 0.7 - 50, g + rnd(-6, 10), rnd(0.4, 0.9)); }
    this.ondas.push({ x, y: g, t: 0, dur: 0.4, r0: 60, r1: 10, w: 5, col: S.t[0] }, { x, y: g, t: -0.06, dur: 0.45, r0: 8, r1: 100, w: 5, col: BLANCO });
    this.focoT = this.focoD = 0.26; this.focoP = { x, y: y - 24 }; this.col = 0x7bf0ff; this.tiembla(4, 0.35);
  }
  clear(): void {
    for (const l of [this.motas, this.marcasL, this.ondas, this.rayos, this.bombas, this.fugaces, this.pts, this.aros]) l.length = 0;
    this.osc = 0; this.golpeT = 9; this.focoT = 0; this.tem.t = 0; this.vino = null; this.aura?.setVisible(false);
    for (const g of [this.velo, this.luz, this.suelo, this.marcas, this.lineas, this.cinta, this.frente, this.tras, this.foco]) g.clear();
  }

  // ---------------------------------------------------------------- what flies
  private echaMota(m: Mota): void { if (this.motas.length > 240) this.motas.shift(); this.motas.push(m); }
  /** One bit of what a power is made of. */
  private mota(kind: SpecialKind, x: number, y: number, vx: number, vy: number, piso: number, dur = rnd(0.35, 0.8)): void {
    const S = ESTILO[kind], f = S.f, col = S.cols[Math.floor(Math.random() * S.cols.length)];
    const g = { px: 160, cruz: 60, hoja: 40, gota: 420, brasa: 150, bomba: -60, pluma: 24, roca: 420, polvo: -14 }[f], s = { px: 2, cruz: 2 + (Math.random() < 0.3 ? 1 : 0), hoja: 3, gota: 2, brasa: rnd(2, 4.4), bomba: rnd(2, 5), pluma: 3, roca: 2, polvo: rnd(3, 7) }[f];
    this.echaMota({ x, y, vx, vy, g, t: 0, dur: f === 'pluma' || f === 'hoja' ? dur * 1.7 : dur, s, col, f, piso, marca: kind === 'llamarada' && Math.random() < 0.3 ? 'fuego' : kind === 'hojas' && Math.random() < 0.4 ? 'hoja' : '', fase: Math.random() * 7 });
  }
  /** Leaves a mark at the screen point (x, y) of the ground. */
  private pon(m: Marca): void { if (this.marcasL.length > 46) this.marcasL.shift(); this.marcasL.push({ ...m, x: iwx(m.x, m.y) }); }
  /** A bolt from the sky to the ground at (x, y). */
  private rayo(x: number, y: number): void {
    const pts: number[] = [x, y]; let X = x, Y = y; const n = 9;
    for (let i = 1; i <= n; i++) { X += rnd(-15, 15); Y = y - (i / n) * 250; pts.push(Math.round(X), Math.round(Y)); }
    this.rayos.push({ pts, t: 0 }); this.ondas.push({ x, y, t: 0, dur: 0.28, r0: 4, r1: 44, w: 4, col: 0xfff6c8 });
    this.pon({ x, y, f: 'quema', t: 0, dur: 3.5, s: 11, col: 0xffb800 });
    for (let i = 0; i < 8; i++) this.mota('relampago', x, y - 3, rnd(-120, 120), rnd(-170, -40), y, rnd(0.25, 0.5));
  }

  // ---------------------------------------------------------------- every frame
  /** `dt`: seconds of the match since the last frame (0 while it is frozen on a blow, less in slow motion); `real`: seconds of the clock on the wall. */
  update(dt: number, real: number, e: Escena, W: number, H: number): void {
    this.t += dt; this.golpeT += real; this.quedaT += real; this.focoT = Math.max(0, this.focoT - real); this.tem.t = Math.max(0, this.tem.t - real);
    const cam = this.scene.cameras.main, C = e.carga, V = e.vuelo;
    if (C) this.col = POWER_COL[C.kind]; else if (V) this.col = POWER_COL[V.kind];
    this.sombraCancha(real, C, V, W, H);
    this.luz.clear(); this.suelo.clear(); this.lineas.clear(); this.cinta.clear(); this.frente.clear(); this.tras.clear();
    if (C) this.carga(C, dt, real); else { this.aura?.setVisible(false); this.cargaT = 0; }
    if (V) this.vuelo(V, dt); else if (this.pts.length) this.apaga(dt); else this.vino = null;
    this.pintaMarcas(dt); this.pintaOndas(dt); this.pintaFugaces(dt); this.pintaMotas(dt); this.pintaBombas(real); this.pintaRayos(dt);
    this.pintaFoco(cam.scrollX, cam.scrollY, W, H);
  }

  /** The pitch in the dark, and the flash of the blow: white, ink, and back. */
  private sombraCancha(real: number, C: Escena['carga'], V: Escena['vuelo'], W: number, H: number): void {
    const want = C ? 0.5 + 0.16 * C.u : V ? 0.5 : this.quedaT < 0.35 ? 0.3 : 0;
    this.osc += (want - this.osc) * Math.min(1, real * (want > this.osc ? 9 : 5)); if (this.osc < 0.01 && !want) this.osc = 0;
    const v = this.velo.clear(); let col = TINTA, a = this.osc;
    if (!this.suave) { if (this.golpeT < 0.045) { col = BLANCO; a = 0.94; } else if (this.golpeT < 0.115) a = 0.93; else if (this.golpeT < 0.2) a = Math.max(a, 0.93 - (this.golpeT - 0.115) * 5); }
    if (a > 0) v.fillStyle(col, a).fillRect(-8, -8, W + 16, H + 16);
  }

  /** Light on the grass, in steps like the lamps of an old game. */
  private charco(x: number, y: number, r: number, col: number, a = 1): void {
    if (this.osc < 0.04) return;
    for (const [k, q] of [[1, 0.1], [0.72, 0.13], [0.42, 0.2]] as const) this.luz.fillStyle(col, q * a).fillEllipse(Math.round(x), Math.round(y), Math.round(r * 2 * k), Math.round(r * 0.8 * k));
  }

  // ---------------------------------------------------------------- loading it
  private carga(c: NonNullable<Escena['carga']>, dt: number, real: number): void {
    const { kind, x, y, g, u } = c, S = ESTILO[kind], t = this.t, cy = y - c.alto * 0.45; this.cargaT += real;
    const pul = 0.5 + 0.5 * Math.sin(t * (14 + 22 * u));
    this.charco(x, g, 62 + 34 * u + 6 * pul, this.col, 1 + u);
    // the fire round him
    const key = this.hoja(kind), a = (this.aura ??= this.scene.add.image(0, 0, key).setOrigin(0.5, 1 - 6 / AURA_H));
    const grow = Math.min(1, this.cargaT / 0.12);
    a.setTexture(key, Math.floor(t * (13 + 9 * u)) % AURA_N).setVisible(true).setPosition(Math.round(x), Math.round(y) + 1).setDepth(depthAt(c.wy) - 0.35).setFlipX(Math.floor(t * 5) % 2 === 1).setScale(grow * (0.92 + 0.14 * u), grow * (0.82 + 0.3 * u + 0.05 * pul)).setAlpha(0.94);
    // rings that close on him, on the grass
    for (let i = 0; i < 3; i++) { const q = (t * (1.3 + u) + i / 3) % 1, R = 86 * (1 - q) ** 1.3 + 12; if (q > 0.16) this.suelo.lineStyle(1 + Math.round(2 * q), i % 2 ? BLANCO : this.col, 1).strokeEllipse(Math.round(x), Math.round(g), R * 2, R * 0.78); }
    // the air goes to him: short lines from all round
    this.lineas.setDepth(depthAt(c.wy) - 0.2);
    for (let i = 0; i < 15; i++) {
      const s = t * (1.9 + 1.3 * u) + azar(i) * 3, q = s % 1, n = i * 31 + Math.floor(s), A = azar(n) * Math.PI * 2, r = 96 * (1 - q) ** 1.6 + 16, l = 8 + 18 * q, ca = Math.cos(A), sa = Math.sin(A) * 0.72;
      if (q > 0.12) this.lineas.lineStyle(i % 3 ? 1 : 2, i % 3 === 1 ? this.col : BLANCO, 1).lineBetween(Math.round(x + ca * r), Math.round(cy + sa * r), Math.round(x + ca * (r + l)), Math.round(cy + sa * (r + l)));
    }
    // stones and sparks that leave the ground
    this.echa += dt * (26 + 40 * u);
    while (this.echa >= 1) {
      this.echa--; const A = Math.random() * Math.PI * 2, R = rnd(10, 40), px = x + Math.cos(A) * R, py = g + Math.sin(A) * R * 0.4;
      if (Math.random() < 0.4) this.echaMota({ x: px, y: py, vx: 0, vy: rnd(-14, -4), g: -rnd(70, 170), t: 0, dur: rnd(0.5, 0.9), s: Math.random() < 0.3 ? 3 : 2, col: Math.random() < 0.5 ? 0x6a5a48 : 0x9a8568, f: 'roca', piso: 1e9, marca: '', fase: 0 });
      else this.mota(kind, x + rnd(-16, 16), y - rnd(0, c.alto * 0.7), rnd(-16, 16), -rnd(40, 110), 1e9, rnd(0.3, 0.6));
    }
    if (kind === 'relampago' && Math.floor(t * 18) % 2) this.chispazo(this.frente, x + rnd(-15, 15), y - rnd(4, c.alto), 11, 3);
    if (kind === 'estrellas' || kind === 'hojas' || kind === 'picada' || kind === 'arcoiris') for (let i = 0; i < 6; i++) {
      // what his power is made of turns round him: in front of him half of the way, behind him the other half
      const A = t * (5 + 4 * u) + (i * Math.PI) / 3, front = Math.sin(A) > 0; if (!front) continue;
      this.uno(this.frente, x + Math.cos(A) * 24, y - 8 - i * 4 + Math.sin(A) * 5, S.f, S.cols[i % S.cols.length], 3, i + t * 6, 1);
    }
    if (u > 0.55 && this.tem.t < 0.05) this.tiembla(1 + 1.2 * u, 0.12);
  }
  private hoja(kind: SpecialKind): string {
    const k = `aura_${kind}`, T = this.scene.textures; if (T.exists(k)) return k;
    const tx = T.createCanvas(k, AURA_W * AURA_N, AURA_H)!, c = tx.getContext(), im = c.createImageData(AURA_W * AURA_N, AURA_H), to = tonoDe(POWER_COL[kind]);
    for (let f = 0; f < AURA_N; f++) { pintaAura(im.data, AURA_W * AURA_N, f * AURA_W, to, f); tx.add(f, 0, f * AURA_W, 0, AURA_W, AURA_H); }
    c.putImageData(im, 0, 0); tx.refresh(); return k;
  }

  // ---------------------------------------------------------------- in flight
  /** A strip along the way it came: `w(k)` its width where k goes from 0 at the ball to 1 at the end; `off` px to one side. */
  private tira(g: G, n: number, w: (k: number, i: number) => number, col: number, a = 1, off: (k: number, i: number) => number = () => 0): void {
    const P = this.pts, m = Math.min(n, P.length); if (m < 2) return;
    g.fillStyle(col, a); let lx = 0, ly = 0, rx = 0, ry = 0;
    for (let i = 0; i < m; i++) {
      const p = P[i], q = P[Math.min(m - 1, i + 1)], o = P[Math.max(0, i - 1)], dx = o.x - q.x, dy = o.y - q.y, d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d, k = i / (m - 1), h = (Math.max(0, w(k, i)) * this.grosor) / 2, f = off(k, i) * this.grosor;
      const Lx = Math.round(p.x + nx * (f + h)), Ly = Math.round(p.y + ny * (f + h)), Rx = Math.round(p.x + nx * (f - h)), Ry = Math.round(p.y + ny * (f - h));
      if (i) g.fillTriangle(lx, ly, rx, ry, Lx, Ly).fillTriangle(rx, ry, Lx, Ly, Rx, Ry);
      lx = Lx; ly = Ly; rx = Rx; ry = Ry;
    }
  }
  private vuelo(v: NonNullable<Escena['vuelo']>, dt: number): void {
    const { kind } = v, S = ESTILO[kind], P = this.pts, t = this.t, x = wx(v.X, v.Y), g = sy(v.Y), y = sy(v.Y, v.Z) - 8;
    if (this.vino !== kind || this.grosor < 1) { this.vino = kind; P.length = 0; this.codo = -1; this.aros.length = 0; this.grosor = 1; }
    for (const p of P) { p.x = wx(p.X, p.Y); p.g = sy(p.Y); p.y = sy(p.Y, p.Z) - 8; }
    const u0 = P[0]; if (u0 && Math.hypot(u0.x - x, u0.y - y) > 90) P.length = 0;
    if (!P.length || Math.hypot(P[0].x - x, P[0].y - y) >= 3) { P.unshift({ X: v.X, Y: v.Y, Z: v.Z, x, y, g }); if (P.length > 48) P.length = 48; this.paso++; } else Object.assign(P[0], { X: v.X, Y: v.Y, Z: v.Z, x, y, g });
    this.queda = { v, x, y, g }; this.pinta(kind, v, x, y, g, dt, true); if (v.con) this.trenza(v.con, dt, x, y, g);
    this.charco(x, g, 58 + 6 * Math.sin(t * 40), this.col, 1.5); if (P.length > 12) this.charco(P[12].x, P[12].g, 34, this.col, 0.8);
    // what falls off it, and its mark on the grass
    const low = g - y < 34, d = P.length > 2 ? Math.hypot(P[0].x - P[2].x, P[0].y - P[2].y) || 1 : 1, ux = P.length > 2 ? (P[0].x - P[2].x) / d : 1, uy = P.length > 2 ? (P[0].y - P[2].y) / d : 0;
    this.echa += dt * 60;
    while (this.echa >= 1) { this.echa--; this.mota(kind, x - ux * 8 + rnd(-5, 5), y - uy * 8 + rnd(-5, 5), -ux * rnd(10, 90) + rnd(-26, 26), -uy * rnd(10, 90) + rnd(-50, 14), g); }
    if (low && this.paso % 4 === 0 && dt > 0) this.pon({ x: x + rnd(-3, 3), y: g + rnd(-1, 2), f: S.marca, t: 0, dur: S.marca === 'quema' || S.marca === 'fuego' ? 3.4 : 2.4, s: rnd(6, 10), col: S.cols[this.paso % S.cols.length] });
    if (low && (kind === 'canonazo' || kind === 'carrera' || kind === 'relampago') && dt > 0) for (const s of [-1, 1]) this.echaMota({ x, y: g, vx: -ux * 40 + rnd(-20, 20), vy: s * rnd(16, 60) - 40, g: 320, t: 0, dur: rnd(0.3, 0.55), s: 2, col: s > 0 ? 0x3f8f3a : 0x8f7a5c, f: 'roca', piso: g + s * 14, marca: '', fase: 0 });
  }
  /** El poder doble: the power of the mate runs round the other one, two ribbons that cross. */
  private trenza(con: SpecialKind, dt: number, x: number, y: number, piso: number): void {
    const g = this.cinta, C = ESTILO[con].t, t = this.t;
    for (const s of [1, -1]) { const o = (k: number, i: number): number => Math.sin(i * 0.42 - t * 24) * (12 + 15 * k) * s; this.tira(g, 46, (k) => 9 * (1 - k * 0.8), TINTA, 0.9, o); this.tira(g, 46, (k) => 6 * (1 - k * 0.8), C[0], 1, o); this.tira(g, 40, (k) => 3 * (1 - k), C[2], 1, o); }
    if (dt > 0 && this.paso % 2 === 0) this.mota(con, x + rnd(-8, 8), y + rnd(-8, 8), rnd(-60, 60), rnd(-90, 20), piso);
  }
  /** After the arrival the trail gets thin and goes out. */
  private apaga(dt: number): void {
    const Q = this.queda; this.grosor -= dt * 3.6; if (this.grosor <= 0 || !Q || !this.vino) { this.pts.length = 0; this.vino = null; this.aros.length = 0; this.grosor = 1; return; }
    for (const p of this.pts) { p.x = wx(p.X, p.Y); p.g = sy(p.Y); p.y = sy(p.Y, p.Z) - 8; }
    const p = this.pts[0]; this.pinta(this.vino, Q.v, p.x, p.y, p.g, dt, false);
  }
  /** How thick the trail is painted (it thins out at the end), and where the ball of the last power was. */
  private grosor = 1; private queda: { v: NonNullable<Escena['vuelo']>; x: number; y: number; g: number } | null = null;

  /** The trail of each power. */
  private pinta(kind: SpecialKind, v: NonNullable<Escena['vuelo']>, x: number, y: number, gy: number, dt: number, vivo: boolean): void {
    const g = this.cinta, t = this.t, P = this.pts, T = ESTILO[kind].t;
    g.setDepth(depthAt(v.Y) + 0.35);
    const lick = (k: number, i: number, a: number): number => a * (0.8 + 0.4 * azar(i * 7 + Math.floor(t * 30)));
    switch (kind) {
      case 'arcoiris': {
        const w = (k: number): number => 3.4 * (1 - k * 0.55);
        this.tira(g, 48, (k) => 25 * (1 - k * 0.6), BLANCO, 0.9);
        ARCO.forEach((c, j) => this.tira(g, 48, w, c, 1, (k, i) => (j - 2.5) * w(k) + Math.sin(i * 0.35 - t * 16) * 2.2 * k));
        break;
      }
      case 'burbuja':
        this.tira(g, 34, (k) => 26 * (1 - k), T[0], 0.3); this.tira(g, 26, (k) => 15 * (1 - k), T[1], 0.45); this.tira(g, 16, (k) => 6 * (1 - k), BLANCO, 0.7);
        break;
      case 'canonazo': case 'carrera': {
        this.tira(g, 40, (k, i) => lick(k, i, 25) * (1 - k) ** 0.8, T[0]); this.tira(g, 32, (k, i) => lick(k, i, 17) * (1 - k) ** 0.8, T[1]); this.tira(g, 22, (k) => 9 * (1 - k), T[2]);
        // the air breaks in rings behind it
        if (vivo && dt > 0 && this.paso % 5 === 0 && P.length > 3) { const d = Math.hypot(P[0].x - P[3].x, P[0].y - P[3].y) || 1; this.aros.push({ x, y, ux: Math.abs(P[0].x - P[3].x) / d, uy: Math.abs(P[0].y - P[3].y) / d, t: 0 }); this.paso++; }
        break;
      }
      case 'relampago': {
        this.tira(g, 40, (k) => 20 * (1 - k * 0.7), T[0], 0.35);
        const j = (k: number, i: number): number => (i ? (azar(i * 3 + Math.floor(t * 24) * 17) - 0.5) * 15 : 0);
        this.tira(g, 40, (k) => 7 * (1 - k * 0.6), T[0], 1, j); this.tira(g, 40, (k) => 4 * (1 - k * 0.5), T[2], 1, j);
        for (let i = 0; i < 3; i++) { const q = P[Math.floor(azar(Math.floor(t * 20) + i * 9) * Math.min(P.length, 26))]; if (q) this.chispazo(g, q.x, q.y, 16, 4); }
        // a bolt from the sky at every corner of the zigzag
        const c = Math.floor(v.u * 4 + 0.5); if (vivo && c !== this.codo && dt > 0) { if (this.codo >= 0 || c === 0) this.rayo(x, gy); this.codo = c; }
        break;
      }
      case 'llamarada':
        this.tira(g, 44, (k, i) => lick(k, i, 30) * (1 - k) ** 0.7, T[0]); this.tira(g, 36, (k, i) => lick(k, i + 5, 21) * (1 - k) ** 0.75, T[1]); this.tira(g, 24, (k, i) => lick(k, i + 9, 12) * (1 - k), T[2]);
        for (let i = 4; i < P.length; i += 5) { const q = P[i], r = (1 - i / P.length) * 8 + 1, s = Math.sin(t * 24 + i) * 5; g.fillStyle(T[1], 1).fillCircle(q.x + s, q.y - i * 0.5, r).fillStyle(T[2], 1).fillCircle(q.x + s, q.y - i * 0.5 + 1, r * 0.5); }
        break;
      case 'ola': {
        // the wave stands behind the ball and runs with it
        const n = Math.min(P.length, 40), h = (i: number): number => this.grosor * 40 * Math.sin(Math.PI * Math.min(1, (i + 3) / (n + 3))) ** 0.7 * Math.min(1, n / 16) + Math.sin(i * 0.7 - t * 20) * 2.4;
        for (const [k0, k1, c, a] of [[0, 1, T[0], 0.92], [0.45, 1, T[1], 0.95], [0.86, 1.05, T[2], 1]] as const) {
          g.fillStyle(c, a);
          for (let i = 1; i < n; i++) { const p = P[i - 1], q = P[i], a0 = h(i - 1), a1 = h(i); g.fillTriangle(p.x, p.g + 3 - a0 * k0, q.x, q.g + 3 - a1 * k0, p.x, p.g + 3 - a0 * k1).fillTriangle(q.x, q.g + 3 - a1 * k0, p.x, p.g + 3 - a0 * k1, q.x, q.g + 3 - a1 * k1); }
        }
        g.fillStyle(BLANCO, 1); for (let i = 1; i < n; i += 3) { const p = P[i], r = 2 + ((i * 7 + Math.floor(t * 20)) % 3); g.fillCircle(p.x, Math.round(p.g + 3 - h(i)), r); }
        for (let i = 2; i < n; i += 4) { const p = P[i]; g.fillStyle(T[2], 0.7).fillRect(Math.round(p.x) - 4, Math.round(p.g + 1 - h(i) * (0.2 + 0.1 * (i % 3))), 8, 1); }
        break;
      }
      case 'estrellas':
        this.tira(g, 40, (k) => 22 * (1 - k), T[0], 0.55, (k, i) => Math.sin(i * 0.5 - t * 14) * 5 * k); this.tira(g, 40, (k) => 9 * (1 - k), T[1], 1, (k, i) => Math.sin(i * 0.5 - t * 14) * 9 * k); this.tira(g, 40, (k) => 5 * (1 - k), 0xffe45c, 1, (k, i) => -Math.sin(i * 0.5 - t * 14) * 9 * k); this.tira(g, 18, (k) => 5 * (1 - k), BLANCO);
        if (vivo && dt > 0 && this.paso % 6 === 0) { this.paso++; const X = x + rnd(-70, 90) * Math.sign(P.length > 2 ? P[0].x - P[2].x : 1), Y = gy + rnd(-34, 34); this.fugaces.push({ x0: X - rnd(70, 110), y0: Y - 210, x1: X, y1: Y, t: 0, dur: 0.34 }); }
        break;
      case 'picada': {
        this.tira(g, 40, (k) => 20 * (1 - k), T[0], 0.6); this.tira(g, 34, (k) => 11 * (1 - k), T[1]); this.tira(g, 22, (k) => 5 * (1 - k), BLANCO);
        if (vivo && v.fin) {
          // where it is going to fall: a column of light that closes
          const k = Math.max(0, Math.min(1, (v.u - 0.3) / 0.7)), w = Math.round(46 * (1 - k) + 10), X = Math.round(wx(v.fin.x, v.fin.y)), Y = Math.round(sy(v.fin.y));
          if (k > 0) { this.luz.fillStyle(T[0], 0.16 + 0.3 * k).fillRect(X - w / 2, Y - 400, w, 400).fillStyle(BLANCO, 0.12 + 0.3 * k).fillRect(X - w / 4, Y - 400, w / 2, 400); for (let i = 0; i < 2; i++) this.suelo.lineStyle(2, i ? BLANCO : T[0], k).strokeEllipse(X, Y, w * (1.6 + i * 0.9 + 0.3 * Math.sin(t * 20)), w * (0.6 + i * 0.34)); }
        }
        break;
      }
      case 'hojas': {
        this.tira(g, 36, (k) => 24 * (1 - k * 0.6), T[0], 0.28);
        for (const s of [1, -1]) { const o = (k: number, i: number): number => Math.sin(i * 0.55 - t * 26) * (6 + 12 * k) * s; this.tira(g, 40, (k) => 6 * (1 - k), T[0], 1, o); this.tira(g, 34, (k) => 3 * (1 - k), T[2], 1, o); }
        for (let i = 3; i < P.length; i += 4) { const q = P[i], A = t * 17 - i * 0.6; this.uno(g, q.x, q.y + Math.sin(A) * (8 + i * 0.4), 'hoja', ESTILO.hojas.cols[i % 4], 3, A, 1); }
        break;
      }
    }
    for (let i = this.aros.length - 1; i >= 0; i--) {
      const a = this.aros[i]; a.t += dt; if (a.t > 0.3) { this.aros.splice(i, 1); continue; }
      const k = a.t / 0.3, A = 5 + 20 * k, B = 18 + 56 * k; g.lineStyle(k < 0.4 ? 3 : 2, k < 0.3 ? BLANCO : T[1], 1 - k * k).strokeEllipse(a.x, a.y, a.ux * A + a.uy * B, a.ux * B * 0.92 + a.uy * A);
    }
  }
  /** A small spark of electricity. */
  private chispazo(g: G, x: number, y: number, r: number, n: number): void {
    let X = x, Y = y; const pts: number[] = [X, Y];
    const A = Math.random() * 6.28; for (let i = 0; i < n; i++) { X += Math.cos(A) * (r / n) + rnd(-5, 5); Y += Math.sin(A) * (r / n) + rnd(-5, 5); pts.push(X, Y); }
    this.quebrada(g, pts, 3, 0xffd447, 1); this.quebrada(g, pts, 1, BLANCO, 1);
  }
  private quebrada(g: G, p: number[], w: number, col: number, a: number): void { g.lineStyle(w, col, a); for (let i = 2; i < p.length; i += 2) g.lineBetween(Math.round(p[i - 2]), Math.round(p[i - 1]), Math.round(p[i]), Math.round(p[i + 1])); }

  // ---------------------------------------------------------------- painting
  /** One bit, drawn: `fase` turns it, `a` its opacity. */
  private uno(g: G, x: number, y: number, f: Forma, col: number, s: number, fase: number, a: number): void {
    const X = Math.round(x), Y = Math.round(y);
    switch (f) {
      case 'cruz': { const r = Math.floor(fase * 1.7) % 2 ? s : s - 1; g.fillStyle(col, a).fillRect(X - r, Y, r * 2 + 1, 1).fillRect(X, Y - r, 1, r * 2 + 1).fillStyle(BLANCO, a).fillRect(X, Y, 1, 1); if (r > 2) g.fillStyle(col, a).fillRect(X - 1, Y - 1, 3, 3).fillStyle(BLANCO, a).fillRect(X, Y, 1, 1); break; }
      case 'hoja': {
        // a leaf that turns in the air: lying, on its edge, standing, and leaning; its vein in the dark
        const q = Math.floor(fase) & 3, d = col === 0xffb23f || col === 0xe8d23a ? 0x8a4a12 : 0x14602a;
        if (q === 0) g.fillStyle(d, a).fillRect(X - 4, Y, 9, 1).fillStyle(col, a).fillRect(X - 3, Y - 1, 6, 1).fillRect(X - 2, Y - 2, 4, 1).fillRect(X - 2, Y + 1, 5, 1);
        else if (q === 1) g.fillStyle(d, a).fillRect(X - 3, Y + 1, 7, 1).fillStyle(col, a).fillRect(X - 3, Y, 7, 1);
        else if (q === 2) g.fillStyle(d, a).fillRect(X, Y - 4, 1, 9).fillStyle(col, a).fillRect(X - 1, Y - 3, 1, 6).fillRect(X - 2, Y - 1, 1, 3).fillRect(X + 1, Y - 2, 1, 5);
        else g.fillStyle(col, a).fillRect(X - 2, Y - 2, 3, 2).fillRect(X - 1, Y - 1, 4, 2).fillRect(X, Y + 1, 3, 1).fillStyle(d, a).fillRect(X - 2, Y - 2, 1, 1).fillRect(X - 1, Y - 1, 1, 1).fillRect(X, Y, 1, 1).fillRect(X + 1, Y + 1, 1, 1).fillRect(X + 2, Y + 2, 1, 1);
        break;
      }
      case 'gota': g.fillStyle(col, a).fillRect(X - 1, Y - 2, 2, 4).fillStyle(BLANCO, a).fillRect(X - 1, Y - 2, 1, 1); break;
      case 'bomba': g.fillStyle(0x7fe0ff, 0.28 * a).fillCircle(X, Y, s).lineStyle(1, BLANCO, a).strokeCircle(X, Y, s).fillStyle(BLANCO, a).fillRect(X - Math.round(s * 0.5), Y - Math.round(s * 0.5), 1, 1); break;
      case 'pluma': { const q = Math.sin(fase) > 0 ? 1 : -1; g.fillStyle(col, a).fillRect(X - 3, Y, 6, 2).fillRect(X - 3 * q, Y - 1, 2, 1).fillStyle(0x9fc4d8, a).fillRect(X - 3, Y + 1, 6, 1); break; }
      case 'roca': g.fillStyle(0x2a1f1a, a).fillRect(X - 1, Y - 1, s + 1, s + 1).fillStyle(col, a).fillRect(X - 1, Y - 1, s, s); break;
      case 'polvo': if (s >= 1) g.fillStyle(col, a).fillCircle(X, Y, s); break;
      default: g.fillStyle(col, a).fillRect(X - (s >> 1), Y - (s >> 1), Math.max(1, Math.round(s)), Math.max(1, Math.round(s)));
    }
  }
  private pintaMotas(dt: number): void {
    const g = this.frente, L = this.motas;
    for (let i = L.length - 1; i >= 0; i--) {
      const m = L[i]; m.t += dt; if (m.t >= m.dur) { L.splice(i, 1); continue; }
      m.vy += m.g * dt; m.x += m.vx * dt; m.y += m.vy * dt; const drag = Math.exp(-dt * (m.f === 'pluma' || m.f === 'hoja' ? 3 : m.f === 'polvo' || m.f === 'bomba' ? 2.4 : 0.9)); m.vx *= drag; if (m.f !== 'roca' && m.f !== 'gota') m.vy *= drag;
      if (m.f === 'pluma' || m.f === 'hoja') m.x += Math.sin(m.t * 7 + m.fase) * 26 * dt;
      if (m.y > m.piso) { m.y = m.piso; if (m.marca) { this.pon({ x: m.x, y: m.piso, f: m.marca, t: 0, dur: rnd(1.2, 2.4), s: 5, col: m.col }); L.splice(i, 1); continue; } m.vy = m.f === 'roca' ? -m.vy * 0.35 : 0; m.vx *= 0.5; }
      // (what is about to go out blinks, as in the games of then, instead of getting paler)
      const k = m.t / m.dur; if (k > 0.72 && m.f !== 'roca' && m.f !== 'px' && m.f !== 'brasa' && m.f !== 'polvo' && Math.floor(m.t * 30) % 2) continue;
      if (m.f === 'brasa') { const c = k < 0.16 ? 0xfff6c8 : k < 0.36 ? 0xffe45c : k < 0.62 ? 0xff8a2a : k < 0.84 ? 0xd8281a : 0x5a1a18; this.uno(g, m.x, m.y, 'px', c, Math.max(1, m.s * (1 - k * 0.7)), 0, 1); continue; }
      this.uno(g, m.x, m.y, m.f, m.col, m.f === 'px' && k > 0.6 ? 1 : m.f === 'polvo' ? m.s * (k < 0.5 ? 0.6 + k * 0.9 : 2.1 * (1 - k)) : m.s, m.fase + m.t * 14, 1);
    }
  }
  private pintaOndas(dt: number): void {
    const g = this.suelo;
    for (let i = this.ondas.length - 1; i >= 0; i--) {
      const o = this.ondas[i]; o.t += dt; if (o.t >= o.dur) { this.ondas.splice(i, 1); continue; } if (o.t < 0) continue;
      const k = o.t / o.dur, e = 1 - (1 - k) ** 2.4, R = o.r0 + (o.r1 - o.r0) * e; g.lineStyle(Math.max(1, Math.round(o.w * (1 - k))), o.col, 1).strokeEllipse(Math.round(o.x), Math.round(o.y), R * 2, R * 0.78);
    }
  }
  private pintaFugaces(dt: number): void {
    const g = this.frente;
    for (let i = this.fugaces.length - 1; i >= 0; i--) {
      const f = this.fugaces[i]; f.t += dt; const k = Math.min(1, f.t / f.dur), x = f.x0 + (f.x1 - f.x0) * k, y = f.y0 + (f.y1 - f.y0) * k;
      if (k >= 1) { this.fugaces.splice(i, 1); this.ondas.push({ x: f.x1, y: f.y1, t: 0, dur: 0.3, r0: 3, r1: 26, w: 3, col: 0xe6d0ff }); for (let j = 0; j < 6; j++) this.mota('estrellas', f.x1, f.y1 - 2, rnd(-80, 80), rnd(-130, -30), f.y1); continue; }
      for (const [w, l, c] of [[4, 0.3, 0x9a5af0], [2, 0.22, 0xffffff]] as const) { const q = Math.max(0, k - l); g.lineStyle(w, c, 1).lineBetween(Math.round(f.x0 + (f.x1 - f.x0) * q), Math.round(f.y0 + (f.y1 - f.y0) * q), Math.round(x), Math.round(y)); }
      this.uno(g, x, y, 'cruz', 0xffe45c, 4, f.t * 30, 1);
    }
  }
  private pintaRayos(dt: number): void {
    const g = this.frente;
    for (let i = this.rayos.length - 1; i >= 0; i--) {
      const r = this.rayos[i]; r.t += dt; if (r.t > 0.2) { this.rayos.splice(i, 1); continue; }
      const k = r.t / 0.2; if (k > 0.35 && Math.floor(r.t * 60) % 3 === 0) continue;
      this.quebrada(g, r.pts, 9 * (1 - k), 0xffb800, 1); this.quebrada(g, r.pts, Math.max(2, 5 * (1 - k)), 0xffe95c, 1); this.quebrada(g, r.pts, 2, BLANCO, 1);
      const m = r.pts, j = 6; if (m.length > 10) this.quebrada(g, [m[j], m[j + 1], m[j] + 14, m[j + 1] + 12, m[j] + 18, m[j + 1] + 30, m[j] + 32, m[j + 1] + 42], 2, 0xfff6c8, 1 - k);
    }
  }
  private pintaMarcas(dt: number): void {
    const g = this.marcas.clear();
    for (let i = this.marcasL.length - 1; i >= 0; i--) {
      const m = this.marcasL[i]; m.t += dt; if (m.t >= m.dur) { this.marcasL.splice(i, 1); continue; }
      const k = m.t / m.dur, a = Math.min(1, (1 - k) * 1.8), x = Math.round(wx(m.x, m.y)), y = Math.round(sy(m.y)), s = m.s;
      switch (m.f) {
        case 'quema': case 'fuego':
          g.fillStyle(0x1c1210, 0.5 * a).fillEllipse(x, y, s * 2, s * 0.8).fillStyle(0x1c1210, 0.45 * a).fillEllipse(x, y, s * 1.3, s * 0.5);
          if (m.t < 0.9) { g.fillStyle(m.f === 'fuego' ? 0xff8a2a : m.col, 1 - m.t).fillEllipse(x, y, s * 0.9, s * 0.34); }
          if (m.f === 'fuego') { const h = (5 + 4 * azar(i + Math.floor(this.t * 14))) * a; g.fillStyle(0xd8281a, 1).fillTriangle(x - 4, y, x + 4, y, x + Math.sin(this.t * 20 + i) * 2, y - h - 4).fillStyle(0xffb52e, 1).fillTriangle(x - 2, y, x + 3, y, x, y - h); }
          break;
        case 'agua': g.fillStyle(0x2f7fd0, 0.34 * a).fillEllipse(x, y, s * 2.2, s * 0.8).fillStyle(0xd8f4ff, 0.5 * a).fillEllipse(x - s * 0.4, y - 1, s * 0.7, 2); break;
        case 'luz': if (Math.floor(m.t * 12 + i) % 3) this.uno(g, x, y - k * 6, 'cruz', m.col, 2, m.t * 9 + i, a); break;
        case 'hoja': this.uno(g, x, y, 'hoja', m.col, 3, i, a); break;
      }
    }
  }
  /** The star with `n` points of an explosion. */
  private estrella(g: G, x: number, y: number, n: number, R: number, r: number, rot: number, col: number, a = 1): void {
    g.fillStyle(col, a); let px = 0, py = 0;
    for (let i = 0; i <= n * 2; i++) { const A = rot + (i * Math.PI) / n, q = i % 2 ? r : R * (0.72 + 0.28 * azar((i % (n * 2)) + n)), X = Math.round(x + Math.cos(A) * q), Y = Math.round(y + Math.sin(A) * q * 0.86); if (i) g.fillTriangle(Math.round(x), Math.round(y), px, py, X, Y); px = X; py = Y; }
  }
  /** `n` points round a hole: from `r0` to `r1`, each as wide as `w` of its share of the circle. */
  private corona(g: G, x: number, y: number, n: number, r0: number, r1: number, w: number, rot: number, col: number): void {
    if (r1 <= r0) return; g.fillStyle(col, 1);
    for (let i = 0; i < n; i++) { const A = rot + (i * 2 * Math.PI) / n, h = (Math.PI / n) * w, q = r1 * (0.74 + 0.26 * azar(i * 2 + n)), p = (a: number, r: number): [number, number] => [Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r * 0.86)]; if (q <= r0) continue; g.fillTriangle(...p(A - h, r0), ...p(A + h, r0), ...p(A, q)); }
  }
  private pintaBombas(dt: number): void {
    for (let i = this.bombas.length - 1; i >= 0; i--) {
      const b = this.bombas[i], g = b.tras === undefined ? this.frente : this.tras.setDepth(depthAt(b.tras) - 0.4); b.t += dt; if (b.t < 0) continue; const T = ESTILO[b.kind].t, D = 0.46; if (b.t > D) { this.bombas.splice(i, 1); continue; }
      const k = b.t / D, e = 1 - (1 - Math.min(1, k * 2.2)) ** 3, R = (30 + 62 * e) * b.k, y = b.y - 4;
      this.charco(b.x, b.gy, 130 * b.k * (1 - k * 0.5), T[0], 2 * (1 - k));
      if (k < 0.3) {
        this.estrella(g, b.x, y, 12, R + 9, R * 0.5 + 6, 0.2, TINTA); this.estrella(g, b.x, y, 12, R + 5, R * 0.5 + 3, 0.2, T[0]); this.estrella(g, b.x, y, 12, R * 0.82, R * 0.42, 0.2, T[1]); this.estrella(g, b.x, y, 10, R * 0.62, R * 0.34, 0.5, BLANCO);
      } else if (k < 0.86) {
        // it opens from the middle: its points fly out and whoever is there is seen again
        const q = (k - 0.3) / 0.56, r0 = R * (0.3 + 0.95 * q), r1 = R * (1.06 + 0.5 * q);
        this.corona(g, b.x, y, 12, r0 - 3, r1 + 8, 1 - q * 0.7, 0.2, TINTA); this.corona(g, b.x, y, 12, r0, r1 + 4, 0.86 - q * 0.6, 0.2, T[0]); this.corona(g, b.x, y, 12, r0 + 3, r1 * 0.94, 0.62 - q * 0.4, 0.2, T[1]); this.corona(g, b.x, y, 12, r0 + 5, r1 * 0.8, 0.34 - q * 0.2, 0.2, BLANCO);
      }
      if (k < 0.8) g.lineStyle(Math.max(1, Math.round(5 * (1 - k * 1.2))), T[1], 1).strokeCircle(b.x, y, Math.round((24 + 110 * e) * b.k));
    }
  }
  /** The lines of a manga: from the edges of the screen to the ball. Solid, a whole pixel wide up to the very tip, and they go away by running off the
   *  screen: neither broken into dots nor paler. */
  private pintaFoco(cx: number, cy: number, W: number, H: number): void {
    const g = this.foco.clear(); if (this.focoT <= 0 || this.suave) return;
    const k = 1 - this.focoT / this.focoD, X = this.focoP.x - cx, Y = this.focoP.y - cy, s = Math.floor(this.focoT * 24), far = Math.hypot(W, H), in0 = H * 0.36 + far * 0.62 * k ** 1.8;
    for (let i = 0; i < 40; i++) {
      const A = ((i + azar(i + s * 41) * 0.9) / 40) * Math.PI * 2, r = in0 * (0.85 + 0.6 * azar(i * 3 + s * 7)), w = (0.008 + 0.022 * azar(i * 5 + s)) * (1 - k * 0.6), col = i % 4 === 0 ? this.col : i % 4 === 2 ? TINTA : BLANCO; if (r > far) continue;
      g.lineStyle(1, col, 1).lineBetween(Math.round(X + Math.cos(A) * r), Math.round(Y + Math.sin(A) * r), Math.round(X + Math.cos(A) * far), Math.round(Y + Math.sin(A) * far)).fillStyle(col, 1).fillTriangle(Math.round(X + Math.cos(A) * r), Math.round(Y + Math.sin(A) * r), X + Math.cos(A - w) * far, Y + Math.sin(A - w) * far, X + Math.cos(A + w) * far, Y + Math.sin(A + w) * far);
    }
  }
}
