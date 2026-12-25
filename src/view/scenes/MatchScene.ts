import Phaser from 'phaser';
import { newCam, shakeCamera, updateCamera, type Cam } from '../../core/camera';
import { KIND_INDEX, specialKind } from '../../core/specials';
import { calorDe, prisaDe } from '../../audio/calor';
import { services } from '../../app/services';
import { MatchController, defaultConfig, type MatchConfig } from '../../app/controller';
import { TopPitch, type TimeOfDay } from '../TopPitch';
import { NesPlayer, type NesMeta } from '../NesPlayer';
import { COLORS, J_COLORS } from '../colors';
import type { WorldId } from '../worlds';
import { BallView } from '../BallView';
import { HazardView } from '../HazardView';
import { Fx } from '../Fx';
import { WeatherView } from '../WeatherView';
import { CENTER } from '../../core/field';
import { BOUNDS, PZ, setView, sy, wx } from '../../core/proj';
import { outfitAtlas, uniformAtlas } from '../outfit';
import { ChargeBar } from '../ChargeBar';
import { Aim } from '../Aim';
import { LancesView } from '../LancesView';
import { PenCine } from '../PenCine';
import { Narrator } from '../../audio/narrator';
import { llama, poder } from '../../input/llama';
import { Recorder, ReplayOverlay, ReplayPlayer, type Snap } from '../Replay';
import { Training } from '../../app/training';
import { TrainingPanel } from '../../ui/trainingPanel';
import type { Maestro } from '../maestro';
import { Hud, mmss } from '../../ui/hud';
import { T_ES } from '../../data/text.es';
import type { Match, Player, SpecialKind } from '../../core/state';
import { T } from '../../core/tuning';
import { PixelFx } from '../PixelFx';
import { showBoard } from '../../ui/marcador';
import type { Actor } from '../../ui/lienzo';
import { kingdomOf, type Kingdom } from '../../data/kingdoms';
import { castKey } from '../cast';
import { setHora } from '../Sombra';
import { Chispas, TONOS } from '../estela';
import { WORLDS } from '../worlds';
import { Poder, type Escena } from '../Poder';
import { Corte } from '../Corte';
import { Franja, SUBE } from '../Franja';
import { letrero } from '../letras';
import { POWER_COL } from '../ballmoves';
import type { MatchEvent } from '../../core/types';

let hud: Hud | null = null;
const getHud = (): Hud => (hud ??= new Hud());

/** The match on the screen: runs the controller at the fixed step and draws the state of the core. Nothing here decides anything about the game. */
export class MatchScene extends Phaser.Scene {
  paused = false;
  cfg: MatchConfig = defaultConfig();
  ctl!: MatchController;
  cam: Cam = newCam();
  private stadium!: TopPitch;
  private views: NesPlayer[] = [];
  private ballView!: BallView;
  private haz!: HazardView;
  private fx!: Fx;
  private weather!: WeatherView; private lastCam = { x: 0, y: 0 };
  private chargeBar!: ChargeBar;
  private aim!: Aim;
  /** The lances over the players (the !, the bull, the ring of a power, the tug), and whether a person has just helped her keeper with a power (2: in the blink of an eye). */
  private lances: LancesView | null = null; private tapo = 0;
  private penCine?: PenCine;
  private maestro: Maestro | null = null; private training: Training | null = null; private trainPanel: TrainingPanel | null = null;
  /** The Cup ceremony: fireworks and cheering while the final result is on the screen. */
  ceremony = false; private ceremonyT = 0;
  /** Seconds the picture stays frozen after a hard hit (the simulation waits too, so nothing is lost). */
  private hitStop = 0; private stopT = 0;
  private cutFrames = 0;
  private narrator = new Narrator();
  /** The replay of the goal: the last seconds of play are recorded and shown again in slow motion before the kick-off. */
  private rec = new Recorder(); private replay: ReplayPlayer | null = null; private replayUi!: ReplayOverlay; private pending: Snap[] | null = null; private prevPhase = ''; private replaySkip = false;
  private replayKey = (e: KeyboardEvent): void => { if (this.replay && ['Space', 'Enter', 'KeyJ', 'KeyK', 'KeyF', 'KeyG', 'Comma', 'Period', 'Escape', 'PadA', 'PadB'].includes(e.code)) this.replaySkip = true; };
  private tapSkip = (e: Event): void => { if ((e.target as HTMLElement | null)?.id === 'pause') return; if (this.replay) { this.replaySkip = true; return; } const r = services.router; if (!r || this.ctl?.m.phase !== 'goal' || this.party()) return; r.setButton(0, 'cineskip', 'shoot', true); window.setTimeout(() => r.setButton(0, 'cineskip', 'shoot', false), 80); };
  private hud!: Hud;
  private pfx!: PixelFx;
  /** The stars of the contacts: a boot and the ball, a fist and a chest. */
  private stars!: Chispas;
  /** The show of the powers (view/Poder.ts), the strip with the giant face, and the slow motion of the biggest moments: how much is left of it
   *  (s of the clock on the wall) and how fast the match runs meanwhile. */
  private poder!: Poder; private franja!: Franja; private corte!: Corte; private lento = { t: 0, k: 1 }; private vuela: Match['flight'] = null;
  /** How many px the camera has gone up to make room for the strip at the top, and what waits its turn (s): the strip of a goal, after the explosion. */
  private sube = 0; private cola: { t: number; f: () => void }[] = [];
  /** A person of the team that scored is celebrating: her buttons are her gestures, and only "seguir" (or Q) goes on with the match. */
  private party(): boolean { const m = this.ctl?.m; return !!m && m.phase === 'goal' && !!m.lastGoal && m.players.some((p) => p.team === m.lastGoal!.team && p.control === 'human'); }
  private wasParty = false; private partyHints = 0;
  private goOnKey = (e: KeyboardEvent): void => { if (e.code === 'KeyQ' && this.party()) this.ctl.m.data.skipGoal = true; };
  private stepsRun = 0;
  private resultShown = false;
  private overT = 0;
  private lastTick = 0;
  private viewRnd = 1;

  constructor() { super('Match'); }

  init(data: { cfg?: MatchConfig }): void { this.cfg = data?.cfg ?? defaultConfig(); }

  create(): void {
    // Phaser reuses the Scene object when it restarts: every lazy field is reset here.
    this.paused = false; this.stepsRun = 0; this.resultShown = false; this.overT = 0; this.views = []; this.cam = newCam(); this.viewRnd = 7;
    this.ctl = new MatchController(this.cfg, this.cfg.autoplay ? null : services.router);
    const m = this.ctl.m;
    this.stadium = new TopPitch(this, (this.cfg.stadium ?? 'volcan') as WorldId, this.cfg.time as TimeOfDay | undefined);
    setHora(this.stadium.time);
    this.fx = new Fx(this); this.pfx = new PixelFx(this); this.stars = new Chispas(this);
    this.poder = new Poder(this); this.poder.suave = !!this.cfg.reducedMotion; this.corte = new Corte(this); this.franja = new Franja(this); this.franja.onCambio = (on) => this.hud?.strip(on); this.lento = { t: 0, k: 1 }; this.vuela = null; this.sube = 0; this.cola = [];
    { const w = WORLDS[(this.cfg.stadium ?? 'volcan') as WorldId]; this.fx.grass = w.stripe.map((c) => Phaser.Display.Color.HexStringToColor(c).color) as [number, number]; }
    this.weather = new WeatherView(this, m.weather, m.ball.wind ?? 0);
    for (const p of m.players) {
      // every player has his own atlas from forja (view/cast.ts): the five of the family, Thor, and the six kids of each kingdom
      let key = castKey(p.art);
      if (!this.textures.exists(key)) key = castKey(p.role === 'gk' ? 'riv_dragon_gk' : 'riv_dragon_1');
      const meta = this.cache.json.get(`${key}_meta`) as NesMeta;
      // the outfit won in the Vitrina repaints the shirt of the family member (view/outfit.ts)
      const outfit = p.team === 0 && p.charId ? this.cfg.outfits?.[p.charId] : undefined;
      // and the rivals wear the kit of their kingdom, so they are told from the family at a glance
      const skin = outfit && outfit !== 'base' ? outfitAtlas(this, key, p.art, outfit) : p.team === 1 && this.cfg.uniform !== false ? uniformAtlas(this, key, p.art) : key;
      const v = new NesPlayer(this, p, skin, meta, this.fx);
      v.gold = p.team === 0 && !!p.charId && (this.cfg.levels?.[p.charId] ?? 1) >= 3;
      this.views.push(v);
    }
    this.ballView = new BallView(this, m.ball); this.ballView.stars = this.stars;
    this.haz = new HazardView(this, m);
    this.chargeBar = new ChargeBar(this); this.lances?.destroy(); this.lances = new LancesView(this, this.fx); this.tapo = 0;
    this.aim = new Aim(this);
    this.penCine?.destroy(); this.penCine = new PenCine({ equipos: [T_ES.teams.family, T_ES.teams[this.cfg.rival] ?? ''], reino: kingdomOf(this.cfg.rival as Kingdom['species']).id, suave: !!this.cfg.reducedMotion });
    this.ceremony = false; this.ceremonyT = 0; this.pows = [];
    this.hitStop = 0; this.narrator.enabled = this.cfg.narrator !== false; this.narrator.volume = this.cfg.narratorVolume ?? 0.8; this.narrator.stop(); this.training = null; this.trainPanel?.destroy(); this.trainPanel = null;
    this.maestro = services.app?.maestro?.() ?? null;
    if (this.cfg.training) { this.training = new Training(m, m.humans.every((h) => h.controls === 'easy'), this.cfg.drill ?? 'todo'); this.trainPanel = new TrainingPanel(); }
    window.addEventListener('pointerdown', this.tapSkip); window.addEventListener('keydown', this.replayKey); window.addEventListener('keydown', this.goOnKey);
    this.rec.reset(); this.replay = null; this.pending = null; this.prevPhase = m.phase; this.replaySkip = false; this.replayUi = new ReplayOverlay(this);
    this.hud = getHud();
    this.hud.names(T_ES.teams.family, T_ES.teams[this.cfg.rival] ?? '');
    if (m.weather === 'viento') this.hud.hint(`Viento ${m.ball.wind! > 0 ? '→' : '←'}`, 2600); else if (m.weather === 'lluvia') this.hud.hint('Lluvia: el balón rueda menos', 2600);
    this.hud.show(true);
    this.scale.on('resize', this.layout, this);
    services.audio?.music(this.cfg.stadium ?? 'volcan'); services.audio?.crowd(true); this.oidoT = 0;
    services.app?.coach(this);
    this.events.once('shutdown', () => { this.penCine?.destroy(); this.penCine = undefined; services.audio?.crowd(false); this.narrator.stop(); this.trainPanel?.destroy(); this.trainPanel = null; window.removeEventListener('pointerdown', this.tapSkip); window.removeEventListener('keydown', this.goOnKey); this.hud.goOn(false); window.removeEventListener('keydown', this.replayKey); this.replayUi.destroy(); this.scale.off('resize', this.layout, this); this.hud.show(false); document.getElementById('result')?.remove(); });
    this.layout();
    this.follow(0, true);
    this.applyCamera();
  }

  private layout(): void {
    const w = this.scale.width, h = this.scale.height;
    this.cameras.main.setSize(w, h);
    this.stadium.layout(w, h);
    this.weather?.layout(w, h);
  }

  /** The band the HUD of the bottom covers (names, minimap and clock, like Nintendo World Cup): the camera centres the ball above it. */
  private get inset(): number { return this.hud?.bottomInset(this.scale.height) ?? 0; }

  private follow(dt: number, first = false): void { updateCamera(this.cam, this.ctl.m, this.scale.width, dt, first, this.scale.height, this.inset); }

  /** The camera and the players move in whole pixels of the game. Rounding each one on its own makes whoever the camera goes after tremble a pixel to
   *  and fro, so while both go at the same speed the camera keeps a whole number of pixels to him (whoever has the ball, or the ball). */
  private pixel = { x: { d: 0, v: 9, D: 0 }, y: { d: 0, v: 9, D: 0 } };
  private enPixel(k: 'x' | 'y', cam: number, foco: number): number {
    const P = this.pixel[k], d = cam - foco; P.v = P.v * 0.75 + Math.min(4, Math.abs(d - P.d)) * 0.25; P.d = d;
    if (P.v > 0.4) { P.D = Math.round(cam) - Math.round(foco); return Math.round(cam); }
    if (Math.abs(d - P.D) > 0.8) P.D = Math.round(d);
    return Math.round(foco) + P.D;
  }
  private applyCamera(): void {
    const sh = this.cam.shake > 0 ? Math.round(Math.sin(this.time.now * 0.09) * 2) : 0, T = this.poder.temblor(), m = this.ctl.m;
    const f = (m.phase === 'goal' ? m.players.find((p) => p.cele?.role === 'star') : m.ball.owner !== null ? m.players.find((p) => p.id === m.ball.owner) : undefined) ?? m.ball;
    const x = this.enPixel('x', this.cam.x, wx(f.x, f.y)), y = this.enPixel('y', this.cam.y - this.sube, sy(f.y));
    this.cameras.main.setScroll(x + sh + T.x, y + T.y);
    setView(x + this.scale.width / 2, y + (this.scale.height - this.inset) / 2, this.scale.height);
  }

  private onEvents(evs: MatchEvent[]): void {
    const rnd = (): number => { this.viewRnd = (this.viewRnd * 1664525 + 1013904223) >>> 0; return this.viewRnd / 4294967296; };
    // several good things in a row (la racha): the number goes with the word of the last one
    const cadena = (): string => { const r = evs.find((o) => o.k === 'racha'); return r ? ` X${r.v}` : ''; }, hay = (k: string, who?: number): boolean => evs.some((o) => o.k === k && (who === undefined || o.who === who));
    for (const e of evs) {
      if (e.k !== 'kick' || this.ctl.m.phase !== 'penalties') services.audio?.onFx(e); if (!this.cfg.fastForward) services.vibra?.evento(e, this.ctl.m);
      this.narrator.onEvent(e, this.ctl.m, T_ES.teams[this.cfg.rival] ?? 'los rivales');
      this.fx.event(e, rnd, e.k === 'trail' && this.goldTrail(e.who), this.ctl.m.ball.vx < 0 ? -1 : 1);
      const B = T_ES.banners;
      if (!this.cfg.reducedMotion && !this.cfg.fastForward) this.hitStopFor(e);
      switch (e.k) {
        case 'goal': this.golDe = this.vuela?.kind ?? null; /* (whoever scored, also a keeper, who does not lead the party) */ this.goalStar = this.ctl.m.lastGoal?.scorer ?? this.ctl.m.players.find((q) => q.cele?.role === 'star')?.id ?? -1; if (this.ctl.m.phase !== 'penalties') this.pending = this.rec.clip(2.8); if (this.ctl.m.phase !== 'penalties') { const v = this.views.find((q) => q.p.id === this.goalStar), f = (): void => { if (v) this.anuncia(v, B.goal, 'grito', v.p.team === 0 ? 0xffb52e : 0xff4a5a, 1.6); else this.hud.banner(B.goal, this.party() ? 1100 : 2200); }; if (this.vuela && !this.cfg.fastForward) this.cola.push({ t: 0.42, f }); else f(); } if (!this.vuela && !this.cfg.reducedMotion && !this.cfg.fastForward) this.corte.destello(wx(e.x, e.y) - this.cam.x, sy(e.y, e.z ?? 0) - this.cam.y, this.franja.grano); shakeCamera(this.cam, 0.35); this.stadium.goal(); this.pfx.play('confeti', e.x + (e.x > 480 ? -40 : 40), e.y + 30, 0, { front: true, at: 0.2 }); this.pfx.play('cohete', e.x + (e.x > 480 ? -70 : 70), e.y - 20, 60, { front: true, at: 0.3 }); break;   // (the banner is short when a person is about to celebrate: it must not cover her)
        case 'throwin': this.hud.banner(B.throwin, 900); break;
        case 'goalkick': this.hud.banner(B.goalkick, 900); break;
        // the corner cuts to the box as Nintendo World Cup does: the screen goes black for an instant and comes back at the corner, with
        // everybody already in his place (the players do not walk there: core/rules.ts)
        case 'corner': this.hud.banner(B.corner, 900); this.cutFrames = 4; if (!this.cfg.fastForward) this.corte.negro(this.cfg.reducedMotion ? 0.12 : 0.34); break;
        case 'final': this.hud.banner(B.final, 1800); break;
        case 'whistle': if (e.v === 2) this.hud.banner(B.halftime, 1600); else if (e.v === 1 && this.ctl.m.phase === 'kickoff' && this.cfg.cine !== 'off') this.hud.banner(B.kickoff, 1100); break;
        case 'special': { this.stadium.gasp(); const k = KIND_INDEX[e.v ?? 0], v = this.views.find((q) => q.p.id === e.who); if (v && !(this.cfg.training && v.p.team === 1)) this.anuncia(v, T_ES.specials[k] ?? '', 'furia', POWER_COL[k], 0.95); break; }
        case 'chargehit': this.chargeBar.result(e.v ?? 0); this.suelta(e.v ?? 0); if (e.v === 2) this.pow(e.x, e.y, '¡PERFECTO!', '#ffe45c', 34); else if (e.v === 1) this.pow(e.x, e.y, '¡BIEN!', '#5ddb43', 34); break;
        case 'chargedef': this.chargeBar.result(0); this.suelta(1); break;
        // ---- the lances (core/lances.ts and core/vuelta.ts)
        case 'finta': this.view(e.who)?.rastro(0x9fe8ff, 0.14); this.pow(e.x, e.y, `¡FINTA!${cadena()}`, '#7bf0ff', 0, e.who); this.stadium.gasp(); break;
        case 'contra': this.view(e.who)?.impact(0.14); this.pow(e.x, e.y, `¡CONTRA!${cadena()}`, '#ffb52e', 0, e.who); shakeCamera(this.cam, 0.1); this.stadium.cheer(); break;
        // the whole stadium shouts it, and for a moment she is the only one who moves
        case 'ole': this.view(e.who)?.rastro(e.v === 2 ? 0xff8a2a : 0xffe45c, 0.5); this.lenta(e.v === 2 ? 0.5 : 0.34, e.v === 2 ? 0.32 : 0.42); this.pow(e.x, e.y, `¡OLÉ!${cadena()}`, '#ffe45c', e.z ?? 0, e.who, e.v === 2 ? 3 : 2); this.stadium.cheer(e.v === 2); break;
        case 'chuza': { const n = e.v ?? 2; this.pow(e.x, e.y, n === 2 ? '¡DOBLE!' : n === 3 ? '¡TRIPLE!' : '¡CHUZA!', ['#ffffff', '#ffe45c', '#ff8a2a'][Math.min(2, n - 2)], 0, e.who, n >= 4 ? 3 : 2, 'chuza'); shakeCamera(this.cam, 0.04 + 0.04 * n); if (n > 2) this.stadium.cheer(n > 3); break; }
        case 'toro': this.pow(e.x, e.y, '¡GRRR!', '#ff5a4a', 0, e.who); break;
        case 'embiste': shakeCamera(this.cam, 0.08); break;
        case 'arrolla': this.blow(e, undefined, 17); this.pow(e.x, e.y, e.v === 1 ? `¡A SU PANA!${cadena()}` : '¡PUM!', e.v === 1 ? '#ffe45c' : '#ffffff', 0, e.who); shakeCamera(this.cam, 0.14); this.stadium.gasp(); break;
        case 'choque': this.strikes.push({ a: undefined, x: Math.round(wx(e.x, e.y)), y: Math.round(sy(e.y)) - 9, R: 22 }); shakeCamera(this.cam, 0.16); this.stadium.gasp(); break;   // (its word is over the bar of the tug: LancesView)
        case 'choquetap': this.lances?.machaca(); break;
        case 'choquefin': { const w = this.view(e.who); this.strikes.push({ a: undefined, x: Math.round(wx(e.x, e.y)), y: Math.round(sy(e.y)) - 14, R: 24 }); if (!hay('super')) this.pow(e.x, e.y, `¡TOMA!${cadena()}`, w?.p.team === 0 ? '#ffe45c' : '#ff8a7a', 0, e.who, 2); shakeCamera(this.cam, 0.16); this.stadium.cheer(); break; }
        // a power: the guard, the one who sends it back with his own face on the strip, the one who stops it with his chest, and Thor in time
        case 'guardia': this.view(e.who)?.brilla(0x9fe8ff, 0.34); break;
        case 'vuelta': { const v = this.view(e.who), n = e.v ?? 1, f = this.ctl.m.flight; if (v && f) this.anuncia(v, n > 1 ? `¡DEVUELTA X${n}!` : '¡DEVUELTA!', n % 2 ? 'furia' : 'grito', POWER_COL[f.kind], 0.72); shakeCamera(this.cam, 0.2); this.stadium.cheer(true); break; }
        case 'para': this.pow(e.x, e.y, `¡LA PARÓ!${cadena()}`, '#7be3ff', 0, e.who); this.lenta(0.24, 0.45); shakeCamera(this.cam, 0.14); this.stadium.cheer(); break;
        case 'tapa': this.tapo = e.v ?? 1; this.view(e.who)?.brilla(e.v === 2 ? 0xffe45c : 0x9fe8ff, 0.5); break;
        // the power of a rival is taken away from him before it leaves: his fire goes out and the face on the strip is hers now
        case 'corte': { const v = this.view(e.who), o = this.view(e.v); if (o) this.poder.rompe(specialKind(o.p), o.sprite.x, o.sprite.y, sy(o.p.y)); if (v) { v.impact(0.16); this.anuncia(v, `¡CORTADO!${cadena()}`, 'risa', 0x2fb6ff, 0.8); } this.lenta(0.3, 0.4); this.stadium.cheer(true); break; }
        case 'doblelisto': { const v = this.view(e.who); if (v) { v.brilla(POWER_COL[specialKind(v.p)], 0.9); this.pow(e.x, e.y, '¡LISTO!', '#ffe45c', 0, e.who); } break; }
        case 'doble': { const v = this.view(e.who), o = this.view(e.v); if (v) this.anuncia(v, '¡PODER DOBLE!', 'grito', o ? POWER_COL[specialKind(o.p)] : 0xffe45c, 1.1); this.stadium.cheer(true); break; }
        case 'arrastra': this.pow(e.x, e.y, this.view(e.who)?.p.art === 'thor' ? '¡GUAU!' : '', '#ffe45c', 0, e.who); break;
        case 'celemove': if ((e.v ?? 0) >= 10) {
          // a gesture of a person who celebrates: the crowd answers, louder the first time she makes each one
          const fresh = (e.v ?? 0) >= 20;
          this.pow(e.x, e.y, fresh ? ['¡OLÉ!', '¡ESO!', '¡VAMOS!', '¡GOLAZO!'][((e.v ?? 0) - 20) % 4] : '♪', fresh ? '#ffe45c' : '#ffffff', (e.z ?? 0) + 18);
          this.stadium.cheer(fresh);
          for (let i = 0; i < (fresh ? 7 : 3); i++) this.fx.sparkle(Math.round(wx(e.x, e.y)) + (Math.random() - 0.5) * 30, Math.round(sy(e.y, e.z ?? 0)) - 12 - Math.random() * 26);
        } break;
        // an order of a person to a mate (Nintendo World Cup): she shouts it
        case 'switch': if (e.who !== undefined) this.aim.switched(e.who, e.v === 1); break;
        case 'order': this.views.find((v) => v.p.id === e.who)?.point(e.v === 0); this.pow(e.x, e.y, ['¡PÁSALA!', '¡TIRA!', '¡QUÍTASELA!'][e.v ?? 0] ?? '', '#7bf0ff', 6); break;
        case 'obey': this.pow(e.x, e.y, ['¡TOMA!', '¡VA!', '¡VOY!'][e.v ?? 0] ?? '', '#ffffff', 6); break;
        case 'airtop': this.pow(e.x, e.y, '¡ARRIBA!', '#ffe45c', (e.z ?? 0) + 22); break;
        case 'special_far': this.hud.hint(B.far); break;
        case 'save': {
          if (e.v !== 2 && this.ctl.m.phase !== 'penalties') this.hud.banner(B.save, 700); this.stadium.gasp();
          // Thor barks when he stops one
          // (at the feet of a rival he says something else: 'smother'; and a power he stops has its own word)
          const k = this.ctl.m.players.find((q) => q.id === e.who); if (k?.art === 'thor' && e.v !== 2 && !evs.some((o) => o.k === 'smother' && o.who === e.who)) this.pow(k.x, k.y, '¡GUAU!', '#ffe45c');
          this.ballView.wobble();
          break;
        }
        case 'post': case 'bar': this.stadium.palo(e.x > CENTER.x ? 1 : 0); if (this.ctl.m.phase !== 'penalties') this.hud.banner(B.post, 600); shakeCamera(this.cam, 0.1); this.stadium.gasp(); this.ballView.wobble(); break;
        case 'deflect': this.ballView.wobble(); break;
        case 'thud': shakeCamera(this.cam, 0.06); this.pfx.play('polvo', e.x, e.y); break;
        case 'combo': this.pow(e.x, e.y, '¡COMBO!', '#7be3ff'); break;
        case 'slip': this.pfx.play('chapuzon', e.x, e.y, 0, { scale: 0.7, at: 0.1 }); this.pow(e.x, e.y, '¡SPLASH!', '#7be3ff'); break;
        case 'geyser': if (e.v !== 2) this.pow(e.x, e.y, '¡AY!', '#ffb030'); shakeCamera(this.cam, 0.08); break;
        case 'boing': { const v = this.ctl.m.players.find((q) => q.id === e.who); if (v?.control === 'human') this.pow(e.x, e.y, '¡BOING!', '#ffffff'); break; }
        case 'taunt': this.pow(e.x, e.y, '¡JA JA!', '#ffffff'); break;
        case 'fury': this.hud.hint(e.v === 0 ? T_ES.hints.fury : T_ES.hints.furyRival, 3200); this.stadium.gasp(); break;
        case 'down': case 'ko': { const v = this.ctl.m.players.find((q) => q.id === e.who); if (v?.control === 'human') this.hud.hint(T_ES.hints.mash, 1300); break; }
        case 'whiff': this.view(e.who)?.tropieza(); break;
        case 'mash': { const v = this.views.find((q) => q.p.id === e.who); v?.jolt(); break; }
        case 'smother': { const k = this.ctl.m.players.find((q) => q.id === e.who); this.pow(e.x, e.y, k?.art === 'thor' ? '¡MÍA!' : '¡FUERA!', '#ffe45c'); break; }
        case 'spinkick': this.pow(e.x, e.y, '¡GIRO!', '#ffe45c', 0, e.who); shakeCamera(this.cam, 0.12); break;
        case 'starfull': if (e.v === 0) this.hud.hint(T_ES.hints.star, 1500); break;
        case 'super': { const k = KIND_INDEX[e.v ?? 0], v = this.views.find((q) => q.p.id === e.who); this.suelta(1.5); if (v && !hay('vuelta')) this.anuncia(v, T_ES.specials[k] ?? '¡SÚPER PATADA!', 'grito', POWER_COL[k], 0.95); this.stadium.gasp(); break; }
        case 'superready': { const p = this.ctl.m.players.find((q) => q.id === e.who); if (p?.control === 'human' && !hay('ole', e.who)) this.pow(e.x, e.y, '¡YA!', '#ffe45c'); break; }
        // a blow that lands: the star goes between the fist and the chest, never over the face of whoever takes it (his grimace is the joke)
        case 'hit': { const a = this.views.find((q) => q.p.id === e.who); a?.impact(0.12); this.blow(e, a, 17); if (e.v === 2 && !hay('contra') && !hay('corte')) { this.pow(e.x, e.y, '¡CODAZO!', '#ffd447', 0, e.who); shakeCamera(this.cam, 0.05); } break; }
        case 'superhit': case 'slidehit': { const F = this.ctl.m.flight; if (e.k === 'superhit' && (!F || F.dur - F.t < 0.1)) break; /* (the keeper: the explosion says it) */ this.blow(e, undefined, e.k === 'superhit' ? 13 : 17); if (hay('chuza', e.who) || hay('corte')) break; this.pow(e.x, e.y, ['¡PUM!', '¡POW!', '¡ZAS!'][Math.floor(Math.random() * 3)], '#ffffff'); break; }
        case 'steal': if (!evs.some((o) => (o.k === 'hit' && o.v === 2) || o.k === 'contra' || o.k === 'corte')) this.pow(e.x, e.y, '¡PUM!', '#ffffff'); break;
      }
    }
  }

  update(_t: number, delta: number): void {
    if (this.paused) return;
    try {
      const dt = Math.min(0.1, delta / 1000);
      const m: Match = this.ctl.m;
      if (this.boardOn) { this.ctl.resetClock(); return; }
      if (this.replay) { this.stepReplay(dt); return; }
      if (this.hitStop > 0) {
        // frozen frame: the stadium and the HUD breathe, the match does not move
        this.hitStop -= dt;
        this.hud.update(m);
        this.stopT += dt; for (const v of this.views) v.frozen(this.hitStop, this.stopT);
        // the flash, the lines, the shake and the strip go on while the players hold the blow
        this.ctl.acomoda(); this.poder.update(0, dt, this.escena(m), this.scale.width, this.scale.height); this.franja.update(dt); this.corte.update(dt, this.scale.width, this.scale.height); this.haceSitio(dt); this.applyCamera(); this.stadium.update(dt); this.ctl.suelta();
        return;
      }
      // the slow motion of a power that leaves and of one that scores
      const lento = this.lento.t > 0 ? this.lento.k : 1; if (this.lento.t > 0) this.lento.t -= dt;
      const before = m.tick;
      const evs = this.ctl.advance((delta / 1000) * lento, this.cfg.ff);
      this.stepsRun += m.tick - before;
      this.pfx.clock = this.rec.now;
      this.onEvents(evs);
      // (the first times that something comes for a person)
      { const a = this.maestro?.mira(m, evs); if (a) { this.hud.hint(a.txt, a.ms, a.bajo ? 'clase bajo' : 'clase'); if (a.lenta) this.lenta(...a.lenta); } }
      this.oido(dt);
      // everything from here on is drawn between the last two steps of the match (core/entre.ts), so it runs as smooth as the screen can
      this.ctl.acomoda();
      this.follow(dt * Math.max(1, Math.min(this.cfg.ff, 4)), this.cutFrames-- > 0);
      this.applyCamera();
      for (const v of this.views) {
        const p = v.p;
        // Thor holding the ball is driven by the person of the family (ai/keeper.ts): he wears the marker of the first one
        const thorHolds = p.role === 'gk' && p.team === 0 && m.ball.state === 'held' && m.ball.owner === p.id ? m.humans.find((h) => h.team === 0) : undefined;
        const slot = p.control === 'human' ? p.humanSlot : thorHolds ? thorHolds.slot : null;
        v.forceDir = m.phase === 'penalties' && m.pen ? (p.id === m.pen.shooter ? 6 : p.id === m.pen.keeper ? 2 : null) : null;
        v.oscuro = m.special?.shooter === p.id || m.flight?.shooter === p.id ? 0 : this.poder.oscuridad;
        v.real = dt; v.update(dt * this.ctl.pace * lento, m, slot, slot === null ? 0 : J_COLORS[slot] ?? COLORS[p.charId ?? 'sophie']);
      }
      for (const h of this.strikes) { const q = h.a?.punto(); this.stars.salta(q ? q.x + (h.a!.sprite.flipX ? -9 : 9) : h.x, q ? q.y : h.y, 2400, h.R, TONOS.oro, true, 0.2, 0.2); }
      this.strikes = [];
      // the ball waits at the tip of the boot that is about to strike it
      { const k = m.ball.owner !== null && m.ball.state === 'owned' ? this.views.find((v) => v.p.id === m.ball.owner) : undefined, c = k && k.p.state === 'kick' && !k.p.act?.done ? k.punto() : null; this.ballView.guide(c ? { x: c.x + (k!.sprite.flipX ? -5 : 5), y: c.y } : null);
        // the dribble goes to the beat of his steps
        const u = k?.zancada ?? null, sp = k ? Math.hypot(k.p.vx, k.p.vy) : 0; this.ballView.toque = k && u !== null && sp > 30 ? { u, ux: k.p.vx / sp, uy: k.p.vy / sp, A: Math.min(6, sp / 20) } : null; }
      // or it is in the hands of the keeper, or over the head of whoever takes a throw-in
      { const held = m.ball.state === 'held' || (m.phase === 'restart' && m.restart?.kind === 'throwin'), id = m.ball.state === 'held' ? m.ball.owner : m.restart?.taker, h = held ? this.views.find((v) => v.p.id === id) : undefined; this.ballView.manos = h ? h.manos(m) : null; }
      this.stadium.mira(m.ball, dt * lento); this.stadium.update(dt);
      this.weather.update(dt, this.scale.width, this.scale.height, this.cam.x - this.lastCam.x, this.cam.y - this.lastCam.y); this.lastCam = { x: this.cam.x, y: this.cam.y };
      this.ballView.update(m.flight ? m.flight.kind : null, m.t, m.special ? Math.min(1, m.special.t / m.special.dur) : null, dt * lento, m.special?.kind ?? null);
      this.llegada(m); this.poder.update(dt * lento, dt, this.escena(m), this.scale.width, this.scale.height); this.franja.update(dt); this.corte.update(dt, this.scale.width, this.scale.height); this.haceSitio(dt);
      for (let i = this.cola.length - 1; i >= 0; i--) if ((this.cola[i].t -= dt) <= 0) this.cola.splice(i, 1)[0].f();
      this.haz.update(this.time.now / 1000);
      this.chargeBar.update(m, dt, this.time.now / 1000, this.franja.tapa ? this.cameras.main.scrollY + this.franja.tapa : null);
      this.pfx.update(m, dt * lento);
      if (m.phase === 'play') this.rec.record(m, dt);
      // a person celebrates her goal: the "seguir" button comes up after a moment, with the hint of what her buttons do the first times
      const party = this.party();
      if (party !== this.wasParty) {
        this.wasParty = party; this.hud.goOn(false);
        if (party && this.partyHints < 3) { this.partyHints++; this.hud.hint(window.matchMedia?.('(pointer: coarse)').matches ? '¡CELEBRA! TIRO · PASE · SALTO · ESPECIAL' : '¡CELEBRA! J SALTA · K SALUDA · I POSA · U VOLTERETA', 2600, 'low'); }
      }
      if (party && m.phaseT >= T.goalSkip) this.hud.goOn(true, () => { this.ctl.m.data.skipGoal = true; });
      if (this.prevPhase === 'goal' && m.phase !== 'goal') {
        const clip = this.pending; this.pending = null;
        const show = m.phase !== 'over' && this.cfg.cine !== 'off' && !this.cfg.fastForward && !this.training;
        const again = show && this.cfg.replay !== false && !!clip && clip.length > 20;
        // Nintendo World Cup: the picture cuts to the scoreboard in the stand, with the scorer jumping in front of it; the match waits
        if (show && m.lastGoal) this.board(() => { if (again) this.startReplay(clip!); });
        else if (again) this.startReplay(clip!);
      }
      this.prevPhase = m.phase;
      this.aim.update(m, this.time.now / 1000); this.lances?.update(m, this.views, this.time.now / 1000, dt * lento, this.inset);
      const tac = services.touch; if (tac?.puesta) for (const h of m.humans) { const q = poder(m, h); tac.luces(h.slot, q.u, q.ya, llama(m, h)); }
      if (this.training && this.trainPanel) {
        const v = this.training.update(m); this.trainPanel.update(v);
        if (v.justDone) { this.hud.banner(v.allDone ? '¡Entrenamiento completo!' : '¡Reto superado!', 1400); services.audio?.play('starfull'); }
        if (v.justDone && v.allDone) services.app?.trainingDone();
      }
      // (in the penalties the ball leaves after the last two steps of the run: the blow sounds and holds then)
      if (this.penCine?.update(m, this.time.now / 1000, dt, this.views)) { services.audio?.play('kickhard'); services.audio?.play('whoosh'); if (!this.cfg.reducedMotion && !this.cfg.fastForward) { this.hitStop = 0.09; this.stopT = 0; } }
      if (this.ceremony) { this.ceremonyT -= dt; if (this.ceremonyT <= 0) { this.ceremonyT = 2.4; this.stadium.goal(); } }
      this.fx.update(dt * lento); this.stars.update(dt * lento);
      this.hud.update(m);
      if (m.phase === 'over') this.overT += dt;
      if (m.phase === 'over' && !this.resultShown && this.overT > 1.2) {
        this.resultShown = true;
        services.app?.finish(m);
      }
      this.lastTick = m.tick;
    } catch (e) { console.error('update failed', e); }
    finally { this.ctl.suelta(); }
  }

  /** Everybody who is playing with his sheet and the clothes he wears, for the picture of the end (ui/final.ts). */
  reparto(): { p: Player; a: Actor }[] { return this.views.map((w) => ({ p: w.p, a: { id: w.sprite.texture.key, img: w.sheet(), meta: w.meta } })); }
  private boardOn = false; private goalStar = -1; /** The power that did the last goal. */ private golDe: SpecialKind | null = null;
  /** The scoreboard after a goal (ui/marcador.ts). */
  private board(then: () => void): void {
    const m = this.ctl.m, g = m.lastGoal!, k = kingdomOf(this.cfg.rival as Kingdom['species']), v = this.views.find((o) => o.p.id === this.goalStar) ?? this.views.find((o) => o.p.team === g.team && o.p.role !== 'gk');
    // whoever scored, with the clothes he wears, and two mates who run after him
    const actor = (w: NesPlayer): Actor => ({ id: w.sprite.texture.key, img: w.sheet(), meta: w.meta }), mates = this.views.filter((o) => o !== v && o.p.team === g.team && o.p.role !== 'gk').slice(0, 2).map(actor);
    this.boardOn = true;
    showBoard({ home: T_ES.teams.family, away: T_ES.teams[this.cfg.rival] ?? '', score: [m.score[0], m.score[1]], team: g.team, kingdom: k.id, quien: g.scorer === null ? '' : this.scorerName(g.scorer), cuando: `${m.half === 1 ? '1T' : '2T'} ${mmss(m.halfLength - m.clock)}`,
      poder: this.golDe ? T_ES.specials[this.golDe] : undefined, hero: v && actor(v), mates, suave: !!this.cfg.reducedMotion }, () => { this.boardOn = false; this.ctl.resetClock(); then(); });
  }

  /** What the band hears: a few times a second, how hot the match is and whether time is running out. */
  private oidoT = 0;
  private oido(dt: number): void {
    this.oidoT -= dt; if (this.oidoT > 0) return; this.oidoT = 0.2; const m = this.ctl.m, a = services.audio; if (!a) return;
    if (m.phase === 'penalties') a.music('penales'); a.calor(calorDe(m)); a.prisa(prisaDe(m) && !this.training);
  }

  private startReplay(clip: Snap[]): void {
    this.replay = new ReplayPlayer(clip, 0.5, 0.7, this.scale.width, this.scale.height); this.replaySkip = false;
    this.hud.cinema(true); this.replayUi.show(true); services.audio?.play('whoosh'); services.audio?.velo(true);
    this.pfx.replayStart(clip[0].rt); this.poder.clear(); this.lances?.clear(); this.aim.clear(); services.touch?.mira(true); this.franja.quita(); this.sube = 0; this.cola = []; this.lento.t = 0; this.repite = { kind: null, X: 0, Y: 0, Z: 0, dir: 1 };
  }

  /** One frame of the replay: the match waits, the recorded players and ball are drawn at half speed. */
  private stepReplay(dt: number): void {
    const rp = this.replay!, W = this.scale.width, H = this.scale.height;
    const f = rp.step(dt, W, H);
    this.cameras.main.setScroll(Math.round(rp.camX), Math.round(rp.camY)); setView(Math.round(rp.camX) + W / 2, Math.round(rp.camY) + H / 2, H); this.stadium.mira(f.ball, dt * rp.speed); this.stadium.update(dt);
    this.views.forEach((v, i) => { v.p = f.ps[i]; v.update(dt * rp.speed, null, null, 0); });
    this.ballView.setBall(f.ball); const sv = f.sp ? this.views.find((v) => v.p.id === f.sp!.id) : undefined, sk = sv ? specialKind(sv.p) : null;
    this.ballView.update(f.kind, f.rt, f.sp?.u ?? null, dt * rp.speed, sk);
    this.pfx.replayStep(f.rt, dt * rp.speed);
    // the show of a power again, from its loading to its end
    const R = this.repite, b = f.ball;
    if (f.kind && !R.kind) { services.audio?.play('supershot', 0.8); services.audio?.play(`sale_${f.kind}`, 0.75); }
    if (!f.kind && R.kind) services.audio?.play('boom', 0.85);
    if (f.kind && !R.kind) this.poder.sale(f.kind, wx(b.x, b.y), sy(b.y, b.z + 4), sy(b.y), R.dir, 1);
    if (!f.kind && R.kind) this.poder.llega(R.kind, wx(R.X, R.Y), sy(R.Y, 12), sy(R.Y), 1.2);
    if (sv) R.dir = sv.p.team === 0 ? 1 : -1; if (f.kind) Object.assign(R, { X: b.x, Y: b.y, Z: b.z }); R.kind = f.kind;
    this.poder.update(dt * rp.speed, dt, { carga: f.sp && sv && sk ? { kind: sk, x: sv.sprite.x, y: sv.sprite.y, g: sy(sv.p.y), wy: sv.p.y, u: f.sp.u, alto: sv.alto } : null, vuelo: f.kind ? { kind: f.kind, X: b.x, Y: b.y, Z: b.z, u: 0.5 } : null }, W, H);
    this.replayUi.draw(W, H, rp.t);
    if (rp.done || this.replaySkip) this.endReplay();
  }

  private repite: { kind: SpecialKind | null; X: number; Y: number; Z: number; dir: 1 | -1 } = { kind: null, X: 0, Y: 0, Z: 0, dir: 1 };
  private endReplay(): void {
    const m = this.ctl.m;
    this.replay = null; this.replaySkip = false; this.pfx.replayEnd(); this.poder.clear(); this.vuela = null; services.touch?.mira(false);
    this.views.forEach((v, i) => { v.p = m.players[i]; });
    this.ballView.setBall(m.ball); this.ballView.update(null, m.t);
    this.replayUi.show(false); this.hud.cinema(false); this.ctl.resetClock();
    this.follow(0, true); this.applyCamera();
    services.audio?.play('whoosh'); services.audio?.velo(false);
  }

  /** The words of a hit, Nekketsu style: big pixel letters that jump out of the player. They are always of a whole size (small, too big, theirs) and
   *  they go as they came, never pale. They go over the stars of the blows, that are at 2500: half a word says nothing. */
  private pows: Phaser.GameObjects.Image[] = [];
  /** The ones that shout (a blow, a great moment) are twice as big as the ones that are said. */
  private static DICE = /GUAU|LISTO|GRRR|PÁSALA|TIRA|QUÍTASELA|TOMA|VA!|VOY|ARRIBA|JA JA|MÍA|FUERA|YA!|AY!|ATENTOS|♪/;
  private view(id: number | undefined): NesPlayer | undefined { return id === undefined ? undefined : this.views.find((q) => q.p.id === id); }
  /** `serie`: words that come one after the other (doble, triple, chuza): each one takes the place of the last. */
  private pow(x: number, y: number, word: string, color: string, z = 0, who?: number, k: 1 | 2 | 3 = MatchScene.DICE.test(word) ? 1 : 2, serie = ''): void {
    if (!word) return;
    const c = parseInt(color.slice(1), 16), de = (n: number): string => { const q = `pow_${n}_${color}_${word}`; if (!this.textures.exists(q)) this.textures.addCanvas(q, letrero(word, { k: n as 1, bandas: c === 0xffffff ? [0xffffff, 0xffffff, 0xd8e4ff] : [0xffffff, c, c], tinta: 2, sombra: n, inclina: 0.16 })); return q; }, key = de(k);
    const t = (serie ? this.pows.find((o) => o.visible && o.name === serie) : undefined) ?? this.pows.find((o) => !o.visible) ?? (this.pows.length < 6 ? this.pows[this.pows.push(this.add.image(0, 0, key).setOrigin(0.5, 1).setDepth(2600)) - 1] : this.pows[0]);
    this.tweens.killTweensOf(t);
    t.setTexture(key).setName(serie).setVisible(true).setPosition(Math.round(wx(x, y)), 0);
    // over the head of whoever it is about, so that it never covers him (and he may still be going up)
    const v = who === undefined ? this.views.find((q) => Math.abs(q.p.x - x) < 3 && Math.abs(q.p.y - y) < 3) : this.views.find((q) => q.p.id === who), sube = v && v.p.state === 'jump' && v.p.vz > 0 ? Math.round((v.p.vz * v.p.vz) / (2 * T.jumpG) * PZ) : 0;
    t.y = Math.min(Math.round(sy(y, z) - 34), v ? Math.round(v.top) - 2 - sube : 9999);
    // all of it inside the picture: where there is no room over his head, it goes under his feet
    { const w = this.cameras.main.worldView, m = t.width / 2 + 4, baja = Math.round(sy(v?.p.y ?? y)) + t.height + 20; t.x = Math.round(Math.max(w.x + m, Math.min(w.right - m, t.x)));
      // (nor under the clock and the minimap, that on a phone are at the top, nor under the strip of a power)
      const r = this.hud.techo(this.scale.width), f = this.franja.borde(t.x - m - w.x, t.x + m - w.x), alta = w.y + t.height + Math.max(r && t.x + m > w.x + r.x0 && t.x - m < w.x + r.x1 ? r.y + 12 : 24, f ? f + 18 : 0); if (t.y < alta) t.y = v && alta > v.top - sube + 2 && baja < w.bottom - this.inset - 6 ? Math.max(alta, baja) : alta; }
    // the last word is the one that counts: whatever it lands on goes away
    for (const o of this.pows) if (o !== t && o.visible && Math.abs(o.x - t.x) < (o.width + t.width) / 2 - 6 && o.y - o.height < t.y - 6 && t.y - t.height < o.y - 6) { this.tweens.killTweensOf(o); o.setVisible(false); }
    // it bursts bigger than it is and settles
    const caben = k > 1 && (t.width * (k + 1)) / k < this.cameras.main.worldView.width - 8, pasos = k === 1 ? [key] : [de(k - 1), caben ? de(k + 1) : key, key], viste = (q: string): void => { if (t.texture.key !== q) t.setTexture(q); }; viste(pasos[0]);
    this.tweens.add({ targets: t, y: t.y - 10, duration: 170, ease: 'Back.Out', easeParams: [3.2], onUpdate: (w: Phaser.Tweens.Tween) => viste(pasos[w.progress < 0.2 ? 0 : w.progress < 0.6 ? Math.min(1, pasos.length - 1) : pasos.length - 1]),
      onComplete: () => { viste(key); this.tweens.add({ targets: t, y: t.y - 6, duration: 70, delay: k === 1 ? 540 : k === 2 ? 460 : 740, onStart: () => viste(pasos[0]), onComplete: () => t.setVisible(false) }); } });
  }

  /** The strip with the giant face of `v` and a word. */
  private anuncia(v: NesPlayer, titulo: string, gesto: 'furia' | 'grito' | 'risa', col: number, dur: number): void {
    if (this.cfg.fastForward) return;
    this.quien = v; this.franja.pie = this.inset; this.franja.tactil = !!window.matchMedia?.('(pointer: coarse)').matches;
    this.franja.sale({ hoja: v.sheet(), meta: v.meta, clave: v.sprite.texture.key, gesto, titulo: titulo.toUpperCase(), sub: v.p.name.toUpperCase(), col, dir: v.p.team === 0 ? 1 : -1, dur, cabeza: v.top - this.cam.y, pies: v.sprite.y - this.cam.y, sitio: this.cam.y - BOUNDS.y0 });
    // (the small words that it lands on go away: it is the one that counts)
    const w = this.cameras.main.worldView; for (const o of this.pows) if (o.visible && o.y - o.height / 2 - w.y < this.franja.borde(o.x - o.width / 2 - w.x, o.x + o.width / 2 - w.x)) { this.tweens.killTweensOf(o); o.setVisible(false); }
  }
  /** Whose face is on the strip: while it is at the top the camera goes up what it takes for his head to be under it. */
  private quien: NesPlayer | null = null;
  private haceSitio(dt: number): void {
    const v = this.quien, y = this.franja.tapa, want = y && v ? Math.max(0, Math.min(SUBE, this.cam.y - BOUNDS.y0, y + 4 - (v.top - this.cam.y))) : 0;
    this.sube += (want - this.sube) * Math.min(1, dt * (want > this.sube ? 14 : 6)); if (Math.abs(want - this.sube) < 0.4) this.sube = want;
  }
  /** Slow motion for `t` s of the clock on the wall, at `k` of the speed (never cuts short a longer one). */
  private lenta(t: number, k: number): void { if (!this.cfg.reducedMotion && !this.cfg.fastForward && this.cfg.ff === 1 && t > this.lento.t) this.lento = { t, k }; }
  /** The power of the mate that goes with a power in flight (el poder doble). */
  private conQuien(f: Match['flight']): SpecialKind | undefined { const q = f?.con === undefined ? undefined : this.view(f.con); return q ? specialKind(q.p) : undefined; }
  /** A power has just left the boot (`fuerza`: how well it was let go). */
  private suelta(fuerza: number): void {
    const f = this.ctl.m.flight; if (!f) return;
    const z = f.z0 ?? 0;
    { const dx = wx(f.x1, f.y1) - wx(f.x0, f.y0), dy = sy(f.y1) - sy(f.y0), n = Math.hypot(dx, dy) || 1; this.ballView.rumbo = { x: dx / n, y: dy / n }; }
    this.poder.sale(f.kind, wx(f.x0, f.y0), sy(f.y0, z + 6), sy(f.y0), f.x1 >= f.x0 ? 1 : -1, fuerza);
    this.lenta(f.con !== undefined ? 0.45 : 0.3, 0.4); this.tapo = 0;
  }
  /** The power that was flying has got there. */
  private llegada(m: Match): void {
    const w = this.vuela; this.vuela = m.flight;
    // (one that somebody sends back or stops with his chest has its own show)
    if (!w || w === m.flight || w.t < (w.fin ?? 1) * w.dur - 0.04 || (m.flight && (m.flight.n ?? 0) > (w.n ?? 0))) return;
    // whoever stops it is seen with the ball, and what blows up does so behind him
    const goal = w.outcome === 'goal', u = goal ? 1 : w.fin ?? 1, X = w.x0 + (w.x1 - w.x0) * u, Y = w.y0 + (w.y1 - w.y0) * u, k = goal ? undefined : this.views.find((q) => q.p.role === 'gk' && q.p.team !== w.team);
    this.poder.llega(w.kind, wx(X, Y), sy(Y, 12), sy(Y), goal ? 1.25 : 0.95, k?.p.y, this.conQuien(w));
    if (goal) this.lenta(0.32, 0.42);
    // whoever stopped it is the hero, and a person who helped him in time has her word
    if (w.outcome === 'save' && k) { this.pow(k.p.x, k.p.y, this.tapo ? '¡TAPADÓN!' : '¡PARADÓN!', this.tapo ? '#ffe45c' : '#7be3ff', 0, k.p.id, this.tapo === 2 ? 3 : 2); if (this.tapo) { this.lenta(0.34, 0.4); this.stadium.cheer(true); } }
    this.tapo = 0;
  }
  /** What the show of the powers has to draw this frame. */
  private escena(m: Match): Escena {
    const sp = m.special, v = sp ? this.views.find((q) => q.p.id === sp.shooter) : undefined, f = m.flight, b = m.ball;
    return { carga: sp && v ? { kind: sp.kind, x: v.sprite.x, y: v.sprite.y, g: sy(v.p.y), wy: v.p.y, u: Math.min(1, sp.t / sp.dur), alto: v.alto } : null, vuelo: f ? { kind: f.kind, X: b.x, Y: b.y, Z: b.z, u: Math.min(1, f.t / f.dur), fin: { x: f.x1, y: f.y1 }, con: this.conQuien(f) } : null };
  }

  /** The star of a blow, on the pitch where it lands: at the fist (or the boot) of `a` when his sheet says where that is, else at the body of the one who takes it. */
  private blow(e: MatchEvent, a: NesPlayer | undefined, R: number): void {
    this.strikes.push({ a, x: Math.round(wx(e.x, e.y)), y: Math.round(sy(e.y, e.z ?? 0)) - 16, R });
  }
  private strikes: { a: NesPlayer | undefined; x: number; y: number; R: number }[] = [];
  /** A short freeze on the hardest moments: a power shot, a goal, a post, a bump. */
  private hitStopFor(e: MatchEvent): void {
    const m = this.ctl.m, v = e.v ?? 0;
    let t = 0;
    if (e.k === 'kick' && v > 500 && m.phase === 'play') t = 0.07;
    else if (e.k === 'goal' && m.phase !== 'penalties') t = 0.12;
    else if ((e.k === 'post' || e.k === 'bar') && v > 300 && m.phase === 'play') t = 0.06;
    else if (e.k === 'bump') t = 0.06;
    else if (e.k === 'super') t = 0.17;
    else if (e.k === 'chargehit' || e.k === 'chargedef') t = e.k === 'chargehit' && v === 2 ? 0.2 : 0.15;
    else if (e.k === 'hit') t = v === 2 ? 0.17 : 0.15;   // the blow of Nekketsu: the fist out and the shout, held long enough to be seen
    else if (e.k === 'slidehit') t = 0.12;
    else if (e.k === 'superhit') t = 0.08;
    else if (e.k === 'spinkick') t = 0.09;
    else if (e.k === 'save' && m.phase === 'play') t = v === 2 ? 0.12 : 0.05;
    else t = ({ contra: 0.17, corte: 0.2, vuelta: 0.2, para: 0.12, ole: v === 2 ? 0.12 : 0.08, chuza: 0.05 + 0.02 * Math.min(4, v), arrolla: 0.13, choque: 0.16, choquefin: 0.19, tapa: v === 2 ? 0.14 : 0.08 } as Record<string, number>)[e.k] ?? 0;
    if (t > this.hitStop) { this.hitStop = t; this.stopT = 0; }
  }

  /** Level 5 gives the family special a golden trail. */
  private goldTrail(id: number | undefined): boolean {
    const p = this.ctl.m.players.find((q) => q.id === id);
    return !!p && p.team === 0 && !!p.charId && (this.cfg.levels?.[p.charId] ?? 1) >= 5;
  }

  private scorerName(id: number | undefined): string {
    const p = this.ctl.m.players.find((q) => q.id === id);
    return p ? p.name : this.ctl.m.lastGoal?.team === 1 ? 'DRAGON' : 'GOL';
  }


  setPaused(on: boolean): void { this.paused = on; if (on) this.corte?.quita(); else this.ctl?.resetClock(); }
  get steps(): number { return this.stepsRun; }
  get match(): Match { return this.ctl.m; }
  get ticks(): number { return this.lastTick; }
}
