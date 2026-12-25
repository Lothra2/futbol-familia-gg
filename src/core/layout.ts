/** Integer-scale layout. Pure, so it can be unit tested. See ART_BIBLE section 2.
 *  The smallest logical screen is close to the NES one (256 x 224): with the biggest whole scale that keeps at least 320 x 216 logical pixels a
 *  footballer of 30 px fills an eighth of the height on every phone and tablet, as big and chunky as in Nintendo World Cup. */
export const MIN_W = 320;
export const MIN_H = 216;
export const MAX_W = 640;
export const MAX_H = 384;

export interface Layout {
  scale: number; // device pixels per logical pixel (integer, at least 1)
  w: number; // logical width
  h: number; // logical height
  cssW: number; // canvas CSS width
  cssH: number;
  /** Where its corner goes, CSS px: in the middle of the window, on a whole pixel. Half a pixel to one side and some of its squares would be fatter
   *  than the others. */
  x: number;
  y: number;
}

/** How many squares of `px` px of the page go together in a whole number of them. A browser may draw a canvas on whole px of the page, however many of
 *  its own the screen has in each (Safari does): one that measured 822.5 of them would have some squares thinner than the others. So every canvas is
 *  made of whole groups of these. */
export function tanda(px: number): number {
  for (let n = 1; n <= 5; n++) if (Math.abs(n * px - Math.round(n * px)) < 1e-6) return n;
  return 1;
}
/** How many squares of `px` px cover `largo` px of the page, in whole groups. */
export function cuadros(largo: number, px: number): number { const n = tanda(px); return Math.max(1, Math.ceil(largo / px / n - 1e-4)) * n; }
/** Where something that measures `largo` goes to be in the middle of `hueco`: on a whole px of the page that is a whole one of the screen too. */
export function centro(hueco: number, largo: number, dpr: number): number {
  let paso = 1 / dpr; for (let n = 1; n <= 4; n++) if (Math.abs(n * dpr - Math.round(n * dpr)) < 1e-6) { paso = n; break; }
  return Math.round((hueco - largo) / 2 / paso) * paso + 0;
}

export function computeLayout(innerW: number, innerH: number, dpr: number): Layout {
  const devW = Math.max(1, Math.ceil(innerW * dpr - 0.01));
  const devH = Math.max(1, Math.ceil(innerH * dpr - 0.01));
  const scale = Math.max(1, Math.min(Math.floor(devW / MIN_W), Math.floor(devH / MIN_H)));
  // (the last pixel may stick out a little: there is never a line without picture at an edge)
  const w = Math.min(Math.max(cuadros(innerW, scale / dpr), MIN_W), MAX_W);
  const h = Math.min(Math.max(cuadros(innerH, scale / dpr), MIN_H), MAX_H);
  const cssW = (w * scale) / dpr, cssH = (h * scale) / dpr;
  return { scale, w, h, cssW, cssH, x: centro(innerW, cssW, dpr), y: centro(innerH, cssH, dpr) };
}
