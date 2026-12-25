import type Phaser from 'phaser';
import { MIN_H, MIN_W, centro, cuadros } from '../core/layout';
import { cellOf, type AnimMeta } from '../view/anim';
import { castKey, castMeta, type CastMeta } from '../view/cast';
import { busto, type Gesto } from '../view/caras';
import { outfitAtlas } from '../view/outfit';
import { services } from '../app/services';
import { granoDe, letrero, medioLetrero, type Letra } from '../view/letras';
import { FACING, PAL_BALL, paintBall, rotate, type BallPal, type BallShape } from '../view/ballart';

/** What the scenes outside the match share (the opening, the title, the menu and the versus). They are drawn on a canvas that fills the window with
 *  pixels as big as those of the match, everything with whole pixels, and every scene is a function of the time and nothing else: the same second
 *  is always the same picture, so the scenes keep up with the music and a slow phone only shows fewer of them. */
export type C = CanvasRenderingContext2D;
export const TINTA = 0x1a1230;
export const css = (n: number, a = 1): string => (a >= 1 ? `#${n.toString(16).padStart(6, '0')}` : `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${Math.max(0, a)})`);
export const mezcla = (a: number, b: number, k: number): number => [16, 8, 0].reduce((o, s) => o | (Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * k) << s), 0);
export const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
/** How far `t` has gone from `a` to `b`, 0 to 1. */
export const tramo = (t: number, a: number, b: number): number => clamp01((t - a) / (b - a));
export const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;
export const sale = (u: number): number => 1 - (1 - clamp01(u)) ** 3;
export const entra = (u: number): number => clamp01(u) ** 3;
/** It goes past the place and comes back. */
export const rebasa = (u: number, k = 1.7): number => { const q = clamp01(u) - 1; return 1 + (k + 1) * q * q * q + k * q * q; };
export const azar = (n: number): number => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
/** The shake `t` seconds after a blow: px that die away in `dur`. */
export const sacude = (t: number, px: number, dur = 0.26): number => (t < 0 || t > dur ? 0 : Math.round(Math.sin(t * 95) * px * (1 - t / dur)));

/** The canvas of the scenes: it fills the window, with the scale of the match (core/layout.ts). */
export class Lienzo {
  readonly cv = document.createElement('canvas'); readonly c: C; W = 0; H = 0; /** How many css px one of its pixels measures. */ px = 1; private css = '';
  constructor(clase: string) { this.cv.className = clase; this.c = this.cv.getContext('2d')!; this.ajusta(); }
  /** Looks at the size of the window again. */
  ajusta(): void {
    const d = window.devicePixelRatio || 1, iw = window.innerWidth, ih = window.innerHeight, k = `${iw}x${ih}x${d}`; if (k === this.css) return; this.css = k;
    const w = Math.max(1, Math.ceil(iw * d - 0.01)), h = Math.max(1, Math.ceil(ih * d - 0.01)), s = Math.max(1, Math.min(Math.floor(w / MIN_W), Math.floor(h / MIN_H)));
    const W = Math.max(MIN_W, cuadros(iw, s / d)), H = Math.max(MIN_H, cuadros(ih, s / d)); if (W !== this.W || H !== this.H) { this.W = this.cv.width = W; this.H = this.cv.height = H; }
    // a window smaller than the smallest scene sees it whole, reduced
    const q = Math.min(1, w / (W * s) * 1.0001, h / (H * s) * 1.0001) < 0.98 ? Math.min(w / W, h / H) : s, a = (W * q) / d, b = (H * q) / d;
    this.cv.style.width = `${a}px`; this.cv.style.height = `${b}px`; this.c.imageSmoothingEnabled = false; this.px = q / d;
    // in the middle of the window, but on a whole pixel of the screen: half a pixel to one side would blur the edges of all of them
    this.cv.style.left = `${centro(iw, a, d)}px`; this.cv.style.top = `${centro(ih, b, d)}px`;
  }
}

/** Capital letters of the NES type with their accent over them (the type squashes the letter to make room for it). */
export const nes = (txt: string): string => txt.replace(/[ÁÉÍÓÚ]/g, (l) => `<u class="ac">${l.normalize('NFD')[0]}</u>`);
/** Tells the page how big a pixel of the drawings is (`--px`), and says it. */
let regla: Lienzo | null = null;
export function mideUi(): number {
  regla ??= new Lienzo(''); regla.ajusta(); const e = document.getElementById('ui'); if (!e) return regla.px; e.style.setProperty('--px', `${regla.px}px`);
  // the small letters are of the NES type, 8 x 8 squares: only in a size that is a multiple of 8 pixels of the screen are their edges clean. Three sizes: of the labels, of what
  // stands out and of the numbers
  const d = window.devicePixelRatio || 1, g = 8 / d, a = Math.min(13, Math.max(7.5, window.innerHeight * 0.0145)), n = Math.ceil((0.9 * a) / g) * g, talla = (f: number): string => `${Math.max(n, Math.round((a * f) / g) * g)}px`;
  e.style.setProperty('--nes', `${n}px`); e.style.setProperty('--nes2', talla(1.4)); e.style.setProperty('--nes3', talla(1.62));
  // the unit of the boxes and the thickness of their edges, in whole pixels of the screen too
  const entero = (v: number): string => `${Math.max(1, Math.round(v * d)) / d}px`; e.style.setProperty('--u', entero(regla.px * 0.45 + 0.9)); e.style.setProperty('--b', entero(Math.max(2, regla.px * 0.9)));
  // one square of the icon of the app in the steps to install it: it has 90, for a box of 34 units
  e.style.setProperty('--ic', `${Math.max(1, Math.round((34 * Math.round((regla.px * 0.45 + 0.9) * d)) / 90)) / d}px`);
  // one square of the little heads, a bit smaller than those of the scene
  e.style.setProperty('--kh', entero(regla.px * 0.8));
  // one square of the small signs of the match (the star, 7 of them in the 10 px of its bar, and the pause, 24 in 48), a whole number of pixels of the screen
  e.style.setProperty('--p1', `${Math.max(1, Math.floor((10 * d) / 7)) / d}px`); e.style.setProperty('--p2', `${Math.max(1, Math.round(2 * d)) / d}px`); return regla.px;
}

// ------------------------------------------------------------------------------------------------ shapes with whole pixels
/** The grain: how big the pixels of the shapes are, px. A scene with a giant in it is drawn with a grain in keeping with his (half of it), so that
 *  the whole picture is seen from as near as he is and there are no fine edges next to his big squares. */
let GRANO = 1;
/** The grain of what goes with a footballer drawn `k` times his size: half of his pixel, or the whole of it when it has no half. */
export const granoDeGigante = (k: number): number => (k % 2 ? k : Math.max(1, k / 2));
export function conGrano(u: number, f: () => void): void { const antes = GRANO; GRANO = Math.max(1, Math.round(u)); try { f(); } finally { GRANO = antes; } }
/** The nearest line of the grid of the grain. */
const red = (v: number): number => Math.round(v / GRANO) * GRANO;
export const caja = (c: C, col: string, x: number, y: number, w: number, h: number): void => { c.fillStyle = col; const X = red(x), Y = red(y); c.fillRect(X, Y, GRANO > 1 ? red(x + w) - X : Math.round(w), GRANO > 1 ? red(y + h) - Y : Math.round(h)); };
/** The rows of the grid between two heights, inside the canvas (and a little over its edges, for the pictures that shake). */
function filas(c: C, y0: number, y1: number, f: (y: number, medio: number) => void): void { for (let y = Math.max(-GRANO * 4, red(y0)); y < Math.min(c.canvas.height + GRANO * 4, red(y1)); y += GRANO) f(y, GRANO > 1 ? y + GRANO / 2 : y); }
/** Row by row from `y0` to `y1`, from one slanted edge to the other. */
export function banda(c: C, y0: number, y1: number, izq: (y: number) => number, der: (y: number) => number, col: string): void {
  c.fillStyle = col; filas(c, y0, y1, (y, m) => { const a = red(izq(m)), b = red(der(m)); if (b > a) c.fillRect(a, y, b - a, GRANO); });
}
/** Where the edges of a polygon cross the height `Y`, from left to right. */
function cortes(p: readonly number[], Y: number, xs: number[]): number[] {
  xs.length = 0; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] <= Y) !== (p[j + 1] <= Y)) xs.push(p[i] + ((Y - p[i + 1]) * (p[j] - p[i])) / (p[j + 1] - p[i + 1])); return xs.sort((a, b) => a - b);
}
/** Any polygon (x, y, x, y...), without a soft edge. */
export function poligono(c: C, p: readonly number[], col: string): void {
  let y0 = Infinity, y1 = -Infinity; for (let i = 1; i < p.length; i += 2) { y0 = Math.min(y0, p[i]); y1 = Math.max(y1, p[i]); }
  c.fillStyle = col; const xs: number[] = [], G = GRANO, fin = Math.min(c.canvas.height + (G > 1 ? G * 4 : 0), Math.ceil(y1));
  for (let y = Math.max(G > 1 ? -G * 4 : 0, Math.floor(y0 / G) * G); y < fin; y += G) {
    cortes(p, y + G / 2, xs); for (let i = 0; i + 1 < xs.length; i += 2) { const a = red(xs[i]), b = red(xs[i + 1]); if (b > a) c.fillRect(a, y, b - a, G); }
  }
}
/** Only what is between the two edges is drawn by `f`. */
export function recorte(c: C, y0: number, y1: number, izq: (y: number) => number, der: (y: number) => number, f: () => void): void {
  c.save(); c.beginPath(); filas(c, y0, y1, (y, m) => { const a = red(izq(m)), b = red(der(m)); if (b > a) c.rect(a, y, b - a, GRANO); });
  c.clip(); f(); c.restore();
}
/** The burst of a blow: a star of `n` points. */
export function estallido(c: C, x: number, y: number, r: number, n: number, giro: number, col: string, dentro = 0.42): void {
  if (r < 1) return; const p: number[] = [];
  for (let i = 0; i < n * 2; i++) { const a = giro + (i / (n * 2)) * Math.PI * 2, q = i % 2 ? r * dentro : r * (0.78 + 0.22 * azar(i * 3.1 + n)); p.push(x + Math.cos(a) * q, y + Math.sin(a) * q); }
  poligono(c, p, col);
}
/** A stroke from one point to another that is `w0` px thick where it begins and `w1` where it ends, and never less than a pixel of the grain: it
 *  does not break into dots however thin it is. */
export function trazo(c: C, x0: number, y0: number, x1: number, y1: number, w0: number, w1: number, col: string): void {
  const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy), G = GRANO, W = c.canvas.width, H = c.canvas.height, M = G * 4; if (L < 0.5) return; c.fillStyle = col;
  const echado = Math.abs(dx) >= Math.abs(dy), n = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / G), ancha = echado ? L / Math.abs(dx) : L / Math.abs(dy);
  for (let i = 0; i <= n; i++) {
    const u = i / n, x = x0 + dx * u, y = y0 + dy * u; if (x < -M || x > W + M || y < -M || y > H + M) continue;
    const w = Math.max(G, red((w0 + (w1 - w0) * u) * ancha)); if (echado) c.fillRect(red(x), red(y - w / 2), G, w); else c.fillRect(red(x - w / 2), red(y), w, G);
  }
}
/** Lines that run away from (`x`, `y`), as in a manga: `r` is where they begin. */
export function fugas(c: C, x: number, y: number, r: number, n: number, fase: number, col: string, grueso = 5): void {
  const R = Math.hypot(c.canvas.width, c.canvas.height);
  for (let i = 0; i < n; i++) { const a = ((i + azar(i + fase * 17) * 0.7) / n) * Math.PI * 2, q = r * (0.85 + azar(i * 7 + fase * 5) * 0.6), X = Math.cos(a), Y = Math.sin(a); trazo(c, x + X * q, y + Y * q, x + X * R, y + Y * R, 0, grueso * (0.4 + azar(i * 3 + fase)) * 2, col); }
}
/** The air that rushes past: `v` px a second to the left (or to the right if it is negative). */
export function aire(c: C, t: number, y0: number, y1: number, v: number, n: number, col: string, largo = 60, alto = 2, incl = 0): void {
  const W = c.canvas.width, vuelta = W + largo * 3, G = GRANO; c.fillStyle = col;
  for (let i = 0; i < n; i++) { const l = largo * (0.5 + azar(i * 5.3 + 1)), k = 0.7 + azar(i * 2.7) * 0.7, x = ((((azar(i) * vuelta - t * v * k) % vuelta) + vuelta) % vuelta) - largo * 1.5, y = y0 + azar(i * 9.1 + 4) * (y1 - y0), h = Math.max(G, red(1 + Math.floor(azar(i * 4.4) * alto)));
    if (!incl) c.fillRect(red(x), red(y), red(l), h); else for (let q = 0, p = Math.max(4, G * 2); q < l; q += p) c.fillRect(red(x + q), red(y - q * incl), p, h); }
}
/** The rays that turn behind something great. */
const ANG = new Map<string, { a: Uint16Array; r: Uint16Array; im: ImageData; cv: HTMLCanvasElement }>();
export function rayos(c: C, cx: number, cy: number, giro: number, n: number, cols: readonly number[], centro?: { r: number; col: number }): void {
  const G = GRANO, W = Math.ceil(c.canvas.width / G), H = Math.ceil(c.canvas.height / G), X = Math.round(cx / G), Y = Math.round(cy / G), k = `${W}x${H}:${X},${Y}`; let m = ANG.get(k);
  if (!m) {
    if (ANG.size > 5) ANG.delete(ANG.keys().next().value!);
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; m = { a: new Uint16Array(W * H), r: new Uint16Array(W * H), im: new ImageData(W, H), cv };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { m.a[y * W + x] = (Math.atan2(y - Y + 0.5, x - X + 0.5) / (Math.PI * 2) + 0.5) * 3600; m.r[y * W + x] = Math.hypot(x - X, y - Y); }
    ANG.set(k, m);
  }
  const tono = (v: number): number => 0xff000000 | ((v & 255) << 16) | (v & 0xff00) | (v >> 16), lut = new Uint32Array(3601), o = new Uint32Array(m.im.data.buffer), g = ((giro % 1) + 1) % 1;
  for (let i = 0; i <= 3600; i++) lut[i] = tono(cols[Math.floor((((i / 3600 + g) % 1) * n)) % cols.length]);
  for (let i = 0; i < o.length; i++) o[i] = lut[m.a[i]];
  // (the sun in the middle: a flat disc and the ring of its light, with no dots between them)
  if (centro) { const q = tono(centro.col), aro = tono(mezcla(cols[0], centro.col, 0.5)), R = centro.r / G; for (let i = 0; i < o.length; i++) if (m.r[i] < R * 1.4) o[i] = m.r[i] < R ? q : aro; }
  if (G === 1) { c.putImageData(m.im, 0, 0); return; }
  m.cv.getContext('2d')!.putImageData(m.im, 0, 0); nitido(c).drawImage(m.cv, 0, 0, W * G, H * G);
}
const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** A sheet of dots (4 x 4) that covers `k` (0 to 1) of what is under it: the shades of a screen with few colours. */
const PUNTOS = new Map<string, HTMLCanvasElement>();
function punteado(col: number, n: number): HTMLCanvasElement {
  const G = GRANO, k = `${col}_${n}_${G}`; let o = PUNTOS.get(k); if (o) return o;
  o = document.createElement('canvas'); o.width = o.height = 4 * G; const x = o.getContext('2d')!; x.fillStyle = css(col); for (let i = 0; i < 16; i++) if (BAY[i] < n) x.fillRect((i & 3) * G, (i >> 2) * G, G, G); PUNTOS.set(k, o); return o;
}
export function trama(c: C, col: number, k: number, x: number, y: number, w: number, h: number): void {
  const n = Math.round(clamp01(k) * 16); if (!n) return; if (n >= 16) { caja(c, css(col), x, y, w, h); return; }
  const X = red(x), Y = red(y); c.fillStyle = c.createPattern(punteado(col, n), 'repeat')!; c.fillRect(X, Y, red(x + w) - X, red(y + h) - Y);
}
/** The flash of a blow as solid boxes (x, y, w, h, x, y...) of `G` px: `k` from 1 (all of a picture of `W`x`H`) to 0 (none). It opens from (`x`, `y`) as
 *  a star that runs to the edges: neither a veil nor a sheet of dots, that wash the picture out. Pure. */
export function cajasDestello(k: number, W: number, H: number, x: number, y: number, G = 1): number[] {
  if (k <= 0) return []; const M = 24, cuad = (v: number): number => Math.round(v / G) * G, o: number[] = []; if (k > 0.85) return [-M, -M, W + M * 2, H + M * 2];
  const R = (1 - k / 0.85) * 1.65 * Math.hypot(Math.max(x, W - x), Math.max(y, H - y)), p: number[] = [], xs: number[] = [], n = 13;
  for (let i = 0; i < n * 2; i++) { const a = 0.2 + (i / n) * Math.PI, q = i % 2 ? R * 0.62 : R * (0.85 + 0.15 * azar(i * 3.1)); p.push(x + Math.cos(a) * q, y + Math.sin(a) * q); }
  for (let Y = cuad(-M); Y < H + M; Y += G) { let X = cuad(-M); cortes(p, Y + G / 2, xs).forEach((v, i) => { const b = cuad(v); if (i % 2) X = Math.max(X, b); else if (b > X) o.push(X, Y, b - X, G); }); if (W + M > X) o.push(X, Y, W + M - X, G); }
  return o;
}
/** The flash of a blow on a scene. */
export function destello(c: C, k: number, col = 0xffffff, x = c.canvas.width / 2, y = c.canvas.height / 2): void {
  const q = cajasDestello(k, c.canvas.width, c.canvas.height, x, y, GRANO); c.fillStyle = css(col); for (let i = 0; i < q.length; i += 4) c.fillRect(q[i], q[i + 1], q[i + 2], q[i + 3]);
}
/** From nothing at `y0` to a colour at `y1` in a few flat steps, each edge of the steps with its own row of dots. */
export function velo(c: C, col: number, x: number, w: number, y0: number, y1: number, max = 1, n = 7): void {
  const d = (y1 - y0) / n, G = GRANO; c.fillStyle = css(col, 1 - (1 - max) ** (1 / n));
  // (each step lies over the ones before it, so they add up to `max`)
  for (let i = 0; i < n; i++) { const y = red(y0 + i * d), h = red(Math.abs(y1 - y)), top = d > 0 ? y : y - h; c.fillRect(red(x), top, red(w), h); const f = d > 0 ? y - G : y; for (let q = red(x) + (i & 1) * G; q < x + w; q += 2 * G) c.fillRect(q, f, G, G); }
}
/** The same in solid colours, for what goes behind a giant: from the first of `cols` at `y0` to the last one at `y1`, with a row of dots between
 *  each two. Nothing shows through. */
export function escalones(c: C, cols: readonly number[], x: number, w: number, y0: number, y1: number): void {
  const G = GRANO, d = (y1 - y0) / cols.length;
  cols.forEach((col, i) => { const y = red(y0 + i * d); caja(c, css(col), x, y, w, y1 - y); for (let q = red(x) + (i & 1) * G; q < x + w; q += 2 * G) c.fillRect(q, y - G, G, G); });
}
/** What goes behind a giant, as in a poster: the stripes that run, the burst behind his head and the steps down to the dark at his feet. All of it in
 *  solid colours and with the grain of the scene; `entre` draws what goes over the stripes and under the burst. */
export interface Poster {
  col: { c: number; d: number; l: number }; /** The box it fills. */ x: number; w: number; y0: number; y1: number;
  /** The middle of the burst, how big it is and how much it has turned. */ cx: number; cy: number; r: number; giro?: number; n?: number;
  /** How far the stripes have run, px, and to which side they lean. */ fase?: number; dir?: 1 | -1; ancho?: number;
  /** From which row it goes down to the dark. */ desde?: number;
}
export function poster(c: C, p: Poster, entre?: () => void): void {
  const { col, x, w, y0, y1 } = p, dir = p.dir ?? 1, a = p.ancho ?? 21, paso = Math.round(a * 2.57), off = ((((p.fase ?? 0) * dir) % paso) + paso) % paso, cae = dir * (y1 - y0) * 0.5, n = p.n ?? 16, giro = p.giro ?? 0;
  caja(c, css(col.c), x, y0, w, y1 - y0); for (let X = x - Math.max(0, cae) - paso + off; X < x + w - Math.min(0, cae); X += paso) poligono(c, [X, y0, X + a, y0, X + a + cae, y1, X + cae, y1], css(mezcla(col.c, col.l, 0.2)));
  entre?.();
  estallido(c, p.cx, p.cy, p.r, n, giro, css(mezcla(col.c, col.l, 0.75)), 0.66); estallido(c, p.cx, p.cy, p.r * 0.78, n, -giro * 1.25, css(mezcla(col.l, 0xffffff, 0.6)), 0.66);
  if (p.desde !== undefined) escalones(c, [mezcla(col.c, col.d, 0.55), mezcla(col.c, col.d, 0.8), col.d], x, w, p.desde, y1);
}

// ------------------------------------------------------------------------------------------------ what flies: also a function of the time
export interface Chorro { n: number; x: number; y: number; v: readonly [number, number]; ang: readonly [number, number]; g?: number; dur: number; cols: readonly number[]; s?: number; semilla?: number; /** Where they stop falling. */ piso?: number; f?: 'px' | 'cruz' | 'papel' | 'bola' }
/** The sparks, dust or bits of paper of a blow, `t` seconds after it. Angles in turns (0 to the right, 0.75 up). */
export function chispas(c: C, t: number, k: Chorro): void {
  if (t < 0 || t > k.dur) return; const S = k.semilla ?? 1, s = k.s ?? 2, U = GRANO;
  for (let i = 0; i < k.n; i++) {
    const vida = k.dur * (0.55 + azar(i * 3.3 + S) * 0.45), u = t / vida; if (u > 1) continue;
    const a = lerp(k.ang[0], k.ang[1], azar(i * 1.7 + S * 3)) * Math.PI * 2, v = lerp(k.v[0], k.v[1], azar(i * 2.9 + S * 5)), fr = (1 - Math.exp(-2.2 * t)) / 2.2;
    const x = k.x + Math.cos(a) * v * fr; let y = k.y + Math.sin(a) * v * fr + ((k.g ?? 0) * t * t) / 2; if (k.piso !== undefined && y > k.piso) y = k.piso;
    c.fillStyle = css(k.cols[Math.floor(azar(i * 7.1 + S) * k.cols.length)]); const X = red(x), Y = red(y), z = Math.max(1, Math.round((s * (1 - u * 0.75)) / U)) * U;
    if (k.f === 'cruz') { if (Math.floor(t * 14 + i) % 3 === 0) c.fillRect(X, Y, U, U); else { c.fillRect(X - z, Y, z * 2 + U, U); c.fillRect(X, Y - z, U, z * 2 + U); } }
    else if (k.f === 'papel') { const q = Math.floor(t * 9 + i * 1.3) % 4; c.fillRect(red(X + Math.sin(t * 4 + i) * 5), Y, (q === 1 ? 1 : 2 + (U > 1 ? 0 : i % 2)) * U, (q === 3 ? 1 : U > 1 ? 2 : 3) * U); }
    else if (k.f === 'bola') { c.fillRect(X - z + U, Y - z, z * 2 - 2 * U || U, z * 2); c.fillRect(X - z, Y - z + U, z * 2, z * 2 - 2 * U || U); }
    else c.fillRect(X - (U > 1 ? 0 : z >> 1), Y - (U > 1 ? 0 : z >> 1), z, z);
  }
}
/** The shadow under someone: an oval. */
export function sombra(c: C, x: number, y: number, rx: number, ry: number, a = 0.35): void { c.fillStyle = css(0x0b0724, a); const G = GRANO; for (let j = -ry; j <= ry; j += G) { const w = red(rx * Math.sqrt(Math.max(0, 1 - (j / (ry + 0.5)) ** 2))); c.fillRect(red(x) - w, red(y) + j, w * 2, G); } }

// ------------------------------------------------------------------------------------------------ people
/** A browser smooths what it makes bigger unless the canvas says no, and a new canvas, or one that changes its size, says yes again: everything
 *  that draws a picture here says no first, so there is no scene where a footballer can come out blurred. */
export const nitido = (c: C): C => { c.imageSmoothingEnabled = false; return c; };
/** Somebody with his sheet, ready to be drawn. */
export interface Actor { id: string; img: CanvasImageSource; meta: CastMeta }
const GENTE = new Map<string, Actor>();
/** Somebody in the outfit he wears, or in another one. */
export function actor(game: Phaser.Game, id: string, traje = services.ropa?.(id) ?? 'base'): Actor | null {
  const meta = castMeta(game, id), k = castKey(id); if (!meta || !game.textures.exists(k)) return null;
  const key = outfitAtlas(game, k, id, traje), img = game.textures.get(key).getSourceImage() as CanvasImageSource; let a = GENTE.get(key);
  if (a?.img !== img) { a = { id: key, meta, img }; GENTE.set(key, a); }
  return a;
}
/** The sheets have changed (the settings change the footballers): lets go of the ones from before. */
export const olvidaGente = (): void => { GENTE.clear(); SIL.clear(); CARAS.clear(); };
/** The first of these animations that his sheet has (the dog and the footballers of before do not have them all). */
export const cual = (a: Actor, ...n: string[]): AnimMeta => { for (const k of n) if (a.meta.anims[k]) return a.meta.anims[k]; return a.meta.anims.idle_right ?? Object.values(a.meta.anims)[0]; };
/** The pose of an animation `t` seconds after it began: it goes round, or stays in the last one. */
export const pose = (m: AnimMeta, t: number, fps = m.fps): number => { const i = Math.max(0, Math.floor(t * fps)); return m.loop ? i % m.frames : Math.min(i, m.frames - 1); };
/** Pose `i` of an animation with his feet at (`x`, `y`), `k` times his size. A negative `k` looks to the other side. `sx`, `sy` squash him: he
 *  gains or loses whole rows and columns of his own pixels, which stay square. */
let molde: HTMLCanvasElement | null = null;
export function pon(c: C, a: Actor, m: AnimMeta, i: number, x: number, y: number, k: number, sx = 1, sy = 1): void {
  const [cw, ch] = a.meta.cell, [px, py] = a.meta.pivot, q = cellOf(m, i), K = Math.abs(k), w = Math.round(cw * sx), h = Math.round(ch * sy); let im = a.img, X = (q % a.meta.cols) * cw, Y = Math.floor(q / a.meta.cols) * ch;
  if (w !== cw || h !== ch) { molde ??= document.createElement('canvas'); if (molde.width < w || molde.height < h) { molde.width = Math.max(molde.width, w); molde.height = Math.max(molde.height, h); } const z = nitido(molde.getContext('2d')!); z.clearRect(0, 0, molde.width, molde.height); z.drawImage(a.img, X, Y, cw, ch, 0, 0, w, h); im = molde; X = Y = 0; }
  const izq = Math.round(px * sx) * K, top = Math.round(y) - Math.round(py * sy) * K; nitido(c);
  if (k > 0) c.drawImage(im, X, Y, w, h, Math.round(x) - izq, top, w * K, h * K);
  else { c.save(); c.translate(Math.round(x), 0); c.scale(-1, 1); c.drawImage(im, X, Y, w, h, -izq, top, w * K, h * K); c.restore(); }
}
/** The same pose in one colour: the ghosts of a fast move and the black and white of a blow. */
const SIL = new Map<string, HTMLCanvasElement>();
export function silueta(c: C, a: Actor, m: AnimMeta, i: number, x: number, y: number, k: number, col: number): void {
  const [cw, ch] = a.meta.cell, [px, py] = a.meta.pivot, q = cellOf(m, i), key = `${a.id}_${a.meta.estilo ?? ''}_${q}_${col}`; let o = SIL.get(key);
  if (!o) { o = document.createElement('canvas'); o.width = cw; o.height = ch; const z = o.getContext('2d')!; z.drawImage(a.img, (q % a.meta.cols) * cw, Math.floor(q / a.meta.cols) * ch, cw, ch, 0, 0, cw, ch); z.globalCompositeOperation = 'source-in'; z.fillStyle = css(col); z.fillRect(0, 0, cw, ch); if (SIL.size > 80) SIL.delete(SIL.keys().next().value!); SIL.set(key, o); }
  const K = Math.abs(k); nitido(c);
  if (k > 0) c.drawImage(o, Math.round(x) - px * K, Math.round(y) - py * K, cw * K, ch * K); else { c.save(); c.translate(Math.round(x), 0); c.scale(-1, 1); c.drawImage(o, -px * K, Math.round(y) - py * K, cw * K, ch * K); c.restore(); }
}
/** The same pose in a few tones, from the darkest of his colours to the lightest: two for the page of a manga, three for somebody in the dark. */
export function tonos(c: C, a: Actor, m: AnimMeta, i: number, x: number, y: number, k: number, cols: readonly number[], cortes: readonly number[] = [116]): void {
  const [cw, ch] = a.meta.cell, [px, py] = a.meta.pivot, q = cellOf(m, i), key = `${a.id}_${a.meta.estilo ?? ''}_${q}_t${cols.join()}`; let o = SIL.get(key);
  if (!o) {
    o = document.createElement('canvas'); o.width = cw; o.height = ch; const z = o.getContext('2d')!; z.drawImage(a.img, (q % a.meta.cols) * cw, Math.floor(q / a.meta.cols) * ch, cw, ch, 0, 0, cw, ch); const im = z.getImageData(0, 0, cw, ch), d = im.data;
    for (let j = 0; j < d.length; j += 4) { if (d[j + 3] < 128) { d[j + 3] = 0; continue; } const l = d[j] * 0.3 + d[j + 1] * 0.59 + d[j + 2] * 0.11, v = cols[cortes.filter((n) => l > n).length]; d[j] = v >> 16; d[j + 1] = (v >> 8) & 255; d[j + 2] = v & 255; d[j + 3] = 255; }
    z.putImageData(im, 0, 0); if (SIL.size > 80) SIL.delete(SIL.keys().next().value!); SIL.set(key, o);
  }
  nitido(c).drawImage(o, Math.round(x) - px * k, Math.round(y) - py * k, cw * k, ch * k);
}
/** In ink: only black and white (`inv`: a white drawing on a black page). */
export const tinta = (c: C, a: Actor, m: AnimMeta, i: number, x: number, y: number, k: number, inv = false): void => tonos(c, a, m, i, x, y, k, inv ? [0xffffff, 0x0b0724] : [0x0b0724, 0xffffff]);
/** The face of somebody (view/caras.ts), kept: `planta` makes it a giant. */
const CARAS = new Map<string, HTMLCanvasElement>();
export function cara(a: Actor, g: Gesto, filas = 30): HTMLCanvasElement {
  const key = `${a.id}_${a.meta.estilo ?? ''}_${g}_${filas}`; let o = CARAS.get(key); if (!o) { o = busto(a.img, a.meta, g, filas); if (CARAS.size > 40) CARAS.delete(CARAS.keys().next().value!); CARAS.set(key, o); } return o;
}
/** A picture with its middle at `x` and its foot at `y`, looking to the other side if `espejo`, `k` times bigger: always a whole number, so that
 *  every pixel is a square like the others. The punch of a blow is one time more, not a fraction. A giant has his black line round him and nothing
 *  stuck to it: a shadow one square wide fills the steps of the line with a middle tone, and looks like a smoothed edge. */
export function planta(c: C, o: CanvasImageSource & { width: number; height: number }, x: number, y: number, espejo = false, k = 1): void {
  const K = Math.max(1, Math.round(k)), w = o.width * K, h = o.height * K, X = Math.round(x) - (w >> 1), Y = Math.round(y) - h;
  nitido(c); if (!espejo) c.drawImage(o, X, Y, w, h); else { c.save(); c.translate(X + w, Y); c.scale(-1, 1); c.drawImage(o, 0, 0, w, h); c.restore(); }
}

// ------------------------------------------------------------------------------------------------ words and the ball
const LETRAS = new Map<string, HTMLCanvasElement>();
/** A word in the letters of the game (view/letras.ts), kept. */
export function palabra(txt: string, L: Letra): HTMLCanvasElement {
  const k = `${txt}|${L.k}|${L.bandas.join()}|${L.tinta}|${L.borde}|${L.sombra}|${L.inclina}|${L.colTinta}|${L.colBorde}|${L.suelta}`; let o = LETRAS.get(k);
  if (!o) { o = letrero(txt, L); if (LETRAS.size > 60) LETRAS.delete(LETRAS.keys().next().value!); LETRAS.set(k, o); } return o;
}
/** A drawing as a piece of the page, with squares of `px` px. It gets the empty rows and columns it needs to measure whole px of the page (core/layout.ts, `tanda`). */
export function enPagina(o: HTMLCanvasElement, px: number): HTMLCanvasElement {
  const W = cuadros(o.width * px, px), H = cuadros(o.height * px, px); let q = o; if (W !== o.width || H !== o.height) { q = document.createElement('canvas'); q.width = W; q.height = H; q.getContext('2d')!.drawImage(o, 0, 0); }
  q.style.width = `${+(W * px).toFixed(4)}px`; return q;
}
/** The same for a page: the word without the empty rows round it, as big as the pixels of the scene (`--px`). It says nothing to whoever does not see it. */
const IMGS = new Map<string, string>();
export function letrasHtml(txt: string, L: Letra, clase = 'let'): string {
  const k = `${txt}|${JSON.stringify(L)}|${clase}`; let h = IMGS.get(k); if (h) return h;
  const o = palabra(txt, L), W = o.width, H = o.height, d = o.getContext('2d')!.getImageData(0, 0, W, H).data; let x0 = W, x1 = 0, y0 = H, y1 = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const w = Math.max(1, x1 - x0 + 1), a = Math.max(1, y1 - y0 + 1), t = document.createElement('canvas'); t.width = w; t.height = a; t.getContext('2d')!.drawImage(o, -x0, -y0);
  h = `<img class="${clase}" alt="" src="${t.toDataURL()}" style="width:calc(${w} * var(--px, 2px));height:calc(${a} * var(--px, 2px))">`; IMGS.set(k, h); return h;
}
/** The colours of the side of each kingdom (its middle tone, a dark one and a light one), and of the family. */
export const LADOS: Record<string, { c: number; d: number; l: number }> = { familia: { c: 0x2a5bd7, d: 0x132961, l: 0x6f9cff }, bosque: { c: 0xf07a1e, d: 0x8a3c0c, l: 0xffb060 }, arrecife: { c: 0x1a8fb0, d: 0x0b4258, l: 0x6fdcec }, nubes: { c: 0x7a4fd0, d: 0x3f2380, l: 0xb59cf4 }, volcan: { c: 0xda251d, d: 0x6e100c, l: 0xff7a5e } };
export const ORO = [0xfff6b8, 0xffd447, 0xff9a2e] as const, NIEVE = [0xffffff, 0xe6f2ff, 0x9fd0ff] as const;
/** The letters of the title of a screen or a window. */
export const LETRERO: Letra = { k: 2, bandas: ORO, tinta: 2, borde: 1, sombra: 2, inclina: 0.16 };
/** Writes it with the middle of its capitals at (`x`, `y`): in the middle (0), from `x` to the right (-1) or up to `x` (1). `z`: about how much
 *  bigger it is in a slam (its pixels grow by whole px, so they are never uneven). */
export function escribe(c: C, txt: string, L: Letra, x: number, y: number, lado: -1 | 0 | 1 = 0, z = 1): HTMLCanvasElement {
  const o = palabra(txt, L), g = granoDe(L.k), Z = z === 1 ? 1 : Math.max(1, Math.round(g * z)) / g, w = o.width * Z, h = o.height * Z, m = medioLetrero(L) * Z;
  nitido(c).drawImage(o, Math.round(lado === 0 ? x - w / 2 : lado < 0 ? x : x - w), Math.round(y - m), Math.round(w), Math.round(h)); return o;
}
/** The biggest size (of those given) at which the word fits in `max` px. */
export function talla(txt: string, max: number, ks: readonly (1 | 2 | 3 | 4 | 6)[], L: Omit<Letra, 'k'>): Letra { let r: Letra = { ...L, k: ks[ks.length - 1] }; for (const k of ks) { r = { ...L, k }; if (palabra(txt, r).width <= max) return r; } return r; }

const BOLAS = new Map<number, { cv: HTMLCanvasElement; im: ImageData }>();
/** The ball with its middle at (`x`, `y`): radius `r` px of the drawing, `k` times bigger, turned `giro` radians round the axis (`ex`, `ey`). */
export function balon(c: C, x: number, y: number, r: number, k = 1, giro = 0, forma: Omit<BallShape, 'r'> = {}, pal: BallPal = PAL_BALL, eje: readonly [number, number, number] = [0.25, 0.1, 1]): void {
  const n = r <= 12 ? 40 : r <= 24 ? 72 : r <= 40 ? 120 : 176; let b = BOLAS.get(n);
  if (!b) { const cv = document.createElement('canvas'); cv.width = cv.height = n; b = { cv, im: new ImageData(n, n) }; BOLAS.set(n, b); }
  const q = Math.hypot(...eje) || 1; paintBall(b.im.data, n, rotate(FACING, eje[0] / q, eje[1] / q, eje[2] / q, giro), { r, ...forma }, pal); b.cv.getContext('2d')!.putImageData(b.im, 0, 0);
  nitido(c).drawImage(b.cv, Math.round(x) - (n * k) / 2, Math.round(y) - (n * k) / 2, n * k, n * k);
}
/** A picture of public/assets, `ok` once it is in. */
export function foto(url: string): HTMLImageElement { const i = new Image(); i.src = url; return i; }
export const lista = (i: HTMLImageElement | null | undefined): i is HTMLImageElement => !!i && i.complete && i.naturalWidth > 0;
