// The guide of controls: the screen (keyboard, touch, tips) fits every device, the tour of the first match pauses the game and is shown once, the pause menu opens the guide.
import { startPreview, launch, openGame } from './lib.mjs';
const srv = await startPreview();
const b = await launch();
let bad = 0;
const ok = (name, cond, extra = '') => { console.log(cond ? 'PASS' : 'FAIL', name, extra); if (!cond) bad++; };
const inView = (r, w, h) => r && r.left >= -1 && r.top >= -1 && r.right <= w + 1 && r.bottom <= h + 1;
const box = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom }; }, sel);

// the screen, on a desktop and on touch devices
for (const [w, h, touch] of [[1280, 720, false], [667, 375, true], [844, 390, true], [1180, 820, true]]) {
  const { page, errors, ctx } = await openGame(b, srv.url, 'menu=main', { viewport: { width: w, height: h }, deviceScaleFactor: touch ? 2 : 1, hasTouch: touch, isMobile: touch });
  await page.waitForSelector('#s-main');
  await page.click('#s-main [data-act=guide]'); await page.waitForSelector('#s-guide');
  const first = await page.evaluate(() => document.querySelector('#gtabs .sel').dataset.tab);
  ok(`${w}x${h}: abre en la pestana ${touch ? 'tactil' : 'teclado'}`, first === (touch ? 'tactil' : 'teclado'), first);
  for (const tab of ['teclado', 'tactil', 'trucos']) {
    await page.click(`#gtabs [data-tab=${tab}]`); await page.waitForTimeout(100);
    const bb = await box(page, '.gbody');
    const over = await page.evaluate(() => { const e = document.querySelector('.gwrap'); return e.scrollWidth - e.clientWidth; });
    ok(`${w}x${h}: ${tab} cabe a lo ancho`, inView({ left: bb.left, right: bb.right, top: 0, bottom: 0 }, w, h) && over <= 1, JSON.stringify({ bb, over }));
    if (tab === 'teclado') {
      await page.click('#gk [data-two="1"]');
      const n = await page.evaluate(() => document.querySelectorAll('.board').length);
      ok(`${w}x${h}: 2 jugadores dibuja 2 teclados`, n === 2, String(n));
      await page.click('#gk [data-two="0"]');
    }
    if (tab === 'tactil') {
      // (the phone is a living picture: what it is asked to draw, what it says to whoever does not see it, and that it is painted)
      const tel = async (v) => { await page.waitForFunction((v) => { const e = document.querySelector('.phone .vivo'); return e?.dataset.v === v && e.querySelector('canvas'); }, v, { timeout: 5000 }); await page.waitForTimeout(120); return page.evaluate(() => { const p = document.querySelector('.phone'), c = p.querySelector('canvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return { botones: p.getAttribute('aria-label').split('están los botones ')[1].split(/, | y /).length, pintado: +(n / (c.width * c.height)).toFixed(2) }; }); };
      const full = await tel('tactil:full:'); await page.click('#gt [data-easy="1"]'); const easy = await tel('tactil:easy:');
      ok(`${w}x${h}: controles faciles tiene menos botones (${full.botones} a ${easy.botones})`, easy.botones === 2 && full.botones === 5 && Math.min(easy.pintado, full.pintado) > 0.5, JSON.stringify({ full, easy }));
      await page.click('#gt [data-easy="0"]');
    }
    await page.screenshot({ path: `docs/qa/shots/guia_${tab}_${w}x${h}.png` });
  }
  const back = await box(page, '.btn.back'), go = await box(page, '.go');
  ok(`${w}x${h}: Atras y Jugar un partido se ven`, inView(back, w, h) && inView(go, w, h), JSON.stringify({ back, go }));
  await page.keyboard.press('Escape'); await page.waitForSelector('#s-main');
  ok(`${w}x${h}: sin errores`, errors.length === 0, errors.join('|'));
  await ctx.close();
}

// the tour of the first match: pauses, 7 steps, once
{
  const { page, errors, ctx } = await openGame(b, srv.url, 'menu=main', { viewport: { width: 1280, height: 720 } });
  await page.waitForSelector('#s-main'); await page.click('#s-main [data-act=quick]'); await page.waitForSelector('#s-quick'); await page.click('.go');
  await page.waitForSelector('#coach');
  const t0 = await page.evaluate(() => window.__futbol.match.tick); await page.waitForTimeout(700);
  const t1 = await page.evaluate(() => window.__futbol.match.tick);
  ok('el tour pausa el partido', t1 === t0, `${t0} ${t1}`);
  const steps = await page.evaluate(() => document.querySelector('.cstep').textContent);
  ok('el tour tiene 7 pasos con controles completos', /1 de 7/.test(steps), steps);
  await page.screenshot({ path: 'docs/qa/shots/guia_tour_1.png' });
  for (let i = 0; i < 6; i++) await page.click('#cnext');
  const last = await page.evaluate(() => document.querySelector('#cnext').textContent);
  ok('el ultimo paso dice A jugar', /jugar/.test(last), last);
  await page.screenshot({ path: 'docs/qa/shots/guia_tour_4.png' });
  await page.click('#cnext');
  await page.waitForTimeout(800);
  const t2 = await page.evaluate(() => ({ tick: window.__futbol.match.tick, coach: !!document.getElementById('coach'), seen: JSON.parse(localStorage.getItem('futbol-familia/save')).stats.guideSeen }));
  ok('al terminar el partido sigue y queda guardado', t2.tick > t1 && !t2.coach && t2.seen, JSON.stringify(t2));
  // pause menu opens the guide
  await page.evaluate(() => window.__futbol.shell.pauseNow()); await page.waitForSelector('#pause-menu');
  await page.click('#guide'); await page.waitForSelector('#guide-window');
  ok('la pausa abre la guia', await page.evaluate(() => !!document.querySelector('#guide-window #gtabs')));
  await page.click('#gclose');
  ok('cerrar la guia vuelve a la pausa', await page.evaluate(() => !document.getElementById('guide-window') && !!document.getElementById('pause-menu')));
  await page.click('#resume');
  // second match: no tour
  await page.evaluate(() => window.__futbol.app.showMenu('main')); await page.waitForSelector('#s-main');
  await page.click('#s-main [data-act=quick]'); await page.waitForSelector('#s-quick'); await page.click('.go');
  await page.waitForFunction(() => window.__futbol.match?.phase, null, { timeout: 10000 }); await page.waitForTimeout(600);
  ok('la segunda partida ya no muestra el tour', await page.evaluate(() => !document.getElementById('coach')));
  ok('el tour sin errores', errors.length === 0, errors.join('|'));
  await ctx.close();
}
// the guide over the pause: whatever tab is open, on whatever window, its button is in view and only the text goes by, also with the arrows
for (const [w, h, touch] of [[1280, 720, false], [750, 292, true], [844, 390, true], [1180, 820, true]]) {
  const { page, errors, ctx } = await openGame(b, srv.url, 'mode=quick&half=60&seed=3', { viewport: { width: w, height: h }, deviceScaleFactor: touch ? 2 : 1, hasTouch: touch, isMobile: touch });
  await page.waitForFunction(() => window.__futbol?.match?.phase === 'play', null, { timeout: 40000 });
  await page.evaluate(() => window.__futbol.shell.pauseNow()); await page.click('#guide'); await page.waitForSelector('#guide-window'); const mal = [];
  for (const tab of ['teclado', 'tactil', 'trucos']) {
    await page.click(`#gtabs [data-tab=${tab}]`); await page.waitForTimeout(80); const g = await box(page, '#gclose'), q = await box(page, '#gtabs'), f = await box(page, '.phone');
    if (!inView(g, w, h) || !inView(q, w, h) || (tab === 'tactil' && f.bottom - f.top < 110)) mal.push([tab, g, q, f]);
  }
  ok(`${w}x${h}: en la guía de la pausa "Listo" y las pestañas siempre se ven`, !mal.length, JSON.stringify(mal));
  const lee = () => page.evaluate(() => { const e = document.querySelector('#guide-window .gbody'); return { y: Math.round(e.scrollTop), queda: Math.round(e.scrollHeight - e.clientHeight - e.scrollTop), foco: document.activeElement?.id || document.activeElement?.dataset?.tab || '' }; });
  const y0 = await lee(); await page.keyboard.press('ArrowDown'); await page.waitForTimeout(700); const y1 = await lee();
  for (let i = 0; i < 80 && (await lee()).foco === 'trucos'; i++) { await page.keyboard.press('ArrowDown'); await page.waitForTimeout(60); }
  // (in a low window the button is over the tabs: going down it comes round to the first one)
  const y2 = await lee(); ok(`${w}x${h}: los trucos se leen con las flechas hasta el final, y ahí el foco sigue`, y0.y === 0 && y0.queda > 200 && y1.y > 40 && y1.foco === 'trucos' && y2.queda <= 14 && y2.foco === (h > 340 ? 'gclose' : 'teclado'), JSON.stringify([y0, y1, y2]));
  await page.screenshot({ path: `docs/qa/shots/guia_pausa_${w}x${h}.png` });
  ok(`${w}x${h}: la guía de la pausa sin errores`, errors.length === 0, errors.join('|')); await ctx.close();
}
// the tour with easy controls on a touch device: 5 steps, skip works
{
  const { page, errors, ctx } = await openGame(b, srv.url, 'menu=main', { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await page.waitForSelector('#s-main'); await page.click('#s-main [data-act=quick]'); await page.waitForSelector('#s-quick');
  await page.click('#c0 .chip-o[data-i="0"]'); await page.click('.go');
  await page.waitForSelector('#coach');
  const s = await page.evaluate(() => ({ step: document.querySelector('.cstep').textContent, phone: !!document.querySelector('#coach .phone'), fits: (() => { const r = document.querySelector('.cpanel').getBoundingClientRect(); return r.bottom <= innerHeight + 1 && r.top >= -1; })() }));
  ok('tactil y fáciles: 5 pasos, dibuja el telefono y cabe en 844x390', /1 de 5/.test(s.step) && s.phone && s.fits, JSON.stringify(s));
  await page.screenshot({ path: 'docs/qa/shots/guia_tour_tactil.png' });
  await page.click('#cskip'); await page.waitForTimeout(300);
  ok('Saltar guia la cierra y reanuda', await page.evaluate(() => !document.getElementById('coach') && !window.__futbol.scene.paused));
  ok('sin errores', errors.length === 0, errors.join('|'));
  await ctx.close();
}
await b.close(); srv.stop();
console.log(bad ? `${bad} FAIL` : 'guide: all passed');
process.exit(bad ? 1 : 0);
