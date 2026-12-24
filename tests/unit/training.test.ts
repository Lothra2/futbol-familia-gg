import { describe, expect, it } from 'vitest';
import { createMatch, step } from '../../src/core/match';
import { setHumanInput } from '../../src/core/control';
import { Training, CHALLENGES } from '../../src/app/training';
import { botFrame, newBot } from '../../src/core/ai/testbots';
import { cuenta, lances } from '../../src/core/lances';
import { cita } from '../../src/core/vuelta';
import { pideDojo, sparring } from '../../src/core/dojo';
import { fam, give, inp, put } from './helpers';

const mk = (): ReturnType<typeof createMatch> => createMatch({ seed: 3, training: true, humans: [{ team: 0, slot: 4, humanSlot: 0, controls: 'full' }] });

describe('entrenamiento con Thor', () => {
  it('no hay reloj: el partido nunca termina y la barra siempre esta llena', () => {
    const m = mk();
    for (let i = 0; i < 60 * 60 * 5; i++) step(m);
    expect(m.phase).not.toBe('over'); expect(m.bar[0]).toBe(100); expect(m.halfLength).toBeGreaterThan(1e6);
  });
  it('los rivales de campo son conos: no se quedan con el balon y, si los tumban, vuelven a su sitio', () => {
    const m = mk(); const st = newBot('sophie');
    const cones = m.players.filter((p) => p.team === 1 && p.role !== 'gk').map((p) => [p.x, p.y]);
    for (let i = 0; i < 60 * 90; i++) { setHumanInput(m, 0, botFrame(m, m.humans[0], st)); step(m); const o = m.players.find((q) => q.id === m.ball.owner); expect(o && o.team === 1 && o.role !== 'gk').toBeFalsy(); }
    // a power shot or a tackle may send one flying: it walks back to its spot
    for (let i = 0; i < 60 * 6; i++) step(m);
    m.players.filter((p) => p.team === 1 && p.role !== 'gk').forEach((p, i) => { expect(Math.hypot(p.x - cones[i][0], p.y - cones[i][1])).toBeLessThan(40); });
  });
  it('los retos avanzan en orden con lo que hace la familia y terminan', () => {
    const m = mk(); const t = new Training(m);
    expect(t.update(m)).toMatchObject({ index: 0, have: 0, need: 5 });
    const f = m.players.filter((p) => p.team === 0 && p.role !== 'gk');
    f[0].stats2.passes = 5;
    expect(t.update(m)).toMatchObject({ justDone: true, index: 1 });
    f[0].stats2.chips = 2; expect(t.update(m).justDone).toBe(true);
    f[1].stats2.goals = 3; expect(t.update(m).justDone).toBe(true);
    m.data.spins = 2; expect(t.update(m).justDone).toBe(true);
    f[1].stats2.spGoals = 1; expect(t.update(m).justDone).toBe(true);
    cuenta(m, 'ole', 0); cuenta(m, 'finta', 0); expect(t.update(m)).toMatchObject({ have: 2, need: 3 }); cuenta(m, 'ole', 0); expect(t.update(m).justDone).toBe(true);
    cuenta(m, 'vuelta', 0); cuenta(m, 'tapa', 0); expect(t.update(m).justDone).toBe(true);
    m.data.penGoals = 2; const v = t.update(m);
    expect(v.allDone).toBe(true); expect(v.title).toContain('completo');
    expect(CHALLENGES.length).toBe(8);
  });
  it('con controles faciles se saltan el pase alto y la patada giratoria (no tienen esos botones)', () => { const m = mk(); const t = new Training(m, true); expect(t.total).toBe(6); });
  it('el reto de penales empieza una práctica: solo patea la familia, nadie gana y se vuelve al juego al meter 2', () => {
    const m = mk(); const t = new Training(m); const st = newBot('sophie');
    const f = m.players.filter((p) => p.team === 0 && p.role !== 'gk');
    f[0].stats2.passes = 5; t.update(m); f[0].stats2.chips = 2; t.update(m); f[1].stats2.goals = 3; t.update(m); m.data.spins = 2; t.update(m); f[1].stats2.spGoals = 1; t.update(m);
    for (let i = 0; i < 3; i++) cuenta(m, 'ole', 0); t.update(m); for (let i = 0; i < 2; i++) cuenta(m, 'vuelta', 0); t.update(m);
    for (let i = 0; i < 60 * 20 && m.phase !== 'penalties'; i++) { setHumanInput(m, 0, botFrame(m, m.humans[0], st)); step(m); if (i % 6 === 0) t.update(m); }
    expect(m.phase).toBe('penalties'); expect(m.pen!.practice).toBe(true);
    let done = false, sawRival = false;
    for (let i = 0; i < 60 * 400 && !done; i++) { setHumanInput(m, 0, botFrame(m, m.humans[0], st)); step(m); if (m.pen && m.pen.turn !== 0) sawRival = true; if (i % 6 === 0) done = t.update(m).allDone; }
    expect(done).toBe(true);
    for (let i = 0; i < 60 * 4 && m.pen; i++) { step(m); t.update(m); }   // the practice ends when the celebration of the last goal is over
    expect(sawRival).toBe(false); expect(m.pen).toBeNull(); expect(m.phase).not.toBe('penalties'); expect(m.data.penGoals as number).toBeGreaterThanOrEqual(2);
  });
  it('el ejercicio de penales del menú se repite sin terminar nunca', () => {
    for (const drill of ['penal'] as const) {
      const m = mk(); const t = new Training(m, false, drill); const st = newBot('sophie');
      expect(t.total).toBe(1);
      let sets = 0;
      for (let i = 0; i < 60 * 500 && sets < 2; i++) { setHumanInput(m, 0, botFrame(m, m.humans[0], st)); step(m); if (i % 6 === 0) { const v = t.update(m); expect(v.allDone).toBe(false); if (v.justDone) sets++; } }
      expect(sets, drill).toBe(2);
    }
  });

  it('el dojo de los golpes: un cono despierta, avisa y pega, y se le puede esquivar saltando', () => {
    const m = mk(), s = fam(m, 'sophie'); put(s, 500, 200); give(m, s); pideDojo(m, 'golpes'); expect(sparring(m)).not.toBeNull();
    let avisos = 0, golpes = 0;
    // she stands still with the ball: he comes, warns and knocks her down, and the ball is hers again
    for (let i = 0; i < 60 * 14; i++) { setHumanInput(m, 0, inp()); step(m); for (const e of m.events) { if (e.k === 'amago') avisos++; if (e.k === 'hit') golpes++; } m.events = []; }
    expect(avisos).toBeGreaterThan(1); expect(golpes).toBeGreaterThan(0);
    // and now she jumps when the warning comes
    let salta = 0; const a = lances(m, 'ole', 0) + lances(m, 'finta', 0);
    for (let i = 0; i < 60 * 40 && lances(m, 'ole', 0) + lances(m, 'finta', 0) < a + 3; i++) {
      const o = m.players.find((q) => q.id === m.humans[0].id)!, viene = m.players.some((q) => q.act?.wind && q.act.target === o.id && q.act.t > (q.act.wind ?? 0) - 0.12);
      if (viene && salta <= 0) salta = 20; setHumanInput(m, 0, inp({ jump: salta > 14, jumpPressed: salta === 20 })); salta--; step(m); m.events = [];
    }
    expect(lances(m, 'ole', 0) + lances(m, 'finta', 0)).toBeGreaterThanOrEqual(a + 3);
    // asked to stop, he is a cone again
    pideDojo(m, null); expect(sparring(m)).toBeNull(); let av = 0; for (let i = 0; i < 60 * 8; i++) { setHumanInput(m, 0, inp()); step(m); av += m.events.filter((e) => e.k === 'amago').length; m.events = []; } expect(av).toBe(0);
  });
  it('al que lleva el balón corriendo también lo alcanza', () => {
    for (const vel of [0.7, 1]) {
      const m = mk(), s = fam(m, 'sophie'); put(s, 480, 200); give(m, s); pideDojo(m, 'golpes'); let avisos = 0;
      for (let i = 0; i < 60 * 24; i++) { const a = m.t * 0.8, p = m.players.find((q) => q.id === m.humans[0].id)!, d = Math.hypot(m.ball.x - p.x, m.ball.y - p.y) || 1, suyo = m.ball.owner === p.id; setHumanInput(m, 0, inp(suyo ? { mx: Math.cos(a) * vel, my: Math.sin(a) * vel } : { mx: (m.ball.x - p.x) / d, my: (m.ball.y - p.y) / d })); step(m); avisos += m.events.filter((e) => e.k === 'amago').length; m.events = []; }
      expect(avisos, `corriendo a ${vel}`).toBeGreaterThan(4);
    }
  });
  it('el dojo de los poderes: lanza uno tras otro, nunca es gol y se devuelven tocando Tiro a tiempo', () => {
    const m = mk(); pideDojo(m, 'poderes'); let poderes = 0, pulsa = false;
    for (let i = 0; i < 60 * 90 && lances(m, 'vuelta', 0) + lances(m, 'tapa', 0) < 2; i++) {
      const c = cita(m, m.humans[0]), ya = !!c && c.eta < 0.1 && !pulsa; if (ya) pulsa = true; if (!m.flight) pulsa = false;
      setHumanInput(m, 0, inp({ shootPressed: ya })); step(m); poderes += m.events.filter((e) => e.k === 'special').length; m.events = [];
    }
    expect(lances(m, 'vuelta', 0) + lances(m, 'tapa', 0)).toBeGreaterThanOrEqual(2); expect(poderes).toBeGreaterThan(0);
    const b = mk(); pideDojo(b, 'poderes'); let n = 0; for (let i = 0; i < 60 * 60; i++) { setHumanInput(b, 0, inp()); step(b); n += b.events.filter((e) => e.k === 'special').length; b.events = []; }
    expect(n).toBeGreaterThan(5); expect(b.score[1]).toBe(0);
  });
});
