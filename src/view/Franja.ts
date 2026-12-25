import type Phaser from 'phaser';
import type { CastMeta } from './cast';
import { busto, filasDe, type Gesto } from './caras';
import { letrero, medioLetrero, type Letra } from './letras';
import { azar, css, estallido, mezcla, trazo, TINTA } from '../ui/lienzo';

/** The strip of the big moments, as in the manga and the fighting games: a slanted band across the screen in the colour of the moment, the air
 *  running through it, the giant face of whoever does it bursting out of its top edge, and the word. It comes in, holds and leaves in about a
 *  second while the match goes on, where it covers the least: at the foot over the bar of the HUD, or at the top over the scoreboard on a phone.
 *  All of it but the letters is one small picture that is shown as many times bigger as the face: the band, the air and he have the same pixel. */
export interface Anuncio {
  /** His sheet and which face he makes. */
  hoja: CanvasImageSource; meta: CastMeta; clave: string; gesto: Gesto;
  titulo: string; sub: string; col: number; /** He attacks to the right (1) or to the left (-1). */ dir: 1 | -1; dur: number;
  /** Where he is on the screen (the top of his head and his feet) and how many px the camera can still go up to make room for the strip. */
  cabeza: number; pies: number; sitio: number;
}
type Modo = 'arriba' | 'chica' | 'pie';
const INCL = 0.05;
/** Half the height of the band, how much bigger the face is and how many rows of the sheet it takes, and the biggest letters, big and small. */
const TALLA = { grande: { alto: 25, cara: 3, filas: 26, k: 3 }, chica: { alto: 17, cara: 2, filas: 26, k: 2 } } as const;
const conTilde = (t: string): boolean => /[ÁÉÍÓÚÜÑ]/.test(t);
/** From the middle of his body to the front edge of his face, in px of the sheet. */
function frenteDe(o: HTMLCanvasElement): number {
  const w = o.width, h = o.height, d = o.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, w, h).data; let x = w - 1;
  for (; x > w / 2; x--) for (let y = 0; y < h; y++) if (d[(y * w + x) * 4 + 3] > 40) return x + 1 - w / 2;
  return 0;
}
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
  private tex: Phaser.Textures.CanvasTexture; private dibujo: Phaser.GameObjects.Image; private cara: HTMLCanvasElement | null = null; private caras = new Map<string, HTMLCanvasElement>();
  private lineas: Phaser.GameObjects.Image[] = []; private nombre: Phaser.GameObjects.Image;
  private a: Anuncio | null = null; private modo: Modo = 'arriba'; private t = 0; private dirs: string[] = []; private medio = [0, 0];
  /** How much each line of the word moves up or down to make room for an accent, px, and how far in front of the middle of his body his face gets. */
  private hueco = [0, 0]; private frente = 0;
  /** Px of the foot of the screen that the bar of the HUD covers, and whether it is played with the fingers. */
  pie = 0; tactil = false;
  /** Told when it comes in and when it leaves (the scoreboard steps aside). */
  onCambio: ((on: boolean) => void) | null = null;
  constructor(private scene: Phaser.Scene) {
    const fijo = <T extends { setScrollFactor(v: number): T; setDepth(d: number): T; setVisible(v: boolean): T }>(o: T, d: number): T => o.setScrollFactor(0).setDepth(d).setVisible(false);
    if (scene.textures.exists('franja')) scene.textures.remove('franja'); this.tex = scene.textures.createCanvas('franja', 8, 8)!; this.dibujo = fijo(scene.add.image(0, 0, 'franja').setOrigin(0, 0), 3700);   // (over the dark corners of the picture, the light of the hour and the rain: a giant has nothing on his face)
    for (let i = 0; i < 2; i++) this.lineas.push(fijo(scene.add.image(0, 0, '__DEFAULT').setOrigin(0, 0), 3703)); this.nombre = fijo(scene.add.image(0, 0, '__DEFAULT').setOrigin(0, 0), 3704);
  }
  get activa(): boolean { return !!this.a; }
  private get talla(): (typeof TALLA)[keyof typeof TALLA] { return this.modo === 'chica' ? TALLA.chica : TALLA.grande; }
  /** Px of the screen that each pixel of its picture takes. */
  get grano(): number { return this.talla.cara; }
  /** Down to which y of the screen it covers when it is at the top; 0 when it is at the foot or there is none. */
  get tapa(): number { return this.a && this.modo !== 'pie' ? this.centro(this.scene.scale.height) + this.talla.alto + 10 : 0; }
  /** Down to which y of the screen the band gets between two x of it (it leans), when it is at the top; 0 when it is at the foot or there is none. */
  borde(x0: number, x1: number): number {
    if (!this.a || this.modo === 'pie') return 0; const S = this.talla, { width: W, height: H } = this.scene.scale, s = this.a.dir;
    return Math.round(this.centro(H) - (s > 0 ? x0 - W / 2 : x1 - W / 2) * INCL * s) + S.alto + S.cara * 3;
  }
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
    const S = this.talla, filas = filasDe(a.meta, S.filas, this.modo === 'pie' ? 8 : 6), k = `${a.clave}_${a.gesto}_${filas}`; let o = this.caras.get(k);
    if (!o) { o = busto(a.hoja, a.meta, a.gesto, filas); if (this.caras.size > 30) this.caras.delete(this.caras.keys().next().value!); this.caras.set(k, o); } this.cara = o; this.frente = frenteDe(o) * S.cara;
    // the biggest letters that fit between the face (Thor has a long snout) and the edge of the screen, in one line or in two
    const room = Math.min(W * 0.715 - S.cara * 10, W * 0.8 - this.frente - 18), L = (n: 1 | 2 | 3): Letra => ({ k: n, bandas: [0xffffff, 0xfff3a0, 0xffbe3a], tinta: 3, sombra: n, inclina: 0.2 });
    let set: string[] = [], keys: string[] = [], n: 1 | 2 | 3 = 2;
    for (const [ls, q] of [[[a.titulo], 3], [[a.titulo], 2], [enDos(a.titulo), 2], [enDos(a.titulo), 1]] as [string[], 1 | 2 | 3][]) {
      if (q > S.k) continue;
      set = ls; n = q; keys = ls.map((s) => this.letra(s, L(q))); if (keys.every((o) => T.getFrame(o)!.width <= room)) break;
    }
    this.medio = [medioLetrero(L(n)), n];
    // (an accent has its own room: inside the band, away from its white edge, and away from the line over it)
    this.hueco = set.length > 1 ? (conTilde(set[1]) ? [-S.cara, S.cara] : [0, 0]) : [conTilde(set[0]) ? S.cara : 0, 0];
    this.lineas.forEach((im, i) => { im.setVisible(i < set.length); if (i < set.length) im.setTexture(keys[i]); });
    this.nombre.setTexture(this.letra(a.sub, { k: 1, bandas: [0xffffff, 0xffffff, mezcla(a.col, 0xffffff, 0.55)], tinta: 2, sombra: 1, inclina: 0.2 })).setVisible(!!a.sub && this.modo !== 'chica');
    this.dibujo.setVisible(true);
    const was = !!this.a; this.a = a; this.t = 0; if (!was) this.onCambio?.(true);
    this.pinta(W, this.scene.scale.height);
  }
  quita(): void { if (!this.a) return; this.a = null; for (const o of [this.dibujo, this.nombre, ...this.lineas]) o.setVisible(false); this.onCambio?.(false); }
  update(dt: number): void { if (!this.a) return; this.t += dt; if (this.t >= this.a.dur) { this.quita(); return; } this.pinta(this.scene.scale.width, this.scene.scale.height); }

  private pinta(W: number, H: number): void {
    const a = this.a!, S = this.talla, g = S.cara, t = this.t, s = a.dir, yc = this.centro(H), left = a.dur - t;
    const inn = Math.min(1, t / 0.09), out = left < 0.12 ? 1 - left / 0.12 : 0, h = Math.max(1, Math.round((S.alto + (inn >= 1 && t < 0.15 ? 4 : 0)) * (inn * (2 - inn)) * (1 - out))), fino = h <= S.alto / 2;
    // the band leans up the way he attacks
    const Y = (x: number): number => yc - (x - W / 2) * INCL * s, w0 = g * 30, e = 1 - (1 - Math.min(1, t / 0.15)) ** 3, xf = s > 0 ? -w0 + (W * 0.2 + w0) * e + t * 12 + out * out * W * 0.6 : W + w0 - (W * 0.2 + w0) * e - t * 12 - out * out * W * 0.6;
    this.tira(W, yc, h, xf, fino);
    // the word slams in from the other side
    const L = this.lineas.filter((o) => o.visible), [medio, k] = this.medio, xw = s > 0 ? W * 0.63 : W * 0.37, q = Math.min(1, Math.max(0, (t - 0.05) / 0.13)), dx = (1 - q) ** 2 * W * 0.7 * s - t * 9 * s + out * out * W * 0.7 * s, paso = 12 * k;
    // (on the same grid as the band)
    const oy = this.dibujo.y, pon = (o: Phaser.GameObjects.Image, x: number, y: number): void => { o.setPosition(Math.round((x - o.width / 2) / g) * g, oy + Math.round((y - oy) / g) * g).setAlpha(fino ? 0 : 1); };
    // (he and the word drift towards each other: it stops at his face, and never gets into it)
    const cerca = (x: number, w: number): number => { const tope = xf + s * (this.frente + 4 + w / 2); return out ? x : s > 0 ? Math.max(x, tope) : Math.min(x, tope); };
    L.forEach((o, i) => { const x = cerca(xw + dx + (L.length > 1 ? (i ? 10 : -10) * s : 0), o.width); pon(o, x, Y(x) + (i - (L.length - 1) / 2) * paso - medio + this.hueco[i]); });
    // (his name goes under his face, away from the middle of the screen, where whoever does it is: at the foot there is no room and it goes over the band)
    if (this.nombre.visible) { const pie = this.modo === 'pie', x = pie ? xw + dx * 1.3 - s * W * 0.04 : xf; pon(this.nombre, x, pie ? Y(x) - h - 23 : Y(x) + h + (/[ÁÉÍÓÚÜÑ]/.test(a.sub) ? 9 : 5)); }
  }
  /** The band with whoever does it, in pixels of `g` px of the screen. `h`: half its height now, px; `xf`: where he is. */
  private tira(W: number, yc: number, h: number, xf: number, fino: boolean): void {
    const a = this.a!, S = this.talla, g = S.cara, t = this.t, s = a.dir, N = Math.ceil(W / g) + 1, cae = Math.ceil((N / 2) * INCL) + 1, arriba = S.filas + 9 + cae, M = arriba + Math.ceil((S.alto + 8) / g) + cae + 2, c = this.tex.getContext(), A = Math.max(1, Math.round(h / g));
    if (this.tex.width !== N || this.tex.height !== M) { this.tex.setSize(N, M); this.dibujo.setFrame('__BASE'); } this.dibujo.setScale(g).setPosition(0, Math.round(yc) - (arriba - cae) * g);
    // (the middle of the band in each column, one step at a time)
    const cy = arriba - cae, Y = (x: number): number => cy - Math.round((x - N / 2) * INCL * s), claro = mezcla(a.col, 0xffffff, 0.45), hondo = mezcla(a.col, TINTA, 0.28), fila = (d0: number, d1: number, col: number): void => { c.fillStyle = css(col); for (let x = 0; x < N; x++) if (d1 > d0) c.fillRect(x, Y(x) + d0, 1, d1 - d0); };
    c.setTransform(1, 0, 0, 1, 0, 0); c.imageSmoothingEnabled = false; c.clearRect(0, 0, N, M);
    fila(-A - 2, A + 2, TINTA); fila(-A - 1, -A, 0xffffff); fila(-A, A, a.col);
    c.save(); c.beginPath(); for (let x = 0; x < N; x++) c.rect(x, Y(x) - A, 1, A * 2); c.clip();
    // the stripes that run, the burst behind his head and the shade at the foot of the band
    const X = Math.round(xf / g); c.fillStyle = css(mezcla(a.col, 0xffffff, 0.16)); for (let i = -4; i < N / 16 + 4; i++) { const x0 = i * 16 - Math.round(t * 60 * s) % 16; for (let y = -A - cae; y < A + cae; y++) c.fillRect(x0 - Math.round(y * 0.6 * s), cy + y, 6, 1); }
    estallido(c, X, Y(X) + A * 0.4, S.alto * 2.5 / g, 14, t * 1.2 * s, css(mezcla(a.col, 0xffffff, 0.42)), 0.68); estallido(c, X, Y(X) + A * 0.4, S.alto * 1.9 / g, 14, -t * 1.5 * s, css(mezcla(a.col, 0xffffff, 0.78)), 0.68);
    for (let x = 0; x < N; x++) { c.fillStyle = css(hondo); c.fillRect(x, Y(x) + Math.round(A * 0.5), 1, A); if (x & 1) c.fillRect(x, Y(x) + Math.round(A * 0.5) - 1, 1, 1); }
    // the air that runs through it, against the way he goes
    for (let i = 0; i < 16; i++) {
      const v = (520 + 900 * azar(i)) / g, len = Math.round((50 + 150 * azar(i + 40)) / g), span = N + len * 2, x = s > 0 ? N + len - ((t * v + azar(i + 9) * span) % span) : -len + ((t * v + azar(i + 9) * span) % span), d = Math.round((azar(i + 70) * 2 - 1) * (A - 1));
      trazo(c, x, Y(x) + d, x + len, Y(x + len) + d, 1, i % 4 ? 1 : 2, css(i % 3 === 0 ? 0xffffff : i % 3 === 1 ? claro : mezcla(a.col, TINTA, 0.5)));
    }
    c.restore();
    // his head comes out of the band, over its top edge: he shakes while he shouts
    const o = this.cara; if (o && !fino) {
      const x = X + (t < 0.5 && Math.floor(t * 22) % 2 ? 1 : 0) - (o.width >> 1), y = Y(X) + A + 1 - o.height;
      c.save(); if (s < 0) { c.translate(x + o.width, 0); c.scale(-1, 1); c.drawImage(o, 0, y); } else c.drawImage(o, x, y); c.restore();
    }
    // the foot of the band goes in front of him, and nothing of him shows under it
    for (let x = 0; x < N; x++) c.clearRect(x, Y(x) + A + 3, 1, M); fila(A, A + 1, 0xffffff); fila(A + 1, A + 3, TINTA);
    this.tex.refresh();
  }
  destroy(): void { for (const o of [this.dibujo, this.nombre, ...this.lineas]) o.destroy(); this.caras.clear(); if (this.scene.textures.exists('franja')) this.scene.textures.remove('franja'); }
}
