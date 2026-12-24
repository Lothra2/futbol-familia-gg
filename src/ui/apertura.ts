import type Phaser from 'phaser';
import { asset } from '../asset';
import { KINGDOMS } from '../data/kingdoms';
import { filasDe } from '../view/caras';
import { Portada, TIERRAS } from './portada';
import { LADOS, ORO, TINTA, actor, aire, azar, balon, banda, caja, cara, chispas, clamp01, cual, css, entra, escribe, estallido, foto, fugas, lerp, lista, mezcla, palabra, planta, poligono, pon, pose, rayos, rebasa, recorte, sacude, sale, silueta, sombra, talla, tinta, tramo, velo, type Actor, type C } from './lienzo';

/** The opening of the game, on the hits of its music (audio/songs.ts, APERTURA: a beat is 0.4 s). One ball goes through it from the first second
 *  to the last: it falls in the dark, the six of the family hit it one after another, the four rivals want the cup, and one of the family (each
 *  time another) hits it so hard that it breaks the glass of the screen. Behind it is the title. */
export const TIEMPOS = { familia: 1.6, carta: 0.8, rivales: 6.4, rival: 0.4, copa: 8, tiro: 8.8, cerca: 9.2, golpe: 9.6, vidrio: 10.4, rompe: 10.8, fin: 14.4 } as const;
const T = TIEMPOS;

/** The card of each one: the colours (deep, light, spark), the move and the pose with which he hits the ball, and where the ball is then (px of
 *  the sheet from his feet). `poses`: which pose at which moment (seconds before and after the hit); `alto`: how high he jumps. */
interface Carta { id: string; nombre: string; poder: string; col: number; claro: number; chispa: number; anim: string[]; poses: readonly (readonly [number, number])[]; punto: readonly [number, number]; alto: number; avanza?: number; estela: 'fuego' | 'estrellas' | 'arco' | 'burbujas' | 'rayo' | '' }
export const CARTAS: Carta[] = [
  { id: 'papa', nombre: 'PAPÁ', poder: 'CAÑONAZO', col: 0xb8381a, claro: 0xff8a2a, chispa: 0xffe45c, anim: ['shot_hard_right', 'shot_right'], poses: [[-0.4, 0], [0, 3], [0.1, 5], [0.28, 8]], punto: [22, -5], alto: 0, estela: 'fuego' },
  { id: 'mama', nombre: 'MAMÁ', poder: 'ESTRELLAS GUÍA', col: 0x5a2ab0, claro: 0xb98cff, chispa: 0xffe45c, anim: ['spin_kick_right', 'volley_right'], poses: [[-0.4, 0], [-0.2, 1], [-0.1, 2], [0, 3], [0.22, 5]], punto: [19, -18], alto: 5, estela: 'estrellas' },
  { id: 'sophie', nombre: 'SOPHIE', poder: 'TIRO ARCOÍRIS', col: 0xc02a78, claro: 0xff8ac4, chispa: 0xffffff, anim: ['chilena_right'], poses: [[-0.4, 0], [-0.3, 1], [-0.22, 2], [-0.14, 3], [0, 6], [0.2, 8], [0.28, 9]], punto: [8, -41], alto: 2, estela: 'arco' },
  { id: 'alana', nombre: 'ALANA', poder: 'BALÓN BURBUJA', col: 0x1278a8, claro: 0x7be3ff, chispa: 0xffffff, anim: ['dive_header_right', 'header_right'], poses: [[-0.4, 0], [-0.16, 1], [0, 2], [0.12, 3], [0.24, 4], [0.32, 5]], punto: [21, -27], alto: 10, avanza: 26, estela: 'burbujas' },
  { id: 'juandi', nombre: 'JUANDI', poder: 'RAYO 21', col: 0xc08a00, claro: 0xffd447, chispa: 0xffffff, anim: ['super_right', 'shot_hard_right'], poses: [[-0.4, 9], [-0.12, 8], [0, 0], [0.05, 2], [0.24, 6], [0.3, 8]], punto: [22, -12], alto: 0, avanza: 12, estela: 'rayo' },
  { id: 'thor', nombre: 'THOR', poder: 'GUARDIÁN DEL ARCO', col: 0x1f6a3a, claro: 0x5ddb83, chispa: 0xfff3b0, anim: ['pounce_right', 'jump_right'], poses: [[-0.4, 0], [-0.2, 1], [-0.1, 2], [0, 3], [0.1, 5], [0.24, 7]], punto: [-24, -26], alto: 16, avanza: -40, estela: '' },
];
const ARCO = [0xff5e7e, 0xffb23f, 0xffe45c, 0x5ddb43, 0x4cc9e8, 0xb98cff];

export class Apertura {
  private trofeo = foto(asset('assets/ui/trofeo_copa.png')); private roto: HTMLCanvasElement | null = null; private rotoK = '';
  /** Who hits the last one. */
  readonly ultimo: Carta;
  constructor(private game: Phaser.Game, private portada: Portada, quien?: string) { const van = CARTAS.slice(0, 5); this.ultimo = van.find((c) => c.id === quien) ?? van[Math.floor(Math.random() * 5)]; }
  private quien(id: string): Actor | null { return actor(this.game, id); }

  pinta(c: C, t: number, aviso = ''): void {
    const W = c.canvas.width, H = c.canvas.height;
    if (t < T.familia) this.caida(c, t, W, H);
    else if (t < T.rivales) this.familia(c, t - T.familia, W, H);
    else if (t < T.copa) this.rivales(c, t - T.rivales, W, H);
    else if (t < T.tiro) this.copa(c, t - T.copa, W, H);
    else if (t < T.rompe) this.tiro(c, t, W, H);
    else { this.portada.pinta(c, t - T.rompe, 'apertura', aviso); if (t < T.rompe + 0.75) this.cristales(c, t - T.rompe, W, H); }
  }

  // ---------------------------------------------------------------- 1. a ball in the dark
  /** `t` can be under 0: it waits in the light, with a small bounce, until somebody touches the screen. */
  caida(c: C, t: number, W: number, H: number): void {
    const F = Math.round(H * 0.8), cx = W / 2, r = 18; caja(c, '#07060f', 0, 0, W, H);
    for (const [q, a] of [[0.34, 0.05], [0.27, 0.06], [0.2, 0.08]] as const) poligono(c, [cx - 10, 0, cx + 10, 0, cx + W * q * 0.62, F + 4, cx - W * q * 0.62, F + 4], `rgba(255,246,210,${a})`);
    // the piece of grass that the light finds
    for (const [q, col] of [[0.225, 0x14402a], [0.2, 0x1f6638], [0.165, 0x3a9144], [0.12, 0x55b04e]] as const) { const rx = W * q, ry = Math.max(3, H * q * 0.3); c.fillStyle = css(col); for (let j = -ry; j <= ry; j++) { const w = Math.round(rx * Math.sqrt(1 - (j / (ry + 0.5)) ** 2)); c.fillRect(Math.round(cx) - w, Math.round(F + 5 + j), w * 2, 1); } }
    for (let i = 0; i < 26; i++) { const a = azar(i) * 6.28, q = Math.sqrt(azar(i * 3)) * W * 0.17; caja(c, i % 2 ? '#7fd06a' : '#2a7a3c', cx + Math.cos(a) * q, F + 5 + Math.sin(a) * q * 0.28, 1, 2); }
    for (let i = 0; i < 18; i++) { const y = (azar(i * 3) * F + t * (4 + azar(i) * 7) + F * 9) % F, w = 10 + (y / F) * W * 0.18; caja(c, 'rgba(255,250,220,.5)', cx + (azar(i * 7) - 0.5) * 2 * w + Math.sin(t + i) * 3, y, 1, 1); }
    // the ball: it lands at 0.4, 0.8, 1.1 and 1.3 s, on the drum
    const caidas = [0.4, 0.8, 1.1, 1.3, 1.45, 1.55], G = (2 * (F + 40)) / 0.35 ** 2; let h = 0, toque = 9, giro = t * 5;
    if (t < 0) { const u = (((t * 1.1) % 1) + 1) % 1; h = 4 * u * (1 - u) * 26; toque = u / 1.1; giro = t * 1.6; }
    else if (t < 0.4) h = (G / 2) * (0.4 - t) ** 2;
    else for (let i = 0; i < caidas.length; i++) if (t >= caidas[i]) { toque = t - caidas[i]; const T1 = (caidas[i + 1] ?? caidas[i]) - caidas[i]; h = t < (caidas[i + 1] ?? 0) ? (G / 2) * toque * (T1 - toque) : 0; }
    const sq = toque < 0.055 ? (t < 0 ? 0.88 : toque < 0.03 ? 0.62 : 0.8) : t >= 0 && t < 0.4 ? 1.22 : 1; sombra(c, cx, F + 5, Math.max(7, 22 - h * 0.09), 4, 0.5);
    if (t >= 0.4 && toque < 0.3) anillo(c, cx, F + 5, 20 + toque * W * 0.62, 5 + toque * W * 0.15, `rgba(255,255,255,${0.7 - toque * 2.3})`);
    balon(c, cx, F + 5 - r * Math.min(1, sq) - h, r, 1, giro, { ux: 0, uy: 1, sx: sq, sy: sq < 1 ? 1 / Math.sqrt(sq) : 0.92 });
    if (t >= 0.4) for (const q of caidas.slice(0, 3)) chispas(c, t - q, { n: 10, x: cx, y: F + 4, v: [50, 150], ang: [0.55, 0.95], g: 420, dur: 0.4, cols: [0x7fd06a, 0x3a9144, 0xffffff], s: 2, semilla: q * 10, piso: F + 6 });
    if (t > 0.45) { const txt = 'FAMILIA GG PRESENTA', n = Math.floor(tramo(t, 0.45, 1.05) * txt.length), L = talla(txt, W - 40, [2, 1], { bandas: [0xffffff, 0xfff3b0, 0xffd447], tinta: 0, sombra: 0, inclina: 0 }), o = palabra(txt, L); if (n) c.drawImage(palabra(txt.slice(0, n), L), Math.round((W - o.width) / 2), Math.round(H * 0.17)); }
    // someone comes for it
    const A = this.quien('papa'); if (A && t > 1.12) { const u = tramo(t, 1.12, 1.6), m = cual(A, 'run_right'), x = lerp(-50, cx - 62, u); sombra(c, x, F + 5, 28, 4, 0.5); pon(c, A, m, pose(m, t, 16), x, F + 6, 3); c.fillStyle = `rgba(7,6,15,${0.75 * (1 - u)})`; c.fillRect(0, 0, Math.round(cx - 60), H); }
  }

  // ---------------------------------------------------------------- 2. the family
  private familia(c: C, t: number, W: number, H: number): void {
    const i = Math.min(5, Math.floor(t / T.carta)), u = t - i * T.carta, pasa = tramo(u, T.carta - 0.09, T.carta);
    if (!pasa) { this.carta(c, i, u, W, H); return; }
    // the camera runs after the ball to the next one
    const d = Math.round(entra(pasa) * W); c.save(); c.translate(-d, 0); this.carta(c, i, u, W, H); c.restore();
    const n = CARTAS[i + 1], X = (y: number): number => W - d - y * 0.3; banda(c, 0, H, X, () => W, n ? css(n.col) : '#0b0818'); banda(c, 0, H, (y) => X(y) - 12, X, '#ffffff'); aire(c, t, 0, H, 2400, 26, 'rgba(255,255,255,.6)', 160, 2);
  }
  /** One of the family: the giant face at the right, his name, and his way of hitting the ball. It comes in on the first beat and he hits it on the second.
   *  In a window that is wide but not tall he is drawn smaller, so that his head does not cover what they call his shot. */
  carta(c: C, i: number, u: number, W: number, H: number): void {
    const k = CARTAS[i], A = this.quien(k.id), g = u - 0.4, ancha = H >= 230 && W >= 400, K = ancha && H >= 284 ? 3 : 2, piso = H - 20, sh = sacude(g, 6, 0.24) + sacude(u, 4, 0.16), sx = (y: number): number => W * 0.53 + (H - y) * 0.3 - 30;
    c.save(); c.translate(0, sh); caja(c, css(k.col), 0, -10, W, H + 20);
    for (let q = -3; q < 12; q++) { const X = W - q * 58 + ((u * 260) % 58); poligono(c, [X, -10, X + 24, -10, X + 24 - H * 0.6, H + 10, X - H * 0.6, H + 10], css(k.claro, 0.2)); }
    aire(c, u, 0, piso - 8, 900, 16, 'rgba(255,255,255,.4)', 90, 2);
    // his ground
    caja(c, css(mezcla(k.col, 0x0b0724, 0.55)), 0, piso - 7, W, H); caja(c, css(k.claro), 0, piso - 8, W, 1); aire(c, u, piso - 5, H, 1300, 12, css(k.claro, 0.5), 70, 1);
    // the panel of the face
    const entra1 = rebasa(clamp01((u + 0.03) / 0.16), 1.4), px = (1 - entra1) * W * 0.5; banda(c, 0, H, (y) => sx(y) + px - 8, () => W, '#ffffff'); banda(c, 0, H, (y) => sx(y) + px, () => W, css(mezcla(k.col, 0x0b0724, 0.35)));
    if (A) recorte(c, 0, H, (y) => sx(y) + px, () => W, () => {
      const grande = ancha ? 6 : 4, perro = k.id === 'thor', f = cara(A, g < -0.02 ? 'furia' : 'grito', grande, perro ? (ancha ? 24 : 31) : filasDe(A.meta, ancha ? 30 : 36, 5)), cx = (sx(H * 0.5) + W) / 2 + 8 + px - u * 10, r = Math.min(W * 0.3, H * 0.62) * (g > 0 && g < 0.09 ? 1.3 : 1); estallido(c, cx, H * 0.52, r, 13, u * 0.5, css(k.claro, 0.75), 0.74); if (g > 0) fugas(c, cx, H * 0.45, H * 0.42, 22, Math.floor(u * 12), 'rgba(255,255,255,.5)', 8);
      planta(c, f, cx - (perro ? 9 * grande : 0), H + 8 + (g > -0.12 && g < 0 ? 5 : 0), false, g > 0 && g < 0.07 ? 1.08 : 1);
    });
    // the name, and what they call his shot
    const L = talla(k.nombre, W * 0.5, [6, 4, 3], { bandas: [0xffffff, 0xfff3a0, mezcla(k.claro, 0xffc82e, 0.4)], tinta: 4, borde: 0, sombra: 4, inclina: 0.2 }), z = u < 0.04 ? 1.7 : u < 0.08 ? 1.2 : 1, y = 20 + L.k * 6; escribe(c, k.nombre, L, W * 0.03 + 4, y, -1, z);
    // (on a phone or a tablet it goes at the other corner, over the shirt: under the name there is no room for it and for him)
    const v = sale((u - 0.08) / 0.14); if (v > 0) {
      const M = { k: 2, bandas: [0xffffff, 0xffffff, 0xf0e8ff], tinta: 2, sombra: 0, inclina: 0.2 } as const, o = palabra(k.poder, M), hh = 28;
      const x = ancha ? lerp(-o.width - 30, W * 0.03 + 6, v) : lerp(W + 30, W - o.width - 12, v), Y = ancha ? y + L.k * 5 + 8 : H - hh - 9;
      poligono(c, ancha ? [x - 30, Y + hh, x - 30, Y, x + o.width + 12, Y, x + o.width + 6, Y + hh] : [x - 8, Y + hh, x - 2, Y, W + 30, Y, W + 30, Y + hh], css(TINTA)); c.drawImage(o, Math.round(x), Math.round(Y + hh / 2 - (M.tinta + 1 + 8 * M.k)));
    }
    // he is in front of his name
    if (A) this.jugada(c, k, A, g, Math.round(W * (ancha ? 0.25 : 0.24)), piso, K, W);
    if (u < 0.1) { c.fillStyle = `rgba(255,255,255,${0.45 * (1 - u / 0.1)})`; c.fillRect(0, -10, W, H + 20); }
    c.restore();
  }
  /** What he does with the ball, `g` seconds after he hits it. */
  private jugada(c: C, k: Carta, A: Actor, g: number, x0: number, piso: number, K: number, W: number): void {
    const m = cual(A, ...k.anim), perro = k.id === 'thor', lado = perro ? -1 : 1; let p = 0; for (const [q, n] of k.poses) if (g >= q) p = Math.min(n, m.frames - 1);
    const cargando = k.id === 'juandi' && g < -0.02, mm = cargando ? cual(A, 'power_right', 'ready_right') : m; if (cargando) p = pose(mm, g + 0.4, 14);
    const sube = g < -0.3 ? 0 : g < 0 ? sale((g + 0.3) / 0.3) : g < 0.12 ? 1 : 1 - entra((g - 0.12) / 0.16), y = piso - sube * k.alto * (K / 1.6), va = k.avanza ? k.avanza * (g < -0.3 ? 0 : sale((g + 0.3) / 0.6)) * (K / 3) : 0, x = x0 + (perro ? W * 0.07 : 0) + va, hx = x0 + (perro ? W * 0.07 : 0) + (k.avanza ? k.avanza * sale(0.5) * (K / 3) : 0) + k.punto[0] * K, hy = piso - k.alto * (K / 1.6) + k.punto[1] * K, r = K === 3 ? 14 : 10;
    // where the ball is: it comes in from the left, is hit, and goes off to the right with the trail of its power
    let bx: number, by: number, vuela = 0;
    if (g < 0) { const u = (g + 0.4) / 0.4; if (k.id === 'papa') { bx = hx + 2; by = piso - r + 2; } else { bx = lerp(-r * 2, hx, u); by = lerp(hy - 60, hy, u) - Math.sin(u * Math.PI) * (perro ? 6 : 26); } }
    else if (perro) { bx = x - (g < 0.24 ? 21 : 19) * K; by = y - (g < 0.24 ? 25 : 13) * K; }
    else { vuela = Math.max(0, g - 0.05); bx = hx + vuela * W * 2.6; by = hy + (k.id === 'papa' ? piso - r + 2 - hy : 0) - vuela * W * 0.32; }
    sombra(c, x, piso + 1, Math.round(15 * K - sube * k.alto * 0.4), K, 0.4); if (!vuela || bx < W + 40) sombra(c, bx, piso + 1, r, 2, 0.3);
    if (cargando) { for (let i = 0; i < 9; i++) { const q = (u: number): number => azar(i * 7 + Math.floor(g * 22) + u); poligono(c, [x + (q(1) - 0.5) * 90, piso - q(2) * 120, x + (q(3) - 0.5) * 60, piso - q(4) * 110, x + (q(5) - 0.5) * 80, piso - q(6) * 100], css(i % 2 ? 0xffffff : k.claro, 0.8)); } }
    if (vuela > 0) this.estela(c, k, hx, by + vuela * W * 0.32, bx, by, r, g);
    // the ghosts of the fast part of the move
    if (g > -0.2 && g < 0.1 && !cargando) for (let i = 2; i > 0; i--) { let q = 0; for (const [s, n] of k.poses) if (g - i * 0.05 >= s) q = Math.min(n, m.frames - 1); silueta(c, A, m, q, x - lado * i * 9, y + i * 3, lado * K, k.claro, 0.4 / i); }
    pon(c, A, mm, p, x, y, lado * K);
    const aplasta = g < 0 ? (k.id === 'papa' ? {} : { ux: 0.93, uy: 0.36, sx: 1.18, sy: 0.88 }) : g < 0.05 ? { ux: 0.96, uy: -0.25, sx: 0.62, sy: 1.28 } : vuela ? { ux: 0.99, uy: -0.12, sx: 1.5, sy: 0.72 } : {}; balon(c, bx, by, r, 1, perro && g > 0 ? 0 : g * 24, aplasta);
    if (g >= 0 && g < 0.1) { estallido(c, hx, hy + (k.id === 'papa' ? 18 : 0), (perro ? 34 : 62) * (g < 0.05 ? 1 : 0.7), 10, g * 9, '#ffffff'); if (g >= 0.03) estallido(c, hx, hy + (k.id === 'papa' ? 18 : 0), (perro ? 24 : 42) * (g < 0.05 ? 1 : 0.6), 10, g * 9 + 0.3, css(k.chispa)); balon(c, bx, by, r, 1, 0, aplasta); }
    chispas(c, g, { n: 22, x: hx, y: hy, v: [90, 420], ang: perro ? [0.3, 0.7] : [0.8, 1.2], g: 160, dur: 0.4, cols: [0xffffff, k.chispa, k.claro], s: 3, semilla: 5, f: k.estela === 'estrellas' ? 'cruz' : 'px' });
    chispas(c, g - 0.24, { n: 9, x, y: piso, v: [30, 110], ang: [0.55, 0.95], dur: 0.3, cols: [0xffffff, k.claro], s: 5, semilla: 8, f: 'bola' });
  }
  private estela(c: C, k: Carta, x0: number, y0: number, x1: number, y1: number, r: number, g: number): void {
    const d = Math.hypot(x1 - x0, y1 - y0) || 1, ux = (x1 - x0) / d, uy = (y1 - y0) / d, L = Math.min(d, 300), nx = -uy, ny = ux, a = 1 - tramo(g, 0.26, 0.4); if (a <= 0) return;
    const cono = (w: number, l: number, col: string): void => poligono(c, [x1 + nx * w, y1 + ny * w, x1 + ux * w * 0.8, y1 + uy * w * 0.8, x1 - nx * w, y1 - ny * w, x1 - ux * l, y1 - uy * l], col);
    if (k.estela === 'arco') { for (let i = 0; i < 6; i++) { const o = (i - 2.5) * r * 0.42, w = r * 0.23; poligono(c, [x1 + nx * (o - w), y1 + ny * (o - w), x1 + nx * (o + w), y1 + ny * (o + w), x1 - ux * L + nx * (o + w), y1 - uy * L + ny * (o + w), x1 - ux * L + nx * (o - w), y1 - uy * L + ny * (o - w)], css(ARCO[i])); } }
    else if (k.estela === 'rayo') { for (const [w, col] of [[7, k.col], [4, 0xffe95c], [1.6, 0xffffff]] as const) { const p: number[] = [], q: number[] = [], n = Math.max(2, Math.floor(L / 24)); for (let i = 0; i <= n; i++) { const s = (i / n) * L, o = i === 0 || i === n ? 0 : (azar(i * 3 + Math.floor(g * 24)) - 0.5) * 34; p.push(x1 - ux * s + nx * (o + w), y1 - uy * s + ny * (o + w)); q.unshift(x1 - ux * s + nx * (o - w), y1 - uy * s + ny * (o - w)); } const u: number[] = []; for (let i = q.length - 2; i >= 0; i -= 2) u.unshift(q[i], q[i + 1]); poligono(c, [...p, ...u], css(col)); } }
    else { const tonos = k.estela === 'fuego' ? [0xd8281a, 0xff8a2a, 0xfff3b0] : k.estela === 'burbujas' ? [0x3aa8d8, 0xa8ecff, 0xffffff] : [0x7a3ad8, 0xc79bff, 0xffffff]; cono(r * 1.35, L, css(tonos[0], 0.9)); cono(r * 0.95, L * 0.75, css(tonos[1])); cono(r * 0.5, L * 0.5, css(tonos[2])); }
    chispas(c, g, { n: 26, x: x1 - ux * L * 0.4, y: y1 - uy * L * 0.4, v: [20, 260], ang: [0.4, 0.6], g: k.estela === 'burbujas' ? -120 : 60, dur: 0.45, cols: [0xffffff, k.chispa, k.claro], s: 3, semilla: 11, f: k.estela === 'burbujas' ? 'bola' : k.estela === 'estrellas' || k.estela === 'arco' ? 'cruz' : 'px' });
  }

  // ---------------------------------------------------------------- 3. the four rivals
  private rivales(c: C, t: number, W: number, H: number): void {
    const paso = W / 4, borde = (i: number, y: number): number => (i <= 0 ? -20 : i >= 4 ? W + 20 : i * paso + (H / 2 - y) * 0.2), todos = t > T.rival * 3 + 0.2; let sh = 0; for (let i = 0; i < 4; i++) sh += sacude(t - i * T.rival, 8, 0.22); if (todos) sh += sacude(t - T.rival * 3 - 0.2, 4, 0.2);
    caja(c, '#0b0818', 0, 0, W, H); aire(c, t, 0, H, 500, 14, 'rgba(255,255,255,.12)', 80, 1); c.save(); c.translate(0, sh);
    KINGDOMS.forEach((k, i) => {
      const v = t - i * T.rival + 0.1; if (v < 0) return; const u = clamp01(v / 0.1), off = Math.round((1 - u * u) * (i % 2 ? 1 : -1) * (H + 40)), col = LADOS[k.id], A = this.quien(`riv_${k.species}_1`), mx = (Math.max(0, borde(i, H * 0.5)) + Math.min(W, borde(i + 1, H * 0.5))) / 2;
      recorte(c, 0, H, (y) => borde(i, y), (y) => borde(i + 1, y), () => {
        c.save(); c.translate(0, off); caja(c, css(col.c), mx - paso, -20, paso * 2, H + 40); velo(c, col.d, mx - paso, paso * 2, H * 0.35, H + 20, 0.95); estallido(c, mx, H * 0.46, paso * 0.95, 12, t * 0.6 + i, css(col.l, 0.8), 0.72);
        if (A) planta(c, cara(A, todos ? 'grito' : 'furia', 4), mx + (i > 1 ? 6 : -6), H - 34 + (todos ? 3 : 0), i > 1, todos && t < T.rival * 3 + 0.28 ? 1.08 : 1); if (v < 0.32) fugas(c, mx, H * 0.42, H * 0.36, 14, i + Math.floor(v * 16), 'rgba(255,255,255,.55)', 7); c.restore();
      });
      if (i) banda(c, 0, H, (y) => borde(i, y) - 2, (y) => borde(i, y) + 2, u < 1 ? 'rgba(255,255,255,0)' : '#ffffff');
      if (u >= 1) { const L = { k: 1, bandas: [0xffffff, 0xfff3b0, 0xffd447], tinta: 2, sombra: 1, inclina: 0.2 } as const, y = H - 24 + (i % 2 ? 9 : -5); escribe(c, k.team.toUpperCase(), L, Math.max(46, Math.min(W - 46, mx - 6)), y); if (v < 0.16) { c.fillStyle = `rgba(255,255,255,${0.35 * (1 - (v - 0.1) / 0.06)})`; c.fillRect(0, -10, W, H + 20); } }
    });
    c.restore();
  }

  // ---------------------------------------------------------------- 4. one cup
  private copa(c: C, t: number, W: number, H: number): void {
    const cx = W / 2, cy = H * 0.5; rayos(c, cx, cy, t * 0.09, 32, [0x1c2470, 0x2b3aa0], { r: 40, col: 0x3a4cc0 }); estallido(c, cx, cy, Math.min(W, H) * (0.5 + 0.02 * Math.sin(t * 18)), 16, t * 0.5, '#e8862a', 0.72); estallido(c, cx, cy, Math.min(W, H) * 0.4, 16, -t * 0.4, '#ffc83a', 0.72); estallido(c, cx, cy, Math.min(W, H) * 0.29, 16, t * 0.6, '#fff3b0', 0.74);
    const K = H >= 225 ? 3 : 2, u = rebasa(clamp01(t / 0.2), 1.3), im = this.trofeo, y = lerp(H + 200, H * 0.93, u); if (lista(im)) { const w = im.naturalWidth * K, h = im.naturalHeight * K; c.drawImage(im, Math.round(cx - w / 2), Math.round(y - h), w, h);
      const s = tramo(t, 0.22, 0.5); if (s > 0 && s < 1) { const X = lerp(cx - w * 0.8, cx + w * 0.8, s); c.save(); c.globalCompositeOperation = 'source-over'; this.reflejo(c, im, Math.round(cx - w / 2), Math.round(y - h), w, h, X); c.restore(); } }
    for (let i = 0; i < 9; i++) { const q = (t * 3 + azar(i) * 3) % 1, x = cx + (azar(i * 3) - 0.5) * 150, Y = H * 0.18 + azar(i * 7) * H * 0.55, r = Math.round(Math.sin(q * Math.PI) * 5); caja(c, '#ffffff', x - r, Y, r * 2 + 1, 1); caja(c, '#ffffff', x, Y - r, 1, r * 2 + 1); }
    // everybody wants it
    ['papa', 'mama', 'sophie', 'alana', 'juandi', 'thor'].forEach((id, i) => { const A = this.quien(id); if (!A) return; const m = cual(A, 'celebrate_down', 'nk_banzai_down'), x = cx + (i < 3 ? i - 3.1 : i - 1.9) * Math.min(62, W / 7.4), dy = Math.max(0, Math.sin(t * 15 + i * 1.9)) * 12; silueta(c, A, m, dy > 2 ? 2 : 0, x, H + 26 - dy, 2, 0x0b0724); });
    const txt = '¡UNA SOLA COPA!', L = talla(txt, W - 24, [3, 2], { bandas: ORO, tinta: 3, borde: 1, sombra: 3, inclina: 0.2 }); escribe(c, txt, L, cx, 27, 0, t < 0.05 ? 1.8 : t < 0.1 ? 1.25 : 1); if (t < 0.12) { c.fillStyle = `rgba(255,255,255,${0.6 * (1 - t / 0.12)})`; c.fillRect(0, 0, W, H); }
  }
  private lente: HTMLCanvasElement | null = null;
  private reflejo(c: C, im: HTMLImageElement, x: number, y: number, w: number, h: number, X: number): void { const l = this.lente ?? (this.lente = document.createElement('canvas')); l.width = w; l.height = h; const q = l.getContext('2d')!; q.imageSmoothingEnabled = false; q.fillStyle = 'rgba(255,255,255,.8)'; for (let j = 0; j < h; j += 3) q.fillRect(Math.round(X - x - j * 0.5), j, 15, 3); q.globalCompositeOperation = 'destination-in'; q.drawImage(im, 0, 0, w, h); c.drawImage(l, x, y); }

  // ---------------------------------------------------------------- 5. the shot that breaks the screen
  private tiro(c: C, t: number, W: number, H: number): void {
    const k = this.ultimo, A = this.quien(k.id); if (!A) { caja(c, '#0b0818', 0, 0, W, H); return; } const m = cual(A, 'chilena_right', 'volley_right'), cx = W / 2;
    if (t < T.cerca) {
      // far away: the run, with the ball coming down from the sky
      const u = (t - T.tiro) / (T.cerca - T.tiro); this.portada.lugar(c, TIERRAS[0], t, u * 26 - 13, 1); c.fillStyle = 'rgba(10,8,36,.58)'; c.fillRect(0, 0, W, H); for (const s of [-1, 1]) poligono(c, [cx + s * W * 0.5, 0, cx + s * W * 0.42, 0, cx + s * W * 0.02, H, cx - s * W * 0.2, H], 'rgba(255,250,210,.10)');
      const y = H - 30, x = lerp(W * 0.1, W * 0.44, u), r = cual(A, 'sprint_right', 'run_right'); sombra(c, x, y, 20, 3, 0.45); for (let i = 3; i; i--) silueta(c, A, r, pose(r, t - i * 0.04, 20), x - i * 15, y, 2, k.claro, 0.16 * (4 - i)); pon(c, A, r, pose(r, t, 20), x, y, 2); balon(c, W * 0.62, lerp(-20, H * 0.34, entra(u * 0.9 + 0.1)), 9, 1, t * 12, { ux: 0, uy: 1, sx: 1.15, sy: 0.9 }); aire(c, t, 20, H - 20, 700, 14, 'rgba(255,255,255,.35)', 80, 1); return;
    }
    const v = t - T.golpe, K = H >= 225 && W >= 400 ? 4 : 3, hx = cx - W * 0.02, hy = H * 0.72 + 14 * K;
    if (v < 0) {
      // close: he turns in the air and time slows down
      const u = 1 + v / (T.golpe - T.cerca), p = u < 0.14 ? 1 : u < 0.3 ? 2 : 3, y = hy - sale(u) * 10 * K + 8 * K, bx = hx + 8 * K, by = hy - 2 * K - 41 * K; rayos(c, hx, H * 0.5, t * 0.05, 40, [mezcla(k.col, 0x0b0724, 0.55), mezcla(k.col, 0x0b0724, 0.38)], { r: 26, col: mezcla(k.col, 0xffffff, 0.15) });
      fugas(c, hx, H * 0.48, H * lerp(0.75, 0.5, u), 26, Math.floor(t * 14), css(k.claro, 0.35), 8); for (let i = 2; i; i--) silueta(c, A, m, p, hx - i * 7, y + i * 8, K, k.claro, 0.3 / i); pon(c, A, m, p, hx, y, K); balon(c, lerp(W * 0.86, bx, sale(u)), lerp(-30, by, u), 16, 1, t * 9, { ux: -0.6, uy: 0.8, sx: 1.12, sy: 0.92 }); banda(c, 0, H * 0.09, () => 0, () => W, '#05030f'); banda(c, H * 0.91, H, () => 0, () => W, '#05030f'); return;
    }
    const px = hx + 8 * K, py = hy - 2 * K - 41 * K;
    if (v < 0.1) {
      // the blow: a page of a manga, black on white
      const inv = v >= 0.055; caja(c, inv ? '#0b0724' : '#ffffff', 0, 0, W, H); fugas(c, px, py, 34, 40, inv ? 2 : 1, inv ? '#ffffff' : '#0b0724', 15); estallido(c, px + 2, py - 14, 50, 11, v * 8, inv ? css(k.claro) : '#0b0724', 0.4); estallido(c, px + 2, py - 14, 36, 11, v * 8, inv ? '#ffffff' : css(k.claro), 0.4); silueta(c, A, m, 6, hx - 3, hy - 2 * K + 3, K, inv ? 0xffffff : 0x0b0724); tinta(c, A, m, 6, hx, hy - 2 * K, K, inv); return;
    }
    // the ball comes straight at us
    const u = clamp01((v - 0.1) / (T.vidrio - T.golpe - 0.1)), tope = H * 0.47, R = 13 / (1 - u * (1 - 13 / tope)), q = t - T.vidrio, bx = lerp(px, cx, sale(u)), by = lerp(py, H * 0.5, sale(u)) + (q > 0.14 ? (q - 0.14) * 26 : 0), sh = sacude(q, 13, 0.34) + (u < 1 ? Math.round((azar(Math.floor(t * 30)) - 0.5) * 6 * u) : 0);
    rayos(c, px, py, t * 0.12, 36, [k.col, mezcla(k.col, k.claro, 0.55)], { r: 22, col: 0xffffff }); c.save(); c.translate(sh, Math.round(sh * 0.6)); fugas(c, px, py, 30 + u * 60, 24, Math.floor(t * 16), 'rgba(255,255,255,.5)', 10);
    { const w = lerp(1, 0.62, u), p = v < 0.32 ? 6 : 8; pon(c, A, m, p, hx, hy - 2 * K + v * 30, Math.max(2, Math.round(K * w))); }
    // the tail of its power, from his boot to the ball
    if (u > 0.04 && q < 0) { const a = Math.atan2(by - py, bx - px || 0.01) + Math.PI / 2, f = (w: number, col: string): void => poligono(c, [px + Math.cos(a) * 5 * w, py + Math.sin(a) * 5 * w, bx + Math.cos(a) * R * w, by + Math.sin(a) * R * w, bx - Math.cos(a) * R * w, by - Math.sin(a) * R * w, px - Math.cos(a) * 5 * w, py - Math.sin(a) * 5 * w], col); if (k.estela === 'arco') ARCO.forEach((col, i) => f(1.25 - i * 0.19, css(col))); else { f(1.3, css(k.col)); f(1.05, css(k.claro)); f(0.7, css(k.chispa)); } }
    chispas(c, v - 0.1, { n: 60, x: px, y: py, v: [80, 620], ang: [0, 1], dur: 0.7, cols: [0xffffff, k.chispa, k.claro], s: 4, semilla: 21, f: k.estela === 'burbujas' ? 'bola' : 'px' });
    const e = Math.max(1, Math.ceil(R / 40)), planto = q >= 0; balon(c, bx, by, R / e, e, planto ? 0.6 : t * 15, planto ? (q < 0.07 ? { sx: 1.2, sy: 1.12 } : { sx: 1.1, sy: 1.06 }) : {}, undefined, [0.6, 0.5, 0.6]);
    if (planto) this.grietas(c, q, W, H);
    if (q >= 0 && q < 0.12) { c.fillStyle = `rgba(255,255,255,${0.32 * (1 - q / 0.12)})`; c.fillRect(-20, -20, W + 40, H + 40); } c.restore();
  }
  /** The glass: how its cracks go. `n` lines from the middle, with elbows, and the rings that join them. */
  private rayas(W: number, H: number): [number, number][][] { const R = Math.hypot(W, H) * 0.56, n = 13, o: [number, number][][] = []; for (let i = 0; i < n; i++) { const a = ((i + azar(i * 9) * 0.55) / n) * Math.PI * 2, l: [number, number][] = [[W / 2, H / 2]]; for (let j = 1; j <= 4; j++) { const r = R * [0, 0.16, 0.36, 0.62, 1.05][j], b = a + (azar(i * 5 + j * 11) - 0.5) * 0.26; l.push([W / 2 + Math.cos(b) * r, H / 2 + Math.sin(b) * r]); } o.push(l); } return o; }
  private grietas(c: C, q: number, W: number, H: number): void {
    const L = this.rayas(W, H), hasta = q < 0.05 ? 2 : q < 0.2 ? 3 : 4, linea = (a: [number, number], b: [number, number], w: number, col: string): void => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (-(b[1] - a[1]) / d) * w, ny = ((b[0] - a[0]) / d) * w; poligono(c, [a[0] + nx, a[1] + ny, b[0] + nx * 0.4, b[1] + ny * 0.4, b[0] - nx * 0.4, b[1] - ny * 0.4, a[0] - nx, a[1] - ny], col); };
    for (const [w, col, d] of [[1.6, 'rgba(11,7,36,.7)', 1], [1.1, '#ffffff', 0]] as const) L.forEach((l, i) => { for (let j = 0; j < hasta; j++) { linea([l[j][0] + d, l[j][1] + d], [l[j + 1][0] + d, l[j + 1][1] + d], w * (j < 2 ? 1.3 : 0.8), col); if (j > 0 && (i + j) % 3 !== 0) { const s = L[(i + 1) % L.length][j]; linea([l[j][0] + d, l[j][1] + d], [s[0] + d, s[1] + d], w * 0.7, col); } } });
  }
  /** The pieces of the glass fall with what was on the screen painted on them. */
  private cristales(c: C, q: number, W: number, H: number): void {
    const key = `${W}x${H}`; if (!this.roto || this.rotoK !== key) { const o = document.createElement('canvas'); o.width = W; o.height = H; const x = o.getContext('2d', { willReadFrequently: false })!; x.imageSmoothingEnabled = false; this.tiro(x, T.rompe - 0.02, W, H); this.roto = o; this.rotoK = key; }
    const L = this.rayas(W, H), n = L.length;
    for (let j = 3; j >= 0; j--) for (let i = 0; i < n; i++) {
      const a = L[i], b = L[(i + 1) % n], p = [...a[j], ...b[j], ...b[j + 1], ...a[j + 1]], mx = (p[0] + p[2] + p[4] + p[6]) / 4, my = (p[1] + p[3] + p[5] + p[7]) / 4, s = i * 7 + j * 31, d = Math.hypot(mx - W / 2, my - H / 2) || 1, v = 90 + azar(s) * 190;
      const X = ((mx - W / 2) / d) * v * q, Y = ((my - H / 2) / d) * v * 0.5 * q - 40 * q + 620 * q * q * (0.8 + azar(s + 3) * 0.5), giro = Math.cos(q * (3 + azar(s + 5) * 7)), xs: number[] = []; let y0 = Infinity, y1 = -Infinity; for (let z = 1; z < 8; z += 2) { y0 = Math.min(y0, p[z]); y1 = Math.max(y1, p[z]); } if (y0 + Y > H) continue;
      for (let y = Math.max(0, Math.floor(y0)); y < Math.min(H, y1); y++) { xs.length = 0; const yy = y + 0.5; for (let z = 0, w = 6; z < 8; w = z, z += 2) if ((p[z + 1] <= yy) !== (p[w + 1] <= yy)) xs.push(p[z] + ((yy - p[z + 1]) * (p[w] - p[z])) / (p[w + 1] - p[z + 1])); if (xs.length < 2) continue; xs.sort((e, f) => e - f); const x0 = Math.max(0, Math.round(xs[0])), x1 = Math.min(W, Math.round(xs[xs.length - 1])); if (x1 <= x0) continue; const da = mx + (x0 - mx) * giro + X, db = mx + (x1 - mx) * giro + X, dx = Math.round(Math.min(da, db)), dw = Math.max(1, Math.round(Math.abs(db - da))); c.drawImage(this.roto, x0, y, x1 - x0, 1, dx, Math.round(y + Y), dw, 1); c.fillStyle = 'rgba(255,255,255,.85)'; c.fillRect(dx, Math.round(y + Y), 1, 1); }
    }
    if (q < 0.14) { c.fillStyle = `rgba(255,255,255,${0.7 * (1 - q / 0.14)})`; c.fillRect(0, 0, W, H); }
  }
}
/** The ring of a blow on the ground. */
function anillo(c: C, x: number, y: number, rx: number, ry: number, col: string): void { c.fillStyle = col; const n = Math.max(24, Math.round(rx)); for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; c.fillRect(Math.round(x + Math.cos(a) * rx), Math.round(y + Math.sin(a) * ry), 2, 1); } }
