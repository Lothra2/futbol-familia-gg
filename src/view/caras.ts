import type { AnimMeta } from './anim';
import { cellOf } from './anim';
import type { CastMeta } from './cast';

/** The giant faces of Nekketsu (a power, the presentation of a match, a save): the head and the shoulders of a player, cut out of his own sheet
 *  as they are. Whoever shows one makes it a whole number of times bigger, each pixel a clean square: he is the footballer of the match seen from
 *  very near, with the same hair, the same outfit and the same shout, and nothing smooths him. */

/** What his face says: the animations where he makes it, the first one his sheet has, and the pose. In all of them his legs are under him, so the
 *  cut shows a whole body and not a boot that comes from nowhere. */
const GESTOS = {
  grito: [['power_right', 4], ['bark_right', 1], ['shot_hard_right', 3], ['idle_right', 0]],
  furia: [['power_right', 3], ['nk_guard_right', 2], ['ready_right', 0], ['idle_right', 0]],
  risa: [['laugh_right', 3], ['nk_banzai_right', 2], ['celebrate_right', 2], ['idle_right', 0]],
  frente: [['idle_down', 0], ['idle_right', 0]],
} as const satisfies Record<string, readonly (readonly [string, number])[]>;
export type Gesto = keyof typeof GESTOS;

/** How many rows show the same of the face of somebody with big hair or a hat as `rows` of somebody without (`max` more at the most). */
export const filasDe = (meta: CastMeta, rows: number, max = 8): number => rows + Math.max(0, Math.min(max, (meta.alto ?? 35) - 35));

/** Where the gesture of a face is in the sheet: the cell, or the first one if there is nothing better. */
export function celdaGesto(meta: Pick<CastMeta, 'anims'>, gesto: Gesto): number {
  for (const [n, q] of GESTOS[gesto]) { const a: AnimMeta | undefined = meta.anims[n]; if (a) return cellOf(a, Math.min(q, a.frames - 1)); }
  return 0;
}

/** Cuts the head (and the shoulders) out of a cell of a sheet, at the size of the sheet. The middle of the picture is the middle of his body; its
 *  foot is `rows` px under the top of his hair. */
export function busto(img: CanvasImageSource, meta: CastMeta, gesto: Gesto, rows = 30): HTMLCanvasElement {
  const cell = celdaGesto(meta, gesto), [w, h] = meta.cell, t = document.createElement('canvas'); t.width = w; t.height = h;
  const x = t.getContext('2d', { willReadFrequently: true })!; x.imageSmoothingEnabled = false; x.drawImage(img, (cell % meta.cols) * w, Math.floor(cell / meta.cols) * h, w, h, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h).data; let top = 0; busca: for (; top < h; top++) for (let i = 0; i < w; i++) if (d[(top * w + i) * 4 + 3] > 40) break busca;
  const o = document.createElement('canvas'); o.width = w; o.height = Math.max(1, Math.min(rows, h - top)); o.getContext('2d')!.drawImage(t, 0, -top); return o;
}
