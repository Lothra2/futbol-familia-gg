import { describe, expect, it } from 'vitest';
import { MID } from '../../src/core/field';
import { createMatch, step } from '../../src/core/match';
import { setHumanInput } from '../../src/core/control';
import { amaga } from '../../src/core/lances';
import { superShot } from '../../src/core/specials';
import { Maestro, VECES, type Aviso } from '../../src/view/maestro';
import { sanitize } from '../../src/save/save';
import { clear, fam, give, inp, put, rival } from './helpers';
import type { MatchEvent } from '../../src/core/types';

const mk = (controls: 'full' | 'easy' = 'full') => {
  const m = createMatch({ ai: 'none', skipKickoff: true, seed: 1, away: 'tiburon', humans: [{ team: 0, slot: 4, humanSlot: 0, controls, fixed: true }] }); clear(m);
  const s = fam(m, 'sophie'), r = rival(m, 3); put(s, 330, MID); put(r, 640, MID); return { m, s, r };
};
const e = (k: MatchEvent['k'], who?: number, v?: number): MatchEvent => ({ k, x: 0, y: 0, who, v } as MatchEvent);

describe('el maestro', () => {
  it('avisa del primer golpe con cámara lenta, dice el botón de cada quien y se cansa a las tres', () => {
    const { m, s, r } = mk(), vistas: Record<string, number> = {}; let guarda = 0; const M = new Maestro(vistas, () => { guarda++; }, true);
    const a = M.mira(m, [e('amago', r.id, s.id)])!; expect(a.txt).toContain('Salto (U)'); expect(a.lenta![1]).toBeLessThan(0.5); expect(guarda).toBe(1);
    expect(M.mira(m, [e('amago', r.id, r.id)])).toBeNull();   // (it is not for her)
    expect(M.mira(m, [e('amago', r.id, s.id)])).not.toBeNull(); expect(M.mira(m, [e('amago', r.id, s.id)])).not.toBeNull();
    expect(vistas.amago).toBe(VECES.amago); expect(M.mira(m, [e('amago', r.id, s.id)])).toBeNull();
    const f = mk('easy'); expect(new Maestro({}, () => undefined, false).mira(f.m, [e('amago', f.r.id, f.s.id)])!.txt).toBe('¡Te van a pegar! Toca Patea y salta');
  });
  it('lo que ya hizo bien no se le explica', () => {
    const { m, s, r } = mk(), M = new Maestro({}, () => undefined, false);
    M.mira(m, [e('finta', s.id, r.id)]); expect(M.sabe('amago')).toBe(true); expect(M.mira(m, [e('amago', r.id, s.id)])).toBeNull();
    M.mira(m, [e('tapa', 1, 2)]); expect(M.sabe('poder')).toBe(true);
  });
  it('el poder que viene se explica una vez, un momento antes de llegar', () => {
    const { m, r } = mk(); give(m, r); step(m); m.events = []; superShot(m, r); const M = new Maestro({}, () => undefined, false), dichos: Aviso[] = [];
    for (let i = 0; i < 200 && m.flight; i++) { setHumanInput(m, 0, inp()); step(m); const a = M.mira(m, m.events); m.events = []; if (a) { dichos.push(a); expect(m.flight!.t).toBeGreaterThan(0.05); } }
    expect(dichos).toHaveLength(1); expect(dichos[0].txt).toMatch(/Tiro justo cuando llegue y (se lo devuelves|Thor la tapa)/);
  });
  it('la cámara lenta da tiempo: un golpe que tarda .38 s se ve más de un segundo', () => {
    const { m, s, r } = mk(); put(r, 356, MID); give(m, s); step(m); m.events = []; amaga(m, r, s, 'hit'); const a = new Maestro({}, () => undefined, false).mira(m, m.events)!, w = r.act!.wind!;
    const [t, k] = a.lenta!; expect(t * k < w ? t + (w - t * k) : w / k).toBeGreaterThan(0.95);
  });
  it('se guarda en el progreso y un guardado raro no lo rompe', () => {
    expect(sanitize({ version: 1, stats: { clases: { amago: 2, poder: 'x', carga: 99 } } }).stats.clases).toEqual({ amago: 2, carga: 9 }); expect(sanitize({ version: 1, stats: { clases: 7 } }).stats.clases).toEqual({}); expect(sanitize({}).stats.clases).toEqual({});
  });
});
