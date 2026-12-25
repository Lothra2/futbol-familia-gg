import { GOAL, MID } from '../core/field';
import { PEN, tally } from '../core/penalties';
import type { Pen } from '../core/state';
import { filasDe } from '../view/caras';
import { GRADA, grada, luces, piso, tribuna } from './tribuna';
import { LADOS, ORO, TINTA, aire, azar, balon, banda, caja, cara, chispas, clamp01, conGrano, css, cual, destello, entra, escribe, estallido, fugas, granoDeGigante, lerp, mezcla, palabra, planta, poligono, pon, pose, poster, rebasa, recorte, sacude, sale, silueta, sombra, talla, trama, type Actor, type C } from './lienzo';

/** The shootout seen from behind the shooter, on a canvas that fills the window: the stand of the two teams, the goal head on, the keeper between
 *  the posts and the shooter with his back to us, bigger because he is closer. Before each kick the two faces look at each other on a card. The
 *  rules (core/penalties.ts) say what happens, here is only how it looks: `pinta` is a function of the shootout and of the time. */
export interface VistaPen {
  pen: Pen; /** The names of the two teams, the family first, and the kingdom of the rivals. */ equipos: readonly [string, string]; reino: string;
  /** Who kicks and who is in the goal, with their names. */
  tira?: Actor; ataja?: Actor; nombres: readonly [string, string];
  /** What the person with this device does now, and whether it is played with the fingers. */
  humano: 'tira' | 'ataja' | null; dedo: boolean; suave?: boolean;
}
/** Seconds of the flight step until the boot strikes the ball: the last two steps of the run. */
export const GOLPE = 0.2;
const VUELO = PEN.fly - GOLPE, LEJOS = 21.7, PUNTO = 11;
type Tonos = readonly [number, number, number];
const col = (v: VistaPen, t: 0 | 1): { c: number; d: number; l: number } => LADOS[t ? v.reino : 'familia'] ?? LADOS.volcan;

/** Where everything is. `X` and `Z` are px of the goal line (from its middle, over the grass); `d` metres in front of it. */
export interface Sitio { W: number; H: number; cx: number; gy: number; gh: number; gw: number; x0: number; x1: number; top: number; f: number; s: 1 | -1; K: 2 | 3 }
export function sitio(W: number, H: number, s: 1 | -1): Sitio {
  const cx = Math.round(W / 2), gy = Math.round(H * 0.54), gh = Math.round(H * 0.31), gw = Math.round(Math.min(gh * 3.1, W * 0.7) / 2) * 2;
  return { W, H, cx, gy, gh, gw, x0: cx - gw / 2, x1: cx + gw / 2, top: gy - gh, f: Math.round(H * 0.29), s, K: H >= 300 ? 3 : 2 };
}
const lejos = (d: number): number => LEJOS / (LEJOS - Math.min(d, LEJOS - 3));
const proy = (G: Sitio, X: number, Z: number, d: number): { x: number; y: number; suelo: number; k: number } => { const k = lejos(d), suelo = G.gy - G.f + G.f * k; return { x: G.cx + X * k, y: suelo - Z * k, suelo, k }; };
const ladoX = (G: Sitio, y: number): number => ((G.s * (y - MID)) / ((GOAL.y1 - GOAL.y0) / 2)) * (G.gw / 2), altoZ = (G: Sitio, z: number): number => (G.gh * z) / GOAL.bar;

export interface Bola { x: number; y: number; r: number; suelo: number; giro: number; forma: NonNullable<Parameters<typeof balon>[6]>; dentro: boolean; alfa: number }
/** The ball at every moment: on its spot, in the air with its bend, and what the result does with it. */
export function bola(v: Pick<VistaPen, 'pen'>, G: Sitio): Bola {
  const { pen } = v, t = pen.t, X = ladoX(G, pen.shotY), Z = Math.max(6, altoZ(G, pen.shotZ)), radio = (k: number): number => 7 * (G.H / 234) * k ** 0.9 + 0.8;
  const en = (x: number, z: number, d: number, giro: number, forma: Bola['forma'] = {}, dentro = false, alfa = 1): Bola => { const p = proy(G, x, z, d), r = radio(p.k); return { x: p.x, y: p.y - (z < 4 ? r * 0.8 : 0), r, suelo: p.suelo, giro, forma, dentro, alfa }; };
  if (pen.step === 'ready' || pen.step === 'aim' || (pen.step === 'fly' && t < GOLPE)) return en(0, 0, PUNTO, 0);
  if (pen.step === 'fly') {
    const u = Math.min(1, (t - GOLPE) / VUELO), q = t - GOLPE, comba = -Math.sign(X || 1) * Math.sin(Math.PI * u) * 15, a = Math.atan2(-Z, X || 1), P = en(X * u + comba, Z * u + Math.sin(Math.PI * u) * 13, PUNTO * (1 - u), q * 26, q < 0.05 ? { ux: Math.cos(a), uy: Math.sin(a), sx: 0.6, sy: 1.3 } : { ux: Math.cos(a), uy: Math.sin(a), sx: 1 + 0.35 * (1 - u), sy: 1 - 0.18 * (1 - u) });
    return P;
  }
  const lado = Math.sign(X || 1), bota = (z0: number, vz: number, g: number, q: number): number => { let z = z0, w = vz, T = q; for (let i = 0; i < 4; i++) { const f = (w + Math.sqrt(w * w + 2 * g * z)) / g; if (T <= f) return z + w * T - (g * T * T) / 2; T -= f; w = (g * f - w) * 0.5; z = 0; if (w < 14) return 0; } return 0; };
  if (pen.outcome === 'goal') {
    // to the back of the net, which holds it a moment, and down along it
    const u = clamp01(t / 0.07), b = Math.max(0, t - 0.2), z = bota(Z * 0.92, 0, 420, b); return en(X * (1 - 0.02 * u), t < 0.2 ? Z * lerp(1, 0.92, u) : z, -2.3 * u, t < 0.2 ? 18 + t * 8 : 19.6 + b * 4 * Math.exp(-b * 2), t < 0.12 ? { sx: 0.72, sy: 1.2 } : {}, true);
  }
  if (pen.outcome === 'saved') {
    if (pen.diveY === MID) return en(X * 0.4, Z, 0, 18, {}, false, 0);   // (it is in his arms: he carries it)
    return en(X + lado * 165 * t, bota(Z, 90, 400, t), Math.min(6, t * 6), 18 + t * 14, t < 0.06 ? { sx: 0.66, sy: 1.25 } : {});
  }
  if (pen.outcome === 'post') return en(X - lado * 34 * t + (Math.abs(X) < G.gw / 2 - 6 ? 0 : -lado * 10 * t), bota(Z, 40, 360, t), Math.min(10.5, t * 9), 18 - t * 16, t < 0.06 ? { sx: 0.62, sy: 1.28 } : {});
  return en(X + X * 0.9 * t, Z + 70 * t, -13 * t, 18 + t * 24, {}, false, t < 0.62 ? 1 : 0);
}

/** How far in front of his feet and how high the hands of a keeper are in each pose of his dive (px of the sheet), and the paws of Thor. */
const MANOS = [[8, 20], [21, 18], [21, 22], [21, 24], [21, 23], [21, 18], [21, 12], [21, 9]] as const, PATAS = [[8, 14], [18, 20], [18, 24], [18, 25], [18, 24], [17, 20], [16, 15], [12, 9], [12, 9], [12, 9]] as const;

/** When the word of a save comes: the ball in his arms and the fall are seen first (s). */
const SALVA = 0.26;
/** When the strip of the winner crosses the goal (s after the kick). */
const CINTA = 0.85;
export class Penales {
  private red: HTMLCanvasElement | null = null; private redK = ''; private suelo: HTMLCanvasElement | null = null; private sueloK = '';

  pinta(c: C, v: VistaPen, reloj: number): void {
    const W = c.canvas.width, H = c.canvas.height, { pen } = v, G = sitio(W, H, pen.turn === 0 ? 1 : -1), t = pen.t, paso = pen.step, vuela = paso === 'fly' ? t - GOLPE : -1, fin = paso === 'result' ? t : -1;
    const gol = fin >= 0 && pen.outcome === 'goal', ataja = fin >= 0 && pen.outcome === 'saved', fuera = fin >= 0 && !gol && !ataja, otro = (1 - pen.turn) as 0 | 1, B = bola(v, G);
    const sh = v.suave ? [0, 0] : [sacude(vuela, 3, 0.16), sacude(fin, gol ? 7 : ataja ? 5 : pen.outcome === 'post' ? 8 : 2, 0.34)], valla = G.gy - 17, top = valla - GRADA + 4;
    c.setTransform(1, 0, 0, 1, 0, 0); caja(c, '#0b0818', 0, 0, W, H); c.save(); c.translate(0, sh[0] + sh[1]);
    // the people: they hold their breath until it is over
    tribuna(c, v.reino, top, reloj, fin < 0.05 ? null : gol ? pen.turn : otro); luces(c, top, valla, reloj, paso === 'aim' || vuela >= 0 || fin >= 0 ? 6 : 3);
    this.cartel(c, v, G, valla, reloj); this.cesped(c, v, G);
    if (vuela >= 0) { c.fillStyle = `rgba(9,6,28,${0.5 * Math.min(1, vuela / 0.08)})`; c.fillRect(0, -12, W, H + 24); fugas(c, B.x, B.y, 46, 22, Math.floor(reloj * 18), css(col(v, pen.turn).l, 0.3), 9); }
    this.porteria(c, v, G, gol ? t : -1); if (B.dentro) this.pelota(c, B, G); this.portero(c, v, G, reloj); this.marco(c, G, fin >= 0 && pen.outcome === 'post' ? t : -1);
    // a ball that goes past the post or the bar is behind the goal
    if (fuera && pen.outcome === 'miss' && t > 0.1 && B.alfa) { c.save(); c.beginPath(); c.rect(-20, -20, W + 40, H + 40); c.rect(G.x1 + 3, G.top - 3, -(G.gw + 6), G.gh + 3); c.clip('evenodd'); this.pelota(c, B, G); c.restore(); }
    if (paso === 'aim') this.mira(c, v, G, reloj);
    const detras = paso !== 'result' ? false : !B.dentro && pen.outcome !== 'miss' && proyecta(B, G); if (detras) this.pelota(c, B, G);
    this.pateador(c, v, G, reloj);
    if (!B.dentro && !detras && !(fuera && pen.outcome === 'miss' && t > 0.1)) this.pelota(c, B, G, vuela, col(v, pen.turn).l);
    this.golpes(c, v, G, B, vuela, fin); c.restore();
    // the kick that decides it: the edges of the picture beat like a heart
    if (pen.decisive && (paso === 'aim' || (paso === 'ready' && t > 1.4))) { const b = Math.max(0, Math.sin(reloj * 8)) ** 2, k = pen.decisive === 'win' ? 0xffb020 : 0xe8202c; for (let i = 0; i < 3; i++) { const h = 3 + i * 4 + Math.round(b * 4), a = (0.8 - i * 0.24) * (0.45 + b * 0.55); trama(c, k, a, 0, H - h, W, h); trama(c, k, a, 0, 0, W, h); trama(c, k, a, 0, h, h, H - h * 2); trama(c, k, a, W - h, h, h, H - h * 2); } }
    // (the people that will cheer are painted now, one picture at a time, so that nothing stops when it goes in)
    { const n = Math.floor(reloj * 20) % 8; if (paso === 'aim' || paso === 'ready') grada(v.reino, (n >> 2) as 0 | 1, 'cheer', n & 3); }
    if (paso === 'ready') this.duelo(c, v, G, t, reloj); this.palabras(c, v, G, reloj, fin); this.tanteo(c, v, reloj);
    // (whoever has saved it is in front of the word: it is his)
    if (ataja && fin > SALVA && (pen.winner === null || fin < CINTA)) this.portero(c, v, G, reloj);
    if (paso === 'aim' && v.humano) this.ayuda(c, v, G, reloj);
    if (!v.suave) { const f = vuela >= 0 && vuela < 0.02 ? 0.55 : gol && t < 0.1 ? 0.8 * (1 - t / 0.1) : 0; destello(c, f); }
  }

  // ---------------------------------------------------------------- the place
  private cartel(c: C, v: VistaPen, G: Sitio, y: number, t: number): void {
    const k = col(v, 1), fam = col(v, 0), L = { k: 1, bandas: [0xffffff, 0xffffff, 0xe6f2ff], tinta: 1, borde: 0, sombra: 0, inclina: 0, suelta: true } as const;
    caja(c, css(TINTA), -10, y - 1, G.W + 20, 19); for (const s of [0, 1]) { const q = s ? k : fam, x = s ? G.cx : -10, w = s ? G.W - G.cx + 10 : G.cx + 10; caja(c, css(q.c), x, y, w, 16); caja(c, css(q.l), x, y, w, 1); caja(c, css(q.d), x, y + 14, w, 2); }
    const f = palabra('PENALES     COPA DE LOS CUATRO REINOS     FAMILIA GG     ', L), off = Math.round(t * 22) % f.width; for (let x = -off; x < G.W; x += f.width) c.drawImage(f, x, y + 8 - (f.height >> 1));
  }
  /** The ground of the kingdom in perspective, with its lines, worn in front of the goal and round the spot (painted once). */
  private cesped(c: C, v: VistaPen, G: Sitio): void {
    const k = `${v.reino}_${G.W}x${G.H}`;
    if (this.sueloK !== k) {
      this.sueloK = k; const o = this.suelo = document.createElement('canvas'), h = G.H - G.gy + 14; o.width = G.W; o.height = h; const q = o.getContext('2d')!, [cl, os, or] = piso(v.reino), Y = (d: number): number => G.f * (lejos(d) - 1), gasto = mezcla(os, 0x6b4a2c, v.reino === 'nubes' ? 0.12 : 0.34);
      for (let i = 0; i < 9; i++) { const a = Y(i * 2.2), b = i === 8 ? h : Y((i + 1) * 2.2); caja(q, css(i % 2 ? os : cl), 0, a, G.W, b - a + 1); trama(q, i % 2 ? cl : os, 0.3, 0, b - 3, G.W, 3); trama(q, i % 2 ? cl : os, 0.14, 0, b - 7, G.W, 4); }
      // tufts, bigger the closer they are
      for (let i = 0; i < G.W * 1.3; i++) { const u = azar(i * 3.7) ** 0.8, y = 3 + u * (h - 4), x = azar(i * 9.1 + 2) * G.W, n = 1 + Math.round(u * 2); caja(q, css(azar(i) < 0.5 ? or : mezcla(os, TINTA, 0.18), 0.55), x, y, n, 1); if (u > 0.4) caja(q, css(or, 0.4), x + n, y - 1, 1, 1); }
      const calva = (x: number, y: number, rx: number, ry: number): void => { for (const [m, a] of [[1, 0.22], [0.78, 0.45], [0.52, 0.7]]) for (let j = -ry * m; j <= ry * m; j++) { const w = rx * m * Math.sqrt(Math.max(0, 1 - (j / (ry * m)) ** 2)); trama(q, gasto, a, x - w, y + j, w * 2, 1); } };
      calva(G.cx, 5, G.gw * 0.36, 6); calva(G.cx, Y(PUNTO) + 2, 44, 7); trama(q, TINTA, 0.35, 0, 0, G.W, 3); trama(q, TINTA, 0.18, 0, 3, G.W, 3);
      // the lines: the goal line, the small area and the spot
      const linea = (x0: number, d0: number, x1: number, d1: number, g: number): void => { const n = Math.max(1, Math.round(Math.abs(Y(d1) - Y(d0)))); for (let i = 0; i <= n; i++) { const y = lerp(Y(d0), Y(d1), i / n), kk = 1 + y / G.f, x = lerp(x0, x1, i / n) * kk + G.cx; caja(q, 'rgba(255,255,255,.92)', x - (g * kk) / 2, y, g * kk, 1); } }, a = G.gw * 0.78;
      caja(q, '#ffffff', 0, 0, G.W, 2); linea(-a, 0, -a, 5.5, 2.4); linea(a, 0, a, 5.5, 2.4); { const kk = lejos(5.5); caja(q, 'rgba(255,255,255,.92)', G.cx - a * kk - 2, Y(5.5) - 1, a * kk * 2 + 4, 3); }
      for (let j = -2; j <= 2; j++) { const w = Math.round(8 * Math.sqrt(1 - (j / 2.6) ** 2)); caja(q, '#ffffff', G.cx - w, Y(PUNTO) + 1 + j, w * 2, 1); }
    }
    c.drawImage(this.suelo!, 0, G.gy);
  }
  /** The net, dark inside; `t` seconds after a goal it holds the ball, stretches and swings. */
  private porteria(c: C, v: VistaPen, G: Sitio, t: number): void {
    const b0 = 13, bx0 = G.x0 + b0, bx1 = G.x1 - b0, bt = G.top + 11, bb = G.gy - 5, quieta = t < 0 || t > 1.6, k = `${G.W}x${G.H}`;
    const X = G.cx + ladoX(G, v.pen.shotY) * 0.91, Z = G.gy - altoZ(G, v.pen.shotZ) * 0.92, A = t < 0 ? 0 : (t < 0.07 ? t / 0.07 : Math.exp(-(t - 0.07) * 3.2) * Math.cos((t - 0.07) * 17)) * 15;
    const teje = (q: C, am: number): void => {
      // the net is pulled towards the ball: its squares get smaller round it
      const m = (x: number, y: number): [number, number] => { if (!am) return [x, y]; const dx = X - x, dy = Z - y, r = Math.hypot(dx, dy) || 1, e = am * Math.exp(-((r / 42) ** 2)) * Math.min(1, r / 14); return [x + (dx / r) * e, y + (dy / r) * e + am * 0.25 * Math.exp(-((r / 60) ** 2))]; };
      const hilo = (ax: number, ay: number, bx: number, by: number, col0: string, n: number): void => { q.fillStyle = col0; let [px, py] = m(ax, ay); for (let i = 1; i <= n; i++) { const [x, y] = m(lerp(ax, bx, i / n), lerp(ay, by, i / n)), l = Math.max(1, Math.round(Math.max(Math.abs(x - px), Math.abs(y - py)))); for (let j = 0; j < l; j++) q.fillRect(Math.round(lerp(px, x, j / l)), Math.round(lerp(py, y, j / l)), 1, 1); [px, py] = [x, y]; } };
      const n = Math.round((bx1 - bx0) / 9), f = Math.round((bb - bt) / 8), claro = 'rgba(226,232,255,.62)', lado = 'rgba(190,200,240,.42)';
      for (let i = 0; i <= n; i++) { const x = lerp(bx0, bx1, i / n); hilo(x, bt, x, bb, claro, 10); hilo(lerp(G.x0, G.x1, i / n), G.top, x, bt, lado, 2); }
      for (let j = 0; j <= f; j++) { const y = lerp(bt, bb, j / f); hilo(bx0, y, bx1, y, claro, 26); hilo(G.x0, lerp(G.top, G.gy, j / f), bx0, y, lado, 2); hilo(G.x1, lerp(G.top, G.gy, j / f), bx1, y, lado, 2); }
      for (const s of [0.5]) { hilo(lerp(G.x0, bx0, s), lerp(G.top, bt, s), lerp(G.x0, bx0, s), lerp(G.gy, bb, s), lado, 6); hilo(lerp(G.x1, bx1, s), lerp(G.top, bt, s), lerp(G.x1, bx1, s), lerp(G.gy, bb, s), lado, 6); }
    };
    poligono(c, [G.x0, G.top, G.x1, G.top, G.x1, G.gy, G.x0, G.gy], 'rgba(9,7,26,.46)'); poligono(c, [bx0, bt, bx1, bt, bx1, bb, bx0, bb], 'rgba(9,7,26,.3)');
    if (!quieta) { teje(c, A); return; }
    if (this.redK !== k) { this.redK = k; const o = this.red = document.createElement('canvas'); o.width = G.W; o.height = G.H; teje(o.getContext('2d')!, 0); }
    c.drawImage(this.red!, 0, 0);
  }
  /** The posts and the crossbar, round, over the keeper. `t`: seconds since the ball hit them. */
  private marco(c: C, G: Sitio, t: number): void {
    const g = 5, x0 = G.x0 - g + 1, x1 = G.x1 - 1, y = G.top - g + 1 + (t >= 0 && t < 0.4 ? Math.round(Math.sin(t * 70) * 2 * (1 - t / 0.4)) : 0), h = G.gy - y + 1;
    trama(c, TINTA, 0.5, x0 - 1, G.gy + 1, G.gw + g * 2, 3); trama(c, TINTA, 0.22, x0 - 3, G.gy + 4, G.gw + g * 2 + 4, 3);
    caja(c, css(TINTA), x0 - 1, y - 1, G.x1 - G.x0 + g * 2, g + 2); for (const x of [x0, x1]) caja(c, css(TINTA), x - 1, y - 1, g + 2, h + 2);
    caja(c, '#f4f6ff', x0, y, G.x1 - G.x0 + g * 2 - 2, g); caja(c, '#aab2d6', x0, y + g - 2, G.x1 - G.x0 + g * 2 - 2, 2); caja(c, '#ffffff', x0, y, G.x1 - G.x0 + g * 2 - 2, 1);
    for (const x of [x0, x1]) { caja(c, '#f4f6ff', x, y, g, h); caja(c, '#aab2d6', x + g - 2, y + g - 1, 2, h - g + 1); caja(c, '#ffffff', x, y, 1, h); }
  }

  // ---------------------------------------------------------------- those who play it
  private pelota(c: C, B: Bola, G: Sitio, vuela = -1, tono = 0xffffff): void {
    if (!B.alfa) return; const alto = Math.max(0, B.suelo - B.y), a = 0.42 * Math.max(0.35, 1 - alto / 160); sombra(c, B.x, B.suelo + 1, B.r * (B.dentro ? 0.7 : 0.95), Math.max(1, B.r * 0.28), a); void G;
    if (vuela > 0.03) { const [x0, y0] = this.estela ?? [B.x, B.y]; for (let i = 8; i; i--) { const x = lerp(B.x, x0, i / 8), y = lerp(B.y, y0, i / 8), r = B.r * (1 - i * 0.075); c.fillStyle = css(i % 2 ? 0xffffff : tono, 0.62 - i * 0.055); for (let j = -Math.floor(r); j <= r; j++) { const w = Math.sqrt(Math.max(0, r * r - j * j)); c.fillRect(Math.round(x - w), Math.round(y + j), Math.round(w * 2), 1); } } }
    this.estela = vuela >= 0 ? [lerp(this.estela?.[0] ?? B.x, B.x, 0.24), lerp(this.estela?.[1] ?? B.y, B.y, 0.24)] : null;
    balon(c, B.x, B.y, Math.max(4, B.r), 1, B.giro, B.forma, undefined, [0.7, 0.35, 0.2]);
  }
  private estela: [number, number] | null = null;

  private portero(c: C, v: VistaPen, G: Sitio, reloj: number): void {
    const A = v.ataja; if (!A) return; const { pen } = v, perro = !!A.meta.anims.nk_dive_right, K = G.K, t = pen.t, pie = G.gy + 2, quieto = cual(A, 'keeper_ready_down', 'nk_guard_down', 'guard_down', 'idle_down');
    // before the kick he goes from side to side, or leans to the post that whoever moves him has chosen
    const lado = v.humano === 'ataja' ? (pen.lado ?? 0) * G.s : 0, vaiven = pen.step === 'aim' ? (v.humano === 'ataja' ? lado * 11 : Math.sin(reloj * 2.3) * 9) : pen.step === 'fly' ? lado * 11 : 0, x0 = G.cx + vaiven;
    if (pen.step === 'ready' || pen.step === 'aim' || (pen.step === 'fly' && t < GOLPE - 0.02)) {
      const salto = pen.step === 'aim' ? Math.round(Math.abs(Math.sin(reloj * 7)) * 2) * K : 0; sombra(c, x0, pie, 12 * K, 2 * K, 0.4); pon(c, A, quieto, pose(quieto, reloj, pen.step === 'aim' ? 12 : 8), x0, pie - salto, K); return;
    }
    const X = ladoX(G, pen.shotY), Z = Math.max(6, altoZ(G, pen.shotZ)), D = ladoX(G, pen.diveY), dir = Math.sign(D) as -1 | 0 | 1, bien = Math.sign(X) === dir && Math.abs(X) > G.gw / 6, atajo = pen.outcome === 'saved';
    const q = pen.step === 'fly' ? clamp01((t - GOLPE - 0.05) / (PEN.fly - GOLPE - 0.05)) : 1, u = sale(q), fin = pen.step === 'result' ? t : -1;
    if (!dir) {
      // he stays in the middle: he jumps for the high ones and holds it against his chest
      const m = cual(A, 'nk_dive_down', 'keeper_catch_down', 'idle_down'), alza = Math.max(0, Z - 22 * K) * Math.sin(Math.min(1, q) * Math.PI * 0.5) * (fin >= 0 ? Math.max(0, 1 - fin / 0.16) : 1);
      if (fin > 0.55) { this.festeja(c, A, v, G.cx, pie, K, reloj, fin); return; }
      sombra(c, G.cx, pie, 12 * K, 2 * K, 0.4); pon(c, A, m, fin >= 0 && perro ? 7 : Math.min(m.frames - 1, Math.floor(q * (perro ? 4 : 5))), G.cx, pie - alza, K); if (atajo && fin >= 0) balon(c, G.cx, pie - alza - (perro ? 9 : 14) * K, 7.8 * (G.H / 234), 1, 1.2); return;
    }
    const m = cual(A, 'keeper_dive_right', 'gk_dive_right', 'nk_dive_right', 'pounce_right', 'guard_right'), H = perro ? PATAS : MANOS, ult = Math.min(m.frames, H.length) - 1;
    // the hands go to the ball if he saves it; if he guessed the post but it goes in they are a palm short; if not he flies to the other one
    const hx = atajo ? X : bien ? X - dir * (13 + K * 3) : D, hz = atajo ? Z : bien ? Z * 0.8 : G.gh * 0.42, agacha = q <= 0.02 || t < GOLPE + 0.07;
    let p = agacha && fin < 0 ? 0 : Math.min(ult, fin < 0 ? 1 + Math.min(3, Math.floor(q * 6)) : fin < 0.1 ? 5 : fin < 0.18 ? 6 : 7); while (fin < 0 && p > 0 && p < ult && H[p][1] * K > hz + 12 && q > 0.5) p++;
    const alza = Math.max(0, hz - H[p][1] * K) * (fin < 0 ? Math.sin(Math.min(1, q * 1.05) * Math.PI * 0.5) : Math.max(0, 1 - (fin / 0.2) ** 2)), x = lerp(x0, G.cx + hx - dir * H[Math.min(p || 1, ult)][0] * K, fin < 0 ? u : 1) + (fin > 0 ? dir * Math.min(1, fin / 0.25) * 5 * K * (atajo ? 0.4 : 1) : 0);
    if (fin > (atajo ? 0.5 : 0.75)) { if (pen.outcome === 'goal') { const s = cual(A, 'sad_down', 'nk_sad_right', 'idle_down'); sombra(c, x, pie, 12 * K, 2 * K, 0.4); pon(c, A, s, pose(s, fin), x, pie, K); } else this.festeja(c, A, v, x, pie, K, reloj, fin); return; }
    sombra(c, x, pie, 15 * K, 2 * K, 0.4); if (fin < 0 && q > 0.08 && q < 0.95) for (let i = 2; i; i--) silueta(c, A, m, p, x - dir * i * 9 * (1 - q * 0.6), pie - alza + i * 3 * (1 - q), dir * K, mezcla(col(v, (1 - pen.turn) as 0 | 1).l, col(v, (1 - pen.turn) as 0 | 1).d, 0.35 * i));
    pon(c, A, m, p, x, pie - alza, dir * K);
  }
  private festeja(c: C, A: Actor, v: VistaPen, x: number, y: number, K: number, reloj: number, t: number): void {
    const m = cual(A, 'goal_jump_down', 'nk_banzai_down', 'banzai_down', 'celebrate_down'); sombra(c, x, y, 12 * K, 2 * K, 0.4); pon(c, A, m, pose(m, t), x, y, K); void v; void reloj;
  }

  private pateador(c: C, v: VistaPen, G: Sitio, reloj: number): void {
    const A = v.tira; if (!A) return; const { pen } = v, K = G.K + 1, t = pen.t, casa: [number, number] = [G.cx - Math.max(74, Math.min(108, G.W * 0.19)), G.H - 4], P = proy(G, 0, 0, PUNTO), pega: [number, number] = [G.cx - 13 * K, P.suelo + 14], espera = cual(A, 'ready_up', 'idle_up'), aire0 = pen.step === 'ready' ? 0 : 1;
    if (pen.step === 'ready' || pen.step === 'aim') { const m = aire0 ? espera : cual(A, 'idle_up'); sombra(c, casa[0], casa[1], 13 * K, 2 * K, 0.42); pon(c, A, m, pose(m, reloj), casa[0], casa[1], K); return; }
    if (pen.step === 'fly') {
      const u = clamp01(t / (GOLPE - 0.02)), x = lerp(casa[0], pega[0], entra(u) * 0.4 + u * 0.6), y = lerp(casa[1], pega[1], u);
      if (t < GOLPE - 0.02) { const m = cual(A, 'run_up'); sombra(c, x, y, 13 * K, 2 * K, 0.42); pon(c, A, m, [0, 2, 4, 6][Math.min(3, Math.floor(t / 0.05))] % m.frames, x, y - (Math.floor(t / 0.05) % 2) * 2 * K, K); for (let i = 0; i < 3; i++) caja(c, css(piso(v.reino)[2], 0.8 - i * 0.2), x - 14 * K - i * 9, y - 3 - i * 3, 8 - i * 2, 6 - i); return; }
      // the blow is held, and then the picture goes after the ball and leaves him behind
      const m = cual(A, 'shot_up', 'kick_up'), g = t - GOLPE + 0.02, p = g < 0.34 ? Math.min(m.frames - 1, 3 + Math.floor(g / 0.085)) : m.frames - 1, br = g < 0.12 ? 3 * K : 0, baja = entra(clamp01((g - 0.1) / 0.42)) * G.H * 0.8;
      sombra(c, x, y + baja, 13 * K, 2 * K, 0.42); pon(c, A, m, p, x + br - baja * 0.25, y + baja, K, g < 0.06 ? 1.07 : 1, g < 0.06 ? 0.95 : 1); return;
    }
    // he comes back into it with a jump if he scored, or little by little if he did not
    const gol = pen.outcome === 'goal', sube = gol ? rebasa((t - 0.14) / 0.3, 1.2) : sale((t - 0.3) / 0.45), x = G.cx - (gol ? 8 : 16) * K, y = lerp(G.H * 1.8, G.H + (gol ? -3 : 10 * K), sube); if (sube <= 0) return; sombra(c, x, y, 13 * K, 2 * K, 0.42);
    if (gol) { const m = cual(A, 'goal_jump_down', 'nk_banzai_down', 'banzai_down', 'celebrate_down'), alto = A.meta.anims.goal_jump_down ? 0 : Math.abs(Math.sin((t - 0.16) * 6.5)) * 9 * K; pon(c, A, m, pose(m, t - 0.16), x, y - alto, K); return; }
    const m = cual(A, 'sad_down', 'nk_sad_down', 'idle_down'); pon(c, A, m, pose(m, t), x, y, K);
  }

  // ---------------------------------------------------------------- the blows
  private golpes(c: C, v: VistaPen, G: Sitio, B: Bola, vuela: number, fin: number): void {
    const P = proy(G, 0, 0, PUNTO), [cl, , or] = piso(v.reino), mio = col(v, v.pen.turn);
    if (vuela >= 0) {
      const y = P.suelo - 10; if (vuela < 0.12) { estallido(c, P.x, y, 62 * (vuela < 0.05 ? 1 : 0.72), 11, vuela * 9, '#ffffff'); if (vuela > 0.025) estallido(c, P.x, y, 42 * (vuela < 0.06 ? 1 : 0.7), 11, vuela * 9 + 0.3, css(mio.l)); }
      chispas(c, vuela, { n: 26, x: P.x - 4, y: P.suelo, v: [70, 300], ang: [0.55, 0.95], g: 620, dur: 0.7, cols: [cl, or, 0x6b4a2c], s: 5, semilla: 4, piso: P.suelo + 14 });
    }
    if (fin < 0) return; const o = v.pen.outcome, X = G.cx + ladoX(G, v.pen.shotY), Y = G.gy - Math.max(6, altoZ(G, v.pen.shotZ));
    if (o === 'post') { if (fin < 0.14) { estallido(c, X, Y, 44 * (1 - fin * 3), 12, fin * 8, '#ffffff'); estallido(c, X, Y, 26 * (1 - fin * 3), 12, fin * 8 + 0.3, css(ORO[1])); } chispas(c, fin, { n: 22, x: X, y: Y, v: [90, 330], ang: [0, 1], g: 420, dur: 0.6, cols: [0xffffff, ORO[1], ORO[2]], s: 3, f: 'cruz' }); }
    if (o === 'saved') { if (fin < 0.12) { estallido(c, X, Y, 40 * (1 - fin * 4), 10, fin * 9, '#ffffff'); estallido(c, X, Y, 24 * (1 - fin * 4), 10, fin * 9 + 0.3, css(col(v, (1 - v.pen.turn) as 0 | 1).l)); } chispas(c, fin, { n: 24, x: X, y: Y, v: [80, 280], ang: [0, 1], g: 300, dur: 0.6, cols: [0xffffff, col(v, (1 - v.pen.turn) as 0 | 1).l], s: 3 }); }
    if (o === 'goal' || o === 'saved') { const k = col(v, o === 'goal' ? v.pen.turn : ((1 - v.pen.turn) as 0 | 1)), papel = [k.l, k.c, 0xffffff, ORO[1]]; for (const [i, a] of [fin - 0.15, fin - 0.7, fin - 1.25].entries()) for (const s of [0, 1]) chispas(c, a, { n: 26, x: s ? G.W + 4 : -4, y: G.H * 0.6, v: [240, 900], ang: s ? [0.55, 0.7] : [0.8, 0.95], g: 300, dur: 1.8, cols: papel, f: 'papel', semilla: 11 + i * 5 + s }); }
    void B;
  }

  // ---------------------------------------------------------------- what is written
  /** Where he aims. Of a rival it is only what somebody in the goal can guess. */
  private mira(c: C, v: VistaPen, G: Sitio, t: number): void {
    const { pen } = v, mio = v.humano === 'tira', x = Math.round(G.cx + ladoX(G, pen.aimY)), y = Math.round(G.gy - altoZ(G, pen.aimZ * GOAL.bar)), r = 11 + Math.round(Math.abs(Math.sin(t * 6)) * 3), k = mio ? '#ffffff' : v.humano === 'ataja' ? '#ff5a4a' : 'rgba(255,255,255,.4)';
    if (v.humano === 'ataja' && Math.floor(t * 9) % 3 === 2) return;
    for (const [e, q] of [[1, css(TINTA, mio || v.humano === 'ataja' ? 1 : 0.35)], [0, k]] as const) for (const sx of [-1, 1]) for (const sy of [-1, 1]) { caja(c, q, x + sx * r - (sx < 0 ? 0 : 6) - e, y + sy * r - 1 - e, 6 + e * 2, 2 + e * 2); caja(c, q, x + sx * r - 1 - e, y + sy * r - (sy < 0 ? 0 : 6) - e, 2 + e * 2, 6 + e * 2); }
    if (mio) { caja(c, css(TINTA), x - 3, y - 3, 6, 6); caja(c, css(ORO[1]), x - 2, y - 2, 4, 4); }
  }
  private ayuda(c: C, v: VistaPen, G: Sitio, t: number): void {
    const L = { k: 1, bandas: [0xffffff, 0xfff3a0, ORO[1]], tinta: 2, borde: 0, sombra: 1, inclina: 0 } as const, tira = v.humano === 'tira';
    if (tira || v.pen.lado === 0) escribe(c, tira ? (v.dedo ? 'APUNTA Y TOCA TIRO' : 'APUNTA Y DALE A TIRO') : '¡ATAJAS TÚ! ELIGE EL PALO', L, G.cx - 34, G.gy + 17, -1);
    if (tira) return;
    // the two posts: the arrow of the chosen one is lit
    for (const s of [-1, 1]) { const on = (v.pen.lado ?? 0) * G.s === s, x = G.cx + s * (G.gw / 2 + 24 + (on ? Math.round(Math.abs(Math.sin(t * 10)) * 4) : 0)), y = G.gy - G.gh * 0.42, q = (e: number, k: string): void => poligono(c, [x + s * (11 + e), y, x - s * (5 + e * 0.4), y - 12 - e * 1.3, x - s * (5 + e * 0.4), y + 12 + e * 1.3], k); if (!on && Math.floor(t * 3) % 2 && v.pen.lado === 0) continue; q(3, css(TINTA)); q(0, on ? css(ORO[1]) : 'rgba(255,255,255,.75)'); }
  }

  /** Before each kick: the one who kicks and the one in the goal, face to face, each on the colour of his team. */
  private duelo(c: C, v: VistaPen, G: Sitio, t: number, reloj: number): void {
    const { W, H, cx } = G, { pen } = v, e = sale((t - 0.06) / 0.2), s = entra((t - (PEN.ready - 0.28)) / 0.24), ab = (1 - e) + s; if (ab >= 1) return;
    const y0 = G.gy + 8, y1 = H + 8, ym = (y0 + y1) / 2, corte = (y: number): number => cx + (ym - y) * 0.42, otro = (1 - pen.turn) as 0 | 1, k3 = H >= 300 ? 4 : 3, grano = granoDeGigante(k3), ancho = W >= 400, pie = ancho ? 0 : 22;
    for (const [i, A] of [v.tira, v.ataja].entries()) {
      const eq = i ? otro : pen.turn, k = col(v, eq), dir = i ? -1 : 1, f = Math.round(i ? W - W * 0.17 : W * 0.17);
      c.save(); c.translate(Math.round(-dir * ab * (W / 2 + 70)), 0);
      conGrano(grano, () => recorte(c, y0, y1, i ? corte : () => -80, i ? () => W + 80 : corte, () => {
        poster(c, { col: k, x: -90, w: W + 180, y0, y1: y1 + 6, cx: f, cy: ym - 4, r: H * 0.42, n: 14, giro: reloj * 0.5 * dir, fase: reloj * 90, dir, ancho: 15, desde: lerp(ym, y1, 0.3) }, () => aire(c, reloj, y0, y1, 520 * dir, 9, css(mezcla(k.c, 0xffffff, 0.35)), 70, 2));
        if (A) { const perro = A.id.includes('thor'), g = cara(A, 'furia', perro ? 22 : filasDe(A.meta, ancho ? 28 : 25, 5)); planta(c, g, f + (perro ? -dir * 7 * k3 : 0), H - pie + (perro ? 2 : 6) + Math.round(Math.abs(Math.sin(reloj * 9)) * -2), !!i, k3); }
        // his name on a dark strip at the foot (under the face on a narrow screen, by its side on a wide one), and what he does over it
        if (!ancho) { caja(c, css(TINTA), -90, H - pie, W + 180, pie + 10); caja(c, css(k.l), -90, H - pie, W + 180, grano); }
      }));
      const n = v.nombres[i].toUpperCase(), m = i ? -1 : 1, L = talla(n, ancho ? W * 0.355 - 58 : W / 2 - 16, ancho ? [3, 2, 1] : [2, 1], { bandas: [0xffffff, mezcla(ORO[0], k.l, 0.2), ORO[1]], tinta: ancho ? 3 : 1, borde: 0, sombra: ancho ? 3 : 0, inclina: 0.2 }), x = ancho ? (i ? W : 0) + m * (W * 0.17 + 45) : (i ? W : 0) + m * W * 0.24, z = t > 0.2 && t < 0.26 ? 1.5 : 1;
      escribe(c, i ? 'ATAJA' : 'PATEA', { k: 1, bandas: [0xffffff, 0xffffff, mezcla(k.l, 0xffffff, 0.4)], tinta: 2, borde: 0, sombra: 0, inclina: 0 }, ancho ? x : (i ? W : 0) + m * (W * 0.17 + 52), ancho ? ym - 14 : y0 + 19, i ? 1 : -1); escribe(c, n, L, x, ancho ? ym + 12 : H - pie / 2 - 1, ancho ? (i ? 1 : -1) : 0, z); c.restore();
    }
    // the edges of the card and the line that splits it
    if (ab < 0.02) conGrano(grano, () => { banda(c, y0, y1, (y) => corte(y) - 3, (y) => corte(y) + 3, '#ffffff'); caja(c, css(TINTA), 0, y0 - grano * 2, W, grano); caja(c, '#ffffff', 0, y0 - grano, W, grano); if (t < 0.4) estallido(c, cx, ym, 34 * (1 - (t - 0.26) * 5), 10, t * 6, '#ffffff'); });
  }

  /** The word of each moment, over the goal. */
  private palabras(c: C, v: VistaPen, G: Sitio, t: number, fin: number): void {
    const { pen } = v, W = G.W, ks: readonly (2 | 3 | 4)[] = W >= 400 ? [4, 3, 2] : [3, 2], mide = (txt: string, b: Tonos, ks1: readonly (1 | 2 | 3 | 4)[]): ReturnType<typeof talla> => talla(txt, W - 26, ks1, { bandas: b, tinta: 4, borde: 2, sombra: 3, inclina: 0.2 }), pon1 = (txt: string, q: number, y: number, b: Tonos, ks1: readonly (1 | 2 | 3 | 4)[] = ks, aire = 0): void => {
      // (`aire`: the side it moves to, all it can, so as not to cover who is under it)
      if (q < 0) return; const L = mide(txt, b, ks1), corre = aire * Math.max(0, Math.min(G.gw * 0.42, W / 2 - palabra(txt, L).width / 2 - 10)); escribe(c, txt, L, G.cx + Math.round(corre) + (q < 0.3 && !v.suave ? Math.round(Math.sin(q * 90) * 3) : 0), y, 0, q < 0.05 ? 2 : q < 0.09 ? 1.3 : 1); };
    // (just under the board: the keeper is seen whole below it. The first word takes the place of the board, where there is nothing to tell yet)
    const alto = Math.max(G.top + 9, W >= 400 ? 62 : 57);
    if (pen.step === 'ready') {
      if (estreno(pen)) pon1('¡PENALES!', pen.t - 0.1, 33, ORO);
      else if (pen.decisive) pon1(pen.decisive === 'win' ? '¡PARA GANAR!' : '¡SI FALLA SE ACABA!', pen.t - 0.25, G.gy - 8, pen.decisive === 'win' ? ORO : [0xffffff, 0xffb0a0, 0xff3a3a], [3, 2]);
      return;
    }
    if (fin < 0) return; const o = pen.outcome, gana = pen.winner, atajo = o === 'saved';
    // whoever saved it comes up from the corner, giant and shouting. When a miss is what ends it, the one who was in the goal
    if (v.ataja && (atajo || (gana !== null && o !== 'goal'))) { const A = v.ataja, k = col(v, (1 - pen.turn) as 0 | 1), t0 = atajo ? 0.28 : CINTA + 0.05, perro = A.id.includes('thor'), u = rebasa((fin - t0) / 0.22), g = cara(A, 'grito', perro ? 22 : filasDe(A.meta, 26, 5)), K0 = W >= 400 ? 6 : 4, K = gana === null ? K0 : Math.max(3, Math.min(K0, Math.floor((G.H - alto - 38) / (g.height - 4)))), gh = g.height * K, x = W >= 400 ? W * 0.8 : W * 0.76; if (fin > t0) { conGrano(granoDeGigante(K), () => { const y = G.H - gh * 0.42; for (const [q, tono] of [[0.9, TINTA], [0.84, mezcla(k.c, k.l, 0.6)], [0.64, mezcla(k.l, 0xffffff, 0.6)]] as const) estallido(c, x, y, gh * q * u, 16, t * 0.6, css(tono), 0.7); }); planta(c, g, x, G.H + gh * (1 - u) + (Math.floor(t * 24) % 2), true, K); } }
    if (gana !== null && fin > CINTA) { const q = fin - CINTA, txt = gana === 0 ? '¡GANA LA FAMILIA!' : `¡GANAN LOS ${v.equipos[gana].toUpperCase()}!`, b: Tonos = gana === 0 ? ORO : [0xffffff, col(v, 1).l, col(v, 1).c], ks1 = W < 400 ? [2, 1] as const : /[ÁÉÍÓÚÑ]/.test(txt) ? [3, 2] as const : [4, 3, 2] as const, h = 5 * mide(txt, b, ks1).k + 10, a = Math.min(1, q / 0.1), tira = (m: number, tono: string): void => poligono(c, [0, alto - (h - 4 + m) * a, W, alto - (h + 4 + m) * a, W, alto + (h + m) * a, 0, alto + (h + 8 + m) * a], tono);
      // (a word with an accent is a size smaller: the accent has to fit under the board)
      tira(3, css(col(v, gana).l)); tira(0, css(TINTA)); pon1(txt, q, alto, b, ks1); return; }
    const [txt, b]: [string, Tonos] = o === 'goal' ? ['¡GOOOOL!', ORO] : atajo ? ['¡ATAJADA!', [0xffffff, 0xd8f4ff, 0x7be3ff]] : o === 'post' ? ['¡POSTE!', [0xffffff, 0xffe9a8, 0xffb020]] : ['¡AFUERA!', [0xffffff, 0xffc8c0, 0xff6a5a]];
    pon1(txt, fin - (o === 'goal' ? 0.24 : atajo ? SALVA : 0.12), alto, b, ks, o === 'goal' ? 0 : -Math.sign(ladoX(G, pen.diveY)));
  }

  /** The electric board of the shootout: each team with a lamp for every kick, and the goals in the middle. */
  private tanteo(c: C, v: VistaPen, t: number): void {
    const { pen } = v, W = c.canvas.width; if (pen.practice || estreno(pen)) return; const w = Math.min(W - 78, 268), h = 29, x = Math.round((W - w) / 2), y = 4, { goals } = tally(pen), n = Math.max(3, pen.kicks[0].length + (pen.turn === 0 && pen.step !== 'result' ? 1 : 0), pen.kicks[1].length + (pen.turn === 1 && pen.step !== 'result' ? 1 : 0)), ve = Math.min(n, 5), de = n - ve;
    caja(c, css(TINTA), x - 2, y - 2, w + 4, h + 4); caja(c, '#8a91b0', x - 1, y - 1, w + 2, h + 2); caja(c, '#c9cfe4', x - 1, y - 1, w + 2, 1); caja(c, css(TINTA), x + 1, y + 1, w - 2, h - 2); caja(c, '#120f1e', x + 2, y + 2, w - 4, h - 4);
    const cx = x + w / 2, num = `${goals[0]}-${goals[1]}`, N = { k: 2, bandas: [0xffe9a0, 0xffb020, 0xff8a1e], tinta: 0, borde: 0, sombra: 0, inclina: 0 } as const; caja(c, '#241c12', cx - 27, y + 3, 54, h - 6); escribe(c, num, N, cx, y + h / 2);
    for (const s of [0, 1] as const) {
      const m = s ? 1 : -1, k = col(v, s), lx = cx + m * 30, L = talla(v.equipos[s].toUpperCase(), w / 2 - 34, [1], { bandas: [0xffffff, 0xffffff, mezcla(k.l, 0xffffff, 0.3)], tinta: 0, borde: 0, sombra: 0, inclina: 0 }), fila = s ? x + w - 5 : x + 2; caja(c, css(k.c), fila, y + 3, 3, h - 6);
      escribe(c, v.equipos[s].toUpperCase(), L, lx, y + 9, s ? -1 : 1);
      for (let i = 0; i < ve; i++) {
        const q = pen.kicks[s][de + i], X = lx + m * (5 + (s ? i : ve - 1 - i) * 13), Y = y + 20, turno = q === undefined && pen.turn === s && de + i === pen.kicks[s].length && pen.step !== 'result', on = turno && Math.floor(t * 5) % 2 === 0;
        const lampara = (a: number, b: number): void => { for (let j = -4; j <= 4; j++) { const r = Math.round(Math.sqrt(20 - j * j)); caja(c, css(j < 0 ? a : b), X - r, Y + j, r * 2, 1); } };
        lampara(q === 1 ? 0x8cff6a : q === 0 ? 0xff6a5a : on ? ORO[0] : 0x625c84, q === 1 ? 0x2fbf3a : q === 0 ? 0xc81e2a : on ? ORO[2] : 0x3d3860); if (q === 1 || on) caja(c, '#ffffff', X - 2, Y - 3, 2, 2);
        if (q === 0) for (let j = -2; j <= 2; j++) { caja(c, '#ffffff', X + j, Y + j, 1, 1); caja(c, '#ffffff', X + j, Y - j, 1, 1); }
      }
    }
  }
}
/** The first moment of a shootout, when it says what is coming. */
const estreno = (pen: Pen): boolean => !pen.practice && pen.step === 'ready' && pen.kicks[0].length + pen.kicks[1].length === 0;
/** Whether the ball of a save or of the post is still farther than the shooter. */
const proyecta = (B: Bola, G: Sitio): boolean => B.suelo < proy(G, 0, 0, PUNTO).suelo - 4;
