import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { viste } from '../../src/view/outfit';

/** An indexed PNG of the new sheets, as the pixels a canvas would hand over. */
function abre(ruta: string): { w: number; h: number; px: Uint8ClampedArray } {
  const b = readFileSync(ruta); let p = 8, w = 0, h = 0, bits = 8; const datos: Buffer[] = []; let pal = Buffer.alloc(0), alfa = Buffer.alloc(0);
  while (p < b.length) {
    const n = b.readUInt32BE(p), t = b.toString('latin1', p + 4, p + 8), d = b.subarray(p + 8, p + 8 + n); p += 12 + n;
    if (t === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); bits = d[8]; } else if (t === 'PLTE') pal = Buffer.from(d); else if (t === 'tRNS') alfa = Buffer.from(d); else if (t === 'IDAT') datos.push(d);
  }
  const crudo = inflateSync(Buffer.concat(datos)), fila = Math.ceil((w * bits) / 8), px = new Uint8ClampedArray(w * h * 4); let antes = Buffer.alloc(fila);
  for (let y = 0, q = 0; y < h; y++) {
    const f = crudo[q++], l = Buffer.from(crudo.subarray(q, q + fila)); q += fila;
    for (let i = 0; i < fila; i++) {
      const a = i ? l[i - 1] : 0, u = antes[i], c = i ? antes[i - 1] : 0, e = a + u - c, pa = Math.abs(e - a), pb = Math.abs(e - u), pc = Math.abs(e - c);
      l[i] = (l[i] + (f === 1 ? a : f === 2 ? u : f === 3 ? (a + u) >> 1 : f === 4 ? (pa <= pb && pa <= pc ? a : pb <= pc ? u : c) : 0)) & 255;
    }
    for (let x = 0; x < w; x++) { const k = (l[Math.floor((x * bits) / 8)] >> (8 - bits - ((x * bits) % 8))) & ((1 << bits) - 1), o = (y * w + x) * 4; px[o] = pal[k * 3]; px[o + 1] = pal[k * 3 + 1]; px[o + 2] = pal[k * 3 + 2]; px[o + 3] = k < alfa.length ? alfa[k] : 255; }
    antes = l;
  }
  return { w, h, px };
}
const hex = (p: Uint8ClampedArray, i: number): string => `#${[p[i], p[i + 1], p[i + 2]].map((v) => v.toString(16).padStart(2, '0')).join('')}`;

describe('the outfits won in the Vitrina', () => {
  for (const who of ['papa', 'mama', 'sophie', 'alana', 'juandi']) for (const traje of ['arcoiris', 'estrellas']) it(`${who} in ${traje}: only his clothes change, never his face`, () => {
    const a = abre(`public/assets/nk/${who}.png`), antes = a.px.slice(); viste(a.px, a.w, a.h, 56, who, traje);
    const cambia = new Set<string>(), queda = new Set<string>(); let n = 0, aire = 0;
    for (let i = 0; i < a.px.length; i += 4) { if (antes[i + 3] < 8) { if (a.px[i + 3] !== antes[i + 3]) aire++; continue; } const c = hex(antes, i); if (hex(a.px, i) !== c) { cambia.add(c); n++; } else queda.add(c); }
    // the mouth, the tongue, the white of the eyes, the skin and the outline are nobody's cloth
    for (const c of ['#d92a42', '#ff8fa0', '#fdfcf6', '#140d12']) { expect(cambia.has(c), c).toBe(false); expect(queda.has(c), c).toBe(true); }
    expect(aire).toBe(0); expect(cambia.size).toBeLessThanOrEqual(8); expect(n).toBeGreaterThan(12000);
  }, 20000);
  it('the rainbow goes with the body: six colours, violet at the hem and red at the shoulders, also lying down', () => {
    const a = abre('public/assets/nk/papa.png'), antes = a.px.slice(), camisa = ['#2f6df5', '#1a3fae', '#6fa4ff']; viste(a.px, a.w, a.h, 56, 'papa', 'arcoiris');
    const color: Record<string, string> = {}; for (const [n, ...c] of [['rojo', '#ff4b4b', '#b81f3a', '#ff9c94'], ['naranja', '#ff9a2e', '#c25a10', '#ffc98a'], ['amarillo', '#ffe045', '#c79a14', '#fff3a6'], ['verde', '#3fd06a', '#17823f', '#9df0b4'], ['azul', '#3f9bff', '#1d55c0', '#9fd0ff'], ['violeta', '#a55bff', '#5f2bb8', '#d6b0ff']]) for (const x of c) color[x] = n;
    const meta = JSON.parse(readFileSync('public/assets/nk/papa.json', 'utf8')) as { cols: number; anims: Record<string, { seq: number[] }> };
    /** The colours of a pose, row by row (or column by column), without repeating. */
    const orden = (cuadro: number, tumbado: boolean): string[] => {
      const x0 = (cuadro % meta.cols) * 56, y0 = Math.floor(cuadro / meta.cols) * 56, vistos: string[] = [];
      for (let u = 0; u < 56; u++) for (let v = 0; v < 56; v++) { const i = tumbado ? ((y0 + v) * a.w + x0 + u) * 4 : ((y0 + u) * a.w + x0 + v) * 4; if (camisa.includes(hex(antes, i))) { const c = color[hex(a.px, i)]; if (!vistos.includes(c)) vistos.push(c); } }
      return vistos;
    };
    const TODOS = ['rojo', 'naranja', 'amarillo', 'verde', 'azul', 'violeta'];
    expect(orden(meta.anims.idle_down.seq[0], false)).toEqual(TODOS);
    // the pose of the fall in which he is longest: he lies on the grass
    const largo = (q: number): number => { let l = 56, r = 0, t = 56, b = 0; for (let y = 0; y < 56; y++) for (let x = 0; x < 56; x++) if (antes[((Math.floor(q / meta.cols) * 56 + y) * a.w + (q % meta.cols) * 56 + x) * 4 + 3] > 8) { l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y); } return (r - l) / (b - t); };
    const caido = [...meta.anims.fall_getup_right.seq].sort((p, q) => largo(q) - largo(p))[0]; expect(largo(caido)).toBeGreaterThan(1.3);
    const lado = orden(caido, true), k = lado.map((c) => TODOS.indexOf(c)); expect(lado.length).toBeGreaterThanOrEqual(4); expect(k.every((v, i) => !i || v > k[i - 1]) || k.every((v, i) => !i || v < k[i - 1]), lado.join()).toBe(true);
  }, 20000);
  it('a browser that moves the colours by a hair does not dress his eyes', () => {
    const a = abre('public/assets/nk/mama.png'), antes = a.px.slice(); let s = 7; const azar = (): number => { s = (s * 16807) % 2147483647; return s % 3 - 1; };
    for (let i = 0; i < a.px.length; i += 4) if (a.px[i + 3]) { a.px[i] += azar(); a.px[i + 1] += azar(); a.px[i + 2] += azar(); }
    viste(a.px, a.w, a.h, 56, 'mama', 'estrellas'); let ojos = 0, oro = 0, zapato = 0, bien = 0;
    for (let i = 0; i < a.px.length; i += 4) { const c = hex(antes, i), d = hex(a.px, i); if (c === '#fdfcf6') { ojos++; if (d === '#ffd447') oro++; } if (c === '#fdfcf0') { zapato++; if (d === '#ffd447') bien++; } }
    expect(ojos).toBeGreaterThan(1000); expect(oro).toBe(0); expect(bien).toBe(zapato);
  }, 20000);
});
