import { T } from './tuning';
import { attackDir, goalX } from './field';
import { emit } from './events';
import { addBar, endShooter, flightPos, superShot } from './specials';
import { LOCK, begin, playerById, setTouch } from './actions';
import { cuenta, suma } from './lances';
import type { Flight, HumanCtl, Match, Player, Team } from './state';

/** La devuelta: what a person can do against the power of a rival, with one press of Tiro at the right time. Whoever she moves sends it back as his own power if
 *  the ball gets to him a blink after the press, stops it with his chest if she was a little early, and is run over if she did nothing. If the ball gets past to the
 *  keeper the same press is his: Thor turns a goal into a save. A press counts once every `T.vuelta.lock` s, so hammering the button is of no use. */

const V = T.vuelta;
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
/** The time each person has: a child has more. */
const holgura = (h: Pick<HumanCtl, 'controls'>): number => (h.controls === 'easy' ? V.easy : 1);
/** When each person last pressed Tiro against a power (match time). */
const guardias = (m: Match): number[] => (m.data.guardia ??= [-99, -99]) as number[];

/** A power that somebody can answer: Thor running with the ball in his mouth is not one. */
const respondible = (f: Flight | null): f is Flight => !!f && f.kind !== 'carrera';
/** How low the ball has to be for a player on the grass to get to it. */
const alcanza = (f: Flight, u: number, p: Player, dx: number = V.dx): boolean => { const q = flightPos(f, u); return q.z < V.z + p.z && Math.abs(q.x - p.x) < dx && Math.abs(q.y - p.y) < V.dy; };

/** The moment the ball gets to the hands of the keeper, as a share of the flight: when it is going in, a step in front of the line. */
export function uPortero(f: Flight): number {
  if (f.outcome === 'save') return 1;
  const D = Math.abs(goalX(f.team) - f.x0); return clamp((D - T.gk.rebound) / (D + 8), 0.05, 1);
}

/** What comes for a person right now, for the ring that closes on whoever has to answer: her player, if the ball is going to pass through him, or the keeper. */
export interface Cita { id: number; eta: number; portero: boolean }
export function cita(m: Match, h: Pick<HumanCtl, 'team' | 'id'>): Cita | null {
  const f = m.flight;
  if (!respondible(f) || f.team === h.team || m.phase !== 'play') return null;
  const p = playerById(m, h.id), u0 = f.t / f.dur;
  if (p && p.role !== 'gk' && !LOCK.has(p.state) && !f.hit.includes(p.id)) {
    // (where he will be if he goes on like this)
    const paso = 1 / (f.dur * 60);
    for (let u = u0; u <= 1; u += paso) {
      const t = (u - u0) * f.dur, q = flightPos(f, u);
      if (q.z < V.z + p.z && Math.abs(q.x - (p.x + p.vx * t)) < V.dx && Math.abs(q.y - (p.y + p.vy * t)) < V.dy) return { id: p.id, eta: t, portero: false };
    }
  }
  const g = playerById(m, f.keeper), up = uPortero(f);
  return g && u0 < up ? { id: g.id, eta: (up - u0) * f.dur, portero: true } : null;
}

/** Whether a press now would count (the last one was long enough ago). */
export const libre = (m: Match, slot: number): boolean => m.t - guardias(m)[slot] >= V.lock;
/** How long ago a person put her guard up, for a ball that gets there right now. */
const guardia = (m: Match, h: HumanCtl): 'perfect' | 'good' | null => { const k = holgura(h), age = m.t - guardias(m)[h.slot]; return age <= V.perfect * k ? 'perfect' : age <= V.good * k ? 'good' : null; };

/** Reads the presses against a power of the rivals, once per step, before anybody moves: Tiro is the guard while it flies (nobody slides at a power). */
export function stepVuelta(m: Match): void {
  const f = m.flight;
  if (!respondible(f) || m.phase !== 'play') return;
  for (const h of m.humans) {
    if (h.team === f.team) continue;
    const p = playerById(m, h.id), fr = p?.input; if (!p || !fr) continue;
    const tiro = fr.shootPressed || (h.controls === 'easy' && fr.passPressed);
    if (tiro && libre(m, h.slot)) { guardias(m)[h.slot] = m.t; p.guardiaT = m.t; emit(m, 'guardia', p.x, p.y, 0, p.id); }
    p.input = { ...fr, shoot: false, shootPressed: false, pass: false, passPressed: false }; p.shoot.down = false; p.pass.down = false; p.cola = null; p.buf = null;
    // a child who does not touch the stick is taken to where the ball will pass
    if (h.controls === 'easy' && Math.hypot(fr.mx, fr.my) < 0.2 && !LOCK.has(p.state)) { const q = encuentro(m, p); if (q && Math.hypot(q.x - p.x, q.y - p.y) > 5) { const d = Math.hypot(q.x - p.x, q.y - p.y); p.input.mx = (q.x - p.x) / d; p.input.my = (q.y - p.y) / d; } }
  }
}

/** Where a player can meet what is left of a flight, in how long, how far that is and how much too late he gets there (0: in time). */
export interface Encuentro { x: number; y: number; t: number; tarde: number; d: number }
export function encuentro(m: Match, p: Player): Encuentro | null {
  const f = m.flight; if (!respondible(f) || f.team === p.team) return null;
  let best: Encuentro | null = null;
  for (let u = f.t / f.dur + 0.04; u < uPortero(f); u += 0.04) {
    const q = flightPos(f, u); if (q.z >= V.z) continue;
    const d = Math.max(0, Math.hypot(q.x - p.x, q.y - p.y) - V.dx), t = u * f.dur - f.t, tarde = Math.max(0, d / V.run - t);
    if (!best || tarde < best.tarde - 0.01 || (tarde <= best.tarde + 0.01 && d < best.d)) best = { x: q.x, y: q.y, t, tarde, d };
  }
  return best;
}
/** Who of a team can put himself in the way of a power: whoever she has if he gets there, else the one who is nearest to its path. Null: she keeps the one she has. */
export function enCamino(m: Match, mates: Player[], cur: Player): Player | null {
  const f = m.flight;
  if (!respondible(f) || f.t < 0.02) return null;
  const vale = (p: Player): number => { if (LOCK.has(p.state) || f.hit.includes(p.id)) return Infinity; const q = encuentro(m, p); return !q || q.tarde > 0 ? Infinity : q.d; };
  if (vale(cur) < Infinity) return null;
  let best: Player | null = null, bd = Infinity;
  for (const p of mates) { const d = vale(p); if (d < bd) { bd = d; best = p; } }
  return best;
}

/** The power has got to `o`. Whether he has an answer for it: then the flight is over (or it goes the other way) and nobody is run over. */
export function responde(m: Match, o: Player): boolean {
  const f = m.flight!;
  if (!respondible(f)) return false;
  if (o.control === 'human' && o.humanSlot !== null) {
    if (LOCK.has(o.state)) return false;
    const h = m.humans.find((q) => q.slot === o.humanSlot), g = h ? guardia(m, h) : null;
    if (g === 'perfect') { devuelve(m, o); return true; }
    if (g === 'good') { para(m, o); return true; }
    return false;
  }
  // a rival of the AI, now and then, with the power of a person (one try per flight)
  if (f.tried || o.control !== 'ai' || LOCK.has(o.state) || !m.humans.some((h) => h.team === f.team) || m.humans.some((h) => h.team === o.team) || m.training) return false;
  f.tried = true;
  if (!m.rng.chance(V.ai[m.difficulty])) return false;
  devuelve(m, o); return true;
}

/** ¡Devuelta! It goes back the way it came, as the power of whoever sends it, a little faster and with more chance every time. */
export function devuelve(m: Match, o: Player): void {
  const f = m.flight!, n = (f.n ?? 0) + 1, z = m.ball.z, persona = o.control === 'human';
  endShooter(m, f);
  m.flight = null;
  o.act = null; o.facing = attackDir(o.team); o.dirX = o.facing; o.dirY = 0;
  superShot(m, o, 0, z > 22 + o.z ? 'header' : o.z > 6 ? 'volley' : 'kick', { p: V.p + V.step * (n - 1), n, durK: Math.max(V.min, V.faster ** n) });
  const g = m.flight as Flight | null; if (g) g.tried = n >= V.max;
  addBar(m, o.team, V.bar); cuenta(m, 'vuelta', o.team); if (persona) suma(m, o);
  emit(m, 'vuelta', o.x, o.y, z, o.id, n);
}

/** He stops it with his chest: it pushes him back a few steps, and it is his. */
export function para(m: Match, o: Player): void {
  const f = m.flight!, b = m.ball, dir = attackDir(f.team);
  endShooter(m, f);
  m.flight = null;
  o.shoot.down = o.pass.down = false; o.facing = -dir as 1 | -1; o.dirX = o.facing; o.dirY = 0;
  Object.assign(b, { state: 'owned', owner: o.id, vx: 0, vy: 0, vz: 0, spin: 0, inNet: false, scored: null });
  o.holdT = 0; o.immuneT = 0.8;
  begin(o, { kind: 'frena', t: 0, dur: V.freno, dx: dir * V.back, dy: 0 }, 'bump');
  setTouch(m, o);
  addBar(m, o.team, V.stop); suma(m, o);
  emit(m, 'para', o.x, o.y, 0, o.id);
}

/** The power is at the keeper of a team with a person: did she press in time? What was going in may not. Returns whether he keeps it in his hands. */
export function aTiempo(m: Match, f: Flight): boolean {
  const team = (f.team === 0 ? 1 : 0) as Team, H = m.humans.filter((h) => h.team === team);
  if (!H.length || !respondible(f)) return false;
  const g = H.map((h) => guardia(m, h)), hit = g.includes('perfect') ? 'perfect' : g.includes('good') ? 'good' : null;
  if (!hit) return false;
  const gol = f.outcome === 'goal';
  if (gol && !m.rng.chance(V.keeper[hit])) return false;
  const k = playerById(m, f.keeper);
  // it was going in: now it ends in his hands (one that comes down from the sky, when it gets low enough)
  if (gol) {
    const u = Math.min(1, f.t / f.dur), dir = attackDir(f.team); f.outcome = 'save';
    f.fin = k ? clamp((k.x - dir * 10 - f.x0) / (f.x1 - f.x0 || 1), u, 0.98) : u;
    while (f.fin < 0.98 && flightPos(f, f.fin).z > 34) f.fin += 0.01;
  }
  if (k) { cuenta(m, 'tapa', team); const quien = playerById(m, H[g.indexOf(hit)].id); if (quien) suma(m, quien); emit(m, 'tapa', k.x, k.y, 0, k.id, hit === 'perfect' ? 2 : 1); }
  return hit === 'perfect';
}
