import { cornerSpot, cornerTarget } from './corner';
import { startCelebration, stepCelebration, CELE } from './celebrate';
import { T } from './tuning';
import { CENTER, ESCAPE, GOAL, MID, PITCH, SY, attackDir, goalX, ownGoalX, slotPos } from './field';
import { emit } from './events';
import { addBar } from './specials';
import { startPenalties } from './penalties';
import { sparring } from './dojo';
import { choosePass, playerById, restartKick } from './actions';
import { emptyInput } from './types';
import type { Match, Player, Restart, RestartKind, Team } from './state';

const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
const other = (t: Team): Team => (t === 0 ? 1 : 0);
export const isHuman = (p: Player): boolean => p.control === 'human';

/** Phases where the ball is not in play but the players still move. */
export const movesIn = (m: Match): boolean => m.phase === 'play' || m.phase === 'restart' || m.phase === 'kickoff';

function resetPlayers(m: Match): void {
  for (const p of m.players) {
    const s = slotPos(p.team, p.slot, m.form[p.team]);
    p.x = s.x; p.y = s.y; p.z = 0; p.vx = p.vy = p.vz = 0; p.state = 'idle'; p.act = null; p.dirX = attackDir(p.team); p.dirY = 0; p.facing = attackDir(p.team);
    p.shoot.down = false; p.pass.down = false; p.cd = { slide: 0, steal: 0, bump: 0, jump: 0 }; p.holdT = 0; p.cele = null;
  }
}

/** Practice with Thor: the rival field players are cones scattered in their half. */
const CONES: [number, number][] = [[690, 40], [740, 120], [800, 70], [850, 125]];
export function placeCones(m: Match): void {
  let i = 0;
  for (const p of m.players) if (p.team === 1 && p.role !== 'gk') { p.x = CONES[i % 4][0]; p.y = CONES[i % 4][1]; p.vx = p.vy = 0; i++; }
}
/** A cone that was sent flying (a power shot, a tackle) walks back to its spot once it is on its feet. */
export function tidyCones(m: Match, dt: number): void {
  let i = 0;
  for (const p of m.players) if (p.team === 1 && p.role !== 'gk') {
    const [hx, hy] = CONES[i++ % 4], d = Math.hypot(hx - p.x, hy - p.y);
    if (d < 0.5 || p.z > 0 || p.act || p.id === sparring(m) || (p.state !== 'idle' && p.state !== 'run')) continue;
    const k = Math.min(1, (90 * dt) / d);
    p.x += (hx - p.x) * k; p.y += (hy - p.y) * k; p.facing = hx >= p.x ? 1 : -1;
  }
}

export function setupKickoff(m: Match, team: Team): void {
  if (m.training) team = 0;   // practice: the family always kicks off
  resetPlayers(m);
  if (m.training) placeCones(m);
  const taker = m.players.find((p) => p.team === team && p.slot === 4)!;
  taker.x = CENTER.x - attackDir(team) * 6; taker.y = CENTER.y;
  const b = m.ball;
  Object.assign(b, { x: CENTER.x, y: CENTER.y, z: 0, vx: 0, vy: 0, vz: 0, spin: 0, state: 'dead', owner: null, inNet: false, scored: null });
  m.restart = { kind: 'kickoff', team, x: CENTER.x, y: CENTER.y, taker: taker.id, t: 0, kicked: false, aiAt: m.rng.range(T.restart.aiMin, T.restart.aiMax) };
  m.phase = 'kickoff'; m.phaseT = 0;
  emit(m, 'whistle', CENTER.x, CENTER.y, 0, undefined, 1);
  emit(m, 'wipe', CENTER.x, CENTER.y);
}

function nearestTo(m: Match, team: Team, x: number, y: number, field: boolean, except = -1): Player {
  let best: Player | null = null, bd = Infinity;
  for (const p of m.players) {
    if (p.team !== team || (field && p.role === 'gk') || p.id === except) continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bd) { bd = d; best = p; }
  }
  return best!;
}

function startRestart(m: Match, kind: RestartKind, team: Team, x: number, y: number): void {
  const taker = kind === 'goalkick' ? m.players.find((p) => p.team === team && p.role === 'gk')! : nearestTo(m, team, x, y, true);
  m.restart = { kind, team, x, y, taker: taker.id, t: 0, kicked: false, aiAt: m.rng.range(T.restart.aiMin, T.restart.aiMax) + (kind === 'corner' ? T.corner.aiWait : 0) };   // (a corner gives the camera time to show the box)
  m.phase = 'restart'; m.phaseT = 0;
  const b = m.ball;
  Object.assign(b, { x, y, z: 0, vx: 0, vy: 0, vz: 0, spin: 0, state: 'dead', owner: null, inNet: false });
  emit(m, 'whistle', x, y, 0, undefined, 1);
  emit(m, kind, x, y, 0, taker.id, team);
}

/** The ball left the pitch. The type of restart depends on the line and on who touched it last. */
function ballOut(m: Match, prevX: number, prevY: number): void {
  const b = m.ball;
  const crossedX = prevX >= 0 && prevX <= PITCH.w && (b.x < 0 || b.x > PITCH.w);
  const lastTeam: Team = b.lastTouch.team ?? 0;
  if (crossedX || (b.x < 0 || b.x > PITCH.w)) {
    const atRight = b.x > PITCH.w;
    const attacker: Team = atRight ? 0 : 1;
    if (m.training && !atRight) { startRestart(m, 'goalkick', 0, 32, MID); return; }   // the cones never take a corner
    if (lastTeam === attacker) {
      const defender = other(attacker);
      startRestart(m, 'goalkick', defender, defender === 0 ? 32 : PITCH.w - 32, MID);
    } else {
      startRestart(m, 'corner', attacker, atRight ? PITCH.w - 4 : 4, b.y < MID ? 4 : PITCH.d - 4);
    }
  } else {
    startRestart(m, 'throwin', m.training ? 0 : other(lastTeam), clamp(b.x, 8, PITCH.w - 8), b.y < 0 ? 0 : PITCH.d);
  }
}

/** A ball flying at one of the goals, about to arrive in less than a second: the half waits for it. */
export function shotIncoming(m: Match): boolean {
  const b = m.ball;
  if (b.state !== 'free' || Math.abs(b.vx) < 180) return false;
  const gx = b.vx > 0 ? PITCH.w : 0, t = (gx - b.x) / b.vx;
  if (t <= 0 || t > 1.0) return false;
  const y = b.y + b.vy * t;
  return y > GOAL.y0 - 10 && y < GOAL.y1 + 10;
}

function endHalf(m: Match): void {
  const b = m.ball;
  Object.assign(b, { state: 'dead', owner: null, vx: 0, vy: 0, vz: 0 });
  if (m.half === 1) { m.phase = 'halftime'; m.phaseT = 0; emit(m, 'whistle', b.x, b.y, 0, undefined, 2); }
  else if (!m.training && m.score[0] === m.score[1]) {
    // a tie goes to penalties. The Cup plays 60 s of golden goal first and, if nobody scores, penalties; every other match goes straight to the shootout
    if (!m.knockout || m.golden) startPenalties(m);
    else { m.golden = true; m.halfLength = T.goldenT; m.clock = 0; m.graceT = 0; emit(m, 'golden', b.x, b.y); setupKickoff(m, other(m.firstKick)); }
  } else { m.phase = 'over'; m.phaseT = 0; emit(m, 'whistle', b.x, b.y, 0, undefined, 3); emit(m, 'final', b.x, b.y); }
}

function goalScored(m: Match, team: Team): void {
  const b = m.ball;
  m.score[team]++; m.stats.goals[team]++;
  // sangre caliente: the team that concedes and is now two or more behind burns for a while (the rivals of Tranquilos never do)
  const loser = other(team);
  if (m.score[team] - m.score[loser] >= T.fury.gap && !m.training && (loser === 0 || m.difficulty !== 'tranquilos' || m.players.some((q) => q.team === 1 && q.control === 'human'))) {
    m.fury[loser] = m.t + T.fury.dur + T.goalT; emit(m, 'fury', b.x, b.y, 0, undefined, loser);
  }
  const last = playerById(m, b.lastTouch.player);
  const scorer = last ? last.id : null;
  let assist: number | null = null;
  const pt = b.prevTouch;
  if (last && last.team === team && pt.team === team && pt.player !== null && pt.player !== last.id && m.t - pt.t < 4) assist = pt.player;
  m.lastGoal = { team, scorer: last && last.team === team ? scorer : null, assist };
  if (m.data.fkTeam === team && m.t - ((m.data.fkKickAt as number) ?? -99) < 5) m.data.fkGoals = ((m.data.fkGoals as number) ?? 0) + 1;   // a goal from a free kick (practice reads it)
  if (last && last.team === team) last.stats2.goals++;
  const a = playerById(m, assist); if (a) a.stats2.assists++;
  addBar(m, other(team), T.bar.conceded);
  m.phase = 'goal'; m.phaseT = 0; m.data.skipGoal = false; m.data.celeAt = -99;
  emit(m, 'goal', b.x, b.y, b.z, scorer ?? undefined, team);
  for (const p of m.players) {
    // (the keeper who was in the air finishes his fall: he does not stop dead)
    const cae = p.team !== team && (p.act?.kind === 'dive' || p.act?.kind === 'tumble');
    p.state = p.team === team ? 'celebrate' : 'sad'; p.stateT = 0; p.act = null; if (!cae) p.vx = p.vy = 0;
  }
  startCelebration(m, team, last && last.team === team ? scorer : null);
}

/** The kick that puts the ball back in play (GAME_DESIGN section 5). */
function doRestartKick(m: Match, r: Restart): void {
  const t = playerById(m, r.taker)!, b = m.ball, inp = t.input;
  const dir = attackDir(r.team);
  if (r.kind === 'kickoff') {
    const c = choosePass(m, t, inp.mx, inp.my, 200) ?? (() => { const q = nearestTo(m, t.team, t.x, t.y, true); const mate = m.players.filter((o) => o.team === t.team && o.role !== 'gk' && o.id !== t.id)[0] ?? q; return { id: mate.id, x: mate.x, y: mate.y }; })();
    m.lastPass = { from: t.id, to: c.id, t: m.t, team: t.team };
    restartKick(m, t, c.x, c.y, false);
  } else if (r.kind === 'throwin') {
    // the throw always goes to a teammate, the closest one when nobody is where the stick points, and lands inside the pitch
    let c = choosePass(m, t, inp.mx, inp.my, T.throwMax) ?? choosePass(m, t, 0, 0, T.throwMax);
    if (!c) {
      const q = nearestTo(m, t.team, t.x, t.y, true, t.id);
      c = { id: q.id, x: q.x, y: q.y };
    }
    const dx = c.x - b.x, dy = c.y - b.y, d = Math.hypot(dx, dy) || 1, k = Math.min(1, T.throwMax / d);
    const tx = clamp(b.x + dx * k, 14, PITCH.w - 14), ty = clamp(b.y + dy * k, T.throwInset, PITCH.d - T.throwInset);
    b.z = 18;
    m.lastPass = { from: t.id, to: c.id, t: m.t, team: t.team };
    restartKick(m, t, tx, ty, true);
  } else if (r.kind === 'goalkick') {
    const c = choosePass(m, t, inp.mx, inp.my, T.lobMaxD);
    if (c) { m.lastPass = { from: t.id, to: c.id, t: m.t, team: t.team }; restartKick(m, t, c.x, c.y, true); }
    else restartKick(m, t, b.x + dir * 200, clamp(m.rng.range(MID - 40 * SY, MID + 40 * SY), 8, PITCH.d - 8), true);
  } else {
    // the corner goes to a mate in the box: the one the stick points at, or the one with the most room
    const aims = isHuman(t);   // (the stick of the AI is where it walks, not where it wants the cross)
    const c = cornerTarget(m, t, aims ? inp.mx : 0, aims ? inp.my : 0);
    const gx = goalX(r.team);
    if (c) { m.lastPass = { from: t.id, to: c.id, t: m.t, team: t.team }; restartKick(m, t, c.x, c.y, true); }
    else restartKick(m, t, gx - dir * T.cornerBox, MID + m.rng.range(-21, 21), true);
  }
  r.kicked = true; m.restart = null; m.phase = 'play'; m.phaseT = 0;
}

/** Waits for the taker (a human presses, the AI waits its turn, everybody times out) and puts the ball back in play. */
function stepRestart(m: Match, dt: number): void {
  const r = m.restart;
  if (!r) { m.phase = 'play'; return; }
  const t = playerById(m, r.taker)!;
  r.t += dt;
  if (r.t <= dt && r.kind !== 'kickoff') {
    const d = Math.hypot(t.x - r.x, t.y - r.y);
    if (d > T.restart.teleport) emit(m, 'zas', r.x, r.y, 0, t.id);
    // (whoever kicks from his goal stands behind the ball: Thor with his paws on it)
    t.x = r.x - (r.kind === 'goalkick' ? attackDir(r.team) * (t.charId === 'thor' ? 12 : 8) : 0); t.y = r.y; t.vx = t.vy = 0;
    // (and whatever he was doing is over: a keeper who had thrown himself is on his feet)
    t.act = null; t.state = 'idle'; t.stateT = 0; t.z = t.vz = 0;
    t.facing = attackDir(r.team); t.dirX = t.facing; t.dirY = 0;
    // a corner cuts to the box, as Nintendo World Cup does: the pitch is too long to walk there before the kick, so whoever waits
    // for the cross and whoever marks him are already in their places when the whistle blows
    if (r.kind === 'corner') for (const p of m.players) {
      const s = cornerSpot(m, p);
      if (!s || p.role === 'gk' || p.id === r.taker) continue;
      Object.assign(p, { x: s.x, y: s.y, vx: 0, vy: 0, z: 0, vz: 0, state: 'idle', act: null });
      p.facing = r.x > p.x ? 1 : -1; p.dirX = p.facing; p.dirY = 0;
    }
  }
  t.vx = 0; t.vy = 0;
  if (r.t < T.restart.position && r.kind !== 'kickoff') return;
  if (r.kind === 'kickoff' && r.t < T.restart.wipe) return;
  let go = false;
  const easy = isHuman(t) && t.controls === 'easy';
  if (isHuman(t)) {
    go = t.input.shootPressed || t.input.passPressed;
    const auto = r.kind === 'kickoff' ? (easy ? T.restart.easyKickoffAuto : T.restart.kickoffAuto) : (easy ? T.restart.easyAuto : T.restart.humanAuto);
    if (r.t >= auto) go = true;
  } else go = r.t >= r.aiAt + (r.kind === 'kickoff' ? T.restart.wipe : 0);
  if (go) doRestartKick(m, r);
}

/** Phase machine of the match. Called every step before the players move. */
export function preStep(m: Match, dt: number): void {
  if (m.phase === 'kickoff' || m.phase === 'restart') stepRestart(m, dt);
  else if (m.phase === 'goal') {
    stepCelebration(m, dt);
    // a person of the team that scored celebrates with her buttons, so they do not cut the party: it lasts while she keeps at it (up to
    // CELE.max) and only the "seguir" of the screen ends it sooner. With nobody celebrating, any button goes on with the match.
    const party = m.players.some((p) => p.team === m.lastGoal!.team && p.control === 'human');
    const skip = m.phaseT >= T.goalSkip && (m.data.skipGoal === true || (!party && m.hin.some((f) => !!f && (f.shootPressed || f.passPressed || f.specialPressed))));
    const going = party && m.phaseT < CELE.max && m.t - ((m.data.celeAt as number) ?? -99) < CELE.hold;
    if ((m.phaseT >= T.goalT && !going) || skip) { if (m.golden) { m.phase = 'over'; m.phaseT = 0; emit(m, 'whistle', m.ball.x, m.ball.y, 0, undefined, 3); emit(m, 'final', m.ball.x, m.ball.y); } else setupKickoff(m, other(m.lastGoal!.team)); }
  } else if (m.phase === 'halftime') {
    if (m.phaseT >= T.halftimeT) { m.half = 2; m.clock = 0; m.graceT = 0; setupKickoff(m, other(m.firstKick)); }
  }
}

/** Goals, the ball leaving the pitch and the clock. Called every step after the ball moved. */
export function postStep(m: Match, dt: number, prevX: number, prevY: number): void {
  const b = m.ball;
  if (m.phase !== 'play') return;
  if (b.inNet && b.scored !== null) { const team = b.scored; b.scored = null; goalScored(m, team); return; }
  if (!b.inNet && b.state !== 'dead' && b.state !== 'scripted' && (b.x < 0 || b.x > PITCH.w || b.y < 0 || b.y > PITCH.d)) {
    if (m.clock >= m.halfLength) { endHalf(m); return; }
    ballOut(m, prevX, prevY); return;
  }
  m.clock += dt;
  if (m.clock >= m.halfLength) {
    m.clock = m.halfLength;
    if (shotIncoming(m) && m.graceT < T.endGrace) m.graceT += dt;
    else endHalf(m);
  }
}

void ESCAPE; void ownGoalX; void emptyInput;
