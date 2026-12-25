import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { PITCH, MID, SY, GY } from '../../src/core/field';
const PITCH_D = PITCH.d;
/** The y of the old 160-deep side-view pitch on the new deep one: Y for places on the field, A for places across the goal mouth. */
export const Y = (old: number): number => MID + (old - 80) * SY;
export const A = (old: number): number => MID + (old - 80) * GY;
import { createMatch, step, type MatchOptions } from '../../src/core/match';
import { DT } from '../../src/core/step';
import { emptyInput, type CharId, type InputFrame } from '../../src/core/types';
import type { Match, Player } from '../../src/core/state';

/** A match in open play with no AI, so every input of every player is written by the test. All players start at speed x1. */
export function mk(o: MatchOptions = {}, human = false): Match {
  const m = createMatch({ ai: 'none', skipKickoff: true, seed: 1, halfLength: 90, ...o });
  for (const p of m.players) { p.speedMult = 1; if (human) p.control = 'human'; }
  return m;
}
export const fam = (m: Match, c: CharId): Player => m.players.find((p) => p.charId === c)!;
export const rival = (m: Match, slot: number): Player => m.players.find((p) => p.team === 1 && p.slot === slot)!;
export const inp = (p: Partial<InputFrame> = {}): InputFrame => ({ ...emptyInput(), ...p });
export const ticks = (m: Match, n: number, f?: (i: number) => void): void => { for (let i = 0; i < n; i++) { f?.(i); step(m); } };
export const secs = (m: Match, s: number, f?: (t: number) => void): void => ticks(m, Math.round(s / DT), (i) => f?.(i * DT));
export const put = (p: Player, x: number, y: number): void => { p.x = x; p.y = y; p.vx = p.vy = 0; };
export const ball = (m: Match, x: number, y: number, z = 0, vx = 0, vy = 0, vz = 0): void => {
  Object.assign(m.ball, { x, y, z, vx, vy, vz, spin: 0, state: 'free', owner: null, inNet: false, scored: null });
};
export const give = (m: Match, p: Player): void => { m.ball.state = 'owned'; m.ball.owner = p.id; m.ball.inNet = false; m.ball.scored = null; p.immuneT = 0; m.ball.x = p.x + 8; m.ball.y = p.y; m.ball.z = 0; };
/** Everybody far from the middle of the pitch, so nobody touches a test ball. */
export function clear(m: Match, except: Player[] = []): void {
  m.players.forEach((p, i) => { if (!except.includes(p)) put(p, 780 + i * 20, PITCH_D + 10); });
}
/** Steps until the next kick or pass event and returns the velocity of the ball in that same step. */
export function untilKick(m: Match, max = 60): { vx: number; vy: number; vz: number; v: number } | null {
  for (let i = 0; i < max; i++) { step(m); const k = kicks(m); if (k.length) return { vx: m.ball.vx, vy: m.ball.vy, vz: m.ball.vz, v: k[k.length - 1].v ?? 0 }; }
  return null;
}
export const kicks = (m: Match): { k: string; v?: number }[] => m.events.filter((e) => e.k === 'kick' || e.k === 'pass');
/** Presses a button for `hold` seconds and lets it go. hold = 0 is a tap that is pressed and released inside one step. */
export function pressShoot(m: Match, p: Player, hold: number, extra: Partial<InputFrame> = {}): void {
  p.input = inp({ ...extra, shoot: hold > 0, shootPressed: true }); step(m);
  const n = Math.round(hold / DT);
  for (let i = 0; i < n; i++) { p.input = inp({ ...extra, shoot: true }); step(m); }
  p.input = inp(extra); step(m);
  p.input = inp();
}
export function pressPass(m: Match, p: Player, hold: number, extra: Partial<InputFrame> = {}): void {
  p.input = inp({ ...extra, pass: hold > 0, passPressed: true }); step(m);
  const n = Math.round(hold / DT);
  for (let i = 0; i < n; i++) { p.input = inp({ ...extra, pass: true }); step(m); }
  p.input = inp(extra); step(m);
  p.input = inp();
}
/** Minimal PNG reader for 8-bit RGBA without interlacing (what the sprite builders write). */
export function readPng(path: string): { w: number; h: number; px: Uint8Array } {
  const d = readFileSync(path);
  const w = d.readUInt32BE(16), h = d.readUInt32BE(20);
  if (d[24] !== 8 || d[25] !== 6 || d[28] !== 0) throw new Error(`${path}: expected 8-bit RGBA, no interlace`);
  const parts: Buffer[] = [];
  for (let o = 8; o < d.length;) { const n = d.readUInt32BE(o), t = d.toString('latin1', o + 4, o + 8); if (t === 'IDAT') parts.push(d.subarray(o + 8, o + 8 + n)); o += 12 + n; }
  const raw = inflateSync(Buffer.concat(parts)), bpp = 4, stride = w * bpp, out = new Uint8Array(h * stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], src = y * (stride + 1) + 1, dst = y * stride;
    for (let i = 0; i < stride; i++) {
      const x = raw[src + i], a = i >= bpp ? out[dst + i - bpp] : 0, b = y ? out[dst - stride + i] : 0, c = i >= bpp && y ? out[dst - stride + i - bpp] : 0;
      let v = x;
      if (f === 1) v = x + a; else if (f === 2) v = x + b; else if (f === 3) v = x + ((a + b) >> 1);
      else if (f === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v = x + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c); }
      out[dst + i] = v & 255;
    }
  }
  return { w, h, px: out };
}
