import type { Match } from '../core/state';
import { endPenaltyPractice, startPenaltyPractice } from '../core/penalties';
import { pideDojo, type Sparring } from '../core/dojo';
import { lances } from '../core/lances';

export interface Challenge { id: string; title: string; hint: string; /** The hint for whoever plays with one button. */ facil?: string; need: number; read: (m: Match) => number; needsFull?: boolean; /** Who wakes up among the cones for it (core/dojo.ts). */ dojo?: Sparring; /** Called at every update while this challenge is the one on (the free kick puts the ball in place). */ tick?: (m: Match) => void }
const fam = (m: Match) => m.players.filter((p) => p.team === 0 && p.role !== 'gk');
const sum = (m: Match, f: (s: Match['players'][number]['stats2']) => number): number => fam(m).reduce((a, p) => a + f(p.stats2), 0);

/** The practice with Thor, in order. Every number counts what the family does from the moment each challenge starts. */
export const CHALLENGES: Challenge[] = [
  { id: 'pases', title: 'Pasa el balón 5 veces', hint: 'Toca Pase para un pase raso a un compañero', need: 5, read: (m) => sum(m, (s) => s.passes) },
  { id: 'alto', title: 'Haz 2 pases altos', hint: 'Mantén Pase un momento y suéltalo: el balón vuela por arriba', need: 2, read: (m) => sum(m, (s) => s.chips), needsFull: true },
  { id: 'goles', title: 'Marca 3 goles', hint: 'Mantén Tiro para más potencia y suéltalo cerca del arco', need: 3, read: (m) => sum(m, (s) => s.goals) },
  { id: 'giro', title: 'Haz 2 remates en el aire', hint: 'Con el balón toca Salto y, arriba del todo, toca Tiro', need: 2, read: (m) => (m.data.spins as number) ?? 0, needsFull: true },
  { id: 'poder', title: 'Marca un gol con tu poder', hint: 'Acércate al arco con el balón y toca Especial', need: 1, read: (m) => sum(m, (s) => s.spGoals) },
  { id: 'esquiva', title: 'Esquiva 3 golpes', hint: 'Lleva el balón. Le sale un ! y pega: cambia de lado o toca Salto', facil: 'Lleva el balón. Le sale un ! y pega: toca ¡Patea! y sáltalo', need: 3, read: (m) => lances(m, 'finta', 0) + lances(m, 'ole', 0), dojo: 'golpes' },
  { id: 'devuelve', title: 'Devuelve 2 poderes', hint: 'Un aro se cierra: toca Tiro justo cuando llegue el balón', facil: 'Un aro se cierra: toca ¡Patea! justo cuando llegue el balón', need: 2, read: (m) => lances(m, 'vuelta', 0) + lances(m, 'tapa', 0), dojo: 'poderes' },
  { id: 'penales', title: 'Mete 2 penales', hint: 'Mueve el stick a los lados para apuntar y arriba o abajo para la altura. Toca Tiro para patear', need: 2, read: (m) => (m.data.penGoals as number) ?? 0,
    tick: (m) => { if (((m.phase === 'play' && !m.restart) || m.phase === 'kickoff') && !m.pen) startPenaltyPractice(m); } },
];

/** The drills of the menu: only penalties, repeated until the person leaves (a set of 3 is a "reto superado" and the next set starts). */
const DRILLS: Record<string, Challenge[]> = {
  penal: [{ ...CHALLENGES.find((c) => c.id === 'penales')!, title: 'Mete 3 penales', need: 3 }],
};

export interface TrainingView { index: number; total: number; title: string; hint: string; have: number; need: number; justDone: boolean; allDone: boolean }

/** State of the practice: which challenge is on and how far along it is. Pure, so it is tested without a browser. */
export class Training {
  private list: Challenge[];
  index = 0; private base = 0; done = false;
  private loop: boolean;
  /** The last penalty of the challenge went in: the practice ends when its celebration is over. */
  private endPen = false;
  constructor(m: Match, private easy = false, drill: 'todo' | 'penal' = 'todo') {
    this.loop = drill !== 'todo';
    this.list = (DRILLS[drill] ?? CHALLENGES).filter((c) => !(easy && c.needsFull));
    this.base = this.list[0].read(m);
  }
  get total(): number { return this.list.length; }
  update(m: Match): TrainingView {
    const c = this.list[Math.min(this.index, this.list.length - 1)];
    if (this.endPen && m.pen?.practice && (m.pen.step !== 'result' || m.pen.t >= 1.6)) { this.endPen = false; endPenaltyPractice(m); }
    pideDojo(m, this.done || this.endPen ? null : c.dojo ?? null);
    if (!this.done && !this.endPen) c.tick?.(m);
    let have = this.done ? c.need : Math.min(c.need, c.read(m) - this.base), justDone = false;
    if (!this.done && have >= c.need) {
      justDone = true; this.index++;
      if (m.pen?.practice && !this.loop) this.endPen = true;
      if (this.index >= this.list.length) { if (this.loop) { this.index = 0; this.base = this.list[0].read(m); } else this.done = true; } else this.base = this.list[this.index].read(m);
    }
    const cur = this.list[Math.min(this.index, this.list.length - 1)];
    if (justDone && !this.done) have = 0;
    return { index: Math.min(this.index, this.list.length - 1), total: this.list.length, title: this.done ? '¡Entrenamiento completo!' : cur.title, hint: this.done ? '' : this.loop ? `${cur.hint} · Llevas ${cur.read(m)} en total` : this.easy ? cur.facil ?? cur.hint : cur.hint, have: this.done ? cur.need : have, need: cur.need, justDone, allDone: this.done };
  }
}
