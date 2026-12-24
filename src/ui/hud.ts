import { anchoLetrero, letrero, type Letra } from '../view/letras';
import { T_ES } from '../data/text.es';
import type { Match, Player } from '../core/state';
import { PITCH } from '../core/field';
import { T } from '../core/tuning';

/** The player of a team nearest to the ball (not the keeper unless he has it). */
const near = (m: Match, t: 0 | 1): Player | undefined => m.players.filter((p) => p.team === t && (p.role !== 'gk' || m.ball.owner === p.id)).sort((a, b) => Math.hypot(a.x - m.ball.x, a.y - m.ball.y) - Math.hypot(b.x - m.ball.x, b.y - m.ball.y))[0];
export const mmss = (s: number): string => { const t = Math.max(0, Math.ceil(s)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };

/** Score, clock, Barra Estrella, banners and the result panel. DOM over the canvas, so the text is sharp at any size. */
export class Hud {
  private root: HTMLElement;
  private el: Record<string, HTMLElement> = {};
  private last: Record<string, string> = {};
  private bannerTimer = 0;
  private hintTimer = 0;
  private flashTimer = 0;

  constructor() {
    const ui = document.getElementById('ui')!;
    this.root = document.createElement('div'); this.root.id = 'hud'; this.root.className = 'hidden';
    this.root.innerHTML = `
      <div class="sb"><div class="team t0"><b id="n0"></b></div><div class="score"><span id="s0">0</span><em>:</em><span id="s1">0</span></div><div class="team t1"><b id="n1"></b></div></div>
      <div class="clock" id="clock"></div>
      <div class="star left"><i id="bar0"></i><span>★</span></div><div class="star right"><i id="bar1"></i><span>★</span></div>
      <div class="racha l" id="ra0"></div><div class="racha r" id="ra1"></div>
      <div class="banner" id="banner"></div><div class="hint" id="hint"></div><div class="flash" id="flash"></div><button class="goon" id="goon" type="button">SEGUIR ▶</button>
      <div class="nes" id="nes"><div class="nb l"><i id="nlc"></i><b id="nln"></b><em id="nlp"></em></div><div class="nb c"><canvas id="mini" width="120" height="50"></canvas><b id="nclock"></b></div><div class="nb r"><i id="nrc"></i><b id="nrn"></b><em id="nrp"></em></div></div>`;
    ui.appendChild(this.root);
    for (const id of ['n0', 'n1', 's0', 's1', 'clock', 'bar0', 'bar1', 'ra0', 'ra1', 'banner', 'hint', 'flash', 'nes', 'nln', 'nlp', 'nlc', 'nrn', 'nrp', 'nrc', 'nclock', 'goon']) this.el[id] = this.root.querySelector('#' + id) as HTMLElement;
  }

  show(on: boolean): void { this.root.classList.toggle('hidden', !on); }
  /** While a cinematic plays the scoreboard and the bars step aside. */
  cinema(on: boolean): void { this.root.classList.toggle('cinema', on); }
  /** While the strip with the giant face is at the top of the screen, the scoreboard steps aside. */
  strip(on: boolean): void { this.root.classList.toggle('franja', on); }
  names(a: string, b: string): void { this.set('n0', a); this.set('n1', b); }
  private set(id: string, v: string): void { if (this.last[id] !== v) { this.last[id] = v; this.el[id].textContent = v; } }

  /** Canvas pixels the bottom bar covers (0 when it sits at the top, on touch screens where the buttons live at the bottom). */
  bottomInset(canvasH: number): number {
    const n = this.el.nes; if (!n || this.root.classList.contains('hidden') || getComputedStyle(n).position !== 'absolute' || n.offsetTop < window.innerHeight / 2) return 0;
    return Math.round((n.offsetHeight * canvasH) / Math.max(1, window.innerHeight));
  }
  private techoDe = ''; private techoEs: { x0: number; x1: number; y: number } | null = null;
  /** On touch screens the minimap hangs under the score: where it is, px of the pitch from the corner of the picture, so that no word is written under it. */
  techo(canvasW: number): { x0: number; x1: number; y: number } | null {
    const de = `${window.innerWidth}x${window.innerHeight}x${canvasW}`; if (de === this.techoDe) return this.techoEs;
    if (this.root.classList.contains('hidden')) return null;
    const b = this.el.nes.getBoundingClientRect(), k = canvasW / Math.max(1, window.innerWidth); this.techoDe = de;
    return (this.techoEs = b.top > window.innerHeight / 2 ? null : { x0: b.left * k, x1: b.right * k, y: b.bottom * k });
  }
  private miniT = 0;
  /** The bar of Nintendo World Cup: who you move and his place, the rival nearest to the ball, the minimap with every player and the clock. */
  private nes(m: Match): void {
    const me = m.players.find((p) => m.humans[0] && p.id === m.humans[0].id) ?? near(m, 0), them = near(m, 1);
    const pos = (p: Player | undefined): string => (p ? T_ES.hud.pos[p.role] : '');
    this.set('nln', me?.name ?? ''); this.set('nlp', pos(me)); this.set('nrn', them?.name ?? ''); this.set('nrp', pos(them));
    if (++this.miniT % 2) return;
    const c = (this.root.querySelector('#mini') as HTMLCanvasElement).getContext('2d')!, W = 120, H = 50, k = W / PITCH.w, ky = H / PITCH.d;
    c.fillStyle = '#2f7a3a'; c.fillRect(0, 0, W, H);
    c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(W / 2, 0, 1, H); c.strokeStyle = 'rgba(255,255,255,.55)'; c.strokeRect(0.5, 0.5, W - 1, H - 1);
    c.fillRect(0, H / 2 - 6, 2, 12); c.fillRect(W - 2, H / 2 - 6, 2, 12);
    for (const p of m.players) {
      const human = p.control === 'human';
      c.fillStyle = human ? '#7be3ff' : p.team === 0 ? '#ffe45c' : '#ff5e7e';
      const s = human ? 4 : 3; c.fillRect(Math.round(p.x * k - s / 2), Math.round(p.y * ky - s / 2), s, s);
    }
    c.fillStyle = '#ffffff'; c.fillRect(Math.round(m.ball.x * k - 1), Math.round(m.ball.y * ky - 1), 2, 2);
  }

  /** Px of the page to one of the pitch: the letters of the HUD have the same pixels as the match. */
  private get grano(): number { const g = document.querySelector<HTMLCanvasElement>('#game canvas'); return g && g.width ? g.clientWidth / g.width : 2; }
  /** La racha (core/lances.ts): how many good things in a row a team has done, as the combo of a fighting game, under its star bar (that fills faster meanwhile),
   *  and a line with the time that is left to do the next one. */
  private racha(m: Match): void {
    for (const t of [0, 1] as const) {
      const r = m.racha[t], n = r.n > 1 && m.t - r.t <= T.racha.gap && m.phase !== 'over' && m.phase !== 'penalties' ? r.n : 0, key = `ra${t}`, el = this.el[key];
      if (this.last[key] === String(n)) continue; this.last[key] = String(n);
      if (!n) { el.classList.remove('on'); continue; }
      const c = [0xffffff, 0xffe45c, 0xffa02e, 0xff5a3a][Math.min(3, n - 2)], k = this.grano, pon = (txt: string, L: Letra): HTMLCanvasElement => { const o = letrero(txt, L); o.style.width = `${Math.round(o.width * k)}px`; return o; }, q = document.createElement('i'); q.style.animationDuration = `${T.racha.gap}s`;
      // (the number, the word right under it, without the empty rows the letters keep for their accents, and the line of the time)
      const num = pon(`X${n}`, { k: 2, bandas: [0xffffff, c, c], tinta: 2, sombra: 2, inclina: 0.2 }), pal = pon('RACHA', { k: 1, bandas: [0xffffff, 0xffffff, c], tinta: 2, sombra: 1, inclina: 0.2 });
      num.style.marginTop = `${Math.round(-5 * k)}px`; pal.style.marginTop = `${Math.round(-9 * k)}px`; q.style.marginTop = `${Math.round(-2 * k)}px`; q.style.width = `${Math.round((pal.width - 8) * k)}px`;
      el.replaceChildren(num, pal, q);
      el.setAttribute('aria-label', `Racha de ${n}`); el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
    }
  }

  /** Cheap: only touches the DOM when a value changed. */
  update(m: Match): void {
    this.nes(m); this.racha(m);
    this.set('s0', String(m.score[0])); this.set('s1', String(m.score[1]));
    const left = m.phase === 'halftime' ? m.halfLength : m.halfLength - m.clock;
    this.set('clock', m.training ? 'Entrenamiento con Thor' : `${m.half === 1 ? T_ES.hud.half1 : T_ES.hud.half2}  ${mmss(left)}`);
    this.set('nclock', m.training ? '' : mmss(left));
    for (const t of [0, 1]) {
      const v = Math.round(m.bar[t]), el = this.el['bar' + t], key = `b${t}${v}`;
      if (this.last[key] === undefined) { this.last['bw' + t] = ''; this.last[key] = '1'; el.style.width = `${v}%`; el.parentElement!.classList.toggle('full', v >= 100); }
    }
  }

  banner(text: string, ms = 1400): void {
    if (!text) return;
    // Nintendo World Cup: the word in orange slanted letters on a black band (KICK OFF, GOAL!, THROW IN...), as big as the pixels of the match
    const b = this.el.banner, txt = text.toUpperCase(), r = this.grano;
    const L: Letra = { k: 2, bandas: [0xffffff, 0xffe45c, 0xff8a2a], tinta: 2, sombra: 2, inclina: 0.2 }, largo = anchoLetrero(txt, L) * r > window.innerWidth * 0.86, c = letrero(txt, largo ? { ...L, k: 1 } : L);
    b.style.setProperty('--placa', `${Math.round((largo ? 17 : 29) * r)}px`);   // (how tall the plate of the touch screens is, for these letters)
    c.className = 'let'; c.setAttribute('role', 'img'); c.setAttribute('aria-label', text); c.style.width = `${Math.round(c.width * r)}px`; b.replaceChildren(c);
    b.classList.add('show'); window.clearTimeout(this.bannerTimer);
    this.bannerTimer = window.setTimeout(() => b.classList.remove('show'), ms);
  }
  /** The button that ends the celebration of a goal while a person is celebrating it (her other buttons are her gestures). */
  goOn(on: boolean, click?: () => void): void {
    const b = this.el.goon; b.classList.toggle('show', on);
    if (click) b.onclick = (e) => { e.stopPropagation(); click(); };
  }
  /** `low`: at the foot of the screen, for a hint that must not cover the middle of the pitch. */
  hint(text: string, ms = 1200, sitio: '' | 'low' | 'clase' | 'clase bajo' = ''): void {
    const h = this.el.hint; h.textContent = text; h.classList.toggle('low', sitio === 'low'); h.classList.toggle('clase', sitio.startsWith('clase')); h.classList.toggle('bajo', sitio === 'clase bajo'); h.classList.add('show'); window.clearTimeout(this.hintTimer);
    this.hintTimer = window.setTimeout(() => h.classList.remove('show'), ms);
  }
  flash(ms = 70): void {
    const f = this.el.flash; f.classList.add('on'); window.clearTimeout(this.flashTimer);
    this.flashTimer = window.setTimeout(() => f.classList.remove('on'), ms);
  }
}
