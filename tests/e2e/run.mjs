// Runs the browser suites, a few at the same time: each one has its own preview server on its own port and prints when it ends.
//   node tests/e2e/run.mjs [suite...]      E2E_JOBS=1 runs them one after another (a busy machine makes the timings of a match less exact)
import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';
const suites = process.argv.slice(2).length ? process.argv.slice(2) : ['smoke', 'match', 'input', 'animation', 'views', 'intro', 'menu', 'carga', 'nekketsu3', 'penales', 'ajustes', 'cup', 'modes', 'audio', 'narrator', 'replay', 'guide', 'mundos', 'art2'];
const jobs = Math.max(1, Number(process.env.E2E_JOBS) || Math.floor(availableParallelism() / 2)), base = Number(process.env.E2E_PORT) || 4173, bad = [], cola = [...suites];
async function turno(i) {
  for (let s = cola.shift(); s; s = cola.shift()) {
    const t0 = Date.now(); let out = '';
    const code = await new Promise((r) => { const p = spawn('node', [`tests/e2e/${s}.mjs`], { env: { ...process.env, E2E_PORT: String(base + i) } }); p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; }); p.on('close', r); });
    if (code !== 0) bad.push(s);
    console.log(`\n=== ${s} (${Math.round((Date.now() - t0) / 1000)} s)${code ? ' FAILED' : ''}\n${out.trim()}`);
  }
}
await Promise.all(Array.from({ length: Math.min(jobs, suites.length) }, (_, i) => turno(i)));
console.log(bad.length ? `\n${bad.length} suite(s) failed: ${bad.join(' ')}` : '\nall suites passed');
process.exit(bad.length ? 1 : 0);
