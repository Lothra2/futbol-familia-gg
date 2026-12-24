// M3 (D10): no frame jumps while running for 40 s of match: the pose of a loop only moves to the next one (or begins again).
import { startPreview, launch, openGame } from './lib.mjs';
const srv = await startPreview();
const b = await launch();
let bad = 0;
const ok = (name, cond, extra = '') => { console.log(cond ? 'PASS' : 'FAIL', name, extra); if (!cond) bad++; };
const { page, errors, ctx } = await openGame(b, srv.url, 'mode=quick&autoplay&ff=1&half=60&seed=21&controls=full');
await page.waitForFunction(() => window.__futbol?.match?.phase === 'play', null, { timeout: 20000 });
// sample every rendered frame
await page.evaluate(() => {
  const s = window.__futbol.scene; window.__rec = { jumps: [], loops: 0, n: 0 };
  const last = new Map();
  s.events.on('postupdate', () => {
    window.__rec.n++;
    s.views.forEach((v, i) => {
      // (the sheets keep each drawing once: what goes in order is the pose of the loop, not the cell)
      const anims = v.meta.anims, L = v.loops, A = anims[L.anim], f = Number(v.sprite.frame.name), cell = A && (A.seq ? A.seq[L.index] : A.start + L.index), now = { anim: L.anim, i: L.index, en: !!A && A.loop && cell === f }, a = last.get(i); last.set(i, now);
      if (!a || !a.en || !now.en || a.anim !== now.anim || A.frames <= 2) return;
      window.__rec.loops++; const d = (now.i - a.i + A.frames) % A.frames; if (d > 1) window.__rec.jumps.push({ i, from: a.i, to: now.i, anim: now.anim });
    });
  });
});
await page.waitForTimeout(40000);
const r = await page.evaluate(() => ({ jumps: window.__rec.jumps, loops: window.__rec.loops, n: window.__rec.n, t: Math.round(window.__futbol.match.t) }));
ok('40 s de partido corriendo: 0 saltos de cuadro en loops', r.jumps.length === 0 && r.loops > 500, JSON.stringify(r.jumps.slice(0, 5)) + ` frames ${r.n}, de carrera ${r.loops}`);
ok('corrio al menos 25 s de partido', r.t >= 25, `t ${r.t}`);
ok('sin errores de consola', errors.length === 0, errors.join('|'));
await b.close(); srv.stop();
console.log(bad ? `${bad} FAIL` : 'animation: all passed');
process.exit(bad ? 1 : 0);
