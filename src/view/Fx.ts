import Phaser from 'phaser';
import type { MatchEvent } from '../core/types';
import { wx, sy } from '../core/proj';
import { MID } from '../core/field';

interface P { img: Phaser.GameObjects.Image; vx: number; vy: number; g: number; life: number; max: number }
interface Aro { g: Phaser.GameObjects.Graphics; x: number; y: number; t: number; dur: number; col: number }
const MAX = 80;
const CONF = [0xff5e7e, 0xffb23f, 0xffe45c, 0x5ddb43, 0x4cc9e8, 0xb98cff, 0xffffff];

/** Small pooled effects that help to read the action (max 80 at once, every one with the palette). Positions are world coordinates. */
export class Fx {
  private ps: P[] = [];
  private pool: Phaser.GameObjects.Image[] = [];
  private aros: Aro[] = []; private libres: Phaser.GameObjects.Graphics[] = [];
  constructor(private scene: Phaser.Scene) {}

  private spawn(tex: string, x: number, y: number, vx: number, vy: number, g: number, life: number, tint?: number, depth = 600): void {
    if (tex === 'ring') { const o = this.libres.pop() ?? this.scene.add.graphics(); o.setVisible(true).setDepth(depth); this.aros.push({ g: o, x: Math.round(x), y: Math.round(y), t: 0, dur: life, col: tint ?? 0xffffff }); return; }
    if (this.ps.length >= MAX) { const o = this.ps.shift()!; o.img.setVisible(false); this.pool.push(o.img); }
    const img = this.pool.pop() ?? this.scene.add.image(0, 0, tex);
    img.setTexture(tex).setVisible(true).setScale(1).setAlpha(1).setPosition(x, y).setDepth(depth).setAngle(0);
    if (tint !== undefined) img.setTint(tint); else img.clearTint();
    this.ps.push({ img, vx, vy, g, life, max: life });
  }

  /** The colours of the grass of this pitch (the bits a hard kick tears off it). */
  grass: [number, number] = [0x6cc56a, 0x3f8f3a];
  /** Bits of grass that jump from a boot that strikes hard, back and up from (x, y) on the ground. `dir`: which way the ball went (-1 or 1). */
  chips(x: number, y: number, dir: number, n: number, depth = 590): void {
    for (let i = 0; i < n; i++) this.spawn('brizna', x + (Math.random() - 0.5) * 12, y - 1, -dir * (10 + Math.random() * 46) + (Math.random() - 0.5) * 30, -46 - Math.random() * 66, 300, 0.42 + Math.random() * 0.16, this.grass[i % 2], depth);
  }

  /** A golden spark that floats up (level 3 celebration). */
  sparkle(x: number, y: number): void { this.spawn('spark', x, y, (Math.random() - 0.5) * 20, -18 - Math.random() * 14, 10, 0.5, 0xffe45c, 620); }

  /** A small puff of dust at the feet (world coordinates, `y` is the screen y of the ground). */
  puff(x: number, y: number, vx: number, n = 1): void {
    for (let i = 0; i < n; i++) this.spawn('dust', x + (Math.random() - 0.5) * 4, y - 1, vx * (0.6 + Math.random() * 0.6), -8 - Math.random() * 10, 14, 0.28, undefined, 198);
  }

  /** A snort: the steam that comes out of his nose, forward and up. */
  vapor(x: number, y: number, dir: number): void { for (let i = 0; i < 3; i++) this.spawn('dust', x + (Math.random() - 0.5) * 3, y + i, dir * (26 + Math.random() * 30), -6 - Math.random() * 16, -30, 0.42, 0xffffff, 640); }
  /** Sparks that jump from a contact at (x, y) of the screen to every side, more of them upwards. */
  chispas(x: number, y: number, n: number, v = 90, tint?: number): void { for (let i = 0; i < n; i++) { const a = -Math.PI * Math.random() * 1.1 + 0.15; this.spawn('spark', x, y, Math.cos(a) * v * (0.5 + Math.random()), Math.sin(a) * v * (0.5 + Math.random() * 0.8), 260, 0.26 + Math.random() * 0.14, tint, 645); } }

  /** Effects of the events of the core, placed with the projection of the pitch (core/proj.ts). */
  event(e: MatchEvent, rnd: () => number, gold = false, dir = 1): void {
    const x = wx(e.x, e.y), y = sy(e.y, e.z), gy = sy(e.y);
    switch (e.k) {
      case 'slide': this.chips(x, gy, dir, 6);
      // falls through
      case 'bump': for (let i = 0; i < 4; i++) this.spawn('dust', x + (rnd() - 0.5) * 8, gy - 2, (rnd() - 0.5) * 40, -10 - rnd() * 20, 20, 0.35); break;
      case 'slip': for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI; this.spawn('dust', x + (rnd() - 0.5) * 10, gy - 2, Math.cos(a) * 70, -30 - rnd() * 60, 220, 0.5, 0x7bc8ff); } break;
      case 'geyser': for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; this.spawn('spark', x, gy - 8, Math.cos(a) * 70, Math.sin(a) * 40 - 60, 200, 0.45); } break;
      case 'boing': for (let i = 0; i < 5; i++) this.spawn('dust', x + (rnd() - 0.5) * 16, gy - 2, (rnd() - 0.5) * 60, -14 - rnd() * 20, 20, 0.35, 0xffffff); break;
      case 'thud': for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; this.spawn('dust', x, gy - 2, Math.cos(a) * 46, Math.sin(a) * 16 - 8, 20, 0.34); } break;
      case 'celemove': for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; this.spawn('spark', x, gy - 16, Math.cos(a) * 80, Math.sin(a) * 50 - 30, 120, 0.4); } break;
      case 'jump': for (let i = 0; i < 3; i++) this.spawn('dust', x + (rnd() - 0.5) * 10, gy - 1, (rnd() - 0.5) * 50, -6 - rnd() * 10, 16, 0.3); break;
      case 'spinkick': for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; this.spawn('spark', x, y, Math.cos(a) * 90, Math.sin(a) * 60, 0, 0.25); } this.spawn('ring', x, y, 0, 0, 0, 0.3, 0xffe45c, 610); break;
      case 'bounce': if ((e.v ?? 0) > 120) this.spawn('dust', x, gy - 1, 0, -8, 10, 0.25); break;
      case 'post': case 'bar': for (let i = 0; i < 4; i++) this.spawn('spark', x, y, (rnd() - 0.5) * 120, -40 - rnd() * 40, 160, 0.3); break;
      case 'zas': for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; this.spawn('dust', x, gy - 4, Math.cos(a) * 50, Math.sin(a) * 30, 0, 0.35); } break;
      case 'kick': {
        const v = e.v ?? 0;
        // a hard one off the ground: the wave of the blow on the grass, and the bits it tears off
        if (v > 300 && (e.z ?? 0) < 10) { this.spawn('ring', x, gy, 0, 0, 0, 0.24, 0xffffff, 14); this.chips(x - dir * 4, gy, dir, v > 430 ? 8 : 4); }
        if (v > 420) for (let i = 0; i < 4; i++) this.spawn('spark', x, y, dir * (30 + rnd() * 90), -30 - rnd() * 50, 160, 0.26);
        break;
      }
      case 'pass': if ((e.z ?? 0) < 10) this.spawn('ring', x, gy, 0, 0, 0, 0.16, 0xbff3ff, 14); break;
      case 'goal': {
        const gx = wx(e.x < 480 ? -4 : 964, e.y);
        for (let i = 0; i < 46; i++) this.spawn('confetti', gx + (rnd() - 0.5) * 120, sy(MID) - 90 - rnd() * 50, (rnd() - 0.5) * 70, 10 + rnd() * 50, 90, 2.6 + rnd(), CONF[i % CONF.length], 900);
        break;
      }
      // the trail of each power is of view/Poder.ts: here only the gold of whoever is at the top level
      case 'trail': if (gold) { const G = [0xffe45c, 0xfff3b0, 0xffb23f]; this.spawn('star', x + (rnd() - 0.5) * 6, y + (rnd() - 0.5) * 6, (rnd() - 0.5) * 30, 6 + (rnd() - 0.5) * 30, 20, 0.6, G[Math.floor(rnd() * 3)], 590); } break;
      // the lances (core/lances.ts and core/vuelta.ts)
      case 'finta': for (let i = 0; i < 5; i++) this.spawn('dust', x + (rnd() - 0.5) * 14, gy - 2, (rnd() - 0.5) * 70, -8 - rnd() * 16, 16, 0.32); break;
      case 'ole': this.spawn('ring', x, gy, 0, 0, 0, 0.36, 0xffe45c, 198); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); this.spawn('spark', x + c * 22, y - 22 + s * 20, c * 80, s * 62, 40, 0.36); } break;
      case 'chuza': for (let i = 0; i < 7; i++) this.spawn('star', x + (rnd() - 0.5) * 12, gy - 20, (rnd() - 0.5) * 150, -90 - rnd() * 90, 300, 0.6, CONF[i % CONF.length], 640); break;
      case 'embiste': for (let i = 0; i < 9; i++) this.spawn('dust', x + (rnd() - 0.5) * 16, gy - 2, (rnd() - 0.5) * 120, -12 - rnd() * 34, 40, 0.5); this.chips(x, gy, dir, 6); break;
      case 'choque': this.chispas(x, gy - 8, 16, 150); this.spawn('ring', x, gy, 0, 0, 0, 0.34, 0xffffff, 198); this.spawn('ring', x, gy, 0, 0, 0, 0.26, 0xffe45c, 198); break;
      case 'choquetap': this.chispas(x, gy - 7, 3, 110); break;
      case 'choquefin': this.chispas(x, gy - 10, 14, 170); this.chips(x, gy, dir, 10); break;
      case 'guardia': this.spawn('ring', x, gy, 0, 0, 0, 0.26, 0x9fe8ff, 198); break;
      case 'vuelta': this.chispas(x, y - 12, 16, 180); this.spawn('ring', x, gy, 0, 0, 0, 0.4, 0xffe45c, 198); break;
      case 'para': this.chispas(x, gy - 20, 8, 110, 0x9fe8ff); this.chips(x, gy, dir, 12); break;
      case 'corte': this.chispas(x, gy - 20, 18, 190); this.spawn('ring', x, gy, 0, 0, 0, 0.4, 0x7bf0ff, 198); break;
      // the ball of the practice goes from one place to another in a puff (core/dojo.ts)
      case 'aparece': for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; this.spawn('dust', x, gy - 6, Math.cos(a) * 60, Math.sin(a) * 40, 0, 0.36, 0xffffff, 640); } this.spawn('ring', x, gy, 0, 0, 0, 0.3, 0xffffff, 198); break;
      case 'arrastra': for (let i = 0; i < 3; i++) this.spawn('dust', x + (rnd() - 0.5) * 12, gy - 1, (rnd() - 0.5) * 40, -6 - rnd() * 8, 16, 0.3); break;
      case 'steal': case 'slideball': this.spawn('spark', x, y, 0, -20, 60, 0.2); break;
      case 'super': case 'chargehit': case 'chargedef': this.chips(x, gy, dir, 10); break;
      case 'superhit': case 'slidehit': case 'arrolla': case 'contra': for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; this.spawn('star', x, gy - 20, Math.cos(a) * 60, Math.sin(a) * 40 - 30, 120, 0.5, i % 2 ? 0xffe45c : 0xffffff, 640); } break;
    }
  }

  update(dt: number): void {
    for (let i = this.ps.length - 1; i >= 0; i--) {
      const o = this.ps[i];
      o.life -= dt; o.vy += o.g * dt;
      o.img.x += o.vx * dt; o.img.y += o.vy * dt;
      // (it blinks before it goes, as in the games of then, instead of getting paler)
      o.img.setVisible(o.life > Math.min(0.24, o.max * 0.4) || Math.floor(o.life * 30) % 2 === 0);
      if (o.life <= 0) { o.img.setVisible(false); this.pool.push(o.img); this.ps.splice(i, 1); }
    }
    // the waves that open on the grass: the line is of whole pixels however wide they are
    for (let i = this.aros.length - 1; i >= 0; i--) {
      const o = this.aros[i], k = (o.t += dt) / o.dur; o.g.clear(); if (k >= 1) { o.g.setVisible(false); this.libres.push(o.g); this.aros.splice(i, 1); continue; }
      o.g.lineStyle(k < 0.5 ? 2 : 1, o.col, 1).strokeEllipse(o.x, o.y, Math.round(20 + 36 * k), Math.round(8 + 14 * k));
    }
  }
  clear(): void { for (const o of this.ps) { o.img.setVisible(false); this.pool.push(o.img); } this.ps = []; for (const o of this.aros) { o.g.clear().setVisible(false); this.libres.push(o.g); } this.aros = []; }
}
