import { DT } from '../step';
import { aiInput } from './brain';
import { MID, attackDir, goalX } from '../field';
import { emptyInput, type InputFrame } from '../types';
import { T } from '../tuning';
import { downedNear, stealTarget } from '../actions';
import { amenaza } from '../lances';
import { cita, encuentro, libre } from '../vuelta';
import type { HumanCtl, Match } from '../state';

export type BotKind = 'nina5' | 'sophie' | 'quieto';
interface BotState { kind: BotKind; /** False: she has not learned the lances yet (the balance is measured with both). */ sabe?: boolean; nextAim: number; aim: number; still: number; shootAt: number; specialAt: number; mx: number; my: number; ringFor?: object; ringErr: number; ringDone: boolean; penKey?: string; penAim: number; /** What is coming at her, and when she is going to answer it (Infinity: she has not seen it). */ ante?: object; anteT?: number; mash?: number }
export const newBot = (kind: BotKind): BotState => ({ kind, nextAim: 0, aim: 0, still: 0, shootAt: 0, specialAt: 0, mx: 0, my: 0, ringErr: 0, ringDone: false, penAim: 0 });

/** What both of them do with the lances (core/lances.ts and vuelta.ts), each at her own pace. Returns whether that was all for this step. */
function lance(m: Match, h: HumanCtl, s: BotState, f: InputFrame): boolean {
  const p = m.players.find((q) => q.id === h.id)!, mayor = s.kind === 'sophie';
  // both boots on the ball: as fast as she can
  if (m.duelo && (m.duelo.a === p.id || m.duelo.b === p.id)) { if (m.t >= (s.mash ?? 0)) { s.mash = m.t + (mayor ? 0.16 : 0.26) * m.rng.range(0.8, 1.25); f.shootPressed = true; } return true; }
  // a power of the rivals: Tiro when the ring closes, more or less
  if (m.flight && m.flight.team !== h.team) {
    const c = cita(m, h);
    if (s.ante !== m.flight) { s.ante = m.flight; s.anteT = m.rng.chance(mayor ? 0.75 : 0.35) ? (mayor ? m.rng.range(-0.06, 0.34) : m.rng.range(-0.1, 0.6)) : -9; }
    f.shootPressed = f.passPressed = f.shoot = f.pass = false;
    // (she goes to where it is going to pass)
    const e = mayor && p.role !== 'gk' ? encuentro(m, p) : null;
    if (e && e.tarde === 0) { const d = Math.hypot(e.x - p.x, e.y - p.y); f.mx = d > 5 ? (e.x - p.x) / d : 0; f.my = d > 5 ? (e.y - p.y) / d : 0; }
    if (c && s.anteT! > -9 && c.eta <= s.anteT! && libre(m, h.slot)) { f.shootPressed = true; s.anteT = -9; }
    return true;
  }
  // a blow on its way: the jump, if she sees it in time
  const q = amenaza(m, p);
  if (q && s.ante !== q.act!) { s.ante = q.act!; s.anteT = m.t + (m.rng.chance(mayor ? 0.55 : 0.4) ? (mayor ? m.rng.range(0.16, 0.42) : m.rng.range(0.25, 0.8)) : Infinity); }
  if (q && s.ante === q.act && m.t >= s.anteT!) { s.anteT = Infinity; if (h.controls === 'full') f.jumpPressed = true; else f.shootPressed = true; return true; }
  // a rival flat at her feet: now and then she cannot help it
  if (mayor && m.ball.owner !== p.id && !f.shootPressed && downedNear(m, p) && m.rng.chance(0.03)) { f.shootPressed = true; f.slide = false; return true; }
  return false;
}

/** Test stand-ins for a human (TECH section 8). They only read the match, like a person looking at the screen.
 *  nina5: aims at the ball with 40 degrees of error, stands still a fifth of the time, presses the kick button late and the special when it glows.
 *  sophie: plays like the Normales AI with twice the reaction time, presses the AHORA ring within 0.1 s of its centre, and defends with the verbs a person learns: close steals, hold Pass to contain.
 *  Both have the lances of core/lances.ts: sophie sees about half of the blows that come and jumps, answers most powers a little early or late, hammers in a choque and
 *  laughs at whoever is down now and then; nina5 does it rarely and slowly.
 *  quieto: touches nothing. */
export function botFrame(m: Match, h: HumanCtl, s: BotState): InputFrame {
  const p = m.players.find((q) => q.id === h.id)!;
  if (s.kind === 'quieto') return emptyInput();
  // a penalty kick: aim somewhere in the goal (not past the posts) and shoot after a second, like a person would
  if (m.phase === 'penalties' && m.pen) {
    const f = emptyInput(), pen = m.pen;
    if (pen.step === 'aim') {
      const key = `${pen.round}:${pen.turn}:${pen.kicks[0].length + pen.kicks[1].length}`;
      if (s.penKey !== key) { s.penKey = key; s.penAim = m.rng.range(-0.7, 0.7); }
      f.mx = s.penAim; f.my = -0.15;
      if (pen.t > 1.1) f.shootPressed = true;
    }
    return f;
  }
  if (s.kind === 'sophie') {
    const saved = { ...p.ai };
    const f = aiInput(m, Object.assign(p, { control: 'ai' as const }), true);
    p.control = 'human';
    void saved;
    if (s.sabe !== false && lance(m, h, s, f)) return f;
    // she has learned first time: a pass is on its way to her and the goal is near, so she presses Tiro before the ball arrives (the press is kept, see actions.ts)
    // the bar of the special: she lets it go around the middle of the yellow, a tenth of a second early or late (the bar is the same for every person)
    const sp = m.special;
    if (sp && sp.charge.slot === h.slot) {
      if (s.ringFor !== sp) { s.ringFor = sp; s.ringErr = m.rng.range(-0.1, 0.1); s.ringDone = false; }
      if (!s.ringDone && sp.t >= sp.dur * (sp.charge.perfect[0] + sp.charge.perfect[1]) / 2 + s.ringErr) { s.ringDone = true; f.shootPressed = true; }
    }
    const lpass = m.lastPass, b = m.ball;
    if (lpass && lpass.to === p.id && lpass.team === p.team && b.state === 'free' && !f.shootPressed && Math.abs(goalX(p.team) - p.x) < 190 && Math.hypot(b.x - p.x, b.y - p.y) < 110 && m.t - lpass.t < 1.5) { f.shootPressed = true; f.shoot = false; }
    // she has learned the defending verbs of docs/MEJORAS_JUGABILIDAD.md (mejora 1): close steals (the AI already presses Tiro in reach), and instead of a
    // slide from afar she holds Pass to contain the carrier until he is close enough to steal
    const c = m.players.find((q) => q.id === m.ball.owner);
    const rivalCarrier = !!c && c.team !== p.team && m.phase === 'play' && m.ball.state === 'owned';
    if (rivalCarrier && Math.hypot(c!.x - p.x, c!.y - p.y) < 45) {
      const inReach = !!stealTarget(m, p);
      if (f.slide || (f.shootPressed && !inReach)) { f.slide = false; f.shootPressed = false; f.shoot = false; }   // no slide from afar: contain instead
      if (!f.shootPressed) { f.pass = true; f.passPressed = !p.pass.down; }
      // after half a second of holding him, a try from the front when he is in reach
      if ((p.containT ?? 0) >= T.contain.after && !f.shootPressed && inReach) { f.shootPressed = true; f.pass = true; f.passPressed = false; }
    }
    return f;
  }
  const b = m.ball, f = emptyInput();
  if (s.sabe !== false && lance(m, h, s, f) && (m.duelo || f.shootPressed)) return f;
  if (m.t >= s.nextAim) {
    s.nextAim = m.t + 0.3;
    if (s.still > 0) s.still -= 0.3;
    else if (m.rng.chance(0.2)) s.still = 0.5;
    const tx = m.ball.owner === p.id ? goalX(p.team) : b.x, ty = m.ball.owner === p.id ? MID : b.y;
    const a = Math.atan2(ty - p.y, tx - p.x) + m.rng.range(-0.7, 0.7);
    s.aim = a; s.mx = Math.cos(a); s.my = Math.sin(a);
  }
  if (s.still <= 0) { f.mx = s.mx; f.my = s.my; }
  const has = b.owner === p.id, near = Math.abs(b.x - p.x) < 20 && Math.abs(b.y - p.y) < 14;
  if (has || near) { if (s.shootAt === 0) s.shootAt = m.t + 0.4; if (m.t >= s.shootAt) { f.shootPressed = true; s.shootAt = 0; } } else s.shootAt = 0;
  if (m.bar[p.team] >= T.bar.max && has) { if (s.specialAt === 0) s.specialAt = m.t + 1; if (m.t >= s.specialAt) { f.specialPressed = true; s.specialAt = 0; } }
  void DT;
  return f;
}
