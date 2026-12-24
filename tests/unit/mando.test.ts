import { describe, expect, it } from 'vitest';
import { step, hashMatch } from '../../src/core/match';
import { DT, StepClock } from '../../src/core/step';
import { T } from '../../src/core/tuning';
import { MID } from '../../src/core/field';
import { Entre } from '../../src/core/entre';
import { golpeDe, Vibra } from '../../src/input/vibra';
import type { MatchEvent } from '../../src/core/types';
import { ball, clear, fam, give, inp, kicks, mk, put, rival } from './helpers';

/** Steps from letting Tiro (or Pase) go until the ball leaves. */
function espera(control: 'human' | 'ai', held: number, b: 'shoot' | 'pass' = 'shoot'): number {
  const m = mk({}, true); clear(m); const p = fam(m, 'sophie'); put(p, 600, MID); give(m, p); p.control = control;
  put(fam(m, 'mama'), 700, MID);
  p.input = inp({ [b]: true, [`${b}Pressed`]: true }); step(m);
  for (let i = 1; i < Math.round(held / DT); i++) { p.input = inp({ [b]: true }); step(m); }
  p.input = inp(); m.events = [];
  for (let i = 1; i < 60; i++) { step(m); if (kicks(m).length) return i; p.input = inp(); }
  return 99;
}

describe('la respuesta del mando', () => {
  it('la pierna se arma mientras el botón está abajo: al soltarlo el balón sale en un parpadeo', () => {
    expect(espera('human', 0.12)).toBeLessThanOrEqual(Math.ceil(T.mando.anticipo / DT) + 2);
    expect(espera('human', 0.1, 'pass')).toBeLessThanOrEqual(Math.ceil(T.mando.anticipo / DT) + 2);
    // the AI kicks with the whole wind-up, as always
    expect(espera('ai', 0.12)).toBeGreaterThanOrEqual(Math.floor(T.shotPrep / DT));
  });

  it('un botón apretado un poco antes de poder hacerlo se guarda y se cumple', () => {
    const m = mk({}, true); clear(m); const p = fam(m, 'sophie'), foe = rival(m, 1); put(p, 600, MID); put(foe, 690, MID + 30); ball(m, 300, MID);
    p.act = { kind: 'bump', t: 0, dur: 0.2 }; p.state = 'bump';
    for (let i = 0; i < 60 && p.act && p.act.dur - p.act.t > 0.1; i++) step(m);
    p.input = inp({ shoot: true, shootPressed: true }); step(m); p.input = inp();
    expect(p.cola).toBeTruthy(); expect(p.state).toBe('bump');
    for (let i = 0; i < 12 && (p.state as string) !== 'slide'; i++) step(m);
    expect(p.state).toBe('slide');
  });
  it('pero si faltaba mucho, no: nadie se barre medio segundo después', () => {
    const m = mk({}, true); clear(m); const p = fam(m, 'sophie'); put(p, 600, MID); ball(m, 300, MID);
    p.act = { kind: 'bump', t: 0, dur: 0.6 }; p.state = 'bump';
    p.input = inp({ shoot: true, shootPressed: true }); step(m); p.input = inp();
    expect(p.cola ?? null).toBeNull();
    for (let i = 0; i < 60; i++) { step(m); expect(p.state).not.toBe('slide'); }
  });
  it('saltar justo antes de caer salta otra vez', () => {
    const m = mk({}, true); clear(m); const p = fam(m, 'sophie'); put(p, 600, MID); ball(m, 300, MID);
    p.input = inp({ jump: true, jumpPressed: true }); step(m); p.input = inp();
    expect(p.z).toBeGreaterThan(0);
    for (let i = 0; i < 90 && !(p.z > 0 && p.z < 12 && p.vz < 0); i++) step(m);
    expect(p.z).toBeGreaterThan(0);
    p.cd.jump = 0; p.input = inp({ jump: true, jumpPressed: true }); step(m); p.input = inp();
    let alto = 0; for (let i = 0; i < 30; i++) { p.cd.jump = Math.min(p.cd.jump, 0.02); step(m); alto = Math.max(alto, p.z); }
    expect(alto).toBeGreaterThan(20);
  });
  it('Tiro con un pase de un compañero en camino es un tiro de primera, no una barrida, aunque falte más de medio segundo', () => {
    const m = mk({}, true); clear(m); const p = fam(m, 'sophie'), q = fam(m, 'mama'); put(p, 700, MID); put(q, 520, MID);
    ball(m, 530, MID, 0, 300, 0, 0); m.ball.lastTouch = { team: 0, player: q.id, t: m.t }; m.lastPass = { from: q.id, to: p.id, t: m.t, team: 0 };
    for (let i = 0; i < 3; i++) { p.input = inp(); step(m); }
    p.input = inp({ shoot: true, shootPressed: true }); step(m); p.input = inp();
    expect(p.state).not.toBe('slide'); expect(p.buf).toBeTruthy();
    let first = false; for (let i = 0; i < 80 && !first; i++) { step(m); expect(p.state).not.toBe('slide'); if (p.act?.kind === 'kick') first = !!p.act.plan?.first; }
    expect(first).toBe(true);
  });
});

describe('la imagen entre dos pasos', () => {
  it('pone a cada uno a mitad de camino y lo devuelve exactamente a su sitio', () => {
    const m = mk({}, true), e = new Entre(); const p = fam(m, 'sophie'); put(p, 600, MID); p.input = inp({ mx: 1 });
    for (let i = 0; i < 20; i++) { e.guarda(m); step(m); p.input = inp({ mx: 1 }); }
    const x1 = p.x, h = hashMatch(m); e.guarda(m); const x0 = p.x; step(m); const x2 = p.x, h2 = hashMatch(m);
    expect(x2).toBeGreaterThan(x1); expect(x0).toBe(x1);
    e.pon(m, 0.5); expect(p.x).toBeCloseTo((x0 + x2) / 2, 6); e.pon(m, 0.1); expect(p.x).toBeCloseTo((x0 + x2) / 2, 6);
    e.quita(m); expect(p.x).toBe(x2); expect(hashMatch(m)).toBe(h2); expect(h).not.toBe(h2);
    e.quita(m); expect(p.x).toBe(x2);
  });
  it('un salto de la imagen (un saque) no se desliza', () => {
    const m = mk({}, true), e = new Entre(), p = fam(m, 'sophie'); put(p, 100, 40); e.guarda(m); p.x = 700; e.pon(m, 0.5); expect(p.x).toBe(700); e.quita(m); expect(p.x).toBe(700);
  });
  it('el reloj dice cuánto lleva del paso siguiente', () => {
    const c = new StepClock(); expect(c.steps(DT * 1.5)).toBe(1); expect(c.fase).toBeCloseTo(0.5, 5); c.reset(); expect(c.fase).toBe(0);
  });
});

describe('la vibración del control', () => {
  const ev = (k: string, who?: number, v = 0): MatchEvent => ({ k, x: 0, y: 0, z: 0, who, v });
  it('vibra lo que le pasa a la persona, y los goles para todos', () => {
    const m = mk(); const p = fam(m, 'sophie'), q = fam(m, 'mama'); p.control = 'human'; p.humanSlot = 1;
    expect(golpeDe(ev('hit', p.id), m)?.slot).toBe(1); expect(golpeDe(ev('hit', q.id), m)).toBeNull();
    expect(golpeDe(ev('goal'), m)?.slot).toBe(-1); expect(golpeDe(ev('bounce'), m)).toBeNull();
    const pase = golpeDe(ev('kick', p.id, 200), m)!.g, tiro = golpeDe(ev('kick', p.id, 520), m)!.g; expect(tiro[0]).toBeGreaterThan(pase[0]);
  });
  it('un golpe flojo no corta uno fuerte, y apagada no hace nada', () => {
    const m = mk(), p = fam(m, 'sophie'); p.control = 'human'; p.humanSlot = 0;
    const dados: number[] = []; const pad = { index: 0, vibrationActuator: { playEffect: async (_: string, o: any) => { dados.push(o.duration); } } };
    const v = new Vibra(() => [{ slot: 0, pad }], () => false);
    v.evento(ev('goal'), m); v.evento(ev('kick', p.id, 200), m); expect(dados).toEqual([420]);
    v.on = false; v.evento(ev('goal'), m); expect(dados.length).toBe(1);
  });
});
