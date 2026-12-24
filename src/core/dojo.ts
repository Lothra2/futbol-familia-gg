import { T } from './tuning';
import { MID } from './field';
import { emit } from './events';
import { LOCK, playerById } from './actions';
import { amaga } from './lances';
import { launchSpecial } from './specials';
import { emptyInput } from './types';
import type { Match, Player } from './state';

/** El dojo: in the practice one of the cones wakes up and does the same thing again and again, so that whoever plays learns to answer it. Either he comes for her and
 *  swings (she cuts to a side or jumps, core/lances.ts), or the ball goes to his feet and he lets his power go (she sends it back, core/vuelta.ts). He never keeps the ball and he
 *  never scores: it is only to learn. */
export type Sparring = 'golpes' | 'poderes';
interface Dojo { que: Sparring; id: number; next: number; /** His own speed, for when he is a cone again. */ base: number; /** Where he lets his powers go. */ x: number; y: number }
const dojo = (m: Match): Dojo | null => (m.data.dojo as Dojo | null | undefined) ?? null;
/** The one who is awake (or null): he is not a cone meanwhile. */
export const sparring = (m: Match): number | null => dojo(m)?.id ?? null;
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));

/** Wakes one of them up for that lesson, or sends him back to be a cone. Asked again and again it does nothing. */
export function pideDojo(m: Match, que: Sparring | null): void {
  const D = dojo(m); if ((D?.que ?? null) === que) return;
  const antes = D && playerById(m, D.id); if (D && antes) antes.baseSpeed = antes.speedMult = D.base;
  if (!que) { m.data.dojo = null; return; }
  // the one who is nearest to the middle
  const p = m.players.filter((q) => q.team === 1 && q.role !== 'gk').sort((a, b) => Math.hypot(a.x - 590, a.y - MID) - Math.hypot(b.x - 590, b.y - MID))[0]; if (!p) { m.data.dojo = null; return; }
  // (he has to catch her: he runs as much as she does)
  m.data.dojo = { que, id: p.id, next: m.t + T.dojo.first, base: p.baseSpeed, x: 0, y: 0 } satisfies Dojo; p.baseSpeed = p.speedMult = T.dojo.speed;
}

const libre = (p: Player): boolean => !LOCK.has(p.state) && !p.act && p.z <= 0;
const hacia = (p: Player, x: number, y: number, sprint = false): void => { const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy) || 1; p.input = { ...emptyInput(), mx: dx / d, my: dy / d, sprint }; };

/** One step of it, once the cones have been told to stand still. */
export function stepDojo(m: Match): void {
  const D = dojo(m), p = D && playerById(m, D.id), C = T.dojo; if (!D || !p || m.phase !== 'play') return;
  if (D.que === 'golpes') {
    // only for somebody a person moves with the ball at her feet
    const o = m.players.find((q) => q.id === m.ball.owner && q.control === 'human' && q.team === 0);
    if (!o || !libre(p)) return;
    const d = Math.hypot(o.x - p.x, o.y - p.y); if (d > C.side) hacia(p, o.x, o.y, true);
    if (d <= C.reach && m.t >= D.next && !LOCK.has(o.state) && o.z <= 0) { D.next = m.t + C.golpe; amaga(m, p, o, 'hit'); }
    return;
  }
  if (m.special || m.flight) { D.next = m.t + C.poder; return; }
  if (!libre(p)) return;
  // in front of her and far enough for the ring to be seen closing
  const h = playerById(m, m.humans[0]?.id ?? -1), X = clamp((h?.x ?? 360) + C.lejos, 520, 880), Y = clamp(h?.y ?? MID, MID - 80, MID + 80); if (Math.hypot(X - D.x, Y - D.y) > 70) { D.x = X; D.y = Y; }
  if (Math.hypot(D.x - p.x, D.y - p.y) > 8) { hacia(p, D.x, D.y, true); D.next = Math.max(D.next, m.t + 0.4); return; }
  p.facing = -1; p.dirX = -1; p.dirY = 0;
  // (not out of the hands of Thor, nor in the middle of a kick)
  const b = m.ball; if (m.t < D.next || m.restart || b.state === 'held' || b.state === 'scripted') return;
  emit(m, 'aparece', b.x, b.y, b.z);
  Object.assign(b, { state: 'owned', owner: p.id, x: p.x - 8, y: p.y, z: 0, vx: 0, vy: 0, vz: 0, spin: 0, inNet: false, scored: null });
  emit(m, 'aparece', b.x, b.y, 0, p.id);
  launchSpecial(m, p, null);
}
