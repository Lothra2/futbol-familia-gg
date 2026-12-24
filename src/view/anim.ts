import { PX, PY } from '../core/proj';

/** Looping sprite animation, kept free of Phaser so it can be unit tested. */
export interface AnimMeta { start: number; frames: number; fps: number; loop: boolean; /** The cell of every frame, when they are not in a row (the new sheets keep each drawing once). */ seq?: number[]; /** It goes up or down the screen but it is drawn looking to one side (the dives of a keeper). */ lado?: boolean }
/** The cell of the sheet of frame `i` of an animation. */
export const cellOf = (a: { start: number; seq?: number[] }, i: number): number => (a.seq ? a.seq[i] ?? a.start : a.start + i);

/** Walk, run and the dog's zoomies are the same leg cycle at different speeds, so the cycle keeps its place when one gives way to another. */
export const LOCOMOTION = new Set(['walk', 'run', 'carry_run', 'zoomies', 'run_ball', 'sprint', 'goal_run', 'goal_plane']);
const gait = (n: string): boolean => LOCOMOTION.has(n) || LOCOMOTION.has(n.replace(/_(down_right|up_right|right|down|up)$/, ''));

/**
 * Phase of a looping animation. The phase (0..1 of one cycle) grows by dt * fps * pace / frames, so a change of speed only changes how fast it
 * grows. The old code took (total elapsed time x speed ratio), which made the frame jump by (elapsed time x change of ratio) every time the
 * speed moved a little, more and more as the event went on.
 *
 * Guarantees: the frame index only ever advances to the next pose (never skips one, even after a long hitch) and the pace eases toward the
 * wanted speed instead of switching.
 */
export class LoopClock {
  anim = '';
  cycle = 0;
  pace = 1;
  /** Which frame of the animation it is on (0 the first). */
  index = 0;

  /** Eases the pace toward `want`. Call every update, in every state, so it is ready when a loop starts. */
  ease(want: number, dt: number): void { this.pace += (want - this.pace) * (1 - Math.exp(-dt / 0.08)); }

  /** Absolute frame index in the atlas row for animation `name` after `dt` seconds. */
  frame(anims: Record<string, AnimMeta>, name: string, dt: number): number {
    const key = anims[name] ? name : 'idle';
    const a = anims[key];
    if (key !== this.anim) {
      if (!(gait(key) && gait(this.anim))) this.cycle = 0;
      this.anim = key;
    }
    if (a.frames > 1 && a.fps > 0) {
      const poses = Math.min(1, Math.max(0, dt) * a.fps * this.pace);   // at most one pose per update: no frame is ever lost
      this.cycle = (this.cycle + poses / a.frames) % 1;
    }
    this.index = Math.min(a.frames - 1, Math.floor(this.cycle * a.frames + 1e-9));
    return cellOf(a, this.index);
  }
}

/** The eight directions on the screen, clockwise from the right (screen y grows down). */
export const DIRS = ['right', 'down_right', 'down', 'down_left', 'left', 'up_left', 'up', 'up_right'] as const;
export type Dir = typeof DIRS[number];

/** Direction on the screen of a move (dx, dy) on the ground, with a little stickiness: it only changes when the new angle is 30 degrees past
 *  the middle of the old sector, so a player who runs at 22 degrees does not flicker between two drawings. */
export function dirOf(dx: number, dy: number, prev: number | null = null): number {
  const a = Math.atan2(dy * PY, dx * PX), step = Math.PI / 4;
  const i = ((Math.round(a / step) % 8) + 8) % 8;
  if (prev === null || prev === i) return i;
  let off = a - prev * step; off = Math.atan2(Math.sin(off), Math.cos(off));
  return Math.abs(off) > step / 2 + Math.PI / 12 ? i : prev;
}
