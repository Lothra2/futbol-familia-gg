import { SONGS, barraDe, lugar, songBar, songBars, stepSeconds, type Capa, type NoteEv, type Percusion, type Pieza, type Song } from './songs';
import { GRUPO, PERCUSION, PUESTOS, claveNota, renderGolpe, renderNota, sala, type Sonido } from './instrumentos';

/** The band that plays while the match goes on. A `Pista` is one tune sounding: its instruments, its echo in time with it and its three layers. The
 *  `Banda` holds what they share: the room, the filter that closes while a power is charged, and the gap the music leaves for a big blow.
 *  It works on any audio context, so the tools can render a whole tune faster than real time. */

const clamp = (v: number, a = 0, b = 1): number => Math.max(a, Math.min(b, v));
/** Loudness of each group after the score's own dynamics. */
export const NIVEL: Record<string, number> = {
  voz: 1, coro: 0.9, punteo: 1.75, bajo: 1.3, acordes: 1, colchon: 0.72, guitarra: 0.6, bombo: 0.76, caja: 1.5, palmas: 3.2, tom1: 0.95, tom2: 0.95, tom3: 0.95, timbal: 1.45,
  plato: 5, choque: 2.4, maraca: 2.5, guira: 3, conga1: 1.05, conga2: 1.05, campana: 1.7,
};
/** The steel drum and the accordion do not speak as loud as the pulses, and an organ is softer than the brass. */
export const NIVEL_VOZ: Record<string, number> = { pulso: 1.3, acero: 1.55, acordeon: 0.86, sierra: 1.25 };
const NIVEL_ACORDES: Record<string, number> = { metal: 1, cuerda: 1.05, organo: 1.9 };
/** The level of a group in a tune. */
export const nivelDe = (grupo: string, s: Song): number => (NIVEL[grupo] ?? 0.8) * (grupo === 'voz' || grupo === 'coro' ? NIVEL_VOZ[s.voz] : grupo === 'acordes' ? NIVEL_ACORDES[s.acordes] : 1);
/** How much each layer sounds for a heat from 0 to 1. */
export const capasDe = (calor: number): [number, number, number] => [1, 0.22 + 0.78 * clamp((calor - 0.05) / 0.35), clamp((calor - 0.55) / 0.3)];

class Pista {
  readonly out: GainNode;
  private readonly seco: GainNode; private readonly cede: GainNode; private readonly ecoIn: GainNode; private readonly ecos: DelayNode[] = [];
  private readonly buses = new Map<string, GainNode>(); private capas = capasDe(0.4);
  private readonly tomas = new Map<Percusion, number>();
  private readonly banda: Banda; readonly cancion: Song;
  constructor(banda: Banda, cancion: Song) {
    const c = banda.ctx; this.banda = banda; this.cancion = cancion;
    this.out = c.createGain(); this.out.gain.value = cancion.gain ?? 1; this.seco = c.createGain(); this.cede = c.createGain(); this.cede.connect(this.seco); this.seco.connect(this.out); this.out.connect(banda.entra);
    // the echo: three steps late, first in one ear and then in the other
    this.ecoIn = c.createGain(); const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 420; this.ecoIn.connect(hp);
    const L = c.createDelay(1.2), R = c.createDelay(1.2), fl = c.createBiquadFilter(), vuelve = c.createGain(), cruza = c.createGain(); fl.type = 'lowpass'; fl.frequency.value = 3300; vuelve.gain.value = 0.4; cruza.gain.value = 0.62;
    hp.connect(L); L.connect(fl); fl.connect(cruza); cruza.connect(R); R.connect(vuelve); vuelve.connect(L); this.ecos.push(L, R);
    L.connect(banda.lado(-0.75, this.seco)); R.connect(banda.lado(0.75, this.seco)); this.tiempo(stepSeconds(cancion));
  }
  tiempo(st: number): void { for (const d of this.ecos) d.delayTime.value = Math.min(1.1, st * 3); }
  /** The heat moves the layers: they come in quickly and leave slowly. */
  calor(x: number, at: number, prisa = 1): void {
    const n = capasDe(x);
    for (const [k, g] of this.buses) { const i = Number(k.slice(-1)) as Capa; if (i && n[i] !== this.capas[i]) g.gain.setTargetAtTime(this.nivel(k) * n[i], at, (n[i] > this.capas[i] ? 0.12 : 0.7) / prisa); }
    this.capas = n; this.out.gain.setTargetAtTime((this.cancion.gain ?? 1) * (0.78 + 0.22 * clamp(x / 0.8)), at, 0.4 / prisa);
  }
  private nivel(k: string): number { return nivelDe(k.split('|')[0], this.cancion); }
  private bus(grupo: string, capa: Capa): GainNode {
    const k = `${grupo}|${capa}`; let g = this.buses.get(k); if (g) return g;
    const c = this.banda.ctx, p = PUESTOS[grupo]; g = c.createGain(); g.gain.value = this.nivel(k) * this.capas[capa]; this.buses.set(k, g);
    const d = p.cede ? this.cede : this.seco; g.connect(p.pan ? this.banda.lado(p.pan, d) : d);
    const manda = (a: AudioNode, v: number): void => { if (!v) return; const s = c.createGain(); s.gain.value = v; g!.connect(s); s.connect(a); };
    manda(this.ecoIn, p.eco); manda(this.banda.sala, p.sala); return g;
  }
  /** One note at `at`. Hands are not machines: percussion moves a hair in time and in strength. */
  suena(e: NoteEv, at: number): void {
    const golpe = PERCUSION.includes(e.voice as Percusion), c = this.banda.ctx; let b: AudioBuffer;
    if (golpe) { const v = e.voice as Percusion, n = ((this.tomas.get(v) ?? 0) + 1) % 3; this.tomas.set(v, n); b = this.banda.golpe(v, n); } else b = this.banda.nota(this.cancion, e);
    const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; g.gain.value = e.vol * (golpe && e.voice !== 'kick' ? 0.92 + this.banda.azar() * 0.16 : 1);
    s.connect(g); g.connect(this.bus(GRUPO[e.voice], e.capa)); const t = Math.max(c.currentTime, at + (golpe && e.voice !== 'kick' ? this.banda.azar() * 0.005 : 0)); s.start(t);
    // everything with a long note steps aside for the kick drum: the tune breathes with it
    if (e.voice === 'kick' && e.capa === 0) { const d = this.cede.gain; d.setTargetAtTime(0.5, t, 0.005); d.setTargetAtTime(1, t + 0.05, 0.065); }
  }
  /** It has played its last note: let it ring and take it away. */
  suelta(at: number): void { setTimeout(() => this.out.disconnect(), (at - this.banda.ctx.currentTime + 2.5) * 1000); }
  muere(en: number): void {
    const c = this.banda.ctx, t = c.currentTime; this.out.gain.cancelScheduledValues(t); this.out.gain.setValueAtTime(this.out.gain.value, t); this.out.gain.linearRampToValueAtTime(0, t + en);
    setTimeout(() => this.out.disconnect(), en * 1000 + 400);
  }
}

export class Banda {
  readonly ctx: BaseAudioContext; readonly entra: GainNode; readonly sala: ConvolverNode; readonly salida: GainNode;
  private readonly filtro: BiquadFilterNode; private readonly hueco: GainNode;
  private readonly notas = new Map<string, AudioBuffer>(); private readonly golpes = new Map<string, AudioBuffer>();
  private semilla = 5;
  pista: Pista | null = null; private pieza: Pista | null = null;
  private barra = 0; private barraT = 0; private cola: { e: NoteEv; at: number }[] = []; private listo = 0;
  private pieza0 = 0; private calorV = 0.4; private prisaV = false; private base: Song | null = null; private espera = 0;

  constructor(ctx: BaseAudioContext) {
    this.ctx = ctx; this.entra = ctx.createGain(); this.salida = ctx.createGain(); this.filtro = ctx.createBiquadFilter(); this.hueco = ctx.createGain();
    const pega = ctx.createDynamicsCompressor(); pega.threshold.value = -17; pega.knee.value = 9; pega.ratio.value = 2.6; pega.attack.value = 0.012; pega.release.value = 0.17;
    this.filtro.type = 'lowpass'; this.filtro.frequency.value = 20000; this.filtro.Q.value = 0.6;
    this.sala = ctx.createConvolver(); this.sala.normalize = false; this.sala.buffer = this.guarda(sala(ctx.sampleRate, 1.25)); this.sala.connect(this.entra);
    const aire = ctx.createBiquadFilter(); aire.type = 'highshelf'; aire.frequency.value = 5200; aire.gain.value = 3; this.entra.gain.value = 0.74;
    this.entra.connect(aire); aire.connect(this.filtro); this.filtro.connect(pega); pega.connect(this.hueco); this.hueco.connect(this.salida);
  }
  azar(): number { this.semilla = (this.semilla * 1664525 + 1013904223) >>> 0; return this.semilla / 4294967296; }
  /** Something placed at one side. (Very old browsers have no panner: there it stays in the middle.) */
  lado(pan: number, d: AudioNode): AudioNode { if (!this.ctx.createStereoPanner) return d; const p = this.ctx.createStereoPanner(); p.pan.value = pan; p.connect(d); return p; }
  guarda(s: Sonido): AudioBuffer { const b = this.ctx.createBuffer(s.r ? 2 : 1, s.l.length, this.ctx.sampleRate); b.getChannelData(0).set(s.l); if (s.r) b.getChannelData(1).set(s.r); return b; }
  nota(s: Song, e: NoteEv): AudioBuffer {
    const k = `${s.voz}|${s.acordes}|${claveNota(e)}`; let b = this.notas.get(k);
    if (!b) { b = this.guarda(renderNota(e.voice, s, e.midi, e.dur, this.ctx.sampleRate)); this.notas.set(k, b); }
    return b;
  }
  golpe(p: Percusion, toma: number): AudioBuffer {
    const k = `${p}${toma}`; let b = this.golpes.get(k); if (!b) { b = this.guarda({ l: renderGolpe(p, this.ctx.sampleRate, toma) }); this.golpes.set(k, b); }
    return b;
  }

  // ------------------------------------------------------------------ the tune
  /** The song as it sounds now: in the last seconds it runs, half a tone up. */
  private get viva(): Song | null { const s = this.base; return s && this.prisaV ? { ...s, bpm: Math.round(s.bpm * 1.09), tonic: s.tonic + 1 } : s; }
  toca(nombre: string | null, desde = 0, en = 0.12): void {
    // (a piece that is on its last chord rings to the end, and the tune comes in with its pulse)
    const t = this.ctx.currentTime, queda = this.pieza && !this.pista && nombre ? this.espera - t : 0, remata = queda > 0 && queda < 1.3;
    if (remata) { this.vacia(this.pieza!, Infinity); this.pieza!.suelta(this.espera); } else this.pieza?.muere(en);
    this.pista?.muere(en); this.pista = null; this.pieza = null; this.cola = []; this.prisaV = false;
    const s = nombre ? SONGS[nombre] : undefined; if (!s) { this.base = null; return; }
    if (this.base !== s) this.notas.clear();   // (the notes of the other tune are not going to be used)
    this.base = s; this.arranca(barraDe(s, desde), t + (remata ? Math.max(0.08, queda) : 0.08));
  }
  private arranca(barra: number, at: number): void { const s = this.viva!; this.pista = new Pista(this, s); this.pista.calor(this.calorV, this.ctx.currentTime, 50); this.barra = barra; this.barraT = at; this.listo = 0; this.cola = []; }
  /** Schedules what sounds in the next `hasta` seconds, and prepares a little of what comes later so that no single moment has to work hard. */
  bombea(hasta: number, ms = 3): void {
    const t = this.ctx.currentTime;
    if (!this.pista) {
      if (this.pieza) this.vacia(this.pieza, t + hasta);
      if (!this.base || t < this.espera - 0.25) return;
      this.arranca(barraDe(this.base, Math.min(1, this.base.order.length - 1)), Math.max(t + 0.02, this.espera));
    }
    const p = this.pista!, s = p.cancion;
    while (this.barraT < t + hasta) {
      for (const e of songBar(s, this.barra)) this.cola.push({ e, at: this.barraT + e.t });
      this.cola.sort((a, b) => a.at - b.at); this.barraT += stepSeconds(s) * 16; this.barra++; this.templa();
      if (this.viva!.bpm !== s.bpm) { this.vacia(p, Infinity); const at = this.barraT, b = this.barra; p.suelta(at); this.arranca(b, at); break; }
    }
    this.vacia(p, t + hasta);
    if (ms > 0) this.prepara(ms);
  }
  private vacia(p: Pista, hasta: number): void { while (this.cola.length && this.cola[0].at < hasta) { const { e, at } = this.cola.shift()!; if (at > this.ctx.currentTime - 0.06) p.suena(e, at); } }
  private prepara(ms: number): void {
    const s = this.pista?.cancion; if (!s || this.listo > songBars(s)) return; const t0 = performance.now();
    while (performance.now() - t0 < ms && this.listo <= songBars(s)) {
      const falta = songBar(s, this.barra + this.listo).find((e) => !PERCUSION.includes(e.voice as Percusion) && !this.notas.has(`${s.voz}|${s.acordes}|${claveNota(e)}`));
      if (falta) this.nota(s, falta); else this.listo++;
    }
  }
  /** From 0 (a quiet midfield) to 1 (the ball in the box, the last seconds). */
  calor(x: number): void { this.calorV = clamp(x); this.templa(); }
  /** A tune has its own tide too: the chorus asks for more and the quiet part for less. */
  private templa(): void { const p = this.pista; if (!p) return; const G = lugar(p.cancion, Math.max(0, this.barra - 1)), k = p.cancion.sections.indexOf(G.sec); p.calor(clamp(this.calorV + (k === 1 ? 0.14 : k === 2 ? -0.06 : 0) + (G.vez > 0 ? 0.05 : 0)), this.ctx.currentTime); }
  prisa(on: boolean): void { this.prisaV = on; }
  /** A short piece over the tune, which stops for it and comes back afterwards with its chorus. */
  interpreta(z: Pieza, entre = 0.04): number {
    const v = this.viva ?? SONGS.menu, s = z.tonic === undefined ? v : { ...v, tonic: z.tonic }, c = this.ctx, st = z.bpm ? 15 / z.bpm : Math.min(0.115, stepSeconds(s)), at = c.currentTime + 0.05;
    this.pista?.muere(entre); this.pista = null; this.cola = []; this.pieza?.muere(0.03);
    const p = this.pieza = new Pista(this, { ...s, bpm: 60 / st / 4, voz: 'pulso', acordes: 'metal' }); p.calor(z.calor, c.currentTime, 50);
    this.cola = z.ev(s.tonic, st).map((e) => ({ e, at: at + e.t })).sort((a, b) => a.at - b.at); this.vacia(p, at + 0.3);
    this.pieza0 = at; this.espera = at + z.pasos * st; return z.pasos * st;
  }
  /** Seconds since the first note of the piece, as it comes out of the speakers; null when there is none. */
  get enPieza(): number | null { const c = this.ctx as AudioContext, t = c.currentTime - (c.outputLatency || c.baseLatency || 0); return this.pieza && !this.pista && c.currentTime < this.espera ? t - this.pieza0 : null; }
  /** The piece ends here and the tune comes back. */
  calla(): void { if (!this.pieza || this.pista) return; this.pieza.muere(0.12); this.pieza = null; this.cola = []; this.espera = this.ctx.currentTime + 0.12; }

  // ------------------------------------------------------------------ the mix
  /** Closes the filter to `corte` in `en` seconds (20000 is open): the world holds its breath. */
  velo(corte: number, en: number): void { const f = this.filtro.frequency, t = this.ctx.currentTime; f.cancelScheduledValues(t); f.setValueAtTime(Math.max(40, f.value), t); f.exponentialRampToValueAtTime(corte, t + en); }
  /** The music steps back `prof` (0 to 1) for `segs`, so that a big blow is heard. */
  agacha(prof: number, segs: number): void { const g = this.hueco.gain, t = this.ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(1 - prof, t, 0.012); g.setTargetAtTime(1, t + segs, 0.22); }
  /** What part of the tune is on (for the tests). */
  get donde(): string { const s = this.base; return s ? lugar(s, this.barra).sec.groove : ''; }
}
