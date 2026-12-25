import { filasDe } from '../view/caras';
import type Phaser from 'phaser';
import { asset } from '../asset';
import { services } from '../app/services';
import { enDos } from '../view/Franja';
import { anchoLetrero, type Letra } from '../view/letras';
import { TIERRAS } from './portada';
import { LADOS, Lienzo, TINTA, actor, aire, azar, banda, caja, cara, chispas, clamp01, conGrano, css, cual, destello, entra, escribe, estallido, foto, fugas, granoDeGigante, lerp, lista, mezcla, nitido, palabra, planta, poligono, pon, pose, poster, rebasa, recorte, sacude, sale, sombra, talla, type Actor, type C } from './lienzo';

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
    for (let i = 0; i < 7; i++) { const w = 60 + azar(i) * 70, vuelta = W + 240, x = ((((azar(i * 3) * vuelta - t * (260 + azar(i * 7) * 240) * prisa) % vuelta) + vuelta) % vuelta) - 130, y = H * (0.1 + azar(i * 5) * 0.8); nube(c, x, y, w); }
    conGrano(2, () => aire(c, t, 0, H, 900 * prisa, 20, '#ffffff', 70 * Math.min(2, prisa), 1));
    // the jumbo: it comes in fast, hangs in the middle and shoots off, with the six on its roof
    const K = W >= 400 ? 5 : 4, ancho = 60 * K, llega = rebasa(t / 0.55, 0.8), va = entra((t - 1.1) / 0.5), x = lerp(-ancho - 20, W / 2 - ancho / 2, llega) + va * (W + 60), y = H * 0.46 + Math.sin(t * 7) * 3 - va * 24, incl = -0.1 * (1 - clamp01(t / 0.5)) - 0.12 * va + Math.sin(t * 4.2) * 0.015;
    const en = (px: number): number => Math.round((px - ancho / 2) * incl);
    if (lista(this.avion)) {
      // (their bodies end inside the plane, which is drawn after them)
      this.v.ours.forEach((id, i) => { const A = this.quien(id); if (!A) return; const m = cual(A, 'celebrate_down', 'nk_banzai_down'), n = Math.floor(t * 9 + i * 1.7), px = (15.5 + i * 6.3) * K, arriba = i > 3 ? 4.2 : 6.5; pon(c, A, m, 1 + (n % 3), x + px, y + arriba * K + en(px) + 17 - (n % 2) * 3, 1); });
      for (let sx = 0; sx < 60; sx++) c.drawImage(this.avion, sx, 0, 1, 24, Math.round(x) + sx * K, Math.round(y) + en(sx * K), K, 24 * K);
      for (let i = 0; i < 3; i++) nube(c, x - 30 - i * 34 - ((t * 160) % 34), y + 13 * K + en(0) + (i % 2) * 6, 42 - i * 8);
    }
    // the near ones, big, at the top and at the foot of the picture: they never cross in front of the six
    for (let i = 0; i < 4; i++) { const w = 150 + azar(i * 5 + 1) * 60, vuelta = W + 460, X = ((((azar(i * 13 + 2) * vuelta - t * 760 * prisa) % vuelta) + vuelta) % vuelta) - 230; nube(c, X, i % 2 ? H - 34 - azar(i) * 14 : -24 - azar(i) * 16, w, 3); }
    // where to
    const a = sale(t / 0.18), L = talla(this.v.place, W - 40, [3, 2], { bandas: [0xffffff, 0xfff3a0, mezcla(luz.l, 0xffd447, 0.4)], tinta: 3, borde: 1, sombra: 3, inclina: 0.2 }), z = t < 0.42 ? 0 : t < 0.46 ? 1.7 : t < 0.5 ? 1.2 : 1; poligono(c, [-20, 8, lerp(-140, 104, a), 8, lerp(-150, 94, a), 27, -20, 27], css(TINTA)); if (a > 0.9) escribe(c, 'RUMBO A', { k: 1, bandas: [0xffffff, 0xffffff, 0xd8e8ff], tinta: 0, sombra: 0, inclina: 0.2 }, 12, 18, -1); if (z) escribe(c, this.v.place, L, W / 2, H - 28, 0, z);
    const f = Math.max(clamp01((t - T.choque + 0.12) / 0.12), t < 0.1 ? 1 - t / 0.1 : 0); destello(c, f);
  }

  // ---------------------------------------------------------------- face to face
  /** How far the line between the two has been pushed, px. */
  private empuje(t: number, W: number): number { const p = W * 0.075; return t < T.nuestro ? 0 : t < T.suyo ? p * rebasa((t - T.nuestro) / 0.16) : t < T.pulso ? lerp(p, -p, rebasa((t - T.suyo) / 0.18)) : t < T.firme ? lerp(-p, 0, sale((t - T.pulso) / 0.2)) + Math.sin(t * 62) * 5 : 0; }
  /** `abre`: 0 closed, 1 the two halves are out of the screen. */
  private duelo(c: C, t: number, abre = 0): void {
    const W = c.canvas.width, H = c.canvas.height, u = t - T.choque, e = Math.round(this.empuje(t, W)), linea = (y: number): number => W / 2 + e + (H / 2 - y) * 0.34, choca = clamp01((u + 0.02) / 0.09), G = W >= 400 ? 6 : 4, g = granoDeGigante(G), base = H - 46, d = Math.round(entra(abre) * W * 0.72);
    const golpes = [T.choque, T.nuestro, T.suyo, T.fin], sh = golpes.reduce((s, q, i) => s + sacude(t - q, [11, 5, 5, 12][i], 0.3), 0) + (t > T.pulso && t < T.firme ? Math.round(Math.sin(t * 75) * 2) : 0);
    if (!abre) caja(c, '#0b0818', 0, 0, W, H); c.save(); c.translate(0, sh);
    for (const s of [0, 1] as const) {
      const mio = s ? T.suyo : T.nuestro, k = LADOS[s ? this.reino : 'familia'], golpe = t >= mio && t < mio + 0.07, col = golpe ? { c: k.l, l: 0xffffff, d: k.c } : k, dir = s ? -1 : 1, habla = (t >= mio && t < mio + 0.8) || t < T.nuestro - 0.25 || t >= T.pulso, id = s ? this.v.theirs[1] : this.v.capitan ?? this.v.ours[1], A = this.quien(id);
      // (they go with the line when it is pushed: the VS never lands on a face)
      const al = W >= 400 ? 0.235 : 0.195, x = Math.round((s ? W * (1 - al) : W * al) + e * 0.9 - dir * (1 - choca) * W * 0.5), Y = H * 0.42;
      c.save(); c.translate(-dir * d, 0);
      conGrano(g, () => {
        recorte(c, -12, H + 12, s ? linea : () => -40, s ? () => W + 40 : linea, () => {
          poster(c, { col, x: -12, w: W + 24, y0: -12, y1: H + 12, cx: x, cy: Y, r: Math.min(W * 0.33, H * 0.74) * (golpe ? 1.2 : 1), giro: t * 0.35 * dir, fase: t * 150, dir, desde: H * 0.6 }, () => { aire(c, t, 0, base, -dir * 620, 12, css(mezcla(col.c, 0xffffff, 0.3)), 80, 1); if (habla) fugas(c, x, Y, H * 0.6, 22, Math.floor(t * 13) + s, css(mezcla(col.l, 0xffffff, 0.3)), 16); });
          if (A) { const perro = id === 'thor', f = cara(A, habla ? 'grito' : 'furia', perro ? 24 : filasDe(A.meta, 30, 6)), late = habla ? Math.round(Math.abs(Math.sin(t * 24)) * 2) : 0; planta(c, f, x - (perro ? dir * 8 * G : 0), base + 6 + late, !!s, golpe ? G + 1 : G); }
        });
        if (abre) banda(c, -12, H + 12, (y) => linea(y) - (s ? 0 : 4), (y) => linea(y) + (s ? 4 : 0), '#ffffff');
      });
      c.restore();
    }
    // the edge between them: lightning while they push
    if (!abre) conGrano(g, () => { banda(c, -12, H + 12, (y) => linea(y) - 3, (y) => linea(y) + 3, '#ffffff'); if (u > 0.05) rayo(c, linea, H, t, t > T.pulso && t < T.firme ? 1 : 0.45, g); });
    if (!abre) this.letras(c, t, u, e, W, H, base, g);
    c.restore();
    const luz = [T.choque, T.fin].reduce((m, q) => Math.max(m, t >= q && t < q + 0.12 ? 1 - (t - q) / 0.12 : 0), 0); if (!abre) conGrano(granoDeGigante(G), () => destello(c, luz));
  }
  private letras(c: C, t: number, u: number, e: number, W: number, H: number, base: number, g: number): void {
    // the two squads, on a floor of their own: each one jumps in when his side is called
    const nombres = [this.v.us, this.v.them].map((n) => n.toUpperCase()), letra = (k: 1 | 2, s: 0 | 1): Letra => ({ k, bandas: [0xffffff, 0xfff3b0, mezcla(LADOS[s ? this.reino : 'familia'].l, 0xffd447, s ? 0.15 : 0)], tinta: 3, borde: 0, sombra: 2, inclina: 0.2 }), kn = anchoLetrero(nombres[0], letra(2, 0)) + anchoLetrero(nombres[1], letra(2, 1)) <= W - 24 ? 2 : 1;
    caja(c, '#150e2a', 0, base, W, H + 12 - base); caja(c, '#ffffff', 0, base - 1, W, 2); caja(c, '#2a1f4a', 0, H - 7, W, 20);
    for (const s of [0, 1] as const) {
      const ids = s ? this.v.theirs : this.v.ours, desde = s ? T.suyo : T.nuestro, paso = Math.min(33, (W / 2 - 18) / 6), dir = s ? -1 : 1;
      ids.forEach((id, i) => { const A = this.quien(id), q = t - desde - i * 0.07; if (!A || q < 0) return; const x = s ? W - 20 - i * paso : 20 + i * paso, y = H - 5, salta = q < 0.3 ? Math.sin((q / 0.3) * Math.PI) * 26 : 0, fin = t >= T.firme, m = q < 0.3 || fin ? cual(A, 'celebrate_down', 'nk_banzai_down') : cual(A, 'ready_right', 'idle_right'), p = q < 0.3 ? 1 : fin ? pose(m, t + i * 0.13) : pose(m, t + i * 0.2), dy = fin ? Math.max(0, Math.sin((t - T.firme) * 15.7 - i * 0.5)) * 7 : salta; sombra(c, x, y, 11, 1, 0.5); pon(c, A, m, p, x, y - dy, dir); chispas(c, q - 0.28, { n: 5, x, y, v: [20, 60], ang: [0.6, 0.9], dur: 0.22, cols: [0xffffff], s: 3, semilla: i, f: 'bola' }); });
      const q = t - desde; if (q >= 0) escribe(c, nombres[s], letra(kn, s), s ? W - 10 : 10, base - 9, s ? 1 : -1, q < 0.04 ? 1.8 : q < 0.08 ? 1.2 : 1);
      const im = this.escudos[s]; if (u > 0.12 && lista(im) && W >= 400) c.drawImage(im, Math.round(s ? W - 8 - 48 : 8), 8 + Math.round((1 - rebasa((u - 0.12) / 0.2)) * -70), 48, 56);
    }
    // VS, with its own burst
    const cx = W / 2 + e, cy = H * 0.4, q = u - 0.06, k = q < 0 ? 0 : q < 0.05 ? 2 : q < 0.1 ? 1.35 : t > T.pulso && t < T.firme ? 1 + Math.abs(Math.sin(t * 16)) * 0.1 : 1;
    if (k) { const R = Math.min(W * 0.13, 58) * k; conGrano(g, () => { estallido(c, cx + 2, cy + 3, R * 1.22, 14, t * 0.4, css(TINTA), 0.7); estallido(c, cx, cy, R * 1.1, 14, t * 0.4, '#ffffff', 0.7); estallido(c, cx, cy, R * 0.95, 14, t * 0.4, '#e8322a', 0.7); }); escribe(c, 'VS', { k: W >= 400 ? 6 : 4, bandas: [0xfffbe0, 0xffe45c, 0xffa52e], tinta: 4, borde: 0, sombra: 4, inclina: 0.2 }, cx, cy, 0, k); }
    conGrano(g, () => chispas(c, u, { n: 60, x: W / 2, y: H * 0.42, v: [120, 560], ang: [0, 1], g: 220, dur: 0.8, cols: [0xffffff, 0xffe45c, 0xffa52e], s: 6, semilla: 9 }));
    // where they play, and how the rivals play
    const a = rebasa((u - 0.25) / 0.2, 0.8); if (u > 0.25) { const L = talla(this.v.place, W * 0.5, [2, 1], { bandas: [0xffffff, 0xfff3a0, 0xffd447], tinta: 2, sombra: 0, inclina: 0.2 }); escribe(c, this.v.place, L, W / 2, lerp(-20, /[ÁÉÍÓÚÑ]/i.test(this.v.place) ? 20 : 16, a)); }
    if (t >= T.firme) { const L = { k: 1, bandas: [0xffffff, 0xffffff, 0xe8e0ff], tinta: 0, sombra: 0, inclina: 0 } as const, txt = this.v.style.toUpperCase(), ls = palabra(txt, L).width <= W - 30 ? [txt] : enDos(txt), w = Math.max(...ls.map((l) => palabra(l, L).width)), v = sale((t - T.firme) / 0.14), hh = ls.length * 15 + 9, y = W < 400 ? 31 : H * 0.4 + 47, m = (w / 2 + 14) * v; poligono(c, [W / 2 - m - 6, y + hh + 2, W / 2 - m + 4, y - 2, W / 2 + m + 6, y - 2, W / 2 + m - 4, y + hh + 2], '#ffffff'); poligono(c, [W / 2 - m - 3, y + hh, W / 2 - m + 6, y, W / 2 + m + 3, y, W / 2 + m - 6, y + hh], css(LADOS[this.reino].d)); if (v >= 1) ls.forEach((l, i) => escribe(c, l, L, W / 2, y + 12 + i * 15)); }
  }
  /** The two halves open; what is under them is the match. `u`: 0 to 1. */
  abre(c: C, u: number): void { c.clearRect(0, 0, c.canvas.width, c.canvas.height); if (u < 1) this.duelo(c, T.fin + 0.3, Math.max(0.0001, u)); }
}
/** A cloud: solid puffs with their light above and their shade below, `g` px for each of its pixels (painted once for each size and kept). */
const NUBES = new Map<string, HTMLCanvasElement>();
function nube(c: C, x: number, y: number, w0: number, g = 2): void {
  const w = Math.max(14, Math.round(w0 / g / 6) * 6), v = Math.floor(w0) % 3, k = `${w}_${v}`; let o = NUBES.get(k);
  if (!o) {
    const h = Math.round(w * 0.42); o = document.createElement('canvas'); o.width = w; o.height = h; const q = o.getContext('2d')!, P = [[[0.17, 0.74, 0.15], [0.36, 0.5, 0.2], [0.58, 0.42, 0.23], [0.78, 0.66, 0.18]], [[0.2, 0.62, 0.18], [0.44, 0.44, 0.24], [0.68, 0.64, 0.19], [0.86, 0.8, 0.12]], [[0.14, 0.8, 0.12], [0.32, 0.6, 0.18], [0.54, 0.5, 0.21], [0.72, 0.48, 0.19], [0.87, 0.74, 0.13]]][v];
    const capa = (dx: number, dy: number, z: number, col: string): void => { q.fillStyle = col; for (const [px, py, r] of P) { const R = r * w * z; for (let j = Math.ceil(-R); j < R; j++) { const Y = Math.round(py * h + dy + j); if (Y >= h - 1) break; const n = Math.round(Math.sqrt(R * R - j * j)); q.fillRect(Math.round(px * w + dx) - n, Y, n * 2, 1); } } };
    q.fillStyle = '#9dbdf0'; q.fillRect(Math.round(w * 0.06), h - 2, Math.round(w * 0.9), 1); capa(0, 0, 1, '#9dbdf0'); capa(0, -h * 0.07, 0.95, '#d3e4ff'); capa(-w * 0.01, -h * 0.16, 0.85, '#ffffff'); NUBES.set(k, o);
  }
  nitido(c).drawImage(o, Math.round(x), Math.round(y), o.width * g, o.height * g);
}
/** The lightning that runs along the line between the two. */
function rayo(c: C, linea: (y: number) => number, H: number, t: number, k: number, g: number): void {
  const f = Math.floor(t * 22); for (const [w, col, a] of [[g * 1.6, '#ffe45c', 26], [g * 0.6, '#ffffff', 26]] as const) { const n = 12, p: number[] = [], q: number[] = []; for (let i = 0; i <= n; i++) { const y = -8 + (i / n) * (H + 16), x = linea(y) + (i % n ? (azar(i * 5 + f) - 0.5) * a * 2 * k : 0); p.push(x + w, y); q.unshift(y); q.unshift(x - w); } poligono(c, [...p, ...q], col); }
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
