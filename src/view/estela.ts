import Phaser from 'phaser';
import type { CastMeta } from './cast';

/** La estela of Nekketsu, made by code: the crescent a leg, a fist or a head leaves in the air when it strikes, and the star of the contact.
 *  Pure pixels (no antialias, three tones), drawn once per shape and kept as a small sheet. The crescent ends exactly where the sheet of the
 *  player says he strikes (`pega` in his metadata), so the eye goes from the leg to the ball. */

type Rgb = readonly [number, number, number];
/** Three tones, from the core to the edge. */
export type Tono = readonly [Rgb, Rgb, Rgb];
const hex = (c: number): Rgb => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
const mix = (a: Rgb, b: Rgb, k: number): Rgb => [Math.round(a[0] + (b[0] - a[0]) * k), Math.round(a[1] + (b[1] - a[1]) * k), Math.round(a[2] + (b[2] - a[2]) * k)];
const WHITE: Rgb = [255, 255, 255];
export const TONOS = { blanco: [WHITE, hex(0xf1fbff), hex(0xaee4ff)], oro: [WHITE, hex(0xfff2a0), hex(0xffb52e)] } as const satisfies Record<string, Tono>;
/** The tones of a colour (a power): white in the core, the colour at the edge. */
export const tonoDe = (c: number): Tono => [WHITE, mix(hex(c), WHITE, 0.62), hex(c)];

/** How each strike moves: `c` the hip (or the shoulder, or the waist of a header) it turns round, `q` how flat its circle is (1 a circle seen from
 *  the side, less is a turn seen from above), `sweep` the degrees it has covered when it lands (positive: under the body and up in front;
 *  negative: over the head) and `w` how thick it gets, in px. */
export interface Barrido { c: readonly [number, number]; q: number; sweep: number; w: number }
export const BARRIDOS: Record<string, Barrido> = {
  pass: { c: [31, 42], q: 0.72, sweep: 110, w: 4 }, chip: { c: [31, 42], q: 0.85, sweep: 140, w: 5 },
  shot: { c: [30, 41], q: 0.66, sweep: 165, w: 7 }, run_shot: { c: [30, 41], q: 0.66, sweep: 165, w: 7 }, shot_hard: { c: [30, 40], q: 0.7, sweep: 190, w: 9 }, keeper_punt: { c: [30, 40], q: 0.7, sweep: 170, w: 8 },
  volley: { c: [29, 36], q: 0.46, sweep: 200, w: 8 }, air_kick: { c: [29, 36], q: 0.46, sweep: 200, w: 8 }, kick_hit: { c: [30, 40], q: 0.62, sweep: 165, w: 7 },
  spin_kick: { c: [23, 32], q: 1, sweep: -250, w: 9 }, chilena: { c: [39, 30], q: 1, sweep: 135, w: 8 },
  super: { c: [30, 39], q: 0.74, sweep: 215, w: 12 },
};
/** What goes straight (a fist, a shoulder, a head, a slide) leaves lines behind it instead: each ends at (dx, dy) from the point that strikes, and
 *  is `len` px long and `th` thick. */
export const EMPUJES: Record<string, readonly (readonly [dx: number, dy: number, len: number, th: number])[]> = {
  punch: [[-3, 0, 12, 5], [-12, -7, 12, 1], [-12, 6, 12, 1]], elbow: [[-29, -5, 14, 2], [-30, 1, 20, 3], [-29, 7, 12, 2]], tackle: [[-29, -5, 14, 2], [-30, 1, 20, 3], [-29, 7, 12, 2]],
  header: [[-29, -6, 13, 2], [-31, 0, 19, 3], [-30, 6, 12, 2]], dive_header: [[-24, -7, 20, 2], [-42, 3, 14, 3], [-26, 14, 24, 2]],
  slide: [[-34, -9, 14, 2], [-38, -3, 18, 3], [-36, 3, 12, 2]],
};
/** The sheet: four frames of `LADO` px, with the feet of the player at `PIE`. */
const LADO = 112, PIE = [56, 80] as const, CUADROS = 4;
/** Which stretch of the sweep is left in each frame (the tail catches up with the head), how thick, and how much of it is eaten away. */
const VIDA = [[0, 1, 1, 0], [0.34, 1.06, 0.9, 0], [0.66, 1.14, 0.6, 1], [0.9, 1.2, 0.4, 2]] as const;

/** Paints frame `f` of a crescent into `d` (RGBA, `LADO` px wide): it ends at (px, py), in px of the cell of the player with his feet at `pivot`. Pure. */
export function pintaBarrido(d: Uint8ClampedArray, ancho: number, x0: number, b: Barrido, punto: readonly [number, number], pivot: readonly [number, number], tono: Tono, f: number): void {
  const cx = b.c[0] - pivot[0] + PIE[0], cy = b.c[1] - pivot[1] + PIE[1], hx = punto[0] - b.c[0], hy = (punto[1] - b.c[1]) / b.q;
  const R = Math.hypot(hx, hy) + 2, head = Math.atan2(hy, hx), [u0, u1, k, eat] = VIDA[f], sw = (b.sweep * Math.PI) / 180, dir = Math.sign(sw), span = Math.abs(sw);
  for (let y = 0; y < LADO; y++) for (let x = 0; x < LADO; x++) {
    const dx = x + 0.5 - cx, dy = (y + 0.5 - cy) / b.q, r = Math.hypot(dx, dy);
    if (r > R || r < R - b.w - 1) continue;
    // how far along the sweep it is: 0 where it began, 1 at the ball (the angle runs backwards from the head)
    let a = (Math.atan2(dy, dx) - head) * dir; while (a < -Math.PI * 0.35) a += Math.PI * 2;
    const u = 1 - a / span;
    if (u < u0 || u > u1) continue;
    const v = (u - u0) / (u1 - u0), th = Math.max(1, b.w * k * Math.pow(v, 0.85) * Math.min(1, (1 - v) * 7 + 0.4)), in_ = R - r;
    if (in_ > th) continue;
    if (eat === 1 && v < 0.6 && (x + y) % 2) continue;
    if (eat === 2 && (x + y * 2) % 3) continue;
    const t = in_ < th * 0.45 ? 0 : in_ < th * 0.78 ? 1 : 2, c = tono[v < 0.25 ? 2 : v < 0.45 ? Math.max(1, t) : t], i = (y * ancho + x0 + x) * 4;
    d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
  }
}

/** Paints frame `f` of the lines of something that went straight. Pure. */
export function pintaEmpuje(d: Uint8ClampedArray, ancho: number, x0: number, L: (typeof EMPUJES)[string], punto: readonly [number, number], pivot: readonly [number, number], tono: Tono, f: number): void {
  const px = punto[0] - pivot[0] + PIE[0], py = punto[1] - pivot[1] + PIE[1], [u0, , k, eat] = VIDA[f];
  L.forEach(([dx, dy, len, th], n) => {
    for (let i = 0; i < len; i++) {
      const v = 1 - i / len; if (v < u0 || (eat && (i + n) % (eat + 1))) continue;   // v: 1 at its head, 0 at its tail
      const h = Math.max(1, Math.round(th * k * Math.min(1, v * 1.5))), x = Math.round(px + dx - i), y = Math.round(py + dy - h / 2);
      for (let j = 0; j < h; j++) {
        if (x < 0 || x >= LADO || y + j < 0 || y + j >= LADO) continue;
        const c = tono[v < 0.3 ? 2 : h > 3 && (j === 0 || j === h - 1) ? 1 : 0], q = ((y + j) * ancho + x0 + x) * 4;
        d[q] = c[0]; d[q + 1] = c[1]; d[q + 2] = c[2]; d[q + 3] = 255;
      }
    }
  });
}

/** A star with `n` points: is (x, y) inside it, with the long points at `R`, the short ones at `R2` and the valleys at `r`? */
function enEstrella(x: number, y: number, n: number, R: number, R2: number, r: number, rot: number): boolean {
  let a = (Math.atan2(y, x) - rot) / (Math.PI / n); a = ((a % (2 * n)) + 2 * n) % (2 * n);
  const i = Math.floor(a), f = a - i, tip = (k: number): number => (k % 2 ? r : (k / 2) % 2 ? R2 : R), A = tip(i), B = tip((i + 1) % (2 * n)), w = Math.PI / n;
  // the edge between one corner and the next is a straight line
  const s = Math.sin(w), edge = (A * B * s) / (A * Math.sin(f * w) + B * Math.sin((1 - f) * w));
  return Math.hypot(x, y) <= edge;
}
/** The star of a contact: five frames of `CH` px. `tinta`: with the dark outline of a comic (a blow), or clean (a kick at the ball). */
export const CH = 72; export const CH_CUADROS = 5;
export function pintaChispa(d: Uint8ClampedArray, ancho: number, x0: number, tono: Tono, f: number, R: number, tinta: boolean): void {
  const S = [[0.55, 0.3, 0.3], [1, 0.62, 0.4], [1.12, 0.74, 0.46], [1.2, 0.8, 0.5], [1.3, 0.9, 0.6]][f], rot = 0.2 + (f % 2) * 0.12, m = CH / 2;
  const put = (x: number, y: number, c: Rgb): void => { const i = (y * ancho + x0 + x) * 4; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255; };
  const en = (x: number, y: number, k: number): boolean => enEstrella(x, y, 8, R * S[0] * k, R * S[1] * k, R * S[2] * k, rot);
  for (let y = 0; y < CH; y++) for (let x = 0; x < CH; x++) {
    const X = x + 0.5 - m, Y = y + 0.5 - m;
    if (f <= 2) {
      if (!en(X, Y, 1)) { if (tinta && f && (en(X - 1, Y, 1) || en(X + 1, Y, 1) || en(X, Y - 1, 1) || en(X, Y + 1, 1))) put(x, y, [42, 22, 48]); continue; }
      // it burns out from the middle: full, then hollow
      if (f === 2 && en(X, Y, 0.62)) continue;
      put(x, y, f === 0 || en(X, Y, 0.62) ? tono[0] : en(X, Y, 0.8) ? tono[1] : tono[2]);
    } else {
      // only the tips fly on
      if (!en(X, Y, 1) || en(X, Y, f === 3 ? 0.74 : 0.88) || (f === 4 && (x + y) % 2)) continue;
      put(x, y, f === 3 ? tono[1] : tono[2]);
    }
  }
}

const lista = (scene: Phaser.Scene, key: string, lado: number, n: number, paint: (d: Uint8ClampedArray, ancho: number, x0: number, f: number) => void): string => {
  if (scene.textures.exists(key)) return key;
  const t = scene.textures.createCanvas(key, lado * n, lado)!, c = t.getContext(), im = c.createImageData(lado * n, lado);
  for (let f = 0; f < n; f++) { paint(im.data, lado * n, f * lado, f); t.add(f, 0, f * lado, 0, lado, lado); }
  c.putImageData(im, 0, 0); t.refresh();
  return key;
};
const nombre = (t: Tono): string => t.map((c) => c.join('.')).join('_');

/** The crescent that a player leaves behind him: one picture that goes with him for an eighth of a second. */
export class Estela {
  private img: Phaser.GameObjects.Image | null = null; private t = 9;
  constructor(private scene: Phaser.Scene, private meta: CastMeta) {}
  /** He strikes: `name` the animation, `tono` its colours. */
  lanza(name: string, tono: Tono): void {
    const b = BARRIDOS[name], e = EMPUJES[name], p = this.meta.pega?.[name]; if (!p || (!b && !e)) return;
    const key = lista(this.scene, `estela_${name}_${p[1]}_${p[2]}_${nombre(tono)}`, LADO, CUADROS, (d, w, x, f) => (b ? pintaBarrido(d, w, x, b, [p[1], p[2]], this.meta.pivot, tono, f) : pintaEmpuje(d, w, x, e, [p[1], p[2]], this.meta.pivot, tono, f)));
    this.img ??= this.scene.add.image(0, 0, key).setOrigin(PIE[0] / LADO, PIE[1] / LADO);
    this.img.setTexture(key, 0).setVisible(true); this.t = 0;
  }
  /** Follows him (`x`, `y` the screen point of his feet). `dur`: how long the whole of it lasts. */
  sigue(dt: number, x: number, y: number, flip: boolean, depth: number, dur = 0.13): void {
    if (!this.img?.visible) return;
    const f = Math.floor((this.t / dur) * CUADROS); this.t += dt;
    if (f >= CUADROS) { this.img.setVisible(false); return; }
    this.img.setFrame(f).setPosition(x, y).setFlipX(flip).setDepth(depth);
  }
  destroy(): void { this.img?.destroy(); this.img = null; }
}

/** The stars of the contacts, pooled: at a point of the screen, for a tenth of a second (they stay on the screen while the match is frozen on a blow). */
export class Chispas {
  private vivas: { img: Phaser.GameObjects.Image; t: number; dur: number }[] = []; private libres: Phaser.GameObjects.Image[] = [];
  constructor(private scene: Phaser.Scene) {}
  salta(x: number, y: number, depth: number, R = 18, tono: Tono = TONOS.oro, tinta = false, dur = 0.16, desde = 0): void {
    const key = lista(this.scene, `chispa_${R}_${tinta ? 1 : 0}_${nombre(tono)}`, CH, CH_CUADROS, (d, w, x0, f) => pintaChispa(d, w, x0, tono, f, R, tinta));
    if (this.vivas.length >= 12) this.libres.push(this.vivas.shift()!.img.setVisible(false));
    const img = this.libres.pop() ?? this.scene.add.image(0, 0, key);
    img.setTexture(key, Math.floor(desde * CH_CUADROS)).setOrigin(0.5, 0.5).setPosition(Math.round(x), Math.round(y)).setDepth(depth).setVisible(true).setAlpha(1);
    this.vivas.push({ img, t: desde * dur, dur });
  }
  update(dt: number): void {
    for (let i = this.vivas.length - 1; i >= 0; i--) {
      const v = this.vivas[i], f = Math.floor((v.t / v.dur) * CH_CUADROS); v.t += dt;
      if (f >= CH_CUADROS) { this.libres.push(v.img.setVisible(false)); this.vivas.splice(i, 1); } else v.img.setFrame(f);
    }
  }
  clear(): void { for (const v of this.vivas) this.libres.push(v.img.setVisible(false)); this.vivas = []; }
}
