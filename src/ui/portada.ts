import type Phaser from 'phaser';
import { asset } from '../asset';
import { mascara } from '../view/letras';
import { WORLDS } from '../view/worlds';
import { ORO, NIEVE, TINTA, actor, aire, azar, balon, banda, caja, chispas, clamp01, css, cual, destello, entra, escribe, estallido, foto, fugas, lerp, lista, mezcla, nitido, palabra, poligono, pon, pose, rayos, rebasa, recorte, sacude, sale, sombra, trama, tramo, velo, type Actor, type C } from './lienzo';

/** The title of the game: the six of the family on the pitch of one of the four kingdoms, with its stands full, heading the ball from one to the
 *  next under a logo that comes in with a bang. The same scene goes on behind the main menu, where whoever goes with the chosen option steps
 *  forward. Everything is a function of the seconds since it began. */
export interface Tierra { img: string; cielo: number; mundo: keyof typeof WORLDS; noche: number; mota: readonly number[]; color: number }
export const TIERRAS: Tierra[] = [
  { img: 'bg2_volcan', cielo: 0x00a0fc, mundo: 'bosque', noche: 0, mota: [0xffffff, 0xfff3b0], color: 0x2f9e4a },
  { img: 'bg_arrecife', cielo: 0x32c3ee, mundo: 'arrecife', noche: 0, mota: [0xffffff, 0xbff3ff], color: 0x1f8fc8 },
  { img: 'bg_nubes', cielo: 0xb983a8, mundo: 'nubes', noche: 0.12, mota: [0xffffff, 0xfff0c0], color: 0x7a5ac8 },
  { img: 'bg_volcan', cielo: 0x3b2c6e, mundo: 'volcan', noche: 0.34, mota: [0xffb23f, 0xff6a2a, 0xffe45c], color: 0xc8402a },
];
/** How long each kingdom stays, seconds. */
const TURNO = 14;
/** Who they are, from left to right, and what each does when it is his moment. */
export const FAMILIA = ['papa', 'mama', 'sophie', 'thor', 'alana', 'juandi'] as const;
const ROPA = [0x2f6fe0, 0xffd447, 0xe8423a, 0xffffff, 0x5ddb43, 0xff8a2a, 0xb98cff, 0x4cc9e8], PIEL = [0xf6c79a, 0xd99a66, 0x9a5f3a, 0xffd9b8], PELO = [0x2a1a14, 0x5a3420, 0x1a1230, 0xc8843a];
/** When the parts of the logo land, in seconds since the scene begins: with the opening (on the hits of its music) or by itself. */
export const GOLPES = { apertura: [0.4, 1, 2], corta: [0.18, 0.42, 0.72] } as const;
export type Llegada = keyof typeof GOLPES;

/** What steps forward in the main menu with each option. */
export const HEROES: Record<string, { quien: string; anims: string[]; col: number; claro: number }> = {
  quick: { quien: 'juandi', anims: ['taunt_right'], col: 0xd99a00, claro: 0xffd447 },
  cup: { quien: 'papa', anims: ['banzai_down', 'celebrate_down'], col: 0xb8322a, claro: 0xff7a4a },
  training: { quien: 'thor', anims: ['nk_banzai_down', 'celebrate_down'], col: 0x1f7a4a, claro: 0x5ddb83 },
  vitrina: { quien: 'mama', anims: ['dance_down', 'celebrate_down'], col: 0x5a3ab0, claro: 0xb98cff },
  settings: { quien: 'alana', anims: ['laugh_right', 'laugh_down'], col: 0x1a7fa8, claro: 0x7be3ff },
  guide: { quien: 'sophie', anims: ['clap_down', 'celebrate_down'], col: 0xc03a80, claro: 0xff8ac4 },
  daily: { quien: 'sophie', anims: ['dance_down', 'celebrate_down'], col: 0xc03a80, claro: 0xff8ac4 },
};

export class Portada {
  private fotos = new Map<string, HTMLImageElement>(); private suelos = new Map<string, HTMLCanvasElement>(); private fans: HTMLCanvasElement | null = null;
  /** Which kingdom comes first. */
  private primera = Math.floor(Math.random() * TIERRAS.length);
  constructor(private game: Phaser.Game) { for (const t of TIERRAS) this.fotos.set(t.img, foto(asset(`assets/stadium/${t.img}.png`))); }
  private quien(id: string): Actor | null { return actor(this.game, id); }
  tierra(t: number): Tierra { return TIERRAS[(this.primera + Math.floor(Math.max(0, t) / TURNO)) % TIERRAS.length]; }

  // ---------------------------------------------------------------- the place
  private horizonte(H: number): number { return Math.round(H * 0.6); }
  /** The grass in perspective: the stripes of the mower run away to the horizon, with a white line and the centre circle. */
  private suelo(k: Tierra, W: number, H: number): HTMLCanvasElement {
    const key = `${k.img}_${W}x${H}`; let o = this.suelos.get(key); if (o) return o;
    const hz = this.horizonte(H), w = W + 48, h = H - hz; o = document.createElement('canvas'); o.width = w; o.height = h; const x = o.getContext('2d')!, im = x.createImageData(w, h), d = im.data, S = WORLDS[k.mundo];
    const num = (s: string): number => parseInt(s.slice(1), 16), a = num(S.stripe[0]), b = num(S.stripe[1]), linea = num(S.line), noche = 0x1a1440, cx = w / 2, cy = h * 0.62;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const p = (j + h * 0.55) / (h * 1.55), X = (i - cx) / p, franja = Math.floor(X / 46 + 1000), q = X / 46 + 1000 - franja, dither = ((i * 7 + j * 13) % 4) / 26;
      let col = (franja + Math.floor(Math.log(p) * 5.5 + 40)) % 2 ? (q < dither ? b : a) : q < dither ? a : b;
      const n = azar(i * 0.731 + j * 57.7); if (n > 0.93) col = mezcla(col, 0xffffff, 0.12); else if (n < 0.1) col = mezcla(col, 0x000000, 0.1);
      const e = Math.hypot((i - cx) / (W * 0.43), (j - cy) / (h * 0.33)); if (Math.abs(e - 1) < 0.02 + 0.012 / Math.max(0.25, Math.abs((j - cy) / (h * 0.33)))) col = mezcla(col, linea, 0.8);
      if (j >= 3 && j < 5) col = mezcla(col, linea, 0.9); if (j < 3) col = mezcla(col, 0x000000, 0.25);
      if (k.noche) col = mezcla(col, noche, k.noche * 1.3); const z = (j * w + i) * 4; d[z] = col >> 16; d[z + 1] = (col >> 8) & 255; d[z + 2] = col & 255; d[z + 3] = 255;
    }
    x.putImageData(im, 0, 0); if (this.suelos.size > 7) this.suelos.delete(this.suelos.keys().next().value!); this.suelos.set(key, o); return o;
  }
  /** The people of the stands: 32 kids of 9 x 11 px, sitting and with their arms up. */
  private publico(): HTMLCanvasElement {
    if (this.fans) return this.fans; const o = this.fans = document.createElement('canvas'); o.width = 32 * 9; o.height = 22; const x = o.getContext('2d')!, r = (c: number, a: number, b: number, w: number, h: number): void => { x.fillStyle = css(c); x.fillRect(a, b, w, h); };
    for (let i = 0; i < 32; i++) for (let p = 0; p < 2; p++) {
      const X = i * 9, Y = p * 11, ro = ROPA[Math.floor(azar(i * 3) * ROPA.length)], pi = PIEL[Math.floor(azar(i * 5 + 1) * 4)], pe = PELO[Math.floor(azar(i * 7 + 2) * 4)];
      r(TINTA, X + 1, Y + 1, 7, 10); r(ro, X + 2, Y + 7, 5, 4); r(pi, X + 2, Y + 3, 5, 4); r(pe, X + 2, Y + 2, 5, 2); r(TINTA, X + 3, Y + 5, 1, 1); r(TINTA, X + 5, Y + 5, 1, 1);
      if (p) { r(pi, X, Y + 2, 1, 4); r(pi, X + 8, Y + 2, 1, 4); r(0xc8283a, X + 3, Y + 6, 3, 1); } else r(mezcla(ro, 0, 0.25), X + 2, Y + 10, 5, 1);
    }
    return o;
  }
  /** The kingdom behind, its stands and its grass. `x` moves the camera to the sides: what is far moves less. */
  lugar(c: C, k: Tierra, t: number, x: number, animo: number): void {
    const W = c.canvas.width, H = c.canvas.height, hz = this.horizonte(H), im = this.fotos.get(k.img), top = hz - 12 - 230;
    caja(c, css(k.cielo), 0, 0, W, hz); if (lista(im)) { const off = ((Math.round(W * 0.5 - 360 - x * 0.25 - t * 1.5) % 1280) + 1280) % 1280; for (let q = off - 1280; q < W; q += 1280) c.drawImage(im, q, top); }
    // the stands: a wall of people that jumps in waves, the lit boards under them
    const f = this.publico(), y0 = hz - 34, n = Math.ceil(W / 9) + 6; caja(c, css(mezcla(0x241a44, k.color, 0.25)), 0, y0 + 4, W, 34); trama(c, 0x0b0724, 0.35, 0, y0 + 4, W, 30);
    for (let fila = 0; fila < 2; fila++) for (let i = -2; i < n; i++) {
      const v = Math.floor(azar(i * 1.7 + fila * 31) * 32), s = Math.sin(t * 5.2 + i * 0.42 + fila * 1.7 + azar(i + fila * 9) * 1.4), up = s > 1 - animo * 1.5, dy = Math.round(Math.max(0, s) * (1 + animo * 4));
      c.drawImage(f, v * 9, up ? 11 : 0, 9, 11, Math.round(i * 9 + (fila ? 4 : 0) - x * 0.6), y0 - 6 + fila * 9 - dy, 9, 11);
    }
    if (k.noche) trama(c, 0x1a1440, k.noche, 0, y0 - 14, W, 26);
    for (let i = 0; i < 5; i++) { const q = Math.floor(t * 3.1 + i * 7.3), u = (t * 3.1 + i * 7.3) % 1; if (u < 0.22 && azar(q * 3.7 + i) < 0.3 + animo * 0.5) { const fx = azar(q + i * 13) * W, fy = y0 - 2 + azar(q * 5 + i) * 14; caja(c, '#ffffff', fx - 2, fy, 5, 1); caja(c, '#ffffff', fx, fy - 2, 1, 5); } }
    caja(c, '#120a2e', 0, hz - 15, W, 15); caja(c, css(mezcla(k.color, 0xffffff, 0.35)), 0, hz - 15, W, 1); caja(c, '#05030f', 0, hz - 1, W, 1);
    const L = { k: 1, bandas: [0xfff3b0, 0xffd447, 0xffb23f], tinta: 0, sombra: 0, inclina: 0 } as const, txt = 'FAMILIA GG   COPA DE LOS CUATRO REINOS   ', w = palabra(txt, L).width, q = Math.round(((t * 22 + x * 0.8) % w) + w) % w; for (let X = -q; X < W; X += w) c.drawImage(palabra(txt, L), X, hz - 18);
    c.drawImage(this.suelo(k, W, H), Math.round(-24 - x), hz);
  }
  /** Leaves, spray, feathers or embers in the air. */
  private motas(c: C, k: Tierra, t: number): void {
    const W = c.canvas.width, H = c.canvas.height, sube = k.mundo === 'volcan' || k.mundo === 'arrecife';
    for (let i = 0; i < 22; i++) { const v = 6 + azar(i) * 12, y = ((azar(i * 3) * H + (sube ? -1 : 1) * t * v) % H + H) % H, x = ((azar(i * 7) * W + t * (4 + azar(i * 5) * 9) + Math.sin(t * 1.3 + i) * 9) % W + W) % W; caja(c, css(k.mota[i % k.mota.length], 0.75), x, y, 1 + (i % 3 === 0 ? 1 : 0), 1 + (i % 3 === 0 ? 1 : 0)); }
  }

  // ---------------------------------------------------------------- the logo
  /** The two lines of the name. `g` are the seconds at which FÚTBOL, FAMILIA and GG land. */
  private logo(c: C, t: number, g: readonly number[], arriba: number, W: number): void {
    const A = { k: 4, bandas: ORO, tinta: 4, borde: 2, sombra: 4, inclina: 0.16 } as const, B = { k: 3, bandas: NIEVE, tinta: 3, borde: 2, colBorde: 0x2f6fe0, sombra: 3, inclina: 0.16 } as const, G = { k: 4, bandas: [0xffd8e6, 0xff5e8a, 0xd8285e], tinta: 4, borde: 2, sombra: 4, inclina: 0.16 } as const;
    const ancho = (s: string): number => mascara(s).w - 2, pre = palabra('FÚTB', A), fin = palabra('L', A), hueco = 46, wa = ancho('FÚTB') * 4, wl = ancho('L') * 4, tot = wa + 4 + hueco + wl, cx = W / 2, xa = Math.round(cx - tot / 2) - 11, y1 = arriba + 34, y2 = y1 + 45;
    // each word falls from the front of the screen and turns white when it lands
    const z = (u: number, g: number): number => (u < -0.1 ? 0 : u < -0.05 ? 2 : u < 0 ? (g + 1) / g : 1), blanco = (u: number): boolean => u >= 0 && u < 0.06;
    // FÚTB(o)L: its O is the ball
    const u1 = t - g[0], u2 = t - g[1], u3 = t - g[2], pone = (o: HTMLCanvasElement, x: number, Y: number, q: number, u: number): void => { if (!q) return; const y = Y + (blanco(u) ? 3 : 0), my = y + o.height / 2; nitido(c).drawImage(blanco(u) ? this.enBlanco(o) : o, Math.round(cx + (x - cx) * q), Math.round(my + (y - my) * q), Math.round(o.width * q), Math.round(o.height * q)); };
    const med = (o: HTMLCanvasElement, L: { k: number; tinta: number; borde: number }): number => { void o; return L.tinta + L.borde + 1 + 8 * L.k; }, respira = u3 > 0.6 ? Math.round(Math.sin(t * 2.2) * 1) : 0;
    const ya = y1 - med(pre, A) + respira, xl = xa + wa + 4 + hueco;
    pone(pre, xa, ya, z(u1, 2), u1); pone(fin, xl, ya, z(u1, 2), u1);
    const lb = palabra('FAMILIA', B), lg = palabra('GG', G), tb = lb.width + lg.width - 16, xb = Math.round(cx - tb / 2), yb = y2 - med(lb, B) - respira;
    pone(lb, xb, yb, z(u2, 3), u2);
    const bx = xa + wa + 4 + hueco / 2 + 9, by = y1 + respira;
    pone(lg, xb + lb.width - 16, y2 - med(lg, G) + 1 - respira, z(u3, 2), u3);
    // the ball comes back from the sky and falls into its place with the last blow
    if (u3 > -0.55) { const k = clamp01((u3 + 0.55) / 0.55), e = entra(k), r = Math.round(lerp(64, 19, sale(k))), q = u3 >= 0 && u3 < 0.16; balon(c, lerp(W * 0.86, bx, k), lerp(-90, by, e), Math.min(66, q ? 21 : r), 1, u3 < 0 ? u3 * 14 : Math.sin(t * 0.9) * 0.5, q ? { sx: 1.22, sy: 0.78 } : {}); }
    // the ribbon with the name of the cup, which opens from the middle
    const cinta = tramo(u3, 0.18, 0.4); if (cinta > 0) { const L = { k: 1, bandas: [0xffffff, 0xffffff, 0xd8e8ff], tinta: 1, sombra: 0, inclina: 0, suelta: true } as const, s = palabra('COPA DE LOS CUATRO REINOS', L), m = Math.round((s.width / 2 + 12) * rebasa(cinta)), y = y2 + 24; poligono(c, [cx - m - 5, y + 15, cx - m + 2, y - 1, cx + m + 5, y - 1, cx + m - 2, y + 15], '#1a1230'); poligono(c, [cx - m - 2, y + 13, cx - m + 4, y + 1, cx + m + 2, y + 1, cx + m - 4, y + 13], '#c4285e'); if (cinta >= 1) c.drawImage(s, Math.round(cx - s.width / 2), y - 1); }
    // a light crosses the letters now and then
    if (u3 > 1) { const w = ((t - g[2]) % 4.5) / 0.55; if (w < 1) this.brillo(c, [[pre, xa, ya], [fin, xl, ya], [lb, xb, yb], [lg, xb + lb.width - 16, y2 - med(lg, G) + 1 - respira]], lerp(xb - 60, xb + tb + 60, w)); }
    for (const [u, x, y, n] of [[u1, cx, y1, 26], [u2, cx, y2, 22], [u3, xb + lb.width + 20, y2, 40]] as const) { chispas(c, u, { n, x, y: y + 14, v: [60, 260], ang: [0, 1], g: 260, dur: 0.7, cols: [0xffffff, 0xffe45c, 0xffb23f], s: 3, semilla: n }); }
  }
  private blancos = new Map<HTMLCanvasElement, HTMLCanvasElement>();
  /** The same word with white letters: only its ink stays. */
  private enBlanco(o: HTMLCanvasElement): HTMLCanvasElement {
    let b = this.blancos.get(o); if (b) return b; b = document.createElement('canvas'); b.width = o.width; b.height = o.height; const x = b.getContext('2d')!; x.drawImage(o, 0, 0);
    const im = x.getImageData(0, 0, b.width, b.height), d = im.data; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 190) d[i] = d[i + 1] = d[i + 2] = 255; x.putImageData(im, 0, 0); this.blancos.set(o, b); return b;
  }
  private luz: HTMLCanvasElement | null = null;
  private brillo(c: C, ps: (readonly [HTMLCanvasElement, number, number])[], X: number): void {
    const l = this.luz ?? (this.luz = document.createElement('canvas'));
    for (const [o, x, y] of ps) { if (X < x - 30 || X > x + o.width + 30) continue; l.width = o.width; l.height = o.height; const q = l.getContext('2d')!; q.fillStyle = 'rgba(255,255,255,.75)'; for (let j = 0; j < o.height; j++) q.fillRect(Math.round(X - x - j * 0.5), j, 9, 1); q.globalCompositeOperation = 'destination-in'; q.drawImage(o, 0, 0); c.drawImage(l, x, y); }
  }

  // ---------------------------------------------------------------- the family
  /** Where each one stands: his feet, half of them a step behind. */
  private sitio(i: number, W: number, H: number): [number, number] { const paso = Math.min(68, (W - 24) / 6); return [W / 2 + (i - 2.5) * paso, H - 30 - (i % 2 ? 6 : 0)]; }
  /** They run to their places from both sides, jump together when the name is complete and then keep the ball in the air, from head to head. */
  private familia(c: C, t: number, junto: number, W: number, H: number, K = 2, donde = (i: number): [number, number] => this.sitio(i, W, H)): void {
    const salto = t - junto, rueda = t - junto - 2.1, HOP = 0.62, V = [0, 1, 2, 3, 4, 5, 4, 3, 2, 1], turno = Math.floor(rueda / HOP), w = rueda - turno * HOP, de = V[((turno % 10) + 10) % 10], a = V[(((turno + 1) % 10) + 10) % 10], z = K / 2;
    const orden = [1, 3, 5, 0, 2, 4];
    for (const i of orden) {
      const A = this.quien(FAMILIA[i]); if (!A) continue; const [x, y] = donde(i), lado = i < 3 ? -1 : 1, viene = tramo(t, junto - 1.75 + Math.abs(i - 2.5) * 0.08, junto - 0.55), falta = 1 - viene;
      if (viene < 1) { const X = x + lado * falta * (W * 0.62), m = cual(A, 'run_right', 'nk_gallop_right'); sombra(c, X, y, 20, 3); pon(c, A, m, pose(m, t + i * 0.1), X, y, lado < 0 ? K : -K); continue; }
      const llega = t - (junto - 0.55); let m = cual(A, 'idle_down'), p = pose(m, t + i * 0.83), dy = 0, sx = 1, sy = 1;
      if (salto < 0) { if (llega < 0.2) { m = cual(A, 'skid_right', 'idle_right'); sombra(c, x, y, 20, 3); pon(c, A, m, 0, x, y, lado < 0 ? K : -K); chispas(c, llega, { n: 7, x: x - lado * 14, y, v: [20, 70], ang: lado < 0 ? [0.86, 1] : [0.5, 0.64], dur: 0.3, cols: [0xffffff, 0xd8e8c8], s: 4, semilla: i, f: 'bola' }); continue; } if (salto > -0.14) { m = cual(A, 'land_down', 'idle_down'); p = 0; sx = 1.08; sy = 0.9; } }
      else if (salto < 1.5) { m = cual(A, 'celebrate_down', 'nk_banzai_down'); const u = (salto + i * 0.03) % 0.5; p = u < 0.4 ? 1 + (Math.floor(salto * 8) % 3) : 0; dy = Math.max(0, Math.sin(Math.min(1, u / 0.42) * Math.PI)) * (salto < 0.5 ? 30 : 16); if (u < 0.05 || u > 0.43) { sx = 1.1; sy = 0.88; } }
      else if (rueda > -0.2 && i === a && w > HOP - 0.17) { m = cual(A, 'header_down', 'nk_banzai_down'); p = Math.min(3, Math.floor((w - HOP + 0.17) * 24)); dy = 7 * z; }
      else if (rueda > 0 && i === de && w < 0.24) { m = cual(A, 'header_down', 'nk_banzai_down'); p = A.meta.anims.header_down ? 4 : 2; dy = 7 * z * (1 - w / 0.24); }
      else if (rueda > 0 && i === de) { m = cual(A, 'laugh_down', 'wag_down'); p = pose(m, t); }
      sombra(c, x, y, Math.round((20 - dy * 0.2) * z), Math.round(1.5 * K), 0.35 - dy * 0.004); pon(c, A, m, p, x, y - dy, K, sx, sy);
    }
  }
  /** The ball, from one forehead to the next. */
  private dominadas(c: C, t: number, junto: number, W: number, H: number, K = 2, donde = (i: number): [number, number] => this.sitio(i, W, H)): void {
    const rueda = t - junto - 2.1, HOP = 0.62, V = [0, 1, 2, 3, 4, 5, 4, 3, 2, 1], turno = Math.floor(rueda / HOP), w = rueda - turno * HOP, de = V[((turno % 10) + 10) % 10], a = V[(((turno + 1) % 10) + 10) % 10], z = K / 2;
    if (rueda > -HOP) {
      const u = rueda < 0 ? 0 : w / HOP, alto = (i: number): number => donde(i)[1] - 38 * K - Math.round(21 * z), [x0] = rueda < 0 ? [W * 0.5] : donde(de), [x1] = donde(rueda < 0 ? 0 : a), y0 = rueda < 0 ? -30 : alto(de), y1 = alto(rueda < 0 ? 0 : a), v = rueda < 0 ? 1 + rueda / HOP : u, sube = rueda < 0 ? 0 : 34 * z;
      const X = lerp(x0, x1, v), Y = lerp(y0, y1, v) - Math.sin(v * Math.PI) * sube, golpe = rueda >= 0 && w < 0.06; balon(c, X, Y, Math.round(12 * z), 1, (rueda * 7) * (x1 > x0 ? 1 : -1), golpe ? { ux: 0, uy: 1, sx: 0.74, sy: 1.24 } : {});
      if (rueda > 0) { chispas(c, w, { n: 6, x: x0, y: y0 + 11 * z, v: [40, 90], ang: [0.55, 0.95], g: 200, dur: 0.26, cols: [0xffffff, 0xffe45c], s: 2, semilla: turno }); }
    }
  }

  /** The title, `t` seconds after it began. `llegada` says with which blows the logo comes in and `aviso` is what it asks for. */
  pinta(c: C, t: number, llegada: Llegada, aviso = ''): void {
    const W = c.canvas.width, H = c.canvas.height, g = GOLPES[llegada], vuelta = Math.max(0, t) % TURNO, k = this.tierra(t), sh = sacude(t - g[0], 5) + sacude(t - g[1], 4) + sacude(t - g[2], 7, 0.4), x = Math.sin(t * 0.35) * 12, fiesta = t - g[2];
    c.save(); c.translate(0, sh);
    this.lugar(c, k, t, x, fiesta > 0 && fiesta < 2.4 ? 1 : 0.35);
    // the next kingdom comes in behind a slanted curtain
    if (vuelta > TURNO - 0.5) { const u = sale((vuelta - TURNO + 0.5) / 0.5), X = (y: number): number => lerp(W + 60, -70, u) + (H - y) * 0.3; c.save(); c.beginPath(); for (let y = 0; y < H; y += 2) { const q = Math.round(X(y)); if (q < W) c.rect(Math.max(0, q), y, W - Math.max(0, q), 2); } c.clip(); this.lugar(c, this.tierra(t + TURNO * 0.5), t, x, 0.35); c.restore(); banda(c, 0, H, (y) => X(y) - 9, X, '#ffffff'); }
    this.motas(c, k, t); velo(c, 0x120a2e, 0, W, Math.round(H * 0.42), 0, 0.5);
    // rays behind the name
    const cy = 50; if (fiesta > -0.1) for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2 + t * 0.12, q = 0.085; poligono(c, [W / 2, cy, W / 2 + Math.cos(a - q) * W, cy + Math.sin(a - q) * W, W / 2 + Math.cos(a + q) * W, cy + Math.sin(a + q) * W], 'rgba(255,244,190,.10)'); }
    c.save(); c.beginPath(); c.rect(0, 0, W, H); c.clip();
    // (from the last blow of the name on they are in front of it: whoever jumps keeps the face)
    if (fiesta < 0) this.familia(c, t, g[2], W, H); this.logo(c, t, g, 4, W); if (fiesta >= 0) this.familia(c, t, g[2], W, H); this.dominadas(c, t, g[2], W, H);
    if (fiesta > 0 && fiesta < 3.4) chispas(c, fiesta, { n: 90, x: W / 2, y: H * 0.42, v: [120, 640], ang: [0.5, 1], g: 90, dur: 3.4, cols: [0xffd447, 0xff5e8a, 0x4cc9e8, 0x5ddb43, 0xffffff, 0xb98cff], semilla: 7, f: 'papel' });
    c.restore(); c.restore();
    const luz = Math.max(...g.map((b) => (t >= b && t < b + 0.12 ? 1 - (t - b) / 0.12 : 0))); destello(c, luz * 0.5);
    // the invitation, over the grass
    if (fiesta > 1.1 && aviso) { velo(c, 0x120a2e, 0, W, H - 30, H, 0.5, 5); if ((fiesta * 1.25) % 1 < 0.62) escribe(c, aviso, { k: 2, bandas: [0xffffff, 0xfff3a0, 0xffd447], tinta: 2, sombra: 2, inclina: 0 }, W / 2, H - 16); }
  }

  // ---------------------------------------------------------------- the main menu
  /** Behind the options: the same place, darker, and at the right whoever goes with option `op` (chosen `d` seconds ago, `antes` was the one before)
   *  on a slanted panel of his colour. `libre` is where the box of options ends, `sitio` the middle of the logo and `tarjeta` the
   *  left and the bottom of the card at the corner: whoever is there steps aside so that it does not cover the face. */
  menu(c: C, t: number, op: string, antes: string, d: number, libre: number, sitio?: readonly [number, number], tarjeta?: readonly [number, number]): void {
    const W = c.canvas.width, H = c.canvas.height, k = this.tierra(t), h = HEROES[op] ?? HEROES.quick, v = HEROES[antes] ?? h, x = Math.sin(t * 0.35) * 12;
    this.lugar(c, k, t, x, 0.35); this.motas(c, k, t); c.fillStyle = css(0x120a2e, 0.6); c.fillRect(0, 0, W, H);
    const u = rebasa(clamp01(d / 0.24), 1.1), izq = (y: number): number => Math.max(libre + 36, W * 0.5) + (H - y) * 0.22 - 26, corre = (1 - u) * 70, K = Math.min(4, Math.max(2, Math.floor((H - 46) / 40), 0), Math.max(2, Math.floor((W - izq(H * 0.5)) / 42))), y = H - 28;
    const medio = (izq(H * 0.5) + W) / 2 + 6, tapa = tarjeta && y - 42 * K < tarjeta[1] + 2 ? Math.max(0, medio + 14 * K - tarjeta[0]) : 0, mx = Math.round(Math.min(medio, Math.max(izq(y - 28 * K) + 18 * K, medio - tapa)));
    // the panel: two tones, the air that rushes past, dots towards the bottom
    banda(c, 0, H, (y) => izq(y) - 7 + corre, () => W, '#ffffff'); banda(c, 0, H, (y) => izq(y) + corre, () => W, css(mezcla(v.col, h.col, clamp01(d / 0.12))));
    c.save(); c.beginPath(); for (let y = 0; y < H; y += 2) { const q = Math.round(izq(y) + corre); c.rect(q, y, Math.max(0, W - q), 2); } c.clip();
    for (let i = -2; i < 9; i++) { const X = W - i * 46 + ((t * 30) % 46); poligono(c, [X, 0, X + 18, 0, X + 18 - H * 0.42, H, X - H * 0.42, H], css(h.claro, 0.16)); }
    aire(c, t, 6, H - 8, 420, 12, css(0xffffff, 0.35), 50, 1, 0.42); velo(c, mezcla(h.col, 0x0b0724, 0.65), 0, W, H * 0.66, H, 0.9);
    const A = this.quien(h.quien), X = mx + (1 - u) * 90;
    if (A) {
      const fig = d < 0.45 ? cual(A, 'celebrate_down', 'nk_banzai_down') : cual(A, ...h.anims), p = d < 0.45 ? 1 + (Math.floor(d * 10) % 3) : pose(fig, d - 0.45), dy = d < 0.45 ? Math.sin(clamp01(d / 0.42) * Math.PI) * 24 : 0, q = d > 0.42 && d < 0.5 ? 1 : 0;
      estrella(c, mx, H * 0.5, Math.min(W * 0.26, H * 0.52), t, h.claro);
      const L = { k: 2, bandas: [0xffffff, 0xfff3b0, h.claro], tinta: 3, sombra: 2, inclina: 0.2 } as const, nombre = ({ papa: 'PAPÁ', mama: 'MAMÁ', sophie: 'SOPHIE', alana: 'ALANA', juandi: 'JUANDI', thor: 'THOR' } as Record<string, string>)[h.quien];
      sombra(c, X, y, 13 * K, 2 + K, 0.4); pon(c, A, fig, p, X, y - dy, K, q ? 1.08 : 1, q ? 0.92 : 1); chispas(c, d - 0.42, { n: 12, x: X, y, v: [40, 130], ang: [0.55, 0.95], dur: 0.35, cols: [0xffffff, h.claro], s: 5, semilla: 3, f: 'bola' });
      escribe(c, nombre, L, X, H - 15, 0, 1);
    }
    c.restore();
    if (d < 0.1) fugas(c, mx, H * 0.5, H * 0.42, 18, 3, 'rgba(255,255,255,.55)', 7);
    if (sitio) this.logoChico(c, t, sitio[0], sitio[1]);
  }
  // ---------------------------------------------------------------- the other screens
  /** Behind the boxes of a screen: a kingdom alive, darker, with the family looking over the edge of the boxes and playing in the room that is left. */
  dentro(c: C, t: number, Z: Dentro): void {
    const W = c.canvas.width, H = c.canvas.height, x = Math.sin(t * 0.35) * 12;
    if (Z.rayos) { rayos(c, W * 0.5, H * 0.46, t * 0.018, 22, [0x3f2a92, 0x4c35a8], { r: 26, col: 0x6a4fd0 }); chispas(c, (t * 0.5) % 2.4, { n: 34, x: W / 2, y: -8, v: [30, 210], ang: [0.02, 0.48], g: 26, dur: 2.4, cols: [0xffe45c, 0xffffff, 0xb98cff], s: 2, semilla: Math.floor((t * 0.5) / 2.4), f: 'cruz' }); }
    else {
      const k = TIERRAS[Z.tierra], u = clamp01(Z.cambio / 0.34);
      if (u < 1) { const X = (y: number): number => lerp(W + 40, -H * 0.36, sale(u)) + (H - y) * 0.3; this.lugar(c, TIERRAS[Z.antes], t, x, 0.35); recorte(c, 0, H, X, () => W, () => this.lugar(c, k, t, x, 0.35)); banda(c, 0, H, (y) => X(y) - 8, X, '#ffffff'); } else this.lugar(c, k, t, x, Z.toque < 1 ? 0.8 : 0.35);
      this.motas(c, k, t);
    }
    c.fillStyle = css(0x120a2e, Z.rayos ? 0.2 : 0.4); c.fillRect(0, 0, W, H); velo(c, 0x120a2e, 0, W, H * 0.45, H, 0.35, 5);
    if (Z.libre) {
      const [x0, y0, x1, y1] = Z.libre, alto = y1 - y0, an = x1 - x0, K = Math.max(1, Math.min(3, Math.floor(alto / 60), Math.floor(an / 150))), paso = Math.min(36 * K, an / 6), sitio = (i: number): [number, number] => [(x0 + x1) / 2 + (i - 2.5) * paso, y1 - 4 - (i % 2 ? 3 * K : 0)];
      const llega = t - Z.entro - 2.25;   // (they are already there: the first one heads the ball when the boxes have come in)
      c.save(); c.beginPath(); c.rect(0, Math.max(0, y0 - 30), W, H); c.clip(); this.familia(c, t, llega, W, H, K, sitio); this.dominadas(c, t, llega, W, H, K, sitio); c.restore();
    }
    // the colour of the option crosses the screen when it opens
    if (Z.entro < 0.3) { const u = Z.entro / 0.3, X = (y: number): number => lerp(-H * 0.3, W * 1.7, u) + (H - y) * 0.3; banda(c, 0, H, (y) => X(y) - W * 0.62, X, css(Z.col)); banda(c, 0, H, (y) => X(y) - 7, X, '#ffffff'); banda(c, 0, H, (y) => X(y) - W * 0.62 - 12, (y) => X(y) - W * 0.62 - 5, css(Z.col)); }
    const an = Z.hasta - Z.desde; if (Z.borde < 16 || an < 24) return;
    c.save(); c.beginPath(); c.rect(0, 0, W, Z.borde); c.clip();
    if (Z.rivales.length && an >= 74) {
      const n = Math.max(1, Math.min(5, Math.floor((an - 26) / 2 / 21))), paso = Math.min(28, (an - 26) / 2 / n), m = Z.hasta - paso * n - 13;
      this.asoman(c, t, Z, Z.gente.slice(0, n), m - 13 - paso * (n - 0.5), paso, Z.entro - 0.16, 0);
      if (Z.van < 0.14) this.asoman(c, t, Z, Z.eran.slice(0, n), m + 13 + paso * 0.5, paso, 9, Z.van / 0.14); else this.asoman(c, t, Z, Z.rivales.slice(0, n), m + 13 + paso * 0.5, paso, Math.min(Z.entro - 0.24, Z.van - 0.14), 0, true);
      const q = clamp01((Math.min(Z.entro - 0.3, Z.van + 0.1)) / 0.12); if (q > 0) { estallido(c, m, Z.borde - 13, 15, 10, t * 0.6, '#1a1230', 0.7); estallido(c, m, Z.borde - 13, 13, 10, t * 0.6, '#c4285e', 0.7); escribe(c, 'VS', { k: 1, bandas: [0xffffff, 0xfff3a0, 0xffd447], tinta: 1, sombra: 1, inclina: 0.2 }, m, Z.borde - 13, 0, q < 1 ? 1.7 : 1); }
    } else { const n = Math.max(1, Math.min(Z.gente.length, Math.floor(an / 21))), paso = Math.min(36, an / n); this.asoman(c, t, Z, Z.gente.slice(0, n), Z.hasta - paso * (n - 0.5), paso, Z.entro - 0.16, 0); }
    c.restore();
  }
  /** Heads over an edge: they come up one after the other, jump when something is chosen, and now and then one of them hides and comes back laughing. */
  private asoman(c: C, t: number, Z: Dentro, ids: readonly string[], x0: number, paso: number, llega: number, seVan: number, rival = false): void {
    const n = ids.length, turno = Math.floor(t / 2.9), w = t - turno * 2.9, el = (turno * 5 + (rival ? 1 : 2)) % Math.max(1, n + 1), pie = Math.max(10, 41 - Z.borde);
    ids.forEach((id, i) => {
      const A = this.quien(id); if (!A) return; const u = clamp01((llega - i * 0.05) / 0.2); if (u <= 0 || Z.asoma <= 0) return;
      const mio = i === el && seVan === 0, baja = mio ? (w < 0.12 ? w / 0.12 : w < 0.6 ? 1 : w < 0.74 ? 1 - (w - 0.6) / 0.14 : 0) : 0, sa = Z.toque - i * 0.035, dy = sa > 0 && sa < 0.3 ? Math.sin((sa / 0.3) * Math.PI) * 6 : 0;
      const m = mio && w >= 0.6 && w < 2.1 ? cual(A, 'laugh_down', 'bark_down', 'wag_down') : sa > 0 && sa < 0.7 ? (rival ? cual(A, 'laugh_down') : cual(A, 'celebrate_down', 'nk_banzai_down')) : rival ? cual(A, 'guard_down', 'idle_down') : cual(A, 'idle_down');
      const y = Z.borde + pie + (1 - rebasa(u, 1.2)) * 30 + baja * 28 + seVan * 30 + (1 - Z.asoma) * 32 - dy; pon(c, A, m, pose(m, t + i * 1.37), x0 + i * paso, y, 1);
    });
  }
  /** The logo in small, over the options: 42 px high, with its middle at (`x`, `y`). */
  private logoChico(c: C, t: number, x: number, y: number): void {
    const A = { k: 2, bandas: ORO, tinta: 3, borde: 1, sombra: 2, inclina: 0.16 } as const, B = { k: 1, bandas: [0xffffff, 0xffffff, 0xd8e8ff], tinta: 0, sombra: 0, inclina: 0 } as const, m = 6, pre = palabra('FÚTB', A), fin = palabra('L', A), hueco = 23, w1 = mascara('FÚTB').w * 2 - 4, wl = mascara('L').w * 2 - 4, tot = w1 + 2 + hueco + wl, xa = Math.round(x - tot / 2), y1 = y - 9, lb = palabra('FAMILIA GG', B), W2 = lb.width / 2 + 9, y2 = y + 6;
    poligono(c, [x - W2 - 4, y2 + 15, x - W2 + 2, y2 - 1, x + W2 + 4, y2 - 1, x + W2 - 2, y2 + 15], '#1a1230'); poligono(c, [x - W2 - 1, y2 + 13, x - W2 + 4, y2 + 1, x + W2 + 1, y2 + 1, x + W2 - 4, y2 + 13], '#c4285e'); c.drawImage(lb, Math.round(x - lb.width / 2), y2 - 1);
    const alto = (o: HTMLCanvasElement): number => { void o; return Math.round(y1 - (A.tinta + A.borde + 1 + 8 * A.k)); };
    c.drawImage(pre, xa - m, alto(pre)); c.drawImage(fin, xa + w1 + 2 + hueco - m, alto(fin)); balon(c, xa + w1 + 1 + hueco / 2 + 4, y1, 10, 1, t * 0.9);
  }
}
/** What goes behind the boxes of a screen of the menu. */
export interface Dentro {
  /** The kingdom behind (its place in TIERRAS), the one before it and the seconds since it changed; or rays (the Vitrina). */
  tierra: number; antes: number; cambio: number; rayos: boolean;
  /** Seconds since the screen came in and since the last thing somebody chose in it. `col` is its colour. */
  entro: number; toque: number; col: number;
  /** Who looks over the boxes: only the family or, with a VS in the middle, the other team too (`eran` were there before, `van` seconds ago). */
  gente: readonly string[]; rivales: readonly string[]; eran: readonly string[]; van: number;
  /** The edge they look over (0: nobody does), from where to where, and whether they are up. */
  borde: number; desde: number; hasta: number; asoma: number;
  /** The room to play under the boxes, if there is any: x0, y0, x1, y1. */
  libre: readonly [number, number, number, number] | null;
}
/** The burst behind the one of the menu: it turns and breathes. */
function estrella(c: C, x: number, y: number, r: number, t: number, col: number): void {
  const n = 14, p: number[] = []; for (let i = 0; i < n * 2; i++) { const a = t * 0.25 + (i / (n * 2)) * Math.PI * 2, q = (i % 2 ? r * 0.72 : r) + Math.sin(t * 3 + i) * 2; p.push(x + Math.cos(a) * q, y + Math.sin(a) * q); } poligono(c, p, css(col, 0.55));
}
