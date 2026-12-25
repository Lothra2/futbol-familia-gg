import type { Btn } from '../input/router';
import { FACING, paintBall } from '../view/ballart';

/** The buttons of a touch screen, the stick and the small signs of the match, pixel by pixel: they lie over the picture all the time, so they are made
 *  of the same squares as it is, with nothing round, blurred or glowing about them. All of it is pure: it fills buffers. */

/** A small picture: 0xRRGGBB, or -1 where there is nothing. */
export interface Dibujo { w: number; h: number; px: Int32Array }
export const TINTA_B = 0x1a1230;
const CREMA = 0xfff4de, ORO = 0xffd447;

/** `#` ink, `o` the colour of the sign, `+` its light and `-` its shade. */
const lee = (filas: string, col: number, luz: number, sombra: number): Dibujo => {
  const F = filas.split(' '), w = F[0].length, px = new Int32Array(w * F.length).fill(-1);
  F.forEach((r, y) => { for (let x = 0; x < w; x++) px[y * w + x] = r[x] === '#' ? TINTA_B : r[x] === 'o' ? col : r[x] === '+' ? luz : r[x] === '-' ? sombra : -1; });
  return { w, h: F.length, px };
};
/** The ball of the match, `r` px of radius. */
const pelota = (r: number): Dibujo => {
  const n = Math.ceil(r) * 2 + 2, d = new Uint8ClampedArray(n * n * 4); paintBall(d, n, FACING, { r });
  return { w: n, h: n, px: Int32Array.from({ length: n * n }, (_, i) => (d[i * 4 + 3] ? (d[i * 4] << 16) | (d[i * 4 + 1] << 8) | d[i * 4 + 2] : -1)) };
};
export const SIGNOS: Record<Btn | 'kick', Dibujo> = {
  shoot: pelota(9), kick: pelota(9),
  pass: lee('.......##..... .......#+#.... .......#o+#... ########oo+#.. #++++++oooo+#. #oooooooooooo# #------oooo-#. ########oo-#.. .......#o-#... .......#-#.... .......##.....', 0x7be36a, 0xd2ffb8, 0x3aa84a),
  sprint: lee('.....#####. ....#+oo#.. ....#+oo#.. ...#+oo#... ...#+oo#... ..#+oo####. ..#+ooooo#. .#####oo#.. ....#oo#... ....#o-#... ...#oo#.... ...#o#..... ..#-#...... ..##....... ..#........', ORO, 0xfff6b8, 0xf0a22e),
  special: lee('.......#....... ......#+#...... ......#+#...... .....#+oo#..... .....#+oo#..... ######ooo###### #+++oooooooo--# .#+ooooooooo-#. ..#+ooooooo-#.. ...#+ooooo-#... ...#+ooooo-#... ..#+oooooo--#.. ..#ooo###oo-#.. ..####...####..', ORO, 0xfff6b8, 0xf0a22e),
  jump: lee('......#...... .....#+#..... ....#+oo#.... ...#+oooo#... ..#+oooooo#.. .####ooo####. ....#ooo#.... ....#oo-#.... ....#oo-#.... ....#####.... ............. ..#########.. ..#+ooooo-#.. ..#########..', 0xff9ad6, 0xffd9f0, 0xd85aa0),
};
/** The star at the end of the bar of the powers. */
export const ESTRELLITA = lee('...+... ...+... +++++++ .+++++. ..+++.. .++.++. .+...+.', 0xffffff, 0xffffff, 0xffffff);

/** The button of the pause: a gold plate with its corners cut and its ink rim, `n` px a side. */
export function placa(n = 24): Dibujo {
  const px = new Int32Array(n * n).fill(-1), en = (x: number, y: number, x0: number, y0: number, w: number, h: number): boolean => { const j = y - y0, i = x - x0; if (j < 0 || j >= h) return false; const c = Math.max(0, 3 - Math.min(j, h - 1 - j)); return i >= c && i < w - c; };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    if (!en(x, y, 0, 0, n, n)) continue; let c = TINTA_B; const barra = y >= 7 && y < 16 && ((x >= 7 && x < 10) || (x >= n - 10 && x < n - 7));
    if (en(x, y, 2, 2, n - 4, n - 4)) c = 0xc07a1e; if (en(x, y, 2, 2, n - 4, n - 7)) c = barra ? TINTA_B : y < 4 ? 0xfff6b8 : y > n - 8 ? 0xffa42e : ORO; px[y * n + x] = c;
  }
  return { w: n, h: n, px };
}

/** A picture for the page, each of its pixels a clean square. `caja`: the side of the box it is in the middle of, px of its own. */
export function svgDe(d: Dibujo, caja = Math.max(d.w, d.h), clase = ''): string {
  const por = new Map<number, string>(), ox = Math.floor((caja - d.w) / 2), oy = Math.floor((caja - d.h) / 2);
  for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w;) { const c = d.px[y * d.w + x]; let n = 1; while (x + n < d.w && d.px[y * d.w + x + n] === c) n++; if (c >= 0) por.set(c, `${por.get(c) ?? ''}M${x + ox} ${y + oy}h${n}v1h-${n}z`); x += n; }
  return `<svg${clase ? ` class="${clase}"` : ''} viewBox="0 0 ${caja} ${caja}" shape-rendering="crispEdges" aria-hidden="true">${[...por].map(([c, p]) => `<path fill="#${c.toString(16).padStart(6, '0')}" d="${p}"/>`).join('')}</svg>`;
}

/** Letters of 5 px for what a button is called. */
const CHICAS: Record<string, string> = { A: '### #.# ### #.# #.#', C: '### #.. #.. #.. ###', E: '### #.. ##. #.. ###', I: '# # # # #', L: '#.. #.. #.. #.. ###', O: '### #.# #.# #.# ###', P: '### #.# ### #.. #..', R: '##. #.# ##. #.# #.#', S: '### #.. ### ..# ###', T: '### .#. .#. .#. .#.', '!': '# # # . #', '¡': '# . # # #', ':': '. # . # .', 1: '.# ## .# .# .#', 2: '### ..# ### #.. ###' };
export const anchoChico = (t: string): number => [...t.toUpperCase()].reduce((s, c) => s + (CHICAS[c]?.split(' ')[0].length ?? 2) + 1, -1);
/** Which pixels a small word lights, from its top left corner. */
export function chicas(t: string): [number, number][] {
  const P: [number, number][] = []; let x = 0;
  for (const l of t.toUpperCase()) { const F = (CHICAS[l] ?? '.. .. .. .. ..').split(' '); F.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] === '#') P.push([x + i, j]); }); x += F[0].length + 1; }
  return P;
}

/** The colour each button lights up in when it answers what is coming. */
const LUZ: Record<Btn | 'kick', number> = { shoot: 0xff7a6b, kick: 0xff7a6b, jump: 0xff9ad6, special: ORO, pass: 0x8df07a, sprint: ORO };
export interface Estado {
  b: Btn | 'kick'; nombre: string; /** normal: solid; suave: glass; minimo: almost nothing, and without a name. */ look: 'normal' | 'suave' | 'minimo';
  /** The colour of whoever plays with it, for when it is held. */ tono: number; held: boolean;
  /** How full the power is (0 to 1; only Especial shows it) and whether it is ready. */ lleno: number; listo: boolean;
  /** It solves what is coming at her (`ya`: right now); `fase` 0 or 1, the two pictures of its beat. */ pide: boolean; ya: boolean; fase: 0 | 1;
}
/** Px around a button for the rings it lights up with. */
export const MARGEN = 8;
type Lienzito = { M: number; d: Uint8ClampedArray<ArrayBuffer>; pon: (x: number, y: number, col: number, a?: number) => void; aro: (r0: number, r1: number, f: (x: number, y: number, dx: number, dy: number) => number, a: number, baja?: number) => void };
function hoja(M: number): Lienzito {
  const d = new Uint8ClampedArray(M * M * 4), c = M / 2;
  const pon = (x: number, y: number, col: number, a = 1): void => {
    if (x < 0 || y < 0 || x >= M || y >= M || a <= 0) return; const i = (y * M + x) * 4, b = d[i + 3] / 255, n = a + b * (1 - a), m = (v: number, k: number): number => (v * a + d[i + k] * b * (1 - a)) / n;
    d[i] = m(col >> 16, 0); d[i + 1] = m((col >> 8) & 255, 1); d[i + 2] = m(col & 255, 2); d[i + 3] = n * 255;
  };
  // the pixels between two circles; `f` says the colour of each one (-1: none)
  const aro: Lienzito['aro'] = (r0, r1, f, a, baja = 0) => { for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) { const dx = x + 0.5 - c, dy = y + 0.5 - c, q = Math.hypot(dx, dy); if (q > r0 && q <= r1) { const k = f(x, y, dx, dy); if (k >= 0) pon(x, y + baja, k, a); } } };
  return { M, d, pon, aro };
}
const mezcla = (a: number, b: number, k: number): number => { const m = (s: number): number => Math.round(((a >> s) & 255) * (1 - k) + ((b >> s) & 255) * k) << s; return m(16) | m(8) | m(0); };
/** The colour of a face with its light at the top left and its shade at the foot: a button that sticks out. */
const relieve = (col: number, R: number) => (_x: number, _y: number, dx: number, dy: number): number => { const k = (dx * 0.5 + dy) / R; return k < -0.72 ? mezcla(col, 0xffffff, 0.55) : k > 0.66 ? mezcla(col, TINTA_B, 0.28) : col; };

/** A button of `N` px across, in a picture of `N + 2 * MARGEN`. */
export function pintaBoton(N: number, e: Estado): { M: number; d: Uint8ClampedArray<ArrayBuffer> } {
  const h = hoja(N + MARGEN * 2), R = N / 2, c = h.M / 2, vidrio = e.look !== 'normal', llama = e.pide && !e.held, lleno = e.held || llama, luz = e.ya ? 0xffe45c : LUZ[e.b], plano = (k: number) => (): number => k;
  // what lights it up: a white ring and one of its colour, that beat
  if (llama) {
    const g = e.fase * 2, borde = e.ya ? 0xffa02e : luz, p = Math.PI / (e.ya ? 8 : 6); h.aro(R - 1, R + 2 + g, plano(0xffffff), 1); h.aro(R + 2 + g, R + 4 + g, plano(borde), 1);
    // (and rays, that go in and out with it)
    h.aro(R + 4 + g, R + (e.ya ? 7 : 6) + g, (_x, _y, dx, dy) => (Math.abs(((Math.atan2(dy, dx) / p + 32 + e.fase * 0.5) % 1) - 0.5) < 0.24 ? borde : -1), 1);
  } else if (!vidrio && !e.held) h.aro(-1, R, (_x, _y, dx, dy) => (Math.hypot(dx, dy + 2) <= R ? -1 : TINTA_B), 1, 2);
  if (lleno) h.aro(-1, R - 1, relieve(e.held ? e.tono : luz, R), 1);
  else {
    h.aro(-1, R - 1, vidrio ? plano(CREMA) : relieve(CREMA, R), e.look === 'suave' ? 0.16 : vidrio ? 0.1 : 0.9);
    if (e.listo) h.aro(-1, R - 1, relieve(ORO, R), 0.94);
    else if (e.b === 'special' && e.lleno > 0) { const r = R - 2, top = r - e.lleno * r * 2; h.aro(-1, r, (_x, _y, _dx, dy) => (dy < top ? -1 : dy < top + 1 ? 0xfff6b8 : ORO), 0.85); }
    // (a thin light inside the ring, so that it is seen on a dark ground too)
    if (vidrio) h.aro(R - 3, R - 2, (_x, _y, dx, dy) => (dx + dy < 0 ? 0xffffff : -1), 0.34);
  }
  h.aro(R - 2, R, plano(TINTA_B), lleno || !vidrio ? 1 : e.listo ? 0.8 : e.look === 'suave' ? 0.42 : 0.36);
  // its sign and its name, one under the other
  const s = SIGNOS[e.b], con = e.look !== 'minimo' && !!e.nombre, y0 = Math.round(c - (s.h + (con ? 7 : 0)) / 2) + (e.held ? 1 : 0), x0 = Math.round(c - s.w / 2);
  for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) { const k = s.px[y * s.w + x]; if (k >= 0) h.pon(x0 + x, y0 + y, k); }
  if (con) {
    const X = Math.round(c - anchoChico(e.nombre) / 2), Y = y0 + s.h + 2, P = chicas(e.nombre).map(([a, b]): [number, number] => [a + X, b + Y]);
    const son = new Set(P.map(([a, b]) => b * h.M + a)), tinta = new Set<number>(); for (const [a, b] of P) for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const k = (b + j) * h.M + a + i; if (!son.has(k)) tinta.add(k); }
    for (const k of tinta) h.pon(k % h.M, Math.floor(k / h.M), TINTA_B); for (const [a, b] of P) h.pon(a, b, 0xffffff);
  }
  return { M: h.M, d: h.d };
}
/** The stick: the ring that comes out under the thumb, with a mark at each side, and the ball of the lever in the colour of who plays. */
export function pintaBase(N: number, vidrio: boolean): { M: number; d: Uint8ClampedArray<ArrayBuffer> } {
  const h = hoja(N), R = N / 2, c = N / 2, a = vidrio ? 0.55 : 0.75; h.aro(-1, R - 2, () => TINTA_B, vidrio ? 0.16 : 0.28); h.aro(R - 2, R, () => 0xffffff, a);
  for (let j = 0; j < 4; j++) for (let i = -j; i <= j; i++) { const o = Math.round(R) - 6 - j; for (const [x, y] of [[i, -o - 1], [i, o], [-o - 1, i], [o, i]]) h.pon(Math.floor(c) + x, Math.floor(c) + y, 0xffffff, a); }
  return { M: N, d: h.d };
}
export function pintaPalanca(N: number, tono: number): { M: number; d: Uint8ClampedArray<ArrayBuffer> } {
  const h = hoja(N), R = N / 2; h.aro(-1, R - 1, relieve(tono, R), 1); h.aro(R - 2, R, () => TINTA_B, 1);
  const o = Math.round(R * 0.55); for (const [x, y] of [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [0, 2]]) h.pon(o + x, o + y, 0xffffff); return { M: N, d: h.d };
}
