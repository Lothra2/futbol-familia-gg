import { describe, expect, it } from 'vitest';
import { MID } from '../../src/core/field';
import { createMatch, step } from '../../src/core/match';
import { setHumanInput } from '../../src/core/control';
import { addBar } from '../../src/core/specials';
import { knockDown } from '../../src/core/actions';
import { lances, rachaK, rompe, suma } from '../../src/core/lances';
import { T } from '../../src/core/tuning';
import { DT } from '../../src/core/step';
import { clear, fam, give, inp, put, rival } from './helpers';
import type { MatchEvent as GameEvent } from '../../src/core/types';
import type { InputFrame } from '../../src/core/types';
import type { Match, Player } from '../../src/core/state';

/** A match with no AI and a person who moves Sophie: the rivals do what the test writes in them. */
const mk = (seed = 1, controls: 'full' | 'easy' = 'full', o: Partial<Parameters<typeof createMatch>[0]> = {}): Match => {
  const m = createMatch({ ai: 'none', skipKickoff: true, seed, humans: [{ team: 0, slot: 4, humanSlot: 0, controls, fixed: true }], ...o });
  for (const p of m.players) p.speedMult = 1; clear(m); step(m); m.events = [];
  return m;
};
type Paso = { m: Match; ev: GameEvent[] };
/** Runs `s` seconds writing the frame of the person (and whatever else the test wants) at every step, and collects the events. */
const corre = (m: Match, s: number, yo?: (t: number) => Partial<InputFrame> | null, otros?: (t: number) => void, fin?: (ev: GameEvent[]) => boolean): Paso => {
  const ev: GameEvent[] = [];
  for (let i = 0; i < Math.round(s / DT); i++) {
    const t = i * DT; setHumanInput(m, 0, inp(yo?.(t) ?? {})); otros?.(t);
    step(m); ev.push(...m.events); m.events = [];
    if (fin?.(ev)) break;
  }
  return { m, ev };
};
const hay = (ev: GameEvent[], k: string): boolean => ev.some((e) => e.k === k);
/** A rival of the AI presses Tiro once, right now. */
const pega = (r: Player, slide = false, mx = 0): ((t: number) => void) => (t) => { r.input = inp(t < DT / 2 ? { shootPressed: true, slide, mx } : {}); };
const DIF = 'normales', WIND = T.amago.wind[DIF];

describe('el amago: los golpes de la IA a una persona se ven venir', () => {
  it('echa el brazo atrás, avisa, y el golpe cae cuando se acaba el aviso', () => {
    let abajo = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const m = mk(seed), s = fam(m, 'sophie'), r = rival(m, 3); put(s, 400, MID); put(r, 414, MID); r.facing = -1; give(m, s);
      const a = corre(m, WIND - 0.05, undefined, pega(r));
      expect(hay(a.ev, 'amago')).toBe(true); expect(hay(a.ev, 'down')).toBe(false); expect(hay(a.ev, 'hit')).toBe(false);
      expect(r.act?.wind).toBeGreaterThan(0); expect(r.state).toBe('bump');
      const b = corre(m, 0.2);
      if (b.ev.some((e) => (e.k === 'down' || e.k === 'ko') && e.who === s.id)) abajo++; else expect(hay(b.ev, 'whiff')).toBe(true);
    }
    expect(abajo).toBeGreaterThan(7);
  });
  it('entre jugadores de la IA el golpe sigue siendo al instante', () => {
    const m = mk(2), o = fam(m, 'papa'), r = rival(m, 3); put(o, 400, MID); put(r, 414, MID); r.facing = -1; give(m, o);
    const a = corre(m, DT, undefined, pega(r));
    expect(hay(a.ev, 'amago')).toBe(false); expect(hay(a.ev, 'down') || hay(a.ev, 'whiff')).toBe(true);
  });
  it('y el de una persona también', () => {
    const m = mk(2), s = fam(m, 'sophie'), r = rival(m, 3); put(s, 400, MID); put(r, 414, MID); s.facing = 1; give(m, r);
    const a = corre(m, DT, () => ({ shootPressed: true }));
    expect(hay(a.ev, 'amago')).toBe(false); expect(hay(a.ev, 'down') || hay(a.ev, 'whiff')).toBe(true);
  });
  it('los más duros avisan menos tiempo', () => {
    expect(T.amago.wind.campeones).toBeLessThan(T.amago.wind.normales); expect(T.amago.wind.normales).toBeLessThan(T.amago.wind.tranquilos);
  });
  it('quien se quita a tiempo con el balón lo deja golpeando el aire: ¡finta! y energía', () => {
    /** He comes at her from the front and she cuts to the side `t0` seconds into the warning. */
    const corta = (t0: number): Paso & { s: Player } => {
      const m = mk(3), s = fam(m, 'sophie'), r = rival(m, 3); put(s, 400, MID); give(m, s); m.bar[0] = 0;
      corre(m, 0.3, () => ({ mx: 1 }), () => { put(r, s.x + 16, s.y); r.facing = -1; });
      return { ...corre(m, WIND + 0.4, (t) => (t < t0 ? { mx: 1 } : { mx: -0.7, my: -0.7 }), pega(r)), s };
    };
    const { m, ev, s } = corta(0.12);
    expect(hay(ev, 'down')).toBe(false); expect(hay(ev, 'finta')).toBe(true); expect(m.ball.owner).toBe(s.id);
    expect(m.bar[0]).toBeGreaterThan(T.amago.bar * 0.9); expect(lances(m, 'finta', 0)).toBe(1);
    // too late: it gets her
    const b = corta(WIND - 0.04); expect(hay(b.ev, 'finta')).toBe(false);
  });
  it('y quien no lleva el balón le puede ganar de mano', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const m = mk(seed), s = fam(m, 'sophie'), r = rival(m, 3); put(s, 400, MID); put(r, 414, MID); r.facing = -1; s.facing = 1;
      const a = corre(m, 0.3, (t) => ({ shootPressed: Math.abs(t - 0.1) < DT / 2 }), pega(r));
      if (!hay(a.ev, 'hit')) continue;
      expect(hay(a.ev, 'contra')).toBe(true); expect(r.state).toBe('tumble'); expect(lances(m, 'contra', 0)).toBe(1);
      return;
    }
    throw new Error('ningún golpe cayó');
  });
});

describe('¡olé!', () => {
  const salta = (cuando: number) => (t: number): Partial<InputFrame> => ({ jumpPressed: Math.abs(t - cuando) < DT / 2 });
  it('saltar justo cuando llega el golpe: pasa de largo, se va de cara y ella sigue con el balón', () => {
    const m = mk(1), s = fam(m, 'sophie'), r = rival(m, 3); put(s, 400, MID); put(r, 414, MID); r.facing = -1; give(m, s); m.bar[0] = 0;
    const a = corre(m, WIND + 0.1, salta(WIND - 0.12), pega(r));
    expect(hay(a.ev, 'ole')).toBe(true); expect(hay(a.ev, 'down')).toBe(false);
    expect(r.state).toBe('tumble'); expect(r.act!.bruces).toBe(true); expect(m.ball.owner).toBe(s.id);
    expect(m.bar[0]).toBeGreaterThanOrEqual(T.ole.bar); expect(s.impulso).toBeGreaterThan(m.t); expect(lances(m, 'ole', 0)).toBe(1);
  });
  it('saltar demasiado pronto no sirve: ya está abajo cuando llega', () => {
    const m = mk(1, 'full', { difficulty: 'tranquilos' }), s = fam(m, 'sophie'), r = rival(m, 3); put(s, 400, MID); put(r, 414, MID); r.facing = -1; give(m, s);
    // the jump lasts 0.58 s: pressed a good while before the blow starts, she lands before it comes
    s.vz = T.jump.v; s.z = 0.5; corre(m, 0.3); const a = corre(m, T.amago.wind.tranquilos + 0.1, undefined, pega(r));
    expect(hay(a.ev, 'ole')).toBe(false);
  });
  it('cerca del arco abre la súper patada de una vez', () => {
    const m = mk(1), s = fam(m, 'sophie'), r = rival(m, 3); put(s, 760, MID); put(r, 774, MID); r.facing = -1; give(m, s);
    const a = corre(m, WIND + 0.1, salta(WIND - 0.12), pega(r));
    expect(hay(a.ev, 'ole')).toBe(true); expect(hay(a.ev, 'superready')).toBe(true); expect(s.sup!.until).toBeGreaterThan(m.t);
  });
  it('también sobre una barrida, y el balón salta con ella', () => {
    const m = mk(1), s = fam(m, 'sophie'), r = rival(m, 3); put(s, 400, MID); put(r, 430, MID); r.facing = -1; give(m, s);
    const w = WIND * T.amago.slide, a = corre(m, w + 0.5, salta(w - 0.02), pega(r, true, -1), (ev) => hay(ev, 'ole'));
    expect(hay(a.ev, 'amago')).toBe(true);
    if (hay(a.ev, 'elbow')) return;   // (this time it was the arm strike)
    expect(hay(a.ev, 'slide')).toBe(true); expect(hay(a.ev, 'ole')).toBe(true); expect(hay(a.ev, 'steal')).toBe(false); expect(m.ball.owner).toBe(s.id);
  });
  it('una niña con un solo botón: con un golpe encima, el botón es el salto', () => {
    const m = mk(1, 'easy'), s = fam(m, 'sophie'), r = rival(m, 3); put(s, 400, MID); put(r, 414, MID); r.facing = -1; give(m, s);
    const a = corre(m, WIND + 0.1, (t) => ({ shootPressed: Math.abs(t - (WIND - 0.14)) < DT / 2 }), pega(r));
    expect(hay(a.ev, 'jump')).toBe(true); expect(hay(a.ev, 'ole')).toBe(true); expect(m.ball.owner).toBe(s.id);
    // and with nobody on her it is what it always was
    const n = mk(1, 'easy'), q = fam(n, 'sophie'); put(q, 760, MID); give(n, q);
    const b = corre(n, 0.3, (t) => ({ shootPressed: t < DT / 2 }));
    expect(hay(b.ev, 'jump')).toBe(false); expect(hay(b.ev, 'kick')).toBe(true);
  });
  it('los rivales duros a veces saltan la barrida de una persona', () => {
    const cuantos = (d: 'tranquilos' | 'campeones'): number => {
      let n = 0;
      for (let seed = 1; seed <= 60; seed++) {
        const m = mk(seed, 'full', { difficulty: d }), s = fam(m, 'sophie'), r = rival(m, 3); put(s, 400, MID); put(r, 452, MID); s.facing = 1; give(m, r);
        const a = corre(m, 0.6, (t) => ({ mx: 1, shootPressed: t < DT / 2 }), () => { r.input = r.ai.salta && m.t >= r.ai.salta ? inp({ jumpPressed: true }) : inp(); });
        if (a.ev.some((e) => e.k === 'ole' && e.who === r.id)) n++;
      }
      return n;
    };
    expect(cuantos('tranquilos')).toBe(0); expect(cuantos('campeones')).toBeGreaterThan(5);
  });
});

describe('¡chuza!', () => {
  it('el cuerpo que sale volando va por el compañero que tiene detrás y lo tumba', () => {
    const m = mk(1), s = fam(m, 'sophie'), a = rival(m, 3), b = rival(m, 4), c = rival(m, 5); put(s, 400, MID); put(a, 414, MID); put(b, 452, MID + 14); put(c, 492, MID + 28); m.bar[0] = 0;
    knockDown(m, a, s, T.fly.steal, 0, T.fly.stealVz);
    const r = corre(m, 0.9), ch = r.ev.filter((e) => e.k === 'chuza');
    expect(ch.length).toBe(2); expect(ch.map((e) => e.v)).toEqual([2, 3]); expect(b.state).toBe('tumble'); expect(c.state).toBe('tumble');
    expect(m.bar[0]).toBeGreaterThanOrEqual(T.chuza.bar * 2); expect(lances(m, 'chuza', 0)).toBe(2);
  });
  it('si no hay nadie detrás vuela para donde lo mandaron', () => {
    const m = mk(1), s = fam(m, 'sophie'), a = rival(m, 3), b = rival(m, 4); put(s, 400, MID); put(a, 414, MID); put(b, 380, MID);
    knockDown(m, a, s, T.fly.steal, 0, T.fly.stealVz);
    expect(a.act!.dx).toBeCloseTo(T.fly.steal, 5); const r = corre(m, 0.9); expect(hay(r.ev, 'chuza')).toBe(false); expect(b.state).not.toBe('tumble');
  });
  it('a quien mueve una persona no la tumba un compañero que cae', () => {
    const m = mk(1), s = fam(m, 'sophie'), p = fam(m, 'papa'), r = rival(m, 3); put(p, 400, MID); put(r, 414, MID); put(s, 370, MID);
    knockDown(m, p, r, -T.fly.steal, 0, T.fly.stealVz); const a = corre(m, 0.9); expect(hay(a.ev, 'chuza')).toBe(false); expect(s.state).not.toBe('tumble');
  });
});

describe('el toro', () => {
  const picado = (seed = 1): { m: Match; s: Player; r: Player } => {
    const m = mk(seed, 'full', { difficulty: 'campeones' }), s = fam(m, 'sophie'), r = rival(m, 3); put(s, 400, MID); put(r, 500, MID);
    r.picado = { quien: 0, t: m.t }; return { m, s, r };
  };
  it('de quien uno se burla se levanta picado y viene por uno', () => {
    let n = 0;
    for (let seed = 1; seed <= 8; seed++) {
      const m = mk(seed), s = fam(m, 'sophie'), r = rival(m, 3); put(s, 400, MID); put(r, 414, MID); s.facing = 1;
      knockDown(m, r, null, 40, 0, 0); corre(m, 0.7);
      const a = corre(m, 6, (t) => ({ shootPressed: t < DT / 2 }), undefined, (ev) => hay(ev, 'toro'));
      expect(hay(a.ev, 'taunt')).toBe(true); if (hay(a.ev, 'picado')) { n++; expect(hay(a.ev, 'toro')).toBe(true); }
    }
    expect(n).toBeGreaterThan(4);
  });
  it('escarba, embiste y al que toca lo manda a volar', () => {
    const { m, s, r } = picado(), a = corre(m, 2.5, undefined, undefined, (ev) => hay(ev, 'arrolla'));
    expect(hay(a.ev, 'toro')).toBe(true); expect(hay(a.ev, 'embiste')).toBe(true); expect(hay(a.ev, 'arrolla')).toBe(true);
    expect(s.state).toBe('tumble'); expect(r.act?.kind).toBe('taunt'); expect(r.picado).toBeNull();
  });
  it('quien lo salta lo deja en el piso: ¡olé! doble y la barra', () => {
    const { m, s, r } = picado(); m.bar[0] = 0;
    // the jump when he is a step away
    const a = corre(m, 2.5, () => ({ jumpPressed: r.act?.va === true && Math.abs(r.x - s.x) < 52 && s.z === 0 }), undefined, (ev) => hay(ev, 'ole') || hay(ev, 'arrolla'));
    expect(hay(a.ev, 'ole')).toBe(true); expect(a.ev.find((e) => e.k === 'ole')!.v).toBe(2); expect(r.state).toBe('tumble'); expect(r.act!.dur).toBeGreaterThan(2);
    expect(m.bar[0]).toBeGreaterThanOrEqual(T.toro.bar); expect(lances(m, 'toro', 0)).toBe(1);
  });
  it('y quitarse de lado a tiempo también vale', () => {
    let ok = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const { m, s, r } = picado(seed); void s;
      const a = corre(m, 3, () => ({ my: r.act?.va === true ? 1 : 0, sprint: true }), undefined, (ev) => hay(ev, 'ole') || hay(ev, 'arrolla'));
      if (hay(a.ev, 'ole')) ok++;
    }
    expect(ok).toBeGreaterThan(3);
  });
  it('no hay dos toros a la vez ni uno detrás de otro', () => {
    const { m, r } = picado(), r2 = rival(m, 4); put(r2, 520, MID + 40); corre(m, 1.2); expect(r.act?.kind === 'toro' || r.state === 'bump').toBe(true);
    m.data.toroAt = m.t; r2.picado = null; knockDown(m, r2, fam(m, 'sophie'), 10, 0, 0); knockDown(m, r2, fam(m, 'sophie'), 10, 0, 0); expect(r2.picado ?? null).toBeNull();
  });
});

describe('¡choque!', () => {
  const chocan = (seed = 1, x = 760, controls: 'full' | 'easy' = 'full'): { m: Match; s: Player; r: Player } => {
    const m = mk(seed, controls), s = fam(m, 'sophie'), r = rival(m, 3); put(s, x, MID); put(r, x + 14, MID); r.facing = -1; give(m, s);
    // she is winding up her shot when his blow gets there
    corre(m, WIND + 0.1, (t) => (t < DT / 2 ? { shoot: true, shootPressed: true } : { shoot: true }), pega(r), (ev) => hay(ev, 'choque'));
    return { m, s, r };
  };
  it('un golpe que llega cuando el tiro va en camino no la tumba: los dos empujan el balón', () => {
    const { m, s, r } = chocan();
    expect(m.duelo).not.toBeNull(); expect(s.state).toBe('duelo'); expect(r.state).toBe('duelo'); expect(m.ball.state).toBe('scripted');
  });
  it('machacando gana ella: cerca del arco sale con su poder y él sale volando', () => {
    const { m, s, r } = chocan(), a = corre(m, 1.2, (t) => ({ shootPressed: Math.round(t / DT) % 6 === 0 }), undefined, (ev) => hay(ev, 'choquefin'));
    expect(a.ev.find((e) => e.k === 'choquefin')!.who).toBe(s.id); expect(r.state).toBe('tumble'); expect(m.duelo).toBeNull(); expect(m.flight?.shooter).toBe(s.id); expect(lances(m, 'choque', 0)).toBe(1);
  });
  it('lejos del arco sale con el balón y corriendo', () => {
    const { m, s } = chocan(1, 300); corre(m, 1.2, (t) => ({ shootPressed: Math.round(t / DT) % 6 === 0 }), undefined, (ev) => hay(ev, 'choquefin'));
    expect(m.ball.owner).toBe(s.id); expect(m.flight).toBeNull(); expect(s.impulso).toBeGreaterThan(m.t);
  });
  it('quien no aprieta lo pierde', () => {
    let n = 0;
    for (let seed = 1; seed <= 8; seed++) { const { m, r } = chocan(seed); if (!m.duelo) continue; const a = corre(m, 1.3, undefined, undefined, (ev) => hay(ev, 'choquefin')); if (a.ev.find((e) => e.k === 'choquefin')?.who === r.id) n++; }
    expect(n).toBeGreaterThan(5);
  });
  it('si pita el árbitro en medio, los dos quedan sueltos y el balón también', () => {
    const { m, s, r } = chocan(); m.phase = 'halftime'; corre(m, DT * 2); expect(m.duelo).toBeNull(); expect(s.state).not.toBe('duelo'); expect(r.state).not.toBe('duelo');
  });
});

describe('la racha', () => {
  it('varias cosas buenas seguidas llenan la barra más rápido, hasta un tope, y se pierde si el rival toma el balón', () => {
    const m = mk(1), s = fam(m, 'sophie'); expect(rachaK(m, 0)).toBe(1);
    suma(m, s); expect(rachaK(m, 0)).toBe(1); suma(m, s); expect(rachaK(m, 0)).toBeCloseTo(1 + T.racha.step, 5);
    for (let i = 0; i < 12; i++) suma(m, s); expect(rachaK(m, 0)).toBe(T.racha.max);
    m.bar[0] = 0; addBar(m, 0, 10); expect(m.bar[0]).toBeCloseTo(10 * T.racha.max, 5);
    rompe(m, 0); expect(rachaK(m, 0)).toBe(1); expect(m.racha[0].max).toBe(14);
  });
  it('y se apaga sola si pasa el tiempo', () => {
    const m = mk(1), s = fam(m, 'sophie'); suma(m, s); suma(m, s); corre(m, T.racha.gap + 0.2); expect(rachaK(m, 0)).toBe(1);
  });
  it('lo que hace la IA no cuenta', () => { const m = mk(1); suma(m, rival(m, 3)); suma(m, rival(m, 3)); expect(rachaK(m, 1)).toBe(1); });
});
