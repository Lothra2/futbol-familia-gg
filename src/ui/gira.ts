import type Phaser from 'phaser';
import { centro, cuadros } from '../core/layout';
import { ORO, TINTA, actor, balon, caja, chispas, clamp01, css, cual, entra, escribe, estallido, lerp, poligono, pon, pose, rayos, sale, sombra, talla, tramo, azar, type Actor } from './lienzo';

/** What is seen while the device is upright: a phone (or a tablet) that lies down by itself, over and over, with a match that wakes up inside it
 *  when it does and the family happy round it. It says it without words too: the smallest of the house do not read yet. */
type C = CanvasRenderingContext2D;
/** Seconds: it begins to turn, it lies down, it goes back, and one whole round. */
const GIRO = 0.7, LLEGA = 1.16, VUELVE = 3.05, VUELTA = 3.45;
/** When somebody has been turning it for a while without luck, it says why. */
const CONSEJO = 7;
/** Who, where (part of the width, px under the line of the feet) and which way they look: in a tall window a photograph of five, in a wide one a row of
 *  five, and in a small one the two girls with the dog. */
type Sitio = readonly [string, number, number, number];
const FOTO: readonly Sitio[] = [['papa', 0.31, -17, 1], ['mama', 0.69, -17, -1], ['sophie', 0.17, 0, 1], ['alana', 0.83, 0, -1], ['thor', 0.5, 3, 1]], FILA: readonly Sitio[] = [['papa', 0.11, -3, 1], ['mama', 0.89, -3, -1], ['sophie', 0.295, 0, 1], ['alana', 0.705, 0, -1], ['thor', 0.5, 2, 1]], TRES = FOTO.slice(2);

export class Gira {
  private cv = document.createElement('canvas'); private c: C; private mini = document.createElement('canvas'); private raf = 0; private t0 = 0; private ultimo = 0; private W = 0; private H = 0; private llegaron = 0;
  constructor(private game: Phaser.Game, private box: HTMLElement) { this.cv.className = 'gcv'; this.cv.setAttribute('aria-hidden', 'true'); this.c = this.cv.getContext('2d')!; box.prepend(this.cv); }
  /** Shows it or stops it. */
  pon(on: boolean): void {
    if (on && !this.raf) { this.t0 = performance.now(); this.ultimo = 0; this.llegaron = 0; this.raf = requestAnimationFrame(this.cuadro); }
    else if (!on && this.raf) { cancelAnimationFrame(this.raf); this.raf = 0; }
  }
  private ajusta(): void {
    const d = window.devicePixelRatio || 1, iw = window.innerWidth, ih = window.innerHeight, s = Math.max(1, Math.min(Math.floor(Math.ceil(iw * d - 0.01) / 180), Math.floor(Math.ceil(ih * d - 0.01) / 330))), W = cuadros(iw, s / d), H = cuadros(ih, s / d), a = (W * s) / d, b = (H * s) / d;
    if (W !== this.W || H !== this.H) { this.W = this.cv.width = W; this.H = this.cv.height = H; } this.cv.style.width = `${a}px`; this.cv.style.height = `${b}px`; this.cv.style.left = `${centro(iw, a, d)}px`; this.cv.style.top = `${centro(ih, b, d)}px`; this.c.imageSmoothingEnabled = false;
  }
  private quien(id: string): Actor | null { try { return actor(this.game, id); } catch { return null; } }
  private cuadro = (now: number): void => {
    this.raf = requestAnimationFrame(this.cuadro); if (now - this.ultimo < 30) return; this.ultimo = now; this.ajusta(); this.pinta(this.c, Math.max(0, (now - this.t0) / 1000), this.W, this.H);
  };

  /** The whole picture, `t` seconds after it began. */
  pinta(c: C, t: number, W: number, H: number): void {
    const w = t % VUELTA, k0 = (w - GIRO) / (LLEGA - GIRO), u = w < GIRO ? 0 : w < LLEGA ? 0.5 - 0.5 * Math.cos(k0 * Math.PI) : w < VUELVE ? 1 : 1 - entra((w - VUELVE) / (VUELTA - VUELVE)), q = w - LLEGA, juega = q >= 0 && w < VUELVE, tabla = Math.min(window.screen?.width ?? 0, window.screen?.height ?? 0) >= 600, raton = !matchMedia('(pointer: coarse)').matches;
    const bajo = H < 380, gente = !bajo ? FOTO : W >= 222 ? FILA : TRES, cx = Math.round(W / 2), piso = H - (bajo ? 42 : 58), T1 = raton ? '¡MÁS ANCHA!' : '¡GIRA!', T2 = raton ? 'LA VENTANA' : tabla ? 'TU TABLET' : 'TU TELÉFONO';
    const L = talla(T1, W - 26, bajo ? [4, 3, 2] : [6, 4, 3, 2], { bandas: ORO, tinta: bajo ? 3 : 4, borde: 2, sombra: bajo ? 3 : 4, inclina: 0.18 }), M = talla(T2, W - 20, [2, 1], { bandas: [0xffffff, 0xffffff, 0xe8f0ff], tinta: 2, borde: 0, sombra: 2, inclina: 0.18 }), y1 = bajo ? 31 : 58, y2 = y1 + L.k * 5 + (bajo ? 18 : 21), cy = Math.round((y2 + 12 + piso - (bajo ? 60 : 82)) / 2) + 2;
    rayos(c, cx, cy, t * 0.02, 18, juega ? [0xf29a1c, 0xffb02e] : [0x2a5bd7, 0x2450c4]);
    // the pitch, and the family on it
    caja(c, '#2f9e4a', 0, piso - 26, W, H); for (let i = 0; i < 9; i++) if (i % 2) caja(c, '#38ad54', 0, piso - 26 + i * 12, W, 12); caja(c, '#ffffff', 0, piso - 27, W, 2);
    const todos = gente.map(([id]) => this.quien(id)); if (!this.llegaron && todos.every(Boolean)) this.llegaron = t + 0.01;
    // the burst when it lies down, the arrows before
    if (q >= 0 && q < 0.22) estallido(c, cx, cy, 60 + q * 420, 16, q, '#ffffff', 0.72); if (juega) estallido(c, cx, cy, 92 + Math.sin(t * 9) * 3, 18, t * 0.5, css(0xffe45c), 0.8);
    // the word, and what has to be turned
    escribe(c, T1, L, cx, y1, 0, t < 0.05 ? 1.7 : t < 0.1 ? 1.25 : juega ? 1 : 1 + Math.max(0, Math.sin(t * 7)) * 0.04); escribe(c, T2, M, cx, y2, 0, t < 0.16 ? 1.4 : 1);
    if (u < 0.3) for (const s of [0, 1]) this.flecha(c, cx, cy, tabla ? 74 : 70, s * Math.PI - 0.2, 1 + 0.08 * Math.sin(t * 6));
    this.aparato(c, t, q, cx, cy - Math.round(q >= 0 && q < 0.3 ? Math.sin((q / 0.3) * Math.PI) * 8 : 0), (1 - u) * Math.PI * 0.5 + (w > 0.22 && w < GIRO ? Math.sin(w * 42) * 0.05 : q >= 0 && q < 0.3 ? -Math.sin(q * 30) * 0.07 * (1 - q / 0.3) : 0), tabla);
    chispas(c, q, { n: 34, x: cx, y: cy, v: [120, 340], ang: [0, 1], g: 260, dur: 0.9, cols: [0xffffff, 0xffe45c, 0x4cc9e8, 0xff5e8a], s: 4, semilla: Math.floor(t / VUELTA) });
    // they look at it, and when it lies down they jump
    gente.forEach(([id, f, dy, lado], i) => {
      const A = todos[i]; if (!A) return; const llega = clamp01((t - this.llegaron - i * 0.07) / 0.28); if (llega <= 0) return;
      const salta = juega ? Math.abs(Math.sin(q * 7.5 + i * 0.9)) * 11 : 0, x = W * f, y = piso + dy + 8, m = juega ? (i % 2 ? cual(A, 'nk_banzai_down', 'celebrate_down') : cual(A, 'celebrate_down', 'nk_banzai_down')) : id === 'thor' ? cual(A, 'wag_down', 'idle_down') : cual(A, 'ready_right', 'idle_right');
      sombra(c, x, y, 20, 3, 0.35); pon(c, A, m, pose(m, t + i * 0.17), x, y - salta - Math.sin(llega * Math.PI) * 26 + (1 - sale(llega)) * 60, 2 * (juega ? 1 : lado));
    });
    if (t > CONSEJO && !raton) { const k = sale((t - CONSEJO) / 0.25), h = 30, y = H - h * k; caja(c, css(TINTA), 0, y, W, h); caja(c, '#ffd447', 0, y - 1, W, 1); const N = { k: 1, bandas: [0xffffff, 0xffffff, 0xffffff], tinta: 0, sombra: 0, inclina: 0 } as const; escribe(c, '¿NO GIRA?', { ...N, bandas: ORO }, cx, y + 9); escribe(c, 'QUITA EL BLOQUEO DE GIRO', N, cx, y + 21); }
  }
  /** An arrow that goes round against the clock. */
  private flecha(c: C, x: number, y: number, R: number, a: number, z: number): void {
    const arco = (r: number, g: number, col: string): void => { const p: number[] = [], n = 9, d = 0.95; for (let i = 0; i <= n; i++) { const q = a - (i / n) * d; p.push(x + Math.cos(q) * (r + g) * z, y + Math.sin(q) * (r + g) * z); } for (let i = n; i >= 0; i--) { const q = a - (i / n) * d; p.push(x + Math.cos(q) * (r - g) * z, y + Math.sin(q) * (r - g) * z); } poligono(c, p, col); const e = a - d, f = e - (g + 7) / r, b = g + 6; poligono(c, [x + Math.cos(e + 0.02) * (r + b) * z, y + Math.sin(e + 0.02) * (r + b) * z, x + Math.cos(f - 0.05) * r * z, y + Math.sin(f - 0.05) * r * z, x + Math.cos(e + 0.02) * (r - b) * z, y + Math.sin(e + 0.02) * (r - b) * z], col); };
    arco(R, 6, css(TINTA)); arco(R, 3, css(0xffe45c));
  }
  /** The phone or the tablet, turned `a` radians (0: lying down). */
  private aparato(c: C, t: number, q: number, x: number, y: number, a: number, tabla: boolean): void {
    const w = tabla ? 104 : 112, h = tabla ? 78 : 60, C1 = Math.cos(a), S1 = Math.sin(a), gira = (p: readonly number[]): number[] => p.map((_, i) => (i % 2 ? y + p[i - 1] * S1 + p[i] * C1 : x + p[i] * C1 - p[i + 1] * S1));
    const marco = (g: number, r: number, col: string): void => { const X = w / 2 + g, Y = h / 2 + g, p: number[] = []; for (const [sx, sy, d] of [[1, -1, -0.25], [1, 1, 0], [-1, 1, 0.25], [-1, -1, 0.5]] as const) for (let i = 0; i <= 4; i++) { const v = (d + (i / 4) * 0.25) * Math.PI * 2; p.push(sx * (X - r) + Math.cos(v) * r, sy * (Y - r) + Math.sin(v) * r); } poligono(c, gira(p), col); };
    c.save(); marco(12, 13, css(0x0b0724, 0.35)); c.restore(); marco(10, 13, css(TINTA)); marco(7.5, 11, '#e9e6fb'); marco(7.5 - 2, 9, '#b9b4dc'); marco(4, 8, '#17122b');
    // what is on its screen: a match that is asleep until it lies down
    const m = this.mini; if (m.width !== w || m.height !== h) { m.width = w; m.height = h; } const o = m.getContext('2d')!; o.imageSmoothingEnabled = false; this.partido(o, t, q, w, h);
    c.save(); c.translate(x, y); c.rotate(Math.abs(a) < 0.02 ? 0 : a); c.imageSmoothingEnabled = false; c.drawImage(m, -Math.round(w / 2), -Math.round(h / 2)); c.restore();
    // the camera and the button of the edge
    poligono(c, gira([-w / 2 - 3, -7, -w / 2 + 1, -7, -w / 2 + 1, 7, -w / 2 - 3, 7]), '#17122b'); poligono(c, gira([-w / 2 + 16, -h / 2 - 11, -w / 2 + 34, -h / 2 - 11, -w / 2 + 34, -h / 2 - 8, -w / 2 + 16, -h / 2 - 8]), css(TINTA));
  }
  /** The match inside: Juandi runs and scores. `q`: seconds since it lay down. */
  private partido(c: C, t: number, q: number, W: number, H: number): void {
    const hz = Math.round(H * 0.34), v = q >= 0 && q < VUELVE - LLEGA, k = v ? q : 0, F = H - 7; caja(c, '#241a4d', 0, 0, W, hz); for (let i = 0; i < 90; i++) caja(c, ['#ffd447', '#e8423a', '#4cc9e8', '#ffffff', '#5ddb43'][i % 5], azar(i * 3) * W, 3 + azar(i * 7) * (hz - 5) + (v && i % 3 === Math.floor(t * 8) % 3 ? -1 : 0), 2, 2);
    caja(c, '#2a5bd7', 0, hz - 4, W, 4); for (let i = 0; i * 12 < W + 12; i++) caja(c, i % 2 ? '#3aa84f' : '#46b85c', i * 12, hz, 12, H); caja(c, '#ffffff', 0, hz, W, 1);
    // the goal
    c.fillStyle = 'rgba(255,255,255,.45)'; for (let x = W - 15; x < W; x += 3) c.fillRect(x, hz - 9, 1, F - hz + 7); for (let y = hz - 9; y < F - 2; y += 3) c.fillRect(W - 15, y, 15, 1); caja(c, '#ffffff', W - 17, hz - 11, 2, F - hz + 11); caja(c, '#ffffff', W - 17, hz - 11, 17, 2);
    const A = this.quien('juandi'), pega = 0.62, corre = tramo(k, 0, pega), x = lerp(12, W * 0.24, corre), vuela = tramo(k, pega, pega + 0.17), gol = k > pega + 0.17, bx = vuela > 0 ? lerp(x + 15, W - 7, vuela) : x + 15 + Math.sin(k * 20) * 2, by = F - 5 - Math.sin(vuela * Math.PI * 0.55) * 15 + (gol ? Math.min(12, (k - pega - 0.17) * 60) : 0);
    if (A) { const m = k >= pega && k < pega + 0.4 ? cual(A, 'shot_hard_right', 'shot_right') : gol ? cual(A, 'celebrate_down') : v ? cual(A, 'run_right') : cual(A, 'idle_right'), p = k >= pega && k < pega + 0.4 ? Math.min(m.frames - 1, 3 + Math.floor((k - pega) * 14)) : pose(m, t); sombra(c, x, F + 1, 9, 1, 0.4); pon(c, A, m, p, x, F + 1 - (gol && k > pega + 0.4 ? Math.abs(Math.sin(k * 9)) * 4 : 0), 1); }
    if (vuela > 0 && vuela < 1) poligono(c, [bx, by - 4, bx, by + 4, bx - 34, by + 6], css(0xffe45c, 0.85)); balon(c, bx, by, 4, 1, k * 14);
    if (gol) { const z = k - pega - 0.17; chispas(c, z, { n: 20, x: W - 9, y: hz + 10, v: [30, 130], ang: [0.35, 0.95], g: 120, dur: 0.7, cols: [0xffffff, 0xffe45c], s: 3 }); escribe(c, '¡GOL!', { k: 2, bandas: ORO, tinta: 2, borde: 1, sombra: 1, inclina: 0.18 }, W * 0.66, H * 0.5, 0, z < 0.05 ? 1.6 : z < 0.1 ? 1.2 : 1); }
    // asleep
    if (!v) { c.fillStyle = 'rgba(11,7,36,.62)'; c.fillRect(0, 0, W, H); }
  }
}
