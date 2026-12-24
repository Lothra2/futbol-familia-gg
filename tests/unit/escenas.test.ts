import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { APERTURA, DUELO, PIEZAS } from '../../src/audio/songs';
import { CARTAS, TIEMPOS } from '../../src/ui/apertura';
import { DUELO_T } from '../../src/ui/vs';
import { MARCA_T } from '../../src/ui/marcador';
import { FIN_T } from '../../src/ui/final';
import { resumen } from '../../src/ui/result';
import { seEscribe } from '../../src/view/letras';
import { createMatch } from '../../src/core/match';
import { GOLPE, bola, sitio } from '../../src/ui/penales';
import { PEN } from '../../src/core/penalties';
import { GOAL, MID } from '../../src/core/field';
import type { Pen } from '../../src/core/state';
import { FAMILIA, GOLPES, HEROES, TIERRAS } from '../../src/ui/portada';
import { LADOS, entra, rebasa, sacude, sale, tramo } from '../../src/ui/lienzo';
import { KINGDOMS } from '../../src/data/kingdoms';
import { sanitize, defaultSave } from '../../src/save/save';

const hoja = (id: string, viejos = false): { anims: Record<string, { frames: number; seq?: number[] }> } => JSON.parse(readFileSync(`public/assets/${viejos ? 'nes' : 'nk'}/${id}.json`, 'utf8'));
/** A blow of the music within a sixteenth of that second. */
const golpea = (z: typeof APERTURA, t: number): boolean => { const st = 15 / z.bpm!; return z.ev(z.tonic ?? 62, st).some((e) => Math.abs(e.t - t) < st * 0.6); };

describe('las escenas de fuera del partido', () => {
  it('la apertura y el VS duran lo que su música y caen en sus golpes', () => {
    expect(APERTURA.pasos * (15 / APERTURA.bpm!)).toBeCloseTo(TIEMPOS.fin, 5);
    for (const [n, t] of Object.entries(TIEMPOS)) if (n !== 'carta' && n !== 'rival' && n !== 'fin') expect(golpea(APERTURA, t), `${n} ${t}`).toBe(true);
    for (let i = 0; i < CARTAS.length; i++) expect(golpea(APERTURA, TIEMPOS.familia + i * TIEMPOS.carta + 0.4), CARTAS[i].id).toBe(true);
    for (const g of GOLPES.apertura) expect(golpea(APERTURA, TIEMPOS.rompe + g), `logo ${g}`).toBe(true);
    for (const [n, t] of Object.entries(DUELO_T)) expect(golpea(DUELO, t), `${n} ${t}`).toBe(true);
    expect(DUELO_T.fin).toBeLessThan(DUELO.pasos * (15 / DUELO.bpm!)); expect(Object.keys(PIEZAS)).toContain('apertura');
  });
  it('todos los de la familia tienen las poses de su tarjeta, en los muñecos nuevos y en los de antes', () => {
    expect(CARTAS.map((c) => c.id).sort()).toEqual([...FAMILIA].sort());
    for (const c of CARTAS) {
      const nk = hoja(c.id), m = nk.anims[c.anim[0]]; expect(m, c.id).toBeDefined(); for (const [, p] of c.poses) expect(p, `${c.id} pose ${p}`).toBeLessThan(m.frames);
      expect(c.anim.some((a) => hoja(c.id, true).anims[a]), `${c.id} antes`).toBe(true); expect(c.poses.every(([t], i) => i === 0 || t > c.poses[i - 1][0]), c.id).toBe(true); expect(c.poses.some(([t]) => t === 0), c.id).toBe(true);
    }
    for (const [op, h] of Object.entries(HEROES)) expect(h.anims.some((a) => hoja(h.quien).anims[a]), op).toBe(true);
  });
  it('el marcador va en orden: el nombre, el tablero, el número nuevo, todos juntos y el fin', () => {
    const t = [MARCA_T.nombre, MARCA_T.tablero, MARCA_T.cambia, MARCA_T.junta, MARCA_T.fin]; expect([...t].sort((a, b) => a - b)).toEqual(t);
    // the number has time to be read, and all of it is short: the match is waiting
    expect(MARCA_T.tablero - MARCA_T.nombre).toBeGreaterThan(0.7); expect(MARCA_T.fin - MARCA_T.cambia).toBeGreaterThan(2); expect(MARCA_T.fin).toBeLessThanOrEqual(4.2);
  });
  it('la escena del final dice lo que pasó, con quien más hizo en el podio, y todo se puede escribir con las letras del juego', () => {
    const de = (o: { score: [number, number]; goles?: [number, number][]; atajo?: number; pen?: [number[], number[]]; gana?: 0 | 1; versus?: boolean; rival?: string; cup?: Parameters<typeof resumen>[2] }): ReturnType<typeof resumen> => {
      const m = createMatch({ seed: 3 } as Parameters<typeof createMatch>[0]); m.score = o.score; m.penWinner = o.gana ?? null; if (o.pen) m.pen = { kicks: o.pen } as unknown as Pen;
      for (const [i, n] of o.goles ?? []) m.players[i].stats2.goals = n; const gk = m.players.find((p) => p.team === 0 && p.role === 'gk')!; gk.stats2.saves = o.atajo ?? 0;
      const r = resumen(m, { rival: (o.rival ?? 'buho') as 'buho', versus: !!o.versus }, o.cup ?? null); for (const t of [r.grito, r.cinta ?? '', r.hizo, r.nombre.toUpperCase()]) expect(seEscribe(t), t).toBe(true); return r;
    };
    const m0 = createMatch({ seed: 3 } as Parameters<typeof createMatch>[0]), campo = (t: 0 | 1): number => m0.players.findIndex((p) => p.team === t && p.role !== 'gk');
    const g = de({ score: [3, 1], goles: [[campo(0), 3]] }); expect([g.como, g.gana, g.hizo, g.star?.team]).toEqual(['gana', 0, '3 GOLES', 0]);
    // nobody scored: the keeper is the one who won it
    const p = de({ score: [0, 0], gana: 0, atajo: 2, pen: [[1, 0, 1], [0, 0, 1]] }); expect([p.como, p.star?.role, p.hizo, p.pens]).toEqual(['gana', 'gk', '2 ATAJADAS', [2, 1]]);
    expect(de({ score: [0, 2] })).toMatchObject({ como: 'pierde', gana: 1, cinta: 'LA REVANCHA ES TUYA' }); expect(de({ score: [1, 1] })).toMatchObject({ como: 'empate', gana: null });
    // two people against each other: whoever won has the party
    const v = de({ score: [1, 2], versus: true, goles: [[campo(1), 2]] }); expect([v.como, v.gana, v.star?.team]).toEqual(['gana', 1, 1]);
    for (const k of KINGDOMS) { const c = de({ score: [2, 0], rival: k.species, goles: [[campo(0), 2]], cup: { kind: 'advance', trophy: k.id } as never }); expect(c).toMatchObject({ como: 'copa', trofeo: k.id }); expect(seEscribe(k.name.toUpperCase()), k.name).toBe(true); }
    expect(de({ score: [2, 0], cup: { kind: 'champion' } as never })).toMatchObject({ grito: '¡CAMPEONES!', trofeo: 'copa', campeon: true }); expect(de({ score: [0, 1], cup: { kind: 'rematch' } as never }).como).toBe('pierde');
    const t = [FIN_T.tapa, FIN_T.abre, FIN_T.grito, FIN_T.cuenta, FIN_T.llega, FIN_T.revancha]; expect([...t].sort((x, y) => x - y)).toEqual(t); expect(FIN_T.llega).toBeLessThan(2);
  });
  it('en los penales el balón sale cuando el botín lo toca y llega donde dicen las reglas, en cualquier pantalla y para los dos equipos', () => {
    const pen = (o: Partial<Pen>): Pen => ({ turn: 0, first: 0, kicks: [[], []], round: 0, step: 'fly', t: 0, aimY: MID, aimZ: 0.4, shotZ: 12, decisive: null, aim: { zone: 1, y: MID }, shooter: 0, keeper: 1, outcome: 'goal', shotY: MID + 24, diveY: MID - 25, winner: null, seed: 0, ...o });
    for (const [W, H] of [[506, 234], [337, 234], [426, 240], [640, 384]]) for (const turn of [0, 1] as const) {
      const G = sitio(W, H, turn === 0 ? 1 : -1), en = (o: Partial<Pen>): ReturnType<typeof bola> => bola({ pen: pen({ turn, ...o }) }, G);
      expect(G.top, 'the scoreboard is over the goal').toBeGreaterThan(36); expect(G.x0).toBeGreaterThan(20);
      const quieta = en({ step: 'aim' }); expect(quieta.x).toBe(G.cx); expect(quieta.y).toBeLessThan(H - 20); expect(en({ t: GOLPE - 0.01 }).y).toBe(quieta.y);
      // the post of the greater y is on the right when the family kicks and on the left when the rivals do
      const fin = en({ t: PEN.fly }); expect(Math.sign(fin.x - G.cx)).toBe(turn === 0 ? 1 : -1); expect(fin.x).toBeGreaterThan(G.x0); expect(fin.x).toBeLessThan(G.x1); expect(fin.y).toBeGreaterThan(G.top); expect(fin.y).toBeLessThan(G.gy); expect(fin.r).toBeLessThan(quieta.r);
      // nothing jumps when the result comes
      for (const outcome of ['goal', 'saved', 'post', 'miss'] as const) { const a = en({ t: PEN.fly, outcome }), b = en({ step: 'result', t: 0.001, outcome }); expect(Math.hypot(a.x - b.x, a.y - b.y), outcome).toBeLessThan(3); }
      const dentro = en({ step: 'result', t: 1.5 }); expect(dentro.dentro).toBe(true); expect(dentro.y).toBeGreaterThan(fin.y); expect(dentro.y).toBeLessThanOrEqual(G.gy);
      const palo = en({ shotY: GOAL.y1, t: PEN.fly, outcome: 'post' }); expect(Math.abs(palo.x - (turn === 0 ? G.x1 : G.x0))).toBeLessThan(3);
    }
  });
  it('cada reino tiene su lado y su paisaje', () => { for (const k of KINGDOMS) expect(LADOS[k.id], k.id).toBeDefined(); expect(TIERRAS.length).toBe(4); expect(new Set(TIERRAS.map((t) => t.mundo)).size).toBe(4); });
  it('las curvas del movimiento empiezan y terminan en su sitio', () => {
    for (const f of [sale, entra, rebasa]) { expect(f(0)).toBeCloseTo(0, 6); expect(f(1)).toBeCloseTo(1, 6); expect(f(3)).toBeCloseTo(1, 6); } expect(rebasa(0.7)).toBeGreaterThan(1); expect(tramo(5, 4, 6)).toBe(0.5); expect(sacude(-1, 9)).toBe(0); expect(sacude(2, 9)).toBe(0);
  });
  it('el guardado recuerda la apertura, los muñecos y la vibración', () => {
    const d = defaultSave(); expect(d.stats.intro).toBe(false); expect(d.settings.cast).toBe('nuevos'); d.stats.intro = true; d.settings.cast = 'clasicos'; d.settings.vibra = false;
    const e = sanitize(JSON.parse(JSON.stringify(d))); expect(e.stats.intro).toBe(true); expect(e.settings.cast).toBe('clasicos'); expect(e.settings.vibra).toBe(false);
    expect(sanitize({ ...d, settings: { ...d.settings, cast: 'otros' as never } }).settings.cast).toBe('nuevos'); expect(sanitize({} as never).stats.intro).toBe(false);
  });
});
