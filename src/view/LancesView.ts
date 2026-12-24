import type Phaser from 'phaser';
import type { Match } from '../core/state';
import { T } from '../core/tuning';
import { amagando } from '../core/lances';
import { cita, libre } from '../core/vuelta';
import { sy, wx } from '../core/proj';
import { POWER_COL } from './ballmoves';
import { letrero, type Letra } from './letras';
import type { NesPlayer } from './NesPlayer';
import type { Fx } from './Fx';

/** What is seen of the lances over the players (core/lances.ts, core/vuelta.ts): the ! of a blow that is on its way, the rage of the bull, the ring that closes on
 *  whoever has to answer a power, and the tug of two boots on the same ball. It only draws: it reads the match and never touches it. */

type G = Phaser.GameObjects.Graphics;
const TINTA = 0x1a1230, BLANCO = 0xffffff, ORO = 0xffe45c, VERDE = 0x5ddb43, GRIS = 0x9a94b8;
/** The colour of each team in the tug (the ones of the squares of the bottom bar). */
const EQUIPO = [0x3fa8ff, 0xff4a3a] as const;

/** The vein of a manga: he is boiling. Two sizes, so that it beats. */
const VENA = [
  ['...##...##...', '...##...##...', '...##...##...', '..###...###..', '####.....####', '###.......###', '.............', '###.......###', '####.....####', '..###...###..', '...##...##...', '...##...##...', '...##...##...'],
  ['.............', '...##...##...', '...##...##...', '..###...###..', '.###.....###.', '.##.......##.', '.............', '.##.......##.', '.###.....###.', '..###...###..', '...##...##...', '...##...##...', '.............'],
];
/** Its pixels with an ink outline: 1 the red, 2 the ink. Pure. */
export function pintaVena(n: 0 | 1): { w: number; h: number; px: Uint8Array } {
  const R = VENA[n], w = R[0].length + 2, h = R.length + 2, px = new Uint8Array(w * h), on = (x: number, y: number): boolean => R[y - 1]?.[x - 1] === '#';
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) px[y * w + x] = on(x, y) ? 1 : on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1) ? 2 : 0;
  return { w, h, px };
}

/** The ring that closes: how far from the middle of the body it is when `eta` seconds are left (px). It touches the fixed band when a press is worth the most. */
export const RADIO = 25, CIERRA = 66;
export const radioDe = (eta: number): number => RADIO + Math.max(0, eta) * CIERRA;
/** What a press at this moment is worth, or the one that is already made (`edad`: s since it, null if there is none that counts). */
export function juicio(eta: number, edad: number | null, perfecto: number, bueno: number): 'perfecto' | 'bueno' | 'pronto' | 'espera' | 'casi' | 'ya' {
  if (edad !== null) return edad + eta <= perfecto ? 'perfecto' : edad + eta <= bueno ? 'bueno' : 'pronto';
  return eta <= perfecto ? 'ya' : eta <= bueno ? 'casi' : 'espera';
}

export class LancesView {
  private g: G; private marcas = new Map<string, Phaser.GameObjects.Image>(); private usadas = new Set<string>();
  private soplo = new Map<number, number>(); private polvo = 0; private pulso = 9;
  /** What the press of each person was worth, by the moment she made it: said once and kept, however the last steps of the ball come out. */
  private dicho: ({ at: number; j: 'perfecto' | 'bueno' | 'pronto' } | null)[] = [null, null];
  constructor(private scene: Phaser.Scene, private fx: Fx) { this.g = scene.add.graphics().setDepth(1460); }
  destroy(): void { this.g.destroy(); for (const i of this.marcas.values()) i.destroy(); this.marcas.clear(); }
  /** Nothing of this is in a replay or behind the board of a goal. */
  clear(): void { this.g.clear(); for (const i of this.marcas.values()) i.setVisible(false); }
  /** Somebody has just hammered in the tug. */
  machaca(): void { this.pulso = 0; }

  private textura(k: string, paint: () => HTMLCanvasElement): string { if (!this.scene.textures.exists(k)) this.scene.textures.addCanvas(k, paint()); return k; }
  private letra(txt: string, L: Letra): string { return this.textura(`lance_${txt}_${L.k}_${L.bandas.join('_')}`, () => letrero(txt, L)); }
  private vena(n: 0 | 1): string {
    return this.textura(`vena_${n}`, () => {
      const V = pintaVena(n), c = document.createElement('canvas'); c.width = V.w; c.height = V.h; const d = c.getContext('2d')!, im = d.createImageData(V.w, V.h);
      V.px.forEach((v, i) => { if (v) im.data.set(v === 1 ? [255, 58, 42, 255] : [26, 18, 48, 255], i * 4); }); d.putImageData(im, 0, 0); return c;
    });
  }
  /** A picture over the pitch, one for each `id`: the ones that are not asked for in a frame go away. */
  private pon(id: string, key: string, x: number, y: number, depth: number, oy = 1): Phaser.GameObjects.Image {
    let i = this.marcas.get(id); if (!i) this.marcas.set(id, i = this.scene.add.image(0, 0, key));
    this.usadas.add(id);
    return i.setTexture(key).setOrigin(0.5, oy).setPosition(Math.round(x), Math.round(y)).setDepth(depth).setVisible(true);
  }

  /** `t`: seconds of the clock on the wall; `dt`: seconds of the match since the last frame; `pie`: px that something covers at the bottom of the picture. */
  update(m: Match, views: NesPlayer[], t: number, dt: number, pie = 0): void {
    this.g.clear(); this.usadas.clear(); this.pulso += dt;
    if (m.phase === 'play') { for (const v of views) this.aviso(v, dt); this.anillos(m, views, t); this.choque(m, t, dt, pie); }
    for (const [id, i] of this.marcas) if (!this.usadas.has(id)) i.setVisible(false);
  }

  // ---------------------------------------------------------------- a blow that is on its way, and the bull
  private aviso(v: NesPlayer, dt: number): void {
    const p = v.p, a = p.act, view = this.scene.cameras.main.worldView;
    if (amagando(p)) {
      // the ! drops on his head, bigger at first, and blinks faster and faster until the blow comes
      const at = a!.t, left = a!.wind! - at, gordo = at < 0.06, rojo = left < 0.09 || Math.floor(at / 0.075) % 2 === 1;
      const key = this.letra('!', { k: gordo ? 3 : 2, bandas: rojo ? [0xff5a4a, 0xff2a1e, 0xc8101a] : [BLANCO, ORO, 0xffa02e], tinta: 2, borde: 1, sombra: 1, inclina: 0 });
      const i = this.pon(`a${p.id}`, key, v.sprite.x, v.top - 1 - Math.round(Math.abs(Math.sin(at * 17)) * 4), 1450);
      // (at the very top of the picture there is no room over his head: it goes behind him, on the side of the arm that is back)
      if (i.y - i.height < view.y + 14) i.setPosition(Math.round(v.sprite.x + (v.sprite.flipX ? 26 : -26)), Math.round(v.sprite.y - 12));
    }
    const toro = a?.kind === 'toro';
    if (!toro && !p.picado) return;
    const beat = Math.floor(((toro ? a!.t : 0) + this.scene.time.now / 1000) * 7) % 2 as 0 | 1, lado = v.sprite.flipX ? -1 : 1, tumbado = p.state === 'tumble';
    this.pon(`v${p.id}`, this.vena(beat), v.sprite.x - lado * (tumbado ? 14 : 9), Math.max(tumbado ? v.sprite.y - 20 : v.top + 8, view.y + 50), 1449);
    if (!toro) return;
    // he snorts while he paws the ground, and raises the dust of a stampede while he runs
    const s = (this.soplo.get(p.id) ?? 0) - dt, x = v.sprite.x, y = v.sprite.y;
    if (s > 0) { this.soplo.set(p.id, s); return; }
    if (a!.va) { this.soplo.set(p.id, 0.045); this.fx.puff(x - Math.sign(p.vx || 1) * 8, Math.round(sy(p.y)), -p.vx * 0.22, 2); v.rastro(0xff3a2a, 0.09); }
    else { this.soplo.set(p.id, 0.2); this.fx.vapor(x + lado * 11, y - 15, lado); this.fx.puff(x - lado * 8, Math.round(sy(p.y)), -lado * 46, 3); }
  }

  // ---------------------------------------------------------------- the ring of a power
  private anillos(m: Match, views: NesPlayer[], t: number): void {
    const f = m.flight; if (!f) return;
    const V = T.vuelta, g = this.g, col = POWER_COL[f.kind], view = this.scene.cameras.main.worldView, hechos = new Set<number>();
    for (const h of m.humans) {
      const c = cita(m, h); if (!c || c.eta > 1.25 || hechos.has(c.id)) continue;
      const v = views.find((q) => q.p.id === c.id); if (!v) continue; hechos.add(c.id);
      const k = h.controls === 'easy' ? V.easy : 1, per = V.perfect * k, bue = V.good * k, at = (m.data.guardia as number[] | undefined)?.[h.slot] ?? -99;
      let j = juicio(c.eta, !libre(m, h.slot) ? m.t - at : null, per, bue); const hecho = j === 'perfecto' || j === 'bueno' || j === 'pronto';
      if (j === 'perfecto' || j === 'bueno' || j === 'pronto') { const d = this.dicho[h.slot]; if (d && d.at === at) j = d.j; else this.dicho[h.slot] = { at, j }; }
      // round the middle of his body; if the camera has not got to him yet, at the edge of the picture he will come in by
      const x = Math.round(Math.max(view.x + 34, Math.min(view.right - 34, v.sprite.x))), y = Math.round(Math.max(view.y + 60, Math.min(view.bottom - 40, v.sprite.y - 21)));
      const r0 = RADIO, r1 = radioDe(per), rm = (r0 + r1) / 2, w = r1 - r0, late = Math.floor(t * 22) % 2 === 0, entra = Math.min(1, (1.25 - c.eta) / 0.18);
      const banda = j === 'perfecto' ? ORO : j === 'bueno' ? VERDE : j === 'pronto' ? GRIS : j === 'ya' ? (late ? BLANCO : ORO) : col;
      // the band: where the ring has to be when she presses
      g.lineStyle(w + 4, TINTA, 0.6 * entra).strokeCircle(x, y, rm).lineStyle(w, banda, (hecho ? 0.95 : j === 'espera' ? 0.42 : 0.8) * entra).strokeCircle(x, y, rm);
      g.lineStyle(1, BLANCO, 0.9 * entra).strokeCircle(x, y, r1).strokeCircle(x, y, r0);
      // and the ring that closes on it
      if (!hecho) { const R = radioDe(c.eta), cr = j === 'espera' ? BLANCO : j === 'casi' ? VERDE : ORO; g.lineStyle(6, TINTA, 0.85 * entra).strokeCircle(x, y, R).lineStyle(3, cr, entra).strokeCircle(x, y, R); }
      // what to press, in letters: TIRO while it comes, ¡YA! when it is the moment
      const ya = j === 'ya', txt = hecho ? '' : ya ? '¡YA!' : 'TIRO';
      if (txt) this.pon(`t${c.id}`, this.letra(txt, { k: ya ? 2 : 1, bandas: ya ? (late ? [BLANCO, BLANCO, ORO] : [BLANCO, ORO, 0xffa02e]) : [BLANCO, BLANCO, 0xbfe8ff], tinta: 2, sombra: 1, inclina: 0.16 }), x, Math.max(y - r1 - 3, view.y + 26), 1461);
    }
  }

  // ---------------------------------------------------------------- the tug of two boots
  private choque(m: Match, t: number, dt: number, pie: number): void {
    const d = m.duelo; if (!d) return;
    const g = this.g, view = this.scene.cameras.main.worldView, x = Math.round(wx(m.ball.x, m.ball.y)), gy = Math.round(sy(d.y)), a = m.players.find((q) => q.id === d.a), b = m.players.find((q) => q.id === d.b); if (!a || !b) return;
    // sparks between the boots, and the grass both tear up
    this.polvo -= dt; if (this.polvo <= 0) { this.polvo = 0.05; this.fx.chispas(x, gy - 7, 2); this.fx.puff(x - 20, gy, -34, 1); this.fx.puff(x + 20, gy, 34, 1); }
    // whose the ball is becoming: each team pushes its colour
    const W = 74, H = 9, dif = Math.max(-1, Math.min(1, (d.n[0] - d.n[1]) / T.choque.lead)), izq = d.dir > 0 ? a : b, q = 0.5 + 0.5 * dif * d.dir, X = Math.round(Math.max(view.x + 6, Math.min(view.right - W - 6, x - W / 2))), abajo = gy + 74 < view.bottom - pie || gy - 70 < view.y + 40, Y = abajo ? gy + 16 : gy - 70, c = Math.round(W * Math.max(0.06, Math.min(0.94, q)));
    const golpe = this.pulso < 0.06;
    g.fillStyle(TINTA, 1).fillRect(X - 3, Y - 3, W + 6, H + 6).fillStyle(BLANCO, 1).fillRect(X - 1, Y - 1, W + 2, H + 2);
    g.fillStyle(EQUIPO[izq.team], 1).fillRect(X, Y, c, H).fillStyle(EQUIPO[izq.team === 0 ? 1 : 0], 1).fillRect(X + c, Y, W - c, H);
    g.fillStyle(BLANCO, 0.4).fillRect(X, Y + 1, W, 2).fillStyle(TINTA, 0.22).fillRect(X, Y + H - 2, W, 2);
    // the front between the two, and the time that is left
    g.fillStyle(TINTA, 1).fillRect(X + c - 3, Y - 4, 6, H + 8).fillStyle(golpe ? BLANCO : ORO, 1).fillRect(X + c - 2, Y - 3, 4, H + 6);
    const u = Math.max(0, 1 - d.t / d.dur); g.fillStyle(TINTA, 1).fillRect(X - 1, Y + H + 4, W + 2, 4).fillStyle(BLANCO, 1).fillRect(X, Y + H + 5, Math.round(W * u), 2);
    // the name of the thing while the blow holds the picture, and then what there is to do
    const claro = Math.floor(t * 14) % 2 === 0, entra = d.t < 0.13;
    const i = this.pon('dale', this.letra(entra ? '¡CHOQUE!' : '¡DALE!', { k: entra && d.t < 0.05 ? 3 : 2, bandas: entra ? [BLANCO, ORO, 0xff7a2a] : claro ? [BLANCO, ORO, 0xffa02e] : [BLANCO, BLANCO, ORO], tinta: 2, borde: 1, sombra: 1, inclina: 0.16 }), X + W / 2, Y - 3 - (golpe ? 4 : 0), 1462);
    if (abajo) i.y = Y + H + 8 + i.height + (golpe ? 3 : 0);
  }
}
