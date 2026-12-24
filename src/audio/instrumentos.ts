import type { NoteEv, Percusion, Timbre, Voice } from './songs';

/** The instruments of the band, computed sample by sample: no files and nothing to license. Everything here is pure (the same note always gives the
 *  same samples), so it runs in the unit tests too. The melody is sung by the two pulse waves of an old console and the band behind it is a modern
 *  one: steel drums, an accordion, brass, strings, guitars with their amplifier, and a whole table of percussion. */

/** A note ready to play: one channel, or two when the instrument is wide. */
export interface Sonido { l: Float32Array; r?: Float32Array }

const TAU = Math.PI * 2;
export const hz = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12);
/** Noise from -1 to 1, always the same for the same seed. */
export const ruido = (seed: number): (() => number) => { let s = (seed * 2654435761) >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2147483648 - 1; }; };

/** Smooths the corners of saws and pulses so that high notes do not whistle (polyBLEP). */
const blep = (t: number, dt: number): number => {
  if (t < dt) { const x = t / dt; return x + x - x * x - 1; }
  if (t > 1 - dt) { const x = (t - 1) / dt; return x * x + x + x + 1; }
  return 0;
};
const saw = (ph: number, dt: number): number => 2 * ph - 1 - blep(ph, dt);
const pulso = (ph: number, dt: number, w: number): number => (ph < w ? 1 : -1) + blep(ph, dt) - blep((ph + 1 - w) % 1, dt);
const tri = (ph: number): number => 1 - 4 * Math.abs(ph - 0.5);

/** A filter whose cut can move while it sounds. */
export class Filtro {
  private a1 = 0; private a2 = 0; private a3 = 0; private k = 1; private z1 = 0; private z2 = 0; v1 = 0; v2 = 0; hp = 0;
  private readonly rate: number;
  constructor(rate: number, corte = 1000, q = 0.7) { this.rate = rate; this.pon(corte, q); }
  pon(corte: number, q = 0.7): void {
    const g = Math.tan(Math.PI * Math.min(0.46, Math.max(20, corte) / this.rate)); this.k = 1 / q;
    this.a1 = 1 / (1 + g * (g + this.k)); this.a2 = g * this.a1; this.a3 = g * this.a2;
  }
  /** Low-pass out; `v1` is the band-pass and `hp` the high-pass of the same sample. */
  lp(x: number): number {
    const v3 = x - this.z2, v1 = this.a1 * this.z1 + this.a2 * v3, v2 = this.z2 + this.a2 * this.z1 + this.a3 * v3;
    this.z1 = 2 * v1 - this.z1; this.z2 = 2 * v2 - this.z2; this.v1 = v1; this.v2 = v2; this.hp = x - this.k * v1 - v2; return v2;
  }
}

/** The shape of a note: rises in `a`, falls towards `s` in about `d`, and dies in `r` once it is let go. */
const envolvente = (t: number, dur: number, a: number, d: number, s: number, r: number): number => {
  const cae = (u: number): number => (u < a ? u / a : s + (1 - s) * Math.exp(-(u - a) / d));
  if (t < dur) return cae(t);
  const u = 1 - (t - dur) / r; return u <= 0 ? 0 : cae(dur) * u * u;
};

interface Sierra { ondas: number[]; corte: number; abre: number; cae: number; q?: number; a: number; d: number; s: number; r: number; vib?: number; ancho?: number; sub?: number; sube?: number }
/** Several detuned waves through a filter that opens with the blow: brass, strings, accordion, the lead of the clouds. `ancho` makes them pulses. */
function sierras(rate: number, midi: number, dur: number, o: Sierra, seed: number): Float32Array {
  const n = Math.ceil((dur + o.r) * rate), out = new Float32Array(n), rnd = ruido(seed + midi * 7), f0 = hz(midi), F = new Filtro(rate, o.corte, o.q ?? 0.75);
  const K = o.ondas.length, ph = o.ondas.map(() => (rnd() + 1) / 2), inc = o.ondas.map((c) => (f0 * Math.pow(2, c / 1200)) / rate), g = 0.9 / Math.sqrt(K); let sub = 0;
  for (let i = 0; i < n; i++) {
    const t = i / rate; let v = 1;
    if (o.vib && t > 0.16) v += Math.min(1, (t - 0.16) / 0.18) * o.vib * Math.sin(TAU * 5.7 * t);
    if (o.sube && t < 0.03) v -= o.sube * (1 - t / 0.03);
    let x = 0;
    for (let k = 0; k < K; k++) { const dt = inc[k] * v; ph[k] += dt; if (ph[k] >= 1) ph[k] -= 1; x += o.ancho ? pulso(ph[k], dt, o.ancho) : saw(ph[k], dt); }
    x *= g;
    if (o.sub) { sub += (f0 / 2 / rate) * v; if (sub >= 1) sub -= 1; x += o.sub * tri(sub); }
    if (i % 16 === 0) { const abre = t < 0.02 ? t / 0.02 : Math.exp(-(t - 0.02) / o.cae); F.pon(o.corte + (o.abre - o.corte) * abre, o.q ?? 0.75); }
    out[i] = F.lp(x) * envolvente(t, dur, o.a, o.d, o.s, o.r);
  }
  return out;
}

/** The voice of the console: two pulses a hair apart, a soft octave below, and a vibrato that wakes up on the long notes. */
function consola(rate: number, midi: number, dur: number, w: number, oct: number, corte: number): Float32Array {
  const r = 0.05, n = Math.ceil((dur + r) * rate), out = new Float32Array(n), f0 = hz(midi), F = new Filtro(rate, corte, 0.7); let p1 = 0, p2 = 0.37, p3 = 0;
  for (let i = 0; i < n; i++) {
    const t = i / rate, v = (t > 0.15 ? 1 + Math.min(1, (t - 0.15) / 0.15) * 0.0085 * Math.sin(TAU * 5.9 * t) : 1) * (t < 0.016 ? 1 - 0.05 * (1 - t / 0.016) : 1), f = (f0 * v) / rate;
    p1 += f * 1.0018; if (p1 >= 1) p1 -= 1; p2 += f * 0.9982; if (p2 >= 1) p2 -= 1; p3 += f / 2; if (p3 >= 1) p3 -= 1;
    const x = 0.42 * pulso(p1, f, w + 0.05 * Math.sin(TAU * 0.8 * t)) + 0.32 * pulso(p2, f, 0.5) + oct * tri(p3);
    out[i] = F.lp(x) * envolvente(t, dur, 0.004, 0.1, 0.74, r);
  }
  return out;
}

/** A steel drum: the note, its octave and a couple of metal tones that die at once. A long note is a roll, as they play them. */
function tamborAcero(rate: number, midi: number, dur: number): Float32Array {
  const cola = 0.5, n = Math.ceil((dur + cola) * rate), out = new Float32Array(n), f = hz(midi), rnd = ruido(midi), F = new Filtro(rate, 3400, 1.2);
  const P: [mult: number, amp: number, d: number][] = [[1, 0.62, 0.42], [2.003, 0.4, 0.3], [3.01, 0.17, 0.16], [4.15, 0.09, 0.09], [5.43, 0.05, 0.05], [6.8, 0.03, 0.03]];
  const golpe = dur > 0.4 ? 0.078 : 9; let t0 = 0;
  for (let i = 0; i < n; i++) {
    const t = i / rate; if (t - t0 >= golpe && t < dur - 0.03) t0 += golpe;
    const u = t - t0, suelta = t > dur ? Math.exp(-(t - dur) / 0.13) : 1; let x = 0;
    for (const [m, a, d] of P) x += a * Math.sin(TAU * f * m * t) * Math.exp(-(golpe < 1 && m < 3 ? Math.min(u, 0.05) : u) / d);
    const g = golpe < 1 ? 0.72 + 0.28 * Math.exp(-u / 0.03) : 1;
    out[i] = (x * g + (u < 0.012 ? (F.lp(rnd()), F.v1) * 0.35 * (1 - u / 0.012) : 0)) * Math.min(1, t / 0.002) * suelta * (i > n - 200 ? (n - i) / 200 : 1);
  }
  return out;
}

/** An organ of cumbia: a few drawbars and the click of the key. */
function organo(rate: number, midi: number, dur: number): Float32Array {
  const r = 0.035, n = Math.ceil((dur + r) * rate), out = new Float32Array(n), f = hz(midi);
  for (let i = 0; i < n; i++) {
    const t = i / rate, p = TAU * f * t + 0.12 * Math.sin(TAU * 6.4 * t);
    out[i] = (0.5 * Math.sin(p) + 0.34 * Math.sin(2 * p) + 0.22 * Math.sin(3 * p) + 0.13 * Math.sin(4 * p) + 0.07 * Math.sin(6 * p) + 0.05 * Math.sin(8 * p) * Math.exp(-t / 0.02)) * envolvente(t, dur, 0.004, 0.12, 0.7, r);
  }
  return out;
}

/** The bass: a saw with its filter closing and a clean sine below, pushed a little. */
function bajo(rate: number, midi: number, dur: number): Float32Array {
  const r = 0.03, n = Math.ceil((dur + r) * rate), out = new Float32Array(n), f = hz(midi) / rate, F = new Filtro(rate, 400, 1.2); let p = 0, s = 0;
  for (let i = 0; i < n; i++) {
    const t = i / rate; p += f; if (p >= 1) p -= 1; s += f; if (s >= 1) s -= 1;
    if (i % 16 === 0) F.pon(210 + 1500 * Math.exp(-t / 0.055), 1.25);
    const x = F.lp(0.6 * saw(p, f) + 0.3 * pulso((p + 0.5) % 1, f, 0.5));
    out[i] = Math.tanh(1.5 * (0.72 * x + 0.72 * Math.sin(TAU * s))) * 0.82 * envolvente(t, dur, 0.004, 0.16, 0.72, r);
  }
  return out;
}

/** A plucked string (Karplus-Strong): a handful of noise that goes round and loses its edge. */
function cuerda(rate: number, f: number, n: number, seed: number, queda: number): Float32Array {
  const out = new Float32Array(n), L = rate / f - 0.5, N = Math.floor(L), fr = L - N, buf = new Float32Array(N + 1), rnd = ruido(seed); let ant = 0;
  for (let i = 0; i <= N; i++) { ant += (rnd() - ant) * 0.55; buf[i] = ant; }
  let k = 0, ap = 0, pre = 0;
  for (let i = 0; i < n; i++) {
    const a = buf[k], b = buf[(k + 1) % (N + 1)], y = queda * (0.5 * a + 0.5 * b);
    const C = (1 - fr) / (1 + fr), z = C * y + pre - C * ap; pre = y; ap = z; out[i] = a; buf[k] = z; k = (k + 1) % (N + 1);
  }
  return out;
}
/** A power chord through an amplifier: root, fifth and octave, squashed until they sing, and the box of the speaker. `m` is played with the palm on the strings. */
function guitarra(rate: number, midi: number, dur: number, m: boolean, seed: number): Float32Array {
  const r = m ? 0.03 : 0.07, n = Math.ceil((dur + r) * rate), f = hz(midi), q = m ? 0.955 : 0.9975;
  const a = cuerda(rate, f * (1 + 0.0012 * (seed % 3 - 1)), n, seed + 11, q), b = cuerda(rate, f * 1.4983, n, seed + 23, q), c = cuerda(rate, f * 2.001, n, seed + 37, q);
  const out = new Float32Array(n), hp = new Filtro(rate, m ? 130 : 110, 0.7), caja = new Filtro(rate, m ? 2300 : 3900, 0.8), medio = new Filtro(rate, 1900, 1.3); let dc = 0;
  for (let i = 0; i < n; i++) {
    const t = i / rate; hp.lp(a[i] * 1.1 + b[i] * 0.85 + c[i] * 0.6);
    let x = Math.tanh(hp.hp * (m ? 9 : 15) + 0.18); x = Math.tanh(x * 1.7); dc += (x - dc) * 0.002; x -= dc;
    medio.lp(x); x = caja.lp(x + medio.v1 * 0.5);
    out[i] = x * 0.62 * (m ? Math.exp(-t / 0.06) : 1) * envolvente(t, dur, 0.003, 0.5, 0.8, r);
  }
  return out;
}

const RAIZ = Math.SQRT1_2;
/** The instrument of a note of the score. `ancho` instruments come in two channels: two takes, one for each ear. */
export function renderNota(voice: Voice, t: { voz: Timbre; acordes: 'metal' | 'cuerda' | 'organo' }, midi: number, dur: number, rate: number): Sonido {
  const dos = (f: (seed: number) => Float32Array): Sonido => ({ l: f(1), r: f(2) });
  switch (voice) {
    case 'lead': case 'harm': {
      const h = voice === 'harm';
      if (t.voz === 'acero') return { l: tamborAcero(rate, midi, dur) };
      if (t.voz === 'acordeon') return { l: sierras(rate, midi, dur, { ondas: h ? [-6, 7] : [-9, 0, 10], ancho: 0.36, corte: 3100, abre: 4300, cae: 0.12, q: 0.9, a: 0.016, d: 0.12, s: 0.84, r: 0.045, vib: 0.002 }, 5) };
      if (t.voz === 'sierra') return dos((s) => sierras(rate, midi, dur, { ondas: s === 1 ? [-11, -5, 0, 6] : [-6, 0, 5, 12], corte: 3000, abre: 6800, cae: 0.16, a: 0.009, d: 0.2, s: 0.8, r: 0.12, vib: 0.006, sub: 0.16 }, s * 31));
      return { l: consola(rate, midi, dur, h ? 0.125 : 0.25, h ? 0 : 0.2, h ? 5200 : 6800) };
    }
    case 'arp': return { l: consola(rate, midi, dur * 0.8, 0.125, 0, 5600) };
    case 'bass': return { l: bajo(rate, midi, dur) };
    case 'stab':
      if (t.acordes === 'organo') return { l: organo(rate, midi, dur) };
      if (t.acordes === 'cuerda') return dos((s) => sierras(rate, midi, dur, { ondas: s === 1 ? [-12, -3, 7] : [-7, 3, 13], corte: 1800, abre: 3600, cae: 0.14, a: 0.014, d: 0.2, s: 0.72, r: 0.1 }, s * 17));
      return dos((s) => sierras(rate, midi, dur, { ondas: s === 1 ? [-7, 0, 5] : [-5, 1, 8], corte: 1500, abre: 5200, cae: 0.11, q: 0.95, a: 0.012, d: 0.16, s: 0.66, r: 0.07, sube: 0.03 }, s * 13));
    case 'pad': return dos((s) => sierras(rate, midi, dur, { ondas: s === 1 ? [-13, -4, 6] : [-6, 4, 14], corte: 1050, abre: 1250, cae: 0.8, a: 0.16, d: 1, s: 0.9, r: 0.32 }, s * 41));
    case 'gtr': return dos((s) => guitarra(rate, midi, dur, false, midi + s * 101));
    case 'mute': return dos((s) => guitarra(rate, midi, Math.min(dur, 0.16), true, midi + s * 211));
    default: return { l: renderGolpe(voice, rate, 0) };
  }
}

/** The hiss of a cymbal: six square waves that agree on nothing, and noise, above `corte`. */
function plato(rate: number, d: number, dur: number, corte: number, mezcla: number, seed: number): Float32Array {
  const n = Math.ceil(dur * rate), out = new Float32Array(n), F = [205.3, 304.4, 369.6, 522.7, 635, 800], rnd = ruido(seed), H = new Filtro(rate, corte, 0.8), ph = F.map((f) => (f * seed * 0.13) % 1);
  for (let i = 0; i < n; i++) {
    const t = i / rate; let x = 0; for (let k = 0; k < 6; k++) { ph[k] += (F[k] * 1.62) / rate; if (ph[k] >= 1) ph[k] -= 1; x += ph[k] < 0.5 ? 1 : -1; }
    H.lp((x / 6) * mezcla + rnd() * (1 - mezcla)); out[i] = H.hp * Math.min(1, t / 0.001) * Math.exp(-t / d) * (1 - i / n);
  }
  return out;
}
/** A drum with skin: a tone that falls and the slap on it. */
function piel(rate: number, f0: number, f1: number, baja: number, d: number, dur: number, slap: number, corte: number, seed: number, empuje = 1): Float32Array {
  const n = Math.ceil(dur * rate), out = new Float32Array(n), rnd = ruido(seed), S = new Filtro(rate, corte, 0.9); let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / rate; ph += (f1 + (f0 - f1) * Math.exp(-t / baja)) / rate; S.lp(rnd());
    out[i] = Math.tanh((Math.sin(TAU * ph) + 0.22 * Math.sin(TAU * ph * 1.59) * Math.exp(-t / (d * 0.4))) * Math.exp(-t / d) * empuje + S.v1 * slap * Math.exp(-t / 0.012)) * Math.min(1, t / 0.0008) * (1 - i / n);
  }
  return out;
}
/** The percussion. `v` is the take: the same drum hit twice never sounds exactly the same. */
export function renderGolpe(p: Percusion, rate: number, v: number): Float32Array {
  const s = 3 + v * 17;
  switch (p) {
    case 'kick': return piel(rate, 230, 47, 0.028, 0.15, 0.36, 0.9, 3200, s, 1.75);
    case 'tom1': return piel(rate, 330, 176, 0.05, 0.14, 0.34, 0.5, 2200, s, 1.3);
    case 'tom2': return piel(rate, 260, 132, 0.055, 0.17, 0.4, 0.5, 1900, s, 1.35);
    case 'tom3': return piel(rate, 200, 92, 0.06, 0.21, 0.5, 0.5, 1600, s, 1.45);
    case 'conga1': return piel(rate, 372 + v * 5, 338, 0.02, 0.11, 0.26, 0.6, 2600, s);
    case 'conga2': return piel(rate, 246, 212 + v * 3, 0.025, 0.16, 0.34, 0.45, 1700, s, 1.15);
    case 'timbal': { const a = piel(rate, 520, 468, 0.015, 0.12, 0.3, 0.8, 4200, s), b = plato(rate, 0.03, 0.3, 3500, 0.5, s); for (let i = 0; i < a.length; i++) a[i] = a[i] * 0.7 + (b[i] ?? 0) * 0.5; return a; }
    case 'snare': {
      const n = Math.ceil(0.3 * rate), out = new Float32Array(n), rnd = ruido(s), H = new Filtro(rate, 1500, 0.7), B = new Filtro(rate, 5200, 0.6); let p1 = 0, p2 = 0;
      for (let i = 0; i < n; i++) {
        const t = i / rate, caida = Math.exp(-t / 0.018); p1 += (185 + 70 * caida) / rate; p2 += (331 + 60 * caida) / rate; H.lp(rnd()); B.lp(H.hp);
        out[i] = Math.tanh((0.75 * Math.sin(TAU * p1) + 0.35 * Math.sin(TAU * p2)) * Math.exp(-t / 0.055) * 1.3 + (B.v2 * 0.75 + B.hp * 0.35) * Math.exp(-t / (0.082 + v * 0.006)) * 1.25) * (1 - i / n);
      }
      return out;
    }
    case 'clap': {
      const n = Math.ceil(0.28 * rate), out = new Float32Array(n), rnd = ruido(s), B = new Filtro(rate, 1250, 1.1), H = new Filtro(rate, 700, 0.7);
      for (let i = 0; i < n; i++) { const t = i / rate; let e = 0; for (const a of [0, 0.011, 0.023]) if (t >= a) e = Math.max(e, Math.exp(-(t - a) / 0.007)); e = Math.max(e, t >= 0.03 ? Math.exp(-(t - 0.03) / 0.075) * 0.9 : 0); B.lp(rnd()); H.lp(B.v1); out[i] = H.hp * 1.6 * e * (1 - i / n); }
      return out;
    }
    case 'hat': return plato(rate, 0.022 + v * 0.003, 0.09, 7600, 0.45, s);
    case 'ohat': return plato(rate, 0.12, 0.34, 6900, 0.5, s);
    case 'crash': { const a = plato(rate, 0.5, 1.7, 4200, 0.4, s), b = plato(rate, 0.16, 1.7, 2600, 0.6, s + 5); for (let i = 0; i < a.length; i++) a[i] = a[i] * 0.8 + b[i] * 0.45; return a; }
    case 'bell': {
      const n = Math.ceil(0.22 * rate), out = new Float32Array(n), F = new Filtro(rate, 2300, 1.4); let a = 0, b = 0;
      for (let i = 0; i < n; i++) { const t = i / rate; a = (a + 587 / rate) % 1; b = (b + 846 / rate) % 1; F.lp(pulso(a, 587 / rate, 0.5) + pulso(b, 846 / rate, 0.5)); out[i] = (F.v1 * 0.9 + F.v2 * 0.25) * (0.6 * Math.exp(-t / 0.018) + 0.4 * Math.exp(-t / 0.07)) * (1 - i / n); }
      return out;
    }
    case 'guira': case 'shaker': {
      const g = p === 'guira', dur = g ? 0.11 : 0.085, n = Math.ceil(dur * rate), out = new Float32Array(n), rnd = ruido(s), H = new Filtro(rate, g ? 4200 : 6200, 0.7), B = new Filtro(rate, g ? 7200 : 9500, 0.8);
      for (let i = 0; i < n; i++) { const t = i / rate; H.lp(rnd()); B.lp(H.hp); const raya = g ? 0.45 + 0.55 * Math.abs(Math.sin(Math.PI * t * 68)) : 1; out[i] = B.v2 * raya * Math.min(1, t / (g ? 0.012 : 0.018)) * Math.exp(-Math.max(0, t - 0.02) / (g ? 0.035 : 0.022)) * (1 - i / n) * 1.5; }
      return out;
    }
  }
}
export const PERCUSION: Percusion[] = ['kick', 'snare', 'clap', 'hat', 'ohat', 'crash', 'tom1', 'tom2', 'tom3', 'conga1', 'conga2', 'bell', 'guira', 'shaker', 'timbal'];

/** The room the band plays in: `segs` seconds of echo that lose their brightness, different in each ear. */
export function sala(rate: number, segs: number): Sonido {
  const n = Math.ceil(segs * rate), canal = (seed: number): Float32Array => {
    const out = new Float32Array(n), rnd = ruido(seed), F = new Filtro(rate, 6000, 0.6), H = new Filtro(rate, 220, 0.7); let e = 0;
    for (let i = 0; i < n; i++) { const u = i / n; if (i % 64 === 0) F.pon(6500 * Math.pow(1 - u, 1.6) + 700, 0.6); H.lp(F.lp(rnd())); out[i] = H.hp * Math.pow(1 - u, 2.6) * Math.min(1, i / (rate * 0.004)); }
    for (const [ms, g] of [[11, 0.7], [19, 0.55], [27, 0.5], [41, 0.4]] as const) { const k = Math.floor((ms * (seed % 2 ? 1 : 1.23) * rate) / 1000); if (k < n) out[k] += g * (seed % 2 ? 1 : -1); }
    for (const v of out) e += v * v; const g = RAIZ / Math.sqrt(e || 1); for (let i = 0; i < n; i++) out[i] *= g;
    return out;
  };
  return { l: canal(3), r: canal(8) };
}

/** Where each instrument stands and how much of the room it gets. */
export interface Puesto { gain: number; pan: number; eco: number; sala: number; cede: boolean }
export const GRUPO: Record<Voice, string> = {
  lead: 'voz', harm: 'coro', arp: 'punteo', bass: 'bajo', stab: 'acordes', pad: 'colchon', gtr: 'guitarra', mute: 'guitarra',
  kick: 'bombo', snare: 'caja', clap: 'palmas', tom1: 'tom1', tom2: 'tom2', tom3: 'tom3', timbal: 'timbal', hat: 'plato', ohat: 'plato', crash: 'choque', shaker: 'maraca', guira: 'guira', conga1: 'conga1', conga2: 'conga2', bell: 'campana',
};
export const PUESTOS: Record<string, Puesto> = {
  voz: { gain: 1, pan: 0, eco: 0.2, sala: 0.16, cede: false }, coro: { gain: 1, pan: 0.32, eco: 0.14, sala: 0.2, cede: false },
  punteo: { gain: 1, pan: -0.45, eco: 0.42, sala: 0.18, cede: true }, bajo: { gain: 1, pan: 0, eco: 0, sala: 0, cede: true }, acordes: { gain: 1, pan: 0, eco: 0.08, sala: 0.2, cede: true },
  colchon: { gain: 1, pan: 0, eco: 0, sala: 0.35, cede: true }, guitarra: { gain: 1, pan: 0, eco: 0, sala: 0.1, cede: true },
  bombo: { gain: 1, pan: 0, eco: 0, sala: 0.02, cede: false }, caja: { gain: 1, pan: 0.04, eco: 0, sala: 0.18, cede: false }, palmas: { gain: 1, pan: -0.12, eco: 0, sala: 0.25, cede: false },
  tom1: { gain: 1, pan: -0.4, eco: 0, sala: 0.2, cede: false }, tom2: { gain: 1, pan: 0, eco: 0, sala: 0.2, cede: false }, tom3: { gain: 1, pan: 0.4, eco: 0, sala: 0.2, cede: false }, timbal: { gain: 1, pan: 0.35, eco: 0, sala: 0.18, cede: false },
  plato: { gain: 1, pan: 0.22, eco: 0, sala: 0.04, cede: false }, choque: { gain: 1, pan: -0.2, eco: 0, sala: 0.2, cede: false }, maraca: { gain: 1, pan: -0.35, eco: 0, sala: 0.05, cede: false }, guira: { gain: 1, pan: 0.35, eco: 0, sala: 0.05, cede: false },
  conga1: { gain: 1, pan: -0.3, eco: 0, sala: 0.14, cede: false }, conga2: { gain: 1, pan: -0.18, eco: 0, sala: 0.14, cede: false }, campana: { gain: 1, pan: 0.5, eco: 0, sala: 0.12, cede: false },
};
/** The key a rendered note is kept under. */
export const claveNota = (e: NoteEv): string => `${e.voice}|${e.midi}|${Math.round(e.dur * 200)}`;
