import type { HumanCtl, Match } from '../core/state';
import type { MatchEvent } from '../core/types';
import { T } from '../core/tuning';
import { cita } from '../core/vuelta';

/** El maestro: the first times that something comes for a person, the match slows down and one line says what to do about it. What she has already done is not told again and
 *  nothing is told more than a few times (it is kept in the save). It only reads the match: it never touches it, so it is tested without a screen. */
export type Leccion = 'amago' | 'poder' | 'carga' | 'toro' | 'choque' | 'doble' | 'racha';
export interface Aviso { txt: string; ms: number; /** Slow motion: for how long (s of the clock on the wall) and at what part of the speed. */ lenta?: [number, number]; /** At the very bottom (there is a big word where it goes). */ bajo?: boolean }
/** How many times each one is told at most. */
export const VECES: Readonly<Record<Leccion, number>> = { amago: 3, poder: 3, carga: 2, toro: 2, choque: 2, doble: 2, racha: 1 };
/** Seconds of the match between two lines (what comes for her right now does not wait). */
const HUECO = 5;

export class Maestro {
  private ultimo = -99; private vuelo: Match['flight'] = null;
  /** `vistas`: how many times each one has been told, from the save; `guarda` keeps it. `teclas`: one person at the keyboard (the line says the key). */
  constructor(private vistas: Record<string, number>, private guarda: () => void, private teclas: boolean) {}
  sabe(l: Leccion): boolean { return (this.vistas[l] ?? 0) >= VECES[l]; }
  private aprende(l: Leccion): void { if (!this.sabe(l)) { this.vistas[l] = VECES[l]; this.guarda(); } }
  private di(m: Match, l: Leccion, txt: string, ms: number, lenta?: [number, number], ya = false): Aviso | null {
    if (this.sabe(l) || (!ya && m.t - this.ultimo < HUECO)) return null;
    this.vistas[l] = (this.vistas[l] ?? 0) + 1; this.ultimo = m.t; this.guarda(); return { txt, ms, lenta };
  }

  /** What has to be said now, if anything. `evs`: what has happened since the last time. */
  mira(m: Match, evs: readonly MatchEvent[]): Aviso | null {
    const persona = (id?: number): HumanCtl | undefined => (id === undefined ? undefined : m.humans.find((h) => h.id === id));
    // what she has done well is known
    for (const e of evs) {
      if ((e.k === 'finta' || e.k === 'ole') && persona(e.who)) this.aprende(e.k === 'ole' && e.v === 2 ? 'toro' : 'amago');
      else if (e.k === 'vuelta' && persona(e.who)) this.aprende('poder');
      else if (e.k === 'tapa') this.aprende('poder');
      else if (e.k === 'corte' && persona(e.who)) this.aprende('carga');
      else if (e.k === 'doble') this.aprende('doble');
    }
    if (m.phase !== 'play') return null;
    // with two people it says who it is for
    const di = (l: Leccion, h: HumanCtl, txt: string, ms: number, lenta?: [number, number], ya = false): Aviso | null => this.di(m, l, (m.humans.length > 1 ? `Jugador ${h.slot + 1}: ` : '') + txt, ms, lenta, ya);
    const tiro = (h: HumanCtl): string => (h.controls === 'easy' ? 'Patea' : 'Tiro') + (this.teclas ? ' (J)' : ''), salto = `Salto${this.teclas ? ' (U)' : ''}`;
    for (const e of evs) {
      const h = persona(e.v), yo = persona(e.who);
      if (e.k === 'amago' && h) { const a = di('amago', h, h.controls === 'easy' ? `¡Te van a pegar! Toca ${tiro(h)} y salta` : `¡Te van a pegar! Cambia de lado o toca ${salto}`, 2400, [0.9, 0.3], true); if (a) return a; }
      if (e.k === 'toro' && h) { const a = di('toro', h, '¡Viene embistiendo! Espéralo y quítate al final', 2400, [0.7, 0.5], true); if (a) return a; }
      if (e.k === 'choque' && (h || yo)) { const a = this.di(m, 'choque', `¡Machaca ${tiro((h ?? yo)!)}!`, 1500, undefined, true); if (a) return { ...a, bajo: true }; }
      if (e.k === 'special') {
        const s = m.players.find((q) => q.id === e.who); if (!s) continue;
        const cerca = m.humans.find((q) => { const p = m.players.find((w) => w.id === q.id); return !!p && p !== s && Math.hypot(p.x - s.x, p.y - s.y) <= T.charge.near; });
        // a mate who loads next to her, or a rival within reach
        if (cerca && cerca.team === s.team && yo) { const a = di('doble', cerca, `¡Toca ${tiro(cerca)} en lo verde y suma tu poder!`, 1800); if (a) return a; }
        else if (cerca && cerca.team !== s.team && !yo) { const a = di('carga', cerca, `¡Está cargando! Pégale con ${tiro(cerca)} y se lo cortas`, 2000); if (a) return a; }
      }
      if (e.k === 'racha' && yo && (e.v ?? 0) >= 3) { const a = this.di(m, 'racha', '¡Racha! La barra ★ se llena más rápido', 2400); if (a) return a; }
    }
    // a power of the rivals that is about to get there: once for each
    const f = m.flight;
    if (f && f !== this.vuelo) for (const h of m.humans) {
      const c = cita(m, h); if (!c || c.eta > 0.45 || c.eta < 0.2) continue;
      this.vuelo = f; const a = di('poder', h, `¡Toca ${tiro(h)} justo cuando llegue ${c.portero ? 'y Thor la tapa' : 'y se lo devuelves'}!`, 2000, [1.3, 0.32], true); if (a) return a; break;
    }
    return null;
  }
}
