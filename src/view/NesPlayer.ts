import Phaser from 'phaser';
import { DIRS, LoopClock, cellOf, dirOf, type Dir } from './anim';
import { Arquero } from './arquero';
import { BALL_R } from './BallView';
import type { CastMeta } from './cast';
import { Sombra } from './Sombra';
import { depthAt, wx, sy } from '../core/proj';
import type { Match, Player } from '../core/state';
import type { Fx } from './Fx';
import { T } from '../core/tuning';
import { MID } from '../core/field';
import { EMPUJES, Estela, TONOS, tonoDe, type Tono } from './estela';
import { POWER_COL } from './ballmoves';
import { specialKind } from '../core/specials';

/** The sheet of a footballer (view/cast.ts): `<anim>_<dir>` rows, the left half of the compass drawn by flipping the right half. */
export type NesMeta = CastMeta;

/** The kicks whose leg leaves a trail behind (the sheets of before). */
const LEG_GHOST = new Set(['shot', 'shot_hard', 'run_shot', 'chip', 'volley', 'kick_hit']);
/** A power shot starts with the ball already on its way: its drawing starts at the blow, not at the run-up he has just done. */
const SUPER_AT: Record<string, number> = { super: 0.09, spin_kick: 0.15, header: 0.18, chilena: 0.3, air_kick: 0.07, dive_header: 0.2 };
/** Seconds of the flight of a knocked down player and of getting up. */
const TUMBLE_T = 0.42, GETUP_T = 0.4, BRUCES_T = 0.48;   // (the kip-up of Nekketsu needs a moment to be seen)

const FALLBACK: Record<string, string> = { amago: 'sprint', amago_ya: 'guard', amago_bajo: 'sprint', bruces: 'tumble', boca_abajo: 'lie', bruces_alza: 'fall_getup', toro_escarba: 'power', toro_corre: 'sprint', empuja: 'tackle', aguanta: 'guard', ole: 'jump', gk_ready: 'idle', gk_side: 'trot', gk_tenso: 'idle', gk_dive: 'nk_dive', gk_alto: 'jump_wall', gk_alza: 'wake', keeper_side: 'keeper_ready', keeper_alto: 'keeper_dive', keeper_cae: 'keeper_catch', keeper_baja: 'keeper_catch', keeper_rise: 'fall_getup', cele_star: 'banzai', super: 'shot', spin_kick: 'chilena', chilena: 'shot', air_kick: 'kick_hit', kick_hit: 'shot', jump_rise: 'jump', jump_fall: 'jump', walk: 'run', land: 'idle', trap: 'idle', run_shot: 'shot', pump: 'celebrate', sit: 'idle', laugh: 'celebrate', burla: 'laugh', dive_header: 'header', elbow: 'tackle', slip: 'tumble', guard: 'idle', point: 'idle', taunt: 'laugh', call: 'point', goal_run: 'goal_plane', goal_jump: 'celebrate', banzai: 'celebrate', sprint: 'run', shot_hard: 'shot', goal_plane: 'run', goal_knee: 'slide', skid: 'idle', power: 'land', ready: 'idle', nk_dive: 'pounce', nk_banzai: 'celebrate', nk_gallop: 'run', nk_guard: 'bark', nk_flop: 'die', nk_sad: 'howl', trot: 'run', die: 'hurt', wake: 'lie', jump_wall: 'pounce', sleep: 'lie', scratch: 'sit', dig: 'sit' };
/** What the view knows that the core does not: he has just landed from a jump or taken the ball down (seconds since), and he was running when he shot. */
/** From this speed of the ball a shot is a hard one (tuning.ts, `shotHard.v`). */
const HARD_SHOT = T.shotHard.v + T.hardV * 0.45;
export interface AnimHint { /** His sheet is one of the new ones. */ nk?: boolean; /** He has just put the ball back in play (a throw, a punt, a corner): the gesture, from the moment it leaves him. */ saque?: { n: string; t: number }; land?: number; trap?: number; runShot?: boolean; /** He has just given an order to a mate (s since): he points. */ point?: number; /** The order was "pass it to me": he calls for the ball with the arm up instead of pointing. */ call?: boolean; /** He has just braked from a sprint (s since). */ skid?: number }
/** What the player is doing, in the names of the forja atlas (the same for the family and the rivals; keepers add the keeper_ rows, Thor has his own). */
export function nesAnim(p: Player, m: Match | null, isThor: boolean, hint: AnimHint = {}): { name: string; loop: boolean; t: number } {
  const t = p.act ? p.act.t : p.stateT;
  const speed = Math.hypot(p.vx, p.vy), moving = speed > 8, owns = !!m && m.ball.owner === p.id, cele = p.cele;
  const throwIn = !!m && m.phase === 'restart' && m.restart?.kind === 'throwin' && m.restart.taker === p.id;
  if (isThor) {
    switch (p.state) {
      // the save: a dog's pounce at the ball; with it in his mouth he wags; he kicks it away with a snap of the jaws
      // the save: a dog's pounce at a low ball, and a leap straight up at a high one
      case 'dive': return { name: m && m.ball.z > 22 ? 'jump_wall' : 'nk_dive', loop: false, t };
      case 'hold': return { name: 'wag', loop: true, t };
      case 'kick': return { name: 'bite', loop: false, t };
      // a goal of the family: mad circles in front of his goal
      case 'celebrate': return cele?.move === 'zoom' ? { name: 'run', loop: true, t } : Math.floor((m?.t ?? 0) / 1.6) % 3 === 2 ? { name: 'celebrate', loop: true, t } : { name: 'nk_banzai', loop: true, t };
      // his power: he barks while it loads and then he is off with the ball
      case 'special': return { name: m?.special?.shooter === p.id ? 'bark' : 'run', loop: true, t };
      // after a dive he is flat on the grass for a moment
      // after a dive he is flat on the grass for a moment, and gets up shaking himself awake
      case 'getup': return { name: 'wake', loop: false, t };
      // a goal against: he howls at the sky
      // a goal against: he howls at the sky, and then lies down with his head between his paws
      case 'sad': return { name: t < 1.2 ? 'howl' : 'nk_sad', loop: true, t };
      // knocked over he goes flat on his side; a shove only makes him yelp
      case 'tumble': case 'dizzy': return { name: 'nk_flop', loop: false, t };
      case 'stagger': case 'bump': return { name: 'hurt', loop: false, t };
      case 'slide': return { name: 'jump', loop: false, t };
      default: {
        if (hint.saque) return { name: 'bite', loop: false, t: hint.saque.t };
        // he walks, trots and runs, each at its speed
        if (moving) return { name: speed < 42 ? 'walk' : speed < 95 ? 'trot' : 'nk_gallop', loop: true, t };
        if (owns) return { name: 'wag', loop: true, t };
        // on guard: he barks when a rival comes at his goal with the ball
        const foe = m && m.ball.owner !== null ? m.players.find((q) => q.id === m.ball.owner) : undefined;
        if (foe && foe.team !== p.team && Math.abs(foe.x - p.x) < 220) return { name: 'nk_guard', loop: true, t };
        // the ball is at the other end: he sits and waits, wagging; when it comes back he is up
        // (and if it stays away he scratches, digs a little and in the end falls asleep)
        if (m && m.phase === 'play' && Math.abs(m.ball.x - p.x) > 520) return { name: t < 5 ? 'sit' : t < 6.6 ? 'scratch' : t < 11 ? 'sit' : t < 13 ? 'dig' : t < 16 ? 'sit' : 'sleep', loop: true, t };
        return { name: 'idle', loop: true, t };
      }
    }
  }
  const gk = p.role === 'gk';
  switch (p.state) {
    case 'kick': {
      const s = p.act?.sub;
      if (s === 'restart' && m?.restart?.kind === 'throwin') return { name: 'throw_in', loop: false, t };
      if (gk && s === 'restart') return { name: m?.restart?.kind === 'goalkick' ? 'keeper_punt' : 'keeper_throw', loop: false, t };
      // the spinning kick of a player who jumped with the ball, and the kick of the air of one who jumped for it
      if (p.act?.plan?.dive) return { name: 'dive_header', loop: false, t };
      if (s === 'spin') return { name: 'spin_kick', loop: false, t };
      if (p.act?.plan?.jumped && (s === 'volley' || s === 'pass')) return { name: 'air_kick', loop: false, t };
      // a hard shot (the button held): the big kick of Nekketsu, off the ground
      if (s === 'shot' && (p.act?.plan?.speed ?? 0) >= HARD_SHOT) return { name: 'shot_hard', loop: false, t };
      if (s === 'shot' && hint.runShot) return { name: 'run_shot', loop: false, t };
      const n = s === 'pass' || s === 'restart' ? 'pass' : s === 'chip' ? 'chip' : s === 'volley' ? 'volley' : s === 'header' ? 'header' : s === 'chilena' ? 'chilena' : 'shot';
      return { name: n, loop: false, t };
    }
    case 'special': {
      // loading the power: crouched, gathering it (the view makes him tremble); then the blow it was struck with
      if (m?.special?.shooter === p.id) return moving ? { name: 'run', loop: true, t } : { name: 'power', loop: true, t };   // (on the move he keeps running)
      const a = p.supAnim;
      if (a === 'dive') return { name: 'dive_header', loop: false, t: t + SUPER_AT.dive_header };   // his forehead on the ball, and then flat on the grass where he lands
      // one struck in the air: he comes down (on his back after an overhead kick, and up he gets) and points at the goal, shouting
      if (hint.nk && a !== 'kick' && a !== undefined && p.z <= 0 && t > 0.12) {
        const lands = a === 'chilena' ? 0.7 : 0.12;
        return a === 'chilena' && t < lands ? { name: 'chilena', loop: false, t: 9 } : a === 'chilena' && t < lands + GETUP_T ? { name: 'fall_getup', loop: false, t: t - lands } : { name: 'super', loop: false, t: 9 };
      }
      const n = a === 'spin' ? 'spin_kick' : a === 'header' ? 'header' : a === 'chilena' ? 'chilena' : a === 'volley' ? 'air_kick' : 'super';
      return { name: n, loop: false, t: t + (n === 'super' && hint.nk ? 0 : SUPER_AT[n]) };
    }
    case 'slide': return { name: 'slide', loop: false, t };
    // two boots on the same ball: he pushes with all he has
    case 'duelo': return { name: 'empuja', loop: true, t };
    case 'bump': { const a = p.act;
      // the laugh at a rival who is flat at his feet
      if (a?.kind === 'taunt') return { name: p.id % 2 ? 'taunt' : 'laugh', loop: true, t };
      // the bull: he paws the ground with his eyes on her, and then he comes with his head down
      if (a?.kind === 'toro') return { name: a.va ? 'toro_corre' : 'toro_escarba', loop: true, t };
      // the blow that is on its way: he runs beside her with his fist up (crouched, if it is a slide)
      if (a?.wind && !a.va) return { name: a.kind === 'slide' ? 'amago_bajo' : speed > 26 ? 'amago' : 'amago_ya', loop: true, t };
      // a power that he has stopped with his chest drags him back, braced
      if (a?.kind === 'frena') return { name: 'aguanta', loop: true, t };
      // her power is going with the one of her mate: she loads too
      if (a?.kind === 'junta') return { name: 'power', loop: true, t };
      return { name: p.act?.kind === 'hit' ? (p.act.air ? 'air_kick' : p.act.blow === 'kick' ? 'kick_hit' : p.act.blow === 'elbow' ? 'elbow' : 'punch') : 'tackle', loop: false, t }; }
    // the jump: up, the top, down
    // (and over somebody who went for him and hit the air he makes fun of him: ¡olé!)
    case 'jump': if (m && (p.impulso ?? 0) > m.t) return { name: 'ole', loop: true, t };
      return { name: p.vz > 70 ? 'jump_rise' : p.vz < -70 ? 'jump_fall' : 'jump', loop: false, t: p.vz > 70 ? t : 9 };
    case 'stagger': return { name: 'stagger', loop: false, t };
    case 'dizzy': return { name: 'dizzy', loop: true, t };
    case 'tumble': {
      // Nekketsu: he flies, lands flat on the ground and stays there, and only gets up at the very end of the time he is out
      const dur = p.act?.dur ?? 0;
      // he tripped, or he went past: on his face, and he gets up from there
      if (p.act?.bruces) {
        const alza = Math.max(BRUCES_T - 0.06, dur - 0.42);
        return t >= alza ? { name: 'bruces_alza', loop: false, t: ((t - alza) / Math.max(0.05, dur - alza)) * 0.42 } : t < BRUCES_T ? { name: 'bruces', loop: false, t } : { name: 'boca_abajo', loop: true, t };
      }
      if (t < TUMBLE_T || dur < TUMBLE_T + GETUP_T) return { name: p.act?.slip ? 'slip' : 'tumble', loop: false, t };
      if (dur - t < GETUP_T) return { name: 'fall_getup', loop: false, t: t - (dur - GETUP_T) };
      return { name: 'lie', loop: true, t };
    }
    // (the keeper gets up from his dive pushing with his gloves)
    case 'getup': return { name: gk ? 'keeper_rise' : 'fall_getup', loop: false, t };
    case 'celebrate': {
      // the celebration of a goal (core/celebrate.ts): the run, the somersault, the slide on the knees, the spinning jump, the fist in the air
      const c = cele?.move, ct = cele?.t ?? 0;
      // Nintendo World Cup: where he stands, facing the camera, both arms up and shouting
      // (the pose follows the hop: crouched with the fists at the chest on the ground, open like a star in the air, legs and arms out.
      // The body celebrates, so it reads on the smallest of the family too, whose arms are short)
      if (c === 'banzai') return p.z > 2 || p.vz > 0 ? { name: 'cele_star', loop: false, t: (p.vz > 45 ? 2.2 : p.vz > -45 ? 3.2 : 5.2) / 12 } : { name: 'cele_star', loop: false, t: 0.01 };
      // the run of the scorer: both arms up, like Nintendo World Cup
      if (c === 'run') return { name: 'goal_run', loop: true, t };
      if (c === 'flip') return { name: 'spin_kick', loop: false, t: ct * 0.62 };
      if (c === 'slide') return { name: 'goal_knee', loop: false, t: ct };
      if (c === 'spin') return { name: 'jump', loop: false, t: 9 };
      if (c === 'pump') return { name: p.z > 0 ? 'pump' : 'celebrate', loop: p.z <= 0, t: ct };
      // a person celebrating: the proud walk, the wave at the crowd, the pose at the camera (thumb up and a wink), the arms up
      if (c === 'prance') return { name: 'walk', loop: true, t };
      if (c === 'wave') return { name: 'dance', loop: true, t: ct };
      if (c === 'burla') return { name: 'burla', loop: true, t: ct };
      if (c === 'pose') return { name: 'banzai', loop: true, t };
      return { name: p.team === 0 && !cele ? 'dance' : 'celebrate', loop: true, t };
    }
    // the keeper who let it in stays flat on the grass, face down (Nintendo World Cup)
    case 'sad': return gk ? { name: 'lie', loop: true, t } : { name: 'sad', loop: true, t };
    case 'dive': return { name: gk ? 'keeper_dive' : 'jump', loop: false, t };
    case 'hold': return { name: gk ? 'keeper_catch' : 'idle', loop: false, t: 9 };
    default:
      if (throwIn) return { name: 'throw_in', loop: false, t: 0 };
      if (hint.saque) return { name: hint.saque.n, loop: false, t: hint.saque.t };
      if (hint.point !== undefined && speed < 90) return { name: hint.call ? 'call' : 'point', loop: false, t: hint.point };
      // a power is coming and he has put his guard up: he plants himself in front of it
      if (m?.flight && speed < 95 && m.t - (p.guardiaT ?? -9) < 0.32) return { name: 'aguanta', loop: true, t };
      if (hint.skid !== undefined && !owns) return { name: 'skid', loop: false, t: hint.skid };
      // he marks a rival (Pase held): on guard, arms up
      if ((p.containT ?? 0) > 0 && !owns) return { name: 'guard', loop: true, t };
      if (hint.land !== undefined && (speed < 60 || (hint.nk && hint.land < 0.09))) return { name: 'land', loop: false, t: hint.land };
      if (hint.trap !== undefined && speed < 70) return { name: 'trap', loop: false, t: hint.trap };
      // he walks when he goes slowly and runs when he runs
      if (moving) return { name: speed < 58 && p.state !== 'sprint' ? 'walk' : owns ? 'run_ball' : p.state === 'sprint' ? 'sprint' : 'run', loop: true, t };
      if (!gk && m && m.phase === 'play') {
        // a rival comes with the ball: he waits for him on his toes
        const c = m.ball.owner !== null ? m.players.find((q) => q.id === m.ball.owner) : undefined;
        if (c && c.team !== p.team && Math.hypot(c.x - p.x, c.y - p.y) < 150) return { name: 'ready', loop: true, t };
      }
      return { name: gk ? 'keeper_ready' : 'idle', loop: true, t };
  }
}

/** `c` with only `k` of its light, and `a` mixed with `b`. */
const apaga = (c: number, k: number): number => mezcla(0, c, k);
const mezcla = (a: number, b: number, k: number): number => [16, 8, 0].reduce((o, s) => o | (Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * k) << s), 0);

/** How high each frame is drawn over the usual height of its player (px), measured once. */
const SOBRA = new Map<string, number>(); let LUPA: CanvasRenderingContext2D | undefined;

/** One footballer seen from above: the sprite from the state of the core in eight directions, a shadow on the ground, and for a human the
 *  number of his controller over the head (the "1" of Nintendo World Cup) and his stamina under the feet. */
export class NesPlayer {
  readonly sprite: Phaser.GameObjects.Sprite;
  readonly shadow: Phaser.GameObjects.Image;
  /** His silhouette on the grass, laid down by the light of the hour. */
  private sombra: Sombra;
  readonly mark: Phaser.GameObjects.Image;
  readonly bar: Phaser.GameObjects.Graphics;
  /** The ring of the team colour under the feet (the athletes wear their own clothes: this says whose side they are on). */
  readonly ring: Phaser.GameObjects.Graphics;
  private wasState = ''; private hitT = 0; private landT = 0; private wasAir = false;
  /** Seconds since he landed from a jump and since he took the ball down (9 = long ago), whether he was running when he shot, and what he
   *  and the ball were doing last frame. */
  private landAge = 9; private trapAge = 9; private pointAge = 9;
  /** He has just shouted an order at a mate: for a moment he points. */
  point(call = false): void { this.pointAge = 0; this.callOrder = call; }
  private callOrder = false; private skidAge = 9; private lastSpeed = 0;
 private runShot = false; private wasOwn = false; private ballFast = false; private lastV = { x: 0, y: 0 };
  private loops = new LoopClock();
  private dir = 0;
  private lastFrame = -1; private lastPose = -1;
  private isThor: boolean;
  /** How tall the drawing is over the feet. */
  private tall: number;
  /** One of the new sheets (view/cast.ts): only the right side is drawn (and the front and the back of some moves), and its pixels are never stretched. */
  private nk: boolean;
  /** Which side he looked at last (the left?), kept when he turns to the camera or away; the side he falls to; px a dive up or down his line moves the drawing. */
  private side = false; private fallSide = false; private diveOff = 0;
  gold = false; private goldT = 0; private flashT = 0; private hotT = 0;
  /** La estela of his strike (view/estela.ts), whether this strike has already left it, and how far the drawing reaches for a ball in the air. */
  private estela: Estela | null = null; private struck = false; private strikeOf = ''; private reach = { x: 0, y: 0, on: false };
  /** A direction the scene imposes (the penalty shootout: the shooter from behind, the keeper facing us). */
  forceDir: number | null = null;

  constructor(private scene: Phaser.Scene, public p: Player, private key: string, readonly meta: NesMeta, private fx?: Fx) {
    this.isThor = p.art === 'thor';
    this.nk = meta.estilo === 'nk'; this.tall = meta.alto ?? (meta.cell[1] >= 48 ? 42 : 30);
    if (this.nk && p.role === 'gk') this.arq = new Arquero(this.isThor);
    this.sombra = new Sombra(scene, meta.cell, meta.pivot, meta.cols);
    this.shadow = scene.add.image(0, 0, 'shadow').setOrigin(0.5, 0.5);
    this.sprite = scene.add.sprite(0, 0, key, 0).setOrigin(meta.pivot[0] / meta.cell[0], meta.pivot[1] / meta.cell[1]);
    this.mark = scene.add.image(0, 0, 'mark_1').setOrigin(0.5, 1).setVisible(false);
    this.bar = scene.add.graphics();
    this.ring = scene.add.graphics();
    this.dir = p.team === 0 ? 0 : 4; this.side = p.team !== 0;
    if (meta.pega && Object.keys(meta.pega).length) this.estela = new Estela(scene, meta);
  }
  /** The animation of the new sheets for a direction of the screen, and whether it is mirrored: straight up and down have their own drawing when
   *  the move is worth it; the rest is the side, to the left or to the right. */
  private pick(name: string, dir: Dir): { key: string; flip: boolean } {
    const A = this.meta.anims, v = dir === 'up' || dir === 'down' ? dir : '';
    for (let n: string | undefined = name; n; n = FALLBACK[n]) {
      if (v && A[`${n}_${v}`]) return { key: `${n}_${v}`, flip: !!A[`${n}_${v}`].lado && this.side };
      if (A[`${n}_right`]) return { key: `${n}_right`, flip: this.side };
    }
    return { key: 'idle_right', flip: this.side };
  }
  /** The gestures of a keeper (view/arquero.ts); where the ball was on the screen before it was his, and where in his hands it is drawn now (px from his feet). */
  private arq: Arquero | null = null; private balon = { x: 0, y: 0 }; private mano = { x: 0, y: 0, on: false }; private paso = 1 / 60; private roce = 0;
  /** A little shake: the person is hammering the buttons to get him up. */
  private impactT = 0; private baseX = 0;
  private wasWhip = false; private ghosts: Phaser.GameObjects.Image[] = [];
  private ghostAt = { x: 0, y: 0, flip: false, depth: 0, sx: 1, sy: 1 };
  /** One silhouette of the frame he just left, where he was: it fades in a fifth of a second. */
  private ghost(frame: number, at: { x: number; y: number; flip: boolean; depth: number; sx: number; sy: number }, legs = false, col = 0xffffff): void {
    const sc = this.sprite.scene;
    const g = this.ghosts.find((q) => !q.visible) ?? (this.ghosts.length < 5 ? this.ghosts[this.ghosts.push(sc.add.image(0, 0, this.sprite.texture.key, 0).setOrigin(this.sprite.originX, this.sprite.originY).setVisible(false)) - 1] : null);
    if (!g) return;
    sc.tweens.killTweensOf(g);
    g.setTexture(this.sprite.texture.key, frame).setPosition(at.x, at.y).setFlipX(at.flip).setScale(at.sx, at.sy).setDepth(at.depth).setTint(col).setTintMode(Phaser.TintModes.FILL).setAlpha(0.8).setVisible(true);
    // (the legs are the lower part of the cell, from a little above the hip)
    if (legs) g.setCrop(0, this.meta.cell[1] * 0.58, this.meta.cell[0], this.meta.cell[1] * 0.42); else g.setCrop();
    sc.tweens.add({ targets: g, alpha: 0, duration: 200, onComplete: () => g.setVisible(false) });
  }
  /** For a moment he leaves his whole silhouette behind him in one colour (a dodge, a charge); and he shines (his guard is up, his power goes with another one). */
  private estira = { col: 0, t: 0, cada: 0 }; private luce = { col: 0, t: 0 };
  rastro(col: number, t: number): void { const E = this.estira; E.col = col; E.t = Math.max(E.t, t); }
  brilla(col: number, t: number): void { this.luce = { col, t }; }
  /** All white (a blow that lands), or back to his colours. */
  private isWhite = false; private sombreado = false;
  private white(on: boolean): void { if (on === this.isWhite) return; this.isWhite = on; if (on) this.sprite.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL); else this.sprite.clearTint(); }
  /** The colours of the crescent of a strike: the ones of his power, gold for a hard one, white for the rest. */
  private tono(name: string, m: Match | null): Tono {
    const p = this.p;
    if (p.state === 'special') return tonoDe(POWER_COL[specialKind(p)]);
    if (m && (m.fury?.[p.team] ?? 0) > m.t) return tonoDe(0xff5a2a);
    return name === 'shot_hard' || name === 'spin_kick' || name === 'chilena' || name === 'volley' || name === 'air_kick' || name === 'keeper_punt' || (p.act?.plan?.speed ?? 0) >= HARD_SHOT ? TONOS.oro : TONOS.blanco;
  }
  /** Where he strikes, on the screen, with the drawing as it is now: his foot, his fist or his forehead (null for whoever has no such pose). */
  punto(name = this.strikeOf.split('|')[1]): { x: number; y: number } | null {
    const q = this.meta.pega?.[name]; if (!q) return null;
    return { x: this.sprite.x + (q[1] - this.meta.pivot[0]) * (this.sprite.flipX ? -1 : 1), y: this.sprite.y + q[2] - this.meta.pivot[1] };
  }
  /** The gesture of the restart he is about to take, and the side he was looking at. */
  private saque: 'throw_in' | 'keeper_punt' | 'gk_saque' | 'gk_pase' | 'chip' | 'pass' | 'manos' | null = null; private saqueDir = 0; private clave = '';
  /** What he does with the ball that has just left his hands or his boot in a restart: from the pose of the contact on. */
  private suelta(m: Match): { n: string; t: number } | undefined {
    const p = this.p, b = m.ball, r = m.restart;
    if (r && r.taker === p.id && (m.phase === 'restart' || m.phase === 'kickoff')) this.saque = r.kind === 'throwin' ? 'throw_in' : r.kind === 'goalkick' && p.role === 'gk' ? 'keeper_punt' : r.kind === 'kickoff' ? 'pass' : 'chip';
    else if (b.state === 'held' && b.owner === p.id) this.saque = 'manos';
    else if (this.saque) {
      const age = b.kick?.kind === 'restart' && b.lastTouch.player === p.id ? m.t - b.kick.t : 9;
      if (age > 0.3 || p.act || p.state === 'special') { this.saque = null; return undefined; }
      // out of his hands: thrown to somebody near, or punted far away
      const lejos = b.vz > 60 || b.z > 26, n = this.saque === 'manos' ? (this.isThor ? (lejos ? 'gk_saque' : 'gk_pase') : lejos ? 'keeper_punt' : 'keeper_throw') : this.isThor ? 'gk_saque' : this.saque;
      if (this.saque === 'manos') this.saque = n as 'keeper_punt';
      const a = this.meta.anims[`${n}_right`], at = this.isThor ? 0 : this.meta.pega?.[n]?.[0] ?? 4;
      return { n, t: at / (a?.fps ?? 20) + age };
    }
    return undefined;
  }
  /** Where the ball is while he has it in his hands, on the screen: where each pose of the keeper holds it, over the head of whoever takes a throw-in, under the
   *  paws of Thor. It goes from one pose to the next in a moment, and it starts where it was when he got to it. Null when it is not there. */
  manos(m: Match): { x: number; y: number; atras: boolean } | null {
    if (!this.nk) return null;
    const p = this.p, b = m.ball, s = this.sprite, d = s.flipX ? -1 : 1, up = this.clave.endsWith('_up'), down = this.clave.endsWith('_down');
    if (m.phase === 'restart' && m.restart?.kind === 'throwin' && m.restart.taker === p.id && b.state === 'dead') return { x: s.x, y: s.y - this.tall - 5, atras: false };
    if (b.state !== 'held' || b.owner !== p.id || p.state === 'dive') { this.mano.on = false; return null; }
    const q = this.meta.balon?.[this.clave]?.[this.lastPose] ?? (this.isThor ? [15, -9, 0] : [up || down ? 0 : 3, -13, up ? 1 : 0]), M = this.mano, tx = q[0] * d, ty = q[1];
    if (!M.on) { const lejos = Math.hypot(this.balon.x - s.x - tx, this.balon.y - s.y - ty) > 44; M.x = lejos ? tx : this.balon.x - s.x; M.y = lejos ? ty : this.balon.y - s.y; M.on = true; }
    const k = Math.min(1, this.paso * 20); M.x += (tx - M.x) * k; M.y += (ty - M.y) * k; if (Math.abs(tx - M.x) + Math.abs(ty - M.y) < 1) { M.x = tx; M.y = ty; }
    return { x: s.x + M.x, y: s.y + M.y, atras: !!q[2] };
  }
  /** How far he is into the stride since a foot last touched the ground (0 to 1), when he runs or walks: he nudges the ball on at every step. */
  get zancada(): number | null { return /^(run_ball|run|sprint|walk)_/.test(this.loops.anim) && Math.hypot(this.p.vx, this.p.vy) > 30 ? (this.loops.cycle * 2) % 1 : null; }
  /** The screen y of the top of his head (the words of a blow go over it), and how tall the drawing is. */
  get top(): number { return this.sprite.y - this.tall; }
  get alto(): number { return this.tall; }
  /** The pitch is in the dark of a power (0 to 1): the ones who are not doing it lose a little light, so the eye goes to whoever is. */
  oscuro = 0;
  /** Seconds of the clock on the wall since the last frame (the match may be in slow motion), and what is left of the white of a blow. */
  real = 0; private blancoT = 0;
  /** He is about to stumble on his own (he swung at the air): nobody has hit him, so he does not light up. */
  private solo = false; tropieza(): void { this.solo = true; }
  /** The light round whoever is burning with something (a power that loads, the moment of the súper patada): his own silhouette behind him, a px or
   *  two out on every side, white and in the colour of what burns by turns. */
  private halos: Phaser.GameObjects.Image[] = [];
  private halo(on: boolean, col = 0xffffff, t = 0, r = 2): void {
    if (!on) { if (this.halos.length) for (const h of this.halos) h.setVisible(false); return; }
    const s = this.sprite, D: [number, number][] = [[-r, 0], [r, 0], [0, -r], [0, r - 1]];
    D.forEach(([dx, dy], i) => {
      const h = (this.halos[i] ??= this.scene.add.image(0, 0, s.texture.key, 0).setOrigin(s.originX, s.originY));
      h.setTexture(s.texture.key, s.frame.name).setPosition(s.x + dx, s.y + dy).setFlipX(s.flipX).setDepth(s.depth - 0.02).setTint(Math.floor(t * 16) % 3 === 0 ? 0xffffff : col).setTintMode(Phaser.TintModes.FILL).setVisible(true);
    });
  }
  /** How many px higher than usual this frame is drawn in its cell (the leap of a volley, a jump): the number over his head goes up with him. */
  private sobra(frame: number): number {
    if (!this.nk) return 0;
    const k = `${this.sprite.texture.key}|${frame}`; let v = SOBRA.get(k);
    if (v === undefined) {
      const C = this.meta.cell[0], g = (LUPA ??= Object.assign(document.createElement('canvas'), { width: 56, height: 56 }).getContext('2d', { willReadFrequently: true })!);
      g.clearRect(0, 0, C, C); g.drawImage(this.sheet(), (frame % this.meta.cols) * C, Math.floor(frame / this.meta.cols) * C, C, C, 0, 0, C, C);
      const D = g.getImageData(0, 0, C, C).data; let y = 0; while (y < C * C && !D[y * 4 + 3]) y++;
      v = Math.max(0, this.meta.pivot[1] - this.tall - Math.floor(y / C) - 1); SOBRA.set(k, v);
    }
    return v;
  }
  jolt(): void { this.hitT = Math.max(this.hitT, 0.08); }
  /** The blow has landed: he holds the frame of the impact (the arm out, the shout) for a moment, as Nekketsu does. */
  impact(t: number): void { this.impactT = t; }
  /** The match is frozen on a blow: the one who took it keeps shaking, nobody else moves. */
  frozen(t: number, since = 9): void { if (this.hitT <= 0) return; this.sprite.setAlpha(1).setX(this.baseX + (Math.floor(t * 30) % 2 ? 2 : -2)); if (this.nk) { this.white(since < 0.05); if (since >= 0.05) this.blancoT = 0; } }
  /** The picture of his sheet (the scoreboard of a goal draws him from it). */
  sheet(): CanvasImageSource { return this.sprite.texture.getSourceImage() as CanvasImageSource; }
  destroy(): void { for (const g of [...this.ghosts, ...this.halos]) g.destroy(); this.estela?.destroy(); this.sprite.destroy(); this.shadow.destroy(); this.sombra.destroy(); this.mark.destroy(); this.bar.destroy(); this.ring.destroy(); }

  /** Which way the drawing looks: where he runs, else where he aims, else at the ball (keepers and anybody standing). */
  private face(m: Match | null): number {
    const p = this.p;
    if (this.forceDir !== null) return this.forceDir;
    if (this.arq) return this.arq.mira(p, m, this.dir);
    // whoever takes a throw-in looks at the pitch from the line, also while his arms come down
    if (this.nk && m && m.phase === 'restart' && m.restart?.kind === 'throwin' && m.restart.taker === p.id) return (this.saqueDir = p.y < MID ? 2 : 6);
    // and whoever has just kicked or thrown it looks where it went
    if (this.saque && this.nk && m && m.ball.kick?.kind === 'restart' && m.ball.lastTouch.player === p.id && m.t - m.ball.kick.t < 0.3) return this.saque === 'throw_in' ? this.saqueDir : p.facing >= 0 ? 0 : 4;
    // the spinning jump of a celebration turns him round and round
    if (p.state === 'celebrate' && p.cele?.move === 'spin') return Math.floor(p.cele.t * 20) % 8;
    // (dragged back by the power he has stopped he keeps looking at where it came from)
    if (p.state === 'bump' && p.act?.kind === 'frena') return p.facing >= 0 ? 0 : 4;
    if (Math.hypot(p.vx, p.vy) > 20 && p.state !== 'tumble' && p.state !== 'stagger') return dirOf(p.vx, p.vy, this.dir);
    if (p.state === 'kick' || p.state === 'slide' || p.state === 'special' || p.state === 'dive') return dirOf(p.dirX || p.facing, p.dirY, this.dir);
    if (m && (p.state === 'idle' || p.state === 'run' || p.state === 'hold') && m.ball.owner !== p.id) {
      const dx = m.ball.x - p.x, dy = m.ball.y - p.y;
      if (Math.hypot(dx, dy) > 6) return dirOf(dx, dy, this.dir);
    }
    if (p.dirX || p.dirY) return dirOf(p.dirX, p.dirY, this.dir);
    return this.dir;
  }

  update(dt: number, m: Match | null, humanSlot: number | null, jColor: number): void {
    const p = this.p;
    this.dir = this.face(m);
    // a kick or a blow straight at the camera or away from it hides the leg behind the body: there he turns three quarters, to the side he
    // was facing, and the whole gesture is seen (the sprites of Nekketsu only ever look sideways)
    const swing = !this.isThor && this.forceDir === null && (p.state === 'kick' ? p.act?.sub !== 'restart' : p.state === 'bump' ? p.act?.kind === 'hit' : p.state === 'special' && m?.special?.shooter !== p.id);
    const vd = swing && this.dir === 2 ? (p.facing >= 0 ? 1 : 3) : swing && this.dir === 6 ? (p.facing >= 0 ? 7 : 5) : this.dir;
    const want = DIRS[vd];
    // what only the view sees: the landing of a jump, the ball taken down, a shot on the run
    const speed0 = Math.hypot(p.vx, p.vy), owns = !!m && m.ball.owner === p.id;
    this.landAge += dt; this.trapAge += dt; this.pointAge += dt; this.skidAge += dt;
    // he was sprinting and has braked hard: the skid
    { const sp = Math.hypot(p.vx, p.vy); if (this.lastSpeed > 112 && sp < this.lastSpeed - 9 && sp < 100 && p.z <= 0 && (p.state === 'idle' || p.state === 'run' || p.state === 'sprint')) { if (this.skidAge > 0.5) { this.skidAge = 0; this.fx?.puff(Math.round(wx(p.x, p.y)), Math.round(sy(p.y)), 0, 3); } } this.lastSpeed = sp; }
    if (owns && !this.wasOwn && this.ballFast) this.trapAge = 0;
    if (p.state === 'kick' && this.wasState !== 'kick') this.runShot = Math.hypot(this.lastV.x, this.lastV.y) > 60;
    this.wasOwn = owns; this.ballFast = !!m && m.ball.state === 'free' && (Math.hypot(m.ball.vx, m.ball.vy) > 110 || m.ball.z > 6);
    this.paso = dt;
    if (this.arq && m && !(m.ball.state === 'held' && m.ball.owner === p.id)) { this.balon = { x: wx(m.ball.x, m.ball.y), y: sy(m.ball.y, m.ball.z) - BALL_R + 1 }; this.mano.on = false; }
    const saque = this.nk && m ? this.suelta(m) : undefined, gesto = this.arq && this.forceDir === null ? this.arq.gesto(p, m, dt, { land: this.landAge, saque }) : null;
    const st = gesto ?? nesAnim(p, m, this.isThor, { nk: this.nk, land: this.landAge < 0.18 ? this.landAge : undefined, trap: this.trapAge < 0.28 ? this.trapAge : undefined, runShot: this.runShot, point: this.pointAge < 0.45 ? this.pointAge : undefined, call: this.callOrder, skid: this.skidAge < 0.26 ? this.skidAge : undefined, saque });
    // dust when he turns hard at speed (a skid), like the players of the NES
    if (this.fx && p.z <= 0 && speed0 > 70 && (p.state === 'run' || p.state === 'sprint') && p.vx * this.lastV.x + p.vy * this.lastV.y < -0.2 * speed0 * Math.hypot(this.lastV.x, this.lastV.y)) this.fx.puff(Math.round(wx(p.x, p.y)), Math.round(sy(p.y)), -p.vx * 0.3, 3);
    if (speed0 > 30 || Math.hypot(this.lastV.x, this.lastV.y) < 30) this.lastV = { x: p.vx, y: p.vy };
    let key: string, mirrored: boolean;
    if (this.nk) {
      // whoever is sent flying faces the one who hit him: he falls on his back, his head away from the blow
      // (one who falls on his face looks where he goes)
      const down = p.state === 'tumble' && !p.act?.slip, cae = gesto?.hacia;
      if (down) { if (this.wasState !== 'tumble') this.fallSide = p.act?.bruces ? (Math.abs(p.vx) > 20 ? p.vx < 0 : p.facing < 0) : Math.abs(p.vx) > 20 ? p.vx > 0 : p.facing < 0; this.side = this.fallSide; }
      else if (want.includes('left')) this.side = true; else if (want.includes('right')) this.side = false;
      else if (this.arq) this.side = p.team !== 0;
      else if (p.state === 'dive' || (swing && vd !== this.dir)) this.side = p.facing < 0;
      ({ key, flip: mirrored } = this.pick(st.name, down || (this.forceDir !== null && p.state === 'dive') ? 'right' : cae ?? want));
    } else {
      const mir = this.meta.mirror[want]; mirrored = !!mir;
      key = `${st.name}_${mir ?? want}`;
      // an atlas without one of the newer animations shows the closest one it has
      for (let n = FALLBACK[st.name]; n && !this.meta.anims[key]; n = FALLBACK[n]) key = `${n}_${mir ?? want}`;
      if (!this.meta.anims[key]) key = `idle_${mir ?? want}`;
    }
    const a = this.meta.anims[key]; this.clave = key;
    const speed = Math.hypot(p.vx, p.vy);
    // (loading his power on the move: short, quick steps, not the lazy ones of a jog)
    this.loops.ease(m?.special?.shooter === p.id ? 2.1 : Math.max(0.6, Math.min(1.8, speed / 110)), dt);
    let pose = Math.min(a.frames - 1, Math.floor(Math.max(0, st.t) * a.fps));
    if (st.loop) { this.loops.frame(this.meta.anims, key, dt); pose = this.loops.index; }
    // the held frame of a blow that landed: the middle of the gesture, where the arm or the leg is all the way out
    if (this.impactT > 0) { this.impactT -= dt; if (!st.loop && (p.state === 'bump' || p.state === 'slide')) pose = Math.max(pose, Math.floor((a.frames - 1) * 0.5)); else this.impactT = 0; }
    const frame = cellOf(a, pose);
    const x = Math.round(wx(p.x, p.y)), gy = Math.round(sy(p.y)), y = Math.round(sy(p.y, p.z));
    // a puff at the feet when a running stride lands (frames 0 and 4 of the cycle)
    if (st.loop && st.name.startsWith('run') && pose !== this.lastPose && p.z < 2 && speed > 90 && this.fx) {
      if (pose === 0 || pose === 4) this.fx.puff(x - Math.sign(p.vx || 1) * 5, gy, -p.vx * 0.15, p.state === 'sprint' ? 2 : 1);
    }
    // la estela of Nekketsu: while he shoots, the leg of every frame he leaves stays behind for a moment as a pale silhouette, so it is
    // seen sweeping all the way to the ball (only the legs: the whole body was a blur). His power leaves the whole figure behind
    const whip = !st.loop && (p.state === 'special' ? m?.special?.shooter !== p.id && st.t < 0.6 : !this.nk && p.state === 'kick' && LEG_GHOST.has(st.name));
    if (whip && frame !== this.lastFrame && this.lastFrame >= 0 && this.wasWhip) this.ghost(this.lastFrame, this.ghostAt, !this.nk && LEG_GHOST.has(st.name), this.nk && p.state === 'special' ? POWER_COL[specialKind(p)] : 0xffffff);
    this.wasWhip = whip;
    { const E = this.estira; if (E.t > 0) { E.t -= dt; E.cada -= dt; if (E.cada <= 0 && this.lastFrame >= 0) { E.cada = 0.04; this.ghost(this.lastFrame, this.ghostAt, false, E.col); } } }
    // the new cast: the crescent of the strike, right when the pose of the contact comes in (each strike leaves one)
    const act = `${p.state}|${st.name}`;
    if (act !== this.strikeOf || (!st.loop && pose < this.lastPose)) { this.strikeOf = act; this.struck = false; }
    const pega = !st.loop ? this.meta.pega?.[st.name] : undefined;
    if (pega && !this.struck && pose >= pega[0] && (p.state === 'kick' || p.state === 'bump' || p.state === 'slide' || (p.state === 'special' && m?.special?.shooter !== p.id && st.t < 0.6))) {
      this.struck = true; this.estela?.lanza(st.name, this.tono(st.name, m));
    }
    this.lastFrame = frame; this.lastPose = pose;
    // the cartoon of Nekketsu: a shake and a white flash when a blow lands, stretched in the air and squashed on landing, hops when
    // celebrating, and Thor bounces when he runs
    if ((p.state === 'tumble' || p.state === 'stagger') && this.wasState !== p.state) { if (!this.solo && !p.act?.bruces) { this.hitT = 0.28; this.blancoT = 0.085; } this.solo = false; }
    this.wasState = p.state;
    const air = p.z > 3;
    if (this.wasAir && !air) { this.landT = 0.14; if (p.state !== 'tumble') this.landAge = 0; this.fx?.puff(x, gy, 0, 3); }
    this.wasAir = air;
    this.hitT = Math.max(0, this.hitT - dt); this.landT = Math.max(0, this.landT - dt);
    let ox = 0, oy = 0, sxk = 1, syk = 1;
    if (this.hitT > 0) ox = (Math.floor(this.hitT * 60) % 2 ? 2 : -2);
    if (air && p.state !== 'tumble' && p.state !== 'kick' && p.state !== 'bump') { sxk = 0.92; syk = 1.08; }
    if (this.landT > 0) { sxk = 1.14; syk = 0.86; }
    // the arm strike: he stretches into the lunge, and a header at the ball hops
    if (p.state === 'bump' && p.act?.lunge) { sxk = 1.14; syk = 0.92; ox += Math.round((p.act.dx ?? 0) * 3); }
    if (p.state === 'celebrate' && !p.cele) oy = -Math.round(Math.abs(Math.sin((m?.t ?? 0) * 9 + p.id)) * 4);
    // the proud walk of a person who celebrates: he bounces at every step
    if (p.state === 'celebrate' && p.cele?.move === 'prance' && !air) oy = -Math.round(Math.abs(Math.sin((m?.t ?? 0) * 11)) * 3);
    if (this.isThor && st.name === 'run') oy = -Math.round(Math.abs(Math.sin((m?.t ?? 0) * 16)) * 2);
    // two boots on the same ball: both tremble with the effort
    if (p.state === 'duelo') ox = Math.floor((m?.t ?? 0) * 34 + p.id) % 2 ? 1 : -1;
    // loading his power: he trembles, squashed, faster as the bar fills
    const loading = !!m && m.special?.shooter === p.id;
    if (loading) { const u = m!.special!.t / m!.special!.dur; ox = Math.floor(m!.special!.t * (24 + 30 * u)) % 2 ? 1 : -1; if (speed < 20) { sxk = 1.06; syk = 0.94 - 0.04 * u; } else { oy = -Math.round(Math.abs(Math.sin(m!.special!.t * 26)) * 2); sxk = 1.04; syk = 0.96; } }
    if (this.nk) {
      // the poses of the new sheets already crouch, stretch and bounce: their pixels stay square
      sxk = syk = 1;
      if (this.isThor || (p.state === 'celebrate' && p.cele?.move === 'prance')) oy = 0;
      if (p.state === 'bump' && p.act?.lunge) ox = Math.round((p.act.dx ?? 0) * 3);
      // stretched along his line he is drawn from his feet to his gloves: a little lower, so that they are where the ball is and he lies where he will get up
      const want2 = a.lado ? 7 : 0;
      this.diveOff += (want2 - this.diveOff) * Math.min(1, dt * 12); if (Math.abs(this.diveOff - want2) < 0.6) this.diveOff = want2;
      // and the grass he takes with him as he slides
      if (a.lado && this.fx && p.z <= 0 && Math.abs(p.vy) > 45 && pose >= (this.isThor ? 7 : 6)) { this.roce -= dt; if (this.roce <= 0) { this.roce = 0.05; this.fx.puff(x, gy - Math.sign(p.vy) * 14, 0, 2); } } else this.roce = 0;
      oy += Math.round(this.diveOff);
    }
    // a ball in the air: he stretches so that his foot or his forehead really meets it (the drawing only, a few px, and he eases back)
    if (this.nk && !this.isThor) {
      const plan = p.act?.plan, c = p.act?.contact ?? 0, pg = this.meta.pega?.[st.name], R = this.reach;
      if (p.state === 'kick' && plan?.air && pg && m) {
        const at = p.act!.t, left = Math.max(0, c - at);
        if (!p.act!.done && m.ball.owner !== p.id && m.ball.state === 'free') {
          // where the ball will be when he strikes, against where his foot will be
          const b = m.ball, bx = wx(b.x + b.vx * left, b.y), bz = Math.max(0, b.z + b.vz * left - 0.5 * T.gravity * left * left), pz = Math.max(0, p.z + p.vz * left - 0.5 * T.jumpG * left * left);
          const fx = wx(p.x + p.vx * left, p.y) + (pg[1] - this.meta.pivot[0]) * (mirrored ? -1 : 1), fy = sy(p.y, pz) + pg[2] - this.meta.pivot[1], cab = EMPUJES[st.name] ? 1 : 0;
          R.x = Math.max(-9, Math.min(9, bx - fx - (mirrored ? -4 : 4) * cab)); R.y = Math.max(-26, Math.min(8, sy(b.y, bz) - 8 - fy + 3 * cab)); R.on = true;
        }
        const u = at < c ? 1 - (1 - at / Math.max(0.01, c)) ** 2 : Math.max(0, 1 - ((at - c) / Math.max(0.01, (p.act!.dur - c))) ** 2);
        if (R.on) { ox += Math.round(R.x * u); oy += Math.round(R.y * u); }
      } else R.on = false;
    }
    this.baseX = x;
    this.ghostAt = { x: x + ox, y: y + oy, flip: mirrored, depth: depthAt(p.y) - 0.001, sx: sxk, sy: syk };
    this.sprite.setFrame(frame).setPosition(x + ox, y + oy).setFlipX(mirrored).setDepth(depthAt(p.y)).setScale(sxk, syk);
    // (what he leaves behind is never in front of him, also when he runs away from the camera)
    for (const g of this.ghosts) if (g.visible && g.depth >= this.sprite.depth) g.setDepth(this.sprite.depth - 0.002);
    // whoever has just been hit: the new cast lights up in white for an instant (the old one blinks, as on the NES)
    if (this.nk) this.sprite.setAlpha(1); else this.sprite.setAlpha(this.hitT > 0 && Math.floor(this.hitT * 30) % 2 ? 0.35 : 1);
    // (by the clock on the wall: in slow motion it is his face that has to be seen, not a white shape)
    if (this.nk) { if (this.blancoT > 0) { this.white(true); this.blancoT -= this.real || dt; } else if (this.isWhite) this.white(false); }
    this.estela?.sigue(dt, x + ox, y + oy, mirrored, depthAt(p.y) + (st.name === 'spin_kick' ? -0.3 : 0.3));
    // the moment of the súper patada: the carrier flashes white and gold (Nekketsu), shoot now
    const flash = !!m && !!p.sup && p.sup.until > 0 && m.t <= p.sup.until && m.ball.owner === p.id;
    if (this.nk) {
      // the new cast glows: light added to his own colours, and his silhouette shining round him
      const col = loading ? POWER_COL[m!.special!.kind] : 0xffe45c, u = loading ? Math.min(1, m!.special!.t / m!.special!.dur) : 0.5;
      const L = this.luce; if (L.t > 0) L.t -= dt;
      this.halo(flash || loading || L.t > 0, flash || loading ? col : L.col, flash || loading ? this.flashT * (1 + u) : L.t * 2, loading && u > 0.6 ? 3 : 2);
      if (flash || loading) { this.flashT += dt; const k = Math.floor(this.flashT * (12 + 14 * u)) % 2 ? 0.2 + 0.1 * u : 0.05; this.sprite.setTint(apaga(col, k)).setTintMode(Phaser.TintModes.ADD); }
      else if (this.flashT > 0) { this.flashT = 0; this.sprite.clearTint(); }
      if (flash && this.fx && Math.floor(this.flashT * 12) !== Math.floor((this.flashT - dt) * 12)) this.fx.sparkle(x + (Math.random() - 0.5) * 22, y - 8 - Math.random() * 30);
    } else if (flash || loading) { this.flashT += dt; this.sprite.setTint(Math.floor(this.flashT * 14) % 2 ? 0xffffff : 0xffe45c); if (this.fx && Math.floor(this.flashT * 10) !== Math.floor((this.flashT - dt) * 10)) this.fx.sparkle(x + (Math.random() - 0.5) * 18, y - 8 - Math.random() * 24); }
    else if (this.flashT > 0) { this.flashT = 0; this.sprite.clearTint(); }
    // sangre caliente: the whole team burns red, with steam off their heads (and so does whoever somebody has made fun of, until he has had his charge)
    const toro = p.act?.kind === 'toro' || !!p.picado, hot = !!m && ((m.fury?.[p.team] ?? 0) > m.t || toro) && !flash && !loading && m.phase !== 'goal';
    if (hot) {
      this.hotT += dt; if (this.nk) this.sprite.setTint(Math.floor(this.hotT * (toro ? 13 : 9)) % 2 ? (toro ? 0x9a1c00 : 0x6a1400) : toro ? 0x4a0c00 : 0x2a0800).setTintMode(Phaser.TintModes.ADD); else this.sprite.setTint(Math.floor(this.hotT * 9) % 2 ? 0xff8f6e : 0xffd2b8);
      if (this.fx && Math.floor(this.hotT * 5) !== Math.floor((this.hotT - dt) * 5)) this.fx.puff(x + (Math.random() - 0.5) * 8, y - this.tall + 4, 0, 1);
    } else if (this.hotT > 0) { this.hotT = 0; this.sprite.clearTint(); }
    if (this.gold && p.state === 'celebrate') {
      this.goldT += dt;
      if (this.nk) this.sprite.setTint(Math.sin(this.goldT * 14) > 0 ? 0x6a5210 : 0x241a00).setTintMode(Phaser.TintModes.ADD); else this.sprite.setTint(Math.sin(this.goldT * 14) > 0 ? 0xfff3b0 : 0xffd447);
      if (this.fx && Math.floor(this.goldT * 18) !== Math.floor((this.goldT - dt) * 18)) this.fx.sparkle(x + (Math.random() - 0.5) * 20, y - 10 - Math.random() * 26);
    } else if (this.goldT > 0) { this.goldT = 0; this.sprite.clearTint(); }
    // in the dark of a power
    { const d = flash || loading || hot || this.isWhite || p.state === 'special' ? 0 : this.oscuro; if (d > 0.03) { this.sprite.setTint(mezcla(0xffffff, 0x9d94cc, d)).setTintMode(Phaser.TintModes.MULTIPLY); this.sombreado = true; } else if (this.sombreado) { this.sombreado = false; if (!flash && !loading && !hot && !this.isWhite && !this.goldT) this.sprite.clearTint(); } }
    const k = Math.max(0.5, 1 - p.z / 80);
    // his silhouette on the grass, and the dark spot where he touches it (that is what says how high he is)
    this.sombra.draw(this.sheet(), frame, mirrored, x + ox, gy + Math.round(this.diveOff), p.z);
    this.shadow.setPosition(x, gy + Math.round(this.diveOff * 0.4)).setScale(k * 1.15, 1).setAlpha(0.7).setDepth(99.62);
    const mine = humanSlot !== null;
    // (it steps aside while he loads a power: the little bar goes there)
    // (nor while the bar of a shot or a pass is in its place)
    const midiendo = p.controls === 'full' && m?.ball.owner === p.id && (p.shoot.down || p.pass.down);
    this.mark.setVisible(mine && !loading && !midiendo && !(m?.flight?.shooter === p.id && m.flight.t < 0.3));
    if (mine) this.mark.setTexture(`mark_${humanSlot + 1}`).setPosition(x, y + oy - this.tall - 3 - this.sobra(frame)).setTint(jColor).setDepth(1000 + p.y);
    // the team ring over the shadow: sky blue for the family, red for the rivals (the squares of the bottom bar), so the athletes in
    // their own clothes are told apart at a glance
    this.ring.clear().setDepth(99.7);
    if (m && p.state !== 'tumble' && p.state !== 'dive') {
      const c = p.team === 0 ? 0x6cc8ff : 0xff5050, w = 22 * k;
      this.ring.fillStyle(c, 0.26).fillEllipse(x, gy, w, 8).lineStyle(1, 0x0c1030, 0.34).strokeEllipse(x, gy + 1, w, 8).lineStyle(1, c, 0.5).strokeEllipse(x, gy, w - 2, 6).lineStyle(1, c, 1).strokeEllipse(x, gy, w, 8);
    }
    this.bar.clear();
    // the cartoon stars of Nekketsu over the head of a player who is out cold (K.O.) or dizzy after a slide
    const ko = p.state === 'tumble' && (p.act?.dur ?? 0) >= T.hit.ko * 0.9 && (p.act?.t ?? 0) > TUMBLE_T;
    if (ko || p.state === 'dizzy') {
      const hx = ko ? x + (mirrored ? -9 : 9) : x, hy = ko ? y - Math.round(this.tall * 0.4) : y - this.tall - 2, a0 = (m?.t ?? 0) * 6;
      for (let i = 0; i < 3; i++) {
        const a = a0 + (i * Math.PI * 2) / 3, sx = Math.round(hx + Math.cos(a) * 7), sy2 = Math.round(hy + Math.sin(a) * 2.5);
        this.bar.fillStyle(i === 1 ? 0xffffff : 0xffe45c).fillRect(sx - 1, sy2, 3, 1).fillRect(sx, sy2 - 1, 1, 3);
      }
      this.bar.setDepth(depthAt(p.y) + 0.6);
    }
    // the shout of a goal: little lines round the head of whoever celebrates with his arms up, blinking
    if (p.state === 'celebrate' && p.cele && (p.cele.move === 'banzai' || p.cele.move === 'pose') && Math.floor((m?.t ?? 0) * 8 + p.id) % 2 === 0) {
      const hy = y - this.tall + 6;
      this.bar.fillStyle(0xffffff, 1);
      for (const [dx, dy, w, h] of [[-13, -2, 4, 1], [-11, -7, 3, 1], [10, -2, 4, 1], [9, -7, 3, 1], [-1, -11, 1, 4]] as number[][]) this.bar.fillRect(x + dx, hy + dy, w, h);
      this.bar.setDepth(depthAt(p.y) + 0.6);
    }
    if (mine) {
      const w = 14, v = Math.max(0, Math.min(1, p.stamina / 100));
      this.bar.fillStyle(0x2a1b3d).fillRect(x - w / 2 - 1, gy + 3, w + 2, 4).fillStyle(p.sprintLock ? 0xff5e7e : v < 0.25 ? 0xffb23f : 0x5ddb43).fillRect(x - w / 2, gy + 4, Math.round(w * v), 2).setDepth(depthAt(p.y) - 0.4);
    }
  }
}
