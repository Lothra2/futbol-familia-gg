// M7: title, main menu, quick match, Cup, showcase and settings fit the phone, start a match with the chosen options and come back with the pause menu.
import { startPreview, launch, openGame, torcidos } from './lib.mjs';
const srv = await startPreview();
const b = await launch();
let bad = 0;
const ok = (name, cond, extra = '') => { console.log(cond ? 'PASS' : 'FAIL', name, extra); if (!cond) bad++; };
const inView = (r, w, h) => r && r.left >= -1 && r.top >= -1 && r.right <= w + 1 && r.bottom <= h + 1;
// (750 x 292: an iPhone in Safari with the game inside another page that puts a bar of its own over it)
for (const [w, h] of [[750, 292], [667, 375], [844, 390], [926, 428], [1024, 768], [1180, 820], [1280, 720], [1366, 1024]]) {
  const { page, errors, ctx } = await openGame(b, srv.url, '', { viewport: { width: w, height: h }, deviceScaleFactor: w < 1000 ? 2 : 1, hasTouch: w < 1000, isMobile: w < 1000 });
  await page.waitForSelector('#s-title', { timeout: 15000 });
  await page.evaluate(() => { window.__futbol.store.data.stats.guideSeen = true; });   // the tour of the first match has its own test (guide.mjs)
  ok(`${w}x${h}: la portada muestra el titulo y como empezar`, await page.evaluate(() => !!document.querySelector('.nlogo .t1') && /PRESIONA START|TOCA PARA JUGAR/.test(document.querySelector('.tap')?.textContent ?? '')));
  // the living picture behind: it covers the window with square pixels, and has the logo, the six of the family and a ball that moves
  await page.waitForTimeout(1500);
  const foto = () => page.evaluate(() => {
    const cv = document.querySelector('#s-title .tcv'), b = cv.getBoundingClientRect(), W = cv.width, H = cv.height, d = cv.getContext('2d').getImageData(0, 0, W, H).data, E = window.__futbol.app.screens.escena, tonos = new Set(); let oro = 0, suma = 0;
    for (let i = 0, n = 0; i < d.length; i += 4, n++) { tonos.add((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]); suma = (suma * 31 + d[i] + d[i + 1] * 3) % 1000003; if (n < W * H * 0.45 && d[i] > 245 && Math.abs(d[i + 1] - 212) < 8 && Math.abs(d[i + 2] - 71) < 8) oro++; }
    return { caja: [b.left, b.top, b.right, b.bottom].map(Math.round), W, H, cuadrado: Math.abs(b.width / W - b.height / H) < 0.01, tonos: tonos.size, oro, suma, estado: E.estado, sitios: [0, 1, 2, 3, 4, 5].map((i) => E.portada.sitio(i, W, H)), gente: ['papa', 'mama', 'sophie', 'thor', 'alana', 'juandi'].filter((id) => E.portada.quien(id)?.img.width > 100).length };
  });
  const t1 = await foto(); await page.waitForTimeout(350); const t2 = await foto();
  ok(`${w}x${h}: la portada llena la pantalla con pixeles cuadrados`, t1.caja[0] <= 0 && t1.caja[1] <= 0 && t1.caja[2] >= w && t1.caja[3] >= h && t1.cuadrado && t1.estado === 'titulo', JSON.stringify([t1.caja, t1.W, t1.H, t1.estado]));
  ok(`${w}x${h}: el logo dorado esta arriba y la escena se mueve`, t1.oro > 250 && t1.tonos > 80 && t1.suma !== t2.suma, JSON.stringify([t1.oro, t1.tonos]));
  ok(`${w}x${h}: los seis de la familia estan en la portada, dentro de la pantalla`, t1.gente === 6 && t1.sitios.every(([x, y]) => x >= 18 && x <= t1.W - 18 && y <= t1.H - 20), JSON.stringify(t1.sitios.map((q) => q.map(Math.round))));
  await page.screenshot({ path: `docs/qa/shots/m7_title_${w}x${h}.png` });
  await page.click('#s-title');
  await page.waitForSelector('#s-main');
  const mb = await page.evaluate(() => [...document.querySelectorAll('#s-main .mbtn')].map((e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; }));
  ok(`${w}x${h}: los 5 botones del menu caben`, mb.length === 5 && mb.every((r) => r.l >= 0 && r.t >= 0 && r.r <= w && r.b <= h), JSON.stringify(mb.slice(-1)));
  // whoever goes with the chosen option steps forward at the right, and does not get under the options
  const heroe = await page.evaluate(async () => { const E = window.__futbol.app.screens.escena, cv = document.querySelector('#s-main .tcv'), b = document.querySelector('#s-main .side').getBoundingClientRect(), c = cv.getBoundingClientRect(); const a = E.op; document.querySelector('#s-main [data-act=cup]').focus(); return { a, b: E.op, estado: E.estado, libre: E.libre * (c.width / cv.width) + c.left, fin: b.right, logo: E.sitio }; });
  ok(`${w}x${h}: el muñeco del menu cambia con la opcion y no tapa los botones`, heroe.a === 'quick' && heroe.b === 'cup' && heroe.estado === 'menu' && heroe.libre >= heroe.fin && !!heroe.logo, JSON.stringify(heroe));
  await page.evaluate(() => document.querySelector('#s-main [data-act=quick]').focus()); await page.waitForTimeout(700);
  await page.screenshot({ path: `docs/qa/shots/m7_main_${w}x${h}.png` });
  // every screen opens, has its back button in view and Escape goes back. And no picture has a square fatter than another
  const tor = await torcidos(page), mal = [];
  for (const act of ['quick', 'cup', 'vitrina', 'settings', 'training', 'daily', 'guide']) {
    await page.click(`#s-main [data-act=${act}]`); await page.waitForSelector(`#s-${act}`);
    // (the title, the boxes and the button come in from the sides: a third of a second)
    await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running' || a.effect.getTiming().iterations === Infinity), null, { timeout: 4000 });
    const back = await page.evaluate(() => { const r = document.querySelector('.btn.back').getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom }; });
    ok(`${w}x${h}: ${act} abre y su boton Atras se ve`, inView(back, w, h), JSON.stringify(back));
    if (act === 'quick') {
      const go = await page.evaluate(() => { const r = document.querySelector('.go').getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom }; });
      ok(`${w}x${h}: "A jugar" se ve sin desplazar`, inView(go, w, h), JSON.stringify(go));
    }
    await page.screenshot({ path: `docs/qa/shots/m7_${act}_${w}x${h}.png` }); tor.push(...(await torcidos(page)).map((q) => `${act}: ${q}`));
    // the accent of the title is whole, and the arrow for more is there only when there is more
    mal.push(...await page.evaluate((act) => { const l = document.querySelector('.mhead .let')?.getBoundingClientRect(), c = document.querySelector('.cuerpo, .gbody'), hay = c.scrollHeight - c.clientHeight - c.scrollTop > 14; return [...(l && l.top < -0.5 ? [`${act}: título cortado ${l.top}`] : []), ...(c.parentElement.classList.contains('mas') !== hay ? [`${act}: flecha ${!hay}`] : [])]; }, act));
    await page.keyboard.press('Escape'); await page.waitForSelector('#s-main');
  }
  ok(`${w}x${h}: en el menú y en sus pantallas cada dibujo es de cuadritos iguales`, tor.length === 0, tor.slice(0, 4).join(' | '));
  ok(`${w}x${h}: los títulos salen enteros y la flecha de más abajo no miente`, mal.length === 0, mal.join(' | '));
  // quick match with chosen options: 2 players, easy controls, easy rival, 1:00, Tiburoncitos, and the Waiting Room: Papá and Juandi swap places, 2-2-1, rain
  await page.click('#s-main [data-act=quick]'); await page.waitForSelector('#s-quick');
  await page.click('#players .chip-o[data-i="1"]');
  await page.click('#squad .spot[data-slot="1"]'); await page.click('#squad .spot[data-slot="3"]');
  await page.click('#form .chip-o[data-i="2"]'); await page.click('#wx .chip-o[data-i="1"]');
  await page.click('#kingdoms .card[data-i="1"]');
  await page.click('#c0 .chip-o[data-i="0"]'); await page.click('#diff .chip-o[data-i="0"]'); await page.click('#half .chip-o[data-i="0"]');
  await page.click('.go');
  ok(`${w}x${h}: sale la pantalla VS antes del partido`, await page.waitForSelector('#vs', { timeout: 3000 }).then(() => true, () => false));
  await page.waitForFunction(() => window.__futbol.match?.phase && !document.getElementById('vs'), null, { timeout: 15000 });
  const m = await page.evaluate(() => { const m = window.__futbol.match; const sc = window.__futbol.scene; return { humans: m.humans.length, diff: m.difficulty, half: m.halfLength, controls: m.humans[0].controls, juandi: m.players.find((p) => p.team === 0 && p.charId === 'juandi').slot, papa: m.players.find((p) => p.team === 0 && p.charId === 'papa').slot, form: m.form[0], weather: m.weather, n: m.players.length, species: m.players.find((p) => p.team === 1).species, stadium: sc.stadium.world.name, pause: !document.getElementById('pause').classList.contains('hidden'), menu: !!document.querySelector('.menu2'), menuScene: window.__futbol.game.scene.isActive('Menu') }; });
  ok(`${w}x${h}: A jugar empieza con lo elegido`, m.humans === 2 && m.diff === 'tranquilos' && m.half === 60 && m.controls === 'easy' && m.juandi === 1 && m.papa === 3 && m.form === '2-2-1' && m.weather === 'lluvia' && m.n === 12 && m.species === 'tiburon' && /Arrecife/.test(m.stadium) && m.pause && !m.menu && !m.menuScene, JSON.stringify(m));
  await page.evaluate(() => window.__futbol.shell.pauseNow()); await page.waitForTimeout(200);
  const q = await page.locator('#quit').boundingBox();
  ok(`${w}x${h}: Salir al menu cabe en la pausa`, q.y + q.height <= h && q.y >= 0, JSON.stringify(q));
  await page.click('#quit'); await page.waitForSelector('#s-main');
  ok(`${w}x${h}: volver quita la pausa y el partido y vuelve el escenario del menu`, await page.evaluate(() => document.getElementById('pause').classList.contains('hidden') && !document.getElementById('pause-menu') && !window.__futbol.game.scene.isActive('Match') && window.__futbol.game.scene.isActive('Menu')));
  ok(`${w}x${h}: sin errores de consola`, errors.length === 0, errors.join('|'));
  await ctx.close();
}
// an iPhone has no button for the full screen: the three steps are shown instead, whole, with their button in view, and they close
for (const [w, h] of [[750, 292], [667, 277], [844, 390]]) {
  const { page, errors, ctx } = await openGame(b, srv.url, 'menu=main', { viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1' }, () => { delete Element.prototype.requestFullscreen; delete Element.prototype.webkitRequestFullscreen; delete Element.prototype.webkitRequestFullScreen; });
  await page.waitForSelector('#s-main'); await page.click('#s-main [data-act=fs]'); await page.waitForSelector('#fs-help'); await page.waitForTimeout(200);
  const r = await page.evaluate(() => { const p = document.querySelector('#fs-help .panel'), q = document.querySelector('#fs-close').getBoundingClientRect(); return { pasos: document.querySelectorAll('#fs-help li').length, cabe: p.scrollHeight <= p.clientHeight + 1, abajo: q.bottom, fondo: getComputedStyle(p).borderRadius }; });
  ok(`${w}x${h}: los pasos para verlo en pantalla completa caben con su botón`, r.pasos === 3 && r.cabe && r.abajo <= h && r.fondo === '0px', JSON.stringify(r));
  const ico = await page.evaluate(() => { const i = document.querySelector('#fs-help li img'); return { ancho: i.naturalWidth, n: (i.getBoundingClientRect().width * devicePixelRatio) / 90, como: getComputedStyle(i).imageRendering }; });
  ok(`${w}x${h}: el icono de la app sale con cuadros enteros, sin suavizar`, ico.ancho === 180 && ico.n >= 0.99 && Math.abs(ico.n - Math.round(ico.n)) < 0.01 && ico.como === 'pixelated', JSON.stringify(ico));
  await page.click('#fs-close'); ok(`${w}x${h}: y se cierran`, await page.evaluate(() => !document.getElementById('fs-help') && !!document.getElementById('s-main')));
  ok(`${w}x${h}: sin errores de consola (pantalla completa)`, errors.length === 0, errors.join('|')); await ctx.close();
}
// settings persist
{
  const { page, errors, ctx } = await openGame(b, srv.url, 'menu=main', { viewport: { width: 1280, height: 720 } });
  await page.waitForSelector('#s-main');
  await page.click('#s-main [data-act=settings]'); await page.waitForSelector('#s-settings');
  await page.click('#replay .chip-o[data-i="1"]'); await page.click('#muted .chip-o[data-i="1"]');
  await page.fill('#music', '30'); await page.dispatchEvent('#music', 'input');
  const s = await page.evaluate(() => JSON.parse(localStorage.getItem('futbol-familia/save')).settings);
  ok('ajustes: se guardan repeticion, silencio y volumen', s.replay === false && s.muted === true && Math.abs(s.music - 0.3) < 0.01, JSON.stringify(s));
  await page.reload(); await page.waitForSelector('#s-main');
  await page.click('#s-main [data-act=settings]'); await page.waitForSelector('#s-settings');
  ok('ajustes: despues de recargar siguen igual', await page.evaluate(() => document.querySelector('#replay .sel').textContent === 'No' && document.querySelector('#muted .sel').textContent === 'Silencio' && document.getElementById('music').value === '30'));
  ok('ajustes sin errores', errors.length === 0, errors.join('|'));
  await ctx.close();
}
await b.close(); srv.stop();
console.log(bad ? `${bad} FAIL` : 'menu: all passed');
process.exit(bad ? 1 : 0);
