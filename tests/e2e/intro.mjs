// The opening: it goes before the title the first time on a device, waits for a touch, runs on the clock of its music, a touch jumps to the title,
// it is not repeated the next time, and the settings and a title left alone bring it back.
import { startPreview, launch, openGame } from './lib.mjs';
const srv = await startPreview();
const b = await launch();
let bad = 0;
const ok = (name, cond, extra = '') => { console.log(cond ? 'PASS' : 'FAIL', name, extra); if (!cond) bad++; };
const E = (page) => page.evaluate(() => { const e = window.__futbol.app.screens.escena, a = window.__futbol.audio; return { estado: e?.estado, t: e?.t, reloj: a.reloj(), piezas: a.log.filter((x) => x === 'apertura').length, pantalla: window.__futbol.app.screens.current, vista: window.__futbol.store.data.stats.intro }; });

// 1. the whole opening on a phone and on a computer, from the first touch to the title and the menu
await Promise.all([[844, 390, { deviceScaleFactor: 2, hasTouch: true, isMobile: true }], [1280, 720, {}]].map(async ([w, h, o]) => {
  const { page, errors, ctx } = await openGame(b, srv.url, 'intro=si', { viewport: { width: w, height: h }, ...o });
  await page.waitForSelector('#s-title', { timeout: 20000 }); await page.waitForTimeout(700);
  const a = await E(page); ok(`${w}: la primera vez la apertura espera un toque`, a.estado === 'espera' && !a.vista && a.piezas === 0, JSON.stringify(a));
  await page.click('#s-title'); await page.waitForTimeout(300); const c = await E(page); ok(`${w}: con el toque empieza, con su música`, c.estado === 'apertura' && c.piezas === 1, JSON.stringify(c));
  // the picture keeps up with the sound: both are read in the same frame, just after the scene has moved. One late frame of a busy machine is not a drift
  const d = []; for (let i = 0; i < 6; i++) { await page.waitForTimeout(700); const v = await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => setTimeout(() => requestAnimationFrame(() => { const q = window.__futbol.audio.reloj(); r(q === null ? null : Math.abs(window.__futbol.app.screens.escena.t - q)); }), 0)))); if (v !== null) d.push(v); }
  ok(`${w}: la imagen va con el reloj de la música`, d.length >= 5 && d.filter((v) => v >= 0.2).length <= 1 && [...d].sort((x, y) => x - y)[d.length >> 1] < 0.1, d.map((v) => v.toFixed(3)).join(' '));
  await page.screenshot({ path: `docs/qa/shots/intro_${w}_tarjeta.png` });
  await page.waitForFunction(() => window.__futbol.app.screens.escena.t > 8.2, null, { timeout: 15000 }); await page.screenshot({ path: `docs/qa/shots/intro_${w}_copa.png` });
  await page.waitForFunction(() => window.__futbol.app.screens.escena.estado === 'titulo', null, { timeout: 15000 }); await page.waitForTimeout(400);
  const f = await E(page); ok(`${w}: termina en la portada y queda como vista`, f.estado === 'titulo' && f.vista && f.pantalla === 'title', JSON.stringify(f));
  await page.click('#s-title'); await page.waitForSelector('#s-main', { timeout: 3000 }); ok(`${w}: el siguiente toque abre el menú`, (await E(page)).estado === 'menu');
  ok(`${w}: sin errores`, errors.length === 0, errors.join('|')); await ctx.close();
}));

// 2. a touch jumps to the title; the next time it does not come; the settings and a title left alone bring it back
{
  const { page, errors, ctx } = await openGame(b, srv.url, 'intro=si', { viewport: { width: 844, height: 390 } });
  await page.waitForSelector('#s-title', { timeout: 20000 }); await page.waitForTimeout(400);
  await page.keyboard.press('Enter'); await page.waitForTimeout(900); await page.keyboard.press('Enter'); await page.waitForTimeout(200);
  const a = await E(page); ok('se salta con un toque y va a la portada', a.estado === 'titulo' && a.vista && a.pantalla === 'title' && a.reloj === null, JSON.stringify(a));
  await page.reload(); await page.waitForSelector('#s-title', { timeout: 20000 }); await page.waitForTimeout(400);
  const c = await E(page); ok('la segunda vez entra directo a la portada', c.estado === 'titulo', JSON.stringify(c));
  await page.keyboard.press('Enter'); await page.waitForSelector('#s-main'); await page.click('#s-main [data-act=settings]'); await page.waitForSelector('#s-settings'); await page.click('#s-settings [data-act=apertura]'); await page.waitForTimeout(500);
  const d = await E(page); ok('desde Ajustes se vuelve a ver', d.estado === 'apertura' && d.pantalla === 'title', JSON.stringify(d));
  await page.keyboard.press('Enter'); await page.waitForTimeout(200); await page.evaluate(() => { window.__futbol.app.screens.escena.sueno = 44.8; }); await page.waitForTimeout(700);
  ok('la portada sola vuelve a la apertura, como en las maquinitas', (await E(page)).estado === 'apertura');
  ok('sin errores', errors.length === 0, errors.join('|')); await ctx.close();
}
await b.close(); srv.stop();
console.log(bad ? `${bad} FAIL` : 'intro: all passed');
process.exit(bad ? 1 : 0);
