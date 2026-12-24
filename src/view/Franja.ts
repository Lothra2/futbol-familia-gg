import type Phaser from 'phaser';
import type { CastMeta } from './cast';
import { caraGrande, filasDe, type Gesto } from './caras';
import { letrero, medioLetrero, type Letra } from './letras';

/** The strip of the big moments, as in the manga and the fighting games: a slanted band across the screen in the colour of the moment, the air
 *  running through it, the giant face of whoever does it bursting out of its top edge, and the word. It comes in, holds and leaves in about a
 *  second while the match goes on, where it covers the least: at the foot over the bar of the HUD, or at the top over the scoreboard on a phone. */
export interface Anuncio {
  /** His sheet and which face he makes. */
  hoja: CanvasImageSource; meta: CastMeta; clave: string; gesto: Gesto;
  titulo: string; sub: string; col: number; /** He attacks to the right (1) or to the left (-1). */ dir: 1 | -1; dur: number;
  /** Where he is on the screen (the top of his head and his feet) and how many px the camera can still go up to make room for the strip. */
  cabeza: number; pies: number; sitio: number;
}
type Modo = 'arriba' | 'chica' | 'pie';
const TINTA = 0x1a1230, INCL = 0.05;
/** Half the height of the band, how much bigger the face is and how many rows of the sheet it takes, and the biggest letters, big and small. */
const TALLA = { grande: { alto: 25, cara: 3, filas: 26, k: 3 }, chica: { alto: 17, cara: 2, filas: 26, k: 2 } } as const;
const mezcla = (a: number, b: number, k: number): number => [16, 8, 0].reduce((o, s) => o | (Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * k) << s), 0);
const azar = (n: number): number => { const s = Math.sin(n * 91.7 + 47.3) * 43758.5453; return s - Math.floor(s); };
/** In two lines of about the same length when it has several words. */
export function enDos(t: string): string[] {
  const w = t.split(' '); if (w.length < 2) return [t];
  let best: string[] = [t], d = 1e9;
  for (let i = 1; i < w.length; i++) { const a = w.slice(0, i).join(' '), b = w.slice(i).join(' '), q = Math.max(a.length, b.length); if (q < d) { d = q; best = [a, b]; } }
  return best;
}

/** Where the strip goes: at the foot when the bar of the HUD is there (it covers nothing of the match), else at the top once the camera has gone up
 *  what it can, else a smaller one at the top. Pure. */
export function modoFranja(H: number, pie: number, tactil: boolean, a: { cabeza: number; pies: number; sitio: number }): Modo {
  const T = TALLA.grande.alto;
  if (pie > 0 && a.pies + 14 < H - T * 2 - 22) return 'pie';
  if (a.cabeza + Math.min(a.sitio, SUBE) >= T * 2 + 38) return 'arriba';
  return tactil ? 'chica' : 'pie';
}
/** The most the camera goes up for the strip, px. */
export const SUBE = 40;

export class Franja {
  private fondo: Phaser.GameObjects.Graphics; private borde: Phaser.GameObjects.Graphics;
  private cara: Phaser.GameObjects.Image; private lineas: Phaser.GameObjects.Image[] = []; private nombre: Phaser.GameObjects.Image;
  private a: Anuncio | null = null; private modo: Modo = 'arriba'; private t = 0; private dirs: string[] = []; private medio = [0, 0];
  /** Px of the foot of the screen that the bar of the HUD covers, and whether it is played with the fingers. */
  pie = 0; tactil = false;
  /** Told when it comes in and when it leaves (the scoreboard steps aside). */
  onCambio: ((on: boolean) => void) | null = null;
  constructor(private scene: Phaser.Scene) {
    const fijo = <T extends { setScrollFactor(v: number): T; setDepth(d: number): T; setVisible(v: boolean): T }>(o: T, d: number): T => o.setScrollFactor(0).setDepth(d).setVisible(false);
    this.fondo = fijo(scene.add.graphics(), 3200); this.cara = fijo(scene.add.image(0, 0, '__DEFAULT').setOrigin(0.5, 1), 3201); this.borde = fijo(scene.add.graphics(), 3202);
    for (let i = 0; i < 2; i++) this.lineas.push(fijo(scene.add.image(0, 0, '__DEFAULT').setOrigin(0.5, 0), 3203)); this.nombre = fijo(scene.add.image(0, 0, '__DEFAULT').setOrigin(0.5, 0), 3204);
  }
  get activa(): boolean { return !!this.a; }
  private get talla(): (typeof TALLA)[keyof typeof TALLA] { return this.modo === 'chica' ? TALLA.chica : TALLA.grande; }
  /** Down to which y of the screen it covers when it is at the top; 0 when it is at the foot or there is none. */
  get tapa(): number { return this.a && this.modo !== 'pie' ? this.centro(this.scene.scale.height) + this.talla.alto + 10 : 0; }
  private centro(H: number): number { const S = this.talla; return this.modo === 'pie' ? H - S.alto - 13 : S.cara * S.filas - S.alto + 1; }

  /** A word as a texture (kept: the same powers come back). */
  private letra(txt: string, L: Letra): string {
    const k = `letra_${L.k}_${L.bandas[2]}_${L.tinta}_${txt}`, T = this.scene.textures; if (T.exists(k)) return k;
    if (this.dirs.length > 24) { const old = this.dirs.shift()!; if (T.exists(old) && ![...this.lineas, this.nombre].some((i) => i.texture.key === old)) T.remove(old); }
    T.addCanvas(k, letrero(txt, L)); this.dirs.push(k); return k;
  }

  sale(a: Anuncio): void {
    const W = this.scene.scale.width, T = this.scene.textures; this.modo = modoFranja(this.scene.scale.height, this.pie, this.tactil, a);
    // (at the top of the screen a tall hat is cut a little so that his mouth is always seen)
    const S = this.talla, filas = filasDe(a.meta, S.filas, this.modo === 'pie' ? 8 : 6), k = `cara_${a.clave}_${a.gesto}_${S.cara}_${filas}`;
    if (!T.exists(k)) T.addCanvas(k, caraGrande(a.hoja, a.meta, a.gesto, S.cara, filas));
    this.cara.setTexture(k).setFlipX(a.dir < 0).setVisible(true);
    // the biggest letters that fit next to the face, in one line or in two
    const room = W * 0.7 - S.cara * 10, L = (n: 1 | 2 | 3): Letra => ({ k: n, bandas: [0xffffff, 0xfff3a0, mezcla(a.col, 0xffc82e, 0.5)], tinta: 3, sombra: n, inclina: 0.2 });
    let set: string[] = [], keys: string[] = [], n: 1 | 2 | 3 = 2;
    for (const [ls, q] of [[[a.titulo], 3], [[a.titulo], 2], [enDos(a.titulo), 2], [enDos(a.titulo), 1]] as [string[], 1 | 2 | 3][]) {
      if (q > S.k) continue;
      set = ls; n = q; keys = ls.map((s) => this.letra(s, L(q))); if (keys.every((o) => T.getFrame(o)!.width <= room)) break;
    }
    this.medio = [medioLetrero(L(n)), n];
    this.lineas.forEach((im, i) => { im.setVisible(i < set.length); if (i < set.length) im.setTexture(keys[i]); });
    this.nombre.setTexture(this.letra(a.sub, { k: 1, bandas: [0xffffff, 0xffffff, mezcla(a.col, 0xffffff, 0.55)], tinta: 2, sombra: 1, inclina: 0.2 })).setVisible(!!a.sub && this.modo !== 'chica');
    this.fondo.setVisible(true); this.borde.setVisible(true);
    const was = !!this.a; this.a = a; this.t = 0; if (!was) this.onCambio?.(true);
    this.pinta(W, this.scene.scale.height);
  }
  quita(): void { if (!this.a) return; this.a = null; for (const o of [this.fondo, this.borde, this.cara, this.nombre, ...this.lineas]) o.setVisible(false); this.onCambio?.(false); }
  update(dt: number): void { if (!this.a) return; this.t += dt; if (this.t >= this.a.dur) { this.quita(); return; } this.pinta(this.scene.scale.width, this.scene.scale.height); }

  private pinta(W: number, H: number): void {
    const a = this.a!, S = this.talla, t = this.t, s = a.dir, f = this.fondo.clear(), b = this.borde.clear(), yc = this.centro(H), left = a.dur - t;
    const inn = Math.min(1, t / 0.09), out = left < 0.12 ? 1 - left / 0.12 : 0, h = Math.max(1, Math.round((S.alto + (inn >= 1 && t < 0.15 ? 4 : 0)) * (inn * (2 - inn)) * (1 - out))), fino = h <= S.alto / 2;
    // the band leans up the way he attacks
    const Y = (x: number): number => yc - (x - W / 2) * INCL * s, quad = (g: Phaser.GameObjects.Graphics, x0: number, x1: number, d0: number, d1: number, col: number, al = 1): void => { g.fillStyle(col, al).fillTriangle(x0, Y(x0) + d0, x1, Y(x1) + d0, x0, Y(x0) + d1).fillTriangle(x1, Y(x1) + d0, x0, Y(x0) + d1, x1, Y(x1) + d1); };
    const claro = mezcla(a.col, 0xffffff, 0.45), hondo = mezcla(a.col, TINTA, 0.5);
    quad(f, -4, W + 4, -h - 6, h + 6, TINTA); quad(f, -4, W + 4, -h, h, a.col);
    quad(f, -4, W + 4, h * 0.35, h, hondo, 0.55);
    // the air that runs through it, against the way he goes
    for (let i = 0; i < 22; i++) {
      const v = 520 + 900 * azar(i), len = 50 + 150 * azar(i + 40), span = W + len * 2, x = s > 0 ? W + len - ((t * v + azar(i + 9) * span) % span) : -len + ((t * v + azar(i + 9) * span) % span), d = (azar(i + 70) * 2 - 1) * (h - 3), th = 1 + Math.floor(azar(i + 5) * 3.4);
      if (Math.abs(d) + th < h) quad(f, x, x + len, d, d + th, i % 3 === 0 ? 0xffffff : i % 3 === 1 ? claro : hondo, i % 3 === 0 ? 0.9 : 0.75);
    }
    // the light behind his head
    const w0 = S.cara * 30, e = 1 - (1 - Math.min(1, t / 0.15)) ** 3, xf = s > 0 ? -w0 + (W * 0.2 + w0) * e + t * 12 + out * out * W * 0.6 : W + w0 - (W * 0.2 + w0) * e - t * 12 - out * out * W * 0.6;
    for (let i = 0; i < 9; i++) { const A = -Math.PI + ((i + 0.5) / 9) * Math.PI + Math.sin(t * 6) * 0.04, r = S.alto * 2.4; f.fillStyle(0xffffff, 0.34).fillTriangle(xf, Y(xf) + h, xf + Math.cos(A - 0.09) * r, Math.max(Y(xf) - h, Y(xf) + h + Math.sin(A - 0.09) * r), xf + Math.cos(A + 0.09) * r, Math.max(Y(xf) - h, Y(xf) + h + Math.sin(A + 0.09) * r)); }
    // his head comes out of the band: he shakes while he shouts
    const sh = Math.floor(t * 30) % 2 && t < 0.5 ? 1 : 0;
    this.cara.setPosition(Math.round(xf) + sh, Math.round(Y(xf) + h + 2)).setVisible(!fino);
    quad(b, -4, W + 4, h, h + 3, 0xffffff); quad(b, -4, W + 4, h + 3, h + 7, TINTA);
    // (the top edge goes behind his hair)
    quad(f, -4, W + 4, -h - 3, -h, 0xffffff);
    // the word slams in from the other side
    const L = this.lineas.filter((o) => o.visible), [medio, k] = this.medio, xw = s > 0 ? W * 0.63 : W * 0.37, q = Math.min(1, Math.max(0, (t - 0.05) / 0.13)), dx = (1 - q) ** 2 * W * 0.7 * s - t * 9 * s + out * out * W * 0.7 * s, paso = 12 * k;
    L.forEach((o, i) => { const x = Math.round(xw + dx + (L.length > 1 ? (i ? 10 : -10) * s : 0)); o.setPosition(x, Math.round(Y(x) + (i - (L.length - 1) / 2) * paso - medio)).setAlpha(fino ? 0 : 1); });
    if (this.nombre.visible) { const x = Math.round(xw + dx * 1.3 - s * W * 0.04); this.nombre.setPosition(x, Math.round(this.modo === 'pie' ? Y(x) - h - 22 : Y(x) + h + 3)).setAlpha(fino ? 0 : 1); }
  }
  destroy(): void { for (const o of [this.fondo, this.borde, this.cara, this.nombre, ...this.lineas]) o.destroy(); }
}
