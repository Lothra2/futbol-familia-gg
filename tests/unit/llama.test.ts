import { describe, expect, it } from 'vitest';
import { MID } from '../../src/core/field';
import { createMatch, step } from '../../src/core/match';
import { setHumanInput } from '../../src/core/control';
import { launchSpecial, superShot } from '../../src/core/specials';
import { cita } from '../../src/core/vuelta';
import { T } from '../../src/core/tuning';
import { llama, poder } from '../../src/input/llama';
import { clear, fam, give, inp, put, rival } from './helpers';
import type { Match, Player } from '../../src/core/state';

/** Which button of the touch screen lights up under the thumb of a person. */
const mk = (controls: 'full' | 'easy' = 'full', away: 'tiburon' | 'dragon' = 'tiburon'): { m: Match; s: Player; r: Player; luz: () => string } => {
  const m = createMatch({ ai: 'none', skipKickoff: true, seed: 1, away, humans: [{ team: 0, slot: 4, humanSlot: 0, controls, fixed: true }] });
  for (const p of m.players) p.speedMult = 1; clear(m); step(m);
  return { m, s: fam(m, 'sophie'), r: rival(m, 3), luz: () => { const l = llama(m, m.humans[0]); return l ? l.btn + (l.ya ? '!' : '') : ''; } };
};
const anda = (m: Match, n: number, f?: (i: number) => Parameters<typeof inp>[0]): void => { for (let i = 0; i < n; i++) { setHumanInput(m, 0, inp(f?.(i))); step(m); } };

describe('los botones táctiles contestan al partido', () => {
  it('sin nada encima no se enciende ninguno', () => { const { m, s, luz } = mk(); put(s, 400, MID); give(m, s); anda(m, 5); expect(luz()).toBe(''); });
  it('un golpe que viene enciende Salto, y con controles fáciles el único botón', () => {
    for (const [c, b] of [['full', 'jump!'], ['easy', 'shoot!']] as const) {
      const { m, s, r, luz } = mk(c); put(s, 400, MID); put(r, 414, MID); r.facing = -1; give(m, s); r.input = inp({ shootPressed: true }); anda(m, 1); r.input = inp(); anda(m, 3); expect(luz()).toBe(b);
    }
  });
  it('un poder que viene enciende Tiro, y en el momento de apretar lo dice', () => {
    // (the wave of the shark goes through her; the fire of the dragon flies over her and it is Thor who has to answer)
    for (const [rey, portero] of [['tiburon', false], ['dragon', true]] as const) {
      const { m, s, r, luz } = mk('full', rey); put(s, 330, MID); put(r, 640, MID); r.facing = -1; give(m, r); anda(m, 1); superShot(m, r); const visto = new Set<string>();
      for (let i = 0; i < 90 && m.flight; i++) { anda(m, 1); const c = cita(m, m.humans[0]); if (!c || c.portero !== portero) continue; visto.add(luz()); if (c.eta <= T.vuelta.good) expect(luz()).toBe('shoot!'); }
      expect([...visto], rey).toEqual(['shoot', 'shoot!']);
    }
    // once she has pressed, the button has nothing else to say
    const b = mk(); put(b.s, 330, MID); put(b.r, 640, MID); b.r.facing = -1; give(b.m, b.r); anda(b.m, 1); superShot(b.m, b.r); anda(b.m, 2); expect(b.luz()).toBe('shoot'); anda(b.m, 2, (i) => ({ shootPressed: i === 0 })); expect(b.m.flight).not.toBeNull(); expect(b.luz()).toBe('');
  });
  it('mientras carga su propio poder, Tiro se enciende y avisa en lo amarillo', () => {
    const { m, s, luz } = mk(); put(s, 700, MID); give(m, s); m.bar[0] = 100; anda(m, 1); launchSpecial(m, s); let antes = 0, justo = 0;
    for (let i = 0; i < 80 && m.special; i++) { anda(m, 1); if (!m.special || m.special.charge.hit) break; const u = m.special.t / m.special.dur, l = luz(); if (u < T.charge.perfect[0] - 0.06) { antes++; expect(l).toBe('shoot'); } if (u > T.charge.perfect[0] && u < T.charge.perfect[1]) { justo++; expect(l).toBe('shoot!'); } }
    expect(antes).toBeGreaterThan(5); expect(justo).toBeGreaterThan(3);
  });
  it('cerca de quien carga su poder, Tiro; lejos no', () => {
    for (const [x, b] of [[680, 'shoot!'], [330, '']] as const) { const { m, s, r, luz } = mk(); put(s, x, MID); put(r, 720, MID); r.facing = -1; give(m, r); m.bar[1] = 100; anda(m, 1); launchSpecial(m, r); anda(m, 2); expect(m.special).not.toBeNull(); expect(luz()).toBe(b); }
  });
  it('Especial se llena con la barra y solo llama cuando se puede usar', () => {
    const { m, s } = mk(), h = m.humans[0]; put(s, 700, MID); m.bar[0] = 50; expect(poder(m, h)).toEqual({ u: 0.5, ya: false });
    give(m, s); m.bar[0] = 100; expect(poder(m, h)).toEqual({ u: 1, ya: true });
    m.ball.owner = null; expect(poder(m, h).ya).toBe(false); m.phase = 'goal'; expect(llama(m, h)).toBeNull();
  });
});
