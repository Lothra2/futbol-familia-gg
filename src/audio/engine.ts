import type { MatchEvent } from '../core/types';
import type { AudioApi } from '../app/services';
import { KIND_INDEX } from '../core/specials';
import { Banda } from './banda';
import { GRITOS, RITMO, gritar, murmurar } from './grada';
import { sala, type Sonido } from './instrumentos';
import { FX_TO_SFX, SFX, renderSfx } from './sfx';
import { FANFARRIA, LAMENTO, PIEZAS, SONGS } from './songs';

const LOOKAHEAD = 0.3;
/** Effects that may repeat quickly get a minimum gap so a crowd of events never turns into noise. */
const MIN_GAP: Record<string, number> = { star: 0.04, kick: 0.04, pass: 0.04, bounce: 0.08, post: 0.06, bump: 0.05, steal: 0.05, whiff: 0.1, catch: 0.1, golpazo: 0.09, boom: 0.4, machaca: 0.03, chuza: 0.04, aviso: 0.08, resopla: 0.3 };
const VARY = new Set<string>(['star', 'kick', 'kickhard', 'header', 'pass', 'bump', 'bounce', 'steal', 'pum', 'slide', 'save', 'whiff', 'zas', 'machaca', 'chuza', 'finta']);
/** How far the music steps back for a sound: [how much, how long]. */
const HUECO: Record<string, [number, number]> = { supershot: [0.6, 0.55], boom: [0.65, 0.9], golpazo: [0.35, 0.25], slam: [0.5, 0.5], kickhard: [0.22, 0.12], goldensting: [0.4, 0.8], penstart: [0.4, 0.9], contra: [0.35, 0.25], choque: [0.5, 0.35], devuelta: [0.6, 0.6], tapadon: [0.5, 0.7], corte: [0.55, 0.5], ole: [0.35, 0.45], doble: [0.55, 0.7] };

/** Web Audio implementation of AudioApi. Nothing starts before the first user gesture (browsers require it). */
export class AudioEngine implements AudioApi {
  private ctx: AudioContext | null = null;
  private master!: GainNode; private musicBus!: GainNode; private sfxBus!: GainNode; private eco!: ConvolverNode;
  private banda: Banda | null = null;
  private buffers = new Map<string, AudioBuffer>();
  private vol = { music: 0.7, sfx: 0.8, muted: false, crowd: 0.7 };
  private crowdBus: GainNode | null = null; private grito!: GainNode; private crowdOn = false;
  private song: string | null = null; private wanted: string | null = null; private timer: number | undefined;
  private lastPlay = new Map<string, number>();
  private analyser: AnalyserNode | null = null; private tap: Float32Array<ArrayBuffer> | null = null;
  private paused = false;
  /** The air that a power sucks in while it is charged: cut short when it is let go. */
  private carga: { src: AudioBufferSourceNode; g: GainNode } | null = null;
  /** The power that is flying: what it is made of sounds again where it lands. */
  private poder: { kind: string; t: number } | null = null;
  /** Names of the sounds played, newest last. Read by the tests. */
  readonly log: string[] = [];

  constructor() {
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.suspend(); else if (!this.paused) this.resume(); });
  }

  // ------------------------------------------------------------------ AudioApi
  unlock(): void {
    if (!this.ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      try { this.ctx = new AC(); } catch { return; }
      const c = this.ctx;
      this.master = c.createGain(); this.musicBus = c.createGain(); this.sfxBus = c.createGain(); this.grito = c.createGain();
      // the last thing before the speakers: nothing gets past it
      const comp = c.createDynamicsCompressor(); comp.threshold.value = -9; comp.knee.value = 8; comp.ratio.value = 8; comp.attack.value = 0.003; comp.release.value = 0.16;
      this.crowdBus = c.createGain(); this.crowdBus.gain.value = 0; this.crowdBus.connect(this.master); this.grito.connect(this.master);
      this.musicBus.connect(this.master); this.sfxBus.connect(this.master); this.master.connect(comp); comp.connect(c.destination);
      this.analyser = c.createAnalyser(); this.analyser.fftSize = 1024; comp.connect(this.analyser); this.tap = new Float32Array(new ArrayBuffer(4096));
      this.eco = c.createConvolver(); this.eco.normalize = false; this.eco.buffer = this.guarda(sala(c.sampleRate, 1.9), c.sampleRate); this.eco.connect(this.sfxBus);
      this.banda = new Banda(c); this.banda.salida.connect(this.musicBus);
      this.applyVolumes();
      for (const k of ['tap', 'go', 'click', 'whoosh', 'slam', 'impact']) this.efecto(k);
      void this.afina();
      this.timer = window.setInterval(() => { if (c.state === 'running') this.banda!.bombea(LOOKAHEAD); }, 60);
    }
    this.resume();
    if (this.wanted && !this.song) this.music(this.wanted);
  }

  /** Everything else is computed a little at a time, so that no frame of the game waits for it: first the effects, then the crowd. */
  private async afina(): Promise<void> {
    const respira = (): Promise<void> => new Promise((r) => window.setTimeout(r, 24)); let t = performance.now();
    const turno = async (): Promise<void> => { if (performance.now() - t > 5) { await respira(); t = performance.now(); } };
    for (const k of Object.keys(SFX)) { this.efecto(k); await turno(); }
    const hace = async (g: Generator<void, Sonido>): Promise<AudioBuffer> => { for (;;) { const s = g.next(); if (s.done) return this.guarda(s.value, RITMO); await turno(); } };
    const c = this.ctx!, src = c.createBufferSource(); src.buffer = await hace(murmurar()); src.loop = true; src.connect(this.crowdBus!); src.start();
    for (const [k, g] of Object.entries(GRITOS)) this.buffers.set(`grada_${k}`, await hace(gritar(g, k.length * 7)));
  }
  private guarda(s: Sonido, rate: number): AudioBuffer { const b = this.ctx!.createBuffer(s.r ? 2 : 1, s.l.length, rate); b.getChannelData(0).set(s.l); if (s.r) b.getChannelData(1).set(s.r); return b; }
  private efecto(name: string): AudioBuffer | undefined {
    let b = this.buffers.get(name); if (b || !SFX[name]) return b;
    b = this.guarda({ l: renderSfx(SFX[name], this.ctx!.sampleRate) }, this.ctx!.sampleRate); this.buffers.set(name, b); return b;
  }

  setVolumes(music: number, sfx: number, muted: boolean, crowd = this.vol.crowd): void { this.vol = { music, sfx, muted, crowd }; this.applyVolumes(); }

  /** The stands murmur while a match is on. */
  crowd(on: boolean): void { this.crowdOn = on; this.applyCrowd(); if (!on) this.prisa(false); }
  /** The stands react: `level` 0..1 on top of the murmur, fading over `secs`. */
  swell(level: number, secs: number): void {
    if (!this.ctx || !this.crowdBus || !this.crowdOn) return;
    const t = this.ctx.currentTime, g = this.crowdBus.gain, target = this.crowdTarget(level);
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(target, t + 0.12); g.linearRampToValueAtTime(this.crowdTarget(0), t + 0.12 + secs);
  }
  private crowdTarget(extra: number): number { return this.crowdOn && !this.vol.muted ? this.vol.crowd * (0.22 + extra * 0.9) : 0; }
  private applyCrowd(): void { if (!this.ctx || !this.crowdBus) return; const t = this.ctx.currentTime; this.crowdBus.gain.cancelScheduledValues(t); this.crowdBus.gain.setTargetAtTime(this.crowdTarget(0), t, 0.4); }
  /** The stands shout something (grada.ts). */
  grada(k: string, v = 1, rate = 1): void { if (this.crowdOn && this.vol.crowd > 0) this.suelta(`grada_${k}`, this.grito, v * (0.94 + Math.random() * 0.1), rate * (0.97 + Math.random() * 0.06)); }

  music(name: string | null): void {
    this.wanted = name;
    if (!this.banda) return;
    if (name === this.song) return;
    this.song = name && SONGS[name] ? name : null; this.poder = null;
    if (name === 'menu') this.banda.calor(0.42);
    this.banda.toca(this.song); this.banda.velo(20000, 0.1); if (this.ctx!.state === 'running') this.banda.bombea(LOOKAHEAD, 0);
  }
  reloj(): number | null { return this.ctx?.state === 'running' && !this.vol.muted ? this.banda?.enPieza ?? null : null; }
  calla(): void { this.banda?.calla(); }
  /** How hot the match is, 0..1: the band puts in more or less (calor.ts). */
  calor(x: number): void { this.banda?.calor(x); }
  /** The last seconds: the tune runs. */
  prisa(on: boolean): void { this.banda?.prisa(on); }
  /** The music from behind a door (a replay, a menu over the match). */
  velo(on: boolean): void { this.banda?.velo(on ? 1100 : 20000, on ? 0.25 : 0.35); }

  ui(name: string): void { this.play(name); }

  pause(on: boolean): void {
    this.paused = on;
    if (on) this.suspend(); else this.resume();
  }

  onFx(e: MatchEvent): void {
    const v = e.v ?? 0;
    switch (e.k) {
      case 'count': this.play('count', v === 1 ? 1.12 : 1); return;
      case 'bounce': if (v < 90) return; break;   // a ball that rolls on does not tick
      case 'switch': if (v !== 1) return; break;   // only the change without the ball clicks: the ball coming to her has its own sound
      case 'goal': this.gol(v === 0); return;
      case 'special': this.play('special'); this.aspira(); this.swell(0.45, 1.6); this.grada('oh', 0.8); this.poder = null; return;
      case 'super': {
        const kind = KIND_INDEX[v] ?? 'canonazo'; this.sopla(); this.poder = { kind, t: this.ctx?.currentTime ?? 0 };
        this.play('supershot'); this.play(`sale_${kind}`); this.swell(0.7, 1.8); return;
      }
      case 'superhit': this.play('golpazo'); this.play('boom', 1.25); this.swell(0.6, 1.4); return;
      case 'kick': this.play(v > 430 ? 'kickhard' : 'kick', v > 430 ? 1 : 1.12 - Math.min(0.2, v / 2200)); if (v > 430) this.swell(0.22, 0.9); return;
      case 'save': this.play('save'); if (v === 2) { this.play('boom', 1.35); this.poder = null; } if (v > 0) this.grada('uy', v === 2 ? 1 : 0.75); this.swell(0.5, 1.4); return;
      case 'post': case 'bar': this.play('post'); this.grada('uy', 0.95); this.swell(0.5, 1.4); return;
      case 'whistle': this.play(v === 3 ? 'whistle3' : v === 2 ? 'whistle2' : 'whistle'); if (v === 3) this.swell(0.8, 3.2); return;
      case 'starfull': this.swell(0.3, 1.2); break;
      case 'combo': this.grada('ole', 0.8); break;
      // the lances: the stands shout it with her, and what comes several times in a row climbs a step each time
      case 'ole': this.play('ole', v === 2 ? 1.12 : 1); this.grada('ole', 1); if (v === 2) { this.play('golpazo', 0.9); this.swell(0.9, 2.4); } return;
      case 'chuza': this.play('chuza', 1 + 0.12 * Math.min(4, v - 2)); if (v > 2) { this.grada('uy', 0.7); this.swell(0.5, 1.4); } return;
      case 'racha': this.play('cadena', 2 ** (Math.min(12, (v - 2) * 2) / 12)); return;
      case 'choquetap': this.play('machaca', v > 0 ? 1.18 : v < 0 ? 0.88 : 1); return;
      case 'choque': this.swell(0.6, 1.8); break;
      case 'choquefin': this.play('golpazo', 1.08); this.play('star'); this.swell(0.6, 1.4); return;
      case 'vuelta': this.play('devuelta', 1 + 0.07 * Math.min(6, v - 1)); this.grada('oh', 0.9, 1.35); this.swell(0.8, 2); return;
      case 'para': this.poder = null; this.sopla(); this.grada('uy', 0.8); break;
      case 'tapa': this.swell(0.8, 2); break;
      case 'corte': this.poder = null; this.sopla(); this.grada('ole', 0.9); this.swell(0.8, 2); break;
      case 'arrolla': case 'contra': this.swell(0.45, 1.2); break;
      case 'golden': case 'penstart': this.swell(0.7, 2.4); break;
    }
    const s = FX_TO_SFX[e.k]; if (s) this.play(s);
  }
  /** The net, the explosion of the power that did it, the stands, and the band on its feet (or its head in its hands). */
  private gol(nuestro: boolean): void {
    this.play('net'); this.sopla(); this.log.push('goal');
    const p = this.poder; this.poder = null; if (p && this.ctx && this.ctx.currentTime - p.t < 4) { this.play('boom'); this.play(`sale_${p.kind}`, 0.8); }
    if (this.song === 'penales') { this.play('goal', nuestro ? 1 : 0.8); this.grada(nuestro ? 'gol' : 'ay', 0.8); this.swell(0.8, 2.4); return; }
    this.grada(nuestro ? 'gol' : 'ay', 1); this.swell(nuestro ? 1 : 0.6, 4.2);
    if (this.banda && this.song) { this.banda.interpreta(nuestro ? FANFARRIA : LAMENTO); this.banda.bombea(LOOKAHEAD, 0); } else this.play('goal');
  }
  /** The world holds its breath: the music goes under water and the air is sucked in. It comes back by itself if the power is lost. */
  private aspira(): void {
    this.banda?.velo(520, 0.22); const t = this.ctx?.currentTime ?? 0; window.setTimeout(() => { if (this.ctx && this.carga && this.ctx.currentTime - t > 1.5) this.sopla(); }, 2300);
    this.corta(); this.carga = this.suelta('carga', this.sfxBus, 0.75, 1);
  }
  private sopla(): void { this.corta(); this.banda?.velo(20000, 0.05); }
  private corta(): void { const k = this.carga; this.carga = null; if (!k || !this.ctx) return; const t = this.ctx.currentTime; k.g.gain.setTargetAtTime(0, t, 0.02); try { k.src.stop(t + 0.15); } catch { /* it had already ended */ } }

  // ------------------------------------------------------------------ internals
  private applyVolumes(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.vol.muted ? 0 : 1, t, 0.02);
    this.musicBus.gain.setTargetAtTime(this.vol.music * 0.8, t, 0.02);
    this.sfxBus.gain.setTargetAtTime(this.vol.sfx * 0.95, t, 0.02);
    this.grito.gain.setTargetAtTime(this.vol.crowd * 0.75, t, 0.02);
    this.applyCrowd();
  }
  private suspend(): void { void this.ctx?.suspend?.(); }
  private resume(): void { if (this.ctx && this.ctx.state !== 'running') void this.ctx.resume?.(); }
  private suelta(name: string, a: AudioNode, v: number, rate: number): { src: AudioBufferSourceNode; g: GainNode } | null {
    const c = this.ctx, b = c ? this.buffers.get(name) ?? this.efecto(name) : undefined; if (!c || !b || this.vol.muted) return null;
    const src = c.createBufferSource(), g = c.createGain(); src.buffer = b; src.playbackRate.value = rate; g.gain.value = v; src.connect(g); g.connect(a);
    const eco = SFX[name]?.eco; if (eco) { const e = c.createGain(); e.gain.value = eco * 0.55; g.connect(e); e.connect(this.eco); }
    src.start(); this.log.push(name); if (this.log.length > 200) this.log.shift(); return { src, g };
  }

  /** Plays one effect or jingle. Public so the sound test board can use it. */
  play(name: string, rate = 1): void {
    const c = this.ctx; if (!c) return;
    if (PIEZAS[name]) { this.log.push(name); if (this.banda && !this.vol.muted) { this.banda.velo(20000, 0.05); this.banda.interpreta(PIEZAS[name]); if (c.state === 'running') this.banda.bombea(LOOKAHEAD, 0); } return; }
    if (this.vol.muted || this.vol.sfx <= 0) return;
    const now = c.currentTime, gap = MIN_GAP[name] ?? 0;
    if (now - (this.lastPlay.get(name) ?? -9) < gap) return;
    this.lastPlay.set(name, now);
    this.suelta(name, this.sfxBus, 1, rate * (VARY.has(name) ? 0.93 + Math.random() * 0.14 : 1));
    const h = HUECO[name]; if (h) this.banda?.agacha(...h);
  }

  /** RMS level of what is going to the speakers right now, 0..1. Used by the sound board meter and the browser tests. */
  level(): number {
    if (!this.analyser || !this.tap) return 0;
    this.analyser.getFloatTimeDomainData(this.tap);
    let s = 0; for (const v of this.tap) s += v * v;
    return Math.sqrt(s / this.tap.length);
  }
  /** Test hook: the song that is playing now. */
  get current(): string | null { return this.song; }
  get running(): boolean { return this.ctx?.state === 'running'; }
}
