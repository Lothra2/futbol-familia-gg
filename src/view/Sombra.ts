import Phaser from 'phaser';
import { PZ } from '../core/proj';

export type Hora = 'day' | 'sunset' | 'night';
/** A light: where the shadow of something 1 px tall ends (x to the right, y down the screen) and how dark it is. */
interface Luz { x: number; y: number; a: number }
/** The sun of midday is high and in front, to the left: short shadows, up and to the right. At sunset it is low: long ones. At night the four
 *  towers of the stadium throw four soft ones, the star every footballer has at his feet under the lights. */
export const LUCES: Record<Hora, readonly Luz[]> = {
  day: [{ x: 0.5, y: -0.3, a: 0.34 }],
  sunset: [{ x: 1.02, y: -0.27, a: 0.36 }],
  night: [{ x: 0.52, y: -0.24, a: 0.17 }, { x: -0.52, y: -0.24, a: 0.17 }, { x: 0.52, y: 0.2, a: 0.15 }, { x: -0.52, y: 0.2, a: 0.15 }],
};
const INK = '#0b1530';

let pad: CanvasRenderingContext2D | null = null;
/** The shadows that are already painted, by sheet, cell, side, height and hour: the steps of a run come round again and again, and at night each one is four drawings. */
const hechas = new Map<string, HTMLCanvasElement>(), hojas = new WeakMap<object, number>(); let nHojas = 0;
const TOPE = 420;
/** (all of them away from the graphics card: they go up to it as a texture, and on a phone reading them back from there is slow) */
const lienzo = (w: number, h: number): CanvasRenderingContext2D => { const o = document.createElement('canvas'); o.width = w; o.height = h; return o.getContext('2d', { willReadFrequently: true })!; };
let hora: Hora = 'day';
/** The hour of the match (the pitch says it before the players come out). */
export const setHora = (h: Hora): void => { hora = h; };
let serial = 0;

/** Size of the picture of a shadow and where the feet are in it, from the lights and the size of a cell. Pure, for the tests. */
export function marco(luces: readonly Luz[], cw: number, ch: number, z = 0): { w: number; h: number; ox: number; oy: number } {
  const half = Math.ceil(cw / 2), tall = ch + z;
  const r = Math.max(0, ...luces.map((l) => l.x * tall)) + half, l = Math.max(0, ...luces.map((q) => -q.x * tall)) + half;
  const up = Math.max(0, ...luces.map((q) => -q.y * tall)) + 3, dn = Math.max(0, ...luces.map((q) => q.y * tall)) + 3;
  return { w: Math.ceil(l + r), h: Math.ceil(up + dn), ox: Math.ceil(l), oy: Math.ceil(up) };
}

/** The shadow a footballer throws on the grass: his own silhouette of this very frame laid down by the lights of the hour, so the leg that
 *  kicks, the arms of the goal and the dive are on the ground too. It is repainted only when the drawing changes. */
export class Sombra {
  readonly img: Phaser.GameObjects.Image;
  private tex: Phaser.Textures.CanvasTexture;
  private sig = '';
  private L: readonly Luz[];
  private f: { w: number; h: number; ox: number; oy: number };
  constructor(scene: Phaser.Scene, private cell: [number, number], private pivot: [number, number], private cols: number) {
    this.L = LUCES[hora];
    // (at night the four go four ways when he is in the air, so the height is painted in; with one light the picture just moves)
    this.f = marco(this.L, cell[0], cell[1], this.L.length > 1 ? 70 : 0);
    const key = `sombra_${serial = (serial + 1) % 1e6}`;
    this.tex = scene.textures.createCanvas(key, this.f.w, this.f.h)!;
    this.img = scene.add.image(0, 0, key).setOrigin(this.f.ox / this.f.w, this.f.oy / this.f.h).setDepth(99.6);
  }

  /** `sheet`: the picture of his sheet; `frame`: the cell; (x, gy): his feet on the screen; `z`: how high he is; `lift`: px the drawing is moved up or down by the view. */
  draw(sheet: CanvasImageSource, frame: number, flip: boolean, x: number, gy: number, z: number): void {
    const cam = this.img.scene.cameras.main, near = x > cam.scrollX - 130 && x < cam.scrollX + cam.width + 130 && gy > cam.scrollY - 60 && gy < cam.scrollY + cam.height + 60;
    this.img.setVisible(near);
    if (!near) return;
    const many = this.L.length > 1, zz = Math.min(70, Math.round((z * PZ) / 2) * 2), l0 = this.L[0];
    this.img.setPosition(x + (many ? 0 : Math.round(z * PZ * l0.x)), gy + (many ? 0 : Math.round(z * PZ * l0.y)));
    const sig = `${frame}|${flip}|${many ? zz : 0}`;
    if (sig === this.sig) return;
    this.sig = sig;
    const { w, h } = this.f, c = this.tex.getContext(); let hoja = hojas.get(sheet as object); if (hoja === undefined) hojas.set(sheet as object, hoja = nHojas++);
    const key = `${hoja}|${sig}|${this.L[0].x}|${this.L.length}`; let o = hechas.get(key);
    if (o) hechas.delete(key); else { o = this.pinta(sheet, frame, flip, many ? zz : 0); if (hechas.size >= TOPE) hechas.delete(hechas.keys().next().value!); }
    hechas.set(key, o);   // (the last one used goes to the end of the queue)
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h); c.drawImage(o, 0, 0);
    this.tex.refresh();
  }
  /** His silhouette laid down once for each light. */
  private pinta(sheet: CanvasImageSource, frame: number, flip: boolean, lift: number): HTMLCanvasElement {
    const [cw, ch] = this.cell, [pu, pv] = this.pivot, { w, h, ox, oy } = this.f, c = lienzo(w, h), s = flip ? -1 : 1, k = pad ??= lienzo(w, h);
    if (k.canvas.width < w || k.canvas.height < h) { k.canvas.width = Math.max(k.canvas.width, w); k.canvas.height = Math.max(k.canvas.height, h); }
    for (const q of this.L) {
      k.setTransform(1, 0, 0, 1, 0, 0); k.globalCompositeOperation = 'source-over'; k.clearRect(0, 0, k.canvas.width, k.canvas.height); k.imageSmoothingEnabled = false;
      k.setTransform(s, 0, -q.x, -q.y, ox - s * pu + q.x * (pv + lift), oy + q.y * (pv + lift));
      k.drawImage(sheet, (frame % this.cols) * cw, Math.floor(frame / this.cols) * ch, cw, ch, 0, 0, cw, ch);
      k.setTransform(1, 0, 0, 1, 0, 0); k.globalCompositeOperation = 'source-in'; k.fillStyle = INK; k.fillRect(0, 0, w, h);
      c.globalAlpha = q.a; c.drawImage(k.canvas, 0, 0, w, h, 0, 0, w, h);
    }
    return c.canvas;
  }
  hide(): void { this.img.setVisible(false); }
  destroy(): void { const t = this.tex; this.img.destroy(); t.manager.remove(t.key); }
}
