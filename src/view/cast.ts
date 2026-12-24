import type Phaser from 'phaser';
import { asset } from '../asset';
import type { AnimMeta } from './anim';

/** The two casts of the game. `nuevos`: the big headed square kids of Nekketsu, drawn in code (tools/nekketsu, public/assets/nk). `clasicos`:
 *  the ones from before (tools/nes, public/assets/nes). The person picks in the settings, and only the one in use is loaded. */
export type Cast = 'nuevos' | 'clasicos';
const DIR: Record<Cast, string> = { nuevos: 'nk', clasicos: 'nes' };
/** Everybody who has a sheet: the family, Thor, and the keeper and five kids of each kingdom. */
export const PEOPLE = ['sophie', 'alana', 'papa', 'mama', 'juandi', 'thor', ...['dragon', 'tiburon', 'buho', 'mapache'].flatMap((k) => [`riv_${k}_gk`, ...[1, 2, 3, 4, 5].map((i) => `riv_${k}_${i}`)])];

/** A sheet: the size of a cell, where the feet are in it, how many cells a row has and the animations (`<name>_<direction>`). The new ones
 *  (`estilo` nk) only draw the right side, and the front and the back when they are worth it; `alto` is how tall he is over his feet. */
export interface CastMeta { estilo?: 'nk'; alto?: number;
  /** Where each strike lands: the pose of the contact and the point of the cell (his foot, his fist, his forehead) when he looks to the right. */
  pega?: Record<string, [pose: number, x: number, y: number]>;
  /** Where a keeper has the ball in each pose of the animations that hold it: px from his feet when he looks to the right, and whether it is behind him. */
  balon?: Record<string, [x: number, y: number, atras: 0 | 1][]>;
  cell: [number, number]; pivot: [number, number]; cols: number; mirror: Record<string, string>; anims: Record<string, AnimMeta> }

let cast: Cast = 'nuevos';
export const getCast = (): Cast => cast;
export const setCast = (c: Cast): void => { cast = c; };
export const castKey = (id: string, c: Cast = cast): string => `${DIR[c]}_${id}`;
export const castUrl = (id: string): string => asset(`assets/${DIR[cast]}/${id}.png`);
export const castMeta = (game: Phaser.Game, id: string): CastMeta | undefined => game.cache.json.get(`${castKey(id)}_meta`) as CastMeta | undefined;

/** Queues the sheets of the cast in use in the loader of a scene. The size of the cell is in each JSON: the picture goes in once it is there. */
export function queueCast(scene: Phaser.Scene): void {
  const d = DIR[cast];
  for (const id of PEOPLE) {
    const k = castKey(id);
    if (scene.textures.exists(k)) continue;
    scene.load.once(`filecomplete-json-${k}_meta`, (_key: string, _type: string, m: CastMeta) => { scene.load.spritesheet(k, asset(`assets/${d}/${id}.png`), { frameWidth: m.cell[0], frameHeight: m.cell[1] }); });
    scene.load.json(`${k}_meta`, asset(`assets/${d}/${id}.json`));
  }
  // which colours of each rival of before are clothes (tools/build_uniformes.py), for the kit of his kingdom
  if (cast === 'clasicos' && !scene.cache.json.exists('uniformes')) scene.load.json('uniformes', asset('assets/nes/uniformes.json'));
}

/** Changes the cast from the settings: loads the other sheets and lets go of the ones that were in use (they are big on the graphics card). */
export function switchCast(game: Phaser.Game, c: Cast, done: () => void): void {
  if (c === cast) { done(); return; }
  const sc = game.scene.getScene('Menu') as Phaser.Scene | null, old = cast;
  if (!sc) return;
  cast = c;
  queueCast(sc);
  sc.load.once('complete', () => {
    for (const id of PEOPLE) for (const s of ['', '_uni', '_arcoiris', '_estrellas']) { const k = castKey(id, old) + s; if (game.textures.exists(k)) game.textures.remove(k); }
    done();
  });
  sc.load.start();
}
