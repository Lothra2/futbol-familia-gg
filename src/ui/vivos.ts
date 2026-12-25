import type Phaser from 'phaser';
import { asset } from '../asset';
import { FORMATIONS, MID, type FormationId } from '../core/field';
import { cuadros } from '../core/layout';
import { KINGDOMS, type Kingdom, type KingdomId } from '../data/kingdoms';
import { WORLDS } from '../view/worlds';
import { chicas, pintaBase, pintaBoton, pintaPalanca, type Estado } from './botones';
import { LADOS, ORO, TINTA, actor, azar, balon, caja, cara, chispas, clamp01, conGrano, css, cual, destello, entra, escribe, estallido, foto, granoDeGigante, lerp, lista, mezcla, mideUi, planta, poligono, pon, pose, poster, sale, silueta, sombra, trama, velo, type Actor, type C } from './lienzo';

/** The little living pictures inside the boxes of a screen: the postcards of the kingdoms, the board of the team, the portraits and the shelf of the
 *  Vitrina, what there is to practise. A screen says which goes where with `<i class="vivo" data-v="postal:dragon:sel"></i>`. Here each one gets a
 *  canvas with pixels as big as those of the scene behind, and they are painted with it (ui/escena.ts). What they show is a function of the time
 *  and of the seconds since what they say changed, so they go on without a jump when the screen is made again. */
interface Vivo { el: HTMLElement; cv: HTMLCanvasElement; c: C; W: number; H: number; a: string[]; /** Seconds since its state changed. */ d: number }
/** The colour of each of the family. */
export const SUYO: Record<string, number> = { sophie: 0x2f9e4a, alana: 0xd83a8c, papa: 0x2a5bd7, mama: 0x8a4fd0, juandi: 0xd99a00, thor: 0x1a8fb0 };
const REINO: Record<string, Kingdom> = Object.fromEntries(KINGDOMS.map((k) => [k.species, k]));
/** What of each landscape goes on its postcard, at half its size: the middle and the top row. */
const VISTA: Record<KingdomId, [number, number]> = { bosque: [262, 60], arrecife: [50, 44], nubes: [140, 52], volcan: [184, 32] };
/** The half of the pitch of the board, with room for the hair of whoever is at the back and for the name of whoever is in front. */
const ARRIBA = 38, ABAJO = 10;
/** Where the feet of the six go on a board of `W` x `H` px. Pure. */
export function puestos(form: FormationId, W: number, H: number): [number, number][] {
  return FORMATIONS[form].map((s) => [Math.round(15 + ((s.x - 16) / 404) * (W - 34)), s.y < MID - 30 ? ARRIBA : s.y > MID + 30 ? H - ABAJO : Math.round((ARRIBA + H - ABAJO) / 2)]);
}

/** A picture at half its size without mixing its colours. */
function aMitad(im: HTMLImageElement): HTMLCanvasElement {
  const w = im.naturalWidth, h = im.naturalHeight, W = w >> 1, H = h >> 1, a = document.createElement('canvas'), o = document.createElement('canvas'); a.width = w; a.height = h; o.width = W; o.height = H;
  const x = a.getContext('2d', { willReadFrequently: true })!; x.drawImage(im, 0, 0); const s = x.getImageData(0, 0, w, h).data, y = o.getContext('2d')!, r = y.createImageData(W, H), d = r.data;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const p = [0, 4, w * 4, w * 4 + 4].map((q) => (j * 2 * w + i * 2) * 4 + q), lejos = p.map((q) => p.reduce((n, z) => n + Math.abs(s[q] - s[z]) + Math.abs(s[q + 1] - s[z + 1]) + Math.abs(s[q + 2] - s[z + 2]), 0)), q = p[lejos.indexOf(Math.min(...lejos))]; d.set(s.subarray(q, q + 4), (j * W + i) * 4);
  }
  y.putImageData(r, 0, 0); return o;
}

export class Vivos {
  private lista: Vivo[] = []; private px = 0; private hist = new Map<string, [string, number]>(); private corre = new Map<string, { de: [number, number]; a: [number, number]; t0: number; dur: number }>();
  private vistas = new Map<string, HTMLCanvasElement>(); private suelos = new Map<string, HTMLCanvasElement>(); private fotos = new Map<string, HTMLImageElement>();
  constructor(private game: Phaser.Game) {}

  /** Finds the pictures of a screen that has just been made. */
  busca(el: HTMLElement): void {
    this.lista = [...el.querySelectorAll<HTMLElement>('[data-v]')].map((e) => { const cv = document.createElement('canvas'); e.prepend(cv); return { el: e, cv, c: cv.getContext('2d')!, W: 0, H: 0, a: e.dataset.v!.split(':'), d: 9 }; });
  }
  /** Looks at the size of their boxes: whole pixels of the scene, `px` css px each. */
  mide(px: number): void {
    this.px = px;
    for (const v of this.lista) {
      const r = v.el.getBoundingClientRect(), W = cuadros(r.width - 0.02 * px, px), H = cuadros(r.height - 0.02 * px, px);
      if (W !== v.W || H !== v.H) { v.W = v.cv.width = W; v.H = v.cv.height = H; v.c.imageSmoothingEnabled = false; }
      v.cv.style.width = `${W * px}px`; v.cv.style.height = `${H * px}px`;
      // the buttons of the board go where the feet are
      if (v.a[0] === 'tablero') puestos(v.a[1] as FormationId, W, H).forEach(([x, y], i) => { const s = v.el.parentElement?.querySelector<HTMLElement>(`.spot[data-slot="${i}"]`); if (s) { s.style.left = `${x * px}px`; s.style.top = `${y * px}px`; } });
    }
  }
  /** Paints them all, `t` seconds in the clock of the scene. */
  pinta(t: number): void {
    if (!this.px) return;
    for (const v of this.lista) {
      const r = v.cv.getBoundingClientRect(); if (r.bottom < -4 || r.top > window.innerHeight + 4 || !r.width) continue;
      const k = `${v.a[0]}:${v.a[1]}`, e = v.a.slice(2).join(':'), q = this.hist.get(k); if (!q) this.hist.set(k, [e, t - 9]); else if (q[0] !== e) this.hist.set(k, [e, t]);
      v.d = t - this.hist.get(k)![1]; this[v.a[0] as 'postal'](v, t);
    }
  }
  private quien(id: string): Actor | null { return actor(this.game, id); }
  private imagen(ruta: string): HTMLImageElement { let i = this.fotos.get(ruta); if (!i) { i = foto(asset(ruta)); this.fotos.set(ruta, i); } return i; }

  // ---------------------------------------------------------------- the kingdoms
  /** The landscape of a kingdom at half its size: of every four pixels, the one that is most like the others. No colour is mixed, so it stays as
   *  sharp as the big one. */
  private vista(k: Kingdom): HTMLCanvasElement | null {
    let o = this.vistas.get(k.id); if (o) return o; const im = this.imagen(`assets/stadium/bg_${k.id}.png`); if (!lista(im)) return null;
    o = aMitad(im); this.vistas.set(k.id, o); return o;
  }
  /** The place of a postcard: its landscape and, from row `hz`, its pitch. */
  private lugar(c: C, k: Kingdom, W: number, H: number, hz: number, t: number): void {
    const im = this.vista(k), [cx, y0] = VISTA[k.id], S = WORLDS[k.stadium]; caja(c, '#182260', 0, 0, W, H);
    if (im) { const x = Math.round(cx - W / 2 + Math.sin(t * 0.25) * 3), y = Math.max(0, Math.min(115 - hz, y0)); for (let q = -640; q <= 640; q += 640) c.drawImage(im, q - x, -y); }
    const n = 9, m = W / 2; for (let i = -n; i < n; i++) { const a = m + (i * W) / 7, b = m + ((i + 1) * W) / 7; poligono(c, [a, hz, b, hz, m + (b - m) * 1.9, H, m + (a - m) * 1.9, H], S.stripe[i & 1]); }
    caja(c, 'rgba(11,7,36,.35)', 0, hz, W, 1); caja(c, S.line, 0, hz + 1, W, 1);
  }
  /** `postal:<species>:<sel | >`: a rival to choose. `reino:<species>:<done | cur | lock>`: a match of the Cup. */
  private postal(v: Vivo, t: number): void {
    const { c, W, H, d } = v, [, sp, est] = v.a, k = REINO[sp], A = this.quien(`riv_${sp}_1`), hz = H - Math.max(12, Math.round(H * 0.24)), K = Math.max(1, Math.min(3, Math.floor(W / 30), Math.floor((H - 6) / 42))), y = H - 5, L = LADOS[k.id];
    this.lugar(c, k, W, H, hz, t); const sel = est === 'sel';
    if (sel) { estallido(c, W / 2, y - 20 * K, Math.max(W, H) * 0.62, 12, t * 0.3, css(L.l, 0.4), 0.7); }
    if (A) {
      const sa = sel && d < 0.42 ? Math.sin(clamp01(d / 0.42) * Math.PI) * 7 : 0, ciclo = (t * 0.5 + azar(k.id.length) * 3) % 3;
      const m = sel ? (d < 0.6 ? cual(A, 'celebrate_down') : ciclo < 1.2 ? cual(A, 'burla_down', 'guard_down') : cual(A, 'guard_down', 'idle_down')) : cual(A, 'idle_down');
      sombra(c, W / 2, y, 12 * K, 2 * K, 0.4); pon(c, A, m, pose(m, t + sp.length), W / 2, y - sa, K);
      if (sel) chispas(c, d, { n: 14, x: W / 2, y: y - 18 * K, v: [50, 150], ang: [0, 1], g: 160, dur: 0.6, cols: [0xffffff, L.l, 0xffe45c], s: 3, semilla: 4 });
    }
    if (!sel) { c.fillStyle = 'rgba(18,10,46,.34)'; c.fillRect(0, 0, W, H); }
    if (sel && d < 0.08) destello(c, d < 0.04 ? 0.75 : 0.5);
  }
  private reino(v: Vivo, t: number): void {
    const { c, W, H, d } = v, [, sp, est] = v.a, k = REINO[sp], A = this.quien(`riv_${sp}_1`), hz = H - Math.max(12, Math.round(H * 0.24)), y = H - (H < 50 ? 3 : 6), L = LADOS[k.id], hecho = est === 'done', ya = est === 'cur', K = Math.max(1, Math.min(3, Math.floor(W / (hecho ? 52 : 30)), Math.floor((H - 6) / 42)));
    this.lugar(c, k, W, H, hz, t); if (!A) return;
    if (ya) {
      estallido(c, W / 2, y - 20 * K, Math.max(W, H) * 0.56, 14, t * 0.3, css(L.l, 0.42), 0.7); const ciclo = (t * 0.45) % 3, m = ciclo < 1.2 ? cual(A, 'burla_down', 'guard_down') : ciclo < 2 ? cual(A, 'laugh_down', 'idle_down') : cual(A, 'guard_down', 'idle_down');
      // three of his team behind him
      if (W >= 74 * K) [2, 3, 4, 5].slice(0, W >= 124 * K ? 4 : 2).forEach((n, i) => { const B = this.quien(`riv_${sp}_${n}`), lado = i % 2 ? 1 : -1, X = W / 2 + lado * (22 + 21 * (i >> 1)) * K; if (B) { const q = cual(B, 'ready_down', 'idle_down'); sombra(c, X, y - 5, 11 * K, 2 * K, 0.35); pon(c, B, q, pose(q, t + n), X, y - 5, K); } });
      sombra(c, W / 2, y, 12 * K, 2 * K, 0.4); pon(c, A, m, pose(m, t), W / 2, y, K);
    } else if (hecho) {
      // his cup, and he who lost it
      const im = this.imagen(`assets/ui/trofeo_${k.id}.png`), m = cual(A, 'sad_down', 'idle_down'), x = W / 2 - 15 * K; estallido(c, x, y - 24 * K, 30 * K, 12, t * 0.4, css(0xffe45c, 0.5), 0.66);
      sombra(c, W / 2 + 18 * K, y, 11 * K, 2 * K, 0.4); pon(c, A, m, pose(m, t), W / 2 + 18 * K, y, K); if (lista(im)) { sombra(c, x, y, 12 * K, 2 * K, 0.4); planta(c, im, x, y + 1, false, K); this.brillos(c, x, y - 24 * K, 15 * K, 22 * K, t, 3); }
    } else {
      const m = cual(A, 'idle_down'); sombra(c, W / 2, y, 12 * K, 2 * K, 0.4); silueta(c, A, m, 0, W / 2, y, K, 0x1a1a4a); c.fillStyle = 'rgba(12,10,46,.62)'; c.fillRect(0, 0, W, H); velo(c, 0x0b0724, 0, W, 0, H, 0.4, 4); escribe(c, '?', { k: 2, bandas: [0x8f7fe0, 0x6a55b8, 0x4a3598], tinta: 1, sombra: 0, inclina: 0 }, W / 2, y - 24 * K);
    }
    if (d < 0.08) destello(c, d < 0.04 ? 0.75 : 0.5);
  }
  /** `rival:<species>`: the face of the captain of the other team, giant, on the colour of his kingdom. */
  private rival(v: Vivo, t: number): void {
    const { c, W, H } = v, [, sp] = v.a, k = REINO[sp], A = this.quien(`riv_${sp}_1`), L = LADOS[k.id], K = Math.max(2, Math.min(4, Math.floor(H / 26)));
    conGrano(granoDeGigante(K), () => poster(c, { col: L, x: 0, w: W, y0: 0, y1: H, cx: W / 2, cy: H * 0.5, r: Math.max(W, H) * 0.62, n: 12, giro: t * 0.35, fase: t * 22, dir: -1, ancho: 9, desde: H * 0.8 }));
    if (A) { const g = (['furia', 'risa', 'furia', 'grito'] as const)[Math.floor(t / 1.7) % 4], o = cara(A, g, 27); planta(c, o, W / 2 + 4 * K, H + 2 + (Math.floor(t * 5) % 2), true, K); }   // (they look to our left)
  }

  // ---------------------------------------------------------------- the team
  /** Half a pitch of a kingdom, seen from above. */
  private cancha(k: Kingdom, W: number, H: number): HTMLCanvasElement {
    const key = `${k.id}_${W}x${H}`; let o = this.suelos.get(key); if (o) return o; o = document.createElement('canvas'); o.width = W; o.height = H; const c = o.getContext('2d')!, S = WORLDS[k.stadium], w = 13;
    for (let x = 0; x < W; x += w) caja(c, S.stripe[(x / w) & 1], x, 0, w, H);
    for (let i = 0; i < (W * H) / 26; i++) caja(c, azar(i * 3) > 0.5 ? 'rgba(255,255,255,.14)' : 'rgba(0,0,0,.1)', azar(i) * W, azar(i * 7 + 2) * H, 1 + (i & 1), 1);
    const y0 = ARRIBA - 14, y1 = H - 4, ym = (y0 + y1) / 2, l = S.line; caja(c, l, 4, y0, W - 4, 1); caja(c, l, 4, y1, W - 4, 1); caja(c, l, 4, y0, 1, y1 - y0); caja(c, l, W - 9, y0, 1, y1 - y0);
    const ar = (y1 - y0) * 0.33; caja(c, l, 4, ym - ar, 24, 1); caja(c, l, 4, ym + ar, 24, 1); caja(c, l, 28, ym - ar, 1, ar * 2 + 1);
    for (let i = 0; i < 90; i++) { const a = (i / 90) * Math.PI * 2; caja(c, l, W - 9 + Math.cos(a) * 17, ym + Math.sin(a) * 14, 1, 1); }
    // the net of Thor and the stands at the back
    caja(c, 'rgba(255,255,255,.35)', 0, ym - 13, 4, 26); for (let y = -13; y < 13; y += 3) caja(c, 'rgba(255,255,255,.7)', 0, ym + y, 4, 1); caja(c, css(mezcla(0x241a44, parseInt(k.color.slice(1), 16), 0.3)), 0, 0, W, y0 - 8); trama(c, 0x0b0724, 0.3, 0, 0, W, y0 - 8);
    for (let i = 0; i < W / 5; i++) { const X = i * 5 + 1, Y = 3 + Math.floor(azar(i * 5) * 3), f = [0xf6c79a, 0xd99a66, 0xffd9b8, 0x9a5f3a][Math.floor(azar(i * 9) * 4)]; if (Y + 6 < y0 - 8) { caja(c, css([0xffd447, 0xe8423a, 0x2f6fe0, 0xffffff, 0x5ddb43][Math.floor(azar(i * 3 + 1) * 5)]), X, Y + 3, 4, 5); caja(c, css(f), X + 1, Y, 3, 3); } }
    caja(c, '#120a2e', 0, y0 - 9, W, 2); caja(c, l, 0, y0 - 10, W, 1);
    if (this.suelos.size > 7) this.suelos.delete(this.suelos.keys().next().value!); this.suelos.set(key, o); return o;
  }
  /** `tablero:<formation>:<the five, with dots>:<species>:<the slot that is waiting to change>`: they stand in their places and run when they get another. */
  private tablero(v: Vivo, t: number): void {
    const { c, W, H } = v, [, form, cinco, sp, sel] = v.a, ids = ['thor', ...cinco.split('.')], P = puestos(form as FormationId, W, H), donde = (q: { de: [number, number]; a: [number, number]; t0: number; dur: number }): [number, number] => { const u = clamp01((t - q.t0) / q.dur); return [lerp(q.de[0], q.a[0], u), lerp(q.de[1], q.a[1], u)]; };
    c.drawImage(this.cancha(REINO[sp] ?? KINGDOMS[0], W, H), 0, 0);
    const pone = ids.map((id, i) => {
      const [x, y] = P[i]; let q = this.corre.get(id);
      if (!q) { q = { de: [x, y], a: [x, y], t0: t - 9, dur: 0.1 }; this.corre.set(id, q); }
      else if (q.a[0] !== x || q.a[1] !== y) { const de = donde(q); q = { de, a: [x, y], t0: t, dur: 0.22 + Math.hypot(x - de[0], y - de[1]) / 190 }; this.corre.set(id, q); }
      return { id, i, q, p: donde(q) };
    }).sort((a, b) => a.p[1] - b.p[1]);
    const espera = Number(sel ?? -1);
    for (const { id, i, q, p: [x, y] } of pone) {
      const A = this.quien(id); if (!A) continue; const u = (t - q.t0) / q.dur, el = i === espera && espera >= 0;
      if (u < 1) {
        const dx = q.a[0] - q.de[0], dy = q.a[1] - q.de[1], de = Math.abs(dx) * 1.2 > Math.abs(dy), m = de ? cual(A, 'run_right', 'nk_gallop_right') : cual(A, dy > 0 ? 'run_down' : 'run_up'); sombra(c, x, y, 9, 2); pon(c, A, m, pose(m, t), x, y, de && dx < 0 ? -1 : 1);
        for (let j = 0; j < 3; j++) { const w = (t * 7 + j * 0.33) % 1; caja(c, css(0xffffff, 0.7 * (1 - w)), x - Math.sign(dx) * (6 + w * 12), y - 1 - w * 3, 2, 2); }
        continue;
      }
      const tras = t - q.t0 - q.dur, sa = el ? Math.abs(Math.sin(t * 6)) * 5 : 0, m = tras < 0.12 ? cual(A, 'land_down', 'idle_down') : el ? cual(A, 'ready_down', 'wag_down') : id === 'thor' ? cual(A, 'wag_down', 'idle_down') : cual(A, 'idle_down');
      sombra(c, x, y, 9, 2); if (el) aro(c, x, y, 13, 4, Math.floor(t * 6) % 2 ? '#ffffff' : '#ffd447');
      pon(c, A, m, tras < 0.12 ? 0 : pose(m, t + i * 1.7), x, y - sa, 1); if (tras < 0.3) chispas(c, tras, { n: 6, x, y, v: [18, 50], ang: [0.5, 1], dur: 0.3, cols: [0xffffff, 0xd8e8c8], s: 3, semilla: i, f: 'bola' });
      if (el) { const Y = y - 45 - sa - (Math.floor(t * 4) % 2) * 2; poligono(c, [x - 6, Y - 6, x + 6, Y - 6, x, Y + 2], '#1a1230'); poligono(c, [x - 4, Y - 5, x + 4, Y - 5, x, Y], '#ffd447'); }
    }
  }

  // ---------------------------------------------------------------- the Vitrina
  /** `ficha:<who>:<outfit>:<level>`: a portrait. He shows off when he changes. */
  private ficha(v: Vivo, t: number): void {
    const { c, W, H, d } = v, [, id, traje, nivel] = v.a, col = SUYO[id] ?? 0x2a5bd7, A = actor(this.game, id, traje), K = Math.max(1, Math.min(4, Math.floor(W / 28), Math.floor((H - 5) / 39))), y = H - 4, x = W / 2;
    caja(c, css(mezcla(col, 0x0b0724, 0.35)), 0, 0, W, H); estallido(c, x, y - 19 * K, Math.hypot(W, H) * 0.55, 14, t * 0.2 + id.length, css(mezcla(col, 0xffffff, 0.25)), 0.72); velo(c, 0x0b0724, 0, W, H * 0.7, H, 0.5, 4);
    if (!A) return; const ronda = (t * 0.4 + id.length * 1.3) % 5, m = d < 1.4 ? cual(A, 'celebrate_down', 'nk_banzai_down') : ronda < 0.9 ? cual(A, 'dance_down', 'wag_down') : ronda < 1.4 ? cual(A, 'laugh_down', 'wag_down') : cual(A, 'idle_down'), sa = d < 0.4 ? Math.sin((d / 0.4) * Math.PI) * 6 * K : 0;
    sombra(c, x, y, 11 * K, 1 + K, 0.4); pon(c, A, m, pose(m, t + id.length), x, y - sa, K); if (d < 0.7) chispas(c, d, { n: 18, x, y: y - 18 * K, v: [40, 130], ang: [0, 1], g: 120, dur: 0.7, cols: [0xffffff, 0xffe45c, mezcla(col, 0xffffff, 0.5)], s: 3, semilla: 9, f: 'cruz' });
    if (Number(nivel) >= 3) this.brillos(c, x, y - 18 * K, 14 * K, 20 * K, t, 2);
  }
  /** Little crosses of light on something that shines. */
  private brillos(c: C, x: number, y: number, rx: number, ry: number, t: number, n: number): void {
    for (let i = 0; i < n; i++) { const w = t * 0.9 + i / n, q = Math.floor(w), u = w - q; if (u > 0.4) continue; const X = Math.round(x + (azar(q * 3 + i) * 2 - 1) * rx), Y = Math.round(y + (azar(q * 7 + i * 2) * 2 - 1) * ry), r = u < 0.1 || u > 0.3 ? 1 : 2; caja(c, '#ffffff', X - r, Y, r * 2 + 1, 1); caja(c, '#ffffff', X, Y - r, 1, r * 2 + 1); }
  }
  /** `estante:<the kingdoms already won, with dots>:<how many big cups>`: the shelf. What is not won yet is a shadow on the wall. */
  private estante(v: Vivo, t: number): void {
    const { c, W, H } = v, [, gana, copas] = v.a, tiene = new Set(gana.split('.')), una = W >= 168, tabla = (y: number): void => { caja(c, '#1a1230', 0, y, W, 7); caja(c, '#c8843a', 0, y + 1, W, 4); caja(c, '#ffc870', 0, y + 1, W, 1); caja(c, '#7a4218', 0, y + 4, W, 1); for (let i = 0; i < W / 23; i++) caja(c, '#a4642a', i * 23 + azar(i) * 9, y + 2, 8, 1); };
    caja(c, '#2a1a5c', 0, 0, W, H); for (let i = -1; i < W / 16 + 1; i++) poligono(c, [i * 16, 0, i * 16 + 8, 0, i * 16 + 8 - H * 0.3, H, i * 16 - H * 0.3, H], 'rgba(90,58,176,.35)');
    const uno = (ruta: string, x: number, y: number, si: boolean, w: number, h: number): void => {
      const im = this.imagen(ruta); if (!lista(im)) return; const X = Math.round(x - im.naturalWidth / 2), Y = y - im.naturalHeight;
      if (si) { estallido(c, x, y - h / 2, Math.max(w, h) * 0.72, 12, t * 0.25 + x, 'rgba(255,228,92,.3)', 0.68); c.drawImage(im, X, Y); this.brillos(c, x, y - h / 2, w / 2, h / 2, t + x, 3); } else c.drawImage(this.sombraDe(ruta, im), X, Y);
    };
    const y1 = una ? H - 7 : Math.round(H / 2) - 1, ks = KINGDOMS.map((k) => k.id);
    if (!una) { tabla(y1); uno('assets/ui/trofeo_copa.png', W / 2, y1 + 1, Number(copas) > 0, 38, 58); }
    tabla(H - 7); const paso = una ? W / 5 : W / 4; ks.forEach((k, i) => uno(`assets/ui/trofeo_${k}.png`, una ? paso * ((i < 2 ? i : i + 1) + 0.5) : paso * (i + 0.5), H - 6, tiene.has(k), 30, 46)); if (una) uno('assets/ui/trofeo_copa.png', W / 2, H - 6, Number(copas) > 0, 38, 58);
    // the lamp over the big one
    c.fillStyle = 'rgba(255,240,170,.10)'; poligono(c, [W / 2 - 9, 0, W / 2 + 9, 0, W / 2 + 34, y1, W / 2 - 34, y1], 'rgba(255,240,170,.12)'); caja(c, '#ffe9a0', W / 2 - 8, 0, 16, 2);
  }
  private oscuras = new Map<string, HTMLCanvasElement>();
  /** The place of a cup that is still to be won. */
  private sombraDe(k: string, im: HTMLImageElement): HTMLCanvasElement {
    let o = this.oscuras.get(k); if (o) return o; o = document.createElement('canvas'); o.width = im.naturalWidth; o.height = im.naturalHeight; const x = o.getContext('2d')!; x.drawImage(im, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#140c38'; x.fillRect(0, 0, o.width, o.height);
    x.globalCompositeOperation = 'source-over'; escribe(x, '?', { k: 1, bandas: [0x6a55b8, 0x5a45a8, 0x4a3598], tinta: 0, sombra: 0, inclina: 0 }, o.width / 2, o.height * 0.36); this.oscuras.set(k, o); return o;
  }

  // ---------------------------------------------------------------- the practice and the challenges
  /** `reto:todo:<sel | >`: two of the family pass the ball and Thor goes after it. */
  private reto(v: Vivo, t: number): void {
    const { c, W, H, d } = v, [, que, est] = v.a, sel = est === 'sel'; if (que === 'penal') this.penal(c, W, H, t); else this.rondo(c, W, H, t);
    if (!sel) { c.fillStyle = 'rgba(18,10,46,.42)'; c.fillRect(0, 0, W, H); } else if (d < 0.08) destello(c, d < 0.04 ? 0.75 : 0.5);
  }
  private rondo(c: C, W: number, H: number, t: number): void {
    const hz = Math.round(H * 0.42), K = Math.max(1, Math.min(2, Math.floor((H - 8) / 44))), y = H - 7, S = this.quien('sophie'), B = this.quien('alana'), T = this.quien('thor'), x0 = 16 * K, x1 = W - 16 * K, u = t * 0.7, n = Math.floor(u), w = u - n, ida = n % 2 === 0; this.lugar(c, KINGDOMS[0], W, H, hz, t);
    // cones
    for (let i = 0; i < 4; i++) { const X = W * (0.24 + i * 0.175), Y = hz + 8; caja(c, 'rgba(0,0,0,.25)', X - 4, Y, 9, 1); poligono(c, [X, Y - 8, X + 4, Y, X - 4, Y], '#ff7a1e'); caja(c, '#ffffff', X - 2, Y - 4, 4, 1); }
    const X = lerp(ida ? x0 + 9 * K : x1 - 9 * K, ida ? x1 - 9 * K : x0 + 9 * K, w), alto = Math.sin(w * Math.PI) * (H * 0.3) * (n % 3 === 2 ? 1 : 0.25), quien = [[S, x0, 1, ida], [B, x1, -1, !ida]] as const;
    for (const [A, x, lado, tira] of quien) if (A) { const m = tira ? (w < 0.32 ? cual(A, 'pass_right') : cual(A, 'ready_right', 'idle_right')) : w > 0.86 ? cual(A, 'trap_right', 'idle_right') : cual(A, 'ready_right', 'idle_right'), p = tira && w < 0.32 ? Math.min(m.frames - 1, 2 + Math.floor(w * 18)) : w > 0.86 && !tira ? Math.min(m.frames - 1, Math.floor((w - 0.86) * 28)) : pose(m, t); sombra(c, x, y, 11 * K, 2); pon(c, A, m, p, x, y, lado * K); }
    if (T) { const tx = lerp(W * 0.32, W * 0.68, ida ? w : 1 - w), m = cual(T, 'nk_gallop_right', 'run_right'), sa = n % 3 === 2 && w > 0.35 && w < 0.65 ? Math.sin(((w - 0.35) / 0.3) * Math.PI) * 9 : 0; sombra(c, tx, y - 4, 10 * K, 2); pon(c, T, m, pose(m, t), tx, y - 4 - sa, ida ? K : -K); }
    sombra(c, X, y, 4, 1); balon(c, X, y - 5 - alto, 4 + K, 1, X * 0.18);
  }
  private penal(c: C, W: number, H: number, t: number): void {
    const hz = Math.round(H * 0.4), DUR = 3.2, n = Math.floor(t / DUR), w = t - n * DUR, T = this.quien('thor'), A = this.quien(['papa', 'juandi', 'mama', 'alana', 'sophie'][n % 5]), lado = azar(n * 3.7) < 0.5 ? -1 : 1, para = azar(n * 5.1) < 0.55, cx = W / 2, a = Math.min(W * 0.36, 46), y0 = hz + 7, K = Math.max(1, Math.min(2, Math.floor((H - 8) / 44)));
    this.lugar(c, KINGDOMS[0], W, H, hz, t);
    // the goal
    const top = Math.max(3, y0 - 34); c.fillStyle = 'rgba(255,255,255,.28)'; for (let x = -a; x <= a; x += 5) c.fillRect(Math.round(cx + x), top, 1, y0 - top); for (let y = top; y < y0; y += 5) c.fillRect(Math.round(cx - a), y, Math.round(a * 2), 1);
    caja(c, '#1a1230', cx - a - 3, top - 3, a * 2 + 6, 5); caja(c, '#ffffff', cx - a - 2, top - 2, a * 2 + 4, 3); for (const s of [-1, 1]) { caja(c, '#1a1230', cx + s * a - 2, top - 2, 5, y0 - top + 3); caja(c, '#ffffff', cx + s * a - 1, top - 1, 3, y0 - top + 1); }
    const g = 1.75, vu = clamp01((w - g) / 0.32), bx = lerp(cx, cx + lado * a * 0.66, vu), by = lerp(H - 8, y0 - 14, sale(vu)) - Math.sin(vu * Math.PI) * 5, tl = clamp01((w - g - 0.05) / 0.3);
    if (T) { const tx = w < g ? cx + Math.sin(t * 3.4) * a * 0.3 : lerp(cx, cx + (para ? lado : -lado) * a * 0.5, sale(tl)), m = w < g ? cual(T, 'nk_guard_down', 'idle_down') : w < g + 0.75 ? cual(T, 'nk_dive_right', 'jump_right') : para ? cual(T, 'nk_banzai_down', 'wag_down') : cual(T, 'idle_down'), p = w >= g && w < g + 0.75 ? Math.min(m.frames - 1, Math.floor((w - g) * 14)) : pose(m, t); sombra(c, tx, y0 + 1, 10, 2); pon(c, T, m, p, tx, y0 + 1, w >= g && w < g + 0.75 ? (para ? lado : -lado) : 1); }
    if (vu < 1 || !para) { const q = vu >= 1 ? Math.min(1, (w - g - 0.32) * 3) : 0; balon(c, bx, lerp(by, y0 - 3, entra(q)), Math.round(lerp(4 + 2 * K, 4, vu)), 1, w > g ? w * 16 : 0); }
    if (A) { const m = w < g - 0.24 ? cual(A, 'ready_up', 'idle_up') : w < g + 0.3 ? cual(A, 'shot_up') : para ? cual(A, 'idle_up') : cual(A, 'celebrate_up', 'idle_up'), p = w >= g - 0.24 && w < g + 0.3 ? Math.min(m.frames - 1, Math.floor((w - g + 0.24) * 18)) : pose(m, t), x = cx - 13 * K; sombra(c, x, H - 2, 11 * K, 2); pon(c, A, m, p, x, H - 2, K); }
    if (w > g + 0.34 && w < g + 1) escribe(c, para ? '¡PARÓ!' : '¡GOL!', { k: 1, bandas: para ? [0xffffff, 0x9fd0ff, 0x4cc9e8] : ORO, tinta: 2, sombra: 1, inclina: 0.2 }, cx, Math.max(9, hz * 0.4), 0, w < g + 0.4 ? 1.6 : 1);
  }
  // ---------------------------------------------------------------- the windows over a match
  /** `siesta:<kingdom>`: the pause. Thor sleeps by the ball. */
  private siesta(v: Vivo, t: number): void {
    const { c, W, H } = v, k = KINGDOMS.find((q) => q.stadium === v.a[1]) ?? KINGDOMS[0], T = this.quien('thor'), hz = Math.round(H * 0.56), K = Math.max(1, Math.min(4, Math.floor((H - 38) / 28), Math.floor(W / 62))), y = H - 5 * K, x = W * 0.4;   // (62: he, the ball and the last Z, side by side)
    this.lugar(c, k, W, H, hz, t * 0.4); c.fillStyle = 'rgba(20,12,60,.38)'; c.fillRect(0, 0, W, H); velo(c, 0x0b0724, 0, W, H * 0.4, 0, 0.6, 5);
    for (let i = 0; i < 9; i++) { const u = Math.sin(t * (0.8 + azar(i)) + i * 2) > 0.4; caja(c, u ? '#fff6b8' : '#b0a0e8', azar(i * 3) * W, azar(i * 7) * hz * 0.45, 1, 1); }
    sombra(c, W * 0.8, y - K, 6 * K, K, 0.4); balon(c, W * 0.8, y - 6 * K, 6, K, 0.6);
    if (T) { const m = cual(T, 'sleep_right', 'lie_right', 'lie_down'); sombra(c, x, y, 15 * K, 2 * K, 0.4); pon(c, T, m, Math.floor(t * 1.6) % m.frames, x, y, K); }
    // (they go up and away to the right, without getting behind the word that is over the picture)
    const z0 = y - 17 * K, sube = Math.max(4, Math.min(H * 0.42, z0 - H * 0.42 - 10)), va = Math.max(16 * K, W * 0.92 - (x + 15 * K));
    for (let i = 0; i < 3; i++) { const u = (t * 0.3 + i / 3) % 1; if (u > 0.92) continue; escribe(c, 'Z', { k: u > 0.4 ? 2 : 1, bandas: [0xffffff, 0xdbe6ff, 0x9fc8ff], tinta: 1, sombra: 0, inclina: 0.2 }, x + 15 * K + u * va, z0 - u * sube + Math.sin(u * 9 + i) * 2, 0); }
  }
  /** `fiesta:<who>`: the whole family with Thor in the middle, and confetti. */
  private fiesta(v: Vivo, t: number): void {
    const { c, W, H } = v, ids = ['mama', 'sophie', 'thor', 'alana', 'juandi', 'papa'], hz = Math.round(H * 0.5), K = Math.max(1, Math.min(2, Math.floor((H - 40) / 46))), n = Math.max(3, Math.min(6, Math.floor(W / (27 * K)))), quienes = n >= 6 ? ['papa', 'mama', 'sophie', 'thor', 'alana', 'juandi'] : ids.slice(0, n), paso = Math.min(34 * K, W / n);
    this.lugar(c, KINGDOMS[0], W, H, hz, t); estallido(c, W / 2, H * 0.5, Math.hypot(W, H) * 0.6, 16, t * 0.25, 'rgba(255,240,150,.34)', 0.7);
    quienes.forEach((id, i) => { const A = this.quien(id); if (!A) return; const m = i % 2 ? cual(A, 'banzai_down', 'nk_banzai_down') : cual(A, 'celebrate_down', 'nk_banzai_down'), x = W / 2 + (i - (n - 1) / 2) * paso, sa = Math.abs(Math.sin(t * 5 + i * 0.7)) * 4 * K, y = H - 4; sombra(c, x, y, 11 * K, 2 * K, 0.4 - sa * 0.01); pon(c, A, m, pose(m, t + i * 0.13), x, y - sa, K); });
    chispas(c, t % 2.2, { n: 40, x: W / 2, y: -6, v: [20, 150], ang: [0.02, 0.48], g: 60, dur: 2.2, cols: [0xffe45c, 0xff5e8a, 0x5ddb43, 0x4cc9e8, 0xffffff], s: 3, semilla: Math.floor(t / 2.2), f: 'papel' });
  }
  /** `paso:<move | shoot | pass | jump | super | special | lances>`: how each thing of the first match looks when somebody does it. */
  private hojas = new Map<string, HTMLCanvasElement>();
  /** A painted button, kept. */
  private hoja(key: string, f: () => { M: number; d: Uint8ClampedArray<ArrayBuffer> }): HTMLCanvasElement {
    let o = this.hojas.get(key); if (!o) { const { M, d } = f(); o = document.createElement('canvas'); o.width = o.height = M; o.getContext('2d')!.putImageData(new ImageData(d, M, M), 0, 0); this.hojas.set(key, o); } return o;
  }
  /** `tactil:<full | easy>:<focus>`: a phone held sideways, with the buttons of the match on it and somebody who does what each one says. Without a focus
   *  they take turns. In a box that is too narrow it sticks out at the side where nothing happens. */
  private tactil(v: Vivo, t: number): void {
    const { c, W, H, a: [, modo, foco] } = v, facil = modo === 'easy', ph = foco ? 104 : Math.min(H, 114), pw = Math.max(Math.min(W, Math.round(ph * 2.1)), 206), x0 = pw <= W ? (W - pw) >> 1 : foco === 'move' ? 4 : W - pw - 4, y0 = foco ? H - ph - (foco === 'special' ? -10 : 3) : (H - ph) >> 1, S = WORLDS.bosque;
    // what is being pressed, and since when
    const TURNO: string[] = facil ? ['move', 'shoot', 'special'] : ['move', 'shoot', 'pass', 'jump', 'sprint', 'special'], D = 1.7, w = t % D, que = foco || TURNO[Math.floor(t / D) % TURNO.length], baja = que === 'move' || que === 'sprint' ? w < D - 0.25 : w > 0.18 && w < 0.52, u = clamp01((w - 0.24) / 0.7);
    // the phone: its ink, the bright edge and the glass, with round corners
    const placa = (m: number, r: number, col: string): void => { c.fillStyle = col; const h = ph - 2 * m; for (let j = 0; j < h; j++) { const q = Math.min(j, h - 1 - j), s = q < r ? r - Math.floor(Math.sqrt(r * r - (r - q - 0.5) ** 2)) : 0; c.fillRect(x0 + m + s, y0 + m + j, pw - 2 * (m + s), 1); } };
    if (foco) { caja(c, '#0f1747', 0, 0, W, H); trama(c, 0x1d2a6e, 0.5, 0, 0, W, H); } else c.clearRect(0, 0, W, H);
    placa(0, 9, css(TINTA)); placa(2, 7, '#ffffff'); placa(3, 6, '#a9b6dc'); placa(4, 5, css(TINTA));
    const sx = x0 + 9, sy = y0 + 8, sw = pw - 18, sh = ph - 16, dx = sx + sw, by = sy + sh; c.save(); c.beginPath(); c.rect(sx, sy, sw, sh); c.clip();
    const fw = Math.ceil(sw / 8); for (let i = 0; i < 8; i++) caja(c, S.stripe[i & 1], sx + i * fw, sy, fw, sh);
    for (let i = 0; i < 90; i++) caja(c, i & 1 ? 'rgba(255,255,255,.14)' : 'rgba(10,40,20,.18)', sx + Math.floor(azar(i) * sw), sy + Math.floor(azar(i + 200) * sh), i % 3 ? 1 : 2, 1);
    const mx = sx + (sw >> 1); caja(c, S.line, mx, sy, 1, sh); aro(c, mx, sy + (sh >> 1), 21, 17, S.line);
    // (the score and the two bars of the powers, as in the match)
    caja(c, '#ffffff', mx - 13, sy + 3, 27, 11); caja(c, '#000000', mx - 12, sy + 4, 25, 9); c.fillStyle = '#ffffff'; for (const [a, b] of chicas('2:1')) c.fillRect(mx - 3 + a, sy + 6 + b, 1, 1); caja(c, '#5ddb43', mx - 10, sy + 6, 4, 5); caja(c, '#ff8a2a', mx + 8, sy + 6, 3, 5);
    for (const [x, u2, col] of [[sx + 6, 1, '#ffd447'], [dx - 46, 0.4, '#ffd447']] as const) { if (foco && x > mx) continue; caja(c, '#ffffff', x, sy + 4, 40, 7); caja(c, '#000000', x + 1, sy + 5, 38, 5); caja(c, col, x + 1, sy + 5, 38 * u2, 5); }
    // whoever obeys, with the ball
    const A = this.quien('juandi'), X = sx + 78, Y = by - 5 - Math.max(0, Math.round((sh - 72) / 3)), corre = que === 'move' || que === 'sprint', ang = t * 2.4, ida = que === 'move' && Math.cos(ang) < 0 ? -1 : 1, alto = que === 'jump' ? Math.sin(u * Math.PI) * 17 : 0;
    if (A && !foco) {
      const patea = que === 'shoot' || que === 'pass' || que === 'special', va = patea ? clamp01((w - 0.5) / (que === 'pass' ? 0.7 : 0.4)) : 0, m = corre && baja ? cual(A, 'run_right') : que === 'jump' && u > 0 && u < 1 ? cual(A, u < 0.5 ? 'jump_rise_right' : 'jump_fall_right', 'jump_right') : patea && w > 0.18 && w < 0.95 ? cual(A, que === 'pass' ? 'pass_right' : que === 'special' ? 'power_right' : 'shot_hard_right', 'shot_right') : cual(A, 'ready_right', 'idle_right', 'idle_down');
      const bx = va > 0 ? lerp(X + 13, dx + 30, va) : X + 13 * ida + (corre && baja ? Math.round(Math.sin(t * 11) * 2) : 0), bz = que === 'pass' ? 0 : va * 13 + alto * 0.8;
      if (que === 'sprint' && baja) for (let i = 0; i < 5; i++) caja(c, css(0xffffff, 0.75), X - 18 - Math.floor(((t * 3.4 + azar(i)) % 1) * 22), Y - 4 - i * 7, 6 + (i % 3) * 3, 1);
      sombra(c, bx, Y, 4, 1, 0.35); sombra(c, X, Y, Math.max(6, 11 - alto * 0.2), 2, 0.4);
      if (que === 'special' && va > 0 && va < 1) for (let i = 0; i < 9; i++) caja(c, css([0xfff3b0, 0xffd447, 0xff8a2a][i % 3]), bx - 4 - i * 4, Y - 7 - bz + Math.round(Math.sin(t * 40 + i) * 3), 5 - (i >> 1), 5 - (i >> 1));
      const detras = ida < 0; if (detras) balon(c, bx, Y - 5 - bz, 5, 1, t * 7 * ida);
      pon(c, A, m, patea && w > 0.18 && w < 0.95 ? Math.min(m.frames - 1, Math.floor((w - 0.18) * 9)) : pose(m, t), X, Y - alto, ida); if (!detras) balon(c, bx, Y - 5 - bz, 5, 1, corre ? t * 7 : va * 9);
    }
    // the stick, and each button where the thumb has it
    const real = (b: Estado['b'], N: number, der: number, pie: number, nombre: string): void => {
      const suyo = que === (b === 'kick' ? 'shoot' : b), e: Estado = { b, nombre, look: suyo || !foco ? 'normal' : 'suave', tono: 0xffd447, held: suyo && baja, lleno: b === 'special' ? 1 : 0, listo: b === 'special', pide: suyo && !baja, ya: false, fase: Math.floor(t * 4) & 1 ? 1 : 0 };
      const o = this.hoja(`${N}${Object.values(e).join()}`, () => pintaBoton(N, e)); c.drawImage(o, dx - der - (o.width >> 1), by - pie - (o.height >> 1));
    };
    const mira = que === 'move', bx = sx + 31, bj = by - 31, o = this.hoja(`base${mira}`, () => pintaBase(50, !mira && !!foco)), k = this.hoja('palanca', () => pintaPalanca(24, 0xffd447)), r = mira && baja ? 13 : 0;
    c.drawImage(o, bx - 25, bj - 25); c.drawImage(k, bx - 12 + Math.round(Math.cos(ang) * r), bj - 12 + Math.round(Math.sin(ang) * r * 0.7));
    if (facil) { real('special', 32, 24, 62, 'Especial'); real('kick', 42, 27, 24, '¡Patea!'); } else { real('sprint', 28, 56, 51, 'Correr'); real('special', 32, 21, 58, 'Especial'); real('jump', 28, 90, 17, 'Salto'); real('pass', 30, 57, 18, 'Pase'); real('shoot', 36, 21, 21, 'Tiro'); }
    c.restore();
  }
  private paso(v: Vivo, t: number): void {
    const { c, W, H } = v, que = v.a[1], hz = Math.round(H * 0.44), K = Math.max(1, Math.min(3, Math.floor(H / 62), Math.floor(W / 80))) as 1 | 2 | 3, y = H - 8 * K, S = this.quien('sophie'), B = this.quien('alana'); this.lugar(c, KINGDOMS[0], W, H, hz, t); if (!S || !B) return;
    const pinta = (A: Actor, anim: string[], p: number | null, x: number, dy = 0, lado = 1): void => { const m = cual(A, ...anim); sombra(c, x, y, Math.max(5, (11 - dy * 0.12) * K), 2 * K, 0.4); pon(c, A, m, p === null ? pose(m, t) : Math.max(0, Math.min(m.frames - 1, Math.floor(p))), x, y - dy, lado * K); };
    const bola = (x: number, alto: number, giro: number): void => { sombra(c, x, y, 4 * K, K, 0.35); balon(c, x, y - 5 * K - alto, 5, K, giro); };
    if (que === 'move') {
      const D = 3.2, w = t % D, ida = w < D / 2, u = (w % (D / 2)) / (D / 2), x = lerp(W * 0.18, W * 0.82, ida ? u : 1 - u); pinta(S, ['run_right'], null, x, 0, ida ? 1 : -1);
      for (let i = 0; i < 4; i++) { const q = (t * 5 + i * 0.25) % 1; caja(c, css(0xffffff, 0.7 * (1 - q)), x - (ida ? 1 : -1) * (9 + q * 18) * K, y - (1 + q * 4) * K, 2 * K, 2 * K); } return;
    }
    if (que === 'pass') {
      const D = 1.1, n = Math.floor(t / D), u = (t % D) / D, ida = n % 2 === 0, x0 = W * 0.2, x1 = W * 0.8, b = clamp01((u - 0.3) / 0.6);
      pinta(S, ida && u < 0.62 ? ['pass_right'] : ['trap_right', 'idle_right'], ida && u < 0.62 ? 1 + u * 12 : !ida && u > 0.8 ? (u - 0.8) * 20 : 0, x0); pinta(B, !ida && u < 0.62 ? ['pass_right'] : ['trap_right', 'idle_right'], !ida && u < 0.62 ? 1 + u * 12 : ida && u > 0.8 ? (u - 0.8) * 20 : 0, x1, 0, -1);
      const X = lerp(ida ? x0 + 11 * K : x1 - 11 * K, ida ? x1 - 11 * K : x0 + 11 * K, b); bola(X, 0, X * 0.16); return;
    }
    if (que === 'jump') {
      const D = 2.1, w = t % D, u = tramoDe(w, 0.45, 1.25), R = this.quien('riv_tiburon_2') ?? B, x = lerp(W * 1.1, -W * 0.2, tramoDe(w, 0.1, 1.5)), alto = Math.sin(u * Math.PI) * 26 * K; pinta(R, ['slide_right'], 2 + Math.min(4, w * 5), x, 0, -1);
      for (let i = 0; i < 4; i++) caja(c, css(0xffffff, 0.6), x + (12 + i * 7) * K, y - ((i * 3) % 5) * K, 5 * K, K);
      pinta(S, u <= 0 ? ['ready_right'] : u < 0.45 ? ['jump_rise_right', 'jump_right'] : u < 1 ? ['jump_fall_right', 'jump_right'] : w < 1.36 ? ['land_right'] : ['laugh_down'], u <= 0 || w >= 1.36 ? null : 1, W * 0.42, alto); return;
    }
    if (que === 'lances') {
      // a blow that is seen coming and jumped, and a power that is sent back when the ring closes
      const R = this.quien('riv_tiburon_2') ?? B, D = 5.4, w = t % D, x0 = W * 0.36, letrero = (txt: string, desde: number, X: number): void => { if (w > desde && w < desde + 1.15) escribe(c, txt, { k: K, bandas: ORO, tinta: 2, sombra: 1, inclina: 0.2 }, X, Math.max(12 * K, y - 58 * K), 0, w < desde + 0.07 ? 1.6 : 1); };
      if (w < 2.7) {
        const sa = tramoDe(w, 1.0, 1.62), u = tramoDe(w, 0.1, 1.05), va = tramoDe(w, 1.05, 1.7), x = w < 1.05 ? lerp(W * 1.08, x0 + 22 * K, u) : lerp(x0 + 22 * K, x0 - 34 * K, sale(va)), alto = Math.sin(sa * Math.PI) * 27 * K;
        pinta(R, w < 0.86 ? ['amago_right', 'run_right'] : w < 1.05 ? ['amago_ya_right', 'punch_right'] : va < 1 ? ['bruces_right', 'slip_right'] : ['boca_abajo_right', 'lie_right'], w < 1.05 ? null : va < 1 ? va * 6 : 0, x, 0, -1);
        if (w > 0.3 && w < 1.05) { const z = w < 0.38 ? 1.7 : 1, X = x, Y = y - 46 * K + Math.sin(w * 22) * K; estallido(c, X, Y, 11 * K * z, 8, t * 2, Math.floor(w * 12) % 2 ? '#ffffff' : '#ffe45c', 0.55); caja(c, '#e8221e', X - 1.5 * K, Y - 6 * K, 3 * K, 7 * K); caja(c, '#e8221e', X - 1.5 * K, Y + 3 * K, 3 * K, 3 * K); }
        pinta(S, sa <= 0 ? ['run_ball_right', 'ready_right'] : sa < 1 ? ['ole_right', 'jump_right'] : w < 1.75 ? ['land_right'] : ['laugh_down'], sa <= 0 || w >= 1.75 ? null : sa < 1 ? sa * 4 : 1, x0, alto);
        bola(x0 + (12 + Math.sin(t * 11) * (sa > 0 ? 0 : 2)) * K, alto * 0.9, sa > 0 ? 2 : t * 7);
        if (va > 0 && va < 1) chispas(c, w - 1.05, { n: 10, x: x0 - 6 * K, y, v: [20, 70], ang: [0.5, 1], dur: 0.45, cols: [0xffffff, 0xe8e0c0], s: 3, semilla: 5, f: 'bola' });
        letrero('¡OLÉ!', 1.2, W * 0.68); return;
      }
      const q = w - 2.7, llega = 1.05, u = clamp01((q - 0.1) / (llega - 0.1)), vuelve = clamp01((q - llega) / 0.42), px = x0 + 11 * K, X = q < llega ? lerp(W * 1.12, px, u) : lerp(px, W * 1.2, vuelve), falta = llega - q, col = falta > 0.3 ? '#ffffff' : falta > 0.12 ? '#5ddb43' : '#ffe45c';
      if (falta > 0) { const r = (12 + falta * 32) * K; aro(c, x0, y, r, r * 0.3, col); aro(c, x0, y, r + 1, r * 0.3 + 1, col); aro(c, x0, y, 12 * K, 3.6 * K, 'rgba(255,255,255,.55)'); }
      pinta(S, falta > 0.16 ? ['ready_right'] : q < llega + 0.34 ? ['shot_hard_right', 'shot_right'] : q < 2 ? ['pump_right', 'laugh_down'] : ['laugh_down'], falta > 0.16 || q >= 2 ? null : q < llega + 0.34 ? 2 + (0.16 - falta) * 14 : (q - llega - 0.34) * 14, x0);
      if (vuelve < 1) {
        // its tail: blue when it comes, gold when it goes back
        const lado = q < llega ? 1 : -1, cols = q < llega ? [0x3aa0ff, 0x7bf0ff, 0xffffff] : [0xff7a1e, 0xffd447, 0xffffff]; cols.forEach((k, i) => poligono(c, [X, y - (13 - i * 1.6) * K, X + lado * (46 - i * 12) * K, y - 6 * K, X, y + (1 - i * 1.4) * K], css(k, 0.85))); bola(X, K, q * 15 * -lado);
      }
      if (vuelve > 0 && q < llega + 0.5) { if (q < llega + 0.12) estallido(c, px, y - 7 * K, 24 * K, 10, 0.4, '#ffffff', 0.5); chispas(c, q - llega, { n: 16, x: px, y: y - 7 * K, v: [50, 150], ang: [0, 1], g: 90, dur: 0.5, cols: [0xffffff, 0xffe45c, 0xff7a1e], s: 3, semilla: 8 }); }
      letrero('¡DEVUELTA!', 2.7 + llega + 0.06, W * 0.6); return;
    }
    // the shot, the super kick and the power: a goal at the right
    const poder = que !== 'shoot', D = que === 'special' ? 3.2 : 2.6, w = t % D, g = que === 'special' ? 1.7 : que === 'super' ? 1.35 : 0.85, gx = W - 13 * K, corre = que === 'special' ? 0.35 : 1, x = lerp(W * 0.08, W * 0.36, clamp01(w / g) * corre + (1 - corre) * 0.6), b = clamp01((w - g) / 0.26), dentro = w > g + 0.26;
    const red = dentro ? Math.max(0, 1 - (w - g - 0.26) / 0.4) * 5 * K : 0, alto = 34 * K; c.fillStyle = 'rgba(255,255,255,.45)'; for (let i = 0; i <= 5; i++) { c.fillRect(Math.round(gx + (i * 2.4 + (i / 5) * red * 0.4) * K), y - alto, 1, alto); c.fillRect(gx, Math.round(y - alto + (i / 5) * alto), Math.round(13 * K + red), 1); }
    caja(c, '#1a1230', gx - 2 * K, y - alto - K, 4 * K, alto + 2 * K); caja(c, '#ffffff', gx - K, y - alto, 2 * K, alto + K);
    if (que === 'super' && w > 0.75 && w < g + 0.1) { estallido(c, x, y - 18 * K, 26 * K, 12, t * 3, 'rgba(255,228,92,.75)', 0.62); escribe(c, '¡YA!', { k: K, bandas: ORO, tinta: 2, sombra: 1, inclina: 0.2 }, x, y - 50 * K, 0, w < 0.85 ? 1.5 : 1); }
    if (que === 'special' && w > 0.3 && w < g + 0.25) {
      // the little bar: the needle stops in the yellow
      const u = tramoDe(w, 0.3, g), an = 40 * K, X = x - an / 2, Y = y - 50 * K; caja(c, '#1a1230', X - 2, Y - 2, an + 4, 5 * K + 4); caja(c, '#ffffff', X - 1, Y - 1, an + 2, 5 * K + 2); caja(c, '#3a2a7a', X, Y, an, 5 * K); caja(c, '#ffd447', X + an * 0.64, Y, an * 0.2, 5 * K); const a = u < 1 ? X + an * (0.74 * u) : X + an * 0.74; caja(c, '#1a1230', a - K, Y - 2 * K, 3 * K, 9 * K); caja(c, '#ff3d5a', a, Y - K, K, 7 * K); estallido(c, x, y - 16 * K, (16 + u * 12) * K, 10, t * 4, 'rgba(255,111,181,.5)', 0.6);
    }
    const pega = w > g - 0.22 && w < g + 0.34; if (w < g + 0.34) pinta(S, pega ? [poder ? 'shot_hard_right' : 'shot_right', 'shot_right'] : que === 'special' ? ['power_right', 'ready_right'] : ['run_ball_right', 'run_right'], pega ? 2 + (w - g + 0.22) * 14 : null, x); else pinta(S, ['celebrate_down'], null, x, Math.abs(Math.sin(t * 7)) * 5 * K);
    const x0 = x + 12 * K, X = dentro ? gx + 7 * K : lerp(x0, gx + 7 * K, b), sube = dentro ? Math.max(0, 18 * K * (1 - entra(clamp01((w - g - 0.3) / 0.35)))) : b * 18 * K;
    if (b > 0 && !dentro) { const n = poder ? 7 : 3, arco = [0xff4a4a, 0xffb02e, 0xfff04a, 0x4be05a, 0x3aa0ff, 0xa45cff]; if (poder) arco.forEach((q, i) => poligono(c, [x0, y - (8 + i * 1.6) * K, X, y - (5 + i * 1.8) * K - sube, X, y - (3.2 + i * 1.8) * K - sube, x0, y - (6.4 + i * 1.6) * K], css(q, 0.85))); else for (let i = 1; i <= n; i++) caja(c, css(0xffffff, 0.6 - i * 0.14), X - i * 8 * K, y - 6 * K - sube + i, 7 * K, 3 * K); }
    bola(X, sube, w * (w > g ? 16 : 9)); if (dentro && w < g + 0.9) { chispas(c, w - g - 0.26, { n: 16, x: gx, y: y - 18 * K, v: [40, 120], ang: [0.3, 0.75], g: 160, dur: 0.6, cols: poder ? [0xff5e8a, 0xffe45c, 0x5ddb43, 0x4cc9e8] : [0xffffff, 0xffe45c], s: 3, semilla: 3, f: 'papel' }); escribe(c, '¡GOL!', { k: K, bandas: ORO, tinta: 2, sombra: 1, inclina: 0.2 }, W * 0.62, y - 40 * K, 0, w < g + 0.36 ? 1.6 : 1); }
  }
  /** `logro:<id of the challenge>:<done | >`: who or what it is about. */
  private logro(v: Vivo, t: number): void {
    const { c, W, H, d } = v, [, id, est] = v.a, sp = id.startsWith('gana_') ? id.slice(5) : '', col = sp ? LADOS[REINO[sp].id].c : ({ atajadas: 0x1a8fb0, invicto: 0x1a8fb0, especial: 0xc4285e, victorias: 0xd99a00, goleada: 0xd99a00 } as Record<string, number>)[id] ?? 0x2f9e4a, x = W / 2, hecho = est === 'done';
    caja(c, css(mezcla(col, 0x0b0724, 0.25)), 0, 0, W, H); estallido(c, x, H / 2, Math.max(W, H) * 0.7, 10, t * 0.3, css(mezcla(col, 0xffffff, 0.3)), 0.66);
    const quien = sp ? `riv_${sp}_1` : ({ atajadas: 'thor', invicto: 'thor', robos: 'juandi', asistencias: 'mama', pases: 'sophie', altos: 'alana', ole: 'sophie', devuelta: 'papa', chuza: 'juandi', racha: 'alana' } as Record<string, string>)[id], A = quien ? this.quien(quien) : null, by = Math.round(Math.abs(Math.sin(t * 3)) * 4);
    if (A) { const K = Math.max(1, Math.floor(H / 30)), m = hecho && !sp ? cual(A, 'laugh_down', 'wag_down') : hecho ? cual(A, 'sad_down', 'idle_down') : cual(A, ({ ole: 'ole_down', devuelta: 'power_down', chuza: 'guard_down', racha: 'dance_down' } as Record<string, string>)[id] ?? 'idle_down', 'idle_down'); pon(c, A, m, pose(m, t), x, H + (id === 'atajadas' || id === 'invicto' ? 6 : 13) * K, K); }
    else if (id === 'victorias' || id === 'goleada') { const im = this.imagen('assets/ui/trofeo_copa.png'); if (lista(im)) planta(c, im, x, H + 22, false, 1); this.brillos(c, x, H / 2, W / 3, H / 3, t, 2); }
    else { if (id === 'especial') { estallido(c, x, H / 2 + 1, H * 0.52, 8, -t * 1.2, '#ffd447', 0.6); estallido(c, x, H / 2 + 1, H * 0.4, 8, -t * 1.2, '#ffffff', 0.6); } balon(c, x, H / 2 + 3 - (id === 'especial' ? 2 : by), Math.min(12, Math.round(H * 0.28)), 1, t * 2.4); }
    if (hecho && d < 0.1) { c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, H); }
  }
}
const tramoDe = (t: number, a: number, b: number): number => clamp01((t - a) / (b - a));
/** The living pictures of a window over a match: they go on while it is in the page. Call `busca` again when it is made anew. */
export function vive(game: Phaser.Game, el: HTMLElement): { busca: () => void } {
  const V = new Vivos(game); let t = 0, antes = performance.now(), n = 0, px = mideUi(); const busca = (): void => { V.busca(el); n = 0; };
  const cuadro = (now: number): void => { if (!el.isConnected) return; requestAnimationFrame(cuadro); t += Math.min(0.1, Math.max(0, (now - antes) / 1000)); antes = now; if (n++ % 15 === 0) { px = mideUi(); V.mide(px); } V.pinta(t); };
  busca(); requestAnimationFrame(cuadro); return { busca };
}
/** The ring on the ground of whoever is chosen. */
function aro(c: C, x: number, y: number, rx: number, ry: number, col: string): void { c.fillStyle = col; const n = Math.max(48, Math.ceil(rx * 5)); for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; c.fillRect(Math.round(x + Math.cos(a) * rx), Math.round(y + Math.sin(a) * ry), 1, 1); c.fillRect(Math.round(x + Math.cos(a) * (rx - 1)), Math.round(y + Math.sin(a) * (ry - 0.6)), 1, 1); } }
