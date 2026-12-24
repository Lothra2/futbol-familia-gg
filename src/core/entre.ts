import type { Match } from './state';

/** The match moves in steps of a sixtieth of a second of its own time (48 a second of the real one at the pace of Nekketsu, 19 in the slow motion of a
 *  power) and the screen shows 60 or 120 pictures a second. Drawn as they come, everybody stands still in one picture of every five and jumps in the rest.
 *  So each picture is drawn between the last two steps: `guarda` remembers where everybody was before a step and `pon` moves them, for as long as the
 *  picture takes to draw, `u` of the way to where they are; `quita` puts them back. The match itself never sees it. */
export class Entre {
  private antes: number[] = []; private ahora: number[] = []; private puesto = false;
  /** Farther than this in one step is a jump of the picture (a restart, a cut), not a move: px. */
  private static SALTO = 30; private static SALTO_PODER = 70;

  guarda(m: Match): void {
    const a = this.antes; let i = 0;
    for (const p of m.players) { a[i++] = p.x; a[i++] = p.y; a[i++] = p.z; }
    const b = m.ball; a[i++] = b.x; a[i++] = b.y; a[i++] = b.z; a.length = i;
  }
  pon(m: Match, u: number): void {
    if (this.puesto || this.antes.length !== m.players.length * 3 + 3) return;
    this.puesto = true;
    const a = this.antes, c = this.ahora; let i = 0;
    const uno = (q: { x: number; y: number; z: number }, max: number): void => {
      c[i] = q.x; c[i + 1] = q.y; c[i + 2] = q.z;
      if (Math.abs(q.x - a[i]) + Math.abs(q.y - a[i + 1]) < max) { q.x = a[i] + (q.x - a[i]) * u; q.y = a[i + 1] + (q.y - a[i + 1]) * u; q.z = a[i + 2] + (q.z - a[i + 2]) * u; }
      i += 3;
    };
    for (const p of m.players) uno(p, Entre.SALTO);
    uno(m.ball, m.ball.state === 'scripted' ? Entre.SALTO_PODER : Entre.SALTO);
  }
  quita(m: Match): void {
    if (!this.puesto) return;
    this.puesto = false;
    const c = this.ahora; let i = 0;
    for (const p of m.players) { p.x = c[i++]; p.y = c[i++]; p.z = c[i++]; }
    m.ball.x = c[i++]; m.ball.y = c[i++]; m.ball.z = c[i++];
  }
}
