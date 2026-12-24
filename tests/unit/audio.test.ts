import { describe, expect, it } from 'vitest';
import { FX_TO_SFX, SFX, renderSfx } from '../../src/audio/sfx';
import { FANFARRIA, LAMENTO, PIEZAS, SONGS, SONG_NAMES, acorde, barraDe, lugar, songBar, songBars, stepSeconds, type NoteEv, type Voice } from '../../src/audio/songs';
import { GRUPO, PERCUSION, PUESTOS, renderGolpe, renderNota, sala } from '../../src/audio/instrumentos';
import { GRITOS, completo, gritar, murmurar } from '../../src/audio/grada';
import { capasDe } from '../../src/audio/banda';
import { calorDe, prisaDe } from '../../src/audio/calor';
import { KIND_INDEX } from '../../src/core/specials';
import { MID, PITCH } from '../../src/core/field';
import { ball, mk } from './helpers';

describe('sound effects', () => {
  for (const [name, def] of Object.entries(SFX)) {
    it(`${name}: audible, finite, not clipping, short`, () => {
      const a = renderSfx(def, 44100);
      let peak = 0, sum = 0;
      for (const v of a) { expect(Number.isFinite(v)).toBe(true); peak = Math.max(peak, Math.abs(v)); sum += v * v; }
      expect(peak).toBeGreaterThan(0.05);
      expect(peak).toBeLessThanOrEqual(1);
      expect(Math.sqrt(sum / a.length)).toBeGreaterThan(0.015);
      expect(a.length / 44100).toBeLessThan(2.5);
    });
  }
  it('every mapped match event has a recipe', () => { for (const s of Object.values(FX_TO_SFX)) expect(SFX[s], s).toBeDefined(); });
  it('is deterministic', () => { expect(Array.from(renderSfx(SFX.whistle, 22050))).toEqual(Array.from(renderSfx(SFX.whistle, 22050))); });
});

describe('songs', () => {
  for (const name of SONG_NAMES) {
    it(`${name}: every bar has 16 steps, notes inside the bar, melody in a singable range`, () => {
      const s = SONGS[name];
      for (const sec of s.sections) {
        expect(sec.chords.length).toBe(sec.lead.length);
        for (const bar of sec.lead) expect(bar.trim().split(/\s+/).length, `${name}: "${bar}"`).toBe(16);
      }
      const barLen = stepSeconds(s) * 16;
      let lead = 0;
      for (let b = 0; b < songBars(s); b++) for (const ev of songBar(s, b)) {
        expect(ev.t).toBeGreaterThanOrEqual(0); expect(ev.t).toBeLessThan(barLen); expect(Number.isFinite(ev.midi)).toBe(true);
        if (ev.voice === 'lead') { lead++; expect(ev.midi).toBeGreaterThanOrEqual(48); expect(ev.midi).toBeLessThanOrEqual(96); }
      }
      expect(lead).toBeGreaterThan(30);
    });
  }
  it('bars wrap around the loop', () => { const s = SONGS.menu; expect(songBar(s, 0)).toEqual(songBar(s, songBars(s))); });
});

describe('la banda', () => {
  it('cada ritmo tiene dieciséis pasos en todos sus instrumentos', () => {
    for (const [name, s] of Object.entries(SONGS)) for (const [g, G] of Object.entries(s.grooves)) {
      for (const P of [G.p0, G.p1, G.p2]) for (const [v, pat] of Object.entries(P ?? {})) expect(pat!.length, `${name}/${g}/${v}`).toBe(16);
      for (const x of [G.bajo, G.arp, G.acordes, G.guitarra]) if (x) expect(x.length, `${name}/${g}: ${x}`).toBe(16);
    }
  });
  it('la melodía no choca con su acorde en las notas largas', () => {
    for (const [name, s] of Object.entries(SONGS)) for (let b = 0; b < songBars(s); b++) {
      const { sec, dentro } = lugar(s, b), cs = sec.chords[dentro].split(' ').map(acorde), st = stepSeconds(s);
      for (const e of songBar(s, b)) if (e.voice === 'lead' && e.dur / st > 7) {
        const a = cs[Math.min(cs.length - 1, Math.floor((e.t / st / 16) * cs.length))], r = (((e.midi - s.tonic - a.root) % 12) + 12) % 12;
        expect(a.tonos.some((t) => t % 12 === r || r === 2 || r === 9), `${name} compás ${b}: ${r} sobre ${sec.chords[dentro]}`).toBe(true);
      }
    }
  });
  it('todos los instrumentos suenan, sin romperse y con su sitio en la mezcla', () => {
    const t = (voz: 'pulso' | 'acero' | 'acordeon' | 'sierra', acordes: 'metal' | 'cuerda' | 'organo') => ({ voz, acordes });
    const revisa = (n: string, x: Float32Array): void => { let p = 0, e = 0; for (const v of x) { if (!Number.isFinite(v)) throw new Error(n); p = Math.max(p, Math.abs(v)); e += v * v; } expect(p, n).toBeGreaterThan(0.1); expect(p, n).toBeLessThan(2.2); expect(Math.sqrt(e / x.length), n).toBeGreaterThan(0.01); };
    for (const v of ['lead', 'harm', 'arp', 'bass', 'stab', 'pad', 'gtr', 'mute'] as Voice[]) for (const k of [t('pulso', 'metal'), t('acero', 'organo'), t('acordeon', 'organo'), t('sierra', 'cuerda')]) {
      const s = renderNota(v, k, v === 'bass' ? 40 : v === 'gtr' || v === 'mute' ? 45 : 69, 0.3, 22050); revisa(`${v} ${k.voz}`, s.l); if (s.r) revisa(`${v} ${k.voz} derecha`, s.r);
    }
    for (const p of PERCUSION) revisa(p, renderGolpe(p, 22050, 1));
    for (const g of Object.values(GRUPO)) expect(PUESTOS[g], g).toBeDefined();
    const s = sala(22050, 0.5); let e = 0; for (const v of s.l) e += v * v; expect(e).toBeCloseTo(0.5, 2);
  });
  it('con más calor entran más instrumentos', () => { expect(capasDe(0)[2]).toBe(0); expect(capasDe(1)).toEqual([1, 1, 1]); expect(capasDe(0.3)[1]).toBeGreaterThan(capasDe(0)[1]); });
  it('las piezas del gol y del final caben en su tiempo y se pueden cantar', () => {
    for (const [n, z] of Object.entries({ FANFARRIA, LAMENTO, ...PIEZAS })) {
      const ev: NoteEv[] = z.ev(62, 0.1); expect(ev.length, n).toBeGreaterThan(10);
      for (const e of ev) { expect(e.t, n).toBeGreaterThanOrEqual(0); expect(e.t, n).toBeLessThan(z.pasos * 0.1); if (e.voice === 'lead') { expect(e.midi).toBeGreaterThanOrEqual(55); expect(e.midi).toBeLessThanOrEqual(98); } }
    }
  });
  it('vuelve del gol al principio de una parte', () => { const s = SONGS.volcan; expect(lugar(s, barraDe(s, 2)).dentro).toBe(0); expect(barraDe(s, 0)).toBe(0); });
  it('cada poder tiene su sonido', () => { for (const k of KIND_INDEX) expect(SFX[`sale_${k}`], k).toBeDefined(); });
});

describe('la grada', () => {
  it('grita y murmura sin romperse, en los dos oídos', () => {
    for (const s of [completo(gritar({ ...GRITOS.gol, voces: 4, dur: 1 })), completo(murmurar(3))]) for (const c of [s.l, s.r!]) { let p = 0; for (const v of c) { if (!Number.isFinite(v)) throw new Error('nan'); p = Math.max(p, Math.abs(v)); } expect(p).toBeGreaterThan(0.1); expect(p).toBeLessThanOrEqual(0.56); }
  });
  it('el murmullo da la vuelta sin costura', () => { const { l } = completo(murmurar(4)); let salto = 0; for (let i = 1; i < l.length; i++) salto = Math.max(salto, Math.abs(l[i] - l[i - 1])); expect(Math.abs(l[0] - l[l.length - 1])).toBeLessThanOrEqual(salto); });
});

describe('el calor del partido', () => {
  it('sube cerca del arco, al final y con un poder, y baja en el medio', () => {
    const m = mk(); ball(m, PITCH.w / 2, MID); const medio = calorDe(m); ball(m, PITCH.w - 60, MID); const area = calorDe(m); expect(area).toBeGreaterThan(medio + 0.2);
    ball(m, PITCH.w / 2, MID); m.half = 2; m.clock = m.halfLength - 10; expect(calorDe(m)).toBeGreaterThan(medio + 0.3); expect(prisaDe(m)).toBe(true); m.half = 1; expect(prisaDe(m)).toBe(false);
    m.phase = 'goal'; expect(calorDe(m)).toBe(1);
  });
});
