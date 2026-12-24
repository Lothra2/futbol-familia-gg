import { createMatch, drainEvents, step, type HumanSeat } from '../core/match';
import { setHumanInput } from '../core/control';
import { launchSpecial } from '../core/specials';
import { attackDir } from '../core/field';
import { StepClock } from '../core/step';
import { Entre } from '../core/entre';
import { T } from '../core/tuning';
import { botFrame, newBot, type BotKind } from '../core/ai/testbots';
import type { InputRouter } from '../input/router';
import type { CharId, MatchEvent } from '../core/types';
import type { ControlMode, DifficultyId, Match, Strategy, Weather } from '../core/state';
import type { FormationId } from '../core/field';
import { DEFAULT_SQUAD, FIELD_CHARS, lineup, squadSeats, type FieldChar, type TeamKind } from '../core/teams';

/** The speeds of the match against real time. Nekketsu is the 80 % measured on Nintendo World Cup: there the pitch scrolls 1.5 to 2 px a
 *  frame behind a runner (90 to 120 px/s with players 32 px tall), and here a player runs 100 px/s and sprints 135, so 0.8 gives 80 to 108.
 *  Calm is slower still, for the little ones; fast is for whoever wants more. */
export const SPEEDS = { calma: 0.7, nekketsu: 0.8, turbo: 0.95 } as const;

export interface MatchConfig {
  players: 1 | 2;
  controls: ControlMode[];
  chars: CharId[];
  /** The five family field players in slot order: the formation puts slot 1 and 2 at the back and the last at the front. */
  squad: FieldChar[];
  /** The Waiting Room (Nintendo World Cup): formation of the family, strategy of its AI mates and the weather. */
  formation?: FormationId; strategy?: Strategy; weather?: Weather;
  difficulty: DifficultyId;
  half: 60 | 90 | 120 | number;
  seed: number;
  rival: TeamKind;
  autoplay: BotKind | null;
  ff: number;
  cine: 'full' | 'short' | 'off';
  mirror: boolean;
  /** A Cup match: no draws (golden goal, then penalties) and the result moves the Cup forward. */
  cup?: boolean; knockout?: boolean; training?: boolean;
  /** What the practice with Thor works on: everything in order, only free kicks or only penalties (it repeats until the person leaves). */
  drill?: 'todo' | 'penal';
  /** The date of the Cup (0 to 3), see tuning.ts ARC. */
  arc?: number;
  /** Two players against each other: player 2 plays the rival team. */
  versus?: boolean;
  /** From the settings: no freeze frames. */
  reducedMotion?: boolean;
  /** From the settings: the voice of the match. */
  narrator?: boolean; narratorVolume?: number; replay?: boolean;
  /** The traps of the pitch of each kingdom (core/hazards.ts). On unless the person turns them off in the settings. */
  traps?: boolean;
  /** The captain of Nekketsu: every person keeps the player she started with (`chars`) and orders her mates about. */
  captain?: boolean;
  /** The rivals in the kit of their kingdom (view/outfit.ts). On unless it is false. */
  uniform?: boolean;
  /** How fast the match runs against real time (`SPEEDS`). Without it, `T.pace`. */
  speed?: keyof typeof SPEEDS;
  /** The first times that something happens the match slows down and says what to do (view/maestro.ts). */
  clases?: boolean;
  /** Tests: fast forward runs without freezes. */
  fastForward?: boolean;
  /** From the save: the outfit and the level of each family character (the outfit is a different atlas, the level opens the golden celebration and trail). */
  outfits?: Partial<Record<CharId, string>>; levels?: Partial<Record<CharId, number>>;
  /** Tests only: who throws a special as soon as the match is live (a character id, or a species for the rivals). */
  forceSpecial?: string;
  /** Stadium look: which one, the hour of the day, the quality of the crowd and (tests) a frame rate that fakes slow frames. */
  stadium?: 'volcan' | 'bosque' | 'arrecife' | 'nubes'; time?: 'day' | 'sunset' | 'night'; crowd?: 'auto' | 'high' | 'low'; fpsCap?: number;
}
/** How each kingdom lines up: the Dragoncitos throw people forward, the Tiburoncitos keep two up front for the counter, the Búhos pass in the middle. */
export const RIVAL_FORM: Record<string, FormationId> = { dragon: '1-2-2', tiburon: '2-1-2', buho: '2-2-1', mapache: '2-1-2', family: '2-1-2' };
export const defaultConfig = (): MatchConfig => ({
  players: 1, controls: ['full', 'full'], chars: ['sophie', 'alana'], squad: [...DEFAULT_SQUAD], difficulty: 'normales', half: 90, seed: (Date.now() & 0xffff) + 1,
  rival: 'dragon', autoplay: null, ff: 1, cine: 'off', mirror: false, clases: true,
});

/** The squad as it will be used: the five field characters in slot order (6 contra 6, everybody plays). A list of four (old saves) keeps its order
 *  and the fifth goes last, a list with repeats or strangers falls back to the default one. */
export const cleanSquad = (s: readonly string[] | undefined): FieldChar[] => {
  const raw = (s ?? []).filter((c): c is FieldChar => (FIELD_CHARS as readonly string[]).includes(c)), u = [...new Set(raw)];
  return u.length === raw.length && (u.length === 4 || u.length === 5) ? lineup(u) : [...DEFAULT_SQUAD];
};

/** Owns one match: builds it from the menu choices, feeds it the human input (or a test bot) at the fixed step and hands back the events. */
export class MatchController {
  readonly m: Match;
  private clock = new StepClock();
  private entre = new Entre();
  private bots: ReturnType<typeof newBot>[] = [];

  constructor(readonly cfg: MatchConfig, private router: InputRouter | null) {
    const humans: HumanSeat[] = [];
    const squad = cleanSquad(cfg.squad), seats = squadSeats(squad);
    for (let i = 0; i < cfg.players; i++) {
      if (cfg.versus && i === 1) { humans.push({ team: 1, slot: 3, humanSlot: 1, controls: cfg.controls[1] ?? 'full', fixed: !!cfg.captain }); continue; }
      // the wanted character if it plays, else the first of the squad not taken yet (Sophie and Alana first)
      const wanted = cfg.chars[i] ?? (i === 0 ? 'sophie' : 'alana');
      const free = (['sophie', 'alana', 'juandi', 'mama', 'papa'] as FieldChar[]).filter((c) => squad.includes(c) && !humans.some((h) => h.slot === seats[c]));
      const c = (squad as string[]).includes(wanted) && !humans.some((h) => h.slot === seats[wanted as FieldChar]) ? (wanted as FieldChar) : free[0];
      humans.push({ team: 0, slot: seats[c]!, humanSlot: i, controls: cfg.controls[i] ?? 'full', fixed: !!cfg.captain });
    }
    this.m = createMatch({ seed: cfg.seed, halfLength: cfg.half, humans, squad, formation: [cfg.formation ?? '2-1-2', RIVAL_FORM[cfg.rival as string] ?? '2-1-2'], strategy: cfg.strategy, weather: cfg.weather, ai: 'brain', difficulty: cfg.difficulty, away: cfg.rival, cine: cfg.cine, knockout: cfg.knockout, training: cfg.training, arc: cfg.arc, world: cfg.traps === false ? undefined : cfg.stadium ?? 'volcan' });
    if (cfg.autoplay) this.bots = humans.map(() => newBot(cfg.autoplay!));
    if (cfg.forceSpecial) this.force(cfg.forceSpecial);
  }

  /** Test hook: puts the chosen player in front of the rival goal with the ball and a full bar, and launches the special. */
  private force(who: string): void {
    const m = this.m;
    const p = m.players.find((q) => q.charId === who || q.species === who && q.role !== 'gk');
    if (!p) return;
    m.restart = null; m.phase = 'play'; m.phaseT = 0; m.events = [];
    const dir = attackDir(p.team), b = m.ball;
    if (p.role === 'gk') { p.x = 14; p.y = 80; b.state = 'held'; b.owner = p.id; p.state = 'hold'; }
    else { p.x = p.team === 0 ? 640 : 320; p.y = 80; b.state = 'owned'; b.owner = p.id; b.x = p.x + dir * 8; b.y = p.y; }
    m.bar[p.team] = 100;
    launchSpecial(m, p);
  }

  /** Runs the steps that `seconds` of real time are worth. Returns the events of those steps, in order. */
  /** The match runs a little slower than real time, like Nintendo World Cup (tests that fast forward keep real time). */
  get pace(): number { return this.cfg.ff > 1 || this.cfg.fastForward ? 1 : this.cfg.speed ? SPEEDS[this.cfg.speed] : T.pace; }

  advance(seconds: number, ff = 1): MatchEvent[] {
    const out: MatchEvent[] = [];
    const n = this.clock.steps(seconds * this.pace, ff);
    for (let i = 0; i < n && this.m.phase !== 'over'; i++) {
      for (const h of this.m.humans) {
        const f = this.bots.length ? botFrame(this.m, h, this.bots[h.slot]) : this.router ? this.router.frame(h.slot) : null;
        setHumanInput(this.m, h.slot, f);
      }
      this.entre.guarda(this.m); step(this.m);
      this.router?.endStep();
      for (const e of drainEvents(this.m)) out.push(e);
    }
    return out;
  }
  resetClock(): void { this.clock.reset(); }
  /** Everybody goes where the picture has to show him, between the last two steps (`suelta` puts them back). Tests that fast forward see the steps as they are. */
  acomoda(): void { if (this.cfg.ff <= 1 && !this.cfg.fastForward) this.entre.pon(this.m, this.clock.fase); }
  suelta(): void { this.entre.quita(this.m); }
}
