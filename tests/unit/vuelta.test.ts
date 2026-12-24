import { describe, expect, it } from 'vitest';
import { MID } from '../../src/core/field';
import { createMatch, step } from '../../src/core/match';
import { setHumanInput } from '../../src/core/control';
import { launchSpecial, superShot } from '../../src/core/specials';
import { cita, encuentro, uPortero } from '../../src/core/vuelta';
import { lances } from '../../src/core/lances';
import { T } from '../../src/core/tuning';
import { DT } from '../../src/core/step';
import { clear, fam, give, inp, put, rival } from './helpers';
import type { MatchEvent, InputFrame } from '../../src/core/types';
import type { Match, Player } from '../../src/core/state';

type Seat = { team: 0 | 1; slot: number; humanSlot: number; controls: 'full' | 'easy'; fixed?: boolean };
const SOPHIE: Seat = { team: 0, slot: 4, humanSlot: 0, controls: 'full', fixed: true };
/** A rival with the ball at x = 640 and Sophie at `x`, both in the middle: his power goes through her. */
const mk = (seed = 1, o: { x?: number; dy?: number; dif?: 'tranquilos' | 'normales' | 'campeones'; seats?: Seat[]; away?: 'tiburon' | 'mapache' | 'dragon' } = {}): { m: Match; s: Player; r: Player; thor: Player } => {
  const m = createMatch({ ai: 'none', skipKickoff: true, seed, difficulty: o.dif ?? 'normales', away: o.away ?? 'tiburon', humans: o.seats ?? [SOPHIE] });
  for (const p of m.players) p.speedMult = 1; clear(m);
  const s = fam(m, 'sophie'), r = rival(m, 3), thor = fam(m, 'thor'); put(s, o.x ?? 330, MID + (o.dy ?? 0)); put(r, 640, MID); put(thor, 20, MID); r.facing = -1; give(m, r); step(m); m.events = [];
  return { m, s, r, thor };
};
/** Runs until the flight in progress (and what comes of it) is over. `yo` gets how long is left until it is at whoever has to answer. */
const vuela = (m: Match, yo: (eta: number, t: number) => Partial<InputFrame>, stop?: (ev: MatchEvent[]) => boolean): MatchEvent[] => {
  const ev: MatchEvent[] = [];
  for (let i = 0; i < 200 && (m.flight || i === 0); i++) {
    const c = cita(m, m.humans[0]); setHumanInput(m, 0, inp(yo(c ? c.eta : 9, i * DT))); step(m); ev.push(...m.events); m.events = [];
    if (stop?.(ev)) break;
  }
  return ev;
};
const hay = (ev: MatchEvent[], k: string): boolean => ev.some((e) => e.k === k);
/** Presses Tiro once, when the ball is `eta` s away. */
const una = (eta: number): ((e: number) => Partial<InputFrame>) => { let ya = false; return (e) => { if (!ya && e <= eta) { ya = true; return { shootPressed: true }; } return {}; }; };

describe('la devuelta', () => {
  it('quien no hace nada sale volando, como siempre', () => {
    const { m, s, r } = mk(); superShot(m, r); const ev = vuela(m, () => ({}));
    expect(hay(ev, 'vuelta')).toBe(false); expect(ev.some((e) => e.k === 'superhit' && e.who === s.id)).toBe(true);
  });
  it('Tiro justo cuando llega: vuelve como el poder de ella, hacia el otro arco y con más oportunidad que un tiro cualquiera', () => {
    const { m, s, r } = mk(); superShot(m, r); const dur0 = m.flight!.dur; m.bar[0] = 0;
    const ev = vuela(m, una(0.1), (e) => hay(e, 'vuelta'));
    expect(hay(ev, 'guardia')).toBe(true); expect(hay(ev, 'vuelta')).toBe(true); expect(ev.some((e) => e.k === 'superhit' && e.who === s.id)).toBe(false);
    expect(m.flight!.team).toBe(0); expect(m.flight!.shooter).toBe(s.id); expect(m.flight!.n).toBe(1); expect(m.flight!.x1).toBeGreaterThan(800); expect(m.flight!.kind).toBe('arcoiris');
    expect(r.state).not.toBe('special'); expect(m.bar[0]).toBeGreaterThanOrEqual(T.vuelta.bar); expect(lances(m, 'vuelta', 0)).toBe(1); void dur0;
  });
  it('un poco antes: lo para con el pecho, se queda con el balón y el golpe lo empuja hacia atrás', () => {
    const { m, s, r } = mk(); superShot(m, r); const ev = vuela(m, una(0.26), (e) => hay(e, 'para'));
    expect(hay(ev, 'para')).toBe(true); expect(m.flight).toBeNull(); expect(m.ball.owner).toBe(s.id);
    const x = s.x; for (let i = 0; i < 24; i++) { setHumanInput(m, 0, inp()); step(m); } expect(s.x).toBeLessThan(x - 15); expect(s.x).toBeGreaterThan(x - 70); expect(m.ball.owner).toBe(s.id); expect(s.state).toBe('idle');
  });
  it('demasiado pronto no sirve, y machacar tampoco lo asegura: cada intento cuenta una vez cada tanto', () => {
    const { m, s, r } = mk(); superShot(m, r); const ev = vuela(m, una(0.5)); expect(ev.some((e) => e.k === 'superhit' && e.who === s.id)).toBe(true);
    const b = mk(); superShot(b.m, b.r); let n = 0; vuela(b.m, (_e, t) => ({ shootPressed: Math.round(t / DT) % 4 === 0 }), (e) => { n = e.filter((q) => q.k === 'guardia').length; return false; });
    expect(n).toBeLessThanOrEqual(3);
  });
  it('mientras vuela el poder nadie se barre: Tiro es la guardia', () => {
    const { m, r } = mk(1, { x: 200, dy: 90 }); superShot(m, r); const ev = vuela(m, una(0.6)); expect(hay(ev, 'slide')).toBe(false); expect(hay(ev, 'guardia')).toBe(true);
  });
  it('una niña tiene más tiempo, y si no toca la palanca va sola hacia donde pasa', () => {
    const seats: Seat[] = [{ ...SOPHIE, controls: 'easy' }], gana = (eta: number): boolean => { const { m, r } = mk(1, { seats }); superShot(m, r); return hay(vuela(m, una(eta), (e) => hay(e, 'vuelta')), 'vuelta'); };
    expect(gana(T.vuelta.perfect * 1.45)).toBe(true); const f = mk(); superShot(f.m, f.r); expect(hay(vuela(f.m, una(T.vuelta.perfect * 1.45), (e) => hay(e, 'vuelta')), 'vuelta')).toBe(false);
    const c = mk(1, { seats, dy: 60 }); superShot(c.m, c.r); const y0 = c.s.y; vuela(c.m, () => ({}), (e) => e.length > 30); expect(c.s.y).toBeLessThan(y0 - 4);
  });
  it('si pasa al lado, el control se va con quien puede ponerse en medio, menos en modo capitán', () => {
    const libre: Seat = { ...SOPHIE, fixed: false }, a = mk(1, { x: 900, dy: 150, seats: [libre] }), papa = fam(a.m, 'papa'); put(papa, 300, MID + 30);
    superShot(a.m, a.r); for (let i = 0; i < 4; i++) step(a.m); expect(a.m.humans[0].id).toBe(papa.id); expect(encuentro(a.m, papa)!.tarde).toBe(0);
    const b = mk(1, { x: 900, dy: 150 }); put(fam(b.m, 'papa'), 300, MID + 30); superShot(b.m, b.r); for (let i = 0; i < 4; i++) step(b.m); expect(b.m.humans[0].id).toBe(b.s.id);
  });
  it('los rivales también las devuelven a veces, y cuanto más vuelve más peligrosa es', () => {
    const veces = (dif: 'tranquilos' | 'campeones'): number => { let n = 0; for (let seed = 1; seed <= 80; seed++) { const { m, r } = mk(seed, { dif, x: 900, dy: 150 }), papa = fam(m, 'papa'); put(papa, 500, MID); put(r, 700, MID); give(m, papa); superShot(m, papa); if (hay(vuela(m, () => ({}), (e) => hay(e, 'vuelta')), 'vuelta')) n++; } return n; };
    expect(veces('tranquilos')).toBe(0); const c = veces('campeones'); expect(c).toBeGreaterThan(5); expect(c).toBeLessThan(40);
    const gol = (n: number): number => { let g = 0; for (let seed = 1; seed <= 300; seed++) { const { m, s } = mk(seed); m.flight = null; superShot(m, s, 0, 'kick', { p: T.vuelta.p + T.vuelta.step * (n - 1), n }); if (m.flight!.outcome === 'goal') g++; } return g / 300; };
    expect(gol(3)).toBeGreaterThan(gol(1) + 0.1);
  });
  it('los de la IA de la familia no devuelven nada: eso es de la persona', () => {
    for (let seed = 1; seed <= 20; seed++) { const { m, r } = mk(seed, { x: 900, dy: 150, dif: 'campeones' }); put(fam(m, 'papa'), 330, MID); superShot(m, r); expect(hay(vuela(m, () => ({})), 'vuelta')).toBe(false); }
  });
  it('saltar por encima de una ola también es una respuesta', () => {
    const { m, s, r } = mk(1, { away: 'tiburon' }); superShot(m, r); expect(m.flight!.kind).toBe('ola');
    let ya = false; const ev = vuela(m, (e) => { if (!ya && e <= 0.25) { ya = true; return { jumpPressed: true }; } return {}; });
    expect(ev.some((e) => e.k === 'superhit' && e.who === s.id)).toBe(false); expect(hay(ev, 'vuelta')).toBe(false);
  });
});

describe('Thor a tiempo', () => {
  /** Sophie far away; the power is going in, and she presses when it is `eta` s from him (null: never). */
  const saca = (eta: number | null, seed: number): { gol: boolean; tapa: boolean; suyo: boolean } => {
    const { m, r, thor } = mk(seed, { x: 900, dy: 150 }); superShot(m, r); m.flight!.outcome = 'goal'; m.flight!.x1 = -8;
    const ev = vuela(m, eta === null ? () => ({}) : una(eta)); return { gol: m.ball.inNet, tapa: hay(ev, 'tapa'), suyo: m.ball.owner === thor.id };
  };
  it('el momento es cuando el balón está un paso antes de la línea', () => {
    const { m, r } = mk(); superShot(m, r); m.flight!.outcome = 'goal'; expect(uPortero(m.flight!)).toBeGreaterThan(0.85); expect(uPortero(m.flight!)).toBeLessThan(1);
  });
  it('Tiro a tiempo convierte la mayoría de los goles en atajadas, un poco antes convierte algunos, y sin apretar entran todos', () => {
    const tasa = (eta: number | null): number => { let g = 0; for (let seed = 1; seed <= 80; seed++) if (!saca(eta, seed).gol) g++; return g / 80; };
    expect(tasa(null)).toBe(0); const bien = tasa(0.1), algo = tasa(0.28); expect(bien).toBeGreaterThan(0.55); expect(algo).toBeGreaterThan(0.2); expect(algo).toBeLessThan(bien - 0.1);
  });
  it('si fue perfecto se queda con el balón en la boca', () => {
    for (let seed = 1; seed <= 20; seed++) { const a = saca(0.1, seed); if (a.gol) continue; expect(a.tapa).toBe(true); expect(a.suyo).toBe(true); return; }
    throw new Error('ninguna');
  });
});

describe('¡cortado!', () => {
  const carga = (seed: number): { m: Match; s: Player; r: Player } => { const a = mk(seed, { x: 600 }); a.m.bar[1] = 100; launchSpecial(a.m, a.r); a.s.facing = 1; return a; };
  it('un golpe a quien carga su poder se lo quita y el balón es de ella', () => {
    let ok = 0;
    for (let seed = 1; seed <= 10; seed++) {
      const { m, s, r } = carga(seed); m.bar[0] = 0; const ev: MatchEvent[] = []; let ya = false;
      for (let i = 0; i < 40 && m.special; i++) { const pega = !ya && Math.abs(r.x - s.x) < 16; if (pega) ya = true; setHumanInput(m, 0, inp({ mx: 1, shootPressed: pega })); step(m); ev.push(...m.events); m.events = []; }
      if (!hay(ev, 'corte')) continue;
      ok++; expect(m.special).toBeNull(); expect(m.flight).toBeNull(); expect(r.state).toBe('tumble'); expect(m.ball.owner).toBe(s.id); expect(m.bar[0]).toBeGreaterThanOrEqual(T.corte.bar); expect(lances(m, 'corte', 0)).toBe(1);
    }
    expect(ok).toBeGreaterThan(6);
  });
  it('la IA nunca corta la carga de una persona', () => {
    const { m, s, r } = mk(1, { x: 600 }); put(s, 700, MID); give(m, s); m.bar[0] = 100; step(m); launchSpecial(m, s); put(r, 712, MID); r.facing = -1;
    for (let i = 0; i < 30; i++) { r.input = inp({ shootPressed: i % 5 === 0 }); setHumanInput(m, 0, inp()); step(m); } expect(m.special).not.toBeNull();
  });
});

describe('el poder doble', () => {
  it('la otra persona aprieta Tiro en lo verde, cerca de quien carga, y los dos poderes van juntos', () => {
    const seats: Seat[] = [SOPHIE, { team: 0, slot: 3, humanSlot: 1, controls: 'full', fixed: true }];
    const prueba = (lejos: number, u: number): { con?: number; doble: boolean; id: number } => {
      const { m, s } = mk(1, { seats }), otro = m.players.find((q) => q.humanSlot === 1)!; put(s, 700, MID); put(otro, 700 - lejos, MID + 20); give(m, s); m.bar[0] = 100; step(m); launchSpecial(m, s);
      const ev: MatchEvent[] = []; let ya = false;
      for (let i = 0; i < 90 && m.special; i++) { const now = !ya && m.special.t / m.special.dur >= u; if (now) ya = true; setHumanInput(m, 0, inp()); setHumanInput(m, 1, inp({ shootPressed: now })); step(m); ev.push(...m.events); m.events = []; }
      return { con: m.flight?.con, doble: hay(ev, 'doble'), id: otro.id };
    };
    const a = prueba(60, 0.7); expect(a.con).toBe(a.id); expect(a.doble).toBe(true);
    expect(prueba(300, 0.7).con).toBeUndefined(); expect(prueba(60, 0.2).con).toBeUndefined();
  });
});
