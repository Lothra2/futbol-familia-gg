import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { readdirSync, existsSync } from 'node:fs';

export function chromePath() {
  if (process.env.CHROMIUM_PATH) return process.env.CHROMIUM_PATH;
  const base = '/opt/pw-browsers';
  const d = readdirSync(base).filter((n) => /^chromium-\d+$/.test(n)).sort().pop();
  // the folder is chrome-linux in older Playwright builds and chrome-linux64 in newer ones; /opt/pw-browsers/chromium links to it when present
  for (const p of [`${base}/${d}/chrome-linux/chrome`, `${base}/${d}/chrome-linux64/chrome`, `${base}/chromium`]) if (existsSync(p)) return p;
  throw new Error('Chromium not found in ' + base);
}

/** Each suite has its own server: run.mjs gives every one that runs at the same time a port of its own. */
export async function startPreview(port = Number(process.env.E2E_PORT) || 4173) {
  // (a child of ours and not of npx, that would outlive the suite. It is ready when it says so; the port of the suite before may take a moment to be free)
  for (let i = 0; i < 20; i++) {
    const p = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(port), '--strictPort'], { stdio: ['ignore', 'pipe', 'ignore'] });
    const lista = await new Promise((r) => { p.stdout.on('data', (d) => { if (String(d).includes('Local')) r(true); }); p.once('exit', () => r(false)); setTimeout(() => r(false), 15000).unref(); });
    if (lista) { process.once('exit', () => p.kill()); return { url: `http://localhost:${port}/`, stop: () => p.kill() }; }
    p.kill(); await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error('preview did not start');
}

export async function launch(opts = {}) {
  return chromium.launch({ executablePath: chromePath(), args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', ...(opts.args || [])] });
}

export async function openGame(browser, url, query = '', ctxOpts = {}, initScript = null, initArg = null) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, ...ctxOpts });
  if (initScript) await ctx.addInitScript(initScript, initArg);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('requestfailed', (r) => errors.push('requestfailed: ' + r.url()));
  page.on('response', (r) => { if (r.status() >= 400) errors.push(`http ${r.status()}: ${r.url()}`); });
  // (the opening before the title has its own suite, intro.mjs)
  await page.goto(`${url}?${query}${/(^|&)intro=/.test(query) ? '' : `${query ? '&' : ''}intro=off`}`);
  return { ctx, page, errors };
}

/** Whether the picture of a canvas reaches the glass with every one of its pixels a clean square, `k` px of the screen each and all of one colour.
 *  `zona`: the part of the canvas to look at (0 to 1: left, top, right, bottom), where nothing of the page is over it. `mal`: how many are not. */
export async function sucios(page, sel, zona = [0, 0, 1, 1]) {
  const foto = (await page.screenshot()).toString('base64');
  return page.evaluate(async ([b64, sel, q]) => {
    const im = new Image(); im.src = `data:image/png;base64,${b64}`; await im.decode();
    const t = document.createElement('canvas'); t.width = im.width; t.height = im.height; const c = t.getContext('2d', { willReadFrequently: true }); c.drawImage(im, 0, 0); const D = c.getImageData(0, 0, t.width, t.height).data;
    const cv = document.querySelector(sel), r = cv.getBoundingClientRect(), d = window.devicePixelRatio, k = Math.round((r.width * d) / cv.width);
    let n = 0, mal = 0; const X = Math.round(r.left * d), Y = Math.round(r.top * d);
    for (let j = Math.floor(q[1] * cv.height); j < q[3] * cv.height; j++) for (let i = Math.floor(q[0] * cv.width); i < q[2] * cv.width; i++) {
      const x = X + i * k, y = Y + j * k; if (x < 0 || y < 0 || x + k > t.width || y + k > t.height) continue; const a = (y * t.width + x) * 4; let si = true; n++;
      for (let v = 0; si && v < k; v++) for (let u = 0; u < k; u++) { const e = a + (v * t.width + u) * 4; if (D[e] !== D[a] || D[e + 1] !== D[a + 1] || D[e + 2] !== D[a + 2]) { si = false; break; } }
      if (!si) mal++;
    }
    return { k, n, mal };
  }, [foto, sel, zona]);
}

/** The canvases that are on the page now and are not made of clean squares: each square a whole number of pixels of the screen, and the whole canvas whole px of
 *  the page (Safari draws a canvas on those: one that measures half a pixel more gets some squares thinner than the others). */
export const torcidos = (page) => page.evaluate(() => [...document.querySelectorAll('canvas')].flatMap((c) => {
  const s = getComputedStyle(c); if (!c.offsetWidth || s.visibility === 'hidden') return [];
  const borde = s.boxSizing === 'border-box' ? [parseFloat(s.borderLeftWidth) + parseFloat(s.borderRightWidth), parseFloat(s.borderTopWidth) + parseFloat(s.borderBottomWidth)] : [0, 0];
  const d = window.devicePixelRatio, w = parseFloat(s.width) - borde[0], h = parseFloat(s.height) - borde[1], k = (w * d) / c.width, z = (h * d) / c.height, entero = (v) => Math.abs(v - Math.round(v)) < 0.02;
  return entero(k) && Math.abs(k - z) < 0.02 && entero(w) && entero(h) ? [] : [`${c.className || c.id || c.parentElement?.className || '?'}: ${c.width}x${c.height} en ${w}x${h}`];
}));
