import type Phaser from 'phaser';
import { services } from '../app/services';
import { Apertura, TIEMPOS } from './apertura';
import { Portada, type Dentro, type Llegada } from './portada';
import { Lienzo, escribe, mideUi, olvidaGente } from './lienzo';
import { Vivos } from './vivos';

/** What is alive behind the screens: the opening the first time (it waits for a touch, because without one there is no sound), the title with the
 *  family, the one of the family who goes with each option of the main menu and, in the other screens, a kingdom with the family looking over
 *  the boxes and the little pictures inside them. If nobody touches the title for a while the opening comes again, as in the arcades. */
type Estado = 'espera' | 'apertura' | 'titulo' | 'menu' | 'dentro';
/** What a screen asks for behind it: a kingdom (its place in TIERRAS) or rays, its colour, and who looks over its boxes. */
export interface Fondo { tierra: number; col: number; gente: readonly string[]; rivales?: readonly string[]; rayos?: boolean }
const QUIETO = 45, RONDA = ['quick', 'cup', 'training', 'vitrina', 'settings'];
export class Escena {
  readonly li = new Lienzo('tcv'); readonly vivos: Vivos; private portada: Portada; private apertura: Apertura | null = null; private raf = 0; private ultimo = 0;
  estado: Estado = 'titulo'; private t = 0; private llegada: Llegada = 'corta'; private sueno = 0;
  private op = 'quick'; private antes = 'quick'; private d = 9; private sola = 0; private libre = 0; private sitio: [number, number] | undefined; private tarjeta: [number, number] | undefined; private menuEl: HTMLElement | null = null;
  /** Told when the opening has been seen (or skipped). */
  vista: (() => void) | null = null; aviso = 'TOCA PARA JUGAR';
  /** The opening does not come by itself (whoever asked for calm effects can still see it from the settings). */
  quieta = false;
  constructor(private game: Phaser.Game) { this.portada = new Portada(game); this.vivos = new Vivos(game); this.pxs(); }
  /** The sheets of the footballers have changed. */
  olvida(): void { olvidaGente(); this.apertura = null; }
  /** Tells the page how big a pixel of the drawing is: the boxes, the titles and the little pictures are measured in them. */
  pxs(): void { this.li.ajusta(); mideUi(); }

  // ---------------------------------------------------------------- the screens of the menu
  private Z: Dentro = { tierra: 0, antes: 0, cambio: 9, rayos: false, entro: 9, toque: 9, col: 0, gente: [], rivales: [], eran: [], van: 9, borde: 0, desde: 0, hasta: 0, asoma: 1, libre: null }; private reloj = 0; private n = 0;
  /** Puts it behind one of the other screens. `nueva`: it has just been opened (if not, it is the same one made again after a choice). */
  dentro(el: HTMLElement, f: Fondo, nueva: boolean): void {
    const Z = this.Z, abre = nueva || this.estado !== 'dentro', riv = f.rivales ?? []; el.prepend(this.li.cv); this.pxs(); this.sueno = 0; this.estado = 'dentro'; this.menuEl = el; this.n = 0;
    if (abre) { Z.entro = 0; Z.toque = 9; Z.van = 9; Z.cambio = 9; Z.eran = []; Z.asoma = 1; Z.tierra = Z.antes = f.tierra; } else { Z.toque = 0; if (f.tierra !== Z.tierra) { Z.antes = Z.tierra; Z.tierra = f.tierra; Z.cambio = 0; } if (riv.join() !== Z.rivales.join()) { Z.eran = Z.rivales; Z.van = 0; } }
    Z.gente = f.gente; Z.rivales = riv; Z.rayos = !!f.rayos; Z.col = f.col; this.vivos.busca(el); this.mideDentro(); this.vivos.pinta(this.reloj);
    if (!this.raf) { this.ultimo = performance.now(); this.raf = requestAnimationFrame(this.cuadro); }
  }
  /** Where the boxes of the screen are, in pixels of the drawing: the edge to look over, the room under them. (Their places in the page and not on
   *  the glass: they may be on their way in.) */
  private mideDentro(): void {
    const el = this.menuEl, k = this.li.px || 1, Z = this.Z; if (!el) return;
    const lugar = (e: HTMLElement): [number, number, number, number] => { let x = 0, y = 0; for (let q: HTMLElement | null = e; q && q !== el; q = q.offsetParent as HTMLElement | null) { x += q.offsetLeft; y += q.offsetTop; } return [x, y, x + e.offsetWidth, y + e.offsetHeight]; };
    // the drawing is centred in the window and may be a little bigger
    const ox = (this.li.W * k - el.clientWidth) / 2, oy = (this.li.H * k - el.clientHeight) / 2, X = (x: number): number => (x + ox) / k, Y = (y: number): number => (y + oy) / k;
    const cajas = [...el.querySelectorAll<HTMLElement>('.cj')], cu = el.querySelector<HTMLElement>('.cuerpo'), tit = el.querySelector<HTMLElement>('.mhead .let'), pie = el.querySelector<HTMLElement>('.mfoot');
    if (!cajas.length || !cu) { Z.borde = 0; Z.libre = null; this.vivos.mide(k); return; }
    const L = cajas.map(lugar), arriba = Math.min(...L.map((q) => q[1])), abajo = Math.max(...L.map((q) => q[3])); Z.borde = Math.round(Y(arriba)) + 1; Z.desde = tit ? X(lugar(tit)[2]) + 5 : 16; Z.hasta = X(Math.max(...L.map((q) => q[2]))) - 4;
    const a = Y(abajo) + 3, b = Math.min(this.li.H, pie ? Y(lugar(pie)[1]) : this.li.H) - 2, sobra = cu.scrollHeight > cu.clientHeight + 4; Z.libre = !sobra && b - a >= 46 ? [X(Math.min(...L.map((q) => q[0]))), a, Z.hasta, b] : null; this.vivos.mide(k);
  }
  /** Puts the picture behind a screen. `modo`: the title, the title with the opening before it, or the menu. */
  monta(el: HTMLElement, modo: 'titulo' | 'espera' | 'menu', caja?: HTMLElement | null): void {
    el.prepend(this.li.cv); this.li.ajusta(); this.sueno = 0;
    if (modo === 'espera') { this.apertura = new Apertura(this.game, this.portada); this.estado = 'espera'; this.t = 0; }
    else if (modo === 'titulo') { this.estado = 'titulo'; this.t = 0; this.llegada = 'corta'; this.golpes = 0; }
    else { if (this.estado !== 'menu') this.d = 0; this.estado = 'menu'; this.sola = 0; this.menuEl = caja ?? null; this.vivos.busca(el); this.mide(); }
    if (!this.raf) { this.ultimo = performance.now(); this.raf = requestAnimationFrame(this.cuadro); }
  }
  /** Where the options and the place of the logo are, in pixels of the drawing. */
  private mide(): void {
    const e = this.menuEl; if (!e) return; this.pxs(); this.vivos.mide(this.li.px);
    const o = this.li.cv.getBoundingClientRect(), r = e.getBoundingClientRect(), l = e.querySelector('.mini-logo')?.getBoundingClientRect(), k = this.li.px || 1; this.libre = (r.right - o.left) / k + 6; this.sitio = l ? [Math.round(((l.left + l.right) / 2 - o.left) / k), Math.round(((l.top + l.bottom) / 2 - o.top) / k)] : undefined;
    const d = this.li.cv.parentElement?.querySelector('.dcard')?.getBoundingClientRect(); this.tarjeta = d?.width ? [(d.left - o.left) / k, (d.bottom - o.top) / k] : undefined;
  }
  para(): void { if (this.raf) cancelAnimationFrame(this.raf); this.raf = 0; this.li.cv.remove(); }
  /** Somebody touches the title. Whether it is time to go to the menu. */
  toca(): boolean {
    this.sueno = 0;
    if (this.estado === 'espera') { this.empieza(); return false; }
    if (this.estado === 'apertura') { if (this.t < 0.35) return false; if (this.t >= TIEMPOS.fin - 0.6) return true; services.audio?.calla?.(); this.estado = 'titulo'; this.llegada = 'corta'; this.t = 0; this.golpes = 0; this.vista?.(); return false; }
    return true;
  }
  /** The opening, from its first second. */
  empieza(): void { if (!this.apertura) this.apertura = new Apertura(this.game, this.portada); this.estado = 'apertura'; this.t = 0; services.audio?.play('apertura'); }
  /** The option of the menu that is chosen now: whoever goes with it steps forward. */
  opcion(op: string, sola = false): void { if (op === this.op) return; this.antes = this.op; this.op = op; this.d = 0; if (!sola) this.sola = -6; }

  private golpes = 0;
  private cuadro = (now: number): void => {
    if (!this.li.cv.isConnected) { this.raf = 0; return; } this.raf = requestAnimationFrame(this.cuadro);
    const dt = Math.min(0.1, Math.max(0, (now - this.ultimo) / 1000)); this.ultimo = now; this.t += dt; const w0 = this.li.px * this.li.W + this.li.H; this.li.ajusta(); const c = this.li.c, W = this.li.W, H = this.li.H, en = this.li.cv.parentElement; if (en && en.dataset.escena !== this.estado) en.dataset.escena = this.estado; if (this.estado === 'menu' && (w0 !== this.li.px * W + H || !this.sitio)) this.mide();
    if (this.estado === 'dentro') {
      const Z = this.Z, cu = this.menuEl?.querySelector('.cuerpo'), arriba = !cu || cu.scrollTop < 5; this.reloj += dt; Z.entro += dt; Z.toque += dt; Z.cambio += dt; Z.van += dt; Z.asoma = Math.max(0, Math.min(1, Z.asoma + (arriba ? dt : -dt) * 7));
      if (w0 !== this.li.px * W + H) { this.pxs(); this.mideDentro(); } else if (++this.n % 20 === 2) this.mideDentro();   // (the letters may come in late)
      this.portada.dentro(c, this.t, Z); this.vivos.pinta(this.reloj);
    } else if (this.estado === 'espera') {
      this.apertura!.caida(c, -1000 + this.t, W, H); const a = ((this.t - 0.5) * 0.9) % 1; if (this.t < 0.5) { c.fillStyle = `rgba(7,6,15,${1 - this.t * 2})`; c.fillRect(0, 0, W, H); } else if (a < 0.72) escribe(c, 'TOCA PARA EMPEZAR', { k: 2, bandas: [0xffffff, 0xfff3a0, 0xffd447], tinta: 0, sombra: 0, inclina: 0 }, W / 2, H * 0.24);
    } else if (this.estado === 'apertura') {
      // the picture follows the clock of the music
      const r = services.audio?.reloj?.() ?? null; if (r !== null && this.t < TIEMPOS.fin) this.t = Math.abs(r - this.t) > 0.3 ? Math.max(0, r) : this.t + (r - this.t) * 0.12;
      if (this.t >= TIEMPOS.fin) { this.estado = 'titulo'; this.llegada = 'apertura'; this.t -= TIEMPOS.rompe; this.golpes = 3; this.vista?.(); this.portada.pinta(c, this.t, this.llegada, this.aviso); } else this.apertura!.pinta(c, this.t, this.aviso);
    } else if (this.estado === 'titulo') {
      // without the music of the opening the blows of the logo have their own sound
      if (this.golpes < 3 && this.t >= [0.18, 0.42, 0.72][this.golpes]) { services.audio?.play(this.golpes < 2 ? 'pum' : 'slam'); this.golpes++; }
      this.portada.pinta(c, this.t, this.llegada, this.aviso); this.sueno += dt; if (this.sueno > QUIETO && !document.hidden && !this.quieta) { this.sueno = 0; this.empieza(); }
    } else {
      // nobody chooses (a finger has no focus): they take turns
      this.d += dt; this.sola += dt; if (this.sola > 3.6) { this.sola = 0; this.opcion(RONDA[(RONDA.indexOf(this.op) + 1) % RONDA.length], true); }
      this.reloj += dt; this.portada.menu(c, this.t, this.op, this.antes, this.d, this.libre, this.sitio, this.tarjeta); this.vivos.pinta(this.reloj);
    }
  };
}
