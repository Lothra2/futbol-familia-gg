import type Phaser from 'phaser';
import { cajasDestello } from '../ui/lienzo';

/** How much black is left `t` seconds after a cut of `dur` seconds: four flat steps, as the palette of a NES goes from black to its colours. Pure. */
export function negroDe(t: number, dur: number): number { return t >= dur ? 0 : 1 - Math.floor((t / dur) * 4) / 4; }

/** What covers the whole picture of the match for an instant: the flash of a goal, solid white that opens as a star from the ball, and the cut to black
 *  of a corner. Neither of them is a veil that thins out: every picture of them is held, on the squares of the game. */
export class Corte {
  private g: Phaser.GameObjects.Graphics; private t = 0; private dur = 0; private x = 0; private y = 0; private grano = 1; private blanco = true;
  constructor(scene: Phaser.Scene) { this.g = scene.add.graphics().setScrollFactor(0).setVisible(false); }
  get activo(): boolean { return this.dur > 0; }
  /** `x`, `y`: where the blow is on the screen. It goes under the strip with the giant, that slams in over it and gives it its pixel (`grano`). */
  destello(x: number, y: number, grano: number): void { this.empieza(0.15, true, 3690); this.x = Math.round(x); this.y = Math.round(y); this.grano = grano; }
  /** From black, over everything. */
  negro(dur: number): void { this.empieza(dur, false, 5200); }
  /** At once (a pause must not leave the screen white). */
  quita(): void { this.dur = 0; this.g.clear().setVisible(false); }
  private empieza(dur: number, blanco: boolean, depth: number): void { this.t = 0; this.dur = dur; this.blanco = blanco; this.g.setDepth(depth).setVisible(true); }
  update(dt: number, W: number, H: number): void {
    if (!this.dur) return; const g = this.g.clear(); if (this.t >= this.dur) { this.quita(); return; }
    // (a ball that is out of the picture does not take the star with it)
    if (this.blanco) { const q = cajasDestello(1.3 * (1 - this.t / this.dur), W, H, Math.max(W * 0.14, Math.min(W * 0.86, this.x)), Math.max(H * 0.3, Math.min(H * 0.85, this.y)), this.grano); g.fillStyle(0xffffff, 1); for (let i = 0; i < q.length; i += 4) g.fillRect(q[i], q[i + 1], q[i + 2], q[i + 3]); }
    else g.fillStyle(0x000000, negroDe(this.t, this.dur)).fillRect(-24, -24, W + 48, H + 48);
    this.t += dt;
  }
}
