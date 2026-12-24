import { escala2, escala3 } from './caras';

/** The lettering of the big moments (the name of a power, GOOOL, the words of a blow, the names of a match): an alphabet of our own, fat and
 *  square like the title of a cartridge, made bigger with the rules of the old emulators, slanted, in three bands of colour, with a bevel, an
 *  ink outline and the shadow of a comic. No antialias, so it sits on the pixels of the pitch. */

/** Rows from the top of a capital to its foot; `X`s are ink. Each letter is as wide as its rows. */
const G: Record<string, string> = {
  A: '.XXXX. XXXXXX XX..XX XX..XX XXXXXX XXXXXX XX..XX XX..XX XX..XX XX..XX',
  B: 'XXXXX. XXXXXX XX..XX XX..XX XXXXX. XXXXX. XX..XX XX..XX XXXXXX XXXXX.',
  C: '.XXXXX XXXXXX XX.... XX.... XX.... XX.... XX.... XX.... XXXXXX .XXXXX',
  D: 'XXXXX. XXXXXX XX..XX XX..XX XX..XX XX..XX XX..XX XX..XX XXXXXX XXXXX.',
  E: 'XXXXXX XXXXXX XX.... XX.... XXXXX. XXXXX. XX.... XX.... XXXXXX XXXXXX',
  F: 'XXXXXX XXXXXX XX.... XX.... XXXXX. XXXXX. XX.... XX.... XX.... XX....',
  G: '.XXXXX XXXXXX XX.... XX.... XX.XXX XX.XXX XX..XX XX..XX XXXXXX .XXXXX',
  H: 'XX..XX XX..XX XX..XX XX..XX XXXXXX XXXXXX XX..XX XX..XX XX..XX XX..XX',
  I: 'XX XX XX XX XX XX XX XX XX XX',
  J: '....XX ....XX ....XX ....XX ....XX ....XX XX..XX XX..XX XXXXXX .XXXX.',
  K: 'XX..XX XX..XX XX.XXX XXXXX. XXXX.. XXXX.. XXXXX. XX.XXX XX..XX XX..XX',
  L: 'XX.... XX.... XX.... XX.... XX.... XX.... XX.... XX.... XXXXXX XXXXXX',
  M: 'XX....XX XXX..XXX XXXXXXXX XXXXXXXX XX.XX.XX XX.XX.XX XX....XX XX....XX XX....XX XX....XX',
  N: 'XX...XX XXX..XX XXXX.XX XXXX.XX XX.XXXX XX.XXXX XX..XXX XX..XXX XX...XX XX...XX',
  O: '.XXXX. XXXXXX XX..XX XX..XX XX..XX XX..XX XX..XX XX..XX XXXXXX .XXXX.',
  P: 'XXXXX. XXXXXX XX..XX XX..XX XXXXXX XXXXX. XX.... XX.... XX.... XX....',
  Q: '.XXXX. XXXXXX XX..XX XX..XX XX..XX XX..XX XX.XXX XX.XXX XXXXXX .XXX.X',
  R: 'XXXXX. XXXXXX XX..XX XX..XX XXXXX. XXXXX. XX.XX. XX.XXX XX..XX XX..XX',
  S: '.XXXXX XXXXXX XX.... XX.... XXXXX. .XXXXX ....XX ....XX XXXXXX XXXXX.',
  T: 'XXXXXX XXXXXX ..XX.. ..XX.. ..XX.. ..XX.. ..XX.. ..XX.. ..XX.. ..XX..',
  U: 'XX..XX XX..XX XX..XX XX..XX XX..XX XX..XX XX..XX XX..XX XXXXXX .XXXX.',
  V: 'XX..XX XX..XX XX..XX XX..XX XX..XX XX..XX XX..XX .XXXX. .XXXX. ..XX..',
  W: 'XX....XX XX....XX XX....XX XX....XX XX.XX.XX XX.XX.XX XXXXXXXX XXXXXXXX XXX..XXX XX....XX',
  X: 'XX..XX XX..XX XX..XX .XXXX. ..XX.. ..XX.. .XXXX. XX..XX XX..XX XX..XX',
  Y: 'XX..XX XX..XX XX..XX XX..XX .XXXX. .XXXX. ..XX.. ..XX.. ..XX.. ..XX..',
  Z: 'XXXXXX XXXXXX ....XX ...XXX ..XXX. .XXX.. XXX... XX.... XXXXXX XXXXXX',
  0: '.XXXX. XXXXXX XX..XX XX..XX XX.XXX XXX.XX XX..XX XX..XX XXXXXX .XXXX.',
  1: '.XX XXX XXX .XX .XX .XX .XX .XX .XX .XX',
  2: '.XXXX. XXXXXX XX..XX ....XX ...XXX ..XXX. .XXX.. XXX... XXXXXX XXXXXX',
  3: 'XXXXX. XXXXXX ....XX ....XX .XXXX. .XXXX. ....XX ....XX XXXXXX XXXXX.',
  4: '...XXX ..XXXX .XX.XX XX..XX XX..XX XXXXXX XXXXXX ....XX ....XX ....XX',
  5: 'XXXXXX XXXXXX XX.... XXXXX. XXXXXX ....XX ....XX XX..XX XXXXXX .XXXX.',
  6: '.XXXX. XXXXX. XX.... XX.... XXXXX. XXXXXX XX..XX XX..XX XXXXXX .XXXX.',
  7: 'XXXXXX XXXXXX ....XX ....XX ...XX. ...XX. ..XX.. ..XX.. ..XX.. ..XX..',
  8: '.XXXX. XXXXXX XX..XX XX..XX .XXXX. XXXXXX XX..XX XX..XX XXXXXX .XXXX.',
  9: '.XXXX. XXXXXX XX..XX XX..XX XXXXXX .XXXXX ....XX ....XX .XXXXX .XXXX.',
  '!': 'XX XX XX XX XX XX XX .. XX XX', '?': '.XXXX. XXXXXX XX..XX ....XX ...XXX ..XXX. ..XX.. ...... ..XX.. ..XX..',
  '.': '.. .. .. .. .. .. .. .. XX XX', ',': '.. .. .. .. .. .. .. .. XX XX .X', '-': '.... .... .... .... XXXX XXXX .... .... .... ....',
  "'": 'XX XX .X .. .. .. .. .. .. ..', ':': '.. .. XX XX .. .. XX XX .. ..', '+': '...... ...... ..XX.. ..XX.. XXXXXX XXXXXX ..XX.. ..XX.. ...... ......',
  '♪': '..XXXXX ..XXXXX ..X...X ..X...X ..X...X ..X...X XXX.XXX XXX.XXX XX..XX. .......',
  '/': '....X ...XX ...XX ..XX. ..XX. .XX.. .XX.. XX... XX... X....', ' ': '... ... ... ... ... ... ... ... ... ...',
};
/** What goes over a letter (two rows and a gap), as wide as the letter it is for. */
const TILDE: Record<string, [string, string, string]> = {
  Á: ['A', '...XXX', '..XXX.'], É: ['E', '...XXX', '..XXX.'], Í: ['I', '.XX', 'XX.'], Ó: ['O', '...XXX', '..XXX.'], Ú: ['U', '...XXX', '..XXX.'], Ü: ['U', 'XX..XX', 'XX..XX'], Ñ: ['N', '.XXX.XX', 'XX.XXX.'],
};
/** Pairs that would look like two words apart: how much closer the second one goes. */
const JUNTAS: Record<string, number> = { LT: 2, LY: 2, LV: 1 };
const ARRIBA = 3, ALTO = 10, ABAJO = 3, FILAS = ARRIBA + ALTO + ABAJO;
/** Whether the alphabet has every sign of a text. */
export const seEscribe = (t: string): boolean => [...t.toUpperCase()].every((c) => c in G || c in TILDE || c === '¡' || c === '¿');

/** A word cut into the pixels of the alphabet: 1 inside a letter. The capitals go from row `ARRIBA` to `ARRIBA + ALTO`. Pure. */
export function mascara(txt: string): { m: Uint8Array; w: number; h: number } {
  const sig: { filas: string[]; y: number; x: number }[] = []; let w = 0, antes = '';
  for (const c of txt.toUpperCase()) {
    w -= JUNTAS[antes + c] ?? 0; antes = c;
    const inv = c === '¡' ? '!' : c === '¿' ? '?' : '', T = TILDE[c], base = (G[inv || (T ? T[0] : c)] ?? G['?']).split(' ');
    const f = inv ? base.map((r) => [...r].reverse().join('')).reverse() : base, ancho = f[0].length;
    if (T) sig.push({ filas: [T[1], T[2]], y: 0, x: w + (ancho < T[1].length ? -((T[1].length - ancho) >> 1) : 0) });
    sig.push({ filas: f, y: ARRIBA + (inv ? 2 : 0), x: w }); w += ancho + 1;
  }
  w = Math.max(1, w - 1) + 2;   // (a px on each side for the accents)
  const m = new Uint8Array(w * FILAS);
  for (const s of sig) s.filas.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] === 'X' && s.x + i + 1 >= 0 && s.x + i + 1 < w) m[(s.y + j) * w + s.x + i + 1] = 1; });
  return { m, w, h: FILAS };
}

export interface Letra {
  /** How many times bigger than the alphabet (a capital is 10 px high). */
  k: 1 | 2 | 3 | 4 | 6;
  /** The three bands, top to bottom (0xRRGGBB). */
  bandas: readonly [number, number, number];
  /** Px of the ink outline, of the white rim outside it, and of the shadow under it all. */
  tinta?: number; borde?: number; sombra?: number; colTinta?: number; colBorde?: number;
  /** How much it leans (0 straight). */
  inclina?: number;
}
const oscurece = (c: number, k: number): number => (Math.round((c >> 16) * k) << 16) | (Math.round(((c >> 8) & 255) * k) << 8) | Math.round((c & 255) * k);

/** Paints the letters from a mask (1 inside a letter) into RGBA pixels of the same size. `y0` and `y1`: the top and the foot of the capitals. Pure. */
export function pintaLetras(mask: Uint8Array, w: number, h: number, y0: number, y1: number, L: Letra): Uint8ClampedArray<ArrayBuffer> {
  const o = new Uint8ClampedArray(w * h * 4), R = L.tinta ?? 2, S = L.sombra ?? 2, B = L.borde ?? 0, ink = L.colTinta ?? 0x1a1230, rim = L.colBorde ?? 0xffffff, bev = Math.max(1, L.k >> 1);
  const dist = new Uint8Array(w * h).fill(255);   // how far (in rings of px) from a letter, up to R + B
  for (let i = 0; i < mask.length; i++) if (mask[i]) dist[i] = 0;
  for (let r = 1; r <= R + B; r++) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; if (dist[i] !== 255) continue;
    // squares and crosses by turns: a round outline
    const n = (x && dist[i - 1] === r - 1) || (x < w - 1 && dist[i + 1] === r - 1) || (y && dist[i - w] === r - 1) || (y < h - 1 && dist[i + w] === r - 1)
      || (r % 2 === 0 && ((x && y && dist[i - w - 1] === r - 1) || (x < w - 1 && y && dist[i - w + 1] === r - 1) || (x && y < h - 1 && dist[i + w - 1] === r - 1) || (x < w - 1 && y < h - 1 && dist[i + w + 1] === r - 1)));
    if (n) dist[i] = r;
  }
  const put = (i: number, c: number): void => { o[i * 4] = c >> 16; o[i * 4 + 1] = (c >> 8) & 255; o[i * 4 + 2] = c & 255; o[i * 4 + 3] = 255; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, d = dist[i];
    if (d === 0) {
      const v = (y - y0) / Math.max(1, y1 - y0); let c = L.bandas[v < 0.4 ? 0 : v < 0.7 ? 1 : 2];
      // the foot of every stroke in shade: the letters have a body
      if (L.k > 1) for (let b = 1; b <= bev; b++) if (y + b >= h || !mask[i + w * b]) { c = oscurece(c, 0.68); break; }
      put(i, c);
    } else if (d <= R) put(i, ink);
    else if (d <= R + B) put(i, rim);
    else for (let s = 1; s <= S; s++) if (y >= s && dist[i - w * s] <= R + B) { put(i, ink); break; }
  }
  return o;
}

/** The size on the screen of a word without painting it, px (its outline and its lean included). */
export function anchoLetrero(txt: string, L: Letra): number { return mascara(txt).w * L.k + Math.round((L.inclina ?? 0.2) * FILAS * L.k) + ((L.tinta ?? 2) + (L.borde ?? 0) + 1) * 2; }

/** A word as a picture. */
export function letrero(txt: string, L: Letra): HTMLCanvasElement {
  const M = mascara(txt), lean = L.inclina ?? 0.2, pad = (L.tinta ?? 2) + (L.borde ?? 0) + 1, S = L.sombra ?? 2, k = L.k;
  // bigger, with the corners of the old emulators
  let px = new Uint8ClampedArray(M.w * M.h * 4), w = M.w, h = M.h; for (let i = 0; i < M.m.length; i++) if (M.m[i]) px.fill(255, i * 4, i * 4 + 4);
  for (const s of k === 6 ? [3, 2] : k === 4 ? [2, 2] : k === 1 ? [] : [k]) { px = (s === 3 ? escala3(px, w, h) : escala2(px, w, h)) as Uint8ClampedArray<ArrayBuffer>; w *= s; h *= s; }
  // slanted, a whole px at a time
  const lx = Math.round(lean * h), W = w + lx + pad * 2, H = h + pad * 2 + S, m = new Uint8Array(W * H);
  for (let y = 0; y < h; y++) { const dx = pad + Math.round(lean * (h - 1 - y)); for (let x = 0; x < w; x++) if (px[(y * w + x) * 4 + 3]) m[(y + pad) * W + x + dx] = 1; }
  const t = document.createElement('canvas'); t.width = W; t.height = H; const c = t.getContext('2d')!, im = c.createImageData(W, H);
  im.data.set(pintaLetras(m, W, H, pad + ARRIBA * k, pad + (ARRIBA + ALTO) * k, L)); c.putImageData(im, 0, 0);
  return t;
}
/** Where the middle of the capitals is in the picture of `letrero`, px from its top (the accents and the feet of ¡ stick out). */
export const medioLetrero = (L: Letra): number => (L.tinta ?? 2) + (L.borde ?? 0) + 1 + (ARRIBA + ALTO / 2) * L.k;
