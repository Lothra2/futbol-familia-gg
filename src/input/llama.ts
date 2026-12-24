import type { HumanCtl, Match } from '../core/state';
import type { Btn } from './router';
import { T } from '../core/tuning';
import { PITCH, goalX } from '../core/field';
import { amenaza } from '../core/lances';
import { cita, libre } from '../core/vuelta';
import { specialKind } from '../core/specials';

/** On a touch screen the buttons answer the match (input/touch.ts): the one that solves what is coming at a person lights up under her thumb, and Especial fills up with
 *  her star bar. Nothing here moves anything: it reads the match. */

/** `ya`: this is the moment to press it. */
export interface Llamada { btn: Btn; ya: boolean }
export function llama(m: Match, h: HumanCtl): Llamada | null {
  if (m.phase !== 'play') return null;
  const p = m.players.find((q) => q.id === h.id), facil = h.controls === 'easy', s = m.special; if (!p) return null;
  // two boots on the same ball: hammer it
  if (m.duelo && (m.duelo.a === p.id || m.duelo.b === p.id)) return { btn: 'shoot', ya: true };
  // a power that comes for her, or for her keeper
  const c = cita(m, h); if (c && c.eta < 1.25 && libre(m, h.slot)) return { btn: 'shoot', ya: c.eta <= T.vuelta.good * (facil ? T.vuelta.easy : 1) };
  // her own power is loading
  if (s && s.charge.slot === h.slot && !s.charge.hit) { const u = s.t / s.dur; return { btn: 'shoot', ya: u >= s.charge.perfect[0] - 0.05 && u <= s.charge.perfect[1] }; }
  // a blow that is on its way (with easy controls the only button is the jump too)
  if (amenaza(m, p)) return { btn: facil ? 'shoot' : 'jump', ya: true };
  // a rival who is loading his power, near enough to take it away from him
  if (s && s.team !== h.team) { const o = m.players.find((q) => q.id === s.shooter); if (o && Math.hypot(o.x - p.x, o.y - p.y) < 70) return { btn: 'shoot', ya: true }; }
  return null;
}

/** How full her power is (0 to 1), and whether she can let it go right now: with the ball and near enough. */
export function poder(m: Match, h: HumanCtl): { u: number; ya: boolean } {
  const p = m.players.find((q) => q.id === h.id), u = Math.min(1, m.bar[h.team] / T.bar.max);
  return { u, ya: u >= 1 && m.phase === 'play' && !m.special && !!p && p.role !== 'gk' && m.ball.owner === p.id && (specialKind(p) === 'arcoiris' || Math.abs(goalX(p.team) - p.x) <= PITCH.w * T.special.zone) };
}
