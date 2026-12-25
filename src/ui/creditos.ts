import type Phaser from 'phaser';
import { asset } from '../asset';
import { WORLDS } from '../view/worlds';
import { Lienzo, actor, azar, balon, banda, caja, clamp01, css, cual, foto, lerp, lista, mezcla, mideUi, pon, pose, recorte, sale, sombra, velo, type C } from './lienzo';
import { TIERRAS, type Tierra } from './portada';

/** The credits: the names go up, and behind them the family walks home through the four kingdoms, one after the other, with Thor in front after the ball. */
const TURNO = 9, SUBEN = 52, FILA = ['thor', 'sophie', 'alana', 'juandi', 'mama', 'papa'];
export function paseo(game: Phaser.Game, box: HTMLElement): void {
  const li = new Lienzo('tcv'), gente = FILA.map((id) => actor(game, id)), fotos = TIERRAS.map((k) => foto(asset(`assets/stadium/${k.img}.png`))); box.prepend(li.cv); mideUi();
  const lugar = (c: C, n: number, t: number): void => {
    const k: Tierra = TIERRAS[n % TIERRAS.length], im = fotos[n % TIERRAS.length], W = c.canvas.width, H = c.canvas.height, hz = Math.round(H * 0.68), S = WORLDS[k.mundo].stripe.map((s) => mezcla(parseInt(s.slice(1), 16), 0x1a1440, 0.22)), cam = t * 34;
    caja(c, css(k.cielo), 0, 0, W, hz); if (lista(im)) { const off = Math.floor(t * 9 + n * 300) % 1280; for (let q = -off; q < W; q += 1280) c.drawImage(im, q, hz - 226); }
    c.fillStyle = 'rgba(14,9,46,.52)'; c.fillRect(0, 0, W, hz); velo(c, 0x0b0724, 0, W, hz * 0.9, 0, 0.5, 6);
    for (let i = 0; i < 26; i++) if (Math.sin(t * (0.7 + azar(i)) + i * 2.4) > -0.2) caja(c, i % 4 ? '#c8bcf0' : '#fff6b8', azar(i * 3.3) * W, azar(i * 7.7) * hz * 0.5, 1, 1);
    // the grass goes by, faster the nearer it is
    for (let y = hz; y < H; y++) { const p = (y - hz) / (H - hz), z = lerp(0.55, 1.35, p), a = Math.floor((-W / 2 / z + cam) / 44); for (let i = a; ; i++) { const x0 = (i * 44 - cam) * z + W / 2, x1 = ((i + 1) * 44 - cam) * z + W / 2; if (x0 > W) break; caja(c, css(S[((i % 2) + 2) % 2]), x0, y, x1 - x0 + 1, 1); } }
    caja(c, 'rgba(11,7,36,.5)', 0, hz, W, 1); caja(c, WORLDS[k.mundo].line, 0, hz + 5, W, 1);
    for (let i = 0; i < 20; i++) { const v = 8 + azar(i) * 12; caja(c, css(k.mota[i % k.mota.length], 0.7), (((azar(i * 7) * W - t * (14 + azar(i * 5) * 22)) % W) + W) % W, (((azar(i * 3) * H + t * v) % H) + H) % H, 1 + (i % 3 === 0 ? 1 : 0), 1); }
  };
  // the names go up a whole number of pixels of the screen in each picture: between two of them the letters would be blurred
  const nombres = box.querySelector<HTMLElement>('.rin'); let alto = 0, mira = 0;
  const sube = (t: number): void => { if (!nombres) return; if (t >= mira) { alto = nombres.offsetHeight; mira = t + 1; } const d = window.devicePixelRatio || 1; nombres.style.transform = `translateY(${-Math.round(((t % SUBEN) / SUBEN) * alto * d) / d}px)`; };
  let t = 0, antes = performance.now();
  const cuadro = (now: number): void => {
    if (!box.isConnected) return; requestAnimationFrame(cuadro); t += Math.min(0.1, Math.max(0, (now - antes) / 1000)); antes = now; li.ajusta(); sube(t);
    const c = li.c, W = li.W, H = li.H, n = Math.floor(t / TURNO), w = t - n * TURNO, u = clamp01((w - TURNO + 0.5) / 0.5);
    lugar(c, n, t); if (u > 0) { const X = (y: number): number => lerp(W + 30, -H * 0.36, sale(u)) + (H - y) * 0.3; recorte(c, 0, H, X, () => W, () => lugar(c, n + 1, t)); banda(c, 0, H, (y) => X(y) - 7, X, '#ffffff'); }
    const K = H >= 210 ? 2 : 1, paso = Math.min(33 * K, (W - 40) / 6.2), y = H - 9 * K, x0 = W / 2 + paso * 2.2, el = Math.floor(t / 2.6) % 6, s = t % 2.6;
    const empuja = Math.abs(Math.sin(t * 2.4)), bx = x0 + 24 * K + empuja * 15 * K; sombra(c, bx, y + 2, 5 * K, K, 0.4); balon(c, bx, y - 5 * K, 6, K, t * 7);
    // (from the first to the last: they all look ahead, so whoever comes behind covers a nape and never a face)
    gente.forEach((A, i) => {
      if (!A) return; const perro = i === 0, x = x0 - i * paso, salta = i === el && s < 0.5 ? Math.sin((s / 0.5) * Math.PI) * 9 * K : 0, m = perro ? cual(A, 'trot_right', 'walk_right', 'nk_gallop_right') : salta > 0 ? cual(A, 'banzai_right', 'jump_right') : cual(A, 'walk_right', 'run_right');
      sombra(c, x, y, Math.round((11 - salta * 0.1) * K), 2 * K, 0.4); pon(c, A, m, salta > 0 ? 3 : pose(m, t + i * 0.21), x, y - salta, K);
    });
  };
  requestAnimationFrame(cuadro);
}
