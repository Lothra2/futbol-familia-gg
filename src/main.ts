import Phaser from 'phaser';
import { computeLayout } from './core/layout';
import { BootScene } from './view/scenes/Boot';
import { MatchScene } from './view/scenes/MatchScene';
import { MenuScene } from './view/scenes/MenuScene';
import { App } from './app/app';
import { InputRouter } from './input/router';
import { KeyboardInput } from './input/keyboard';
import { TouchUI } from './input/touch';
import { GamepadInput } from './input/gamepad';
import { Vibra } from './input/vibra';
import { services } from './app/services';
import { Shell } from './app/shell';
import { SaveStore } from './save/save';
import { setCast } from './view/cast';
import { AudioEngine } from './audio/engine';
import { showSoundBoard } from './audio/board';
import { blockZoomGestures, watchFullscreen } from './app/fullscreen';

declare global {
  interface Window { __futbol?: Record<string, any>; __mockPads?: any }
}

const params = new URLSearchParams(location.search);
const store = new SaveStore();
store.load();
services.ropa = (id) => store.data.characters[id as keyof typeof store.data.characters]?.outfit ?? 'base';
// which footballers to load (`?cast=clasicos` for the tests)
setCast(params.get('cast') === 'clasicos' || (params.get('cast') === null && store.data.settings.cast === 'clasicos') ? 'clasicos' : 'nuevos');
const layout = computeLayout(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1);

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: layout.w,
  height: layout.h,
  pixelArt: true,
  roundPixels: true,
  antialias: false,
  backgroundColor: '#2A1B3D',
  scale: { mode: Phaser.Scale.NONE },
  input: { keyboard: false, mouse: false, touch: false, gamepad: false },
  audio: { noAudio: true },
  scene: [BootScene, MenuScene, MatchScene],
});

/** The size the layout was last made for. */
let laidW = 0, laidH = 0;
function applyLayout() {
  laidW = window.innerWidth; laidH = window.innerHeight;
  const l = computeLayout(laidW, laidH, window.devicePixelRatio || 1);
  game.scale.resize(l.w, l.h);
  const c = game.canvas;
  if (c) { c.style.width = `${l.cssW}px`; c.style.height = `${l.cssH}px`; }
  document.documentElement.style.setProperty('--n8', `${8 / (window.devicePixelRatio || 1)}px`);
  const caja = document.getElementById('game'); if (caja) { caja.style.left = `${l.x}px`; caja.style.top = `${l.y}px`; }
}
window.addEventListener('resize', applyLayout);
window.addEventListener('orientationchange', applyLayout);
applyLayout();
// An iPhone that is turned says `resize` while it is still turning, with the new height and the old width (a square), and does not say it
// again when it is done: the pitch stayed a square in the middle of the screen. So the size is looked at again a little after every turn
// and twice a second for ever, and if it is not the one the layout was made for everybody is told (the pitch, the HUD, the sticks).
const sizeCheck = () => { if (window.innerWidth !== laidW || window.innerHeight !== laidH) window.dispatchEvent(new Event('resize')); };
for (const ev of ['resize', 'orientationchange'] as const) window.addEventListener(ev, () => { for (const ms of [120, 350, 800]) setTimeout(sizeCheck, ms); });
window.visualViewport?.addEventListener('resize', sizeCheck);
screen.orientation?.addEventListener?.('change', () => setTimeout(sizeCheck, 200));
setInterval(sizeCheck, 500);
game.canvas?.addEventListener('webglcontextlost', (e) => { e.preventDefault(); location.reload(); });

watchFullscreen(); blockZoomGestures();
// the letters of the game, and the few signs that go in fonts of their own, are here before the first word that needs them: a word that changes its size
// when its font arrives ends up out of place
for (const f of ['400 16px NES', '400 16px Pixelify', '700 16px Pixelify']) void document.fonts?.load(f, 'A★→');
const router = new InputRouter();
services.router = router;
const audio = new AudioEngine();
services.audio = audio;
// browsers only allow sound after a user gesture: the first tap, click or key unlocks it
for (const ev of ['pointerdown', 'keydown', 'touchend'] as const) window.addEventListener(ev, () => audio.unlock(), { capture: true });
const kb = new KeyboardInput(router);
const touch = new TouchUI(router);
services.touch = touch;
/** A word at the top of the screen for a moment (a pad that connects or goes). */
const toast = (text: string): void => {
  document.getElementById('toast')?.remove();
  const t = document.createElement('div'); t.id = 'toast'; t.textContent = text; document.body.appendChild(t);
  window.setTimeout(() => t.classList.add('out'), 2200); window.setTimeout(() => t.remove(), 2700);
};
const pad = new GamepadInput(router, () => { shell?.pauseNow(); touch.setPad(false); toast('CONTROL DESCONECTADO'); }, () => toast('CONTROL CONECTADO'));
let conMando = false;
pad.onUse = () => { conMando = true; touch.setPad(true); document.body.classList.add('mando'); };
services.vibra = new Vibra(() => pad.mandos(), () => !conMando && touch.coarse); services.vibra.on = store.data.settings.vibra;
// a finger on the glass brings the buttons of the screen back
window.addEventListener('touchstart', () => { conMando = false; touch.setPad(false); }, { passive: true, capture: true });
// (with a pad, what has the focus is always marked: the browser only does it for a keyboard)
window.addEventListener('pointerdown', () => document.body.classList.remove('mando'), { passive: true, capture: true });
let shell: Shell;

// the whole game is kept in the device (tools/precache.mjs writes the worker): after the first visit it plays with no connection
// (a page inside a closed frame may not even ask for the worker: it throws, and the game has to start all the same)
const worker = ((): ServiceWorkerContainer | null => { try { return location.protocol === 'https:' ? navigator.serviceWorker ?? null : null; } catch { return null; } })();
if (worker) {
  window.addEventListener('load', () => { worker.register('./sw.js').then((r) => r.update()).catch(() => {}); });
  // a new version finished downloading while the old one was on screen: it is loaded at once instead of at the next visit,
  // but never in the middle of a match (it waits for a menu)
  const had = !!worker.controller;
  let fresh = false;
  worker.addEventListener('controllerchange', () => {
    if (!had || fresh) return;
    fresh = true;
    const inMatch = (): boolean => { const hud = document.getElementById('hud'); return !!hud && !hud.classList.contains('hidden') && !document.querySelector('#pause-menu, #result, #credits-screen'); };
    const go = (): void => { if (inMatch()) window.setTimeout(go, 2000); else { toast('VERSIÓN NUEVA'); window.setTimeout(() => location.reload(), 600); } };
    go();
  });
}

game.events.once('assets-ready', () => {
  document.getElementById('loading')?.remove();
  kb.active = true;
  touch.setMode(store.data.settings.touchControls); touch.setLook(store.data.settings.touchLook);
  const app = new App(game, router, touch, kb, pad, store);
  shell = new Shell(game, router, touch, kb);
  app.setShell(shell);
  shell.setEnabled(false);
  window.__futbol = {
    ready: true, game, services, store, router, touch, pad, audio, shell, app,
    get match() { return (game.scene.getScene('Match') as MatchScene | null)?.ctl?.m ?? null; },
    get scene() { return game.scene.getScene('Match') as MatchScene | null; },
  };
  app.boot(params);
  if (params.has('sounds')) showSoundBoard(audio);
});
