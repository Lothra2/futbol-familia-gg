import { T } from './tuning';
import { ESCAPE, attackDir, goalX } from './field';
import { emit } from './events';
import { addBar, superShot } from './specials';
import { LOCK, begin, endAct, inPowerRange, knockDown, playerById, setTouch, startStagger, startTumble } from './actions';
import type { Act, Match, Player, Team } from './state';

/** Los lances: what happens between two players who go for the same thing. Before, a blow was a throw of the dice; here it is seen coming and it has an answer
 *  (El amago and ¡Olé!), who is made fun of comes back for it (El toro), the one who flies takes his mates with him (¡Chuza!), two boots on the same ball push
 *  until one gives way (¡Choque!), and doing it well several times in a row counts (La racha). The powers that are sent back are in vuelta.ts.
 *  No new buttons: it is all Salto and Tiro at the right time. The numbers are in tuning.ts and every bit of luck comes from the match (`m.rng`). */

const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
type V2 = { vx: number; vy: number };

// ------------------------------------------------------------------------------------------------ what each team has done
export type LanceId = 'ole' | 'finta' | 'contra' | 'chuza' | 'toro' | 'vuelta' | 'tapa' | 'corte' | 'choque' | 'doble';
/** How many times a team has done one of these in this match (the practice, the daily challenges and the end of the match read it). */
export const lances = (m: Match, id: LanceId, team: Team): number => ((m.data.lances as Record<string, [number, number]> | undefined)?.[id] ?? [0, 0])[team];
export function cuenta(m: Match, id: LanceId, team: Team): void { const L = (m.data.lances ??= {}) as Record<string, [number, number]>; (L[id] ??= [0, 0])[team]++; }

// ------------------------------------------------------------------------------------------------ la racha
/** One more good thing in a row of the team of `p` (only what a person does counts). */
export function suma(m: Match, p: Player, persona = p.control === 'human'): void {
  if (!persona) return;
  const r = m.racha[p.team];
  r.n = m.t - r.t <= T.racha.gap ? r.n + 1 : 1; r.t = m.t; r.max = Math.max(r.max, r.n);
  if (r.n > 1) emit(m, 'racha', p.x, p.y, p.z, p.id, r.n);
}
/** The other team has taken the ball: it is over. */
export function rompe(m: Match, team: Team): void { const r = m.racha[team]; if (r.n > 1) emit(m, 'rachafin', m.ball.x, m.ball.y, 0, undefined, team); r.n = 0; }
/** How much faster the star bar of a team fills right now. */
export const rachaK = (m: Match, team: Team): number => { const r = m.racha[team]; return r.n > 1 && m.t - r.t <= T.racha.gap ? Math.min(T.racha.max, 1 + T.racha.step * (r.n - 1)) : 1; };

// ------------------------------------------------------------------------------------------------ el amago
/** Does this blow have to be seen coming? It is of the AI and it is for somebody a person moves. */
export const avisa = (p: Player, o: Player | null | undefined): boolean => !!o && p.control === 'ai' && o.control === 'human';
/** A blow of the AI that is still on its way to somebody (the arm is back). */
export const amagando = (p: Player): boolean => !!p.act?.wind && !p.act.va && p.act.kind !== 'toro';

/** Is there something on its way to `p` that he can jump over right now? (A child has one button: then it is the jump.) */
export function amenaza(m: Match, p: Player): Player | null {
  for (const q of m.players) {
    const a = q.act; if (!a || q.team === p.team || a.target !== p.id) continue;
    const d = Math.hypot(q.x - p.x, q.y - p.y);
    if (a.kind === 'toro') { if (a.va && d < T.toro.v[m.difficulty] * 0.6) return q; continue; }
    if (a.wind && !a.done && !a.ole && d < 64) return q;
  }
  return null;
}

/** The arm goes back (or he crouches, for a slide): from here he runs at her side until it comes. */
export function amaga(m: Match, p: Player, o: Player, kind: 'hit' | 'elbow' | 'slide'): void {
  const A = T.amago, wind = A.wind[p.team === 1 ? m.difficulty : 'normales'] * (kind === 'slide' ? A.slide : kind === 'elbow' ? A.elbow : 1);
  if (kind === 'slide') p.cd.slide = T.slide.cd + wind;
  else { p.cd.steal = wind + (kind === 'elbow' ? T.elbow.cd : T.hit.cd); p.blow = kind === 'elbow' ? 'elbow' : p.blow === 'punch' ? 'kick' : 'punch'; }
  begin(p, { kind: kind === 'slide' ? 'slide' : 'hit', t: 0, dur: wind + 1, wind, target: o.id, blow: kind === 'slide' ? undefined : p.blow, lunge: kind === 'elbow' ? true : undefined }, 'bump');
  emit(m, 'amago', p.x, p.y, 0, p.id, o.id);
}

/** While the blow comes he keeps at her side, no faster than he can run and turning with some weight: whoever cuts in time leaves him behind. */
export function acompana(p: Player, o: Player, dt: number, slide = false): V2 {
  const A = T.amago, vmax = p.stats.run * p.stats.sprint * p.speedMult * A.follow * (slide ? A.dash : 1), side = Math.sign(p.x - o.x) || -p.facing;
  let vx = o.vx + (o.x + side * (slide ? 22 : A.side) - p.x) / 0.12, vy = o.vy + (o.y - p.y) / 0.12;
  const v = Math.hypot(vx, vy); if (v > vmax) { vx *= vmax / v; vy *= vmax / v; }
  const dx = vx - p.vx, dy = vy - p.vy, d = Math.hypot(dx, dy), k = d > A.turn * dt ? (A.turn * dt) / d : 1;
  p.facing = o.x >= p.x ? 1 : -1; p.dirX = p.facing; p.dirY = 0;
  return { vx: p.vx + dx * k, vy: p.vy + dy * k };
}

/** He hits the air: he stumbles, and if it was for somebody who got away with the ball at her feet she has fooled him. */
export function falla(m: Match, p: Player, o: Player | undefined, dur: number = T.amago.miss): void {
  p.act = null; startStagger(m, p, dur);
  emit(m, 'whiff', p.x, p.y, 0, p.id);
  if (o && m.phase === 'play' && o.control === 'human' && m.ball.owner === o.id && !LOCK.has(o.state)) {
    addBar(m, o.team, T.amago.bar); cuenta(m, 'finta', o.team); suma(m, o);
    emit(m, 'finta', o.x, o.y, o.z, o.id, p.id);
  }
}

// ------------------------------------------------------------------------------------------------ ¡olé!
/** Is he off the ground because he jumped (and not because somebody sent him up there)? */
export const enElAire = (o: Player): boolean => o.z > T.ole.z && !LOCK.has(o.state);

/** ¡Olé!: `who` was in the air when `foe` got to him. `cae`: the one who missed goes over on his face right now (one who slides is on the grass already);
 *  `toro`: it was the charge of a bull, which is worth twice as much. */
export function ole(m: Match, who: Player, foe: Player, cae = true, toro = false): void {
  const O = T.ole, b = m.ball;
  if (cae) {
    const v = Math.hypot(foe.vx, foe.vy) || 1, k = Math.min(v, 150) / v;
    startTumble(m, foe, toro ? T.toro.down : O.down, foe.vx * k, foe.vy * k, toro ? 130 : 70);
    foe.act!.bruces = true; foe.immuneT = foe.act!.dur + 0.4;
  }
  who.impulso = m.t + O.run; who.aterrizo = -9;
  addBar(m, who.team, toro ? T.toro.bar : O.bar);
  cuenta(m, 'ole', who.team); if (toro) cuenta(m, 'toro', who.team);
  // near the goal the way is open: his power is ready at once
  if (b.owner === who.id && b.state === 'owned' && who.role !== 'gk' && Math.abs(goalX(who.team) - who.x) <= O.near) {
    who.sup = { run: T.super.at, still: 0, until: m.t + O.flash * (who.control === 'human' && who.controls === 'easy' ? 1.5 : 1), last: m.t };
    emit(m, 'superready', who.x, who.y, 0, who.id);
  }
  suma(m, who);
  emit(m, 'ole', who.x, who.y, who.z, who.id, toro ? 2 : 1);
}

// ------------------------------------------------------------------------------------------------ ¡chuza!
/** One who can be knocked over by a body that flies at him. The ones a person moves are not taken by surprise by a mate of theirs. */
const pino = (q: Player): boolean => q.role !== 'gk' && q.control !== 'human' && !LOCK.has(q.state) && q.immuneT <= 0 && q.z <= 16;

/** A push that sends somebody flying goes for the mate he has behind, if there is one more or less that way, and gets there. */
export function apunta(m: Match, o: Player, kx: number, ky: number): [number, number] {
  const C = T.chuza, P = Math.hypot(kx, ky);
  if (P < C.from) return [kx, ky];
  let bx = 0, by = 0, bd = Infinity;
  for (const q of m.players) {
    if (q.id === o.id || q.team !== o.team || !pino(q)) continue;
    const dx = q.x - o.x, dy = q.y - o.y, d = Math.hypot(dx, dy);
    if (d > C.reach || d < 1 || d >= bd || Math.acos(clamp((dx * kx + dy * ky) / (d * P), -1, 1)) > C.cone) continue;
    bd = d; bx = dx / d; by = dy / d;
  }
  if (bd === Infinity) return [kx, ky];
  const v = clamp((2 * (bd + 4)) / T.fly.fade, P, C.max);
  return [bx * v, by * v];
}

/** A body that is flying (every step while the push lasts): whoever of his own he touches goes down with him and flies on. */
export function derriba(m: Match, p: Player, a: Act): void {
  const C = T.chuza, S = a.tira;
  if (!S || S.n >= C.pins || m.phase !== 'play') return;
  const kx = a.dx ?? 0, ky = a.dy ?? 0;
  for (const q of m.players) {
    if (q.id === p.id || q.team !== p.team || !pino(q)) continue;
    const dx = q.x - p.x, dy = q.y - p.y;
    if (Math.abs(dx) > C.dx || Math.abs(dy) > C.dy || Math.abs(q.z - p.z) > C.z || dx * kx + dy * ky < 0) continue;
    const by = playerById(m, S.by) ?? null;
    S.n++;
    knockDown(m, q, by, kx * C.keep, ky * C.keep, C.vz);
    if (q.act) q.act.tira = S;
    emit(m, 'chuza', q.x, q.y, q.z, q.id, S.n);
    // (one more in the chain of whoever threw the first one: knockDown has counted it)
    if (S.team !== q.team) { addBar(m, S.team, C.bar); cuenta(m, 'chuza', S.team); }
    return;
  }
}

// ------------------------------------------------------------------------------------------------ el toro
/** Somebody has made fun of him (or keeps knocking him down): he may come back for her as soon as he is on his feet. */
export function pica(m: Match, p: Player, who: Player | null | undefined, causa: 'taunt' | 'again'): void {
  const B = T.toro;
  if (!who || who.control !== 'human' || who.humanSlot === null || p.control !== 'ai' || p.role === 'gk' || p.team === who.team || p.picado || m.training) return;
  if (m.t < ((m.data.toroAt as number | undefined) ?? -99) + B.every || m.players.some((q) => q.picado || q.act?.kind === 'toro')) return;
  if (!m.rng.chance(B[causa][m.difficulty])) return;
  p.picado = { quien: who.humanSlot, t: m.t };
  emit(m, 'picado', p.x, p.y, 0, p.id, who.id);
}

/** On his feet again: if she is still around he paws the ground. */
function levantaToros(m: Match): void {
  const B = T.toro;
  for (const p of m.players) {
    const k = p.picado; if (!k) continue;
    if (m.t - k.t > B.wait) { p.picado = null; continue; }
    if (p.act || p.z > 0 || LOCK.has(p.state) || m.special || m.flight || m.duelo) continue;
    const h = m.humans.find((q) => q.slot === k.quien), o = h && playerById(m, h.id);
    p.picado = null;
    if (!o || o.team === p.team || m.ball.owner === p.id || Math.hypot(o.x - p.x, o.y - p.y) > B.near) continue;
    m.data.toroAt = m.t;
    const wind = B.wind[m.difficulty];
    begin(p, { kind: 'toro', t: 0, dur: wind + B.dur, wind, target: o.id }, 'bump');
    p.vx = p.vy = 0;
    emit(m, 'toro', p.x, p.y, 0, p.id, o.id);
  }
}

/** The charge, step by step: he looks at her and paws the ground, and then he goes, straight, over whoever is in his way. Returns his speed. */
export function embiste(m: Match, p: Player, a: Act, dt: number): V2 {
  const B = T.toro, o = playerById(m, a.target ?? -1), quieto = { vx: 0, vy: 0 };
  if (!o || m.phase !== 'play') { endAct(p); return quieto; }
  const dx = o.x - p.x, dy = o.y - p.y, d = Math.hypot(dx, dy) || 1;
  if (!a.va) {
    p.facing = dx >= 0 ? 1 : -1; p.dirX = p.facing; p.dirY = 0;
    if (a.t < a.wind!) return quieto;
    // off he goes, a little ahead of where she is
    a.va = true; a.t = 0; a.dur = B.dur; a.cerca = 999;
    const lead = Math.min(0.35, (d / B.v[m.difficulty]) * 0.5), ax = dx + o.vx * lead, ay = dy + o.vy * lead, n = Math.hypot(ax, ay) || 1;
    a.dx = ax / n; a.dy = ay / n;
    emit(m, 'embiste', p.x, p.y, 0, p.id, o.id);
  }
  a.cerca = Math.min(a.cerca ?? 999, d);
  const delante = dx * a.dx! + dy * a.dy!;
  if (delante > 0) {
    // he turns towards her, but not much: he weighs a lot
    const now = Math.atan2(a.dy!, a.dx!), off = Math.atan2(dy, dx) - now, w = Math.atan2(Math.sin(off), Math.cos(off)), s = B.turn[m.difficulty] * dt, to = now + clamp(w, -s, s);
    a.dx = Math.cos(to); a.dy = Math.sin(to);
  }
  if (Math.abs(a.dx!) > 0.15) p.facing = a.dx! > 0 ? 1 : -1;
  p.dirX = a.dx!; p.dirY = a.dy!;
  const v = B.v[m.difficulty]; p.vx = a.dx! * v; p.vy = a.dy! * v * T.yFactor;
  for (const q of m.players) {
    if (q.id === p.id || q.role === 'gk' || LOCK.has(q.state) || q.immuneT > 0 || Math.abs(q.x - p.x) > B.hitX || Math.abs(q.y - p.y) > B.hitY) continue;
    if (q.team !== p.team && enElAire(q)) { ole(m, q, p, true, true); return quieto; }
    if (q.z > T.ole.z) continue;
    // (a mate of his he runs over is on her account)
    const suyo = q.team === p.team;
    knockDown(m, q, suyo ? o : p, a.dx! * B.push, a.dy! * B.push, B.vz, B.extra);
    emit(m, 'arrolla', q.x, q.y, 0, q.id, suyo ? 1 : 0);
    if (suyo) { addBar(m, o.team, T.chuza.bar); cuenta(m, 'chuza', o.team); }
    if (q.id === o.id) { begin(p, { kind: 'taunt', t: 0, dur: T.taunt.dur }, 'bump'); return quieto; }
  }
  const borde = p.x <= ESCAPE.x0 + 2 || p.x >= ESCAPE.x1 - 2 || p.y <= ESCAPE.y0 + 2 || p.y >= ESCAPE.y1 - 2;
  if (delante < -8 || a.t >= a.dur || borde) {
    // he went past her: over he goes, all by himself (or he only runs out of breath, if she was never near)
    if (a.cerca! <= B.close && !LOCK.has(o.state)) ole(m, o, p, true, true); else { p.act = null; startStagger(m, p, 0.7); }
    return quieto;
  }
  return { vx: p.vx, vy: p.vy };
}

// ------------------------------------------------------------------------------------------------ ¡choque!
/** `b` gets to the ball of `a` with a blow or a slide just when the boot of `a` is on its way to it: both push. Only when one of them is moved by a person. */
export function choca(m: Match, a: Player, b: Player): boolean {
  const C = T.choque;
  if (m.duelo || m.special || m.flight || m.phase !== 'play' || m.training || a.z > 1 || b.z > 1 || a.role === 'gk' || b.role === 'gk') return false;
  if ((a.control !== 'human' && b.control !== 'human') || m.t < ((m.data.choqueAt as number | undefined) ?? -99) + C.every) return false;
  if (!((a.act?.kind === 'kick' && !a.act.done && !a.act.plan?.air) || (a.control === 'human' && a.shoot.down && a.shoot.t >= C.hold))) return false;
  const dir = b.x >= a.x ? 1 : -1, ball = m.ball, ritmo = (p: Player): number => C.ai[p.team === 1 ? m.difficulty : 'normales'] * m.rng.range(1 - C.var, 1 + C.var);
  m.duelo = { a: a.id, b: b.id, n: [0, 0], t: 0, dur: C.dur, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, dir };
  m.data.ritmo = [ritmo(a), ritmo(b)]; m.data.choqueAt = m.t;
  for (const p of [a, b]) { p.act = null; p.state = 'duelo'; p.stateT = 0; p.vx = p.vy = 0; p.immuneT = 99; p.shoot.down = p.pass.down = false; p.cola = null; p.buf = null; p.sup = null; }
  a.facing = dir; b.facing = -dir as 1 | -1; a.dirX = a.facing; b.dirX = b.facing; a.dirY = b.dirY = 0;
  Object.assign(ball, { state: 'scripted', owner: null, vx: 0, vy: 0, vz: 0, spin: 0, z: 0 });
  emit(m, 'choque', m.duelo.x, m.duelo.y, 0, a.id, b.id);
  return true;
}

/** How far the ball has been pushed towards the one who is losing (px along x, seen from `a`). */
export const empuje = (m: Match): number => { const d = m.duelo; return d ? clamp((d.n[0] - d.n[1]) * T.choque.px, -T.choque.max, T.choque.max) : 0; };

function stepChoque(m: Match, dt: number): void {
  const d = m.duelo; if (!d) return;
  const C = T.choque, a = playerById(m, d.a), c = playerById(m, d.b), b = m.ball;
  if (m.phase !== 'play' || !a || !c || a.state !== 'duelo' || c.state !== 'duelo') {
    m.duelo = null;
    for (const p of [a, c]) if (p && p.state === 'duelo') { p.state = 'idle'; p.immuneT = 0; }
    if (b.state === 'scripted' && !m.flight) { b.state = 'free'; b.owner = null; }
    return;
  }
  d.t += dt;
  const ritmo = m.data.ritmo as [number, number];
  [a, c].forEach((p, i) => {
    const f = p.input;
    if (p.control === 'human') {
      if (!(f.shootPressed || f.passPressed || f.jumpPressed || f.specialPressed)) return;
      d.n[i as 0 | 1] += p.controls === 'easy' ? C.easy : 1;
      emit(m, 'choquetap', b.x, b.y, 4, p.id, Math.sign(d.n[0] - d.n[1]) * (i ? -1 : 1));
    } else if (m.rng.chance(ritmo[i] * dt)) d.n[i as 0 | 1]++;
  });
  // the ball goes to the one who is losing, and both boots with it
  const x = d.x + d.dir * empuje(m), k = Math.min(1, dt * 14);
  b.x += (x - b.x) * k; b.y += (d.y - b.y) * k; b.z = 0; b.vx = b.vy = b.vz = 0; b.state = 'scripted'; b.owner = null;
  a.x += (b.x - d.dir * C.gap - a.x) * k; c.x += (b.x + d.dir * C.gap - c.x) * k; a.y += (b.y - a.y) * k; c.y += (b.y - c.y) * k;
  if (d.t < d.dur && Math.abs(d.n[0] - d.n[1]) < C.lead) return;
  // one gives way (a draw is for whoever had it)
  m.duelo = null;
  const w = d.n[1] > d.n[0] ? c : a, l = w === a ? c : a;
  w.state = 'idle'; w.stateT = 0; l.state = 'idle'; w.immuneT = 0.5; l.immuneT = 0;
  knockDown(m, l, w, (w === a ? d.dir : -d.dir) * C.push, 0, C.vz);
  setTouch(m, w); addBar(m, w.team, C.bar); cuenta(m, 'choque', w.team);
  w.facing = attackDir(w.team); w.dirX = w.facing; w.dirY = 0;
  emit(m, 'choquefin', w.x, w.y, 0, w.id, l.id);
  if (inPowerRange(m, w)) superShot(m, w, C.bonus, 'kick');
  else { b.state = 'owned'; b.owner = w.id; w.holdT = 0; w.impulso = m.t + T.ole.run; }
}

// ------------------------------------------------------------------------------------------------ every step
/** Runs once per step while the ball is in play, after everybody has their input and before anybody moves. */
export function stepLances(m: Match, dt: number): void {
  for (const r of m.racha) if (r.n && m.t - r.t > T.racha.gap) r.n = 0;
  stepChoque(m, dt);
  if (m.phase === 'play') levantaToros(m); else for (const p of m.players) p.picado = null;
}
