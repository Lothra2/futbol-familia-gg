import type { Match, Player } from '../core/state';
import { dirOf } from './anim';

/** A gesture: the row of his sheet, whether it goes round and round, the second of it he is at, and the side of the screen he falls to (when he does). */
export interface Gesto { name: string; loop: boolean; t: number; hacia?: 'right' | 'down' | 'up' }
export interface Pista { /** Seconds since he landed from a jump. */ land: number; /** The ball has just left his hands: the gesture, from the moment it did. */ saque?: { n: string; t: number } }

/** How fast (px/s) he goes before his steps are seen, and before he runs; how far (px) the ball has to be for him to take it easy, and to be on his toes again. */
const PASO = 14, CORRE = 92, LEJOS = 560, VUELVE = 470;
/** Seconds a lateral fall with the ball takes to be a dog lying on it, and the time he hugs it before he stands up. */
const CAE = 0.36, ABRAZA = 0.72;

/** What a keeper looks like from one moment to the next: Thor, or the keeper of a kingdom. The core says what he does (he waits, he throws himself, the ball is his). Here is
 *  the rest of the story, so that nothing jumps: he reaches full stretch when the ball gets there, he falls to the side he went to, he hugs the ball before he gets up, he
 *  gets up from where he fell, and with the ball at the other end he sits down until it comes back. */
export class Arquero {
  /** The side he threw himself to (-1 up the screen, 1 down, 0 straight ahead), how he ended up and the second of that gesture he was at. */
  private lado = 0; private fin: 'pie' | 'estirada' | 'salto' | 'golpe' = 'pie'; private pose = 0;
  /** With the ball far away: for how long; and seconds since it came back and found him sitting. */
  private lejos = false; private ocio = 0; private despierta = 9;
  constructor(private perro: boolean) {}

  gesto(p: Player, m: Match | null, dt: number, h: Pista): Gesto | null {
    const P = this.perro, t = p.act ? p.act.t : p.stateT, v = Math.hypot(p.vx, p.vy);
    const g = (name: string, at: number, loop = false, hacia?: Gesto['hacia']): Gesto => ({ name, t: at, loop, hacia });
    const cae = (): Gesto['hacia'] => (this.lado > 0 ? 'down' : this.lado < 0 ? 'up' : 'right');
    this.despierta += dt;
    if (p.state !== 'idle' && p.state !== 'run' && p.state !== 'sprint') this.ocio = 0;
    switch (p.state) {
      case 'dive': {
        const a = p.act, c = a?.contact ?? 0.2, lleno = P ? 0.21 : 0.26;
        this.fin = a?.salto ? 'salto' : 'estirada'; this.lado = a?.salto ? 0 : Math.sign(p.dirY);
        // straight up at a high one: up while he is up, and on his feet when he lands
        if (a?.salto) return g(P ? 'gk_alto' : 'keeper_alto', p.z > 0.5 || t < 0.1 ? Math.min(p.z > 0.5 ? Math.max(t, 0.07) : t, 0.4) : 0.42 + Math.min(h.land, t));
        this.pose = t < c ? (t * lleno) / c : lleno + t - c;
        return g(P ? 'gk_dive' : 'keeper_dive', this.pose, false, cae());
      }
      case 'getup': {
        const u = Math.min(1, t / (p.act?.dur ?? 0.5));
        if (this.fin === 'salto') return g(P ? 'gk_ready' : 'keeper_ready', t, true);
        return P ? g('gk_alza', u * 0.46, false, cae()) : g('keeper_rise', u * 0.5);
      }
      case 'hold': return this.suya(p, m, h, g, cae);
      case 'tumble': case 'dizzy': {
        const dur = p.act?.dur ?? 0, W = Math.min(0.5, dur - 0.5), queda = dur - t;
        this.fin = 'golpe'; this.lado = 0; this.pose = t;
        if (!P) return null;
        return dur > 0.7 && queda < W ? g('wake', 0.5 * (1 - queda / W)) : g('nk_flop', t);
      }
      case 'sad': return this.triste(p, g, cae);
    }
    if (!P) {
      if (p.state !== 'idle' && p.state !== 'run' && p.state !== 'sprint') { this.fin = 'pie'; return null; }
    } else switch (p.state) {
      case 'kick': { const c = p.act?.contact ?? 0.1; return t < c ? g('gk_carga', (t * 0.2) / c) : g('gk_saque', t - c); }
      // a goal of the family: mad circles in front of his goal
      case 'celebrate': this.fin = 'pie'; return p.cele?.move === 'zoom' ? g('nk_gallop', t, true) : Math.floor((m?.t ?? 0) / 1.6) % 3 === 2 ? g('celebrate', t, true) : g('nk_banzai', t, true);
      // his power: he barks while it loads and then he is off with the ball
      case 'special': return g(m?.special?.shooter === p.id ? 'bark' : 'nk_gallop', t, true);
      // a shove makes him yelp
      case 'stagger': case 'bump': case 'duelo': this.fin = 'pie'; return g('hurt', t);
      case 'slide': case 'jump': return g('jump', t);
    }
    // waiting for it
    this.fin = 'pie'; this.lado = 0;
    if (h.saque) return g(h.saque.n, h.saque.t);
    // his goal kick: he waits with the ball at his feet (Thor, with his paws on it)
    const r = m?.phase === 'restart' ? m.restart : null;
    if (r && r.kind === 'goalkick' && r.taker === p.id) return !P ? g('idle', t, true) : r.aiAt - r.t < 0.21 ? g('gk_carga', Math.max(0, 0.21 - (r.aiAt - r.t))) : g('gk_mia', t, true);
    const b = m?.ball, d = b ? Math.abs(b.x - p.x) : 0, juega = !!m && m.phase === 'play';
    const antes = this.lejos; this.lejos = juega && (antes ? d > VUELVE : d > LEJOS);
    this.ocio = this.lejos && v < PASO ? this.ocio + dt : this.lejos ? Math.min(this.ocio, 1) : 0;
    const ojo = p.ai.threat || (!!m?.flight && m.flight.team !== p.team);
    if (!P) {
      if (h.land < 0.18 && v < 60) return g('land', h.land);
      if (v > CORRE) return null;
      return v > PASO ? g('keeper_side', t, true) : this.ocio > 2 && !ojo ? g('idle', t, true) : g('keeper_ready', t, true);
    }
    if (v > CORRE) return g('nk_gallop', t, true);
    // a shot or a power is on its way: coiled, his eyes on it
    if (ojo) return g(v > 24 ? 'gk_side' : 'gk_tenso', t, true);
    // it is at the other end: he looks for a while, sits down, scratches, digs a little and in the end falls asleep; when it comes back he shakes himself awake
    if (this.lejos) {
      const o = this.ocio; if (v > PASO) return g('walk', t, true);
      if (o > 2.5) this.despierta = -1;
      return g(o < 2.5 ? 'idle' : o < 8 ? 'sit' : o < 9.6 ? 'scratch' : o < 14 ? 'sit' : o < 16 ? 'dig' : o < 19 ? 'sit' : 'sleep', t, true);
    }
    if (this.despierta < 0) this.despierta = 0;
    if (this.despierta < 0.36 && v < PASO) return g('wake', 0.143 + this.despierta);
    if (v > PASO) return g('gk_side', t, true);
    // a rival comes with the ball: low, ready to spring, and now and then a bark
    const foe = b && b.owner !== null ? m!.players.find((q) => q.id === b.owner) : undefined, suyo = foe && foe.team !== p.team;
    if (suyo && d < 230 && d > 90 && (m!.t + p.id) % 2.1 < 0.66) return g('nk_guard', t, true);
    return g(suyo ? (d < 440 ? 'gk_ready' : 'idle') : b && b.state === 'free' && d < 330 ? 'gk_ready' : 'idle', t, true);
  }

  /** The ball is his: from the way he got it to standing over it, proud, and the moment before he lets it go. */
  private suya(p: Player, m: Match | null, h: Pista, g: (n: string, t: number, loop?: boolean, hacia?: Gesto['hacia']) => Gesto, cae: () => Gesto['hacia']): Gesto {
    const P = this.perro, s = p.holdT, como = p.agarra === 'lado' && !this.lado ? 'pecho' : p.agarra ?? 'pecho', queda = m && p.ai.armedAt > 0 ? p.ai.armedAt - m.t : 9;
    this.fin = 'pie';
    if (P && queda < 0.21 && s > 0.3 && p.z <= 0.5) return g('gk_carga', 0.21 - queda);
    // what is left of a leap with it: he comes down with the ball and lies on it
    if (como === 'alto') {
      const n = P ? 'gk_baja' : 'keeper_baja';
      if (p.z > 0.5) return g(n, p.vz > 0 ? 0.03 : 0.16);
      const q = h.land < s ? 0.22 + h.land : s;
      if (q < 0.36) return g(n, q);
      return P ? (q < ABRAZA ? g('gk_abraza', q, true) : g('gk_mia', s, true)) : g('keeper_catch', 9);
    }
    if (P) {
      if (como === 'lado' || como === 'pies') { if (s < CAE) return g('gk_cae', s, false, como === 'lado' ? cae() : 'right'); if (s < ABRAZA) return g('gk_abraza', s, true); }
      else if (como === 'pecho') { if (s < CAE) return g('gk_traga', s); if (s < ABRAZA - 0.1) return g('gk_abraza', s, true); }
      else if (s < 0.25) return g('gk_abraza', s, true);
      return g('gk_mia', s, true);
    }
    if (como === 'lado' || como === 'pies') return s < 0.4 ? g('keeper_cae', s, false, como === 'lado' ? cae() : 'right') : g('keeper_catch', 9);
    // (a ball that rolls to him: down for it and up again)
    if (como === 'piso') return s < 0.2 ? g('keeper_cae', 0.29) : g('keeper_catch', 0.2 + s);
    return g('keeper_catch', s);
  }

  /** It went in. He finishes what he was doing and stays on the grass for a moment; then Thor gets up and howls at the sky, and lies down with his head between his paws. */
  private triste(p: Player, g: (n: string, t: number, loop?: boolean, hacia?: Gesto['hacia']) => Gesto, cae: () => Gesto['hacia']): Gesto | null {
    const P = this.perro, d = this.pose + p.stateT;
    const llora = (s: number): Gesto => (s < 2.4 ? g('howl', s, true) : g('nk_sad', s, true));
    if (this.fin === 'estirada') return !P ? g('keeper_dive', d, false, cae()) : d < 1.1 ? g('gk_dive', d, false, cae()) : d < 1.56 ? g('gk_alza', d - 1.1, false, cae()) : llora(d - 1.56);
    if (this.fin === 'golpe') return !P ? (d < 0.42 ? g('tumble', d) : g('lie', d, true)) : d < 1.2 ? g('nk_flop', d) : d < 1.7 ? g('wake', d - 1.2) : llora(d - 1.7);
    return P ? llora(p.stateT) : g('sad', p.stateT, true);
  }

  /** Which way he looks (one of the eight of the screen): the pitch, always. The ball in front of him, what the person who drives him aims at, or where he runs. */
  mira(p: Player, m: Match | null, prev: number): number {
    const inward = p.team === 0 ? 1 : -1, recto = inward > 0 ? 0 : 4;
    if (p.state === 'dive' || p.state === 'getup' || p.state === 'sad' || p.state === 'tumble' || (p.state === 'hold' && p.holdT < ABRAZA)) return recto;
    if (Math.hypot(p.vx, p.vy) > CORRE && p.state !== 'hold') return dirOf(p.vx, p.vy, prev);
    if (!m) return recto;
    const ojos = (dx: number, dy: number): number => dirOf(Math.max(dx * inward, Math.abs(dy) * 0.18, 0.1) * inward, dy, prev);
    if (p.state === 'hold') return ojos(p.dirX, p.dirY);
    return ojos(m.ball.x - p.x, m.ball.y - p.y);
  }
}
