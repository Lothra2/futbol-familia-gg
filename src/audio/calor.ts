import type { Match } from '../core/state';
import { PITCH } from '../core/field';
import { T } from '../core/tuning';

const clamp = (v: number): number => Math.max(0, Math.min(1, v));
/** How hot the match is, from 0 to 1: the ball near a goal, a power in the air, the clock running out, a team on fire. The band plays to it. */
export function calorDe(m: Match): number {
  if (m.phase === 'goal') return 1;
  if (m.phase === 'over' || m.phase === 'halftime') return 0.15;
  if (m.phase === 'penalties') return m.pen?.decisive ? 1 : m.pen?.step === 'aim' || m.pen?.step === 'fly' ? 0.72 : 0.4;
  const b = m.ball, cerca = clamp((300 - Math.min(b.x, PITCH.w - b.x)) / 220), queda = m.halfLength - m.clock, fin = m.half === 2 || m.golden;
  let c = 0.2 + 0.34 * cerca;
  if (b.state === 'scripted' || m.flight || m.special) c += 0.5;
  if (b.state === 'free' && Math.hypot(b.vx, b.vy) > 420) c += 0.18;
  if (queda < 20) c += fin ? 0.4 : 0.22; else if (fin && Math.abs(m.stats.goals[0] - m.stats.goals[1]) <= 1) c += 0.1;
  if (m.golden) c += 0.25;
  if (m.fury.some((t) => t > m.t)) c += 0.22;
  if (m.bar.some((v) => v >= T.bar.max)) c += 0.08;
  return clamp(c);
}
/** The last seconds of the match: the tune runs, half a tone up. */
export const prisaDe = (m: Match): boolean => m.phase === 'play' && (m.half === 2 || !!m.golden) && m.halfLength - m.clock < 15;
