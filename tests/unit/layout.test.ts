import { describe, it, expect } from 'vitest';
import { centro, computeLayout, cuadros, tanda } from '../../src/core/layout';

describe('layout con escala entera', () => {
  it('1280x720 usa x3 y 427x240 (el último píxel se sale un poco y no queda ni una raya sin dibujo)', () => {
    const l = computeLayout(1280, 720, 1);
    expect([l.scale, l.w, l.h]).toEqual([3, 427, 240]);
  });
  it('1920x1080 usa x5 y 384x216', () => {
    const l = computeLayout(1920, 1080, 1);
    expect([l.scale, l.w, l.h]).toEqual([5, 384, 216]);
  });
  it('iPad 1024x768 a dpr 2 da x6 y 342x256 (casi la pantalla de la NES)', () => {
    const l = computeLayout(1024, 768, 2);
    expect([l.scale, l.w, l.h]).toEqual([6, 342, 256]);
  });
  it('telefono 844x390 a dpr 3 da x5 y 507x234', () => {
    const l = computeLayout(844, 390, 3);
    expect([l.scale, l.w, l.h]).toEqual([5, 507, 234]);
  });
  it('en todos los teléfonos y tablets el alto lógico queda entre 216 y 290: un jugador de 30 px se ve grande como en la NES', () => {
    for (const [w, h, d] of [[844, 390, 3], [932, 430, 3], [667, 375, 2], [1024, 768, 2], [1180, 820, 2], [1366, 1024, 2], [915, 412, 2.625], [800, 360, 3]] as const) {
      const l = computeLayout(w, h, d);
      expect(l.h).toBeGreaterThanOrEqual(216); expect(l.h).toBeLessThanOrEqual(290);
    }
  });
  const APARATOS = [[844, 390, 3], [932, 430, 3], [812, 375, 3], [750, 292, 3], [667, 375, 2], [1024, 768, 2], [1180, 820, 2], [1366, 1024, 2], [915, 412, 2.625], [1280, 720, 1], [1366, 657, 1.25], [1440, 789, 2], [1536, 730, 1.25], [1280, 595, 1.5], [1920, 969, 1]] as const;
  it('en cada aparato la imagen tapa la ventana entera y empieza en un píxel entero de la pantalla: ninguno de sus cuadritos sale más gordo que otro', () => {
    for (const [w, h, d] of APARATOS) {
      const l = computeLayout(w, h, d), entero = (v: number): number => Math.abs(v * d - Math.round(v * d)), de = tanda(l.scale / d);
      expect(l.x).toBeLessThanOrEqual(0); expect(l.y).toBeLessThanOrEqual(0); expect(l.x + l.cssW).toBeGreaterThanOrEqual(w - 0.02); expect(l.y + l.cssH).toBeGreaterThanOrEqual(h - 0.02);
      expect(entero(l.x)).toBeLessThan(1e-6); expect(entero(l.y)).toBeLessThan(1e-6); expect(l.cssW - w).toBeLessThan(((de + 1) * l.scale) / d);
    }
  });
  it('y mide píxeles enteros de la página, que es donde Safari dibuja un lienzo: con medio de más, unas filas de cuadritos saldrían más finas que las otras', () => {
    for (const [w, h, d] of APARATOS) if (d !== 2.625) {
      const l = computeLayout(w, h, d); for (const v of [l.cssW, l.cssH, l.x, l.y]) expect(Math.abs(v - Math.round(v))).toBeLessThan(1e-6);
    }
    // the iPad that gave it away: 235 squares of 3.5 px are 822.5
    expect(computeLayout(1180, 820, 2)).toMatchObject({ scale: 7, w: 338, h: 236, cssH: 826, y: -3 });
    expect([tanda(5 / 3), tanda(3.5), tanda(3.2), tanda(3), tanda(5 / 2.625)]).toEqual([3, 2, 5, 1, 1]);
    expect(cuadros(844, 5 / 3)).toBe(507); expect(cuadros(845, 5 / 3)).toBe(507); expect(cuadros(846, 5 / 3)).toBe(510); expect(cuadros(0, 3)).toBe(1);
    expect(centro(820, 826, 2)).toBe(-3); expect(centro(730, 736, 1.25)).toBe(-4); expect(centro(100, 101, 3)).toBe(0);
  });
  it('el tamano visible en CSS es multiplo exacto del pixel de dispositivo y respeta los limites', () => {
    for (const [w, h, d] of [[1366, 768, 1], [1440, 900, 2], [800, 600, 1], [390, 844, 3], [1280, 720, 1], [2560, 1440, 1]] as const) {
      const l = computeLayout(w, h, d);
      expect(Number.isInteger(l.scale)).toBe(true);
      expect(Math.abs(l.cssW * d - l.w * l.scale)).toBeLessThan(1e-6);
      expect(l.w).toBeGreaterThanOrEqual(320);
      expect(l.h).toBeGreaterThanOrEqual(216);
      expect(l.w).toBeLessThanOrEqual(640);
      expect(l.h).toBeLessThanOrEqual(384);
    }
  });
});
