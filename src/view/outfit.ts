import Phaser from 'phaser';
import { getCast } from './cast';

/** The shirt colour of each family atlas (the athletes of the Nekketsu Olympic GG, base tone of their top; Juandi from the previous version): the pixels of that hue are the ones an outfit repaints. */
export const SHIRT: Record<string, string> = { papa: '#2a5bd7', mama: '#f4a5b5', sophie: '#3bb35a', alana: '#e8508f', juandi: '#0a47af' };
/** What each one wears in the new sheets, in exact colours: the shirt (its colour, its shade, its light), the star and the number, the socks and the shoes.
 *  No other pixel of the sheet has them (tools/nekketsu/cabezas.py), so an outfit never touches a mouth or an eye. */
const PRENDAS: Record<string, { camisa: string[]; estrella: string; medias?: string[]; zapatos: string[] }> = {
  papa: { camisa: ['#2f6df5', '#1a3fae', '#6fa4ff'], estrella: '#ffd242', zapatos: ['#fdfcf0', '#aab0c0'] },
  mama: { camisa: ['#ff86b2', '#d4568a', '#ffc0d8'], estrella: '#a81a55', zapatos: ['#fdfcf0', '#aab0c0'] },
  sophie: { camisa: ['#2cc46a', '#128040', '#86ecac'], estrella: '#ffd242', medias: ['#2cc470', '#128046'], zapatos: ['#ffc931', '#c8860e'] },
  alana: { camisa: ['#ff3fa4', '#b8176c', '#ff9fd0'], estrella: '#ffd242', zapatos: ['#ff3faa', '#b81772'] },
  juandi: { camisa: ['#2158e4', '#112f86', '#6c98ff'], estrella: '#ffd242', zapatos: ['#ff4a42', '#a8201e'] },
};
/** The rainbow from the hem to the shoulders, each colour with its shade and its light. */
const FRANJAS = [['#a55bff', '#5f2bb8', '#d6b0ff'], ['#a55bff', '#5f2bb8', '#d6b0ff'], ['#3f9bff', '#1d55c0', '#9fd0ff'], ['#3fd06a', '#17823f', '#9df0b4'], ['#ffe045', '#c79a14', '#fff3a6'], ['#ff9a2e', '#c25a10', '#ffc98a'], ['#ff4b4b', '#b81f3a', '#ff9c94']];
/** The night sky, and where its stars are: how far from the hem and from the middle of the body. They twinkle from one pose to the next. */
const NOCHE = ['#26339a', '#151b5e', '#5468e0'], ESTRELLAS: [number, number][] = [[1, -5], [2, 6], [6, -3], [5, 5], [3, -8], [6, 1], [4, 9], [0, 2]];

const hsv = (r: number, g: number, b: number): [number, number, number] => {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60 + 360) % 360, mx ? d / mx : 0, mx / 255];
};
const hexRgb = (h: string): [number, number, number] => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const rgb = (h: number, s: number, v: number): [number, number, number] => {
  const c = v * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = v - c;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
};

/** Dresses a whole new sheet, cell by cell: only cloth changes. The bands and the stars go with the body, from the hem towards the head, so they do not slide
 *  when he breathes and they lie down with him when he falls. */
export function viste(px: Uint8ClampedArray, w: number, h: number, cell: number, who: string, outfit: string): void {
  const P = PRENDAS[who]; if (!P) return;
  const num = (x: string): number => parseInt(x.slice(1), 16), que = new Map<number, number>(), arco = outfit === 'arcoiris';   // (0 1 2: the shirt, 3: the star, 4 5: the socks, 6 7: the shoes)
  P.camisa.forEach((x, i) => que.set(num(x), i)); que.set(num(P.estrella), 3); P.medias?.forEach((x, i) => que.set(num(x), 4 + i)); P.zapatos.forEach((x, i) => que.set(num(x), 6 + i));
  // (a browser that hides who you are moves the colours it hands over by a hair: the nearest one will do)
  const cerca = new Map(que), prenda = (c: number): number => { let k = cerca.get(c); if (k === undefined) { k = -1; for (const [o, v] of que) if (Math.abs((o >> 16) - (c >> 16)) < 3 && Math.abs(((o >> 8) & 255) - ((c >> 8) & 255)) < 3 && Math.abs((o & 255) - (c & 255)) < 3) k = v; cerca.set(c, k); } return k; };
  const F = FRANJAS.map((f) => f.map(hexRgb)), N = NOCHE.map(hexRgb), ORO = [hexRgb('#ffd447'), hexRgb('#c98a12')], BLANCO = [hexRgb('#ffffff'), hexRgb('#bcc3da')];
  const cols = Math.floor(w / cell), n = cols * Math.floor(h / cell);
  for (let q = 0; q < n; q++) {
    const x0 = (q % cols) * cell, y0 = Math.floor(q / cols) * cell; let tx = 0, ty = 0, tn = 0, sx = 0, sy = 0, sn = 0, l = cell, r = 0, t = cell, b = 0; const ropa: [number, number, number, number][] = [];
    for (let y = 0; y < cell; y++) for (let x = 0; x < cell; x++) {
      const i = ((y0 + y) * w + x0 + x) * 4; if (px[i + 3] < 8) continue; tx += x; ty += y; tn++;
      const k = prenda((px[i] << 16) | (px[i + 1] << 8) | px[i + 2]); if (k < 0) continue; ropa.push([i, k, x, y]);
      if (k < 3) { sx += x; sy += y; sn++; l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y); }
    }
    const mx = sn ? sx / sn : 0, my = sn ? sy / sn : 0, dx = tn ? tx / tn - mx : 0, dy = tn ? ty / tn - my : 0, pie = Math.abs(dy) >= Math.abs(dx);   // (the head weighs more than all the rest: that is where it is)
    for (const [i, k, x, y] of ropa) {
      let c: number[] | null = null;
      if (k < 3) {
        const d = pie ? (dy <= 0 ? b - y : y - t) : dx > 0 ? x - l : r - x, lado = Math.round(pie ? x - mx : y - my);
        c = arco ? F[Math.min(d, F.length - 1)][k] : N[k];
        if (!arco) { const e = ESTRELLAS.findIndex(([a, o]) => a === d && o === lado); if (e >= 0) c = (q + e) % 3 ? ORO[0] : N[2]; }
      } else if (k === 3) c = arco ? BLANCO[0] : ORO[0];
      else if (k < 6) c = arco ? BLANCO[k - 4] : N[k - 4];
      else if (!arco) c = ORO[k - 6];
      if (c) { px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; }
    }
  }
}

/** Makes (once) the atlas `<key>_<outfit>`: the family member dressed as a rainbow or as a night sky with gold stars, keeping the light and shade of
 *  every pixel so the drawing stays the same. Returns the key to use. */
export function outfitAtlas(scene: { textures: Phaser.Textures.TextureManager }, key: string, art: string, outfit: string): string {
  const out = `${key}_${outfit}`, nk = getCast() === 'nuevos', shirt = SHIRT[art];
  if (!shirt || (outfit !== 'arcoiris' && outfit !== 'estrellas')) return key;
  if (scene.textures.exists(out)) return out;
  const src = scene.textures.get(key).getSourceImage() as HTMLImageElement | HTMLCanvasElement;
  const cell = scene.textures.getFrame(key, 0)?.width ?? 32;
  const w = src.width, h = src.height, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const c = cv.getContext('2d', { willReadFrequently: true })!; c.drawImage(src, 0, 0);
  const img = c.getImageData(0, 0, w, h), px = img.data;
  if (nk) viste(px, w, h, cell, art, outfit);
  const [sh, ss] = hsv(...hexRgb(shirt));
  if (!nk) for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < 8) continue;
    const [hh, s, v] = hsv(px[i], px[i + 1], px[i + 2]);
    let dh = Math.abs(hh - sh); dh = Math.min(dh, 360 - dh);
    if (dh > 20 || s < ss * 0.45 || v < 0.12) continue;
    const p = i / 4, x = p % w, y = Math.floor(p / w), cy = y % cell;
    let r: [number, number, number];
    if (outfit === 'arcoiris') r = rgb((Math.floor(cy / 2) * 50) % 360, 0.75, Math.min(1, v * 1.15));
    else r = (x * 7 + y * 13) % 19 === 0 ? [255, 228, 92] : rgb(232, 0.65, Math.min(1, v * 0.55));
    px[i] = r[0]; px[i + 1] = r[1]; px[i + 2] = r[2];
  }
  c.putImageData(img, 0, 0);
  scene.textures.addSpriteSheet(out, cv as unknown as HTMLImageElement, { frameWidth: cell, frameHeight: cell });
  return out;
}

interface Uniforms { kits: Record<string, [string, string]>; clothes: Record<string, { top: string[]; bot: string[] }> }

/** Makes (once) the atlas `<key>_uni`: a rival in the kit of his kingdom. The rivals wear each his own clothes and are hard to tell from the
 *  family at a glance; `uniformes.json` (tools/build_uniformes.py) says which exact colours of each sheet are clothes, the top and the bottom.
 *  Those are repainted with the two colours of the kit, the darkest tone of what he wore as its shade and the lightest as its light, so the
 *  folds stay. On a figure that stands, the top of it (the head) is left alone: the white of an eye is the white of a shirt. */
export function uniformAtlas(scene: Phaser.Scene, key: string, art: string): string {
  const out = `${key}_uni`, data = scene.cache.json.get('uniformes') as Uniforms | undefined;
  if (getCast() === 'nuevos') return key;   // (the new ones are already drawn in the kit of their kingdom)
  const cl = data?.clothes[art], kit = data?.kits[art.split('_')[1] ?? ''];
  if (!cl || !kit || (!cl.top.length && !cl.bot.length)) return key;
  if (scene.textures.exists(out)) return out;
  const src = scene.textures.get(key).getSourceImage() as HTMLImageElement | HTMLCanvasElement;
  const cell = scene.textures.getFrame(key, 0)?.width ?? 48;
  const w = src.width, h = src.height, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const c = cv.getContext('2d', { willReadFrequently: true })!; c.drawImage(src, 0, 0);
  const img = c.getImageData(0, 0, w, h), px = img.data, map = new Map<number, [number, number, number]>();
  [cl.top, cl.bot].forEach((list, k) => {
    const cs = list.map(hexRgb), lum = cs.map((q) => (0.3 * q[0] + 0.59 * q[1] + 0.11 * q[2]) / 255), lo = Math.min(...lum), hi = Math.max(...lum);
    const kn = hexRgb(kit[k]), [kh, ks, kv] = hsv(kn[0], kn[1], kn[2]);
    cs.forEach((q, i) => {
      const u = hi - lo > 0.04 ? (lum[i] - lo) / (hi - lo) : 0.7;
      map.set((q[0] << 16) | (q[1] << 8) | q[2], rgb(kh, ks * (1 - (0.3 * Math.max(0, u - 0.75)) / 0.25), kv * (0.58 + 0.42 * u)));
    });
  });
  for (let fy = 0; fy < h; fy += cell) for (let fx = 0; fx < w; fx += cell) {
    // the box of what is drawn in this cell: if he stands (taller than wide) his head is the top 46 % of it
    let x0 = cell, x1 = -1, y0 = cell, y1 = -1;
    for (let y = 0; y < cell; y++) for (let x = 0; x < cell; x++) if (px[((fy + y) * w + fx + x) * 4 + 3] > 127) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) continue;
    const from = y1 - y0 > (x1 - x0) * 1.1 ? y0 + Math.round((y1 - y0 + 1) * 0.46) : y0;
    for (let y = from; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = ((fy + y) * w + fx + x) * 4; if (px[i + 3] < 128) continue;
      const r = map.get((px[i] << 16) | (px[i + 1] << 8) | px[i + 2]);
      if (r) { px[i] = r[0]; px[i + 1] = r[1]; px[i + 2] = r[2]; }
    }
  }
  c.putImageData(img, 0, 0);
  scene.textures.addSpriteSheet(out, cv as unknown as HTMLImageElement, { frameWidth: cell, frameHeight: cell });
  return out;
}
