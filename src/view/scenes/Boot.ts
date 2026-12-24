import Phaser from 'phaser';
import { makeTextures } from '../textures';
import { asset } from '../../asset';
import { PFX } from '../PixelFx';
import { castKey, queueCast } from '../cast';
import { outfitAtlas } from '../outfit';
import { services } from '../../app/services';

/** The landscapes: one of each kingdom, and the volcano by day for the title and the VS. (public/assets still has the art of the first versions: the 48 px sheets,
 *  the posters of the powers, the props of the stands and three more skies. Nothing draws them, so they are neither loaded nor kept on the device.) */
export const LANDSCAPES = ['bg_volcan', 'bg_arrecife', 'bg_nubes', 'bg_bosque', 'bg2_volcan'];

/** Loads the sheets of the footballers, their animation tables, the landscapes and the effects, bakes the small textures and tells the app it can show the menu. */
export class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }
  preload(): void {
    const bar = document.getElementById('loadbar');
    this.load.on('progress', (v: number) => { if (bar) bar.style.width = `${Math.round(v * 100)}%`; });
    for (const k of LANDSCAPES) this.load.image(k, asset(`assets/stadium/${k}.png`));
    // the footballers: the cast the person picked in the settings (view/cast.ts)
    queueCast(this);
    // the big effects of the powers (tools/build_pixelfx.py): the size of each cell is in fx.json
    this.load.once('filecomplete-json-pfx_meta', (_key: string, _type: string, meta: Record<string, { w: number; h: number }>) => {
      for (const k of PFX) if (meta[k]) this.load.spritesheet(`pfx_${k}`, asset(`assets/fx/${k}.png`), { frameWidth: meta[k].w, frameHeight: meta[k].h });
    });
    this.load.json('pfx_meta', asset('assets/fx/fx.json'));
  }
  create(): void {
    makeTextures(this);
    for (const id of ['papa', 'mama', 'sophie', 'alana', 'juandi']) if (this.textures.exists(castKey(id))) outfitAtlas(this, castKey(id), id, services.ropa?.(id) ?? 'base');   // (now, and not in the middle of a scene)
    this.game.events.emit('assets-ready');
  }
}
