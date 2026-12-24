import type { Match } from '../core/state';
import type { MatchEvent } from '../core/types';
type K = MatchEvent['k'];

/** One shake: ms, the heavy motor and the light one (0 to 1). */
export type Golpe = readonly [ms: number, fuerte: number, fino: number];
/** What shakes the pad of the person it happens to (she gives the blow, takes it, or lets the power go). */
const SUYO: Partial<Record<K, Golpe>> = {
  hit: [150, 0.7, 0.9], slidehit: [130, 0.6, 0.6], superhit: [220, 1, 0.8], ko: [260, 1, 0.5], thud: [70, 0.5, 0.2], bump: [90, 0.5, 0.3], super: [260, 1, 1], chargehit: [240, 0.9, 1], chargedef: [180, 0.6, 0.9],
  spinkick: [140, 0.6, 0.8], superready: [70, 0, 0.5], special: [160, 0.2, 0.7], slip: [160, 0.5, 0.5], geyser: [220, 0.8, 0.5], boing: [90, 0.3, 0.5], order: [40, 0, 0.35], jump: [30, 0, 0.2],
  finta: [60, 0, 0.6], contra: [170, 0.8, 0.9], ole: [130, 0.3, 0.9], arrolla: [260, 1, 0.8], guardia: [36, 0, 0.6], vuelta: [280, 1, 1], para: [220, 0.9, 0.4], corte: [240, 0.9, 1], doblelisto: [80, 0.2, 0.8], doble: [320, 1, 1], choquetap: [26, 0.35, 0.4],
};
/** What shakes the pad of the person it comes for (the event says who does it, and `v` to whom): a blow, the bull. */
const LE_VIENE: Partial<Record<K, Golpe>> = { amago: [46, 0.1, 0.55], toro: [120, 0.35, 0.2], embiste: [320, 0.6, 0.2] };
/** What both feel: the two boots on the same ball. */
const LOS_DOS: Partial<Record<K, Golpe>> = { choque: [180, 1, 0.9], choquefin: [220, 1, 0.7] };
/** What shakes every pad. */
const TODOS: Partial<Record<K, Golpe>> = { goal: [420, 1, 1], post: [140, 0.7, 0.9], bar: [140, 0.7, 0.9], final: [300, 0.5, 0.5], starfull: [90, 0, 0.6] };

/** Whose pad an event shakes and how (slot -1: every one), or null. `v` of a kick is the speed of the ball: a pass is a tap, a hard shot a thump. */
export function golpeDe(e: MatchEvent, m: Match): { slot: number; g: Golpe } | null {
  const t = TODOS[e.k]; if (t) return e.k === 'starfull' && e.v !== 0 ? null : { slot: -1, g: t };
  const p = m.players.find((q) => q.id === e.who);
  // the save of Thor is felt by the family, and a blow also by the one who takes it
  if (e.k === 'save') return p && p.team === 0 ? { slot: -1, g: e.v === 2 ? [260, 1, 0.8] : [110, 0.5, 0.5] } : null;
  if (e.k === 'kick') { const v = e.v ?? 0; return p?.control === 'human' && p.humanSlot !== null ? { slot: p.humanSlot, g: v > 480 ? [110, 0.7, 0.8] : v > 330 ? [60, 0.25, 0.55] : [28, 0, 0.3] } : null; }
  if (e.k === 'tapa') return p ? { slot: -1, g: [240, 1, 0.8] } : null;
  const viene = LE_VIENE[e.k], dos = LOS_DOS[e.k], o = viene || dos ? m.players.find((q) => q.id === e.v) : undefined, suya = (q: typeof p): number => (q?.control === 'human' && q.humanSlot !== null ? q.humanSlot : -1);
  if (viene) return suya(o) >= 0 ? { slot: suya(o), g: viene } : null;
  if (dos) { const a = suya(p), b = suya(o); return a < 0 && b < 0 ? null : { slot: a >= 0 && b >= 0 ? -1 : Math.max(a, b), g: dos }; }
  const g = SUYO[e.k]; if (!g) return null;
  if (p?.control === 'human' && p.humanSlot !== null) return { slot: p.humanSlot, g };
  // the victim of a blow stands where the event is
  if (e.k === 'hit' || e.k === 'slidehit' || e.k === 'superhit') { const o = m.players.find((q) => q.control === 'human' && Math.abs(q.x - e.x) < 14 && Math.abs(q.y - e.y) < 12); if (o && o.humanSlot !== null) return { slot: o.humanSlot, g }; }
  return null;
}

interface Motor { vibrationActuator?: { playEffect?: (t: string, o: object) => Promise<unknown> } | null; index: number }
/** The pad shakes with the blows, the posts, the powers and the goals (an Xbox pad on the iPad or on the computer), and so does a phone that can
 *  (Android; the iPhone does not let a page do it). A weak shake never cuts a strong one short. */
export class Vibra {
  on = true;
  private fin = 0; private nivel = 0;
  /** `mando`: which pad a person plays with (-1 or null: she plays with something else). `tactil`: she is playing on the glass. */
  constructor(private mandos: () => { slot: number; pad: Motor }[], private tactil: () => boolean) {}
  evento(e: MatchEvent, m: Match): void { if (!this.on) return; const r = golpeDe(e, m); if (r) this.da(r.slot, r.g); }
  private da(slot: number, [ms, fuerte, fino]: Golpe): void {
    const now = performance.now(), n = fuerte + fino * 0.5;
    if (now < this.fin && n <= this.nivel) return;
    this.fin = now + ms; this.nivel = n;
    let hay = false;
    for (const q of this.mandos()) {
      if (slot >= 0 && q.slot !== slot) continue;
      const a = q.pad.vibrationActuator; if (!a?.playEffect) continue;
      hay = true;
      try { void a.playEffect('dual-rumble', { startDelay: 0, duration: ms, strongMagnitude: fuerte, weakMagnitude: fino }).catch(() => undefined); } catch { /* a pad that cannot */ }
    }
    if (!hay && this.tactil()) { try { navigator.vibrate?.(Math.round(Math.max(12, ms * (0.35 + 0.4 * fuerte)))); } catch { /* not allowed yet */ } }
  }
}
