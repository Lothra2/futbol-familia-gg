import type { Match } from '../core/state';
import { arquero } from '../core/penalties';
import { Lienzo, type Actor } from '../ui/lienzo';
import { GOLPE, Penales } from '../ui/penales';
import { services } from '../app/services';
import type { NesPlayer } from './NesPlayer';

/** Puts the shootout (ui/penales.ts) over the pitch while there is one: its canvas goes under the interface and the touch controls, and what the
 *  shootout does not use (the scoreboard, the minimap, the clock, every button but the one that kicks) steps aside. */
export class PenCine {
  private li = new Lienzo('pcv'); private escena = new Penales(); private on = false; private sobra = 0; private late = 0; private antes = '';
  constructor(private info: { equipos: readonly [string, string]; reino: string; suave: boolean }) {}
  destroy(): void { this.pone(false); }
  private pone(on: boolean): void {
    if (on === this.on) return; this.on = on; for (const id of ['hud', 'touch']) document.getElementById(id)?.classList.toggle('penales', on);
    if (on) document.getElementById('stage')?.insertBefore(this.li.cv, document.getElementById('ui')); else this.li.cv.remove();
  }
  private pego = false;
  /** `reloj`: seconds, for what moves on its own. True in the picture in which the boot strikes the ball. */
  update(m: Match, reloj: number, dt: number, views: readonly NesPlayer[]): boolean {
    // (after the last kick the picture stays until the result comes up over it)
    const pen = m.pen, fin = !!pen && m.phase === 'over' && pen.winner !== null; this.pone(!!pen && (m.phase === 'penalties' || fin)); if (!this.on || !pen) return false;
    this.sobra = fin ? this.sobra + dt : 0; this.li.ajusta(); this.li.cv.dataset.paso = pen.step;
    const de = (id: number): Actor | undefined => { const w = views.find((q) => q.p.id === id); return w && { id: w.sprite.texture.key, img: w.sheet(), meta: w.meta }; }, nombre = (id: number): string => m.players.find((p) => p.id === id)?.name ?? '';
    const tira = m.humans.some((h) => h.team === pen.turn), ataja = !tira && !!arquero(m), dedo = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    this.escena.pinta(this.li.c, { pen: fin ? { ...pen, step: 'result', t: pen.t + this.sobra } : pen, equipos: this.info.equipos, reino: this.info.reino, tira: de(pen.shooter), ataja: de(pen.keeper), nombres: [nombre(pen.shooter), nombre(pen.keeper)], humano: tira ? 'tira' : ataja ? 'ataja' : null, dedo, suave: this.info.suave }, reloj);
    // the sounds of the card and the heart of the kick that decides it
    const paso = `${pen.round}:${pen.turn}:${pen.kicks[0].length}:${pen.kicks[1].length}:${pen.step}`;
    if (paso !== this.antes) { this.antes = paso; this.late = 0; if (pen.step === 'ready') services.audio?.play(pen.decisive ? 'slam' : 'whoosh'); }
    if (pen.decisive && pen.step === 'aim' && (this.late += dt) > 0.75) { this.late = 0; services.audio?.play('heart'); }
    const pega = pen.step === 'fly' && pen.t >= GOLPE + 0.02 && !this.pego; this.pego = pen.step === 'fly' && pen.t >= GOLPE + 0.02; return pega;
  }
}
