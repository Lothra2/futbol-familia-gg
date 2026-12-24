import Phaser from 'phaser';
import { AREA_BIG, AREA_SMALL, CENTER, GOAL, MID, PENALTY_X, PITCH } from '../core/field';
import { BOUNDS, PZ, depthAt, sy, vista, wx } from '../core/proj';
import { WORLDS, rng, type World, type WorldId } from './worlds';
import { Suelo } from './Suelo';
import { drawFan, makeFans, poseOf, ROW_H, SEAT, type Fan, type FanKind } from './stadium/fans';
import { drawText, textWidth } from './stadium/font5';

export type TimeOfDay = 'day' | 'sunset' | 'night';
type Ctx = CanvasRenderingContext2D;
type G = Phaser.GameObjects.Graphics;
const W = Math.ceil(BOUNDS.x1 - BOUNDS.x0);
/** Texture y of a world point on the ground. */
const Y = (y: number): number => Math.round(sy(y) - BOUNDS.y0);
const ROWS = 4;
/** Where the stands sit (world y): the boards at the foot, then the rows of fans going up. */
const BOARD_Y0 = -22, BOARD_Y1 = -8, STAND_Y1 = BOARD_Y0 - 2;
/** The colour of the hour, in two coats: a strong one on the ground and the stands, and a soft one over everything. That way whoever plays
 *  always stands out from the grass, also at night. */
const PISO: Record<TimeOfDay, number> = { day: 0xffffff, sunset: 0xffdab8, night: 0x8b98de };
const PISO_NOCHE: Partial<Record<WorldId, number>> = { volcan: 0xa48cc0, nubes: 0x8488dc };
const GRADE: Record<TimeOfDay, number> = { day: 0xffffff, sunset: 0xffecd8, night: 0xd4daf8 };
/** How long the shade of the stands is on the grass, and how dark. */
const SOMBRA: Record<TimeOfDay, [number, number]> = { day: [15, 0.2], sunset: [46, 0.26], night: [10, 0.3] };
const MIX: Record<WorldId, Partial<Record<FanKind, number>>> = { volcan: { dragon: 0.7, human: 0.3 }, bosque: { mapache: 0.7, human: 0.3 }, arrecife: { tiburon: 0.7, human: 0.3 }, nubes: { buho: 0.7, human: 0.3 } };
/** The colours of the flags: the green and gold of the family, and the shirt of the other team. */
const BANDERA: Record<WorldId, [string, string]> = { volcan: ['#e02a2a', '#ffd447'], bosque: ['#e8762a', '#5a3218'], arrecife: ['#18a4a8', '#ffffff'], nubes: ['#6a38b8', '#ffd447'] };
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

const px = (c: Ctx, col: string, x: number, y: number, w = 1, h = 1): void => { c.fillStyle = col; c.fillRect(x, y, w, h); };
const num = (hex: string): number => Phaser.Display.Color.HexStringToColor(hex).color;

/** The pitch seen from above like Nintendo World Cup, one per kingdom: the ground and what surrounds it (Suelo.ts), the lines from the same
 *  constants the rules use, the goals with a net that swells when it is hit, the lit boards, a live crowd above the far touchline, and the
 *  light of the hour. */
export class TopPitch {
  readonly world: World;
  readonly time: TimeOfDay;
  private suelo: Suelo;
  private pared: Phaser.GameObjects.Image; private crowd: Phaser.GameObjects.Image; private ola: Phaser.GameObjects.Image; private led: Phaser.GameObjects.Image;
  private flags: Phaser.GameObjects.Image[] = []; private nubarrones: Phaser.GameObjects.Image[] = [];
  private lineG: G; private netG: G; private frameG: G; private paloG: G; private cercaG: G; private sombraG: G; private vidaG: G; private luzG: G; private motasG: G;
  private grade: Phaser.GameObjects.Rectangle; private piso: Phaser.GameObjects.Rectangle; private vineta: Phaser.GameObjects.Image | null = null;
  private objs: Phaser.GameObjects.GameObject[] = [];
  private fans: Fan[];
  private cheerT = 0; private clock = 0; private k = -1; private state: 'idle' | 'cheer' = 'idle';
  private golT = 0; private olaT = 9; private flashes: { x: number; y: number; t: number }[] = []; private azar = rng(77);
  private malla = { side: 1 as 0 | 1, y: MID, h: 10, t: 9, f: 0 }; private paloT = [9, 9]; private vw = 426; private vh = 240;
  /** Test hooks. */
  get crowdState(): string { return this.state; }
  get theme(): { name: string } { return { name: this.world.name }; }

  constructor(private scene: Phaser.Scene, readonly id: WorldId = 'volcan', time?: TimeOfDay) {
    this.world = WORLDS[id]; this.time = time ?? this.world.time;
    scene.cameras.main.setBackgroundColor(this.world.out);
    this.suelo = new Suelo(scene, id, this.world);
    const g = (d: number): G => { const o = scene.add.graphics().setDepth(d); this.objs.push(o); return o; };
    const img = (k: string, d: number, x: number = BOUNDS.x0, y: number = BOUNDS.y0): Phaser.GameObjects.Image => { const o = scene.add.image(x, y, k).setOrigin(0, 0).setDepth(d); this.objs.push(o); return o; };
    this.pinta(`grada_${id}`, W, Y(BOARD_Y1) + 2, (c) => this.stands(c)); this.pared = img(`grada_${id}`, 1.5);
    this.pinta(`led_${id}`, W + this.periodo(), BOARD_Y1 - BOARD_Y0, (c) => this.boards(c)); this.led = img(`led_${id}`, 99.5, BOUNDS.x0, sy(BOARD_Y0));
    for (const k of [0, 1]) this.pinta(`led_gol_${k}`, W, BOARD_Y1 - BOARD_Y0, (c) => this.boardsGol(c, k));
    this.fans = makeFans(31 + id.length, Math.floor(W / SEAT), ROWS, MIX[id]);
    for (const st of ['idle', 'cheer'] as const) for (let k = 0; k < 4; k++) this.bakeCrowd(st, k);
    const fy = Math.round(sy(STAND_Y1)) - ROWS * ROW_H;
    this.crowd = img(`crowd_${id}_idle_0`, 2, BOUNDS.x0, fy); this.ola = img(`crowd_${id}_cheer_0`, 2.1, BOUNDS.x0, fy).setVisible(false);
    // the flags: half of each side, waved from the seats
    for (const [q, cols] of [['fam', ['#2fae4a', '#ffd447']], [id, BANDERA[id]]] as [string, [string, string]][]) this.pinta(`bandera_${q}`, 26 * 4, 24, (c) => this.bandera(c, cols), (t) => { for (let k = 0; k < 4; k++) t.add(String(k), 0, k * 26, 0, 26, 24); });
    for (let i = 0; i < 12; i++) { const o = scene.add.image(Math.round(BOUNDS.x0 + W * ((i + 0.25 + this.azar() * 0.5) / 12)), fy + 8 + Math.floor(this.azar() * 3) * ROW_H, `bandera_${i % 2 ? 'fam' : id}`, '0').setOrigin(2 / 26, 1).setDepth(2.2); this.flags.push(o); this.objs.push(o); }
    this.vidaG = g(99.6); this.lineG = g(99.25); this.sombraG = g(3.3); this.netG = g(150); this.paloG = g(depthAt(GOAL.y0) + 0.5); this.frameG = g(depthAt(GOAL.y1) + 0.5); this.cercaG = g(depthAt(PITCH.d) + 0.5);
    // clouds go over the sun: wide and soft, so that they read as light and never as a stain on the grass
    if (this.time === 'day' && id !== 'volcan') { this.pinta('nubarron', 420, 230, (c) => this.nubarron(c)); for (let i = 0; i < 2; i++) { const o = scene.add.image(0, 0, 'nubarron').setDepth(3.4).setAlpha(id === 'nubes' ? 0.11 : 0.085).setScale(i ? -1.5 : 1.5, 1.5); this.nubarrones.push(o); this.objs.push(o); } }
    this.motasG = g(3510); this.luzG = g(3550).setBlendMode(Phaser.BlendModes.ADD);
    if (this.time === 'night') { this.pinta('foco', 360, 190, (c) => this.foco(c)); for (const [x, y] of [[0.14, 0.28], [0.5, 0.22], [0.86, 0.28], [0.14, 0.8], [0.5, 0.86], [0.86, 0.8]]) { const o = scene.add.image(PITCH.w * x * 1.3, sy(PITCH.d * y), 'foco').setDepth(99.2).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.42); this.objs.push(o); } }
    const capa = (d: number, c: number): Phaser.GameObjects.Rectangle => { const o = scene.add.rectangle(0, 0, 10, 10, c).setOrigin(0, 0).setDepth(d).setScrollFactor(0).setBlendMode(Phaser.BlendModes.MULTIPLY).setVisible(this.time !== 'day'); this.objs.push(o); return o; };
    this.piso = capa(99, (this.time === 'night' ? PISO_NOCHE[id] : undefined) ?? PISO[this.time]); this.grade = capa(3500, GRADE[this.time]);
    const [largo, a] = SOMBRA[this.time];
    // the shade of the stands: full at the foot, and its edge in a checker
    for (let y = Y(BOARD_Y1), i = 0; i < largo; i++) { const q = i / largo; this.sombraG.fillStyle(0x0c1030, a * (q < 0.7 ? 1 : 1 - (q - 0.7) / 0.3)).fillRect(BOUNDS.x0, BOUNDS.y0 + y + i, W, 1); }
  }

  layout(w: number, h: number): void {
    this.vw = w; this.vh = h; this.grade.setSize(w, h); this.piso.setSize(w, h);
    // the corners of the picture a little darker: the eye goes to the ball
    const key = `vineta_${w}x${h}`, a = this.time === 'night' ? 0.42 : this.time === 'sunset' ? 0.3 : 0.2;
    this.pinta(key, w, h, (c) => { const d = c.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = Math.hypot((x / w - 0.5) * 2, (y / h - 0.5) * 2) / 1.414, v = Math.max(0, (u - 0.62) / 0.38), q = Math.floor(v * v * 6 + BAYER[(y & 3) * 4 + (x & 3)]) / 6; d.data[(y * w + x) * 4 + 2] = 24; d.data[(y * w + x) * 4 + 3] = Math.min(255, q * 255); } c.putImageData(d, 0, 0); });
    this.vineta?.destroy(); this.vineta = this.scene.add.image(0, 0, key).setOrigin(0, 0).setScrollFactor(0).setDepth(3505).setAlpha(a);
  }

  /** The crowd cheers for a while (a goal) or gasps for a moment (a save, a post, a special). */
  goal(): void { this.cheerT = 4.5; this.golT = 4.5; }
  gasp(): void { this.cheerT = Math.max(this.cheerT, 1.2); }
  /** A person celebrates with a gesture: the fans keep cheering. */
  cheer(big = false): void { this.cheerT = Math.max(this.cheerT, big ? 2.2 : 1.4); }
  /** The ball hits the net of a goal at world y and height, with force 0..1.5: it swells and shivers. */
  red(side: 0 | 1, y: number, h: number, f: number): void { this.malla = { side, y: Phaser.Math.Clamp(y, GOAL.y0 + 6, GOAL.y1 - 6), h: Phaser.Math.Clamp(h, 5, GOAL.bar - 4), t: 0, f }; }
  /** The ball hits the frame: it shakes. */
  palo(side: 0 | 1): void { this.paloT[side] = 0; }
  /** Follows the ball, of the match or of a replay: the net swells the moment it goes in, more the harder it comes. */
  private antes: { x: number; y: number; z: number } | null = null; private dentro = false;
  mira(b: { x: number; y: number; z: number }, dt: number): void {
    const en = (b.x < -1 || b.x > PITCH.w + 1) && b.x > -GOAL.net - 4 && b.x < PITCH.w + GOAL.net + 4 && b.y > GOAL.y0 && b.y < GOAL.y1 && b.z < GOAL.bar, a = this.antes;
    if (en && !this.dentro) { const v = a && dt > 0 ? Math.hypot(b.x - a.x, b.y - a.y) / dt : 300; this.red(b.x > MID * 2 ? 1 : 0, b.y, b.z, Phaser.Math.Clamp(v / 420, 0.55, 1.6)); }
    this.dentro = en; this.antes = { x: b.x, y: b.y, z: b.z };
  }

  /** Call it once the camera of this frame is in its place (core/proj.ts setView). */
  update(dt: number): void {
    const v = vista(); this.clock += dt; this.cheerT = Math.max(0, this.cheerT - dt); this.golT = Math.max(0, this.golT - dt); this.malla.t += dt; this.paloT = this.paloT.map((t) => t + dt);
    this.suelo.update(dt, v.cx, v.cy, v.h); this.drawLines(); this.vida(dt, v.cx, v.cy);
    this.state = this.cheerT > 0 ? 'cheer' : 'idle';
    const k = Math.floor(this.clock * (this.state === 'cheer' ? 8 : 2)) % 4;
    if (k !== this.k || this.crowd.texture.key.indexOf(this.state) < 0) { this.k = k; this.crowd.setTexture(`crowd_${this.id}_${this.state}_${k}`); }
  }

  destroy(): void { this.suelo.destroy(); this.vineta?.destroy(); for (const o of this.objs) o.destroy(); }

  // ------------------------------------------------------------------ baking
  private pinta(key: string, w: number, h: number, f: (c: Ctx) => void, cuadros?: (t: Phaser.Textures.CanvasTexture) => void): void {
    if (this.scene.textures.exists(key)) return; const t = this.scene.textures.createCanvas(key, w, h)!, c = t.getContext(); c.imageSmoothingEnabled = false; f(c); cuadros?.(t); t.refresh();
  }
  /** The stands behind the boards: the steps with their stairs, darker as they go up. The fans are their own picture (it moves). */
  private stands(c: Ctx): void {
    const w = this.world, y0 = Y(BOARD_Y0);
    px(c, w.wall, 0, 0, W, Y(BOARD_Y1));
    for (let i = 0; i < ROWS + 2; i++) {
      const y = y0 - (i + 1) * ROW_H; if (y + ROW_H < 0) break;
      px(c, w.seats[i % 2], 0, Math.max(0, y), W, ROW_H - 2); px(c, 'rgba(255,255,255,0.12)', 0, y, W, 1); px(c, 'rgba(0,0,0,0.28)', 0, y + ROW_H - 2, W, 2);
      px(c, `rgba(8,6,30,${0.07 * i})`, 0, y, W, ROW_H);
    }
    for (let x = 88; x < W; x += 96) for (let y = 0; y < y0; y += 2) px(c, y % 4 ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.18)', x, y, 8, 2);
    // the foot of the boards on the grass
    px(c, 'rgba(6,4,20,0.4)', 0, Y(BOARD_Y1), W, 2);
  }
  private periodo(): number { return this.world.boardText.reduce((a, t) => a + textWidth(t, 1) + 26, 0); }
  private panel(c: Ctx, w: number, h: number): void {
    px(c, '#120b1e', 0, 0, w, h); for (let y = 2; y < h - 2; y += 2) for (let x = (y / 2) % 2; x < w; x += 2) px(c, '#1d1430', x, y);
    px(c, '#584a78', 0, 0, w, 1); px(c, '#2c2144', 0, h - 1, w, 1);
  }
  /** The boards are screens: letters of light on black, one message after another. */
  private boards(c: Ctx): void {
    const w = this.world, h = BOARD_Y1 - BOARD_Y0, P = this.periodo(); this.panel(c, W + P, h);
    for (let x = 0, i = 0; x < W + P; i++) {
      const n = i % w.boardText.length, txt = w.boardText[n], col = w.boards[n % w.boards.length], ancho = textWidth(txt, 1) + 26;
      drawText(c, txt, x + 15, 5, 1, () => 'rgba(0,0,0,0.55)'); drawText(c, txt, x + 14, 4, 1, () => col);
      for (const [dx, dy] of [[4, 6], [5, 5], [5, 7], [6, 6], [5, 6]]) px(c, col, x + dx, dy); x += ancho;
    }
  }
  private boardsGol(c: Ctx, k: number): void {
    const h = BOARD_Y1 - BOARD_Y0, txt = '¡GOOOL!', col = k ? '#120b1e' : '#ffe45c'; this.panel(c, W, h); if (k) px(c, '#ffe45c', 0, 1, W, h - 2);
    for (let x = 6; x < W; x += textWidth(txt, 1) + 14) drawText(c, txt, x, 4, 1, () => col);
  }
  private bakeCrowd(state: 'idle' | 'cheer', k: number): void {
    this.pinta(`crowd_${this.id}_${state}_${k}`, W, ROWS * ROW_H + 4, (c) => { for (const f of this.fans) drawFan(c, f, poseOf(f, state, k), f.col * SEAT, 4 + (ROWS - 1 - f.row) * ROW_H, 1 - f.row * 0.08); });
  }
  /** A big flag in four moments of its wave. */
  private bandera(c: Ctx, [a, b]: [string, string]): void {
    for (let k = 0; k < 4; k++) {
      const X = k * 26; px(c, '#2a1b3d', X + 1, 1, 3, 23); px(c, '#e8dcc8', X + 2, 2, 1, 21);
      for (let i = 0; i < 20; i++) {
        const o = Math.round(Math.sin((i / 20) * 5.2 - k * (Math.PI / 2)) * 1.6 * Math.min(1, i / 6)), y = 2 + o, luz = Math.cos((i / 20) * 5.2 - k * (Math.PI / 2));
        px(c, '#1a1028', X + 4 + i, y - 1, 1, 14); px(c, a, X + 4 + i, y, 1, 12); px(c, b, X + 4 + i, y + 4, 1, 4); if (luz < -0.4) px(c, 'rgba(0,0,0,0.22)', X + 4 + i, y, 1, 12); else if (luz > 0.6) px(c, 'rgba(255,255,255,0.25)', X + 4 + i, y, 1, 12);
      }
      px(c, '#1a1028', X + 24, 1, 1, 13);
    }
  }
  private mancha(c: Ctx, w: number, h: number, f: (x: number, y: number) => number, col: [number, number, number], pasos: number): void {
    const d = c.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const q = Math.floor(Math.max(0, f(x, y)) * pasos + BAYER[(y & 3) * 4 + (x & 3)]) / pasos, p = (y * w + x) * 4; d.data[p] = col[0]; d.data[p + 1] = col[1]; d.data[p + 2] = col[2]; d.data[p + 3] = Math.min(255, q * 255); } c.putImageData(d, 0, 0);
  }
  /** The shadow of a cloud, and the pool of a floodlight: soft shapes mixed with a checker. */
  private nubarron(c: Ctx): void { const B = [[120, 118, 104, 74], [214, 92, 108, 82], [306, 124, 100, 70], [204, 144, 150, 66]]; this.mancha(c, 420, 230, (x, y) => { let s = 0; for (const [a, b, r, q] of B) s = Math.max(s, 1 - ((x - a) / r) ** 2 - ((y - b) / q) ** 2); return Math.min(1, s * 1.9); }, [10, 16, 60], 10); }
  private foco(c: Ctx): void { this.mancha(c, 360, 190, (x, y) => Math.max(0, 1 - Math.hypot((x - 180) / 178, (y - 95) / 93)) ** 1.3, [255, 236, 190], 9); }

  // ------------------------------------------------------------------ what lives around the match
  private vida(dt: number, cx: number, cy: number): void {
    const t = this.clock, g = this.vidaG.clear(), arriba = cy - this.vh / 2 < sy(BOARD_Y1) + 4;
    // the boards run, and shout the goal
    if (this.golT > 0) this.led.setTexture(`led_gol_${Math.floor(this.golT * 7) % 2}`).setX(BOUNDS.x0); else { const P = this.periodo(); this.led.setTexture(`led_${this.id}`).setX(BOUNDS.x0 - (Math.floor(t * 16) % P)); }
    const loco = this.state === 'cheer';
    this.flags.forEach((f, i) => { f.setVisible(arriba); if (arriba) f.setFrame(String(Math.floor(t * (loco ? 11 : 4) + i * 1.7) % 4)).setAngle(Math.sin(t * (loco ? 7 : 1.6) + i * 2.3) * (loco ? 13 : 5)); });
    // the wave goes round the stands now and then
    this.olaT -= dt; if (this.olaT < -5.5) this.olaT = 16 + this.azar() * 14;
    { const u = -this.olaT / 5.5, on = this.olaT < 0 && !loco && arriba; this.ola.setVisible(on); if (on) { const X = u * (this.vw + 200) - 100 + cx - this.vw / 2 - BOUNDS.x0; this.ola.setCrop(Math.max(0, X - 44), 0, 88, ROWS * ROW_H + 4); } }
    // the flashes of the cameras
    if (arriba && this.azar() < dt * (loco ? 16 : this.time === 'night' ? 3 : 1.2)) this.flashes.push({ x: Math.round(cx + (this.azar() - 0.5) * this.vw), y: Math.round(sy(STAND_Y1) - 6 - this.azar() * (ROWS * ROW_H - 10)), t: 0 });
    for (const f of this.flashes) { f.t += dt; const r = f.t < 0.05 ? 3 : f.t < 0.1 ? 5 : 2; g.fillStyle(0xffffff, 1 - f.t / 0.2).fillRect(f.x - r, f.y, r * 2 + 1, 1).fillRect(f.x, f.y - r, 1, r * 2 + 1).fillRect(f.x - 1, f.y - 1, 3, 3); }
    this.flashes = this.flashes.filter((f) => f.t < 0.18);
    // the shadows of the clouds cross the field
    this.nubarrones.forEach((o, i) => { const span = W + 1000, X = ((i * span) / 2 + 300 + t * (9 + i * 2)) % span; o.setPosition(Math.round(BOUNDS.x0 - 500 + X), Math.round(sy(i ? 290 : 90))); });
    this.motas(cx, cy); if (this.time === 'night') this.haces();
  }
  /** What floats in the air of each kingdom: embers, pollen, spray or wisps. */
  private motas(cx: number, cy: number): void {
    const g = this.motasG.clear(), t = this.clock, w = this.vw, h = this.vh, x0 = cx - w / 2, y0 = cy - h / 2, id = this.id; if (id === 'arrecife') return;
    const N = id === 'volcan' ? 26 : 12;
    for (let i = 0; i < N; i++) {
      const r = (k: number): number => { const q = Math.sin(i * 91.7 + k * 37.3) * 43758.5; return q - Math.floor(q); };
      // anchored to the ground (not to the screen): the camera passes by them
      const vx = id === 'volcan' ? 9 * Math.sin(t * 1.1 + i) : id === 'nubes' ? 26 + 22 * r(5) : 7 * Math.sin(t * 0.7 + i * 2), vy = id === 'volcan' ? -(16 + 26 * r(3)) : id === 'nubes' ? 0 : 4 + 5 * r(3);
      const mod = (v: number, m: number): number => ((v % m) + m) % m, X = x0 + mod(r(1) * w * 3 + (id === 'nubes' ? vx * t : vx) - x0, w), y = y0 + mod(r(2) * h * 3 + vy * t - y0, h), v = 0.5 + 0.5 * Math.sin(t * (2 + 3 * r(4)) + i);
      if (id === 'volcan') g.fillStyle(r(6) < 0.4 ? 0xffd95a : 0xff8a2a, 0.35 + 0.6 * v).fillRect(Math.round(X), Math.round(y), r(7) < 0.3 ? 2 : 1, r(7) < 0.3 ? 2 : 1);
      else if (id === 'nubes') g.fillStyle(0xffffff, 0.16 + 0.12 * v).fillRect(Math.round(X), Math.round(y), 9 + Math.floor(r(6) * 14), 1);
      else g.fillStyle(0xfff3b0, 0.25 + 0.5 * v).fillRect(Math.round(X), Math.round(y), 1, 1);
    }
  }
  /** The beams of the towers, from the top corners. */
  private haces(): void {
    const g = this.luzG.clear().setScrollFactor(0), w = this.vw, h = this.vh;
    for (const s of [0, 1]) for (let k = 0; k < 3; k++) { const X = s ? w + 8 : -8, d = s ? -1 : 1, q = Math.sin(this.clock * 0.5 + s * 2) * 0.02; g.fillStyle(0xfff0c8, 0.022).fillTriangle(X, -14, X + d * w * (0.34 + k * 0.05 + q), h * 1.02, X + d * w * (0.62 - k * 0.05 + q), h * 1.02); }
  }

  // ------------------------------------------------------------------ lines and goals
  /** The white lines and the goals, drawn every frame with the perspective of Nintendo World Cup (core/proj.ts wx): the lines that run up the
   *  pitch lean and open towards the bottom of the screen. From the same constants the rules use. */
  private drawLines(): void {
    const g = this.lineG.clear(), w = this.world, P = (x: number, y: number): [number, number] => [wx(x, y), sy(y)];
    // first the line of shade under the paint, then the paint
    for (const [col, o] of [[num(w.lineShade), 1], [num(w.line), 0]] as const) {
      g.lineStyle(2, col, 1);
      const seg = (x0: number, y0: number, x1: number, y1: number): void => { const a = P(x0, y0), b = P(x1, y1); g.lineBetween(a[0], a[1] + o, b[0], b[1] + o); };
      const arc = (cx: number, cy: number, r: number, a0: number, a1: number, n = 40): void => {
        let prev: [number, number] | null = null;
        for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n, q = P(cx + Math.cos(a) * r, cy + Math.sin(a) * r); if (prev) g.lineBetween(prev[0], prev[1] + o, q[0], q[1] + o); prev = q; }
      };
      seg(0, 0, PITCH.w, 0); seg(0, PITCH.d, PITCH.w, PITCH.d); seg(0, 0, 0, PITCH.d); seg(PITCH.w, 0, PITCH.w, PITCH.d); seg(PITCH.w / 2, 0, PITCH.w / 2, PITCH.d);
      arc(CENTER.x, CENTER.y, CENTER.r, 0, Math.PI * 2, 56);
      const c0 = P(CENTER.x, CENTER.y); g.fillStyle(col, 1).fillRect(c0[0] - 2, c0[1] - 2 + o, 4, 4);
      for (const [gx, d] of [[0, 1], [PITCH.w, -1]] as const) {
        const bx = gx + d * AREA_BIG.len, sxx = gx + d * AREA_SMALL.len;
        seg(bx, AREA_BIG.y0, bx, AREA_BIG.y1); seg(gx, AREA_BIG.y0, bx, AREA_BIG.y0); seg(gx, AREA_BIG.y1, bx, AREA_BIG.y1);
        seg(sxx, AREA_SMALL.y0, sxx, AREA_SMALL.y1); seg(gx, AREA_SMALL.y0, sxx, AREA_SMALL.y0); seg(gx, AREA_SMALL.y1, sxx, AREA_SMALL.y1);
        const spot = gx + d * PENALTY_X, sp = P(spot, MID); g.fillRect(sp[0] - 2, sp[1] - 1 + o, 4, 3);
        const a = Math.acos(Math.min(1, (AREA_BIG.len - PENALTY_X) / 48));
        if (d === 1) arc(spot, MID, 48, -a, a, 16); else arc(spot, MID, 48, Math.PI - a, Math.PI + a, 16);
      }
      for (const [x, y, a0] of [[0, 0, 0], [PITCH.w, 0, Math.PI / 2], [PITCH.w, PITCH.d, Math.PI], [0, PITCH.d, -Math.PI / 2]] as const) arc(x, y, 8, a0, a0 + Math.PI / 2, 6);
    }
    // the corner flags of Nintendo World Cup: a white pole and a red and yellow flag that flutters. The near ones stand in front of the players
    const flap = Math.floor(this.clock * 5) % 3, F = this.cercaG.clear();
    for (const [x, y, q] of [[0, 0, g], [PITCH.w, 0, g], [PITCH.w, PITCH.d, F], [0, PITCH.d, F]] as const) {
      const [fx, fy] = P(x, y), X = Math.round(fx), Y = Math.round(fy);
      q.fillStyle(0x0c1030, 0.28).fillRect(X + 1, Y, 7, 1); q.fillStyle(0x1a1020, 1).fillRect(X - 1, Y - 16, 3, 17); q.fillStyle(0xffffff, 1).fillRect(X, Y - 15, 1, 15);
      for (let i = 0; i < 7; i++) { const o = Math.round(Math.sin(i * 0.9 - flap * 2.1) * (i / 6)); q.fillStyle(0x1a1020, 1).fillRect(X + 1 + i, Y - 16 + o, 1, 8); if (i < 6) { q.fillStyle(0xe8323a, 1).fillRect(X + 1 + i, Y - 15 + o, 1, 3); q.fillStyle(0xffd447, 1).fillRect(X + 1 + i, Y - 12 + o, 1, 3); } }
    }
    this.goals(P);
  }

  /** The net box behind the line (under the players) and the white frame, both with the same lean. The net swells where the ball went in. */
  private goals(P: (x: number, y: number) => [number, number]): void {
    const n = this.netG.clear(), H = GOAL.bar * PZ, M = this.malla, lejos = this.paloG.clear(), f = this.frameG.clear();
    for (const [gx, d, side] of [[0, -1, 0], [PITCH.w, 1, 1]] as const) {
      const bx = gx + d * GOAL.net, p00 = P(gx, GOAL.y0), p01 = P(gx, GOAL.y1), p10 = P(bx, GOAL.y0), p11 = P(bx, GOAL.y1);
      n.fillStyle(0x0c1030, 0.3).fillPoints(([{ x: p00[0], y: p00[1] }, { x: p01[0], y: p01[1] }, { x: p11[0], y: p11[1] }, { x: p10[0], y: p10[1] }] as unknown as Phaser.Math.Vector2[]), true);
      // a point of the net: `u` along the line, `v` from the bar to the back, `h` its height; and how far it is pushed
      const on = M.side === side && M.t < 1.6, A = on ? M.f * 13 * Math.exp(-M.t * 2.6) * Math.cos(M.t * 15) : 0;
      const pt = (y: number, v: number, h: number): [number, number] => { const q = P(gx + d * GOAL.net * v, y), e = A && v > 0 ? A * v * Math.exp(-((y - M.y) ** 2 / 260 + (h - M.h) ** 2 / 170)) : 0; return [q[0] + d * e, q[1] - h * PZ - Math.max(0, e) * 0.25]; };
      const NY = 9, NH = 4, hilo = (a: [number, number], b: [number, number]): void => { n.lineBetween(a[0], a[1], b[0], b[1]); };
      n.lineStyle(1, 0xf4f8ff, 0.62);
      for (let k = 0; k <= NY; k++) { const y = GOAL.y0 + ((GOAL.y1 - GOAL.y0) * k) / NY; for (let i = 0; i < NH; i++) hilo(pt(y, 1, (GOAL.bar * i) / NH), pt(y, 1, (GOAL.bar * (i + 1)) / NH)); hilo(pt(y, 0, GOAL.bar), pt(y, 1, GOAL.bar)); }
      for (let i = 0; i <= NH; i++) { const h = (GOAL.bar * i) / NH; for (let k = 0; k < NY; k++) hilo(pt(GOAL.y0 + ((GOAL.y1 - GOAL.y0) * k) / NY, 1, h), pt(GOAL.y0 + ((GOAL.y1 - GOAL.y0) * (k + 1)) / NY, 1, h)); hilo(pt(GOAL.y0, 0, h), pt(GOAL.y0, 1, h)); }
      for (let k = 0; k < NY; k++) hilo(pt(GOAL.y0 + ((GOAL.y1 - GOAL.y0) * k) / NY, 0.5, GOAL.bar), pt(GOAL.y0 + ((GOAL.y1 - GOAL.y0) * (k + 1)) / NY, 0.5, GOAL.bar));
      // the frame: the far post behind the players, the near one and the bar in front. Ink, white, and the shade of a round tube
      const tb = this.paloT[side] < 0.35 ? Math.sin(this.paloT[side] * 70) * 1.6 * (1 - this.paloT[side] / 0.35) : 0;
      const a = [p00[0] + tb, p00[1]], b = [p01[0] + tb, p01[1]];
      const tubo = (q: G, x0: number, y0: number, x1: number, y1: number): void => { q.lineStyle(5, 0x241634, 1).lineBetween(x0, y0, x1, y1); q.lineStyle(3, 0xffffff, 1).lineBetween(x0, y0, x1, y1); q.lineStyle(1, 0xb4bcd8, 1).lineBetween(x0 + 1, y0, x1 + 1, y1); };
      lejos.fillStyle(0x0c1030, 0.3).fillEllipse(a[0] + 2, a[1], 9, 3); f.fillStyle(0x0c1030, 0.3).fillEllipse(b[0] + 2, b[1], 9, 3);
      tubo(lejos, a[0], a[1], a[0], a[1] - H); tubo(f, a[0], a[1] - H - 1, b[0], b[1] - H + 1); tubo(f, b[0], b[1], b[0], b[1] - H);
    }
  }
}
