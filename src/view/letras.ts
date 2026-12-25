/** The lettering of the big moments (the name of a power, GOOOL, the words of a blow, the names of a match): an alphabet of our own, fat and
 *  square like the title of a cartridge, slanted, in three bands of colour, with a bevel, an ink outline and the shadow of a comic. A big word is
 *  drawn with a big pixel (`granoDe`): its lean, its outline and its shadow go in steps of that pixel too, so it is all of one piece and has
 *  nothing smoothed. */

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
  V: 'XX...XX XX...XX XX...XX XX...XX .XX.XX. .XX.XX. .XX.XX. ..XXX.. ..XXX.. ...X...',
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

/** A word cut into the pixels of the alphabet: 1 inside a letter. The capitals go from row `ARRIBA` to `ARRIBA + ALTO`. `huecos`: from which column to
 *  which each space goes. Pure. */
export function mascara(txt: string): { m: Uint8Array; w: number; h: number; huecos: [number, number][] } {
  const sig: { filas: string[]; y: number; x: number }[] = [], huecos: [number, number][] = []; let w = 0, antes = '';
  for (const c of txt.toUpperCase()) {
    w -= JUNTAS[antes + c] ?? 0; antes = c;
    const inv = c === '¡' ? '!' : c === '¿' ? '?' : '', T = TILDE[c], base = (G[inv || (T ? T[0] : c)] ?? G['?']).split(' ');
    const f = inv ? base.map((r) => [...r].reverse().join('')).reverse() : base, ancho = f[0].length;
    if (T) sig.push({ filas: [T[1], T[2]], y: 0, x: w + (ancho < T[1].length ? -((T[1].length - ancho) >> 1) : 0) });
    sig.push({ filas: f, y: ARRIBA + (inv ? 2 : 0), x: w }); if (c === ' ') huecos.push([w, w + ancho + 2]); w += ancho + 1;
  }
  w = Math.max(1, w - 1) + 2;   // (a px on each side for the accents)
  const m = new Uint8Array(w * FILAS);
  for (const s of sig) s.filas.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] === 'X' && s.x + i + 1 >= 0 && s.x + i + 1 < w) m[(s.y + j) * w + s.x + i + 1] = 1; });
  return { m, w, h: FILAS, huecos };
}
/** The feet of the strokes in a mask of the alphabet: 1 where there is nothing under two pixels or more together. One alone is a corner or the step of
 *  a slanted line, and in shade it would be the grey square of a smoothed edge. Pure. */
export function pies(m: Uint8Array, w: number, h: number): Uint8Array {
  const pie = (x: number, y: number): boolean => x >= 0 && x < w && m[y * w + x] === 1 && (y + 1 >= h || m[(y + 1) * w + x] !== 1);
  return m.map((_, i) => { const x = i % w, y = (i / w) | 0; return pie(x, y) && (pie(x - 1, y) || pie(x + 1, y)) ? 1 : 0; });
}

export interface Letra {
  /** How many times bigger than the alphabet (a capital is 10 px high). */
  k: 1 | 2 | 3 | 4 | 6;
  /** The three bands, top to bottom (0xRRGGBB). */
  bandas: readonly [number, number, number];
  /** Px of the ink outline, of the white rim outside it, and of the shadow under it all (whole pixels of the word: see `granoDe`). */
  tinta?: number; borde?: number; sombra?: number; colTinta?: number; colBorde?: number;
  /** How much it leans (0 straight). */
  inclina?: number;
  /** Letters painted on a board or a ribbon: each one with its outline and nothing more, with the colour of the board between them. Without it the ink
   *  makes one plate of the whole word, which is what it needs over the grass, the sky or the people. */
  suelta?: boolean;
}
const oscurece = (c: number, k: number): number => (Math.round((c >> 16) * k) << 16) | (Math.round(((c >> 8) & 255) * k) << 8) | Math.round((c & 255) * k);

/** The ink also fills the slits it leaves between two letters and inside them (up to twice `n` px) and every pocket it closes (the C before a T), so
 *  that a word is one solid plate, as in the title of an arcade game, and nothing of the picture behind shows through it. */
function tapaHuecos(dist: Uint8Array, w: number, h: number, R: number, n: number): void {
  const pasa = (m: Uint8Array, dx: number, dy: number, busca: 0 | 1): Uint8Array => m.map((_, i) => {
    const x = i % w, y = (i / w) | 0; for (let d = -n; d <= n; d++) { const X = x + dx * d, Y = y + dy * d; if ((X < 0 || Y < 0 || X >= w || Y >= h ? 0 : m[Y * w + X]) === busca) return busca; } return (1 - busca) as 0 | 1;
  });
  const lleno = pasa(pasa(pasa(pasa(dist.map((d) => (d <= R ? 1 : 0)), 1, 0, 1), 0, 1, 1), 1, 0, 0), 0, 1, 0); for (let i = 0; i < dist.length; i++) if (lleno[i] && dist[i] > R) dist[i] = R;
  // (what is outside is what can be reached from the edge of the picture)
  const fuera = new Uint8Array(w * h), va: number[] = [], entra = (i: number): void => { if (!fuera[i] && dist[i] > R) { fuera[i] = 1; va.push(i); } };
  for (let x = 0; x < w; x++) { entra(x); entra((h - 1) * w + x); } for (let y = 0; y < h; y++) { entra(y * w); entra(y * w + w - 1); }
  while (va.length) { const i = va.pop()!, x = i % w; if (x) entra(i - 1); if (x < w - 1) entra(i + 1); if (i >= w) entra(i - w); if (i < w * (h - 1)) entra(i + w); }
  for (let i = 0; i < dist.length; i++) if (dist[i] > R && !fuera[i]) dist[i] = R;
}
/** Paints the letters from a mask (1 inside a letter) into RGBA pixels of the same size. `y0` and `y1`: the top and the foot of the capitals;
 *  `q`: how many pixels of the mask each one of the alphabet has. The ink, the rim and the shadow of `L` are in pixels of the mask. A 2 in the mask is a
 *  space between two words: ink too, so that a title is one plate and not two joined by a thread. A 3 is the foot of a stroke: letter, in shade. Pure. */
export function pintaLetras(mask: Uint8Array, w: number, h: number, y0: number, y1: number, L: Letra, q: number = L.k): Uint8ClampedArray<ArrayBuffer> {
  const o = new Uint8ClampedArray(w * h * 4), R = L.tinta ?? 2, S = L.sombra ?? 2, B = L.borde ?? 0, ink = L.colTinta ?? 0x1a1230, rim = L.colBorde ?? 0xffffff;
  const dist = new Uint8Array(w * h).fill(255);   // how far (in rings of px) from a letter, up to R + B
  for (let i = 0; i < mask.length; i++) if (mask[i] === 1 || mask[i] === 3) dist[i] = 0;
  const anillos = (r0: number, r1: number): void => {
    for (let r = r0; r <= r1; r++) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x; if (dist[i] !== 255) continue;
      // squares and crosses by turns: a round outline
      const n = (x && dist[i - 1] === r - 1) || (x < w - 1 && dist[i + 1] === r - 1) || (y && dist[i - w] === r - 1) || (y < h - 1 && dist[i + w] === r - 1)
        || (r % 2 === 0 && ((x && y && dist[i - w - 1] === r - 1) || (x < w - 1 && y && dist[i - w + 1] === r - 1) || (x && y < h - 1 && dist[i + w - 1] === r - 1) || (x < w - 1 && y < h - 1 && dist[i + w + 1] === r - 1)));
      if (n) dist[i] = r;
    }
  };
  anillos(1, R); if (R && !L.suelta) {
    for (let i = 0; i < mask.length; i++) if (mask[i] === 2 && dist[i] > R) dist[i] = R; tapaHuecos(dist, w, h, R, q + 1);
    // (the plate has a straight top and a straight foot: from its first pixel to its last one, each row of the capitals is ink)
    for (let y = Math.max(0, y0 - R); y < Math.min(h, y1 + R); y++) { let a = 0, b = w - 1; while (a < w && dist[y * w + a] > R) a++; while (b > a && dist[y * w + b] > R) b--; for (let x = a; x < b; x++) if (dist[y * w + x] > R) dist[y * w + x] = R; }
  }
  anillos(R + 1, R + B);
  const put = (i: number, c: number): void => { o[i * 4] = c >> 16; o[i * 4 + 1] = (c >> 8) & 255; o[i * 4 + 2] = c & 255; o[i * 4 + 3] = 255; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, d = dist[i];
    if (d === 0) {
      const v = (y - y0) / Math.max(1, y1 - y0), c = L.bandas[v < 0.4 ? 0 : v < 0.7 ? 1 : 2]; put(i, mask[i] === 3 ? oscurece(c, 0.68) : c);
    } else if (d <= R) put(i, ink);
    else if (d <= R + B) put(i, rim);
  }
  // the shadow is under the foot of the word and nowhere else: at the side it would show as a loose square at each step of the slant
  for (let x = 0; x < w; x++) { let y = h - 1; while (y >= 0 && dist[y * w + x] > R + B) y--; if (y >= y1 - 1) for (let s = 1; s <= S && y + s < h; s++) put((y + s) * w + x, ink); }
  return o;
}

/** The pixel a word is drawn with, px: half of the one of its letters when they are 2, 4 or 6 times the alphabet, and the same when they are 3. */
export const granoDe = (k: Letra['k']): number => (k === 3 ? 3 : Math.max(1, k >> 1));
/** The measures of a word in its own pixels (`g` px each): `q` for each one of the alphabet, and those of its ink, its rim and its shadow. */
function rejilla(L: Letra): { g: number; q: number; tinta: number; borde: number; sombra: number; pad: number } {
  const g = granoDe(L.k), en = (v: number): number => Math.ceil(v / g), borde = en(L.borde ?? 0);
  // (between the letter and a white rim the ink needs two pixels, or the word looks hollow)
  const tinta = Math.max(borde ? 2 : 0, en(L.tinta ?? 2));
  return { g, q: L.k / g, tinta, borde, sombra: en(L.sombra ?? 2), pad: tinta + borde + 1 };
}
/** The size on the screen of a word without painting it, px (its outline and its lean included). */
export function anchoLetrero(txt: string, L: Letra): number { const R = rejilla(L); return (mascara(txt).w * R.q + Math.round((L.inclina ?? 0.2) * FILAS * R.q) + R.pad * 2) * R.g; }

/** The pixels of a word, and how many px of the screen each one takes (`g`). Pure. */
export function pixelesDe(txt: string, L: Letra): { d: Uint8ClampedArray<ArrayBuffer>; W: number; H: number; g: number } {
  const M = mascara(txt), lean = L.inclina ?? 0.2, { g, q, tinta, borde, sombra, pad } = rejilla(L), w = M.w * q, h = M.h * q;
  // slanted, a whole pixel of its own at a time
  const W = w + Math.round(lean * h) + pad * 2, H = h + pad * 2 + sombra, m = new Uint8Array(W * H);
  // (the lower half of the foot of a stroke is in shade: the letters have a body. It is worked out before they lean, so that no step of the slant has
  //  any. A caption, without ink, is flat)
  const F = pies(M.m, M.w, M.h);
  for (let y = 0; y < h; y++) { const dx = pad + Math.round(lean * (h - 1 - y)), f = Math.floor(y / q) * M.w, bajo = q > 1 && tinta > 0 && y % q >= q - (q >> 1); for (let x = 0; x < w; x++) { const j = f + Math.floor(x / q); if (M.m[j]) m[(y + pad) * W + x + dx] = bajo && F[j] ? 3 : 1; } }
  // (each space, and what is left beside it up to the letters at both sides, as at the top of a J)
  for (const [a, b] of M.huecos) for (let y = pad + ARRIBA * q - tinta; y < pad + (ARRIBA + ALTO) * q + tinta; y++) {
    const dx = pad + Math.round(lean * (h - 1 - (y - pad))), f = Math.max(ARRIBA, Math.min(ARRIBA + ALTO - 1, Math.floor((y - pad) / q))) * M.w; let i = a, j = b;
    while (i > 0 && a - i < 5 && !M.m[f + i - 1]) i--; while (j < M.w && j - b < 5 && !M.m[f + j]) j++;
    for (let x = i * q; x < j * q; x++) if (!m[y * W + x + dx]) m[y * W + x + dx] = 2;
  }
  return { d: pintaLetras(m, W, H, pad + ARRIBA * q, pad + (ARRIBA + ALTO) * q, { ...L, tinta, borde, sombra }, q), W, H, g };
}
/** A word as a picture. */
export function letrero(txt: string, L: Letra): HTMLCanvasElement {
  const { d, W, H, g } = pixelesDe(txt, L), t = document.createElement('canvas'); t.width = W; t.height = H; const c = t.getContext('2d')!, im = c.createImageData(W, H);
  im.data.set(d); c.putImageData(im, 0, 0); if (g === 1) return t;
  const o = document.createElement('canvas'); o.width = W * g; o.height = H * g; const z = o.getContext('2d')!; z.imageSmoothingEnabled = false; z.drawImage(t, 0, 0, W * g, H * g);
  return o;
}
/** Where the middle of the capitals is in the picture of `letrero`, px from its top (the accents and the feet of ¡ stick out). */
export const medioLetrero = (L: Letra): number => rejilla(L).pad * granoDe(L.k) + (ARRIBA + ALTO / 2) * L.k;
