import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';

/** An icon as tools/build_icons.py writes it: a palette, and 8 bits per px or 4 if it has few colours. */
function lee(path: string): { w: number; h: number; colores: number; px: Uint8Array } {
  const d = readFileSync(path), w = d.readUInt32BE(16), h = d.readUInt32BE(20), bits = d[24], idat: Buffer[] = []; let colores = 0;
  if ((bits !== 8 && bits !== 4) || d[25] !== 3 || d[28] !== 0) throw new Error(`${path}: expected a palette of 4 or 8 bits, no interlace`);
  for (let o = 8; o < d.length;) { const n = d.readUInt32BE(o), t = d.toString('latin1', o + 4, o + 8); if (t === 'IDAT') idat.push(d.subarray(o + 8, o + 8 + n)); if (t === 'PLTE') colores = n / 3; o += 12 + n; }
  const raw = inflateSync(Buffer.concat(idat)), n = Math.ceil((w * bits) / 8), fila = new Uint8Array(n * h), px = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (n + 1)];
    for (let x = 0; x < n; x++) {
      const a = x ? fila[y * n + x - 1] : 0, b = y ? fila[(y - 1) * n + x] : 0, c = x && y ? fila[(y - 1) * n + x - 1] : 0, p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
      fila[y * n + x] = raw[y * (n + 1) + 1 + x] + (f === 1 ? a : f === 2 ? b : f === 3 ? (a + b) >> 1 : f === 4 ? (pa <= pb && pa <= pc ? a : pb <= pc ? b : c) : 0);
    }
    for (let x = 0; x < w; x++) px[y * w + x] = bits === 8 ? fila[y * n + x] : (fila[y * n + (x >> 1)] >> (x % 2 ? 0 : 4)) & 15;
  }
  return { w, h, colores, px };
}

const html = readFileSync('index.html', 'utf8'), man = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8')) as { icons: { src: string; sizes: string; purpose: string }[] };
const enlaces = [...html.matchAll(/<link rel="(apple-touch-icon|icon)"[^>]*sizes="(\d+)x\d+"[^>]*href="([^"]+)"/g)].map((m) => ({ para: m[1], lado: Number(m[2]), src: m[3] }));
const pide = [...enlaces, ...man.icons.map((i) => ({ para: i.purpose, lado: Number(i.sizes.split('x')[0]), src: i.src }))];

describe('icono de la app', () => {
  it('cada aparato pide el suyo y el archivo mide justo eso: uno que se achica sale suavizado', () => {
    expect(enlaces.filter((e) => e.para === 'apple-touch-icon').map((e) => e.lado).sort()).toEqual([152, 167, 180]);
    expect(man.icons.map((i) => i.purpose).sort()).toEqual(['any', 'any', 'maskable']);
    for (const p of pide) { const i = lee(`public/${p.src.split('?')[0]}`); expect([i.w, i.h], p.src).toEqual([p.lado, p.lado]); }
  });
  it('todos van con la misma versión, para que ningún aparato mezcle el viejo con el nuevo', () => {
    expect(new Set(pide.map((p) => p.src.split('?v=')[1])).size).toBe(1);
  });
  it('están hechos de cuadros enteros y de pocos colores planos', () => {
    for (const [f, n] of [['apple-touch-icon', 2], ['apple-touch-icon-167', 1], ['apple-touch-icon-152', 1], ['icon-32', 1], ['icon-192', 2], ['icon-512', 5], ['icon-maskable-512', 4]] as const) {
      const { w, h, colores, px } = lee(`public/icons/${f}.png`), cortes = [new Set<number>(), new Set<number>()];
      expect(colores, f).toBeLessThanOrEqual(64);
      // the lines where a colour changes are always a whole number of squares apart
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (x && px[y * w + x] !== px[y * w + x - 1]) cortes[0].add(x % n); if (y && px[y * w + x] !== px[(y - 1) * w + x]) cortes[1].add(y % n); }
      expect(cortes.map((c) => c.size), f).toEqual([1, 1]);
    }
  });
});
