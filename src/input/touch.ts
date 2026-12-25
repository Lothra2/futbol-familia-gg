import type { Btn, InputRouter } from './router';
import type { Llamada } from './llama';
import { MARGEN, pintaBase, pintaBoton, pintaPalanca, type Estado } from '../ui/botones';
import { computeLayout, cuadros } from '../core/layout';

const SRC = 'touch';
const DEAD = 0.18;
export type ControlMode = 'easy' | 'full';

interface Ptr { kind: 'joy' | 'btn'; slot: number; btn?: Btn; ox: number; oy: number; el?: HTMLElement }
const LABEL: Record<Btn, string> = { shoot: 'Tiro', pass: 'Pase', sprint: 'Correr', special: 'Especial', jump: 'Salto' };
const TONO = [0xffd447, 0x7be3ff];
/** A button on the glass: where it is, what it has to show and the picture of it. */
interface Boton { el: HTMLElement; cv: HTMLCanvasElement; slot: number; e: Estado; key: string }

/** On screen controls. Every finger is bound to the zone where it first touched (pointerId), so one thumb can steer
 *  while another presses a button, and in two player mode each half of the tablet belongs to one player.
 *  Easy controls show only two buttons: "¡Patea!" (it is the shoot button, the core decides between shot and pass) and "Especial". */
export class TouchUI {
  private root = document.getElementById('touch')!;
  private ptrs = new Map<number, Ptr>();
  private players = 1;
  private mirror = false;
  private modes: ControlMode[] = ['full', 'full'];
  private enabled = false;
  private mode: 'auto' | 'on' | 'off' = 'auto';
  private seenTouch = false;
  private bases: HTMLElement[] = [];
  private botones: Boton[] = [];
  private vistos: ResizeObserver | null = typeof ResizeObserver === 'function' ? new ResizeObserver(() => this.pinta()) : null;
  private knobs: HTMLElement[] = [];
  private radius = 52;
  private look: 'normal' | 'suave' | 'minimo' = 'suave';
  private fadeT = 0;

  constructor(private router: InputRouter) {
    const r = this.root;
    r.dataset.look = this.look;
    r.addEventListener('pointerdown', (e) => this.down(e));
    r.addEventListener('pointermove', (e) => this.move(e));
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) r.addEventListener(t, (e) => this.up(e as PointerEvent));
    window.addEventListener('touchstart', () => { if (!this.seenTouch) { this.seenTouch = true; this.refresh(); } }, { passive: true });
    window.addEventListener('blur', () => this.releaseAll()); window.addEventListener('resize', () => this.pinta());
  }

  get coarse(): boolean { return this.seenTouch || (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches); }
  setMode(m: 'auto' | 'on' | 'off'): void { this.mode = m; this.refresh(); }
  /** Somebody plays with a pad: in automatic the buttons on the screen step aside, and come back with the first finger on the glass. */
  private pad = false;
  setPad(on: boolean): void { if (this.pad === on) return; this.pad = on; this.refresh(); }
  /** How much of the game the buttons cover: normal (the old look), suave (glass buttons that fade after a moment without touching) or minimo (almost invisible). */
  setLook(l: 'normal' | 'suave' | 'minimo'): void { this.look = l; this.root.dataset.look = l; for (const q of this.botones) q.e.look = l; this.wake(); this.pinta(); }
  /** A touch on a button wakes the buttons up; after a few seconds without one they fade to a ghost (not in the normal look). */
  private wake(): void {
    this.root.classList.remove('fade');
    if (this.fadeT) window.clearTimeout(this.fadeT);
    this.fadeT = this.look === 'normal' ? 0 : window.setTimeout(() => this.root.classList.add('fade'), 2000);
  }
  /** Rebuilds the layout for the number of players and their control mode. Call when a match starts. */
  configure(players: 1 | 2, mirrorP2: boolean, modes: ControlMode[] = ['full', 'full']): void { this.players = players; this.mirror = mirrorP2; this.modes = modes; this.build(); this.refresh(); }
  show(on: boolean): void { this.enabled = on; this.root.classList.remove('mira'); this.refresh(); }
  /** While a replay is on there is nothing to play with: the buttons go away, and a touch anywhere still skips it. */
  mira(on: boolean): void { this.root.classList.toggle('mira', on); if (on) this.releaseAll(); }
  private refresh(): void {
    const visible = this.enabled && (this.mode === 'on' || (this.mode === 'auto' && this.coarse && !this.pad));
    this.root.classList.toggle('on', visible);
    if (visible) this.wake();
    if (!visible) this.releaseAll();
  }

  /** The buttons are pictures (ui/botones.ts) made for the glass they are on: each of their squares is a whole number of its pixels and starts on one of
   *  them, and each picture measures whole px of the page. The squares are those of the match, or smaller where a button would have too few of them (a
   *  tablet). A picture is made again only when it changes. */
  private pinta(): void {
    const d = window.devicePixelRatio || 1, juego = computeLayout(window.innerWidth, window.innerHeight, d).scale;
    // (`de`: where the corner of the picture goes, px of the page from that of the box of the button, which starts at `caja`)
    const pon = (cv: HTMLCanvasElement, M: number, px: Uint8ClampedArray<ArrayBuffer>, g: number, de: number, cajaX: number, cajaY: number): void => {
      const L = cuadros((M * g) / d, g / d), o = (L - M) >> 1, c = cv.getContext('2d')!, lado = `${(L * g) / d}px`, a = de - (o * g) / d; if (cv.width !== L) cv.width = cv.height = L; else c.clearRect(0, 0, L, L);
      c.putImageData(new ImageData(px, M, M), o, o); cv.style.width = lado; cv.style.height = lado; cv.style.left = `${Math.round(cajaX + a) - cajaX}px`; cv.style.top = `${Math.round(cajaY + a) - cajaY}px`;
    };
    for (let s = 0; s < this.players; s++) {
      const suyos = this.botones.filter((q) => q.slot === s), tiro = suyos.find((q) => q.e.b === 'shoot' || q.e.b === 'kick'); if (!tiro?.el.offsetWidth) continue;
      const g = Math.max(1, Math.min(juego, Math.round((tiro.el.offsetWidth * d) / 44)));
      for (const q of suyos) {
        const lado = q.el.offsetWidth * d; if (!lado) continue; const N = Math.round(lado / g), key = `${N}x${g}x${d}|${Object.values(q.e).join()}`; if (key === q.key) continue; q.key = key;
        const { M, d: px } = pintaBoton(N, q.e), r = q.el.getBoundingClientRect(); pon(q.cv, M, px, g, (lado - M * g) / 2 / d, r.left, r.top);
      }
      const base = this.bases[s], key = `${g}x${d}${this.look}`; this.grano[s] = g / d; if (base.dataset.k === key) continue; base.dataset.k = key;
      for (const [el, quien] of [[base, 'base'], [this.knobs[s], 'palanca']] as const) {
        const lado = parseFloat(getComputedStyle(el).width) * d, N = Math.round(lado / g), p = quien === 'base' ? pintaBase(N, this.look !== 'normal') : pintaPalanca(N, TONO[s]), cv = el.querySelector(':scope > canvas') as HTMLCanvasElement;
        pon(cv, p.M, p.d, g, (lado - N * g) / 2 / d, 0, 0);
      }
    }
  }
  private grano: number[] = [1, 1];

  private build(): void {
    this.root.innerHTML = '';
    this.bases = []; this.knobs = []; this.botones = []; this.vistos?.disconnect();
    const small = this.players === 2;
    for (let s = 0; s < this.players; s++) {
      const mir = s === 1 && this.mirror;
      const easy = this.modes[s] === 'easy';
      const slot = document.createElement('div');
      slot.className = `tslot s${s}${mir ? ' mir' : ''}${small ? ' two' : ''}${easy ? ' easy' : ''}`;
      slot.dataset.slot = String(s);
      const btns: Btn[] = easy ? ['shoot', 'special'] : ['shoot', 'pass', 'jump', 'sprint', 'special'];
      const nombre = (b: Btn): string => (easy && b === 'shoot' ? '¡Patea!' : LABEL[b]);
      slot.innerHTML = `<div class="tbase"><canvas></canvas><i class="tknob"><canvas></canvas></i></div>${btns.map((b) => `<button class="tbtn ${b}" data-b="${b}" aria-label="${nombre(b)}"><canvas></canvas></button>`).join('')}`;
      this.root.appendChild(slot);
      slot.querySelectorAll<HTMLElement>('.tbtn').forEach((el, i) => {
        const b = btns[i]; this.vistos?.observe(el);
        this.botones.push({ el, cv: el.querySelector('canvas')!, slot: s, key: '', e: { b: easy && b === 'shoot' ? 'kick' : b, nombre: nombre(b), look: this.look, tono: TONO[s], held: false, lleno: 0, listo: false, pide: false, ya: false, fase: 0 } });
      });
      this.bases.push(slot.querySelector('.tbase') as HTMLElement);
      this.knobs.push(slot.querySelector('.tknob') as HTMLElement);
    }
    if (this.players === 2) { const d = document.createElement('div'); d.className = 'tdivider'; this.root.appendChild(d); }
    this.radius = this.players === 2 ? 44 : 52; this.pinta();
  }
  /** A button goes down or comes up. */
  private aprieta(el: HTMLElement | undefined, si: boolean): void { el?.classList.toggle('held', si); const q = this.botones.find((o) => o.el === el); if (q) { q.e.held = si; this.pinta(); } }

  private slotAt(x: number): number {
    if (this.players === 1) return 0;
    return x < window.innerWidth / 2 ? 0 : 1;
  }
  private inJoyZone(slot: number, x: number): boolean {
    const half = this.players === 2 ? window.innerWidth / 2 : window.innerWidth;
    const left = slot === 1 ? half : 0;
    const rel = (x - left) / half;
    const mir = slot === 1 && this.mirror;
    return mir ? rel > 0.45 : rel < 0.55;
  }

  private down(e: PointerEvent): void {
    if (!this.enabled) return;
    e.preventDefault();
    const target = (e.target as HTMLElement).closest('.tbtn') as HTMLElement | null;
    this.wake();
    if (target) {
      const slot = Number((target.closest('.tslot') as HTMLElement).dataset.slot);
      const b = target.dataset.b as Btn;
      this.ptrs.set(e.pointerId, { kind: 'btn', slot, btn: b, ox: e.clientX, oy: e.clientY, el: target });
      this.aprieta(target, true);
      this.router.setButton(slot, SRC, b, true);
      try { this.root.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      return;
    }
    const slot = this.slotAt(e.clientX);
    if (!this.inJoyZone(slot, e.clientX)) return;
    for (const p of this.ptrs.values()) if (p.kind === 'joy' && p.slot === slot) return;   // one stick per player
    this.ptrs.set(e.pointerId, { kind: 'joy', slot, ox: e.clientX, oy: e.clientY });
    const base = this.bases[slot];
    const r = this.root.getBoundingClientRect(); base.style.left = `${Math.round(e.clientX - r.left)}px`; base.style.top = `${Math.round(e.clientY - r.top)}px`;
    base.classList.add('show');
    this.knobs[slot].style.transform = 'translate(0px,0px)';
    this.router.setAxis(slot, SRC, 0, 0);
    try { this.root.setPointerCapture(e.pointerId); } catch { /* ignore */ }
  }

  private move(e: PointerEvent): void {
    const p = this.ptrs.get(e.pointerId);
    if (!p || p.kind !== 'joy') return;
    e.preventDefault();
    let dx = e.clientX - p.ox, dy = e.clientY - p.oy;
    const len = Math.hypot(dx, dy), r = this.radius;
    if (len > r) { dx = (dx / len) * r; dy = (dy / len) * r; }
    const g = this.grano[p.slot]; this.knobs[p.slot].style.transform = `translate(${Math.round(dx / g) * g}px,${Math.round(dy / g) * g}px)`;
    const mag = Math.min(1, Math.hypot(dx, dy) / r);
    if (mag < DEAD) { this.router.setAxis(p.slot, SRC, 0, 0); return; }
    const k = ((mag - DEAD) / (1 - DEAD)) / (mag || 1);
    this.router.setAxis(p.slot, SRC, (dx / r) * k * mag, (dy / r) * k * mag);
  }

  private up(e: PointerEvent): void {
    const p = this.ptrs.get(e.pointerId);
    if (!p) return;
    this.ptrs.delete(e.pointerId);
    if (p.kind === 'btn') { this.aprieta(p.el, false); this.router.setButton(p.slot, SRC, p.btn!, false); }
    else { this.bases[p.slot].classList.remove('show'); this.router.setAxis(p.slot, SRC, 0, 0); }
  }

  releaseAll(): void {
    for (const [id, p] of this.ptrs) { if (p.kind === 'btn') { this.aprieta(p.el, false); this.router.setButton(p.slot, SRC, p.btn!, false); } else { this.bases[p.slot]?.classList.remove('show'); this.router.setAxis(p.slot, SRC, 0, 0); } this.ptrs.delete(id); }
  }
  /** Whether the buttons are on the screen. */
  get puesta(): boolean { return this.root.classList.contains('on'); }
  /** Lights the buttons of a person (input/llama.ts): how full her power is, whether it can be let go right now, and the button that answers what is coming at her. */
  luces(slot: number, u: number, ya: boolean, pide: Llamada | null): void {
    let otra = false; const t = performance.now();
    for (const q of this.botones) {
      if (q.slot !== slot) continue; const b = q.el.dataset.b, e = q.e, esp = b === 'special', llama = pide ? b === pide.btn : esp && ya, corre = !!pide?.ya && b === pide.btn;
      const lleno = esp ? Math.round(u * 24) / 24 : 0, listo = esp && u >= 1, fase = llama && Math.floor(t / (corre ? 130 : 260)) & 1 ? 1 : 0;
      if (e.lleno === lleno && e.listo === listo && e.pide === llama && e.ya === corre && e.fase === fase) continue;
      Object.assign(e, { lleno, listo, pide: llama, ya: corre, fase }); q.el.classList.toggle('listo', listo); q.el.classList.toggle('pide', llama); otra = true;
    }
    if (otra) this.pinta();
  }
  /** Debug: number of fingers currently tracked. */
  get active(): number { return this.ptrs.size; }
}
