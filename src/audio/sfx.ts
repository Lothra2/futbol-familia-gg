import { Filtro, ruido } from './instrumentos';

/** Sound effects synthesized from tiny recipes. No samples, no files: every sound is generated here, so there is nothing to license.
 *  `renderSfx` is pure (recipe in, samples out), so it runs the same in the browser and in unit tests. */

export type Wave = 'sq' | 'sin' | 'saw' | 'tri' | 'noise' | 'bell';
/** One layer of a sound. `f` slides exponentially from f[0] to f[1] Hz, `at` delays the layer, `lp` smooths noise (0..1, higher = darker).
 *  `bp` passes it through a band that moves from the first frequency to the second (third: how narrow), `cut` through a low-pass that moves,
 *  `drive` squashes it, `trem` makes it shiver (times a second, how deep), and a `bell` is a metal tone: `fm` its ratio and its bite. */
export interface Seg {
  w: Wave; f: [number, number]; d: number; v?: number; at?: number; duty?: number; vib?: [number, number]; lp?: number; atk?: number; curve?: number;
  bp?: [number, number, number]; cut?: [number, number]; drive?: number; trem?: [number, number]; fm?: [number, number];
}
/** `eco` is how much of the stadium answers (engine.ts sends it to the room). */
export interface SfxDef { segs: Seg[]; eco?: number }

const n = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12);
const tone = (w: Wave, midi: number, at: number, d: number, v = 0.5, extra: Partial<Seg> = {}): Seg => ({ w, f: [n(midi), n(midi)], d, at, v, ...extra });
const arp = (w: Wave, midis: number[], step: number, d: number, v = 0.45, extra: Partial<Seg> = {}): Seg[] => midis.map((m, i) => tone(w, m, i * step, d, v, extra));
const Z: [number, number] = [0, 0];
const aire = (d: number, v: number, bp: [number, number, number], extra: Partial<Seg> = {}): Seg => ({ w: 'noise', f: Z, d, v, bp, ...extra });
const ruge = (d: number, v: number, cut: [number, number], extra: Partial<Seg> = {}): Seg => ({ w: 'noise', f: Z, d, v, cut, ...extra });
/** The body of a blow: a skin that falls from `a` to `b` Hz, squashed. */
const golpe = (a: number, b: number, d: number, v: number, drive = 1.6, extra: Partial<Seg> = {}): Seg => ({ w: 'sin', f: [a, b], d, v, drive, ...extra });
const campana = (midi: number, at: number, d: number, v: number, extra: Partial<Seg> = {}): Seg => ({ w: 'bell', f: [n(midi), n(midi)], d, v, at, fm: [3.5, 1.6], curve: 2.4, ...extra });
const pito = (at: number, d: number): Seg[] => [{ w: 'sin', f: [2360, 2360], d, v: 0.4, vib: [36, 0.035], trem: [36, 0.45], atk: 0.015, at, curve: 0.5 }, { w: 'sin', f: [2790, 2790], d, v: 0.2, vib: [36, 0.03], trem: [36, 0.45], atk: 0.015, at, curve: 0.5 }, aire(d, 0.12, [3000, 3000, 2], { at, atk: 0.01, curve: 0.5 })];
/** The bark of Thor. */
const guau = (at: number, v = 0.7): Seg[] => [{ w: 'saw', f: [430, 190], d: 0.12, v, at, cut: [2600, 700], drive: 2 }, aire(0.07, v * 0.5, [1500, 700, 1.4], { at })];

export const SFX: Record<string, SfxDef> = {
  heart: { segs: [golpe(84, 44, 0.15, 0.8, 1.8), golpe(74, 40, 0.18, 0.7, 1.8, { at: 0.17 })] },
  click: { segs: [tone('sq', 84, 0, 0.05, 0.35, { duty: 0.25 })] },
  whistle: { segs: pito(0, 0.5), eco: 0.3 },
  whistle2: { segs: [...pito(0, 0.3), ...pito(0.4, 0.55)], eco: 0.3 },
  whistle3: { segs: [...pito(0, 0.26), ...pito(0.36, 0.26), ...pito(0.72, 0.75)], eco: 0.3 },
  count: { segs: [tone('sq', 69, 0, 0.18, 0.36, { duty: 0.5 }), golpe(150, 60, 0.14, 0.5)] },
  go: { segs: [tone('sq', 81, 0, 0.45, 0.32, { duty: 0.5 }), tone('sq', 88, 0, 0.45, 0.26, { duty: 0.25 }), golpe(180, 44, 0.3, 0.7, 2), ruge(0.3, 0.3, [7000, 600])], eco: 0.2 },
  // ---- the ball: a tap, a kick and a real strike do not sound alike
  pass: { segs: [golpe(290, 118, 0.075, 0.6, 1.2), aire(0.03, 0.5, [1900, 1100, 0.8])] },
  kick: { segs: [golpe(225, 58, 0.14, 0.95, 2), aire(0.04, 0.75, [2300, 1100, 0.7]), { w: 'sq', f: [340, 90], d: 0.05, v: 0.2 }] },
  kickhard: { segs: [golpe(260, 40, 0.28, 1, 3), ruge(0.12, 0.7, [9000, 500]), { w: 'saw', f: [420, 60], d: 0.11, v: 0.4, drive: 2, cut: [4200, 400] }, aire(0.02, 0.9, [4200, 4200, 0.7])], eco: 0.22 },
  header: { segs: [golpe(340, 128, 0.09, 0.8, 1.8), aire(0.035, 0.6, [1300, 800, 1])] },
  bounce: { segs: [golpe(250, 140, 0.06, 0.45, 1.2), aire(0.02, 0.2, [1200, 800, 1])] },
  post: { segs: [{ w: 'bell', f: [1046, 1040], d: 0.75, v: 0.42, fm: [1.41, 2.4], curve: 2.2 }, { w: 'bell', f: [1567, 1560], d: 0.5, v: 0.24, fm: [2.76, 1.6], curve: 2.4 }, golpe(190, 90, 0.1, 0.6), aire(0.025, 0.7, [3600, 3000, 0.8])], eco: 0.35 },
  net: { segs: [aire(0.42, 0.65, [4300, 1500, 0.8], { atk: 0.03, trem: [27, 0.5] }), ruge(0.2, 0.3, [1400, 500], { atk: 0.02 })] },
  slide: { segs: [aire(0.36, 0.7, [2700, 800, 0.9], { atk: 0.04, trem: [43, 0.35] }), ruge(0.2, 0.25, [700, 200], { atk: 0.03 })] },
  // ---- the bodies
  bump: { segs: [golpe(150, 58, 0.13, 0.75, 1.8), ruge(0.08, 0.5, [1600, 400])] },
  steal: { segs: [{ w: 'sq', f: [520, 860], d: 0.08, v: 0.3, duty: 0.5 }, golpe(260, 110, 0.07, 0.45)] },
  pum: { segs: [golpe(205, 46, 0.2, 0.95, 2.8), ruge(0.13, 0.8, [6500, 500]), { w: 'sq', f: [310, 70], d: 0.08, v: 0.3 }, aire(0.018, 0.7, [3800, 3800, 0.7])], eco: 0.12 },
  golpazo: { segs: [golpe(230, 36, 0.36, 1, 3.2), ruge(0.24, 0.8, [8000, 260]), { w: 'saw', f: [260, 50], d: 0.2, v: 0.4, drive: 2.4, cut: [3000, 300] }, aire(0.02, 0.9, [4600, 4600, 0.7])], eco: 0.3 },
  save: { segs: [aire(0.05, 0.9, [1500, 1000, 0.8]), golpe(230, 84, 0.13, 0.8, 1.8)], eco: 0.1 },
  catch: { segs: [golpe(330, 180, 0.08, 0.5, 1.2), aire(0.035, 0.5, [1100, 800, 1])] },
  zas: { segs: [aire(0.16, 0.6, [5200, 1300, 1]), { w: 'saw', f: [800, 200], d: 0.1, v: 0.16, cut: [3000, 600] }] },
  whiff: { segs: [aire(0.12, 0.4, [2600, 1200, 1.2], { atk: 0.035 })] },
  star: { segs: [tone('sq', 88, 0, 0.07, 0.34, { duty: 0.25 }), tone('sq', 95, 0.07, 0.18, 0.34, { duty: 0.25 }), campana(100, 0.07, 0.3, 0.16)] },
  tap: { segs: [tone('sq', 84, 0, 0.05, 0.3, { duty: 0.25 }), tone('sq', 91, 0.035, 0.05, 0.25, { duty: 0.25 })] },
  cambio: { segs: [tone('sq', 84, 0, 0.035, 0.13, { duty: 0.25 })] },
  tick: { segs: [tone('sq', 96, 0, 0.03, 0.25, { duty: 0.125 })] },
  lob: { segs: [tone('tri', 91, 0, 0.07, 0.35), tone('tri', 98, 0.05, 0.1, 0.35)] },
  jump: { segs: [tone('sq', 62, 0, 0.05, 0.2), tone('sq', 69, 0.04, 0.05, 0.2), tone('sq', 74, 0.08, 0.08, 0.2)] },
  starfull: { segs: [...arp('tri', [96, 100, 103], 0.09, 0.18, 0.36), tone('sq', 108, 0.27, 0.3, 0.2), campana(96, 0.27, 0.7, 0.24), campana(103, 0.33, 0.6, 0.18)], eco: 0.2 },
  superready: { segs: [...arp('sq', [84, 91, 96], 0.04, 0.06, 0.2), campana(96, 0.1, 0.35, 0.2)] },
  // ---- the lances: a blow that is on its way pricks up the ears (two notes, high and short, that cut through the music), and what comes of it
  aviso: { segs: [tone('sq', 95, 0, 0.055, 0.34, { duty: 0.25 }), tone('sq', 102, 0.05, 0.15, 0.36, { duty: 0.25 }), campana(102, 0.05, 0.22, 0.2)] },
  finta: { segs: [aire(0.17, 0.6, [900, 5200, 1.1], { atk: 0.06 }), ...arp('sq', [79, 84, 88], 0.035, 0.07, 0.2, { duty: 0.25 })] },
  contra: { segs: [golpe(240, 40, 0.24, 1, 3), ruge(0.14, 0.8, [8200, 500]), aire(0.02, 0.8, [4200, 4200, 0.7]), ...arp('sq', [76, 83, 88], 0.045, 0.1, 0.24, { at: 0.05 })], eco: 0.2 },
  ole: { segs: [aire(0.26, 0.45, [1200, 6400, 1.2], { atk: 0.12 }), ...arp('tri', [81, 85, 88, 93], 0.05, 0.16, 0.34), campana(93, 0.15, 0.6, 0.24), campana(97, 0.18, 0.5, 0.16)], eco: 0.3 },
  // (pins that fly: dry wood, each one at its own height)
  chuza: { segs: [golpe(210, 60, 0.12, 0.7, 2), ...[[0, 1180], [0.028, 860], [0.055, 1420], [0.085, 990], [0.12, 1240], [0.165, 760]].map(([at, f], i): Seg => ({ w: 'sin', f: [f, f * 0.62], d: 0.075, v: 0.62 - i * 0.05, at, drive: 2.2 })), aire(0.16, 0.5, [2600, 1500, 1.1])], eco: 0.22 },
  resopla: { segs: [aire(0.26, 0.85, [1500, 420, 1.3], { atk: 0.03, trem: [38, 0.45] }), { w: 'saw', f: [92, 58], d: 0.3, v: 0.5, drive: 2.6, cut: [900, 220], trem: [27, 0.5] }, aire(0.2, 0.5, [1200, 380, 1.4], { at: 0.3, atk: 0.03, trem: [38, 0.4] })], eco: 0.1 },
  embiste: { segs: [{ w: 'saw', f: [70, 150], d: 0.5, v: 0.5, drive: 3, cut: [500, 1500], trem: [31, 0.4], atk: 0.04 }, ...[0, 0.1, 0.19, 0.27, 0.35, 0.42].map((at) => golpe(120, 48, 0.09, 0.8, 2.2, { at })), ruge(0.5, 0.35, [900, 300], { atk: 0.06 })], eco: 0.15 },
  choque: { segs: [golpe(190, 38, 0.34, 1, 3.2), { w: 'bell', f: [740, 736], d: 0.6, v: 0.5, fm: [1.41, 3.2], curve: 2 }, { w: 'bell', f: [1180, 1172], d: 0.4, v: 0.3, fm: [2.76, 2], curve: 2.4 }, ruge(0.2, 0.8, [9000, 700]), aire(0.03, 1, [5200, 4200, 0.7])], eco: 0.35 },
  machaca: { segs: [golpe(260, 110, 0.05, 0.55, 1.8), { w: 'bell', f: [980, 975], d: 0.09, v: 0.22, fm: [1.41, 2], curve: 2.6 }] },
  guardia: { segs: [aire(0.1, 0.5, [1800, 6000, 1.2], { atk: 0.02 }), campana(95, 0.02, 0.24, 0.26, { fm: [2.01, 2] })] },
  devuelta: { segs: [golpe(230, 34, 0.4, 1, 3.4), ruge(0.26, 0.85, [10000, 300]), aire(0.42, 0.5, [700, 8000, 0.9], { atk: 0.28, at: 0.04 }), campana(88, 0, 0.7, 0.28, { fm: [1.41, 2.4] }), ...arp('sq', [76, 83, 88, 95], 0.04, 0.1, 0.22, { duty: 0.25 })], eco: 0.45 },
  aguanta: { segs: [golpe(170, 44, 0.3, 1, 2.8), aire(0.34, 0.6, [2200, 600, 0.9], { trem: [33, 0.4] }), campana(76, 0, 0.3, 0.18, { fm: [1.41, 1.8] })], eco: 0.2 },
  tapadon: { segs: [golpe(210, 40, 0.34, 1, 3), aire(0.05, 0.9, [1500, 1000, 0.8]), ...arp('sq', [84, 88, 91, 96], 0.05, 0.12, 0.26), campana(96, 0.2, 0.9, 0.26), campana(91, 0.2, 0.8, 0.2)], eco: 0.4 },
  // (his fire goes out: everything falls)
  corte: { segs: [golpe(220, 40, 0.26, 1, 3), aire(0.03, 0.9, [4600, 4600, 0.7]), { w: 'saw', f: [880, 60], d: 0.55, v: 0.34, cut: [5200, 240], drive: 1.6 }, { w: 'sq', f: [660, 45], d: 0.5, v: 0.18, at: 0.03, duty: 0.25 }, ...[0.1, 0.17, 0.26, 0.38].map((at, i) => campana(100 - i * 5, at, 0.22, 0.16))], eco: 0.3 },
  doble: { segs: [...[64, 71, 76, 80, 83, 88].map((m, i) => campana(m, i * 0.03, 1.1, 0.2)), ...[52, 59, 64].map((m) => tone('saw', m, 0, 0.7, 0.18, { cut: [4600, 500], drive: 1.6 })), golpe(150, 30, 0.6, 0.9, 2.8)], eco: 0.5 },
  cadena: { segs: [tone('sq', 84, 0, 0.06, 0.24, { duty: 0.25 }), tone('sq', 91, 0.05, 0.12, 0.26, { duty: 0.25 })] },
  arrastra: { segs: [aire(0.22, 0.4, [1900, 800, 1], { atk: 0.05, trem: [29, 0.4] })] },
  // ---- the powers. First the flash and the air that is sucked in…
  special: { segs: [aire(0.3, 0.5, [9000, 1500, 0.9]), campana(91, 0, 0.9, 0.24, { fm: [2.01, 3] }), campana(98, 0.03, 0.8, 0.18, { fm: [2.76, 2.4] }), golpe(120, 34, 0.6, 0.95, 2.4), ...[45, 52, 57, 60, 64].map((m) => tone('saw', m, 0, 0.55, 0.16, { cut: [5200, 500], drive: 1.5 }))], eco: 0.4 },
  carga: { segs: [aire(1.5, 0.55, [240, 6800, 1.1], { atk: 1.35, curve: 0.12, trem: [19, 0.3] }), { w: 'saw', f: [55, 220], d: 1.5, v: 0.28, atk: 1.2, curve: 0.12, cut: [220, 4200], drive: 1.6 }, { w: 'saw', f: [55.6, 224], d: 1.5, v: 0.24, atk: 1.2, curve: 0.12, cut: [220, 4200] }, { w: 'sin', f: [36, 72], d: 1.5, v: 0.4, atk: 0.8, curve: 0.12 }] },
  // …then the blow, and over it what each power is made of…
  supershot: { segs: [golpe(190, 30, 0.62, 1, 3.4), ruge(0.34, 0.8, [11000, 260]), { w: 'saw', f: [330, 46], d: 0.3, v: 0.42, drive: 3, cut: [5200, 300] }, aire(0.025, 1, [5000, 5000, 0.7]), aire(0.7, 0.35, [5200, 700, 0.8], { at: 0.05 })], eco: 0.45 },
  sale_arcoiris: { segs: [...[76, 81, 83, 88, 93, 95, 100].map((m, i) => campana(m, i * 0.045, 0.7, 0.2)), aire(0.8, 0.22, [2500, 9000, 1.2], { atk: 0.3 })], eco: 0.5 },
  sale_burbuja: { segs: [{ w: 'sin', f: [170, 880], d: 0.22, v: 0.7, curve: 0.8 }, ...[0.14, 0.23, 0.29, 0.38, 0.47, 0.53, 0.66].map((at, i): Seg => ({ w: 'sin', f: [420 + (i % 3) * 170, 1250 + (i % 4) * 230], d: 0.07, v: 0.34, at, curve: 0.9 })), aire(0.5, 0.2, [700, 2200, 1.4], { atk: 0.1 })], eco: 0.3 },
  sale_canonazo: { segs: [golpe(150, 24, 1, 1, 4), ruge(0.9, 0.9, [5200, 110], { drive: 2 }), aire(0.04, 1, [3000, 1200, 0.6]), ruge(1.1, 0.35, [420, 90], { trem: [11, 0.4], at: 0.08 })], eco: 0.55 },
  sale_estrellas: { segs: [...[100, 95, 103, 98, 107, 100, 105].map((m, i) => campana(m, i * 0.052 + (i % 2) * 0.012, 0.5, 0.17, { fm: [2.76, 1.4] })), aire(0.6, 0.25, [9000, 3000, 1.1], { atk: 0.05 })], eco: 0.5 },
  sale_carrera: { segs: [...guau(0, 0.75), ...guau(0.17, 0.85), ...[0.34, 0.42, 0.5, 0.62, 0.7, 0.78].map((at) => golpe(120, 58, 0.07, 0.6, 1.6, { at })), aire(0.7, 0.3, [600, 2600, 1], { at: 0.25, atk: 0.3 })], eco: 0.25 },
  sale_relampago: { segs: [aire(0.05, 1, [6000, 2500, 0.6]), { w: 'sq', f: [2600, 70], d: 0.24, v: 0.45, drive: 2.5, trem: [71, 0.8] }, { w: 'saw', f: [1900, 120], d: 0.3, v: 0.35, at: 0.05, trem: [53, 0.9], drive: 2 }, ruge(1.3, 0.85, [2400, 90], { at: 0.06, trem: [13, 0.55], drive: 1.8 })], eco: 0.55 },
  sale_llamarada: { segs: [ruge(1.05, 0.9, [600, 3400], { atk: 0.16, trem: [23, 0.3], drive: 1.5 }), { w: 'saw', f: [98, 52], d: 0.8, v: 0.4, cut: [900, 200], drive: 3, atk: 0.05 }, ...[0.12, 0.2, 0.33, 0.41, 0.55, 0.68].map((at) => aire(0.018, 0.55, [3600, 3000, 1.2], { at }))], eco: 0.3 },
  sale_ola: { segs: [aire(1.3, 0.8, [320, 1900, 0.7], { atk: 0.4 }), ruge(1.1, 0.5, [500, 2600], { atk: 0.5, at: 0.15 }), golpe(70, 34, 0.9, 0.6, 1.5, { atk: 0.1 }), ...[0.5, 0.62, 0.71, 0.85].map((at, i): Seg => ({ w: 'sin', f: [500 + i * 90, 1100 + i * 150], d: 0.06, v: 0.22, at }))], eco: 0.4 },
  sale_picada: { segs: [{ w: 'sin', f: [3200, 760], d: 0.75, v: 0.34, vib: [9, 0.02], atk: 0.05, curve: 0.8 }, aire(0.8, 0.6, [6500, 700, 1.3], { atk: 0.1 }), ...[0, 0.11, 0.22].map((at) => aire(0.07, 0.6, [700, 420, 1.1], { at }))], eco: 0.4 },
  sale_hojas: { segs: [aire(0.95, 0.75, [4200, 1900, 1], { atk: 0.12, trem: [14, 0.75] }), aire(0.8, 0.35, [1200, 2800, 1.6], { atk: 0.25, trem: [9, 0.5], at: 0.1 }), ...[74, 77, 81, 84].map((m, i) => tone('tri', m, 0.05 + i * 0.07, 0.16, 0.2, { vib: [6, 0.01] }))], eco: 0.35 },
  // …and where it lands
  boom: { segs: [golpe(140, 22, 1.25, 1, 4.2), ruge(1, 0.95, [9000, 90], { drive: 2.2 }), ruge(1.7, 0.4, [380, 70], { at: 0.08, trem: [9, 0.45] }), aire(0.03, 1, [4200, 2600, 0.6]), ...[0.22, 0.31, 0.43, 0.6].map((at) => aire(0.03, 0.3, [2600, 1500, 1], { at }))], eco: 0.6 },
  penstart: { segs: [...[0, 0.09, 0.18, 0.27, 0.36, 0.45, 0.54].map((at, i): Seg => golpe(150, 84, 0.12, 0.25 + i * 0.07, 1.6, { at })), golpe(170, 40, 0.6, 1, 2.6, { at: 0.66 }), ruge(0.5, 0.5, [7000, 300], { at: 0.66 })], eco: 0.4 },
  goldensting: { segs: [...arp('sq', [76, 83, 88, 95], 0.07, 0.12, 0.28), campana(95, 0.21, 1.1, 0.26), campana(88, 0.21, 1, 0.2), tone('tri', 64, 0, 0.6, 0.35), aire(0.6, 0.3, [2000, 9000, 1], { atk: 0.4, at: 0.05 }), golpe(140, 34, 0.7, 0.8, 2.2)], eco: 0.4 },
  goal: { segs: [...arp('sq', [72, 76, 79, 84, 88], 0.07, 0.14, 0.3), tone('sq', 91, 0.35, 0.5, 0.3), campana(91, 0.35, 0.8, 0.2), tone('tri', 60, 0.35, 0.6, 0.4), golpe(170, 44, 0.3, 0.7, 2)], eco: 0.2 },
  // ---- the screens
  whoosh: { segs: [aire(0.46, 0.7, [500, 5200, 0.9], { atk: 0.24, curve: 0.9 }), { w: 'sin', f: [260, 1900], d: 0.4, v: 0.12, atk: 0.2, curve: 0.8 }] },
  impact: { segs: [golpe(170, 34, 0.5, 1, 2.8), ruge(0.3, 0.7, [8000, 300]), { w: 'saw', f: [240, 56], d: 0.25, v: 0.3, drive: 2, cut: [3000, 300] }], eco: 0.3 },
  slam: { segs: [golpe(150, 27, 0.8, 1, 3.4), ruge(0.55, 0.8, [10000, 200], { drive: 1.6 }), { w: 'saw', f: [220, 46], d: 0.45, v: 0.38, drive: 2.6, cut: [3400, 260] }, campana(79, 0.01, 0.7, 0.2, { fm: [1.41, 2.6] })], eco: 0.45 },
  roar: { segs: [{ w: 'noise', f: Z, d: 1.2, v: 0.28, lp: 0.7, atk: 0.4, curve: 0.7 }] },
  fanfare: { segs: [...arp('sq', [67, 67, 67, 72], 0.14, 0.12, 0.35), tone('sq', 76, 0.56, 0.3, 0.35), tone('sq', 72, 0.9, 0.12, 0.35), tone('sq', 76, 1.02, 0.12, 0.35), tone('sq', 79, 1.14, 0.7, 0.35), tone('tri', 55, 0.56, 1.3, 0.45)] },
};

/** Which sound a match event asks for. The kick, the goal and the powers have their own rules in engine.ts. */
export const FX_TO_SFX: Record<string, string> = {
  whistle: 'whistle', go: 'go', kick: 'kick', pass: 'pass', wall: 'pass', post: 'post', bar: 'post', goal: 'goal', slide: 'slide', slideball: 'kick', slidehit: 'bump', bump: 'bump',
  steal: 'steal', penstart: 'penstart', golden: 'goldensting', save: 'save', catch: 'catch', bounce: 'bounce', deflect: 'bounce', special: 'special', starfull: 'starfull', zas: 'zas', whiff: 'whiff', dive: 'whiff', superready: 'superready', super: 'supershot', superhit: 'golpazo', slip: 'slide', geyser: 'pum', boing: 'jump', taunt: 'zas', mash: 'bounce', fury: 'superready', combo: 'starfull', thud: 'bump', smother: 'catch', celemove: 'jump', jump: 'jump', flykick: 'whiff', spinkick: 'kickhard', hit: 'pum', chargehit: 'golpazo', chargedef: 'golpazo', airtop: 'superready', order: 'jump', switch: 'cambio', elbow: 'whiff',
  amago: 'aviso', finta: 'finta', contra: 'contra', picado: 'resopla', toro: 'resopla', embiste: 'embiste', arrolla: 'golpazo', choque: 'choque', choquetap: 'machaca', guardia: 'guardia', para: 'aguanta', tapa: 'tapadon', corte: 'corte', doblelisto: 'superready', doble: 'doble', arrastra: 'arrastra', aparece: 'zas',
};

const duration = (def: SfxDef): number => def.segs.reduce((m, s) => Math.max(m, (s.at ?? 0) + s.d), 0);
const TAU = Math.PI * 2;

/** Mono samples in [-1, 1]. Deterministic (own noise) so tests are stable. */
export function renderSfx(def: SfxDef, rate: number): Float32Array {
  const len = Math.ceil((duration(def) + 0.02) * rate), out = new Float32Array(len), rnd = ruido(12345);
  for (const s of def.segs) {
    const i0 = Math.floor((s.at ?? 0) * rate), cnt = Math.floor(s.d * rate), v = s.v ?? 0.5, atk = Math.max(0.002, s.atk ?? 0.003), F = s.bp || s.cut ? new Filtro(rate, 1000, s.bp?.[2] ?? 0.7) : null;
    let ph = 0, pm = 0, lp = 0;
    for (let i = 0; i < cnt && i0 + i < len; i++) {
      const t = i / rate, u = i / cnt;
      let f = s.f[0] > 0 ? s.f[0] * Math.pow(s.f[1] / s.f[0], s.drive && s.w === 'sin' ? Math.pow(u, 0.55) : u) : 0;   // (the skin of a drum falls quickly at first)
      if (s.vib) f *= 1 + Math.sin(TAU * s.vib[0] * t) * s.vib[1];
      ph += f / rate; ph -= Math.floor(ph);
      let x = 0;
      switch (s.w) {
        case 'sq': x = ph < (s.duty ?? 0.5) ? 1 : -1; break;
        case 'saw': x = ph * 2 - 1; break;
        case 'tri': x = Math.abs(ph * 4 - 2) - 1; break;
        case 'sin': x = Math.sin(ph * TAU); break;
        case 'bell': { const [r, k] = s.fm ?? [3.5, 1.6]; pm += (f * r) / rate; pm -= Math.floor(pm); x = Math.sin(ph * TAU + k * Math.exp(-t / 0.09) * Math.sin(pm * TAU)); break; }
        case 'noise': lp += (rnd() - lp) * (1 - (s.lp ?? 0)); x = lp * (1 + (s.lp ?? 0) * 1.5); break;
      }
      if (F) {
        if (i % 16 === 0) { const [a, b] = s.bp ?? s.cut!; F.pon(a * Math.pow(b / a, u), s.bp?.[2] ?? 0.7); }
        const y = F.lp(x); x = s.bp ? F.v1 * 1.5 : y;
      }
      if (s.drive) x = Math.tanh(x * s.drive) / Math.tanh(s.drive);
      if (s.trem) x *= 1 - s.trem[1] * (0.5 + 0.5 * Math.sin(TAU * s.trem[0] * t));
      out[i0 + i] += x * Math.min(1, t / atk) * Math.pow(1 - u, s.curve ?? 1.6) * v;
    }
  }
  // what would go over the top bends instead of breaking
  for (let i = 0; i < len; i++) { const x = out[i]; out[i] = Math.abs(x) < 0.6 ? x : Math.sign(x) * (0.6 + 0.38 * Math.tanh((Math.abs(x) - 0.6) / 0.38)); }
  return out;
}
