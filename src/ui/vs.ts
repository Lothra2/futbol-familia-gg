import { filasDe } from '../view/caras';
import type Phaser from 'phaser';
import { asset } from '../asset';
import { services } from '../app/services';
import { enDos } from '../view/Franja';
import { TIERRAS } from './portada';
import { LADOS, Lienzo, TINTA, actor, aire, azar, banda, caja, cara, chispas, clamp01, css, cual, entra, escribe, estallido, foto, fugas, lerp, lista, mezcla, palabra, planta, poligono, pon, pose, rebasa, recorte, sacude, sale, sombra, talla, tramo, velo, type Actor, type C } from './lienzo';

/** Before a match: the jumbo of the family flies to the kingdom with everybody on top of it, and the two captains meet face to face, giant, each on
 *  his side of a screen split in two. The family calls, the rivals answer, they push, and with the last blow the two halves open like doors and
 *  the match is behind them. It is drawn on the hits of its music (audio/songs.ts, DUELO: a beat is 0.4 s). A tap or any key goes to the end. */
export interface VsInfo {
  us: string; them: string; place: string; style: string; ours: string[]; theirs: string[];
  /** Who shouts for the family: the captain of whoever plays. */
  capitan?: string;
  /** Which kingdom the match is in: bosque, arrecife, nubes or volcan. */
  kingdom?: string;
}
/** The moments, seconds. The trip lasts until the two sides crash. */
export const DUELO_T = { choque: 1.6, nuestro: 2.4, suyo: 3.2, pulso: 4, firme: 4.8, fin: 5.6 } as const;
const T = DUELO_T;
const LADO_IMG: Record<string, string> = { bosque: 'bg_bosque', arrecife: 'bg_arrecife', nubes: 'bg_nubes', volcan: 'bg2_volcan' };

export class Duelo {
  private paisaje: HTMLImageElement; private avion = foto(asset('assets/ui/avion.png')); private escudos: [HTMLImageElement, HTMLImageElement]; private reino: string;
  constructor(private game: Phaser.Game, readonly v: VsInfo) {
    this.reino = v.kingdom && LADO_IMG[v.kingdom] ? v.kingdom : 'volcan'; this.paisaje = foto(asset(`assets/stadium/${LADO_IMG[this.reino]}.png`)); this.escudos = [foto(asset('assets/ui/escudo_familia.png')), foto(asset(`assets/ui/escudo_${this.reino}.png`))];
  }
  private quien(id: string): Actor | null { return actor(this.game, id); }
  pinta(c: C, t: number): void { if (t < T.choque) this.viaje(c, t); else this.duelo(c, t); }

  // ---------------------------------------------------------------- the trip
  private viaje(c: C, t: number): void {
    const W = c.canvas.width, H = c.canvas.height, im = this.paisaje, prisa = 1 + 5 * entra((t - 1.1) / 0.5), cielo = TIERRAS.find((q) => q.img === LADO_IMG[this.reino])?.cielo ?? 0x32a0e8, luz = LADOS[this.reino];
    caja(c, css(cielo), 0, 0, W, H); if (lista(im)) { const off = ((Math.round(-t * 90 * (0.7 + prisa * 0.3)) % 1280) + 1280) % 1280; for (let q = off - 1280; q < W; q += 1280) c.drawImage(im, q, H - 230); }
    for (let i = 0; i < 7; i++) { const w = 60 + azar(i) * 70, vuelta = W + 240, x = ((((azar(i * 3) * vuelta - t * (260 + azar(i * 7) * 240) * prisa) % vuelta) + vuelta) % vuelta) - 130, y = H * (0.12 + azar(i * 5) * 0.8); nube(c, x, y, w, 0.55 - 0.25 * clamp01((t - 0.7) / 0.4)); }
    aire(c, t, 0, H, 900 * prisa, 22, 'rgba(255,255,255,.75)', 70 * Math.min(2, prisa), 1);
    // the jumbo: it comes in fast, hangs in the middle and shoots off, with the six on its roof
    const K = W >= 400 ? 5 : 4, ancho = 60 * K, llega = rebasa(t / 0.55, 0.8), va = entra((t - 1.1) / 0.5), x = lerp(-ancho - 20, W / 2 - ancho / 2, llega) + va * (W + 60), y = H * 0.46 + Math.sin(t * 7) * 3 - va * 24, incl = -0.1 * (1 - clamp01(t / 0.5)) - 0.12 * va + Math.sin(t * 4.2) * 0.015;
    const en = (px: number): number => Math.round((px - ancho / 2) * incl);
    if (lista(this.avion)) {
      // (their bodies end inside the plane, which is drawn after them)
      this.v.ours.forEach((id, i) => { const A = this.quien(id); if (!A) return; const m = cual(A, 'celebrate_down', 'nk_banzai_down'), n = Math.floor(t * 9 + i * 1.7), px = (15.5 + i * 6.3) * K, arriba = i > 3 ? 4.2 : 6.5; pon(c, A, m, 1 + (n % 3), x + px, y + arriba * K + en(px) + 17 - (n % 2) * 3, 1); });
      for (let sx = 0; sx < 60; sx++) c.drawImage(this.avion, sx, 0, 1, 24, Math.round(x) + sx * K, Math.round(y) + en(sx * K), K, 24 * K);
      for (let i = 0; i < 3; i++) nube(c, x - 30 - i * 34 - ((t * 160) % 34), y + 13 * K + en(0) + (i % 2) * 6, 40 - i * 7, 0.7);
    }
    for (let i = 0; i < 3; i++) { const vuelta = W + 420, xx = ((((azar(i * 13 + 2) * vuelta - t * 760 * prisa) % vuelta) + vuelta) % vuelta) - 210; nube(c, xx, H * (0.16 + i * 0.36), 170, 0.95 - 0.55 * clamp01((t - 0.7) / 0.4)); }   // (thinner when they run: white things that cross that fast are a flicker)
    // where to
    const a = sale(t / 0.18), L = talla(this.v.place, W - 40, [3, 2], { bandas: [0xffffff, 0xfff3a0, mezcla(luz.l, 0xffd447, 0.4)], tinta: 3, borde: 1, sombra: 3, inclina: 0.2 }), z = t < 0.42 ? 0 : t < 0.46 ? 1.7 : t < 0.5 ? 1.2 : 1; poligono(c, [-20, 8, lerp(-140, 104, a), 8, lerp(-150, 94, a), 27, -20, 27], css(TINTA)); if (a > 0.9) escribe(c, 'RUMBO A', { k: 1, bandas: [0xffffff, 0xffffff, 0xd8e8ff], tinta: 0, sombra: 0, inclina: 0.2 }, 12, 18, -1); if (z) escribe(c, this.v.place, L, W / 2, H - 28, 0, z);
    const f = Math.max(clamp01((t - T.choque + 0.12) / 0.12), t < 0.1 ? 1 - t / 0.1 : 0); if (f > 0) { c.fillStyle = `rgba(255,255,255,${f})`; c.fillRect(0, 0, W, H); }
  }

  // ---------------------------------------------------------------- face to face
  /** How far the line between the two has been pushed, px. */
  private empuje(t: number, W: number): number { const p = W * 0.075; return t < T.nuestro ? 0 : t < T.suyo ? p * rebasa((t - T.nuestro) / 0.16) : t < T.pulso ? lerp(p, -p, rebasa((t - T.suyo) / 0.18)) : t < T.firme ? lerp(-p, 0, sale((t - T.pulso) / 0.2)) + Math.sin(t * 62) * 5 : 0; }
  /** `abre`: 0 closed, 1 the two halves are out of the screen. */
  private duelo(c: C, t: number, abre = 0): void {
    const W = c.canvas.width, H = c.canvas.height, u = t - T.choque, e = this.empuje(t, W), linea = (y: number): number => W / 2 + e + (H / 2 - y) * 0.34, choca = clamp01((u + 0.02) / 0.09), G = H >= 225 ? 6 : 4, base = H - 46, d = entra(abre) * W * 0.72;
    const golpes = [T.choque, T.nuestro, T.suyo, T.fin], sh = golpes.reduce((s, g, i) => s + sacude(t - g, [11, 5, 5, 12][i], 0.3), 0) + (t > T.pulso && t < T.firme ? Math.round(Math.sin(t * 75) * 2) : 0);
    if (!abre) caja(c, '#0b0818', 0, 0, W, H); c.save(); c.translate(0, sh);
    for (const s of [0, 1] as const) {
      const col = LADOS[s ? this.reino : 'familia'], izq = (y: number): number => (s ? linea(y) + d : -40 - d), der = (y: number): number => (s ? W + 40 + d : linea(y) - d), dir = s ? -1 : 1, mio = s ? T.suyo : T.nuestro, habla = (t >= mio && t < mio + 0.8) || t < T.nuestro - 0.25 || t >= T.pulso, al = W >= 400 ? 0.245 : 0.2, x = (s ? W * (1 - al) : W * al) + e * 0.55 + dir * (d ? -d : 0) - dir * (1 - choca) * W * 0.5, id = s ? this.v.theirs[1] : this.v.capitan ?? this.v.ours[1], A = this.quien(id);
      recorte(c, -12, H + 12, izq, der, () => {
        caja(c, css(col.c), 0, -14, W, H + 28); for (let q = -4; q < 14; q++) { const X = q * 54 + dir * ((t * 150) % 54) + (s ? 0 : -54); poligono(c, [X, -14, X + 22, -14, X + 22 + dir * H * 0.5, H + 14, X + dir * H * 0.5, H + 14], css(col.l, 0.17)); }
        const r = Math.min(W * 0.3, H * 0.62) * (t >= mio && t < mio + 0.1 ? 1.25 : 1); estallido(c, x, H * 0.42, r, 14, t * 0.35 * dir, css(col.l, 0.75), 0.74); velo(c, col.d, 0, W, H * 0.4, H + 10, 0.92); aire(c, t, 0, base, -dir * 620, 12, 'rgba(255,255,255,.35)', 80, 1);
        if (habla) fugas(c, x, H * 0.4, H * 0.42, 20, Math.floor(t * 13) + s, 'rgba(255,255,255,.42)', 8);
        if (A) { const perro = id === 'thor', f = cara(A, habla ? 'grito' : 'furia', G, perro ? 24 : filasDe(A.meta, 30, 6)), late = habla ? Math.round(Math.abs(Math.sin(t * 24)) * 2) : 0; planta(c, f, x - (perro ? dir * 8 * G : 0), base + 6 + late, !!s, t >= mio && t < mio + 0.07 ? 1.09 : 1); }
      });
    }
    // the edge between them: lightning while they push
    if (!abre) { banda(c, -12, H + 12, (y) => linea(y) - 3, (y) => linea(y) + 3, '#ffffff'); if (u > 0.05) rayo(c, linea, H, t, t > T.pulso && t < T.firme ? 1 : 0.45); } else { banda(c, -12, H + 12, (y) => linea(y) - d - 4, (y) => linea(y) - d, '#ffffff'); banda(c, -12, H + 12, (y) => linea(y) + d, (y) => linea(y) + d + 4, '#ffffff'); }
    if (!abre) this.letras(c, t, u, e, W, H, base);
    c.restore();
    const luz = golpes.reduce((m, g, i) => Math.max(m, t >= g && t < g + 0.14 ? (1 - (t - g) / 0.14) * [1, 0.35, 0.35, 0.9][i] : 0), 0); if (luz && !abre) { c.fillStyle = `rgba(255,255,255,${luz})`; c.fillRect(0, 0, W, H); }
  }
  private letras(c: C, t: number, u: number, e: number, W: number, H: number, base: number): void {
    // the two squads, on a floor of their own: each one jumps in when his side is called
    banda(c, base, H + 12, () => 0, () => W, 'rgba(11,8,24,.86)'); banda(c, base, base + 1, () => 0, () => W, '#ffffff');
    for (const s of [0, 1] as const) {
      const ids = s ? this.v.theirs : this.v.ours, desde = s ? T.suyo : T.nuestro, paso = Math.min(33, (W / 2 - 18) / 6), dir = s ? -1 : 1;
      ids.forEach((id, i) => { const A = this.quien(id), q = t - desde - i * 0.07; if (!A || q < 0) return; const x = s ? W - 20 - i * paso : 20 + i * paso, y = H - 5, salta = q < 0.3 ? Math.sin((q / 0.3) * Math.PI) * 26 : 0, fin = t >= T.firme, m = q < 0.3 || fin ? cual(A, 'celebrate_down', 'nk_banzai_down') : cual(A, 'ready_right', 'idle_right'), p = q < 0.3 ? 1 : fin ? pose(m, t + i * 0.13) : pose(m, t + i * 0.2), dy = fin ? Math.max(0, Math.sin((t - T.firme) * 15.7 - i * 0.5)) * 7 : salta; sombra(c, x, y, 11, 1, 0.5); pon(c, A, m, p, x, y - dy, dir); chispas(c, q - 0.28, { n: 5, x, y, v: [20, 60], ang: [0.6, 0.9], dur: 0.22, cols: [0xffffff], s: 3, semilla: i, f: 'bola' }); });
      const nombre = (s ? this.v.them : this.v.us).toUpperCase(), col = LADOS[s ? this.reino : 'familia'], L = talla(nombre, W / 2 - 26, [2, 1], { bandas: [0xffffff, 0xfff3b0, mezcla(col.l, 0xffd447, s ? 0.15 : 0)], tinta: 3, borde: 0, sombra: 2, inclina: 0.2 }), q = t - desde; if (q >= 0) escribe(c, nombre, L, s ? W - 10 : 10, base - 9, s ? 1 : -1, q < 0.04 ? 1.8 : q < 0.08 ? 1.2 : 1);
      const im = this.escudos[s]; if (u > 0.12 && lista(im) && W >= 400) c.drawImage(im, Math.round(s ? W - 8 - 48 : 8), 8 + Math.round((1 - rebasa((u - 0.12) / 0.2)) * -70), 48, 56);
    }
    // VS, with its own burst
    const cx = W / 2 + e, cy = H * 0.4, q = u - 0.06, k = q < 0 ? 0 : q < 0.05 ? 2 : q < 0.1 ? 1.35 : t > T.pulso && t < T.firme ? 1 + Math.abs(Math.sin(t * 16)) * 0.1 : 1;
    if (k) { const R = Math.min(W * 0.13, 58) * k; estallido(c, cx + 2, cy + 3, R * 1.22, 14, t * 0.4, css(TINTA), 0.7); estallido(c, cx, cy, R * 1.1, 14, t * 0.4, '#ffffff', 0.7); estallido(c, cx, cy, R * 0.95, 14, t * 0.4, '#e8322a', 0.7); escribe(c, 'VS', { k: W >= 400 ? 6 : 4, bandas: [0xfffbe0, 0xffe45c, 0xffa52e], tinta: 4, borde: 0, sombra: 4, inclina: 0.2 }, cx, cy, 0, k); }
    chispas(c, u, { n: 60, x: W / 2, y: H * 0.42, v: [120, 560], ang: [0, 1], g: 220, dur: 0.8, cols: [0xffffff, 0xffe45c, 0xffa52e], s: 4, semilla: 9 });
    // where they play, and how the rivals play
    const a = rebasa((u - 0.25) / 0.2, 0.8); if (u > 0.25) { const L = talla(this.v.place, W * 0.5, [2, 1], { bandas: [0xffffff, 0xfff3a0, 0xffd447], tinta: 2, sombra: 0, inclina: 0.2 }), o = palabra(this.v.place, L); void o; escribe(c, this.v.place, L, W / 2, lerp(-20, 16, a)); }
    if (t >= T.firme) { const L = { k: 1, bandas: [0xffffff, 0xffffff, 0xe8e0ff], tinta: 0, sombra: 0, inclina: 0 } as const, txt = this.v.style.toUpperCase(), ls = palabra(txt, L).width <= W - 30 ? [txt] : enDos(txt), w = Math.max(...ls.map((l) => palabra(l, L).width)), v = sale((t - T.firme) / 0.14), hh = ls.length * 15 + 9, y = W < 400 ? 31 : H * 0.4 + 47, m = (w / 2 + 14) * v; poligono(c, [W / 2 - m - 6, y + hh + 2, W / 2 - m + 4, y - 2, W / 2 + m + 6, y - 2, W / 2 + m - 4, y + hh + 2], '#ffffff'); poligono(c, [W / 2 - m - 3, y + hh, W / 2 - m + 6, y, W / 2 + m + 3, y, W / 2 + m - 6, y + hh], css(LADOS[this.reino].d)); if (v >= 1) ls.forEach((l, i) => escribe(c, l, L, W / 2, y + 12 + i * 15)); }
  }
  /** The two halves open; what is under them is the match. `u`: 0 to 1. */
  abre(c: C, u: number): void { c.clearRect(0, 0, c.canvas.width, c.canvas.height); if (u < 1) this.duelo(c, T.fin + 0.3, Math.max(0.0001, u)); }
}
/** A cloud: solid puffs with their light above and their shade below (painted once for each size and kept). */
const NUBES = new Map<string, HTMLCanvasElement>();
function nube(c: C, x: number, y: number, w0: number, a: number): void {
  const w = Math.max(24, Math.round(w0 / 12) * 12), v = Math.floor(w0) % 3, k = `${w}_${v}`; let o = NUBES.get(k);
  if (!o) {
    const h = Math.round(w * 0.42); o = document.createElement('canvas'); o.width = w; o.height = h; const q = o.getContext('2d')!, P = [[[0.17, 0.74, 0.15], [0.36, 0.5, 0.2], [0.58, 0.42, 0.23], [0.78, 0.66, 0.18]], [[0.2, 0.62, 0.18], [0.44, 0.44, 0.24], [0.68, 0.64, 0.19], [0.86, 0.8, 0.12]], [[0.14, 0.8, 0.12], [0.32, 0.6, 0.18], [0.54, 0.5, 0.21], [0.72, 0.48, 0.19], [0.87, 0.74, 0.13]]][v];
    const capa = (dx: number, dy: number, z: number, col: string): void => { q.fillStyle = col; for (const [px, py, r] of P) { const R = r * w * z; for (let j = Math.ceil(-R); j < R; j++) { const Y = Math.round(py * h + dy + j); if (Y >= h - 2) break; const n = Math.round(Math.sqrt(R * R - j * j)); q.fillRect(Math.round(px * w + dx) - n, Y, n * 2, 1); } } };
    q.fillStyle = '#a9c2ea'; q.fillRect(Math.round(w * 0.06), h - 3, Math.round(w * 0.9), 2); capa(0, 0, 1, '#a9c2ea'); capa(0, -h * 0.05, 0.95, '#d8e6fb'); capa(-w * 0.008, -h * 0.12, 0.86, '#ffffff'); NUBES.set(k, o);
  }
  c.globalAlpha = a; c.drawImage(o, Math.round(x), Math.round(y)); c.globalAlpha = 1;
}
/** The lightning that runs along the line between the two. */
function rayo(c: C, linea: (y: number) => number, H: number, t: number, k: number): void {
  const f = Math.floor(t * 22); for (const [w, col, a] of [[4, '#ffe45c', 26], [1.5, '#ffffff', 26]] as const) { const n = 12, p: number[] = [], q: number[] = []; for (let i = 0; i <= n; i++) { const y = -8 + (i / n) * (H + 16), x = linea(y) + (i % n ? (azar(i * 5 + f) - 0.5) * a * 2 * k : 0); p.push(x + w * k, y); q.unshift(y); q.unshift(x - w * k); } poligono(c, [...p, ...q], col); }
}

export function showVs(game: Phaser.Game, v: VsInfo, done: () => void): void {
  const ui = document.getElementById('ui')!, el = document.createElement('div'), audio = services.audio; el.className = 'vs nesvs'; el.id = 'vs';
  // what the screen says, for whoever does not see it
  el.innerHTML = '<p class="oculto" role="status"></p>'; el.querySelector('p')!.textContent = `${v.us} contra ${v.them}, en ${v.place}. ${v.style}`;
  const li = new Lienzo('vcv'), D = new Duelo(game, v); el.appendChild(li.cv); ui.appendChild(el);
  let t = 0, last = performance.now(), fin = 0, listo = false, hechos = 0; const salta = (): void => { if (t > 0.25 && t < T.fin) { t = T.fin; audio?.play('slam'); } };
  audio?.play('duelo'); audio?.play('whoosh');
  const cuadro = (now: number): void => {
    if (!el.isConnected) return; const dt = Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now; li.ajusta(); requestAnimationFrame(cuadro);
    if (fin) { const u = (now - fin) / 380; D.abre(li.c, u); if (u >= 1) el.remove(); return; }
    const antes = t; t += dt; const r = listo ? null : audio?.reloj?.() ?? null; if (r !== null && r < T.fin && t < T.fin) t = Math.abs(r - t) > 0.3 ? r : t + (r - t) * 0.12;
    if (antes < T.choque && t >= T.choque) { el.classList.add('met'); audio?.play('slam'); }
    D.pinta(li.c, t); if (t < T.fin + 0.09) return;
    // with the last blow the match gets ready behind the picture; when it has been drawn a couple of times the two halves open
    if (!listo) { listo = true; window.removeEventListener('keydown', salta); done(); return; }
    if ((game.scene.isActive('Match') && ++hechos > 2) || t > T.fin + 2) { fin = now; el.classList.add('abre'); }
  };
  el.addEventListener('pointerdown', salta); window.addEventListener('keydown', salta); requestAnimationFrame(cuadro);
}
/** The NES letters have no accented capitals: uppercase without accents. */
export const nesUp = (t: string): string => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
