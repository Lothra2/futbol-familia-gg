import type Phaser from 'phaser';
import type { Match } from '../core/state';
import { geyserState, type Hazard } from '../core/hazards';
import { T } from '../core/tuning';
import type { PfxMeta } from './PixelFx';
import { PX, depthAt, wx, sy } from '../core/proj';
import { pintaPies, pintaTrampa, type Trampa } from './trampas';

type G = Phaser.GameObjects.Graphics;
/** The traps of the pitch (core/hazards.ts), painted in view/trampas.ts: the puddles of the Arrecife, the geysers of the Volcán (they smoke
 *  before they blow, so there is time to get off them), the mud of the Bosque and the springy clouds of the Nubes. What stands up from the
 *  ground (the fire of a geyser, a cloud) is drawn at its own depth, in front of whoever is behind it, and the boots sink in what is wet. */
export class HazardView {
  private ground: G; private tall: G[] = []; private img: Phaser.GameObjects.Image[] = []; private pics: Trampa[] = [];
  /** The fire of each geyser: the flame pillar of pixelfx (assets/fx/pilar.png), one picture per hole. Without the sheet a column is drawn. */
  private fire: (Phaser.GameObjects.Image | null)[] = [];
  private pies: Phaser.GameObjects.Image[] = [];
  constructor(private scene: Phaser.Scene, private m: Match) {
    const meta = scene.cache.json.get('pfx_meta') as Record<string, PfxMeta> | undefined;
    const pm = meta?.pilar && meta.pilar.frames >= 34 && scene.textures.exists('pfx_pilar') ? meta.pilar : null;
    this.ground = scene.add.graphics().setDepth(4.2);
    m.hazards.forEach((h, i) => {
      const key = `trampa_${h.kind}_${i}`, p = pintaTrampa(h.kind, h.rx, h.ry, 3.7 + i * 2.9); this.pics.push(p); this.textura(key, p);
      const nube = h.kind === 'nube'; this.img.push(scene.add.image(0, 0, key, 'c0').setOrigin(p.ax / p.w, p.ay / p.h).setDepth(nube ? depthAt(h.y) - 0.7 : 4));
      this.fire.push(pm && h.kind === 'geiser' ? scene.add.image(0, 0, 'pfx_pilar').setOrigin(pm.px / pm.w, pm.py / pm.h).setScale(0.62).setDepth(depthAt(h.y) + 0.35).setVisible(false) : null);
      this.tall.push(scene.add.graphics().setDepth(depthAt(h.y) + 0.3));
    });
    for (const k of ['charco', 'barro'] as const) this.textura(`pies_${k}`, pintaPies(k));
  }
  private textura(key: string, p: Trampa): void {
    if (this.scene.textures.exists(key)) return; const n = p.cuadros.length, t = this.scene.textures.createCanvas(key, p.w * n, p.h)!, c = t.getContext();
    p.cuadros.forEach((d, k) => { c.putImageData(new ImageData(d, p.w, p.h), k * p.w, 0); t.add(`c${k}`, 0, k * p.w, 0, p.w, p.h); }); t.refresh();
  }
  setMatch(m: Match): void { this.m = m; }
  destroy(): void { this.ground.destroy(); for (const o of [...this.tall, ...this.img, ...this.pies]) o.destroy(); for (const f of this.fire) f?.destroy(); }

  update(t: number): void {
    const g = this.ground.clear(); let np = 0;
    this.m.hazards.forEach((h, i) => {
      const X = Math.round(wx(h.x, h.y)), Y = Math.round(sy(h.y)), w = h.rx * 2 * PX, d = h.ry * 2, top = this.tall[i].clear(), age = this.m.t - h.pop, o = this.img[i].setPosition(X, Y);
      if (h.kind === 'charco') {
        o.setFrame(`c${Math.floor(t * 7 + i * 3) % 8}`);
        // somebody has just gone through it: rings on the water
        if (age >= 0 && age < 0.7) for (const k of [0, 0.22]) { const u = Math.min(1, (age + k) / 0.8); g.lineStyle(1, 0xf6ffff, 1 - u).strokeEllipse(X, Y, w * u, d * u); }
      } else if (h.kind === 'barro') this.burbujas(g, X, Y, w, d, t, i);
      else if (h.kind === 'geiser') this.geyser(top, X, Y, w, t, h, this.fire[i], o);
      else {
        // the cloud floats over its shadow; it squashes and springs back when something bounces off it
        const sq = age >= 0 && age < 0.34 ? Math.sin(Math.min(1, age / 0.16) * Math.PI) * (age < 0.16 ? 1 : 0) : 0, res = age >= 0.16 && age < 0.5 ? Math.sin((age - 0.16) * 30) * (1 - (age - 0.16) / 0.34) * 2 : 0;
        o.setFrame(`c${Math.min(3, Math.round(sq * 3))}`).setPosition(X, Y - 2 + Math.round(Math.sin(t * 2 + i) * 1.4 - res)); g.fillStyle(0x0c2050, 0.3).fillEllipse(X + 3, Y + 1, w * (0.86 + sq * 0.2), d * 0.62);
      }
      // the boots of whoever is in it
      if (h.kind === 'charco' || h.kind === 'barro') for (const p of this.m.players) {
        if (p.z > 1 || p.state === 'tumble' || ((p.x - h.x) / h.rx) ** 2 + ((p.y - h.y) / h.ry) ** 2 > 0.9) continue;
        const q = this.pies[np] ?? (this.pies[np] = this.scene.add.image(0, 0, `pies_${h.kind}`, 'c0')); np++;
        q.setTexture(`pies_${h.kind}`, `c${Math.hypot(p.vx, p.vy) > 12 ? Math.floor(t * 9 + p.id) % 3 : 0}`).setPosition(Math.round(wx(p.x, p.y)), Math.round(sy(p.y)) - 1).setDepth(depthAt(p.y) + 0.2).setVisible(true);
      }
    });
    for (let i = np; i < this.pies.length; i++) this.pies[i].setVisible(false);
  }

  /** Bubbles come up in the mud and burst. */
  private burbujas(g: G, X: number, Y: number, w: number, d: number, t: number, i: number): void {
    for (const k of [0, 1]) {
      const v = t * 0.55 + i * 0.37 + k * 0.5, u = v % 1, n = Math.floor(v), bx = Math.round(X + Math.sin(i * 7.3 + n * 2.4 + k * 3) * w * 0.3), by = Math.round(Y + Math.cos(i * 3.1 + n * 4.7 + k) * d * 0.26);
      if (u < 0.34) { const r = 1 + Math.round(u * 7); g.fillStyle(0x2f1b10, 1).fillEllipse(bx, by, r * 2 + 2, r * 2); g.fillStyle(0x835a2e, 1).fillEllipse(bx, by, r * 2, r * 2 - 1); g.fillStyle(0xe8cf9e, 1).fillRect(bx - Math.ceil(r / 2), by - Math.ceil(r / 2), 1, 1); }
      else if (u < 0.46) for (let q = 0; q < 5; q++) { const a = q * 1.26, r = 3 + (u - 0.34) * 30; g.fillStyle(0xa67a45, 1).fillRect(Math.round(bx + Math.cos(a) * r), Math.round(by + Math.sin(a) * r * 0.5 - 1), 1, 1); }
    }
  }

  private geyser(top: G, X: number, Y: number, w: number, t: number, h: Hazard, fire: Phaser.GameObjects.Image | null, o: Phaser.GameObjects.Image): void {
    const st = geyserState(h, this.m.t); o.setFrame(`c${st === 0 ? Math.floor(t * 1.6 + h.t0) % 2 : 2 + (Math.floor(t * 14) % 2)}`);
    // it smokes: get off it
    if (st === 1) for (let k = 0; k < 6; k++) { const v = (t * 1.5 + k / 6) % 1, r = 2 + Math.round(v * 4); top.fillStyle(k % 2 ? 0xffe9c8 : 0xffffff, 0.8 * (1 - v)).fillEllipse(Math.round(X + Math.sin(k * 2.3 + t * 3) * (3 + v * 5)), Math.round(Y - 4 - v * 30), r * 2, r * 2 - 1); }
    if (fire) {
      // the sheet has four parts: sparks on the ground (0 to 3), the pillar going up and burning (4 to 19), its end (20 to 23) and the smoke
      // that is left (24 to 33). The sparks go with the warning, the pillar with the blow, and the smoke with the first second of sleep.
      const Z = T.haz.geyser, u = (((this.m.t - h.t0 * (Z.period / 6)) % Z.period) + Z.period) % Z.period, calm = Z.period - Z.warn - Z.blow;
      const fr = st === 1 ? Math.floor(t * 10) % 4 : st === 2 ? 4 + Math.min(19, Math.floor(((u - calm - Z.warn) / Z.blow) * 20)) : u < 1 ? 24 + Math.min(9, Math.floor(u * 10)) : -1;
      fire.setVisible(fr >= 0); if (fr >= 0) fire.setFrame(fr).setPosition(X, Y + 2); return;
    }
    // no sheet: a column of fire
    if (st === 2) for (let k = 0; k < 11; k++) { const ww = Math.max(3, Math.round((w - 6) * (1 - k / 13) + Math.sin(t * 40 + k * 1.7) * 2)), col = k < 3 ? 0xffffff : k < 6 ? 0xffe45c : k < 9 ? 0xff8a2a : 0xe0301a; top.fillStyle(col, 1).fillRect(Math.round(X - ww / 2), Y - 5 - k * 5, ww, 5); }
  }
}
