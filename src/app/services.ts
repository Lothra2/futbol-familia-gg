import type { InputRouter } from '../input/router';
import type { MatchEvent } from '../core/types';

/** Everything the game asks of the sound system. Implemented in src/audio, replaced by a silent stub when audio is unavailable. */
export interface AudioApi {
  onFx(e: MatchEvent): void;
  unlock(): void;
  setVolumes(music: number, sfx: number, muted: boolean, crowd?: number): void;
  /** The stands: a murmur while a match is on (`crowd(true)`), swelling with the action. */
  crowd(on: boolean): void;
  swell(level: number, secs: number): void;
  /** Plays one effect or jingle by name. */
  play(name: string, rate?: number): void;
  music(name: string | null): void;
  /** How hot the match is, 0..1 (audio/calor.ts): the band plays to it. */
  calor(x: number): void;
  /** Seconds since the piece that is playing began (the scenes are drawn on this clock), or null when there is no sound. */
  reloj?(): number | null;
  /** Cuts that piece short and goes back to the tune. */
  calla?(): void;
  /** The last seconds: the tune runs, half a tone up. */
  prisa(on: boolean): void;
  /** The music from behind a door while a replay is on. */
  velo(on: boolean): void;
  /** The stands shout: gol, uy, oh, ay, ole. */
  grada(k: string, v?: number, rate?: number): void;
  ui(name: string): void;
  pause(on: boolean): void;
}
export interface AppApi { again(): void; menu(): void; finish(m: import('../core/state').Match): void; trainingDone(): void; /** The look of the touch buttons: the name of the one in use, and the next one (saved). */ touchLook(): string; cycleTouchLook(): string; coach(sc: import('../view/scenes/MatchScene').MatchScene): void; /** Who explains the first times (null: nobody, or it is a test). */ maestro?(): import('../view/maestro').Maestro | null }
export interface Services { router: InputRouter | null; audio: AudioApi | null; app: AppApi | null; /** The pad (or the phone) shakes with what happens. */ vibra: import('../input/vibra').Vibra | null; /** The buttons of the screen. */ touch: import('../input/touch').TouchUI | null; /** The outfit each one of the family wears (picked in the Vitrina). */ ropa: ((id: string) => string) | null }
/** Shared singletons wired in main.ts. Scenes read them, nothing here talks to the network. */
export const services: Services = { router: null, audio: null, app: null, vibra: null, touch: null, ropa: null };
