import { icon } from './menuicons';
import { castMeta, castUrl, getCast, switchCast, type Cast } from '../view/cast';
import type Phaser from 'phaser';
import type { SaveStore } from '../save/save';
import { defaultSave } from '../save/save';
import type { MatchConfig } from '../app/controller';
import { FORMATION_IDS, FORMATIONS } from '../core/field';
import { lineup } from '../core/teams';
import { KINGDOMS, kingdomOf, type Kingdom } from '../data/kingdoms';
import { cupInProgress, cupKingdom, startCup } from '../app/cup';
import { outfitsFor, PRIZES, xpToNext } from '../app/progress';
import { onFullscreenButton } from '../app/fullscreen';
import { BONUS_XP, ALL_BONUS_XP, dailyOf, rollDay } from '../app/daily';
import { bindGuide, defaultTab, guideHtml, type Tab } from './guide';
import { services } from '../app/services';
import type { TouchUI } from '../input/touch';
import type { CharId, Species } from '../core/types';
import { asset } from '../asset';
import { Escena, type Fondo } from './escena';
import { HEROES } from './portada';
import { letrasHtml, LETRERO, nes } from './lienzo';
import { mueveFoco, senas, type Flecha, masAbajo } from './foco';

type Name = 'title' | 'main' | 'quick' | 'cup' | 'vitrina' | 'settings' | 'training' | 'daily' | 'guide';
export interface ScreenDeps {
  game: Phaser.Game; store: SaveStore; touch: TouchUI;
  cfg: () => MatchConfig; setCfg: (c: MatchConfig) => void;
  play: (cfg: MatchConfig) => void;
  /** Starts the training session with Thor (M12). */
  train: (players: 1 | 2, drill: 'todo' | 'penal') => void;
  credits: () => void;
}

const NAMES: Record<string, string> = { papa: 'Papá', mama: 'Mamá', sophie: 'Sophie', alana: 'Alana', juandi: 'Juandi', thor: 'Thor' };
const FAM = ['sophie', 'alana', 'papa', 'mama', 'juandi', 'thor'] as const;
/** The place of each kingdom in TIERRAS (ui/portada.ts). */
const TIERRA: Record<string, number> = { bosque: 0, arrecife: 1, nubes: 2, volcan: 3 };
const POR: Record<string, string> = { gk: 'POR', def: 'DEF', mid: 'MED', fwd: 'DEL' };
const DIFS = [{ v: 'tranquilos', label: 'Tranquilos' }, { v: 'normales', label: 'Normales' }, { v: 'campeones', label: 'Campeones' }];
const ATRAS = '<svg viewBox="0 0 14 12" shape-rendering="crispEdges" aria-hidden="true"><path fill="#1a1230" d="M5 0h3v3h6v6H8v3H5v-1H4v-1H3V9H2V8H1V7H0V5h1V4h1V3h1V2h1V1h1z"/><path fill="#ffd447" d="M6 1h1v3h6v4H7v3H6v-1H5V9H4V8H3V7H2V5h1V4h1V3h1V2h1z"/><path fill="#fff6b8" d="M6 1h1v3h6v1H4V4h1V3h1z"/></svg>';
const CANDADO = '<svg class="cand" viewBox="0 0 10 11" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="M3 0h4v1H3zM2 1h2v4H2zM6 1h2v4H6zM1 5h8v6H1z"/><path fill="#1a1230" d="M4 7h2v2H4z"/></svg>';
/** A shirt in one of the three outfits. */
const CAMISA = (col: string, o: string, k: string): string => `<svg viewBox="0 0 14 12" shape-rendering="crispEdges" aria-hidden="true">${o === 'arcoiris' ? `<defs><linearGradient id="arco${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff4a4a"/><stop offset=".25" stop-color="#ffb02e"/><stop offset=".45" stop-color="#fff04a"/><stop offset=".65" stop-color="#4be05a"/><stop offset=".85" stop-color="#3aa0ff"/><stop offset="1" stop-color="#a45cff"/></linearGradient></defs>` : ''}<path fill="${o === 'base' ? col : o === 'arcoiris' ? `url(#arco${k})` : '#2a2f7a'}" d="M4 0h1v1h4V0h1v1h1v1h2v3h-2v1h-1v6H4V6H3V5H1V2h2V1h1z"/>${o === 'estrellas' ? '<path fill="#ffe45c" d="M6 4h2v1h1v1H8v1H6V6H5V5h1zM5 9h1v1H5zM9 8h1v1H9zM2 3h1v1H2zM11 3h1v1h-1z"/>' : ''}</svg>`;
/** The colour of the shirt of each one (view/outfit.ts). */
const ROPA: Record<string, string> = { papa: '#2f6df5', mama: '#ff86b2', sophie: '#2cc46a', alana: '#ff3fa4', juandi: '#2158e4' };

/** The screens of the game: title, main menu, quick match, Cup, showcase, settings, practice, challenges and guide. What is alive behind them and
 *  inside their boxes is painted by ui/escena.ts. */
export class Screens {
  private ui = document.getElementById('ui')!;
  private el: HTMLElement | null = null;
  private stack: Name[] = [];
  private cur: Name | null = null;
  private onKey = (e: KeyboardEvent): void => this.key(e);
  private gst: { tab: Tab; two: boolean; easy: boolean } = { tab: defaultTab(), two: false, easy: false };
  /** The living picture behind every screen (ui/escena.ts), and whether the opening goes before the title the next time. */
  private escena: Escena | null = null; intro = false;

  constructor(private d: ScreenDeps) { window.addEventListener('keydown', this.onKey); this.ui.classList.add('nesui'); }

  get current(): Name | null { return this.cur; }
  close(): void { this.escena?.para(); this.el?.remove(); this.el = null; this.cur = null; this.stack = []; }
  private vida(): Escena { return this.escena ?? (this.escena = new Escena(this.d.game)); }

  show(n: Name, push = true): void {
    // the same screen made again after a choice: it stays where it was, with the focus on what was chosen
    const sigue = this.cur === n && !!this.el, y = sigue ? this.el!.querySelector('.cuerpo')?.scrollTop ?? 0 : 0, foco = sigue ? senas(document.activeElement, this.el!) : '';
    if (push && this.cur && this.cur !== n && n !== 'main') this.stack.push(this.cur);
    if (n === 'main') this.stack = [];
    this.el?.remove();
    const E = this.vida(), dentro = n !== 'title' && n !== 'main', el = document.createElement('div'); E.pxs(); el.className = `screen menu2 m-${n}${dentro ? ' dentro' : ''}${sigue ? '' : ' entra'}`; el.id = `s-${n}`;
    this.el = el; this.cur = n;
    el.innerHTML = this[n]();
    this.ui.appendChild(el);
    this.bind(n, el);
    const cu = el.querySelector<HTMLElement>('.cuerpo');
    if (dentro) { if (cu) { cu.scrollTop = y; masAbajo(cu); } E.dentro(el, this.fondo(n), !sigue); if (cu && y) cu.scrollTop = y; } else this.liven(n, el);
    const f = (foco ? el.querySelector<HTMLElement>(foco) : null) ?? (sigue ? null : el.querySelector<HTMLElement>('[data-focus]')); f?.focus({ preventScroll: true });
    services.audio?.ui?.('tap');
  }
  back(): void { const p = this.stack.pop(); this.show(p ?? 'main', false); }
  /** What goes behind each screen, and who looks over its boxes. */
  private fondo(n: Name): Fondo {
    const c = this.d.cfg(), s = this.d.store.data, col = (HEROES[n] ?? HEROES.quick).col, gente = ['sophie', 'papa', 'alana', 'mama', 'juandi', 'thor'], once = (sp: string): string[] => [1, 2, 3, 4, 5].map((i) => `riv_${sp}_${i}`);
    if (n === 'quick') { const cap = c.chars[0], five = lineup(c.squad) as string[]; return { tierra: TIERRA[kingdomOf(c.rival as Species).id], col, gente: cap ? [cap, ...five.filter((x) => x !== cap)] : five, rivales: once(c.rival) }; }
    if (n === 'cup') { const k = cupKingdom(s); return { tierra: TIERRA[k.id], col, gente, rivales: cupInProgress(s) ? once(k.species) : undefined }; }
    return { tierra: ({ training: 0, settings: 1, daily: 2, guide: 0 } as Record<string, number>)[n] ?? 2, col, gente, rayos: n === 'vitrina' };
  }

  // ------------------------------------------------------------------ helpers
  private av(id: string, scale = 2, extra = ''): string {
    if (scale === 2 && window.innerHeight < 520) scale = 1;
    // somebody standing, facing us, cut out of his sheet: whole pixels of the screen for each of his keep them square
    const nid = /^riv_[a-z]+$/.test(id) ? `${id}_1` : id, nm = castMeta(this.d.game, nid); if (!nm) return '';
    const d = window.devicePixelRatio || 1, c = nm.cell[0], k = Math.round((scale <= 1 ? 1 : c >= 48 ? 2 : 3) * d) / d, st = nm.anims.idle_down?.start ?? 0, col = st % nm.cols, row = Math.floor(st / nm.cols), s = c * k;
    // the cells of the new sheets have room for a leg stretched to the side: the window only shows the middle of them
    const mx = nm.estilo ? 6 : 0, top = nm.estilo ? 4 : 0, low = nm.estilo ? 2 : 0;
    return `<i class="av ${extra}" style="width:${(c - 2 * mx) * k}px;height:${(c - top - low) * k}px;background-image:url(${castUrl(nid)});background-size:${nm.cols * s}px auto;background-position:-${col * s + mx * k}px -${row * s + top * k}px"></i>`;
  }
  avatar(id: string, scale: number): string { return this.av(id, scale); }
  /** Only his head, to choose somebody. */
  private cabeza(id: string): string {
    const m = castMeta(this.d.game, id); if (!m) return ''; const c = m.cell[0], st = m.anims.idle_down?.start ?? 0, w = 26, h = 22, x = (st % m.cols) * c + (c - w) / 2, y = Math.floor(st / m.cols) * c + m.pivot[1] - (m.alto ?? 38) - 1;
    return `<i class="cab" style="--w:${w};--h:${h};--x:${x};--y:${y};--a:${m.cols * c};background-image:url(${castUrl(id)})"></i>`;
  }
  private head(title: string): string { return `<div class="mhead"><button class="btn back" data-act="back" aria-label="Atrás">${ATRAS}</button><h2 class="oculto">${title}</h2>${letrasHtml(title.toUpperCase(), LETRERO)}</div>`; }
  /** A box with its name on a ribbon, and a row of it: what it is and what can be chosen. */
  private caja(cls: string, titulo: string, ic: string, dentro: string): string { return `<section class="cj ${cls}"><h3 class="tt">${icon(ic)}${titulo}</h3>${dentro}</section>`; }
  private fila(label: string, control: string, ic = '', cls = ''): string { return `<div class="fila ${cls}"><span class="lb">${icon(ic)}${label}</span>${control}</div>`; }
  /** How a team plays, with the face of its captain. */
  private asi(k: Kingdom): string { return `<div class="ficha"><i class="vivo" data-v="rival:${k.species}"></i><b>${k.team}</b><span>${k.name}</span><p>${k.style}</p></div>`; }
  private pie(b: string): string { return `<div class="mfoot">${b}</div>`; }
  private chips<T>(id: string, opts: { v: T; label: string }[], sel: T, cls = ''): string { return `<div class="chips ${cls}" id="${id}">${opts.map((o, i) => `<button class="chip-o${o.v === sel ? ' sel' : ''}" data-i="${i}" aria-pressed="${o.v === sel}">${o.label}</button>`).join('')}</div>`; }

  // ------------------------------------------------------------------ screens
  /** The title. The picture (the family, the logo, the invitation to begin) is drawn by ui/escena.ts: here is what it says, for whoever does
   *  not see it, and who it is for. */
  private title(): string {
    return `<h1 class="nlogo oculto"><span class="t1">FÚTBOL</span> <span class="t2">FAMILIA GG</span> <span class="t3">COPA DE LOS CUATRO REINOS</span></h1><div class="tap oculto" data-focus tabindex="0" role="button">${this.invita()}</div><div class="ver"><span>© 2026 FAMILIA GG</span> <span>PARA SOPHIE, ALANA Y JUANDI</span></div>`;
  }
  private invita(): string { return typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches ? 'TOCA PARA JUGAR' : 'PRESIONA START'; }

  /** Puts the living picture behind the title or the main menu. */
  private liven(n: Name, el: HTMLElement): void {
    const E = this.vida(); E.aviso = this.invita(); E.vista = () => { this.d.store.data.stats.intro = true; this.d.store.save(); };
    E.quieta = this.d.store.data.settings.reducedMotion;
    if (n === 'title') { E.monta(el, this.intro && !E.quieta ? 'espera' : 'titulo'); this.intro = false; return; }
    E.monta(el, 'menu', el.querySelector<HTMLElement>('.side'));
    // whoever goes with the option that is chosen steps forward
    const mira = (e: Event): void => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-act]'); if (b?.dataset.act) E.opcion(b.dataset.act); };
    el.addEventListener('focusin', mira); el.addEventListener('pointerover', mira);
  }

  private main(): string {
    const s = this.d.store.data, cupSub = cupInProgress(s) ? `SIGUE: ${cupKingdom(s).name.toUpperCase()}` : s.trophies.copa > 0 ? `CAMPEONES X${s.trophies.copa}` : '4 REINOS';
    const b = (act: string, label: string, sub: string, focus = false, ic = ''): string => `<button class="mbtn" data-act="${act}"${focus ? ' data-focus' : ''}><span class="tx"><b>${nes(label)}</b><em>${nes(sub)}</em></span>${icon(ic)}</button>`;
    return `<div class="side"><div class="mini-logo"><b>FÚTBOL</b><span>FAMILIA GG</span></div>
      <div class="nbox">
      ${b('quick', 'PARTIDO RÁPIDO', '1 O 2 JUGADORES', true, 'play')}
      ${b('cup', 'LA COPA', cupSub, false, 'copa')}
      ${b('training', 'ENTRENAMIENTO', 'CON THOR', false, 'entreno')}
      ${b('vitrina', 'VITRINA', `${Object.values(s.trophies).slice(0, 4).filter(Boolean).length}/4 COPAS`, false, 'vitrina')}
      ${b('settings', 'AJUSTES', 'SONIDO Y CONTROLES', false, 'ajustes')}</div></div>
      <div class="corner"><div class="cbtns"><button class="chip-o" data-act="guide">${icon('guia')}<span>${nes('CÓMO SE JUEGA')}</span></button><button class="chip-o" data-act="fs">${icon('pantalla')}PANTALLA COMPLETA</button></div>${this.dailyCard()}</div>`;
  }

  /** The little card of the main menu: today's three challenges, each with its picture. */
  private dailyCard(): string {
    const d = this.d.store.data; rollDay(d); const todos = d.daily.done.every(Boolean);
    const tres = dailyOf(d.daily.date).map((df, i) => `<span class="${d.daily.done[i] ? 'on' : ''}"><i class="vivo" data-v="logro:${df.id}:${d.daily.done[i] ? 'done' : ''}"></i></span>`).join('');
    return `<button class="dcard${todos ? ' all' : ''}" data-act="daily"><b class="tt">Desafíos del día</b><span class="tres">${tres}</span><em>${d.daily.streak > 0 ? `Racha ${d.daily.streak}` : '+XP para todos'}</em></button>`;
  }

  private guide(): string {
    return `${this.head('Cómo se juega')}<div class="cuerpo gwrap"><section class="cj guia${this.gst.tab === 'trucos' ? ' solo' : ''}">${guideHtml(this.gst.tab, this.gst)}</section></div>${this.pie('<button class="btn primary go" data-act="quick" data-focus>JUGAR UN PARTIDO</button>')}`;
  }

  private daily(): string {
    const s = this.d.store.data; rollDay(s);
    const rows = dailyOf(s.daily.date).map((df, i) => {
      const have = s.daily.progress[i], done = s.daily.done[i], pct = Math.round((have / df.need) * 100);
      return `<div class="cj dr${done ? ' done' : ''}"><i class="vivo" data-v="logro:${df.id}:${done ? 'done' : ''}"></i><div class="dt"><b>${df.text}</b><div class="xp"><i style="width:${pct}%"></i></div></div><em>${done ? `¡LISTO!<small>+${BONUS_XP} XP</small>` : `${have}/${df.need}<small>+${BONUS_XP} XP</small>`}</em></div>`;
    }).join('');
    const r = s.daily.streak;
    return `${this.head('Desafíos del día')}<div class="cuerpo dwrap"><div class="retos">${rows}</div>
      <section class="cj premio"><h3 class="tt">${icon('estrella')}Los tres hoy</h3><p>Cumple los tres y toda la familia gana <b>+${ALL_BONUS_XP} XP</b> más y un día de racha. Valen los partidos rápidos y los de la Copa.</p><div class="racha"><span class="llamas">${[0, 1, 2, 3, 4, 5, 6].map((i) => `<i class="${i < Math.min(7, r) ? 'on' : ''}"></i>`).join('')}</span><b>${r > 0 ? nes(`${r} ${r === 1 ? 'DÍA' : 'DÍAS'} DE RACHA`) : '¡HOY EMPIEZA LA RACHA!'}</b></div></section></div>
      ${this.pie('<button class="btn primary go" data-act="quick" data-focus>JUGAR UN PARTIDO</button>')}`;
  }

  /** The Waiting Room of Nintendo World Cup: the formation on a little pitch with the five and Thor (tap two to swap their places), the formation and
   *  the strategy of the mates. */
  private swapSel: number | null = null;
  private squadHtml(c: MatchConfig, reino = 'mapache'): string {
    const form = c.formation ?? '2-1-2', order = lineup(c.squad), st = c.strategy ?? { atk: 'mixto', def: 'mixto' };
    const spots = FORMATIONS[form].map((sp, i) => { const id = i === 0 ? 'thor' : order[i - 1]; return `<button class="spot${this.swapSel === i ? ' sel' : ''}${i === 0 ? ' gk' : ''}" data-slot="${i}" aria-label="${NAMES[id]}, ${POR[sp.role]}"><b>${NAMES[id]}</b><em>${POR[sp.role]}</em></button>`; }).join('');
    return `<div class="wroom" id="squad"><div class="board${this.swapSel !== null ? ' elige' : ''}"><i class="vivo" data-v="tablero:${form}:${order.join('.')}:${reino}:${this.swapSel ?? -1}"></i>${spots}</div>
      <div class="wopts"><p class="pista">${this.swapSel !== null ? `¿Con quién cambia <b>${NAMES[order[this.swapSel - 1]]}</b>?` : 'Toca dos para cambiarlos de puesto'}</p>${this.fila('Formación', this.chips('form', FORMATION_IDS.map((f) => ({ v: f, label: f })), form))}
      ${this.fila('Ataque', this.chips('atk', [{ v: 'pase', label: 'Pases' }, { v: 'mixto', label: 'Mixto' }, { v: 'gambeta', label: 'Gambeta' }], st.atk))}
      ${this.fila('Defensa', this.chips('defs', [{ v: 'marcar', label: 'Marcar' }, { v: 'mixto', label: 'Mixto' }, { v: 'barrer', label: 'Barrida' }], st.def))}</div></div>`;
  }
  private climaHtml(c: MatchConfig): string { return this.fila('Clima', this.chips('wx', [{ v: 'sol', label: 'Sol' }, { v: 'lluvia', label: 'Lluvia' }, { v: 'viento', label: 'Viento' }], c.weather ?? 'sol')); }

  private quick(): string {
    const c = this.d.cfg(), s = this.d.store.data, k = kingdomOf(c.rival as Species), ctl = [{ v: 'easy', label: 'Fáciles' }, { v: 'full', label: 'Completos' }], cap = s.settings.captain, five = lineup(c.squad);
    if (!five.includes(c.chars[0] as never)) c.chars[0] = five[0] as CharId;
    const rivales = KINGDOMS.map((q, i) => `<button class="card k${q.species === c.rival ? ' sel' : ''}" data-i="${i}" style="--kc:${q.color}" aria-pressed="${q.species === c.rival}"><i class="vivo" data-v="postal:${q.species}:${q.species === c.rival ? 'sel' : ''}"></i><b>${q.team}</b>${s.trophies[q.id] ? `<u>${icon('copa')}</u>` : ''}</button>`).join('');
    return `${this.head('Partido rápido')}<div class="cuerpo rapido">
      ${this.caja('rival', 'Rival', 'copa', `<div class="rv"><div class="cards" id="kingdoms">${rivales}</div>${this.asi(k)}</div>`)}
      ${this.caja('equipo', 'Tu equipo', 'entreno', this.squadHtml(c, c.rival))}
      <div class="cj reglas"><h3 class="tt">${icon('play')}El partido</h3>
        ${this.fila('Jugadores', this.chips('players', [{ v: 1, label: '1 solo' }, { v: 2, label: '2 juntos' }, { v: 3, label: '1 contra 1' }], c.players === 1 ? 1 : c.versus ? 3 : 2))}
        ${this.fila('Nivel', this.chips('diff', DIFS, c.difficulty as string))}
        ${this.fila(c.players === 2 ? 'Botones J1' : 'Botones', this.chips('c0', ctl, c.controls[0] as string))}
        ${c.players === 2 ? this.fila('Botones J2', this.chips('c1', ctl, c.controls[1] as string)) : ''}
        ${this.fila('Manejas', this.chips('cap', [{ v: false, label: 'Al del balón' }, { v: true, label: 'Capitán' }], cap))}
        ${cap ? this.fila(c.players === 2 && !c.versus ? 'Capitán J1' : 'Capitán', this.chips('capwho', five.map((id) => ({ v: id as string, label: `${this.cabeza(id)}<span>${NAMES[id]}</span>` })), c.chars[0] ?? 'sophie', 'caras'), '', 'alta') : ''}
        ${this.fila('Duración', this.chips('half', [{ v: 60, label: '1:00' }, { v: 90, label: '1:30' }, { v: 120, label: '2:00' }], c.half))}
        ${this.fila('Hora', this.chips('time', [{ v: 'auto', label: 'Del reino' }, { v: 'day', label: 'Día' }, { v: 'sunset', label: 'Tarde' }, { v: 'night', label: 'Noche' }], (c.time ?? 'auto') as string))}
        ${this.climaHtml(c)}</div>
      </div>${this.pie('<button class="btn primary go" data-act="play" data-focus>¡A JUGAR!</button>')}`;
  }

  private cup(): string {
    const s = this.d.store.data, prog = cupInProgress(s), stage = s.cup.stage, k = cupKingdom(s), dif = DIFS.find((q) => q.v === s.cup.difficulty)!.label;
    const st = KINGDOMS.map((q, i) => {
      const done = prog ? i < stage : false, cur = prog ? i === stage : i === 0, sello = done ? '¡GANADA!' : cur ? (prog ? 'SIGUE' : 'EMPIEZA') : i === 3 ? 'FINAL' : CANDADO;
      return `<div class="cj st${done ? ' done' : cur ? ' cur' : ' lock'}" style="--kc:${q.color}"><i class="vivo" data-v="reino:${q.species}:${done ? 'done' : cur ? 'cur' : 'lock'}"></i><span class="num">${i + 1}</span><span class="sello">${sello}</span><b>${q.team}</b><em>${q.name}</em></div>`;
    }).join('');
    const que = `${this.asi(k)}${s.trophies.copa > 0 ? `<p class="gr">★ Ya son campeones <b>x${s.trophies.copa}</b> ★</p>` : ''}${prog ? `<p>Nivel <b>${dif}</b>. Si empatan hay gol de oro y después penales.</p>` : `<p>Gánales a los cuatro reinos, uno tras otro. Si empatan hay gol de oro y después penales.</p>${this.fila('Nivel', this.chips('cdiff', DIFS, s.cup.difficulty as string))}`}${this.climaHtml(this.d.cfg())}`;
    return `${this.head('La Copa')}<div class="cuerpo copa"><div class="path">${st}</div>
      ${this.caja('info', prog ? 'Lo que viene' : 'El primero', 'copa', que)}
      ${this.caja('equipo', 'Tu equipo', 'entreno', this.squadHtml(this.d.cfg(), k.species))}</div>
      ${this.pie(prog ? '<button class="btn primary go" data-act="cupgo" data-focus>CONTINUAR</button><button class="btn" data-act="cupnew">Nueva Copa</button>' : '<button class="btn primary go" data-act="cupnew" data-focus>¡EMPEZAR LA COPA!</button>')}`;
  }

  private vitrina(): string {
    const s = this.d.store.data, r = s.records;
    const gente = FAM.map((c) => {
      const cs = s.characters[c], nx = xpToNext(cs.xp), pct = nx ? Math.round((nx.into / nx.need) * 100) : 100, puede = outfitsFor(cs.level);
      const ropa = c === 'thor' ? `<span class="paradas"><b>${r.thorSaves}</b> atajadas</span>` : (['base', 'arcoiris', 'estrellas'] as const).map((o) => { const si = puede.includes(o), n = o === 'base' ? 'Normal' : o === 'arcoiris' ? 'Arcoíris' : 'Estrellas'; return `<button class="traje${cs.outfit === o ? ' sel' : ''}${si ? '' : ' off'}" data-outfit="${c}:${o}" aria-label="Traje ${n} de ${NAMES[c]}${si ? '' : `, se gana en el nivel ${o === 'arcoiris' ? 2 : 4}`}" ${si ? '' : 'disabled'}>${CAMISA(ROPA[c], o, c)}${si ? '' : `<u>Nv${o === 'arcoiris' ? 2 : 4}</u>`}</button>`; }).join('');
      return `<div class="vc"><i class="vivo" data-v="ficha:${c}:${cs.outfit}:${cs.level}"></i><div class="vt"><div class="vn"><b>${NAMES[c]}</b><span class="lv">Nv${cs.level}</span></div><div class="xp"><i style="width:${pct}%"></i></div><small>${nx ? `Faltan ${nx.need - nx.into} XP` : '¡Nivel máximo!'}</small><div class="trajes">${ropa}</div></div></div>`;
    }).join('');
    const tro = KINGDOMS.map((k) => `<div class="tro${s.trophies[k.id] ? ' got' : ''}">${k.trophy.replace(/^Copa (del|de las) /, '')}</div>`), grande = `<div class="bigcup${s.trophies.copa > 0 ? ' got' : ''}">Gran Copa${s.trophies.copa > 0 ? ` x${s.trophies.copa}` : ''}</div>`;
    const recs = ([[r.matches, 'partidos'], [r.goals, 'goles'], [r.specialGoals, 'con poder'], [r.thorSaves, 'atajadas'], [r.biggestWin, 'mayor goleada']] as [number, string][]).map(([n, t]) => `<div><b>${n}</b><span>${t}</span></div>`).join('');
    return `${this.head('Vitrina')}<div class="cuerpo vitrina">${this.caja('gente', 'La familia', 'entreno', `<div class="fichas">${gente}</div>`)}
      ${this.caja('copas', 'Las copas', 'copa', `<i class="vivo" data-v="estante:${KINGDOMS.filter((k) => s.trophies[k.id]).map((k) => k.id).join('.')}:${s.trophies.copa}"></i><div class="tros">${tro[0]}${tro[1]}${grande}${tro[2]}${tro[3]}</div>`)}
      <div class="lado">${this.caja('records', 'Récords', 'progreso', `<div class="recs">${recs}</div>`)}
      ${this.caja('premios', 'Lo que se gana al subir', 'estrella', `<div class="prizes">${Object.entries(PRIZES).map(([l, p]) => `<span><b>Nv${l}</b>${p}</span>`).join('')}</div>`)}</div></div>`;
  }

  private settings(): string {
    const st = this.d.store.data.settings, pct = (v: number): number => Math.round(v * 100), si = [{ v: true, label: 'Sí' }, { v: false, label: 'No' }];
    const slider = (id: string, label: string, ic: string, v: number): string => this.fila(label, `<div class="desliza"><input type="range" id="${id}" min="0" max="100" step="5" value="${pct(v)}" style="--v:${pct(v)}%" aria-label="${label}"><b id="${id}v">${pct(v)}</b></div>`, ic);
    return `${this.head('Ajustes')}<div class="cuerpo ajustes">
      <div class="lado">${this.caja('sonido', 'Sonido', 'sonido', `${slider('music', 'Música', 'musica', st.music)}${slider('sfx', 'Efectos', 'efectos', st.sfx)}${slider('crowd', 'Público', 'publico', st.crowd)}
        ${this.fila('Narrador', this.chips('narr', [{ v: true, label: 'Con voz' }, { v: false, label: 'Sin voz' }], st.narrator), 'narrador')}
        ${this.fila('Todo', this.chips('muted', [{ v: false, label: 'Con sonido' }, { v: true, label: 'Silencio' }], st.muted), 'sonido')}`)}
      ${this.caja('controles', 'Controles', 'botones', `${this.fila('Botones en pantalla', this.chips('touchmode', [{ v: 'auto', label: 'Solos' }, { v: 'on', label: 'Siempre' }, { v: 'off', label: 'Nunca' }], st.touchControls as string), 'botones')}
        ${this.fila('Se ven', this.chips('look', [{ v: 'suave', label: 'Suaves' }, { v: 'minimo', label: 'Casi nada' }, { v: 'normal', label: 'Sólidos' }], st.touchLook as string), 'tapan')}
        ${this.fila('Jugador 2', this.chips('mirror', [{ v: false, label: 'Normal' }, { v: true, label: 'Espejo' }], st.mirrorP2), 'espejo')}
        ${this.fila('Vibración', this.chips('vibra', si, st.vibra), 'vibra')}`)}</div>
      <div class="lado">${this.caja('juego', 'El juego', 'play', `${this.fila('Muñecos', this.chips('cast', [{ v: 'nuevos', label: 'Nuevos' }, { v: 'clasicos', label: 'Los de antes' }], getCast() as string), 'entreno')}
        ${this.fila('Velocidad', this.chips('speed', [{ v: 'calma', label: 'Tranquila' }, { v: 'nekketsu', label: 'Nekketsu' }, { v: 'turbo', label: 'Rápida' }], st.speed as string), 'velocidad')}
        ${this.fila('Trampas', this.chips('traps', si, st.traps), 'trampas')}
        ${this.fila('Repetir los goles', this.chips('replay', si, st.replay), 'repeticion')}
        ${this.fila('Destellos y sacudidas', this.chips('calma', [{ v: false, label: 'Con todo' }, { v: true, label: 'Suaves' }], st.reducedMotion), 'destello')}`)}
      ${this.caja('mas', 'Más', 'ayuda', `<div class="botonera"><button class="btn chico" data-act="guide">${icon('guia')}Cómo se juega</button><button class="btn chico" data-act="apertura">${icon('play')}Ver la apertura</button><button class="btn chico" data-act="credits">${icon('estrella')}Créditos</button><button class="btn chico danger" data-act="wipe">${icon('progreso')}<span>Borrar todo</span></button></div>`)}</div></div>`;
  }

  private training(): string {
    const c = this.d.cfg(), que = c.drill ?? 'todo', reto = (v: 'todo' | 'penal', i: number, t: string, d: string): string => `<button class="chip-o reto${que === v ? ' sel' : ''}" data-i="${i}" aria-pressed="${que === v}"><i class="vivo" data-v="reto:${v}:${que === v ? 'sel' : ''}"></i><b>${t}</b><span>${d}</span></button>`;
    return `${this.head('Entrenamiento')}<div class="cuerpo practica">
      <section class="cj que"><h3 class="tt">${icon('entreno')}Qué practicar</h3><div class="retos2" id="tdrill">${reto('todo', 0, 'Todos los retos', 'Pases, tiros y tu poder, sin tiempo')}${reto('penal', 1, 'Penales', 'Uno tras otro contra Thor')}</div></section>
      ${this.caja('equipo', 'Tu equipo', 'play', this.squadHtml(c))}
      ${this.caja('cuantos', 'La práctica', 'play', `${this.fila('Jugadores', this.chips('tplayers', [{ v: 1, label: '1 solo' }, { v: 2, label: '2 juntos' }], c.players as number))}${this.climaHtml(c)}`)}</div>
      ${this.pie('<button class="btn primary go" data-act="trainGo" data-focus>¡A ENTRENAR!</button>')}`;
  }

  // ------------------------------------------------------------------ behaviour
  private bind(n: Name, el: HTMLElement): void {
    const c = this.d.cfg(), store = this.d.store, set = (): void => this.d.setCfg(c);
    const redraw = (): void => this.show(n, false);
    const chips = (id: string, f: (i: number) => void): void => { el.querySelectorAll(`#${id} .chip-o`).forEach((b) => b.addEventListener('click', () => { f(Number((b as HTMLElement).dataset.i)); redraw(); })); };
    el.addEventListener('click', (e) => {
      const t = (e.target as HTMLElement).closest('[data-act]') as HTMLElement | null;
      if (n === 'title') { if (this.escena?.toca() !== false) this.show('main'); return; }
      if (!t) return;
      const act = t.dataset.act!;
      switch (act) {
        case 'back': this.back(); break;
        case 'quick': case 'cup': case 'vitrina': case 'settings': case 'training': case 'daily': case 'guide': this.show(act as Name); break;
        case 'fs': void onFullscreenButton(); break;
        case 'credits': this.d.credits(); break;
        case 'apertura': this.show('title', false); this.escena?.empieza(); break;
        case 'play': services.audio?.unlock(); services.audio?.play('go'); this.d.play({ ...c, seed: (Date.now() & 0xffff) + 1, ff: 1, autoplay: null, cup: false, knockout: false, training: false, drill: undefined, arc: 0 }); break;
        case 'trainGo': this.d.train(c.players, c.drill ?? 'todo'); break;
        case 'cupnew': startCup(store.data, store.data.cup.difficulty); store.save(); this.cupMatch(); break;
        case 'cupgo': this.cupMatch(); break;
        case 'wipe': {
          // twice, so nobody loses everything with one finger
          const tx = t.querySelector('span')!; if (t.classList.contains('seguro')) { Object.assign(store.data, defaultSave()); store.save(); redraw(); break; }
          t.classList.add('seguro'); tx.textContent = '¿Seguro? Toca otra vez'; window.setTimeout(() => { if (t.isConnected) { t.classList.remove('seguro'); tx.textContent = 'Borrar todo'; } }, 3500); break;
        }
      }
    });
    if (n === 'guide') bindGuide(el, this.gst, () => this.show('guide', false));
    el.querySelectorAll('[data-outfit]').forEach((b) => b.addEventListener('click', () => { const [id, o] = (b as HTMLElement).dataset.outfit!.split(':'); store.data.characters[id as CharId].outfit = o as 'base'; store.save(); redraw(); }));
    chips('players', (i) => { c.players = i === 0 ? 1 : 2; c.versus = i === 2; set(); });
    chips('tplayers', (i) => { c.players = i === 0 ? 1 : 2; set(); });
    chips('tdrill', (i) => { c.drill = (['todo', 'penal'] as const)[i]; set(); });
    chips('c0', (i) => { c.controls[0] = i === 0 ? 'easy' : 'full'; set(); this.persist(); });
    chips('c1', (i) => { c.controls[1] = i === 0 ? 'easy' : 'full'; set(); this.persist(); });
    chips('cap', (i) => { store.data.settings.captain = i === 1; c.captain = i === 1; store.save(); set(); });
    chips('capwho', (i) => { const ids = lineup(c.squad); c.chars[0] = ids[i] as CharId; if (c.chars[1] === c.chars[0]) c.chars[1] = ids.find((x) => x !== c.chars[0]) as CharId; set(); });
    chips('diff', (i) => { c.difficulty = (['tranquilos', 'normales', 'campeones'] as const)[i]; set(); this.persist(); });
    chips('cdiff', (i) => { store.data.cup.difficulty = (['tranquilos', 'normales', 'campeones'] as const)[i]; store.save(); });
    chips('half', (i) => { c.half = [60, 90, 120][i]; set(); this.persist(); });
    chips('time', (i) => { c.time = ([undefined, 'day', 'sunset', 'night'] as const)[i]; set(); });
    el.querySelectorAll('#squad .spot[data-slot]').forEach((b) => b.addEventListener('click', () => {
      const i = Number((b as HTMLElement).dataset.slot);
      if (i === 0) return;   // Thor always keeps the goal
      if (this.swapSel === null || this.swapSel === i) { this.swapSel = this.swapSel === i ? null : i; redraw(); return; }
      const o = lineup(c.squad), a = this.swapSel - 1, z = i - 1; [o[a], o[z]] = [o[z], o[a]]; c.squad = o; this.swapSel = null; set(); services.audio?.play('pass'); redraw();
    }));
    chips('form', (i) => { c.formation = FORMATION_IDS[i]; set(); });
    chips('atk', (i) => { c.strategy = { ...(c.strategy ?? { atk: 'mixto', def: 'mixto' }), atk: (['pase', 'mixto', 'gambeta'] as const)[i] }; set(); });
    chips('defs', (i) => { c.strategy = { ...(c.strategy ?? { atk: 'mixto', def: 'mixto' }), def: (['marcar', 'mixto', 'barrer'] as const)[i] }; set(); });
    chips('wx', (i) => { c.weather = (['sol', 'lluvia', 'viento'] as const)[i]; set(); });
    el.querySelectorAll('#kingdoms .card[data-i]').forEach((b) => b.addEventListener('click', () => { const k = KINGDOMS[Number((b as HTMLElement).dataset.i)]; c.rival = k.species; c.stadium = k.stadium; set(); redraw(); }));
    // settings
    const s = store.data.settings, apply = (): void => { services.audio?.setVolumes(s.music, s.sfx, s.muted, s.crowd); store.save(); };
    for (const [id, key] of [['music', 'music'], ['sfx', 'sfx'], ['crowd', 'crowd']] as const) {
      const r = el.querySelector(`#${id}`) as HTMLInputElement | null; if (!r) continue;
      r.addEventListener('input', () => { s[key] = Number(r.value) / 100; (el.querySelector(`#${id}v`) as HTMLElement).textContent = r.value; r.style.setProperty('--v', `${r.value}%`); apply(); });
    }
    chips('muted', (i) => { s.muted = i === 1; apply(); });
    chips('narr', (i) => { s.narrator = i === 0; c.narrator = s.narrator; set(); store.save(); });
    chips('replay', (i) => { s.replay = i === 0; c.replay = s.replay; set(); store.save(); });
    // for whoever gets dizzy or is bothered by flashes: no shakes, no white pictures and no opening by itself
    chips('calma', (i) => { s.reducedMotion = i === 1; c.reducedMotion = s.reducedMotion; set(); store.save(); });
    chips('vibra', (i) => { s.vibra = i === 0; if (services.vibra) services.vibra.on = s.vibra; store.save(); });
    chips('speed', (i) => { s.speed = (['calma', 'nekketsu', 'turbo'] as const)[i]; c.speed = s.speed; store.save(); });
    // the footballers: the sheets of the others are loaded now, and the screen comes back when they are in
    el.querySelectorAll('#cast .chip-o').forEach((b) => b.addEventListener('click', () => {
      const v: Cast = Number((b as HTMLElement).dataset.i) === 0 ? 'nuevos' : 'clasicos'; if (v === getCast()) return;
      s.cast = v; store.save(); (b as HTMLElement).textContent = 'Cargando…'; switchCast(this.d.game, v, () => { this.escena?.olvida(); if (this.cur === n) redraw(); });
    }));
    chips('traps', (i) => { s.traps = i === 0; c.traps = s.traps; set(); store.save(); });
    chips('look', (i) => { s.touchLook = (['suave', 'minimo', 'normal'] as const)[i]; this.d.touch.setLook(s.touchLook); store.save(); });
    chips('touchmode', (i) => { s.touchControls = (['auto', 'on', 'off'] as const)[i]; this.d.touch.setMode(s.touchControls); store.save(); });
    chips('mirror', (i) => { s.mirrorP2 = i === 1; c.mirror = s.mirrorP2; set(); store.save(); });
  }

  /** Starts (or repeats) the match the Cup is waiting for. */
  cupMatch(): void {
    const c = this.d.cfg(), s = this.d.store.data, k: Kingdom = cupKingdom(s);
    services.audio?.unlock();
    this.d.play({ ...c, rival: k.species, stadium: k.stadium, time: undefined, difficulty: s.cup.difficulty, seed: (Date.now() & 0xffff) + 1, ff: 1, autoplay: null, cup: true, knockout: true, training: false, drill: undefined, versus: false, arc: Math.min(3, s.cup.stage) });
  }

  private persist(): void {
    const c = this.d.cfg(), s = this.d.store.data.settings;
    s.controls = [c.controls[0], c.controls[1]]; s.difficulty = c.difficulty; s.halfLength = c.half as 60 | 90 | 120; this.d.store.save();
  }

  /** Arrows move between the buttons, Enter presses, Escape goes back. */
  private key(e: KeyboardEvent): void {
    if (!this.el || !this.cur) return;
    const t = e.target as HTMLElement | null;
    if (t && t.tagName === 'INPUT' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) return;
    if (this.cur === 'title') { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); if (this.escena?.toca() !== false) this.show('main'); } return; }
    if (e.key === 'Escape' || e.key === 'Backspace') { e.preventDefault(); if (this.cur !== 'main') this.back(); return; }
    if (e.key.startsWith('Arrow')) { e.preventDefault(); mueveFoco(this.el, e.key as Flecha); }
    else if ((e.key === 'Enter' || e.key === ' ') && document.activeElement && document.activeElement !== document.body && (document.activeElement as HTMLElement).tagName === 'BUTTON') { e.preventDefault(); (document.activeElement as HTMLElement).click(); }
  }
}
