import { asset } from '../asset';
import { services } from '../app/services';
import { filasDe } from '../view/caras';
import { GRADA, grada, luces, piso, tribuna } from './tribuna';
import { LADOS, Lienzo, ORO, TINTA, azar, caja, chispas, clamp01, conGrano, css, cual, destello, entra, escribe, estallido, foto, fugas, lerp, lista, mezcla, nitido, palabra, poligono, pon, pose, poster, sacude, sale, sombra, talla, trama, type Actor, type C } from './lienzo';

/** After a goal, like Nintendo World Cup: the picture cuts to whoever scored, giant, shouting on the colour of his team, with his name stamped by
 *  his side. It splits in two and behind it is the stand, the half of the team that scored on its feet, and the big electric scoreboard, where
 *  the old number bursts into the new one, while the scorer runs in with his mates and they all jump in front of it. It is a function of the
 *  time, on a canvas that fills the window. A tap or any key goes on. */
export interface BoardInfo {
  home: string; away: string; score: [number, number];
  /** Who scored (0 the family) and the kingdom of the rivals: bosque, arrecife, nubes or volcan. */
  team: 0 | 1; kingdom: string;
  /** The name of the scorer (nothing if a rival put it in his own net), what the clock said and the power that did it. */
  quien: string; cuando: string; poder?: string;
  /** The scorer and up to two mates who run after him. */
  hero?: Actor; mates?: Actor[];
  /** Without shakes or flashes. */
  suave?: boolean;
}
/** The moments, seconds: his name, the picture splits, the number changes, they are all together, the end. */
export const MARCA_T = { nombre: 0.16, tablero: 1.05, cambia: 1.6, junta: 2.1, fin: 4 } as const;
const T = MARCA_T;

/** The digits of the scoreboard, 5 x 7 lamps each. */
const DIGITOS: Record<string, string> = {
  0: '01110 10001 10011 10101 11001 10001 01110', 1: '00100 01100 00100 00100 00100 00100 01110', 2: '01110 10001 00001 00010 00100 01000 11111', 3: '11110 00001 00001 01110 00001 00001 11110', 4: '00010 00110 01010 10010 11111 00010 00010',
  5: '11111 10000 11110 00001 00001 10001 01110', 6: '00110 01000 10000 11110 10001 10001 01110', 7: '11111 00001 00010 00100 01000 01000 01000', 8: '01110 10001 10001 01110 10001 10001 01110', 9: '01110 10001 10001 01111 00001 00010 01100', '-': '00000 00000 00000 11111 00000 00000 00000',
};
const PISO = 30;

export class Tablero {
  private escudos: [HTMLImageElement, HTMLImageElement]; private hoja: HTMLCanvasElement | null = null; private ultima: HTMLCanvasElement | null = null; private lona: HTMLCanvasElement | null = null;
  constructor(readonly v: BoardInfo) { this.escudos = [foto(asset('assets/ui/escudo_familia.png')), foto(asset(`assets/ui/escudo_${v.kingdom}.png`))]; }
  private get col(): { c: number; d: number; l: number } { return LADOS[this.v.team ? this.v.kingdom : 'familia'] ?? LADOS.volcan; }
  pinta(c: C, t: number): void {
    if (t < T.tablero) { this.cartel(c, t); return; }
    this.fiesta(c, t); const u = (t - T.tablero) / 0.26; if (u >= 1) return;
    if (!this.hoja || this.hoja.width !== c.canvas.width || this.hoja.height !== c.canvas.height) { this.hoja = document.createElement('canvas'); this.hoja.width = c.canvas.width; this.hoja.height = c.canvas.height; this.cartel(nitido(this.hoja.getContext('2d')!), T.tablero); }
    this.puertas(c, this.hoja, u);
  }
  /** The way out: the last picture opens and the match is behind it. `u`: 0 to 1. */
  salida(c: C, u: number): void {
    if (!this.ultima) { const o = this.ultima = document.createElement('canvas'); o.width = c.canvas.width; o.height = c.canvas.height; o.getContext('2d')!.drawImage(c.canvas, 0, 0); }
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, c.canvas.width, c.canvas.height); this.puertas(c, this.ultima, u);
  }
  private puertas(c: C, o: HTMLCanvasElement, u: number): void {
    const W = c.canvas.width, H = c.canvas.height, d = Math.round(entra(u) * W * 0.75); if (u >= 1) return;
    for (let y = 0; y < H; y++) { const x = Math.round(W / 2 + (H / 2 - y) * 0.34); c.drawImage(o, 0, y, x, 1, -d, y, x, 1); c.drawImage(o, x, y, W - x, 1, x + d, y, W - x, 1); c.fillStyle = '#ffffff'; c.fillRect(x - d - 4, y, 4, 1); c.fillRect(x + d, y, 4, 1); }
  }

  // ---------------------------------------------------------------- whoever scored
  /** He runs at us, giant, with his arms up and the shout of the goal: he is the footballer of the match six times bigger, and all that is behind
   *  him is painted with a pixel half as big as his, in flat colours. */
  private cartel(c: C, t: number): void {
    const W = c.canvas.width, H = c.canvas.height, v = this.v, col = this.col, dir = v.team ? -1 : 1, ancho = W >= 400, q = t - T.nombre, G = ancho ? 6 : 4, u = G / 2, sh = v.suave ? 0 : sacude(q, 9, 0.3), x = ancho ? W * (v.team ? 0.76 : 0.24) : W / 2, base = ancho ? H : H - 66;
    // (the stand is painted meanwhile, a picture at a time, so that nothing stops when the card opens)
    const n = Math.floor((t - 0.3) * 24); if (n >= 0 && n < 6) grada(v.kingdom, n < 4 ? v.team : ((1 - v.team) as 0 | 1), n < 4 ? 'cheer' : 'idle', n % 4);
    c.save(); c.translate(0, sh);
    conGrano(u, () => {
      const Y = H * 0.44; poster(c, { col, x: 0, w: W, y0: -15, y1: H + 15, cx: x, cy: Y, r: Math.min(W * 0.42, H * 0.8), giro: t * 0.4 * dir, fase: t * 185, dir, desde: H * 0.68 }, () => fugas(c, x, Y, H * 0.6, 24, Math.floor(t * 12), css(mezcla(col.l, 0xffffff, 0.25)), 20));
      // (the sparks of the stamp fly behind him: nothing covers a face)
      chispas(c, q, { n: 46, x: ancho ? W * (v.team ? 0.27 : 0.73) : x, y: ancho ? H * 0.5 : H - 44, v: [120, 520], ang: [0, 1], g: 240, dur: 0.8, cols: [0xffffff, col.l, ORO[1]], s: 6, semilla: 5 });
    });
    const gigante = (): void => {
      if (!v.hero) return;
      const A = v.hero, m = cual(A, 'goal_run_right', 'bark_right', 'celebrate_right'), i = pose(m, t, 11), alto = A.meta.alto ?? 35, filas = Math.min(A.id.includes('thor') ? 28 : filasDe(A.meta, 31, 7), Math.floor(base / G)), K = q >= 0 && q < 0.07 ? G + 1 : G, X = x - dir * (1 - sale(t / 0.15)) * W * 0.6, Y = base + (alto - filas) * G;
      pon(c, A, m, i, X, Y, dir * K);
    };
    // (on a wide screen the name is behind him, so that it covers nobody when it slams in; on a narrow one it is on a strip in front of his waist)
    if (!ancho) gigante();
    if (q >= 0) {
      const z = q < 0.04 ? 2 : q < 0.08 ? 1.34 : 1, X = ancho ? W * (v.team ? 0.27 : 0.73) : W / 2, max = ancho ? W * 0.5 : W - 28, nombre = v.quien ? `${v.quien.toUpperCase()}!` : (v.team ? v.away : v.home).toUpperCase(), L = talla(nombre, max, ancho ? [6, 4, 3, 2] : [4, 3, 2], { bandas: [0xffffff, 0xfff3a0, ORO[1]], tinta: 4, borde: 2, sombra: 4, inclina: 0.2 }), y = ancho ? H * 0.5 : H - 46, alto = 10 * L.k, tilde = /[ÁÉÍÓÚÜÑ]/.test(nombre) ? 2 * L.k : 0;
      // the power that did it, or the time of the goal, on a strip that comes out from under his name (which stays whole, with its white rim)
      const b = sale((q - 0.18) / 0.14), txt = q > 0.18 ? v.poder ?? v.cuando : undefined, l = txt ? talla(txt, max - 20, ancho ? [3, 2, 1] : [1], v.poder ? { bandas: [0xffffff, ORO[0], ORO[1]], tinta: 2, borde: 0, sombra: 0, inclina: 0.2 } : { bandas: [0xffffff, 0xffffff, 0xe6f2ff], tinta: 0, borde: 0, sombra: 0, inclina: 0.2 }) : null, h = l ? 6 * l.k + 5 : 0, aire = l && ancho && /[ÁÉÍÓÚÜÑ]/.test(txt!) ? 3 * l.k : 0, yy = ancho ? y + alto / 2 + 6 + h : H - 9;   // (`aire`: an accent has its own room, or it would eat the rim)
      if (txt && l && ancho) conGrano(u, () => { const m = (palabra(txt, l).width / 2 + 14) * b; poligono(c, [X - m + 5, yy - h, X + m + 5, yy - h, X + m - 5, yy + h + aire, X - m - 5, yy + h + aire], css(TINTA)); });
      // (on a narrow screen the name goes on a dark strip under his face)
      if (!ancho) conGrano(u, () => { const f = sale(q / 0.12) * (W + 20); poligono(c, [0, H - 76, f, H - 86, f, H - 82, 0, H - 72], '#ffffff'); poligono(c, [0, H - 73, f, H - 83, f, H + 16, 0, H + 16], css(TINTA)); });
      escribe(c, nombre, L, X, y, 0, z);
      const a = sale((q - 0.08) / 0.14); if (q > 0.08) escribe(c, v.quien ? '¡GOL DE' : '¡GOL!', { k: ancho ? 3 : 2, bandas: [0xffffff, 0xffffff, mezcla(col.l, 0xffffff, 0.4)], tinta: 3, borde: 0, sombra: 3, inclina: 0.2 }, ancho ? X - palabra(nombre, L).width / 2 + 8 + dir * (1 - a) * -60 : lerp(-80, 12, a), ancho ? y - alto / 2 - 34 - tilde : 24, -1);
      if (txt && l && b > 0.85) escribe(c, txt, l, X, yy + aire);
    }
    if (ancho) gigante();
    c.restore(); if (!v.suave && t < 0.13) conGrano(u, () => destello(c, 1.3 * (1 - t / 0.13), 0xffffff, x, H * 0.44));
  }

  // ---------------------------------------------------------------- the stand, the scoreboard and the party
  private fiesta(c: C, t: number): void {
    const W = c.canvas.width, H = c.canvas.height, v = this.v, col = this.col, n = t - T.cambia, sh = v.suave ? 0 : sacude(n, 7, 0.3) + sacude(t - T.junta, 4, 0.2), suelo = H - PISO - 34, valla = suelo - 26, top = valla - GRADA + 4;
    c.save(); caja(c, '#0b0818', 0, 0, W, H); c.translate(0, sh);
    // the people: those of the team that scored jump in waves, the others look at the floor
    tribuna(c, v.kingdom, top, t, v.team);
    luces(c, top, valla, t);
    this.cartelera(c, t, n, W);
    // the boards in the colour of the team that scored, and the floor of the kingdom
    caja(c, css(TINTA), 0, valla - 2, W, 30); caja(c, css(col.c), 0, valla, W, 26); caja(c, css(col.l), 0, valla, W, 2); caja(c, css(col.d), 0, valla + 23, W, 3);
    const L = { k: 1, bandas: [0xffffff, 0xffffff, 0xe6f2ff], tinta: 1, borde: 0, sombra: 0, inclina: 0, suelta: true } as const, frase = palabra(`¡GOOOL!   ${(v.team ? v.away : v.home).toUpperCase()}   ${this.animo()}   `, { ...L, k: 2 }), off = Math.round(t * 70) % frase.width; for (let x = -off; x < W; x += frase.width) c.drawImage(frase, x, valla + 13 - Math.round(frase.height / 2) + 1);
    const [cl, os, or] = piso(v.kingdom); for (let y = suelo, i = 0; y < H + 12; i++) { const h = 7 + i * 5; caja(c, css(i % 2 ? os : cl), 0, y, W, h); y += h; } caja(c, css(or), 0, suelo, W, 2); trama(c, 0x0b0724, 0.35, 0, suelo + 2, W, 3); caja(c, 'rgba(255,255,255,.75)', 0, H - 7, W, 3);
    // they run in from the left and meet in front of it
    const Y = H - 13, corre = (lag: number, fin: number): number => lerp(-90, fin, clamp01((t - T.tablero + 0.12 - lag) / (T.junta - T.tablero + 0.12 - lag))), sep = Math.max(82, W * 0.21);
    const pon1 = (A: Actor, x: number, y: number, k: number, i: number): void => { const u = t - T.junta - i * 0.09, salta = u > 0, m = salta ? cual(A, 'goal_jump_down', 'nk_banzai_down', 'celebrate_down') : cual(A, 'goal_run_right', 'run_right'), alto = salta && !A.meta.anims.goal_jump_down ? Math.abs(Math.sin(u * 6.5)) * 9 * k : 0; sombra(c, x, y + k, 13 * k, 2 * k, 0.4); pon(c, A, m, pose(m, salta ? u : t + i * 0.2), x, y - alto, k); };
    (v.mates ?? []).slice(0, 2).forEach((A, i) => pon1(A, corre(0.1 + i * 0.12, W / 2 + (i ? sep : -sep)), Y - 9, 2, i + 1));
    const hx = corre(0, W / 2); if (v.hero) { const f = t - T.junta; if (f > 0 && f < 0.3) fugas(c, W / 2, Y - 58, 80 + (f / 0.3) ** 1.5 * W * 0.6, 22, Math.floor(f * 24), '#ffffff', 5); pon1(v.hero, hx, Y, 3, 0); }
    // dust of the run, and paper from two cannons when the number changes and when they meet
    if (t < T.junta) for (let i = 0; i < 5; i++) { const w = 9 - i, x = hx - 34 - i * 15 - ((t * 200) % 12); caja(c, css(mezcla(or, 0xffffff, 0.45 - i * 0.08)), x, Y - 5 - i * 2, w, w - 2); }
    chispas(c, t - T.junta, { n: 22, x: W / 2, y: Y + 1, v: [60, 230], ang: [0.55, 0.95], g: 420, dur: 0.6, cols: [or, 0xffffff], s: 4, semilla: 3 });
    const papel = [col.l, col.c, 0xffffff, ORO[1]]; for (const [i, a] of [n, n - 0.6, n - 1.3].entries()) for (const s of [0, 1]) chispas(c, a, { n: 34, x: s ? W + 4 : -4, y: H * 0.72, v: [260, 1000], ang: s ? [0.55, 0.7] : [0.8, 0.95], g: 300, dur: 1.9, cols: papel, f: 'papel', semilla: 11 + i * 5 + s });
    if (n > 0) for (let i = 0; i < 34; i++) { const y = ((azar(i * 3) * (H + 40) + n * (46 + azar(i) * 40)) % (H + 40)) - 20; if (y < n * 190) caja(c, css(papel[i % 4]), azar(i * 7) * W + Math.sin(n * 3 + i) * 7, y, 2 + (i % 2), Math.floor(n * 8 + i) % 3 ? 3 : 1); }
    c.restore(); if (!v.suave && n >= 0 && n < 0.12) destello(c, 1.1 * (1 - n / 0.12), 0xffffff, W / 2 + (v.team ? 1 : -1) * Math.min(W - 22, 316) * 0.155, 54);
  }
  /** What the boards say, from what the goal does to the match. */
  private animo(): string {
    const { score: [a, b], team } = this.v, d = team ? b - a : a - b;
    return team ? (d === 0 ? '¡A REMONTAR!' : '¡VAMOS, FAMILIA!') : d === 0 ? '¡EMPATE!' : d === 1 ? '¡ARRIBA!' : d > 2 ? '¡GOLEADA!' : d < 0 ? '¡VAMOS!' : '¡QUÉ PARTIDO!';
  }
  /** The scoreboard. `n`: seconds since the number changed. */
  private cartelera(c: C, t: number, n: number, W: number): void {
    const v = this.v, w = Math.min(W - 22, 316), h = 92, x = Math.round((W - w) / 2), y = 5, cy = y + 49;
    if (!this.lona) {
      // (what never changes is painted once: the frame with its bolts, the glass with its dead lamps, the posts)
      const o = this.lona = document.createElement('canvas'); o.width = w + 8; o.height = h + 60; const q = o.getContext('2d')!;
      for (const px of [w * 0.22, w * 0.78 - 10]) { caja(q, css(TINTA), px - 1, h, 14, 60); caja(q, '#4a4f6b', px, h, 12, 60); caja(q, '#7d84a3', px + 1, h, 3, 60); }
      caja(q, css(TINTA), 0, 0, w + 8, h + 5); caja(q, '#8a91b0', 1, 1, w + 4, h + 1); caja(q, '#c9cfe4', 1, 1, w + 4, 2); caja(q, '#565c7c', 1, h - 1, w + 4, 3); caja(q, css(TINTA), 5, 6, w - 4, h - 9); caja(q, '#120f1e', 6, 7, w - 6, h - 11);
      q.fillStyle = '#1f1b30'; for (let j = 9; j < h - 5; j += 4) for (let i = 9; i < w - 2; i += 4) q.fillRect(i, j, 2, 2);
      for (const [px, py] of [[2, 3], [w + 1, 3], [2, h - 4], [w + 1, h - 4]]) { caja(q, css(TINTA), px, py, 3, 3); caja(q, '#e6eaf8', px, py, 2, 2); }
    }
    c.drawImage(this.lona, x, y);
    // the two crests and the two names
    this.escudos.forEach((im, s) => { if (lista(im)) c.drawImage(im, s ? x + w - 52 : x + 10, y + 24, 48, 56); });
    const lados = [v.home, v.away]; for (const s of [0, 1] as const) { const nombre = lados[s].toUpperCase(), L = talla(nombre, w / 2 - 14, [1], { bandas: [0xffffff, 0xffffff, mezcla(LADOS[s ? v.kingdom : 'familia'].l, 0xffffff, 0.35)], tinta: 0, borde: 0, sombra: 0, inclina: 0 }); escribe(c, nombre, L, s ? x + w - 6 : x + 12, y + 16, s ? 1 : -1); }
    // the numbers: the old one trembles, all its lamps burst, and the new one comes out white hot and cools down
    const g = v.score.some((q) => q > 9) ? 5 : 7, paso = w * 0.155;
    for (const s of [0, 1] as const) {
      const mio = s === v.team, val = mio && n < 0 ? v.score[s] - 1 : v.score[s], X = W / 2 + (s ? paso : -paso), tiembla = mio && n < 0 && n > -0.3, calor = mio && n >= 0 ? 1 - clamp01((n - 0.12) / 0.5) : 0, apaga = mio && n > 0.6 && n < 1.6 && (n * 3.5) % 1 < 0.3;
      this.numero(c, String(Math.max(0, val)), X, cy + 3, g, (i) => (mio && n >= 0 && n < 0.09 ? 3 : tiembla && azar(i + Math.floor(t * 30) * 9) < 0.35 + (n + 0.3) ? 2 : apaga ? 0 : 1), calor);
    }
    this.numero(c, '-', W / 2, cy + 3, 4, () => 1, 0);
    // between the two names, whoever scored and when (under the numbers the hair of whoever celebrates would cover it)
    const pie = [v.quien.toUpperCase(), v.cuando].filter(Boolean).join('  '), P = { k: 1, bandas: [0xffd447, 0xffb020, 0xffb020], tinta: 0, borde: 0, sombra: 0, inclina: 0 } as const; if (n > 0.1 && pie) escribe(c, pie, P, W / 2, y + 16);
    const cx = W / 2 + (v.team ? paso : -paso); chispas(c, n, { n: 52, x: cx, y: cy, v: [90, 460], ang: [0, 1], g: 320, dur: 1, cols: [0xffffff, 0xffe9a0, 0xffb020, 0xff7a1e], s: 4, semilla: 21 }); if (n >= 0 && n < 0.12) estallido(c, cx, cy, 30 + n * 260, 12, 0.3, '#ffffff', n < 0.06 ? 0.6 : 0.4);
  }
  /** A number in lamps. `luz`: 0 dead, 1 lit if the digit says so, 2 lit anyway, 3 white anyway. `calor`: 1 white hot, 0 amber. */
  private numero(c: C, txt: string, cx: number, cy: number, s: number, luz: (i: number) => number, calor: number): void {
    const w = 5 * s + s, x0 = Math.round(cx - (txt.length * w - s) / 2), y0 = Math.round(cy - 3.5 * s), vivo = css(mezcla(0xffb020, 0xffffff, calor));
    [...txt].forEach((ch, d) => (DIGITOS[ch] ?? DIGITOS['-']).split(' ').forEach((fila, r) => { for (let k = 0; k < 5; k++) {
      const l = luz(d * 35 + r * 5 + k), on = l === 3 || l === 2 || (l === 1 && fila[k] === '1'); if (ch === '-' && !on) continue;
      caja(c, on ? (l === 3 ? '#ffffff' : vivo) : '#2f2413', x0 + d * w + k * s, y0 + r * s, s - 1, s - 1); if (on) { caja(c, '#ffe9a0', x0 + d * w + k * s, y0 + r * s, Math.max(1, s - 5), Math.max(1, s - 5)); if (s > 5) caja(c, '#d9780f', x0 + d * w + k * s, y0 + r * s + s - 2, s - 1, 1); }
    } }));
  }
}

/** Shows the scoreboard and calls `done` when it is over (or with a tap or a key). */
export function showBoard(v: BoardInfo, done: () => void): void {
  const ui = document.getElementById('ui')!, el = document.createElement('div'), audio = services.audio; el.className = 'marcador'; el.id = 'marcador'; el.innerHTML = '<p class="oculto" role="status"></p>'; el.querySelector('p')!.textContent = `${v.quien ? `Gol de ${v.quien}` : 'Gol'}. ${v.home} ${v.score[0]}, ${v.away} ${v.score[1]}.`;
  const li = new Lienzo('vcv'), B = new Tablero(v); el.appendChild(li.cv); ui.appendChild(el);
  let t = 0, last = performance.now(), fin = 0; const cierra = (): void => { if (fin) return; fin = performance.now(); el.removeAttribute('id'); el.classList.add('abre'); window.removeEventListener('keydown', toca); B.salida(li.c, 0); done(); }, toca = (): void => { if (t > 0.35) cierra(); };
  const suena: [number, () => void][] = [[0, () => audio?.play('whoosh')], [T.nombre, () => audio?.play('zas')], [T.tablero, () => audio?.play('whoosh')], [T.cambia, () => { audio?.play('slam'); if (!v.team) audio?.play('starfull'); }]];
  const cuadro = (now: number): void => {
    if (!el.isConnected) return; requestAnimationFrame(cuadro);
    if (fin) { const u = (now - fin) / 260; if (u >= 1) el.remove(); else B.salida(li.c, Math.max(0, u)); return; }
    t += Math.min(0.25, Math.max(0, (now - last) / 1000)); last = now; li.ajusta(); while (suena.length && t >= suena[0][0]) suena.shift()![1]();
    el.dataset.fase = t < T.tablero ? 'cartel' : t < T.cambia ? 'tablero' : 'fiesta'; if (t >= T.fin) { cierra(); return; } B.pinta(li.c, t);
  };
  el.addEventListener('pointerdown', (e) => { e.stopPropagation(); toca(); }); window.addEventListener('keydown', toca); requestAnimationFrame(cuadro);
}
