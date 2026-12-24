import type { AnimMeta } from './anim';
import { cellOf } from './anim';
import type { CastMeta } from './cast';

/** The giant faces of Nekketsu (a power, a goal, the presentation of a match): the head of a player cut out of his own sheet and made two, three
 *  or four times bigger with the rules of the old emulators (Scale2x and Scale3x), so the curves come out drawn and not as big squares. They
 *  are always the faces of the game: the same hair, the same outfit, the same shout. */

/** Scale3x on RGBA pixels. Pure. */
export function escala3(src: Uint8ClampedArray, w: number, h: number): Uint8ClampedArray {
  const p = new Uint32Array(src.buffer.slice(src.byteOffset, src.byteOffset + w * h * 4)), o = new Uint32Array(w * h * 9), W = w * 3;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const x0 = x ? x - 1 : 0, x1 = x < w - 1 ? x + 1 : x, y0 = (y ? y - 1 : 0) * w, y1 = y * w, y2 = (y < h - 1 ? y + 1 : y) * w;
    const A = p[y0 + x0], B = p[y0 + x], C = p[y0 + x1], D = p[y1 + x0], E = p[y1 + x], F = p[y1 + x1], G = p[y2 + x0], H = p[y2 + x], I = p[y2 + x1];
    const q = y * 3 * W + x * 3;
    let r0 = E, r1 = E, r2 = E, r3 = E, r5 = E, r6 = E, r7 = E, r8 = E;
    if (B !== H && D !== F) {
      if (D === B) r0 = D;
      if ((D === B && E !== C) || (B === F && E !== A)) r1 = B;
      if (B === F) r2 = F;
      if ((D === B && E !== G) || (D === H && E !== A)) r3 = D;
      if ((B === F && E !== I) || (H === F && E !== C)) r5 = F;
      if (D === H) r6 = D;
      if ((D === H && E !== I) || (H === F && E !== G)) r7 = H;
      if (H === F) r8 = F;
    }
    o[q] = r0; o[q + 1] = r1; o[q + 2] = r2; o[q + W] = r3; o[q + W + 1] = E; o[q + W + 2] = r5; o[q + 2 * W] = r6; o[q + 2 * W + 1] = r7; o[q + 2 * W + 2] = r8;
  }
  return new Uint8ClampedArray(o.buffer);
}
/** Scale2x on RGBA pixels. Pure. */
export function escala2(src: Uint8ClampedArray, w: number, h: number): Uint8ClampedArray {
  const p = new Uint32Array(src.buffer.slice(src.byteOffset, src.byteOffset + w * h * 4)), o = new Uint32Array(w * h * 4), W = w * 2;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, E = p[i], B = y ? p[i - w] : E, D = x ? p[i - 1] : E, F = x < w - 1 ? p[i + 1] : E, H = y < h - 1 ? p[i + w] : E, q = y * 2 * W + x * 2, k = B !== H && D !== F;
    o[q] = k && D === B ? D : E; o[q + 1] = k && B === F ? F : E; o[q + W] = k && D === H ? D : E; o[q + W + 1] = k && H === F ? F : E;
  }
  return new Uint8ClampedArray(o.buffer);
}

/** What his face says: the animations where he makes it, the first one his sheet has, and the pose. */
const GESTOS = {
  grito: [['super_right', 2], ['bark_right', 1], ['shot_hard_right', 3], ['idle_right', 0]],
  furia: [['power_right', 3], ['nk_guard_right', 2], ['ready_right', 0], ['idle_right', 0]],
  risa: [['laugh_right', 3], ['nk_banzai_right', 2], ['celebrate_right', 2], ['idle_right', 0]],
  frente: [['idle_down', 0], ['idle_right', 0]],
} as const satisfies Record<string, readonly (readonly [string, number])[]>;
export type Gesto = keyof typeof GESTOS;

/** How many rows show the same of the face of somebody with big hair or a hat as `rows` of somebody without (`max` more at the most). */
export const filasDe = (meta: CastMeta, rows: number, max = 8): number => rows + Math.max(0, Math.min(max, (meta.alto ?? 35) - 35));

/** Cuts the head (and the shoulders) out of a cell of a sheet and makes it `k` times bigger. The middle of the picture is the middle of his body;
 *  its foot is `rows` px of the sheet under the top of his hair. */
export function caraGrande(img: CanvasImageSource, meta: CastMeta, gesto: Gesto, k: 1 | 2 | 3 | 4 | 6 = 3, rows = 30): HTMLCanvasElement {
  let a: AnimMeta | undefined, pose = 0;
  for (const [n, q] of GESTOS[gesto]) if (meta.anims[n]) { a = meta.anims[n]; pose = Math.min(q, a.frames - 1); break; }
  const cell = a ? cellOf(a, pose) : 0, c = meta.cell[0], t = document.createElement('canvas'); t.width = c; t.height = meta.cell[1];
  const x = t.getContext('2d', { willReadFrequently: true })!; x.imageSmoothingEnabled = false;
  x.drawImage(img, (cell % meta.cols) * c, Math.floor(cell / meta.cols) * meta.cell[1], c, meta.cell[1], 0, 0, c, meta.cell[1]);
  const all = x.getImageData(0, 0, c, meta.cell[1]).data;
  let top = 0; busca: for (; top < meta.cell[1]; top++) for (let i = 0; i < c; i++) if (all[(top * c + i) * 4 + 3] > 40) break busca;
  const h = Math.min(rows, meta.cell[1] - top); let d: Uint8ClampedArray = x.getImageData(0, top, c, h).data, w = c, H = h;
  // only solid pixels: the rules of the scale compare whole colours
  for (let i = 3; i < d.length; i += 4) if (d[i] < 128) d[i] = d[i - 1] = d[i - 2] = d[i - 3] = 0; else d[i] = 255;
  for (const s of k === 6 ? [3, 2] : k === 4 ? [2, 2] : k === 1 ? [] : [k]) { d = s === 3 ? escala3(d, w, H) : escala2(d, w, H); w *= s; H *= s; }
  const o = document.createElement('canvas'); o.width = w; o.height = H; const y = o.getContext('2d')!, im = y.createImageData(w, H); im.data.set(d); y.putImageData(im, 0, 0);
  return o;
}
