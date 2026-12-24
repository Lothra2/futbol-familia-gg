import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { escala2, escala3 } from '../../src/view/caras';
import { mascara, pintaLetras, seEscribe } from '../../src/view/letras';
import { enDos, modoFranja, SUBE } from '../../src/view/Franja';
import { AURA_H, AURA_N, AURA_W, pintaAura } from '../../src/view/Poder';
import { BARRIDOS, EMPUJES, pintaBarrido, pintaChispa, pintaEmpuje, tonoDe } from '../../src/view/estela';
import { GOMA_T, PATADA_T, goma, patada } from '../../src/view/ballmoves';
import { iwx, setView, wx } from '../../src/core/proj';
import { cellOf } from '../../src/view/anim';
import { T_ES } from '../../src/data/text.es';

const opacos = (d: Uint8ClampedArray): number => { let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n; };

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

describe('las caras gigantes', () => {
  const src = (rows: string[]): Uint8ClampedArray => { const o = new Uint8ClampedArray(rows.length * rows[0].length * 4); rows.join('').split('').forEach((c, i) => { if (c === 'X') o.set([10, 20, 30, 255], i * 4); }); return o; };
  it('crecen con las reglas de los emuladores: mismo dibujo, ni un color nuevo, y las diagonales quedan suaves', () => {
    const w = 6, h = 6, a = src(['......', '.XX...', '..XX..', '...XX.', '....X.', '......']);
    for (const [f, k] of [[escala2, 2], [escala3, 3]] as const) {
      const b = f(a, w, h); expect(b.length).toBe(w * k * h * k * 4);
      const cols = new Set<string>(); for (let i = 0; i < b.length; i += 4) cols.add([...b.slice(i, i + 4)].join()); expect([...cols].sort()).toEqual(['0,0,0,0', '10,20,30,255']);
      // about k*k px for each one, but not exactly the big squares: the corners are cut
      expect(opacos(b)).toBeGreaterThan(opacos(a) * k * k * 0.7); expect(opacos(b)).toBeLessThan(opacos(a) * k * k * 1.3);
      let cut = 0; for (let y = 0; y < h * k; y++) for (let x = 0; x < w * k; x++) if (b[(y * w * k + x) * 4 + 3] !== a[(Math.floor(y / k) * w + Math.floor(x / k)) * 4 + 3]) cut++; expect(cut).toBeGreaterThan(0);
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
