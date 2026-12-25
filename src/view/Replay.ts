import Phaser from 'phaser';
import { letrero, type Letra } from './letras';
import type { Ball, Match, Player, SpecialKind } from '../core/state';
import { BOUNDS, sx, sy } from '../core/proj';

/** One drawn moment: every player and the ball as they were (copies: the match keeps moving on). */
export interface Snap { rt: number; ps: Player[]; ball: Ball; kind: SpecialKind | null; /** Who was loading his power, and how far (0 to 1). */ sp?: { id: number; u: number } | null }

/** Remembers the last seconds of open play so the goal can be shown again. `rt` only runs while recording, so a cinematic leaves no gap. */
export class Recorder {
  private frames: Snap[] = [];
  private rt = 0;
  constructor(private keep = 4) {}
  reset(): void { this.frames = []; this.rt = 0; }
  /** The clock of the recording (s), for whoever wants to remember when something happened in it. */
  get now(): number { return this.rt; }
  record(m: Match, dt: number): void {
    this.rt += dt;
    this.frames.push({ rt: this.rt, ps: m.players.map((p) => ({ ...p, act: p.act ? { ...p.act } : null })), ball: { ...m.ball }, kind: m.flight ? m.flight.kind : null, sp: m.special ? { id: m.special.shooter, u: Math.min(1, m.special.t / m.special.dur) } : null });
    while (this.frames.length > 2 && this.frames[0].rt < this.rt - this.keep) this.frames.shift();
  }
  /** The last `secs` seconds of what was recorded. */
  clip(secs: number): Snap[] { const end = this.rt; return this.frames.filter((f) => f.rt >= end - secs); }
}

/** The look of a replay on TV: the cinema bars close in, the corners of the viewfinder of the camera, and in the letters of the game a badge that
 *  blinks and how to skip it. Nothing goes over the picture: it has the same colours and the same clean pixels as the match. */
export class ReplayOverlay {
  private g: Phaser.GameObjects.Graphics;
  private tag: Phaser.GameObjects.Image;
  private hint: Phaser.GameObjects.Image;
  constructor(scene: Phaser.Scene) {
    const rotulo = (key: string, txt: string, L: Letra, ox: number): Phaser.GameObjects.Image => { if (!scene.textures.exists(key)) scene.textures.addCanvas(key, letrero(txt, L)); return scene.add.image(0, 0, key).setOrigin(ox, 0.5).setDepth(5301).setScrollFactor(0).setVisible(false); };
    this.g = scene.add.graphics().setDepth(5300).setScrollFactor(0).setVisible(false);
    this.tag = rotulo('rep_tag', 'REPETICIÓN', { k: 1, bandas: [0xffffff, 0xffffff, 0xffc9d2], tinta: 1, sombra: 1, inclina: 0.16 }, 0);
    this.hint = rotulo('rep_hint', 'TOCA PARA SALTAR', { k: 1, bandas: [0xffffff, 0xd8caf0, 0xb8a4e0], tinta: 1, sombra: 0, inclina: 0 }, 1);
  }
  show(on: boolean): void { this.g.setVisible(on); this.tag.setVisible(on); this.hint.setVisible(on); if (!on) this.g.clear(); }
  /** `t`: seconds since it began. */
  draw(W: number, H: number, t: number): void {
    const g = this.g; g.clear();
    const u = Math.min(1, t / 0.16), alto = Math.max(18, Math.round(H * 0.075)), bar = Math.round(alto * (1 - (1 - u) ** 2));
    g.fillStyle(0x080410, 1).fillRect(0, 0, W, bar).fillRect(0, H - bar, W, bar);
    g.fillStyle(0xff5e7e, 1).fillRect(0, bar, W, 2).fillRect(0, H - bar - 2, W, 2);
    // the four corners of the viewfinder: they close in with the bars (far enough from the sides for the pause button not to be over one of them)
    const e = bar + 8 + Math.round((1 - u) * 14), l = 14, m = Math.round(W * 0.09);
    for (const [col, d] of [[0x080410, 1], [0xffffff, 0]] as const) { g.fillStyle(col, 1); for (const [x, y, sx1, sy1] of [[m, e, 1, 1], [W - m, e, -1, 1], [m, H - e, 1, -1], [W - m, H - e, -1, -1]]) g.fillRect(Math.min(x, x + sx1 * l) + d, Math.min(y, y + sy1 * 2) + d, l, 2).fillRect(Math.min(x, x + sx1 * 2) + d, Math.min(y, y + sy1 * l) + d, 2, l); }
    // the red light of the camera, square like everything else
    const cy = Math.round(bar - alto / 2); if (Math.floor(t * 2) % 2 === 0) { g.fillStyle(0x2a1b3d, 1).fillRect(10, cy - 4, 12, 8).fillRect(12, cy - 6, 8, 12); g.fillStyle(0xff3b3b, 1).fillRect(11, cy - 3, 10, 6).fillRect(13, cy - 5, 6, 10); g.fillStyle(0xffb0b0, 1).fillRect(13, cy - 3, 2, 2); }
    this.tag.setPosition(25, cy);
    this.hint.setPosition(W - 8, H - cy);
  }
  destroy(): void { this.g.destroy(); this.tag.destroy(); this.hint.destroy(); }
}

/** The moment `u` of the way between two snapshots: at half speed the recording alone would show every picture twice. Who jumps (a cut) does not slide. */
export function entreFotos(a: Snap, b: Snap, u: number): Snap {
  const l = (p: number, q: number): number => p + (q - p) * u;
  const va = <T extends { x: number; y: number; z: number }>(p: T, q: T | undefined, max: number): T => (q && Math.abs(q.x - p.x) + Math.abs(q.y - p.y) < max ? { ...p, x: l(p.x, q.x), y: l(p.y, q.y), z: l(p.z, q.z) } : { ...p });
  return { ...a, rt: l(a.rt, b.rt), ball: va(a.ball, b.ball, a.ball.state === 'scripted' ? 70 : 30), ps: a.ps.map((p, i) => {
    const q = b.ps[i], o = va(p, q, 30);
    if (q && q.state === p.state && q.stateT >= p.stateT) o.stateT = l(p.stateT, q.stateT);
    if (p.act && q?.act && q.act.kind === p.act.kind && q.act.t >= p.act.t) o.act = { ...p.act, t: l(p.act.t, q.act.t) };
    return o;
  }) };
}

/** Plays a clip back in slow motion and says where the camera is (both axes, the ball in the middle). */
export class ReplayPlayer {
  t = 0; camX = 0; camY = 0;
  constructor(readonly clip: Snap[], readonly speed = 0.5, private hold = 0.7, W = 640, H = 360) {
    const c = this.target(clip[0], W, H); this.camX = c.x; this.camY = c.y;
  }
  get length(): number { return this.clip.length ? this.clip[this.clip.length - 1].rt - this.clip[0].rt : 0; }
  get done(): boolean { return this.t >= this.length / this.speed + this.hold; }
  private target(s: Snap, W: number, H: number): { x: number; y: number } {
    const b = s.ball, cl = (v: number, lo: number, hi: number): number => (hi < lo ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, v)));
    return { x: cl(sx(b.x + Math.max(-60, Math.min(60, b.vx * 0.25))) - W / 2, BOUNDS.x0, BOUNDS.x1 - W), y: cl(sy(b.y) - H / 2, BOUNDS.y0, BOUNDS.y1 - H) };
  }
  /** The snapshot at the current time (the last one while it holds on the final picture). */
  frame(): Snap {
    const t0 = this.clip[0].rt + this.t * this.speed;
    let i = 0; while (i < this.clip.length - 1 && this.clip[i + 1].rt <= t0) i++;
    const a = this.clip[i], b = this.clip[i + 1];
    return b && t0 > a.rt ? entreFotos(a, b, Math.min(1, (t0 - a.rt) / Math.max(1e-6, b.rt - a.rt))) : a;
  }
  step(dt: number, W: number, H = 360): Snap {
    this.t += dt;
    const f = this.frame(), c = this.target(f, W, H), k = Math.min(1, 5 * dt);
    this.camX += (c.x - this.camX) * k; this.camY += (c.y - this.camY) * k;
    return f;
  }
}
