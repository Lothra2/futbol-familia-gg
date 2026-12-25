import { LADOS, ORO, TINTA, azar, balon, caja, chispas, clamp01, css, cual, destello, entra, escribe, estallido, foto, lerp, lista, mezcla, palabra, poligono, pon, pose, rebasa, sacude, sale, sombra, talla, trama, velo, type Actor, type C } from './lienzo';
import { GRADA, luces, piso, tribuna } from './tribuna';

/** What is seen when a match ends. The picture closes in the colour of whoever won and opens in front of the stand: the word of the moment slams in,
 *  the numbers after it, the team runs in from both sides and the figure of the match falls on the podium (or the cup does, if there is one to
 *  win). After a defeat the family hangs its head under a blue light, and a moment later they lift it: they want the return match. As every scene
 *  outside the match it is a function of the time, on a canvas that fills the window; the buttons and what each of them won are over it (ui/result.ts). */
export type Como = 'gana' | 'pierde' | 'empate' | 'copa';
export interface FinalInfo {
  como: Como;
  /** The word of the moment, and what the ribbon at their feet says when nobody is on the podium. */
  grito: string; cinta?: string;
  home: string; away: string; score: [number, number]; pens?: [number, number]; oro?: boolean;
  /** The best chain of plays of each side (core/lances.ts, la racha): under its name, from three on. */
  racha?: [number, number];
  /** The kingdom, and who won (nobody after a draw). */
  kingdom: string; gana: 0 | 1 | null;
  /** The figure of the match with his name and what he did. */
  star?: Actor; nombre?: string; hizo?: string;
  /** The others: the family with Thor and the rivals. */
  ours: Actor[]; theirs: Actor[];
  /** The picture of the cup that was won, and whether it is the last one. */
  trofeo?: string; campeon?: boolean;
  /** Without shakes or flashes. */
  suave?: boolean;
}
/** The moments, seconds: the curtain has covered the match, it opens, the word, the numbers, whoever goes on the podium lands, the family lifts its head. */
export const FIN_T = { tapa: 0.2, abre: 0.26, grito: 0.42, cuenta: 0.74, llega: 1.35, revancha: 3 } as const;
const T = FIN_T, OLA = 3.2;
/** What each one of the team does at the sides of the podium (the dog has his own). */
const FIESTA = [['goal_jump_down', 'nk_banzai_down', 'celebrate_down'], ['clap_down', 'wag_down', 'celebrate_down'], ['cele_star_down', 'celebrate_down'], ['dance_down', 'clap_down', 'celebrate_down'], ['banzai_down', 'nk_banzai_down', 'celebrate_down'], ['laugh_down', 'bark_down', 'celebrate_down']];
/** And what the one on the podium does, a while each (without the jump if the word is right over the head). */
const GLORIA = ['banzai_down', 'dance_down', 'goal_jump_down', 'clap_down'];

type Salto = (x: number, y: number) => number;
export class Final {
  private copa: HTMLImageElement | null;
  constructor(readonly v: FinalInfo) { this.copa = v.trofeo ? foto(v.trofeo) : null; }
  private get col(): { c: number; d: number; l: number } { return LADOS[this.v.gana === 1 ? this.v.kingdom : 'familia'] ?? LADOS.volcan; }

  /** `pie`: where the buttons begin, px of the drawing. */
  pinta(c: C, t: number, pie: number): void {
    const W = c.canvas.width, H = c.canvas.height, col = this.col, X = (u: number) => (y: number): number => lerp(-90, W + 90, u) + (H / 2 - y) * 0.34;
    if (t < T.abre) { c.clearRect(0, 0, W, H); const u = sale(t / T.tapa); banda2(c, H, () => 0, X(u), col.c); banda2(c, H, (y) => X(u)(y) - 7, X(u), 0xffffff); return; }
    this.escena(c, t, pie);
    const u = entra((t - T.abre) / 0.24); if (u < 1) { banda2(c, H, X(u), () => W, col.c); banda2(c, H, X(u), (y) => X(u)(y) + 7, 0xffffff); }
  }

  private escena(c: C, t: number, pie: number): void {
    const W = c.canvas.width, H = c.canvas.height, v = this.v, col = this.col, K = pie >= 268 ? 3 : 2, Y = pie - 17, cx = W / 2, suelo = Y - 11 * K, valla = suelo - 26, top = valla - GRADA + 4, triste = v.como === 'pierde', animo = triste ? clamp01((t - T.revancha) / 0.35) : 1;
    const sh = v.suave ? 0 : sacude(t - T.grito, 7, 0.3) + sacude(t - T.cuenta, 4, 0.2) + sacude(t - T.cuenta - 0.14, 4, 0.2) + (triste || v.como === 'empate' ? 0 : sacude(t - T.llega, 6, 0.3));
    c.save(); caja(c, '#0b0818', 0, 0, W, H); c.translate(0, sh);
    // the people: whoever won jumps, the others look at the floor (after a draw they take turns)
    tribuna(c, v.kingdom, top, t, v.gana ?? ((Math.floor(t / 2.2) % 2) as 0 | 1)); luces(c, top, valla, t, v.suave ? 0 : 4);
    if (!triste) this.rayos(c, t, cx, Y - 60 * (K / 2), W, v.trofeo ? 0.17 : 0.1);
    // the boards and the floor of the kingdom
    const aviso = triste ? '¡VAMOS, FAMILIA!' : v.como === 'empate' ? '¡QUÉ PARTIDAZO!' : `¡${(v.gana ? v.away : v.home).toUpperCase()}!`, frase = palabra(`${v.grito}   ${aviso}   `, { k: 2, bandas: [0xffffff, 0xffffff, 0xe6f2ff], tinta: 1, borde: 0, sombra: 0, inclina: 0, suelta: true }), off = Math.round(t * 60) % frase.width;
    caja(c, css(TINTA), 0, valla - 2, W, 30); caja(c, css(col.c), 0, valla, W, 26); caja(c, css(col.l), 0, valla, W, 2); caja(c, css(col.d), 0, valla + 23, W, 3); for (let x = -off; x < W; x += frase.width) c.drawImage(frase, x, valla + 14 - Math.round(frase.height / 2));
    const [cl, os, or] = piso(v.kingdom); for (let y = suelo, i = 0; y < H + 12; i++) { const h = 7 + i * 5; caja(c, css(i % 2 ? os : cl), 0, y, W, h); y += h; } caja(c, css(or), 0, suelo, W, 2); trama(c, 0x0b0724, 0.35, 0, suelo + 2, W, 3);
    // after a defeat there is only a light on them, until they lift their heads
    if (animo < 1) {
      c.fillStyle = css(0x0a1140, 0.62 * (1 - animo)); c.fillRect(0, -10, W, H + 20); const R = Math.min(W * 0.46, 190); poligono(c, [cx - 26, -12, cx + 26, -12, cx + R, Y + 4, cx - R, Y + 4], css(0xbfd8ff, 0.13 * (1 - animo)));
      for (let j = -9; j <= 9; j++) { const w = R * Math.sqrt(1 - (j / 10) ** 2); caja(c, css(0xbfd8ff, 0.16 * (1 - animo)), cx - w, Y + 3 + j, w * 2, 1); }
    }
    this.franja(c, t, W, pie);
    const chico = pie < 184, { junto, medio, n } = this.alto(W, pie), cinta = v.cinta ?? (v.trofeo || !v.hizo ? '' : chico ? `LA FIGURA: ${v.hizo}` : 'LA FIGURA DEL PARTIDO');
    // how high whoever stands at x, y may jump without a number or a name in front of the face
    const salto: Salto = (x, y) => Math.max(3, Math.min(13 * K, junto ? y - 34 * K - medio - 21 : y - 33 * K - medio - (Math.abs(Math.abs(x - cx) - 64) < 15 * K ? (n === 3 ? 20 : 15) : 13)));
    if (triste) this.familia(c, t, cx, Y, K, W, salto); else if (v.como === 'empate') this.empate(c, t, cx, Y, K, W); else this.podio(c, t, cx, Y, K, W, chico, junto, salto);
    this.papeles(c, t, W, H); this.cuenta(c, t, W, pie);
    if (cinta && t > (triste ? T.revancha : T.llega)) { const u = rebasa((t - (triste ? T.revancha : T.llega)) / 0.25), L = { k: 1, bandas: ORO, tinta: 0, borde: 0, sombra: 0, inclina: 0.1 } as const, m = (palabra(cinta, L).width / 2 + 16) * u, y = Y + 10; poligono(c, [cx - m + 3, y - 7, cx + m + 3, y - 7, cx + m - 3, y + 7, cx - m - 3, y + 7], css(TINTA)); poligono(c, [cx - m + 3, y - 7, cx + m + 3, y - 7, cx + m + 2, y - 5, cx - m + 2, y - 5], css(ORO[1])); if (u > 0.9) escribe(c, cinta, L, cx, y + 1); }
    velo(c, 0x0b0724, 0, W, pie - 2, H + 6, 0.86, 6);
    this.grito(c, t, W, pie); if (junto && !v.trofeo && !triste && v.como !== 'empate') this.sube(c, t, cx, Y, K, this.alza(Y, chico), 96);
    c.restore();
    if (!v.suave) { const q = triste ? 9 : t - T.llega; if (q >= 0 && q < 0.1) destello(c, 0.75 * (1 - q / 0.1)); }
  }
  /** The light that turns behind whoever won. */
  private rayos(c: C, t: number, x: number, y: number, W: number, a: number): void {
    const col = css(mezcla(ORO[0], this.col.l, 0.2), a * clamp01((t - T.grito) / 0.4)), R = W; for (let i = 0; i < 12; i++) { const g = (i / 12) * Math.PI * 2 + t * 0.16, q = 0.1; poligono(c, [x, y, x + Math.cos(g - q) * R, y + Math.sin(g - q) * R, x + Math.cos(g + q) * R, y + Math.sin(g + q) * R], col); }
  }

  // ---------------------------------------------------------------- the word and the numbers
  /** The size of the word: smaller on a phone, where every pixel counts. */
  private talla(pie: number): 2 | 3 | 4 { return pie >= 188 ? 4 : pie >= 154 ? 3 : 2; }
  /** How the top is laid out. On a phone, wide and low, the word and the score go in one row: under it the heads have the sky for themselves. */
  private alto(W: number, pie: number): { L: ReturnType<typeof talla>; y: number; medio: number; dx: number; n: 2 | 3; nx: number; nombres: boolean; junto: boolean } {
    const v = this.v, k = this.talla(pie), de = (ks: readonly (2 | 3 | 4)[], max: number): ReturnType<typeof talla> => { const z = ks[0]; return talla(v.grito, max, ks, { bandas: v.como === 'pierde' ? [0xffffff, 0xd4e4ff, 0x8fb4ff] : v.como === 'empate' ? [0xffffff, 0xfff6c8, 0xffd447] : ORO, tinta: z === 2 ? 3 : 4, borde: z === 2 ? 1 : 2, colBorde: v.como === 'pierde' ? 0x2f6fe0 : 0xffffff, sombra: z === 2 ? 2 : 4, inclina: 0.18 }); };
    if (W >= 440 && pie < 180) {
      const N = { k: 1, bandas: ORO, tinta: 1, borde: 0, sombra: 0, inclina: 0 } as const, nombre = Math.max(...[v.home, v.away].map((q) => palabra(q.toUpperCase(), N).width)), L = de(k === 2 ? [2] : [3, 2], W - 2 * (nombre + 44)), m = Math.round(palabra(v.grito, L).width / 2), justo = W / 2 - m - 34 - nombre < 8 ? 2 : 0;
      const y = pie < 152 ? 18 : 23; return { L, y, medio: y, dx: m + 15 - justo, n: 3, nx: m + 34 - justo * 2, nombres: W / 2 - m - 34 + justo * 2 - nombre >= 4, junto: true };
    }
    // (in a window that is only a little higher the numbers are smaller, so that whoever jumps does not hide behind them)
    const L = de(k === 4 ? [4, 3, 2] : k === 3 ? [3, 2] : [2], W - 14), n = k === 4 || pie >= 180 ? 3 : 2, y = (k === 2 ? 3 : 6) + 5 * k + 3, placa = y + 5 * L.k + (L.tinta ?? 0) + (L.borde ?? 0) + (L.sombra ?? 0);   // (the numbers begin where the plate of the word ends)
    return { L, y, medio: Math.max(10 * k + (k === 2 ? 27 : k === 3 && pie < 180 ? 31 : 36), placa + 5 * n + 4), dx: 64, n, nx: n === 3 ? 85 : 79, nombres: true, junto: false };
  }
  private grito(c: C, t: number, W: number, pie: number): void {
    const v = this.v, q = t - T.grito; if (q < 0) return; const { L, y } = this.alto(W, pie), z = q < 0.05 ? 2.4 : q < 0.1 ? 1.4 : q < 0.16 ? 0.94 : 1;
    escribe(c, v.grito, L, W / 2, y + (v.como === 'pierde' ? 0 : Math.round(Math.sin(t * 3) * 1)), 0, z);
    chispas(c, q - 0.06, { n: v.como === 'pierde' ? 14 : 40, x: W / 2, y: y + 6, v: [90, 420], ang: [0, 1], g: 260, dur: 0.7, cols: v.como === 'pierde' ? [0xffffff, 0x8fb4ff] : [0xffffff, ORO[0], ORO[1], ORO[2]], s: 3, semilla: 9 });
  }
  /** The strip across the stand with the score, each half in the colour of its side: the band behind the people and the numbers in front. */
  private franja(c: C, t: number, W: number, pie: number): void {
    const v = this.v, h = 32, y0 = this.alto(W, pie).medio - h / 2, a = sale((t - T.cuenta + 0.18) / 0.18), cx = W / 2; if (a <= 0) return;
    for (const s of [0, 1] as const) { const x = s ? cx + (1 - a) * W * 0.6 : -(1 - a) * W * 0.6, k2 = LADOS[s ? v.kingdom : 'familia'] ?? LADOS.volcan; caja(c, css(mezcla(k2.d, TINTA, 0.45), 0.9), x, y0, cx, h); caja(c, css(k2.l), x, y0, cx, 2); caja(c, css(k2.c), x, y0 + h - 2, cx, 2); }
  }
  private cuenta(c: C, t: number, W: number, pie: number): void {
    const v = this.v, { medio: cy, dx, n, nx, nombres } = this.alto(W, pie), a = sale((t - T.cuenta + 0.18) / 0.18), cx = W / 2; if (a <= 0) return;
    for (const s of [0, 1] as const) {
      const q = t - T.cuenta - s * 0.14, lado = s ? 1 : -1, gana = v.gana === s, nombre = (s ? v.away : v.home).toUpperCase(), sub = v.pens ? `PENALES ${v.pens[s]}` : v.oro && gana ? 'GOL DE ORO' : (v.racha?.[s] ?? 0) >= 3 ? `RACHA X${v.racha![s]}` : '';
      if (a >= 1 && nombres) { const L = { k: 1, tinta: 1, borde: 0, sombra: 0, inclina: 0 } as const, x = cx + lado * nx; escribe(c, nombre, { ...L, bandas: [0xffffff, 0xffffff, mezcla((LADOS[s ? v.kingdom : 'familia'] ?? LADOS.volcan).l, 0xffffff, 0.4)] }, x, cy - (sub ? 6 : 0), s ? -1 : 1); if (sub) escribe(c, sub, { ...L, bandas: [ORO[1], ORO[1], ORO[2]] }, x, cy + 7, s ? -1 : 1); }
      if (q < 0) continue; const z = q < 0.05 ? 2 : q < 0.09 ? 1.25 : 1; if (q < 0.16) estallido(c, cx + lado * dx, cy, 34 * (1 - q * 3), 12, q * 6, '#ffffff', 0.6);
      escribe(c, String(v.score[s]), { k: v.score[s] > 9 ? 2 : n, bandas: gana || v.gana === null ? ORO : [0xffffff, 0xe0e6f6, 0xa9b4d4], tinta: 3, borde: 0, sombra: 3, inclina: 0 }, cx + lado * dx, cy, 0, z);
    }
  }

  // ---------------------------------------------------------------- who is there
  /** Somebody of the team who runs in from his side and then has his party. `i` says which. */
  private uno(c: C, A: Actor, t: number, i: number, x: number, y: number, K: number, W: number, tope: number): void {
    const lado = x < W / 2 ? -1 : 1, desde = 0.3 + (i % 3) * 0.1, u = clamp01((t - desde) / 0.75), K2 = K;
    if (u < 1) { const X = lerp(lado < 0 ? -60 : W + 60, x, u), m = cual(A, 'goal_run_right', 'nk_gallop_right', 'run_right'); sombra(c, X, y, 12 * K, 2 * K, 0.4); pon(c, A, m, pose(m, t + i * 0.13), X, y, lado < 0 ? K2 : -K2); return; }
    const q = t - desde - 0.75; if (q < 0.18) { const m = cual(A, 'skid_right', 'idle_right'); sombra(c, x, y, 12 * K, 2 * K, 0.4); pon(c, A, m, 0, x, y, lado < 0 ? K2 : -K2); chispas(c, q, { n: 6, x: x - lado * 8 * K, y, v: [20, 70], ang: lado < 0 ? [0.86, 1] : [0.5, 0.64], dur: 0.3, cols: [0xffffff, piso(this.v.kingdom)[2]], s: 4, semilla: i, f: 'bola' }); return; }
    // every now and then they all jump at the same time (`tope`: as high as there is room for)
    const w = (((t - T.llega) % OLA) + OLA) % OLA - i * 0.05, ola = tope > 4 && t > T.llega && w > 0 && w < 0.55, m = ola ? cual(A, 'banzai_down', 'nk_banzai_down', 'celebrate_down') : cual(A, ...FIESTA[i % FIESTA.length]), alto = ola ? Math.sin((w / 0.55) * Math.PI) * tope : 0, cae = ola && w > 0.47;
    sombra(c, x, y, Math.round(12 * K - alto * 0.2), 2 * K, 0.4); pon(c, A, m, ola ? 1 + (Math.floor(w * 12) % 3) : pose(m, t + i * 0.37), x, y - alto, K2, cae ? 1.06 : 1, cae ? 0.94 : 1);
  }
  /** Where the ones at the sides stand: on a narrow screen those in the middle go a step behind and higher, so that every face is seen. */
  private lado(n: number, W: number, K: number, ancho: number): [number, number] {
    const base = ancho / 2 + 13 * K, cabe = W / 2 - 13 * K - base; if (cabe >= 46 * (K / 2) * 2) return [base + n * 24.5 * K, n === 1 ? -4 : 0];
    return [base + n * Math.min(24 * K, cabe / 2), n === 1 ? -13 * K : 0];
  }
  /** How high the podium is: lower the less room there is. */
  private alza(Y: number, chico: boolean): number { return !chico ? 40 : Y < 130 ? 17 : 27; }
  private podio(c: C, t: number, cx: number, Y: number, K: number, W: number, chico: boolean, junto: boolean, salto: Salto): void {
    const v = this.v, copa = !!v.trofeo, nombre = (v.nombre ?? '').toUpperCase(), LN = { k: 2, bandas: [0xfff6c8, 0xffffff, 0xffe9a0], tinta: 2, borde: 0, sombra: 1, inclina: 0 } as const, col = this.col;
    const LC = { k: 1, bandas: [0xffffff, 0xffffff, 0xffe9a0], tinta: 0, borde: 0, sombra: 0, inclina: 0 } as const, sitio = v.campeon ? 'FAMILIA GG' : (v.nombre ?? '').toUpperCase(), w = copa ? Math.max(74, palabra(sitio, LC).width + 12) : Math.max(96, palabra(nombre, LN).width + 14), h = copa ? 26 : this.alza(Y, chico), todos = v.gana === 1 ? v.theirs : v.ours, orden = copa && v.star ? [v.star, ...todos] : todos;
    const puestos = orden.slice(0, 6).map((A, i) => { const n = Math.floor(i / 2), [dx, dy] = this.lado(n, W, K, w); return { A, i, x: cx + (i % 2 ? dx : -dx), y: Y + dy }; }).sort((a, b) => a.y - b.y);
    for (const p of puestos.filter((q) => q.y < Y - 5)) this.uno(c, p.A, t, p.i, p.x, p.y, K, W, salto(p.x, p.y));
    const x0 = Math.round(cx - w / 2), y0 = Y - h + 4, s = t - T.llega, q = clamp01((t - 0.36) / 0.3), sube = Math.round((1 - rebasa(q, 1.2)) * (h + 30));
    // the burst behind the cup
    if (copa && s >= 0 && lista(this.copa)) { const alto = this.copa.height * (K - 1); for (const [r, tono] of [[0.95, 0xe8781c], [0.8, ORO[1]], [0.56, ORO[0]]] as const) estallido(c, cx, y0 - 6 - alto * 0.55, alto * r * rebasa(s / 0.22) + Math.sin(t * 3 + r * 9) * 2, 14, t * 0.3, css(tono), 0.72); }
    // the podium: gold, with a dark foot, and the light of the lamps on its top
    c.save(); c.beginPath(); c.rect(0, -20, W, Y + 26); c.clip();
    caja(c, css(TINTA), x0 - 7, Y - 3 + sube, w + 14, 9); caja(c, '#b8651a', x0 - 5, Y - 1 + sube, w + 10, 5); caja(c, css(TINTA), x0 - 2, y0 - 7 + sube, w + 4, h + 6); caja(c, css(col.c), x0, y0 + sube, w, h - 3); caja(c, css(col.d), x0, y0 + h - 9 + sube, w, 6); caja(c, css(col.l), x0, y0 + sube, w, 2); caja(c, css(ORO[1]), x0, y0 - 5 + sube, w, 5); caja(c, css(ORO[0]), x0, y0 - 5 + sube, w, 2);
    if (!copa && nombre && q >= 1) { if (h < 20) escribe(c, nombre, LC, cx, y0 + 7); else escribe(c, nombre, LN, cx, y0 + 12); if (v.hizo && !chico) escribe(c, v.hizo, { k: 1, bandas: [ORO[1], ORO[1], ORO[2]], tinta: 0, borde: 0, sombra: 0, inclina: 0 }, cx, y0 + h - 9); }
    if (copa && q >= 1) escribe(c, sitio, LC, cx, y0 + 10);
    c.restore();
    if (!junto || copa) this.sube(c, t, cx, Y, K, h, w);
    for (const p of puestos.filter((o) => o.y >= Y - 5)) this.uno(c, p.A, t, p.i, p.x, p.y, K, W, salto(p.x, p.y));
    // the ball has its own party at the free end
    if (puestos.length === 5 && t > 1.1) { const [dx] = this.lado(2, W, K, w), u = ((t * 1.7) % 1), alto = Math.abs(Math.sin(u * Math.PI)) * 20 * K, piso2 = u < 0.07 || u > 0.94, r = 5 * K, x = cx + dx; sombra(c, x, Y, Math.round(r - alto * 0.06), 2, 0.4); balon(c, x, Y - r - alto + (piso2 ? 1 : 0), r, 1, t * 3, piso2 ? { ux: 0, uy: 1, sx: 0.74, sy: 1.24 } : {}); }
  }
  /** Whoever goes on the podium falls from the sky: `h`, `w`, the size of what is under them. */
  private sube(c: C, t: number, cx: number, Y: number, K: number, h: number, w: number): void {
    const v = this.v, copa = !!v.trofeo, col = this.col, s = t - T.llega, gloria = h < 20 ? GLORIA.filter((g) => g !== 'goal_jump_down') : GLORIA, alza = Y - h, cae = clamp01(s / 0.24 + 1), yy = lerp(-90, alza, cae * cae), golpe = s >= 0 && s < 0.12;
    if (s > -0.24) {
      if (copa) this.trofeo(c, t, s, cx, s < 0 ? yy : alza, K); else if (v.star) {
        const A = v.star, m = s < 0 ? cual(A, 'jump_fall_down', 'jump_down', 'idle_down') : golpe ? cual(A, 'land_down', 'idle_down') : cual(A, gloria[Math.floor((s - 0.12) / 2.4) % gloria.length], 'nk_banzai_down', 'celebrate_down');
        if (s >= 0) sombra(c, cx, alza - 1, 11 * K, 2, 0.4); pon(c, A, m, s < 0 || golpe ? 0 : pose(m, (s - 0.12) % 2.4), cx, s < 0 ? yy : alza, K, golpe ? 1.12 : 1, golpe ? 0.86 : 1);
      }
      if (s >= 0) { chispas(c, s, { n: 30, x: cx, y: alza, v: [80, 330], ang: [0.5, 1], g: 380, dur: 0.7, cols: [0xffffff, ORO[0], ORO[1], col.l], s: 4, semilla: 13 }); for (const l of [-1, 1]) chispas(c, s, { n: 9, x: cx + l * w * 0.4, y: Y + 1, v: [40, 130], ang: l < 0 ? [0.5, 0.6] : [0.9, 1], dur: 0.45, cols: [0xffffff, piso(v.kingdom)[2]], s: 6, semilla: 30 + l, f: 'bola' }); }
    }
  }
  /** The cup: it lands, and then it floats a little with a light that crosses it. */
  private trofeo(c: C, t: number, s: number, x: number, y: number, K: number): void {
    const im = this.copa; if (!lista(im)) return; const z = K - 1, w = im.width * z, h = im.height * z, g = s >= 0 && s < 0.1, yy = Math.round(y - h + (s > 0.4 ? -2 - Math.round(Math.sin(t * 2.6) * 2) : 0)), X = Math.round(x - w / 2);
    c.drawImage(im, X - (g ? 3 : 0), yy + (g ? 5 : 0), w + (g ? 6 : 0), h - (g ? 5 : 0));
    const u = ((s - 0.6) % 2.4) / 0.4; if (s > 0.6 && u < 1) { const q = brilla(im); q.getContext('2d')!.globalCompositeOperation = 'source-over'; const l = q.getContext('2d')!; l.clearRect(0, 0, q.width, q.height); l.fillStyle = 'rgba(255,255,255,.8)'; for (let j = 0; j < q.height; j++) l.fillRect(Math.round(lerp(-10, q.width + 14, u) - j * 0.35), j, 6, 1); l.globalCompositeOperation = 'destination-in'; l.drawImage(im, 0, 0); c.drawImage(q, X, yy, w, h); }
    for (let i = 0; i < 5; i++) { const a = (t * 0.9 + azar(i * 3)) % 1, px = x + (azar(i + Math.floor(t * 0.9 + azar(i * 3)) * 7) - 0.5) * (w + 34), py = yy + azar(i * 5 + Math.floor(t * 0.9 + azar(i * 3)) * 3) * h; if (a < 0.45) { const r = a < 0.12 || a > 0.33 ? 1 : 3; caja(c, '#ffffff', px - r, py, r * 2 + 1, 1); caja(c, '#ffffff', px, py - r, 1, r * 2 + 1); } }
  }
  /** After a defeat: all six in a row with their heads down, and one by one they look up. */
  private familia(c: C, t: number, cx: number, Y: number, K: number, W: number, salto: Salto): void {
    const v = this.v, todos = [...(v.star ? [v.star] : []), ...v.ours].slice(0, 6), paso = Math.min(26 * K, (W - 30) / Math.max(1, todos.length)), col = this.col;
    todos.forEach((A, i) => {
      const x = cx + (i - (todos.length - 1) / 2) * paso, viene = clamp01((t - 0.3 - i * 0.05) / 0.9), q = t - T.revancha - i * 0.11, y = Y + (i % 2 ? -4 : 0); let m = cual(A, 'sad_down', 'nk_sad_right', 'idle_down'), p = pose(m, t + i * 0.4), dy = 0, X = x, k = K;
      if (viene < 1) { m = cual(A, 'walk_right', 'idle_right'); p = pose(m, t + i * 0.2); X = lerp(x < cx ? -50 : W + 50, x, viene); k = x < cx ? K : -K; }
      else if (q >= 0 && q < 0.4) { m = cual(A, 'banzai_down', 'nk_banzai_down', 'celebrate_down'); p = 1 + (Math.floor(q * 12) % 3); dy = Math.sin((q / 0.4) * Math.PI) * Math.min(12 * K, salto(x, y)); }
      else if (q >= 0.4) { const o = (t * 0.45 + i * 0.29) % 1 < 0.3; m = o ? cual(A, 'banzai_down', 'bark_down', 'wag_down') : cual(A, 'ready_down', 'wag_down', 'idle_down'); p = pose(m, t + i * 0.2); }
      sombra(c, X, y, Math.round(12 * K - dy * 0.2), 2 * K, 0.4); pon(c, A, m, p, X, y - dy, k); if (q >= 0) chispas(c, q - 0.36, { n: 6, x, y, v: [30, 90], ang: [0.55, 0.95], dur: 0.3, cols: [0xffffff, col.l], s: 4, semilla: i, f: 'bola' });
    });
  }
  /** After a draw: some of each side, face to face, and they clap each other with the ball between them. */
  private empate(c: C, t: number, cx: number, Y: number, K: number, W: number): void {
    const v = this.v, uno = [...(v.star ? [v.star] : []), ...v.ours], A = [uno[0], uno[1], v.ours[v.ours.length - 1]].filter(Boolean), B = v.theirs.slice(0, 3), paso = Math.min(28 * K, (W / 2 - 34) / 3), r = 6 * K;
    for (const [s, g] of [A, B].entries()) g.forEach((a, i) => {
      const lado = s ? 1 : -1, x = cx + lado * (24 * K * 0.75 + i * paso), u = clamp01((t - 0.3 - i * 0.08) / 0.8), k = s ? -K : K, X = lerp(s ? W + 60 : -60, x, u), n = Math.floor((t + i * 0.7 + s) / 1.9) % 3, m = u < 1 ? cual(a, 'run_right', 'nk_gallop_right') : cual(a, ['clap_right', 'laugh_right', 'point_right'][n], 'clap_right', 'wag_right', 'idle_right');
      sombra(c, X, Y - (i % 2) * 4, 12 * K, 2 * K, 0.4); pon(c, a, m, pose(m, t + i * 0.3 + s * 0.5), X, Y - (i % 2) * 4, k);
    });
    const s = t - T.llega + 0.3; if (s > -0.3) { const u = s < 0 ? 0 : (s * 1.6) % 1, alto = s < 0 ? lerp(120, 0, entra(1 + s / 0.3)) : Math.abs(Math.sin(u * Math.PI)) * (s < 0.7 ? 16 : 9) * K, toca = s >= 0 && (u < 0.07 || u > 0.94); sombra(c, cx, Y, r - 1, 2, 0.4); balon(c, cx, Y - r - alto, r, 1, t * 1.5, toca ? { ux: 0, uy: 1, sx: 0.74, sy: 1.24 } : {}); }
  }
  /** Paper from two cannons and then a slow rain of it, and the fireworks of the last cup. */
  private papeles(c: C, t: number, W: number, H: number): void {
    const v = this.v, col = this.col; if (v.como === 'pierde' || v.gana === null) return; const papel = [col.l, col.c, 0xffffff, ORO[1]], s = t - T.llega;
    for (const [i, a] of [s, s - 0.5].entries()) for (const l of [0, 1]) chispas(c, a, { n: 34, x: l ? W + 4 : -4, y: H * 0.68, v: [280, 1000], ang: l ? [0.55, 0.7] : [0.8, 0.95], g: 300, dur: 1.9, cols: papel, f: 'papel', semilla: 41 + i * 5 + l });
    const q = t - 0.9; if (q > 0) for (let i = 0; i < (v.trofeo ? 54 : 36); i++) { const y = ((azar(i * 3) * (H + 40) + q * (40 + azar(i) * 38)) % (H + 40)) - 20; if (y < q * 170) caja(c, css(papel[i % 4]), azar(i * 7) * W + Math.sin(q * 2.6 + i) * 8, y, 2 + (i % 2), Math.floor(q * 7 + i) % 3 ? 3 : 1); }
    if (v.campeon && s > 0.3) for (let i = 0; i < 4; i++) { const n = Math.floor((s + i * 0.47) / 1.9), a = (s + i * 0.47) % 1.9, x = W * (0.08 + azar(n * 5 + i * 3) * 0.84), y = 16 + azar(n * 3 + i * 7) * 54; chispas(c, a, { n: 30, x, y, v: [50, 200], ang: [0, 1], g: 70, dur: 1.1, cols: [[0xffe45c, 0xffffff], [0xff5e8a, 0xffc0d8], [0x7be3ff, 0xffffff], [0xb6f06a, 0xffffff]][(n + i) % 4], s: 3, semilla: n * 9 + i, f: 'cruz' }); }
  }
}
let LUZ: HTMLCanvasElement | null = null;
const brilla = (im: HTMLImageElement): HTMLCanvasElement => { const o = LUZ ?? (LUZ = document.createElement('canvas')); if (o.width !== im.width || o.height !== im.height) { o.width = im.width; o.height = im.height; } return o; };
/** From top to bottom, between two slanted edges. */
function banda2(c: C, H: number, izq: (y: number) => number, der: (y: number) => number, col: number): void { c.fillStyle = css(col); for (let y = 0; y < H; y++) { const a = Math.round(izq(y)), b = Math.round(der(y)); if (b > a) c.fillRect(a, y, b - a, 1); } }
