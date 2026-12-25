// M0 smoke (updated for the real match in M3): the game starts with no errors, the layout is crisp, the font loads, keyboard and multitouch (CDP) reach the router,
// and the pause button stays tappable above the touch layer (trap from the Copa).
import { startPreview, launch, openGame, sucios, torcidos } from './lib.mjs';
const srv = await startPreview();
const b = await launch();
let bad = 0;
const ok = (name, cond, extra = '') => { console.log(cond ? 'PASS' : 'FAIL', name, extra); if (!cond) bad++; };
const Q = 'mode=quick&half=60&seed=3';
const dot = (page) => page.evaluate(() => { const s = window.__futbol.scene; const p = s.match.players.find((q) => q.humanSlot === 0); return { x: p.x, y: p.y, vx: p.vx, vy: p.vy, mx: p.input.mx, my: p.input.my, paused: s.paused, steps: s.steps, phase: s.match.phase }; });
const ready = async (page) => { await page.waitForFunction(() => window.__futbol && window.__futbol.ready && window.__futbol.scene?.steps > 0, null, { timeout: 15000 }); await page.waitForFunction(() => window.__futbol.scene.match.phase === 'play', null, { timeout: 15000 }); };

// 1. desktop 1280x720, keyboard
{
  const { page, errors, ctx } = await openGame(b, srv.url, Q);
  const hosts = new Set(); page.on('request', (r) => { if (/^https?:/.test(r.url())) hosts.add(new URL(r.url()).host); });
  await ready(page);
  const info = await page.evaluate(() => ({ canvases: document.querySelectorAll('#game canvas').length, loading: !!document.getElementById('loading'),
    font: document.fonts.check('16px Pixelify'), w: window.__futbol.game.scale.width, h: window.__futbol.game.scale.height, css: document.querySelector('canvas').style.width }));
  ok('1280x720: un canvas, sin pantalla de carga, fuente cargada', info.canvases === 1 && !info.loading && info.font, JSON.stringify(info));
  ok('1280x720: pantalla logica 427x240 con escala entera x3', info.w === 427 && info.h === 240 && info.css === '1281px', `${info.w}x${info.h} css ${info.css}`);
  // the rivals tackle hard now (Nekketsu): keep them away while the keys are measured
  await page.evaluate(() => { for (const p of window.__futbol.scene.match.players) if (p.team === 1 && p.role !== 'gk') { p.x = 900; p.speedMult = 0.001; } });
  await page.keyboard.down('KeyD'); await page.waitForTimeout(500);
  const d1 = await dot(page); await page.keyboard.up('KeyD');
  ok('teclado: D da eje a la derecha y el jugador corre a la derecha', d1.mx > 0.9 && d1.vx > 20, `mx ${d1.mx} vx ${Math.round(d1.vx)}`);
  // with the ball at his feet the control stays on him (without it, it jumps to whoever is nearest the ball)
  await page.evaluate(() => { const m = window.__futbol.scene.match, p = m.players.find((q) => q.humanSlot === 0); Object.assign(m.ball, { state: 'owned', owner: p.id, inNet: false, scored: null, x: p.x + 8, y: p.y, z: 0 }); });
  await page.keyboard.down('KeyS'); await page.waitForTimeout(400);
  const d2 = await dot(page); await page.keyboard.up('KeyS');
  ok('teclado: S mueve en profundidad', d2.my > 0.9 && d2.vy > 5, `my ${d2.my} vy ${Math.round(d2.vy)}`);
  await page.screenshot({ path: 'docs/qa/shots/m0_1280x720.png' });
  await page.keyboard.press('Escape'); await page.waitForTimeout(250);
  const p1 = await dot(page); await page.waitForTimeout(400); const p2 = await dot(page);
  ok('Esc pausa: el tiempo de simulacion se congela y aparece el menu', p1.paused && p2.steps === p1.steps && (await page.locator('#resume').count()) === 1, `steps ${p1.steps} ${p2.steps}`);
  await page.click('#resume'); await page.waitForTimeout(300);
  ok('Seguir jugando reanuda', (await dot(page)).steps > p2.steps);
  await page.evaluate(() => window.dispatchEvent(new Event('blur'))); await page.waitForTimeout(200);
  ok('perder el foco pausa', (await dot(page)).paused);
  await page.click('#resume');
  ok('sin llamadas a otros dominios', [...hosts].every((h) => h.startsWith('localhost')), [...hosts].join(','));
  ok('sin errores de consola (1280x720)', errors.length === 0, errors.join('|'));
  await ctx.close();
}

// 1b. the squares, one by one, on the glass of an iPad, of a big phone and of a laptop with Windows at 125%: the ones where the window is not a whole number of them
for (const [w, h, d, k] of [[1180, 820, 2, 7], [932, 430, 3, 5], [1536, 730, 1.25, 4]]) {
  const tactil = d >= 2, { page, errors, ctx } = await openGame(b, srv.url, '', { viewport: { width: w, height: h }, deviceScaleFactor: d, hasTouch: tactil, isMobile: tactil });
  await page.waitForSelector('#s-title .tcv', { timeout: 15000 }); await page.waitForTimeout(900); const tor = await torcidos(page);
  await page.addStyleTag({ content: '* { visibility: hidden !important; } #s-title .tcv { visibility: visible !important; }' }); const lim = await sucios(page, '#s-title .tcv');
  ok(`${w}x${h} @${d}: cada cuadrito de la portada llega limpio, ${k} por ${k} y de un solo color`, tor.length === 0 && lim.k === k && lim.n > 70000 && lim.mal === 0 && errors.length === 0, JSON.stringify([lim, tor, errors]));
  await ctx.close();
}

// 2. phone 844x390 @3 with touch: layout, multitouch, tappable pause
{
  const { page, errors, ctx } = await openGame(b, srv.url, Q, { viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
  await ready(page);
  const info = await page.evaluate(() => ({ w: window.__futbol.game.scale.width, h: window.__futbol.game.scale.height, touch: document.getElementById('touch').classList.contains('on'), rotate: document.getElementById('rotate').classList.contains('on') }));
  ok('844x390 @3: pantalla logica 507x234 (cerca de la NES) y controles tactiles visibles', info.w === 507 && info.h === 234 && info.touch && !info.rotate, JSON.stringify(info));
  const lim = await sucios(page, '#game canvas', [0.36, 0.42, 0.62, 0.86]);
  ok('844x390 @3: cada cuadrito de la cancha llega limpio a la pantalla, 5 por 5 y de un solo color', lim.k === 5 && lim.n > 5000 && lim.mal === 0, JSON.stringify(lim));
  // the streak, the word of the referee, the minimap and the buttons are pictures of the page: the same for them
  await page.evaluate(() => { const F = window.__futbol, m = F.match; m.racha[0] = { ...m.racha[0], n: 4, t: m.t }; F.scene.hud.banner('SAQUE DE META', 900); }); await page.waitForSelector('.racha.on canvas'); const tor = [...await torcidos(page)]; await page.waitForTimeout(400); tor.push(...await torcidos(page));
  ok('844x390 @3: la racha, los avisos, el minimapa y los botones son de cuadritos iguales', tor.length === 0, tor.join(' | '));
  const cdp = await ctx.newCDPSession(page);
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id })) });
  const d0 = await dot(page);
  await touch('touchStart', [[120, 280, 1]]);
  await touch('touchMove', [[190, 280, 1]]);
  await page.waitForTimeout(500);
  const held = await page.evaluate(() => window.__futbol.router.frame(0));
  ok('multitouch: el joystick flotante da un eje a la derecha', held.mx > 0.5, `mx ${held.mx.toFixed(2)}`);
  const sh = await page.locator('.tbtn.shoot').boundingBox();
  await touch('touchStart', [[190, 280, 1], [sh.x + sh.width / 2, sh.y + sh.height / 2, 2]]);
  await page.waitForTimeout(200);
  const both = await page.evaluate(() => ({ f: window.__futbol.router.frame(0), held: window.__futbol.router.isHeld(0, 'shoot'), fingers: window.__futbol.touch.active }));
  ok('multitouch: mover y pulsar Tiro a la vez (2 dedos)', both.held && both.f.mx > 0.5 && both.fingers === 2, JSON.stringify(both));
  await touch('touchEnd', []);
  await page.waitForTimeout(150);
  ok('el jugador respondio al dedo (eje activo o se movio)', both.f.mx > 0.5, `mx ${both.f.mx.toFixed(2)}`);
  await page.screenshot({ path: 'docs/qa/shots/m0_844x390.png' });
  const pb = await page.locator('#pause').boundingBox();
  const top = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('button')?.id, { x: pb.x + pb.width / 2, y: pb.y + pb.height / 2 });
  ok('el boton de pausa es lo que se toca (no la capa tactil)', top === 'pause', `elementFromPoint=${top}`);
  await page.tap('#pause'); await page.waitForTimeout(250);
  ok('tocar pausa abre el menu', (await page.locator('#resume').count()) === 1 && (await dot(page)).paused);
  const rb = await page.locator('#resume').boundingBox();
  ok('el menu de pausa cabe en 844x390', rb.y >= 0 && rb.y + rb.height <= 390 && rb.x >= 0 && rb.x + rb.width <= 844, JSON.stringify(rb));
  ok('sin errores de consola (844x390)', errors.length === 0, errors.join('|'));
  await ctx.close();
}

// 3. phone 667x375: the pause menu fits
{
  const { page, errors, ctx } = await openGame(b, srv.url, Q, { viewport: { width: 667, height: 375 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await ready(page);
  await page.tap('#pause'); await page.waitForTimeout(250);
  const box = await page.locator('.panel').boundingBox();
  ok('667x375: el panel de pausa cabe completo', box.x >= 0 && box.y >= 0 && box.x + box.width <= 667 && box.y + box.height <= 375, JSON.stringify(box));
  await page.screenshot({ path: 'docs/qa/shots/m0_667x375_pause.png' });
  ok('sin errores de consola (667x375)', errors.length === 0, errors.join('|'));
  await ctx.close();
}

// 4. an iPhone that is turned: `resize` comes while it turns, with the new height and the old width, and is not said again. The layout must
//    still end up filling the screen (it was left as a square in the middle).
{
  const { page, errors, ctx } = await openGame(b, srv.url, Q, { viewport: { width: 844, height: 390 }, deviceScaleFactor: 3 });
  await ready(page);
  const sq = await page.evaluate(() => { window.__realW = window.innerWidth; window.__stale = true; Object.defineProperty(window, 'innerWidth', { get: () => (window.__stale ? 390 : window.__realW), configurable: true }); window.dispatchEvent(new Event('resize')); return document.querySelector('#game canvas').style.width; });
  await page.evaluate(() => { window.__stale = false; });
  await page.waitForTimeout(1300);
  const after = await page.evaluate(() => ({ css: document.querySelector('#game canvas').style.width, w: window.__futbol.game.scale.width, iw: window.innerWidth }));
  ok('giro del iPhone: el tamaño a medias deja un cuadrado', parseFloat(sq) < 420, sq);
  ok('giro del iPhone: la cancha vuelve a llenar la pantalla sola', parseFloat(after.css) > 800 && after.w > 400, JSON.stringify(after));
  ok('sin errores de consola (giro)', errors.length === 0, errors.join('|'));
  await ctx.close();
}

await b.close(); srv.stop();
console.log(bad ? `${bad} FAIL` : 'smoke: all passed');
process.exit(bad ? 1 : 0);
