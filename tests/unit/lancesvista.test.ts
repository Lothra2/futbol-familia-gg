import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MID } from '../../src/core/field';
import { createMatch, step } from '../../src/core/match';
import { setHumanInput } from '../../src/core/control';
import { launchSpecial } from '../../src/core/specials';
import { T } from '../../src/core/tuning';
import { CIERRA, RADIO, juicio, pintaVena, radioDe } from '../../src/view/LancesView';
import { mascara, seEscribe } from '../../src/view/letras';
import { golpeDe } from '../../src/input/vibra';
import { clear, fam, give, inp, put, rival } from './helpers';
import type { MatchEvent } from '../../src/core/types';

describe('el aro que se cierra', () => {
  it('es más grande cuanto más falta y toca la banda justo cuando llega', () => {
    expect(radioDe(0)).toBe(RADIO); expect(radioDe(-0.2)).toBe(RADIO); expect(radioDe(1)).toBe(RADIO + CIERRA);
    for (let e = 0.05; e < 1; e += 0.05) expect(radioDe(e)).toBeGreaterThan(radioDe(e - 0.05));
  });
  it('dice lo mismo que el juego: verde lejos, dorado al final, y tu toque según lo pronto que fue', () => {
    const { perfect, good } = T.vuelta;
    expect(juicio(good + 0.2, null, perfect, good)).toBe('espera'); expect(juicio(good - 0.01, null, perfect, good)).toBe('casi'); expect(juicio(perfect - 0.01, null, perfect, good)).toBe('ya');
    // pressed .1 s ago and it is here: perfect. Pressed .3 s ago: only stopped. Pressed .6 s ago: too early
    expect(juicio(0, 0.1, perfect, good)).toBe('perfecto'); expect(juicio(0, 0.3, perfect, good)).toBe('bueno'); expect(juicio(0, 0.6, perfect, good)).toBe('pronto');
    // and it can be told from the moment of the press
    expect(juicio(0.1, 0, perfect, good)).toBe('perfecto'); expect(juicio(0.3, 0, perfect, good)).toBe('bueno'); expect(juicio(0.6, 0, perfect, good)).toBe('pronto');
  });
});

describe('la vena del toro', () => {
  it('late: la segunda es más pequeña, las dos tienen contorno y miden lo mismo', () => {
    const a = pintaVena(0), b = pintaVena(1), cuenta = (v: { px: Uint8Array }, c: number): number => [...v.px].filter((x) => x === c).length;
    expect(a.w).toBe(b.w); expect(a.h).toBe(b.h); expect(cuenta(a, 1)).toBeGreaterThan(cuenta(b, 1)); expect(cuenta(b, 1)).toBeGreaterThan(20);
    for (const v of [a, b]) v.px.forEach((x, i) => { if (x === 1) for (const d of [-1, 1, -v.w, v.w]) expect(v.px[i + d]).toBeGreaterThan(0); });
  });
});

describe('las palabras', () => {
  it('el abecedario del juego tiene todas las letras de lo que se grita en la cancha', () => {
    let n = 0;
    for (const f of ['src/view/scenes/MatchScene.ts', 'src/view/LancesView.ts', 'src/view/ChargeBar.ts', 'src/ui/hud.ts']) {
      const s = readFileSync(f, 'utf8');
      for (const [, w] of s.matchAll(/['`]([¡¿][^'`$·]*)/g)) { n++; expect(seEscribe(w), `${f}: ${w}`).toBe(true); }
    }
    expect(n).toBeGreaterThan(30);
  });
  it('la L y la T van juntas, que ¡DEVUELTA! no son dos palabras', () => { expect(mascara('LT').w).toBe(mascara('LE').w - 2); expect(mascara('LA').w).toBe(mascara('LE').w); });
});

describe('lo que se siente en las manos', () => {
  const m = createMatch({ ai: 'none', skipKickoff: true, seed: 1, humans: [{ team: 0, slot: 4, humanSlot: 0, controls: 'full', fixed: true }] });
  const s = fam(m, 'sophie'), r = rival(m, 3), thor = fam(m, 'thor'), e = (k: MatchEvent['k'], who: number, v?: number): MatchEvent => ({ k, x: 0, y: 0, who, v } as MatchEvent);
  it('el golpe que viene lo siente a quien se lo van a dar, no quien lo da', () => {
    expect(golpeDe(e('amago', r.id, s.id), m)).toMatchObject({ slot: 0 }); expect(golpeDe(e('amago', s.id, r.id), m)).toBeNull();
  });
  it('el choque lo sienten los dos, y la parada de Thor toda la familia', () => {
    expect(golpeDe(e('choque', s.id, r.id), m)).toMatchObject({ slot: 0 }); expect(golpeDe(e('choque', r.id, s.id), m)).toMatchObject({ slot: 0 }); expect(golpeDe(e('tapa', thor.id, 2), m)).toMatchObject({ slot: -1 });
  });
});

describe('el poder doble', () => {
  it('la compañera que le suma el suyo se planta y carga: no se barre ni se va', () => {
    const m = createMatch({ ai: 'none', skipKickoff: true, seed: 1, humans: [{ team: 0, slot: 4, humanSlot: 0, controls: 'full', fixed: true }, { team: 0, slot: 3, humanSlot: 1, controls: 'full', fixed: true }] });
    for (const p of m.players) p.speedMult = 1; clear(m);
    const s = fam(m, 'sophie'), o = m.players.find((q) => q.humanSlot === 1)!; put(s, 700, MID); put(o, 640, MID + 20); give(m, s); m.bar[0] = 100; step(m); launchSpecial(m, s); m.events = [];
    let ya = false, x = 0; const ev: MatchEvent[] = [], poses = new Set<string>();
    for (let i = 0; i < 90 && m.special; i++) {
      const now = !ya && m.special.t / m.special.dur >= 0.7; if (now) { ya = true; x = o.x; }
      setHumanInput(m, 0, inp()); setHumanInput(m, 1, inp({ mx: ya ? 1 : 0, shootPressed: now })); step(m); ev.push(...m.events); m.events = []; if (ya && m.special) poses.add(o.act?.kind ?? o.state);
    }
    expect(ev.some((q) => q.k === 'doblelisto' && q.who === o.id)).toBe(true); expect(ev.some((q) => q.k === 'slide' && q.who === o.id)).toBe(false);
    expect([...poses]).toEqual(['junta']); expect(Math.abs(o.x - x)).toBeLessThan(4);
    // and she is free again soon after
    for (let i = 0; i < 90 && o.act; i++) { setHumanInput(m, 1, inp({ mx: 1 })); step(m); } expect(o.act).toBeFalsy();
  });
});
