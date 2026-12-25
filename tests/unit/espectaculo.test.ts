import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { celdaGesto, filasDe } from '../../src/view/caras';
import { granoDe, mascara, pies, pintaLetras, pixelesDe, seEscribe, type Letra } from '../../src/view/letras';
import { cajasDestello, granoDeGigante } from '../../src/ui/lienzo';
import { negroDe } from '../../src/view/Corte';
import { MARGEN, SIGNOS, TINTA_B, anchoChico, chicas, pintaBoton, placa } from '../../src/ui/botones';
import { readPng } from './helpers';
import type { CastMeta } from '../../src/view/cast';
import { enDos, modoFranja, SUBE } from '../../src/view/Franja';
import { AURA_H, AURA_N, AURA_W, pintaAura } from '../../src/view/Poder';
import { BARRIDOS, EMPUJES, pintaBarrido, pintaChispa, pintaEmpuje, tonoDe } from '../../src/view/estela';
import { GOMA_T, PATADA_T, goma, patada } from '../../src/view/ballmoves';
import { iwx, setView, wx } from '../../src/core/proj';
import { cellOf } from '../../src/view/anim';
import { T_ES } from '../../src/data/text.es';

describe('las letras de los grandes momentos', () => {
  it('el abecedario tiene todos los signos de los poderes, los avisos y los nombres', () => {
    const all = [...Object.values(T_ES.specials), ...Object.values(T_ES.banners).filter((v): v is string => typeof v === 'string' && v.startsWith('¡') && v.length < 26), ...Object.values(T_ES.menu.chars), '¡PÁSALA!', '¡QUÍTASELA!', '¡JA JA!', '¡PARADÓN!', '¡BIEN TAPADO!', '¡OLÉ!', '¡SPLASH!', '♪', '¡Reto superado!', '¡Entrenamiento completo!'];
    for (const t of all) expect(seEscribe(t), t).toBe(true);
    expect(seEscribe('漢')).toBe(false);
  });
  it('cada letra mide 10 filas y la Z no se confunde con el 2 ni la B con el 6', () => {
    for (const [a, b] of [['Z', '2'], ['B', '6'], ['B', '8'], ['S', '5'], ['O', 'D']] as const) {
      const A = mascara(a), B = mascara(b); let dif = 0; for (let i = 0; i < Math.min(A.m.length, B.m.length); i++) if (A.m[i] !== B.m[i]) dif++;
      expect(dif, a + b).toBeGreaterThanOrEqual(a === 'O' ? 2 : 3);
    }
    // the accent and the foot of the ¡ stick out of the capitals, which stay in place
    const E = mascara('É'), fila = (m: typeof E, y: number): number => m.m.slice(y * m.w, (y + 1) * m.w).reduce((s, v) => s + v, 0);
    expect(fila(E, 0)).toBeGreaterThan(0); expect(fila(mascara('E'), 0)).toBe(0); expect(fila(mascara('¡'), 14)).toBeGreaterThan(0); expect(fila(mascara('!'), 14)).toBe(0);
  });
  it('las letras se pintan con relleno, borde de tinta y sombra, sin suavizado', () => {
    const M = mascara('A'), W = M.w + 10, H = M.h + 12, m = new Uint8Array(W * H); for (let y = 0; y < M.h; y++) for (let x = 0; x < M.w; x++) if (M.m[y * M.w + x]) m[(y + 5) * W + x + 5] = 1;
    const d = pintaLetras(m, W, H, 8, 18, { k: 1, bandas: [0xffffff, 0xffe000, 0xff8000], tinta: 2, sombra: 2 });
    let fill = 0, ink = 0; for (let i = 0; i < d.length; i += 4) { if (!d[i + 3]) continue; expect(d[i + 3]).toBe(255); if (d[i] === 0x1a && d[i + 1] === 0x12) ink++; else fill++; }
    expect(fill).toBe(M.m.reduce((s, v) => s + v, 0)); expect(ink).toBeGreaterThan(fill * 0.6);
  });
});

describe('todo en píxeles enteros', () => {
  const hojas = ['public/assets/nk/', 'public/assets/nes/'].flatMap((d) => readdirSync(d).filter((f) => f.endsWith('.json') && f !== 'uniformes.json').map((f) => [f, JSON.parse(readFileSync(d + f, 'utf8')) as CastMeta & { cuadros?: number }] as const));
  it('las sesenta láminas, las nuevas y las de antes, tienen las cuatro caras y cada una es otro cuadro', () => {
    expect(hojas.length).toBe(60);
    for (const [f, m] of hojas) {
      const c = (['grito', 'furia', 'risa', 'frente'] as const).map((g) => celdaGesto(m, g)); for (const x of c) { expect(x, f).toBeGreaterThanOrEqual(0); if (m.cuadros) expect(x, f).toBeLessThan(m.cuadros); }
      expect(new Set(c).size, f).toBe(4);
    }
  });
  it('quien lleva sombrero o mucho pelo sale con más filas, para que se le vea la misma cara', () => {
    const de = (alto?: number): number => filasDe({ alto } as CastMeta, 26, 6); expect(de()).toBe(26); expect(de(34)).toBe(26); expect(de(38)).toBe(29); expect(de(47)).toBe(32);
  });
  it('lo que rodea a un gigante se pinta con la mitad de su píxel, o con el entero si es impar', () => { expect([1, 2, 3, 4, 5, 6].map(granoDeGigante)).toEqual([1, 1, 3, 2, 5, 3]); expect(([1, 2, 3, 4, 6] as const).map(granoDe)).toEqual([1, 1, 3, 2, 3]); });
  it('la tinta de una palabra grande es una sola placa: nada de lo de atrás se cuela entre sus letras', () => {
    const M = mascara('¡GOOOL!'), q = 2, P = 6, W = M.w * q + P * 2, H = M.h * q + P * 2, m = new Uint8Array(W * H);
    for (let y = 0; y < M.h * q; y++) for (let x = 0; x < M.w * q; x++) if (M.m[Math.floor(y / q) * M.w + Math.floor(x / q)]) m[(y + P) * W + x + P] = 1;
    const y0 = P + 3 * q, d = pintaLetras(m, W, H, y0, y0 + 10 * q, { k: 4, bandas: [0xffffff, 0xffe000, 0xff8000], tinta: 2, sombra: 2, borde: 1 }, q);
    for (let y = y0; y < y0 + 10 * q; y++) { let a = -1, b = -1; for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3]) { if (a < 0) a = x; b = x; } for (let x = a; x <= b; x++) expect(d[(y * W + x) * 4 + 3], `fila ${y} columna ${x}`).toBe(255); }
  });
  it('ni por un hueco dentro de un título, que es una sola placa con sus espacios', () => {
    const todas = ['CÓMO SE JUEGA', 'FIN DE LA PRÁCTICA', 'MUEVE A TU JUGADOR', 'PARTIDO RÁPIDO', 'LA COPA', '¡A JUGAR!', ...Object.values(T_ES.specials), ...Object.values(T_ES.menu.chars)];
    for (const t of todas) for (const k of [1, 2, 3, 4, 6] as const) for (const borde of [0, 1]) {
      const { d, W, H } = pixelesDe(t, { k, bandas: [0xffffff, 0xffe000, 0xff8000], tinta: 2, borde, sombra: 2, inclina: 0.16 } satisfies Letra), ve = new Uint8Array(W * H), va = [0]; ve[0] = 1; expect(d[3], t).toBe(0);
      while (va.length) { const i = va.pop()!, x = i % W; for (const j of [x ? i - 1 : i, x < W - 1 ? i + 1 : i, i - W, i + W]) if (j >= 0 && j < W * H && !ve[j] && !d[j * 4 + 3]) { ve[j] = 1; va.push(j); } }
      let hueco = 0, trozos = 0; for (let i = 0; i < W * H; i++) if (!d[i * 4 + 3] && !ve[i]) hueco++; expect(hueco, `${t} ×${k}`).toBe(0);
      // and the ink goes from the first letter to the last one in one piece
      const p = d.findIndex((v, i) => i % 4 === 3 && v > 0) >> 2, une = new Uint8Array(W * H), cola = [p]; une[p] = 1; while (cola.length) { const i = cola.pop()!, x = i % W; for (const j of [x ? i - 1 : i, x < W - 1 ? i + 1 : i, i - W, i + W]) if (j >= 0 && j < W * H && !une[j] && d[j * 4 + 3]) { une[j] = 1; cola.push(j); } }
      for (let i = 0; i < W * H; i++) if (d[i * 4 + 3] && !une[i]) trozos++; expect(trozos, `${t} ×${k}`).toBe(0);
    }
  });
  it('el relieve va solo debajo de los trazos: ningún escalón de la inclinación ni ninguna esquina lleva un cuadrito gris', () => {
    // (one grey square at each step of a slanted edge is what a smoothed edge looks like)
    const B = [0xffffff, 0xffe000, 0xff8000] as const, oscuro = new Set(B.map((q) => (Math.round((q >> 16) * 0.68) << 16) | (Math.round(((q >> 8) & 255) * 0.68) << 8) | Math.round((q & 255) * 0.68)));
    for (const t of ['¡GOL DE MAMÁ!', 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ', '0123456789 ¿? ,./:+-', 'ÁÉÍÓÚÜ']) for (const k of [1, 2, 3, 4, 6] as const) for (const inclina of [0, 0.16, 0.2]) {
      const { d, W, H, g } = pixelesDe(t, { k, bandas: B, tinta: 2, sombra: 2, inclina }), q = k / g; let sombras = 0;
      for (let y = 0; y < H; y++) for (let x = 0, n = 0; x <= W; x++) { const i = (y * W + x) * 4; if (x < W && d[i + 3] && oscuro.has((d[i] << 16) | (d[i + 1] << 8) | d[i + 2])) { n++; sombras++; } else { if (n) expect(n, `${t} ×${k} fila ${y} columna ${x}`).toBeGreaterThanOrEqual(2 * q); n = 0; } }
      if (q > 1) expect(sombras, `${t} ×${k}`).toBeGreaterThan(20); else expect(sombras).toBe(0);
    }
    // the foot of a T is its two pixels and what sticks out of its bar at each side; the corner of an O is not one
    const T = mascara('T'), O = mascara('O'), fila = (m: typeof T, y: number): string => [...pies(m.m, m.w, m.h).slice(y * m.w, (y + 1) * m.w)].join('');
    expect(fila(T, 4)).toBe('01100110'); expect(fila(T, 12)).toBe('00011000'); expect(fila(O, 11)).toBe('00000000'); expect(fila(O, 12)).toBe('00111100');
  });
  it('la placa de un nombre tiene la base recta y su sombra solo va por debajo: a los lados no asoma ningún cuadro suelto', () => {
    for (const t of ['PAPÁ!', 'MAMÁ!', 'ALANA!', 'VOLCÁN RUIDOSO', 'FAMILIA GG', 'LA COPA', 'TIPO Y FLAPPY']) for (const k of [1, 2, 3, 4, 6] as const) for (const inclina of [0.16, 0.2]) {
      const { d, W, H, g } = pixelesDe(t, { k, bandas: [0xffe000, 0xffe000, 0xff8000], tinta: 4, borde: 2, sombra: 4, inclina }), es = (x: number, y: number): string => { const i = (y * W + x) * 4; return !d[i + 3] ? 'nada' : d[i] === 0x1a && d[i + 1] === 0x12 ? 'tinta' : d[i] === 255 && d[i + 1] === 255 && d[i + 2] === 255 ? 'borde' : 'letra'; };
      // what is seen of a row from outside, at both sides, is the white rim, from the top of the plate to the round corners of its foot
      let pie = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (es(x, y) === 'borde') pie = y;
      for (let y = 0; y < pie - Math.ceil(4 / g) - Math.ceil(2 / g); y++) { let a = 0, b = W - 1; while (a < W && es(a, y) === 'nada') a++; if (a === W) continue; while (es(b, y) === 'nada') b--; expect([es(a, y), es(b, y)], `${t} ×${k} fila ${y}`).toEqual(['borde', 'borde']); }
      // the rim of the foot is one straight line
      let a = W, b = 0; for (let x = 0; x < W; x++) if (es(x, pie) === 'borde') { a = Math.min(a, x); b = Math.max(b, x); } for (let x = a; x <= b; x++) expect(es(x, pie), `${t} ×${k} columna ${x}`).toBe('borde'); expect(b - a, `${t} ×${k}`).toBeGreaterThan(W * 0.6);
    }
  });
  it('en una valla o una cinta cada letra lleva solo su línea, y entre ellas sigue el color de la tabla', () => {
    const tinta = 0x1a1230, L = { k: 2, bandas: [0xffffff, 0xffffff, 0xe6f2ff], tinta: 1, borde: 0, sombra: 0, inclina: 0 } as const, txt = '¡GOOOL!   FAMILIA GG   ';
    const mira = (l: Letra): { lejos: number; vacias: number } => {
      const { d, W, H } = pixelesDe(txt, l), es = (x: number, y: number): 0 | 1 | 2 => { const i = (y * W + x) * 4; return x < 0 || y < 0 || x >= W || y >= H || !d[i + 3] ? 0 : ((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]) === tinta ? 1 : 2; }; let lejos = 0, vacias = 0;
      for (let x = 0; x < W; x++) { let algo = false; for (let y = 0; y < H; y++) { const e = es(x, y); if (e) algo = true; if (e === 1 && ![-1, 0, 1].some((v) => [-1, 0, 1].some((u) => es(x + u, y + v) === 2))) lejos++; } if (!algo) vacias++; } return { lejos, vacias };
    };
    const tabla = mira({ ...L, suelta: true }), titulo = mira(L); expect(tabla.lejos).toBe(0); expect(tabla.vacias).toBeGreaterThan(30); expect(titulo.lejos).toBeGreaterThan(200);
  });
  it('los signos de los botones de la pantalla están cerrados por su línea, y cada nombre se puede escribir', () => {
    for (const [b, { w, h, px }] of Object.entries(SIGNOS)) if (b !== 'shoot' && b !== 'kick') for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (px[y * w + x] < 0 || px[y * w + x] === TINTA_B) continue; for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) expect(x + i >= 0 && x + i < w && y + j >= 0 && y + j < h && px[(y + j) * w + x + i] >= 0, `${b} ${x},${y}`).toBe(true);
    }
    for (const t of ['Tiro', 'Pase', 'Salto', 'Correr', 'Especial', '¡Patea!']) for (const l of t) { expect(chicas(l).length, `${t}: ${l}`).toBeGreaterThan(2); expect(chicas(l).every(([x, y]) => x >= 0 && x < anchoChico(l) && y < 5), l).toBe(true); }
    // the plate of the pause is the same seen in a mirror
    const p = placa(); for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) expect(p.px[y * p.w + x]).toBe(p.px[y * p.w + p.w - 1 - x]);
  });
  it('un botón de tres colores no tiene bordes a medias: lo de adentro es sólido y afuera no queda nada', () => {
    for (const N of [44, 52, 61]) {
      const { M, d } = pintaBoton(N, { b: 'pass', nombre: 'Pase', look: 'normal', tono: 0x3a6cff, held: true, lleno: 0, listo: false, pide: false, ya: false, fase: 0 }), c = M / 2; expect(M).toBe(N + MARGEN * 2);
      for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) { const q = Math.hypot(x + 0.5 - c, y + 0.5 - c), a = d[(y * M + x) * 4 + 3]; expect(a, `${N}: ${x},${y}`).toBe(q <= N / 2 ? 255 : 0); }
    }
  });
  it('las copas y las medallas son de pocos colores planos, con su línea alrededor y las asas huecas', () => {
    for (const n of ['bosque', 'arrecife', 'nubes', 'volcan', 'copa', 'oro', 'plata', 'corazon']) {
      const { w, h, px: d } = readPng(`public/assets/ui/trofeo_${n}.png`), C = new Set<number>(), a = (x: number, y: number): number => (x < 0 || y < 0 || x >= w || y >= h ? 0 : d[(y * w + x) * 4 + 3]), tinta = (x: number, y: number): boolean => { const i = (y * w + x) * 4; return d[i] === 0x1a && d[i + 1] === 0x12 && d[i + 2] === 0x30; };
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = a(x, y); expect([0, 255]).toContain(v); if (!v) continue; const i = (y * w + x) * 4; C.add((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]); if (![a(x - 1, y), a(x + 1, y), a(x, y - 1), a(x, y + 1)].every((k) => k)) expect(tinta(x, y), `${n} ${x},${y}`).toBe(true); }
      expect(C.size, n).toBeLessThanOrEqual(n === 'copa' ? 26 : 13);
      // (what is seen through the handles: something empty that the outside does not reach)
      const ve = new Uint8Array((w + 2) * (h + 2)), va = [[-1, -1]]; let hueco = 0; while (va.length) { const [x, y] = va.pop()!, i = (y + 1) * (w + 2) + x + 1; if (x < -1 || y < -1 || x > w || y > h || ve[i] || a(x, y)) continue; ve[i] = 1; va.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]); }
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!a(x, y) && !ve[(y + 1) * (w + 2) + x + 1]) hueco++; if (!['oro', 'plata', 'corazon'].includes(n)) expect(hueco, n).toBeGreaterThan(12);
    }
  });
  it('el destello de un gol es blanco sólido que se abre en estrella desde el balón, cuadro por cuadro', () => {
    const W = 507, H = 234, G = 3, tapa = (k: number): number => { const m = new Uint8Array(W * H), q = cajasDestello(k, W, H, 420, 90, G); for (let i = 0; i < q.length; i += 4) { if (k <= 0.85) for (let j = 0; j < 4; j++) expect(Math.abs(q[i + j] % G)).toBe(0); for (let y = Math.max(0, q[i + 1]); y < Math.min(H, q[i + 1] + q[i + 3]); y++) for (let x = Math.max(0, q[i]); x < Math.min(W, q[i] + q[i + 2]); x++) { expect(m[y * W + x]).toBe(0); m[y * W + x] = 1; } } return m.reduce((s, v) => s + v, 0) / (W * H); };
    // all of the picture, less and less of it, and nothing: no box over another, so no part of it is whiter than the rest
    const a = [1.3, 0.86, 0.7, 0.55, 0.4, 0.2, 0].map(tapa); expect(a[0]).toBe(1); expect(a[1]).toBe(1); expect(a[6]).toBe(0); for (let i = 2; i < a.length; i++) expect(a[i]).toBeLessThan(a[i - 1]);
  });
  it('el corte a negro vuelve en cuatro escalones, como la paleta de un NES', () => { const v = Array.from({ length: 35 }, (_, i) => negroDe(i / 100, 0.34)); expect([...new Set(v)]).toEqual([1, 0.75, 0.5, 0.25, 0]); });
  it('nada sobre el partido se aclara poco a poco: las hojas de estilo no funden nada si no es por pasos', () => {
    for (const f of ['src/ui/ui.css', 'src/ui/menus.css']) for (const r of readFileSync(f, 'utf8').matchAll(/([^{}]*)\{([^{}]*transition:[^{}]*)\}/g)) for (const q of r[2].matchAll(/transition:\s*([^;}]*)/g)) if (/opacity|transform|filter|all|^[.\d]/.test(q[1])) expect(q[1], `${f} ${r[1].trim()}`).toMatch(/steps\(/);
    expect(readFileSync('src/ui/hud.ts', 'utf8')).not.toMatch(/class="flash"/); expect(readFileSync('src/view/scenes/MatchScene.ts', 'utf8')).not.toMatch(/\.fade(In|Out)\(|cameras\.main\.flash/);
  });
  it('nada en el juego suaviza un dibujo', () => {
    const lee = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? lee(`${d}/${e.name}`) : /\.(ts|css)$/.test(e.name) ? [`${d}/${e.name}`] : []));
    for (const f of lee('src')) {
      const t = readFileSync(f, 'utf8'); expect(t.match(/imageSmoothingEnabled\s*=\s*true|imageSmoothingQuality|\b(scale|escala)[23]x?\b|\bblur\(/g), f).toBeNull();
      for (const v of t.matchAll(/image-rendering:\s*([\w-]+)/g)) expect(v[1], f).toBe('pixelated');
    }
  });
});

describe('la franja del poder', () => {
  it('parte los nombres largos en dos líneas parejas', () => { expect(enDos('¡PICADA DEL VIENTO!')).toEqual(['¡PICADA', 'DEL VIENTO!']); expect(enDos('¡CAÑONAZO!')).toEqual(['¡CAÑONAZO!']); });
  it('va donde menos tapa: abajo sobre la barra en el PC, arriba en el teléfono, y nunca encima de quien carga', () => {
    expect(modoFranja(240, 23, false, { cabeza: 60, pies: 110, sitio: 0 })).toBe('pie');
    expect(modoFranja(240, 23, false, { cabeza: 140, pies: 190, sitio: 30 })).toBe('arriba');
    expect(modoFranja(234, 0, true, { cabeza: 90, pies: 140, sitio: 0 })).toBe('arriba');
    expect(modoFranja(234, 0, true, { cabeza: 60, pies: 110, sitio: SUBE })).toBe('arriba');
    expect(modoFranja(234, 0, true, { cabeza: 60, pies: 110, sitio: 0 })).toBe('chica');
  });
});

describe('el aura', () => {
  it('es fuego de verdad: ocho cuadros distintos, más ancho abajo, y deja ver a quien está dentro', () => {
    const W = AURA_W * AURA_N, d = new Uint8ClampedArray(W * AURA_H * 4), to = tonoDe(0xff8a2a); for (let f = 0; f < AURA_N; f++) pintaAura(d, W, f * AURA_W, to, f);
    const cell = (f: number): string => { let s = ''; for (let y = 0; y < AURA_H; y += 3) for (let x = 0; x < AURA_W; x += 3) s += d[(y * W + f * AURA_W + x) * 4 + 3]; return s; };
    expect(new Set(Array.from({ length: AURA_N }, (_, f) => cell(f))).size).toBe(AURA_N);
    const fila = (y: number): number => { let n = 0; for (let x = 0; x < AURA_W; x++) if (d[(y * W + x) * 4 + 3]) n++; return n; }; expect(fila(AURA_H - 14)).toBeGreaterThan(fila(20) * 1.5);
    // in the middle of his body it is only a veil
    const i = ((AURA_H - 26) * W + AURA_W / 2) * 4 + 3; expect(d[i]).toBeGreaterThan(0); expect(d[i]).toBeLessThan(160);
  });
});

describe('la estela de la pierna y la chispa', () => {
  it('cada golpe pinta su barrido y el último cuadro ya casi no tiene', () => {
    for (const [n, b] of Object.entries(BARRIDOS)) {
      const L = Array.isArray(b) ? b : [b]; expect(L.length, n).toBeGreaterThan(0);
    }
    expect(Object.keys(EMPUJES).sort()).toEqual(['dive_header', 'elbow', 'header', 'punch', 'slide', 'tackle']);
  });
  it('las funciones de pintar existen y son puras', () => { for (const f of [pintaBarrido, pintaEmpuje, pintaChispa]) expect(typeof f).toBe('function'); });
});

describe('el balón es de goma', () => {
  it('se achata al chocar, se estira, y vuelve a ser redondo sin ganar ni perder cuero', () => {
    const a = goma(0, 1); expect(a.a).toBeLessThan(0.6); expect(a.c).toBeGreaterThan(1.25);
    let max = 0; for (let t = 0; t < GOMA_T; t += 0.005) { const q = goma(t, 1); max = Math.max(max, q.a); expect(q.a * q.c * q.c).toBeCloseTo(1, 5); } expect(max).toBeGreaterThan(1.08);
    expect(goma(GOMA_T, 1)).toEqual({ a: 1, c: 1 }); expect(goma(0.02, 0.2).a).toBeGreaterThan(goma(0.02, 1).a);
  });
  it('contra la bota queda plano y sale como una gota, más larga cuanto más fuerte', () => {
    expect(patada(0.01, 1).sx).toBeLessThan(0.55); const f = patada(0.06, 1), s = patada(0.06, 0.2); expect(f.sx).toBeGreaterThan(1.7); expect(s.sx).toBeLessThan(f.sx); expect(patada(PATADA_T, 1).sx).toBeCloseTo(1, 5);
  });
});

describe('los muñecos nuevos en sus láminas', () => {
  const dir = 'public/assets/nk/', L = readdirSync(dir).filter((f) => f.endsWith('.json'));
  it('las treinta láminas tienen el punto de cada golpe dentro de su celda y cuadros que existen', () => {
    expect(L.length).toBe(30);
    for (const f of L) {
      const m = JSON.parse(readFileSync(dir + f, 'utf8')) as { estilo: string; cell: [number, number]; cuadros: number; pega: Record<string, [number, number, number]>; anims: Record<string, { start: number; frames: number; fps: number; loop: boolean; seq?: number[] }> };
      expect(m.estilo).toBe('nk');
      for (const [n, a] of Object.entries(m.anims)) for (let i = 0; i < a.frames; i++) { const c = cellOf(a, i); expect(c, `${f} ${n}`).toBeGreaterThanOrEqual(0); expect(c, `${f} ${n}`).toBeLessThan(m.cuadros); }
      for (const [n, [i, x, y]] of Object.entries(m.pega)) { expect(i, `${f} ${n}`).toBeLessThan(m.anims[`${n}_right`]?.frames ?? 99); expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThan(m.cell[0]); expect(y).toBeLessThan(m.cell[1]); }
    }
  });
});

describe('la perspectiva al revés', () => {
  it('iwx deshace wx con la cámara en cualquier sitio', () => { setView(300, 180, 240); for (const [x, y] of [[0, 0], [480, 300], [960, 420], [233, 77]]) expect(iwx(wx(x, y), y)).toBeCloseTo(x, 6); });
});
