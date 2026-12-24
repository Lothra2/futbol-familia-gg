// The shootout from behind the shooter: a tie goes to penalties, the scene is painted, a person aims with the stick when the family kicks and chooses the post when a rival does, and the shootout ends. Shots in docs/qa/shots/penales_*.png.
import { startPreview, launch, openGame } from './lib.mjs';
const srv = await startPreview();
const b = await launch();
let bad = 0;
const ok = (name, cond, extra = '') => { console.log(cond ? 'PASS' : 'FAIL', name, extra); if (!cond) bad++; };
for (const [w, h] of [[1280, 720], [844, 390], [667, 375]]) {
  const { page, errors, ctx } = await openGame(b, srv.url, 'mode=quick&half=5&seed=7&autoplay=quieto&cine=off&controls=full&stadium=arrecife', { viewport: { width: w, height: h } });
  await page.waitForFunction(() => window.__futbol?.match?.phase === 'play', null, { timeout: 20000 });
  // the shootout needs a tie: the score is held at 0-0 until the whistle (with the súper patada a rival can score in five seconds)
  await page.evaluate(() => { const m = window.__futbol.match, id = setInterval(() => { if (m.phase === 'penalties' || m.phase === 'over') clearInterval(id); else { m.score[0] = 0; m.score[1] = 0; } }, 20); });
  await page.waitForFunction(() => window.__futbol.match.phase === 'penalties', null, { timeout: 90000 });
  ok(`${w}x${h}: el empate va a penales`, true);
  const shot = async (n) => page.screenshot({ path: `docs/qa/shots/penales_${w}x${h}_${n}.png` });
  await page.waitForFunction(() => { const p = window.__futbol.match.pen; return p && p.step === 'ready' && p.t > 0.8; }, null, { timeout: 8000 }); await shot('1_listo');
  // the scene is painted in its own picture, over the match and under the buttons, and it says in which step it is
  const lienzo = await page.evaluate(() => { const c = document.querySelector('.pcv'), r = c?.getBoundingClientRect(); if (!c) return null; const x = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, col = new Set(); for (let i = 0; i < x.length; i += 404) col.add((x[i] << 16) | (x[i + 1] << 8) | x[i + 2]); return { paso: c.dataset.paso, ancho: r.width, alto: r.height, colores: col.size, hud: document.querySelector('#hud').classList.contains('penales') }; });
  ok(`${w}x${h}: la escena de penales se pinta en toda la pantalla`, !!lienzo && lienzo.paso === 'ready' && lienzo.ancho >= w - 1 && lienzo.alto >= h - 1 && lienzo.colores > 40 && lienzo.hud, JSON.stringify(lienzo));
  // from here on it is a person who plays, with the keyboard instead of the bot
  await page.evaluate(() => { const c = window.__futbol.scene.ctl; c.bots = []; c.router = window.__futbol.router; });
  let atajo = false;
  /** When a rival kicks, the arrow to the right sends the keeper to the post on the right of the screen. */
  const ataja = async () => {
    await page.keyboard.down('ArrowRight'); await page.waitForFunction(() => { const p = window.__futbol.match.pen; return p.step !== 'aim' || !!p.lado; }, null, { timeout: 12000 }).catch(() => {});
    const e = await page.evaluate(() => { const p = window.__futbol.match.pen; return { turno: p.turn, paso: p.step, lado: p.lado ?? 0 }; });
    if (e.turno === 1 && e.paso === 'aim') { ok(`${w}x${h}: cuando patea el rival la flecha elige el palo`, e.lado === -1, JSON.stringify(e)); await shot('5_ataja'); atajo = true; }
    await page.keyboard.up('ArrowRight');
  };
  // the family kicks when it is its turn
  for (let i = 0; i < 200; i++) { const p = await page.evaluate(() => { const q = window.__futbol.match.pen; return { turn: q.turn, step: q.step, t: q.t }; }); if (p.turn === 0 && p.step === 'ready') break; if (p.turn === 1 && p.step === 'aim' && !atajo) await ataja(); await page.waitForTimeout(80); }
  await page.waitForFunction(() => window.__futbol.match.pen.step === 'aim', null, { timeout: 8000 });
  await page.keyboard.down('ArrowUp'); await page.keyboard.down('ArrowLeft'); await page.evaluate(async () => { const m = window.__futbol.match, t0 = m.pen.t; while (m.pen.step === 'aim' && m.pen.t - t0 < 0.5) await new Promise((r) => setTimeout(r, 30)); }); await shot('2_apuntar');
  const aim = await page.evaluate(() => { const p = window.__futbol.match.pen; return { y: p.aimY, z: p.aimZ, s: p.turn }; });
  ok(`${w}x${h}: las flechas mueven la mira (arriba sube la altura, izquierda cambia el lado)`, aim.z > 0.9 && Math.abs(aim.y - 200) > 4, JSON.stringify(aim));
  await page.keyboard.up('ArrowUp'); await page.keyboard.up('ArrowLeft');
  await page.keyboard.press('Space');   // Tiro: the penalty goes (no automatic kick for a person before 14 s)
  await page.waitForFunction(() => window.__futbol.match.pen.step === 'fly', null, { timeout: 12000 }); await page.waitForTimeout(250); await shot('3_vuelo');
  await page.waitForFunction(() => window.__futbol.match.pen.step === 'result', null, { timeout: 8000 }); await page.waitForTimeout(500); await shot('4_resultado');
  ok(`${w}x${h}: el resultado se cuenta en la escena`, await page.evaluate(() => document.querySelector('.pcv')?.dataset.paso === 'result'));
  // the person keeps kicking: Tiro now and then until the shootout is over
  for (let i = 0; i < 400; i++) { const p = await page.evaluate(() => { const m = window.__futbol.match; return { fin: m.phase === 'over', turn: m.pen?.turn, step: m.pen?.step }; }); if (p.fin) break; if (p.turn === 1 && p.step === 'aim' && !atajo) await ataja(); await page.keyboard.press('Space'); await page.waitForTimeout(400); }
  ok(`${w}x${h}: la persona atajó por lo menos una vez`, atajo);
  await page.waitForFunction(() => window.__futbol.match.phase === 'over', null, { timeout: 10000 });
  ok(`${w}x${h}: la tanda termina`, true, JSON.stringify(await page.evaluate(() => window.__futbol.match.pen?.kicks)));
  ok(`${w}x${h}: sin errores de consola`, errors.length === 0, errors.join('|'));
  await ctx.close();
}
await b.close(); srv.stop();
process.exit(bad ? 1 : 0);
