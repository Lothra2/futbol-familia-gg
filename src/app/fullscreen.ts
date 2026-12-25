import { asset } from '../asset';
import { LETRERO, letrasHtml, mideUi } from '../ui/lienzo';
import { icon } from '../ui/menuicons';

/** Full screen on every device that allows it, and clear instructions on the ones that do not (iPhone Safari has no full screen API). */
const doc = document as Document & { webkitFullscreenElement?: Element; webkitFullscreenEnabled?: boolean; webkitExitFullscreen?: () => Promise<void> };
const root = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => Promise<void> };

export const isIOS = (): boolean => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const isPhoneLike = (): boolean => matchMedia('(pointer: coarse)').matches;
/** Opened from the home screen (installed): it already has no browser bars. */
export const isInstalled = (): boolean => !!(navigator as Navigator & { standalone?: boolean }).standalone || matchMedia('(display-mode: fullscreen)').matches || matchMedia('(display-mode: standalone)').matches;
export const apiAvailable = (): boolean => !!(root.requestFullscreen || root.webkitRequestFullscreen) && (doc.fullscreenEnabled ?? doc.webkitFullscreenEnabled ?? true);
export const isFull = (): boolean => !!(doc.fullscreenElement || doc.webkitFullscreenElement) || isInstalled();

export async function enterFullscreen(): Promise<boolean> {
  if (!apiAvailable()) return false;
  try {
    if (root.requestFullscreen) await root.requestFullscreen({ navigationUI: 'hide' }); else await root.webkitRequestFullscreen!();
    try { await (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.('landscape'); } catch { /* not every browser allows it */ }
    return true;
  } catch { return false; }
}

export async function exitFullscreen(): Promise<void> {
  try { if (doc.exitFullscreen) await doc.exitFullscreen(); else await doc.webkitExitFullscreen?.(); } catch { /* ignore */ }
}

/** Button handler: real full screen where possible, otherwise the steps for this device. */
export async function onFullscreenButton(): Promise<void> {
  if (isFull() && !isInstalled()) { await exitFullscreen(); return; }
  if (await enterFullscreen()) return;
  showHelp();
}

/** Inside a frame of another page: what goes to the home screen would be that page. */
const enMarco = (): boolean => { try { return window.self !== window.top; } catch { return true; } };
/** The three steps for a device without a button for it, each with its drawing. */
export function showHelp(): void {
  if (document.getElementById('fs-help')) return; mideUi();
  const ios = isIOS(), aviso = enMarco() ? 'Aquí el juego va dentro de otra página. Desde su propio sitio se ve sin barras:' : ios ? 'El iPhone no trae un botón para esto. Se hace una sola vez:' : 'Este navegador no trae un botón para esto. Se hace una sola vez:';
  const pasos: [string, string, string][] = [
    ios ? [icon('compartir'), 'Toca Compartir', 'el botón de Safari'] : [icon('puntos'), 'Abre el menú', 'los tres puntos del navegador'],
    ios ? [icon('anadir'), 'Añadir a pantalla de inicio', 'en inglés, Add to Home Screen'] : [icon('anadir'), 'Instalar app', 'o Añadir a pantalla de inicio'],
    [`<img src="${asset('icons/apple-touch-icon.png')}" alt="">`, 'Abre el icono nuevo', 'el juego se ve sin barras'],
  ];
  const box = document.createElement('div'); box.className = 'screen dim'; box.id = 'fs-help';
  box.innerHTML = `<div class="panel pasos"><h2 class="oculto">Pantalla completa</h2>${letrasHtml('PANTALLA COMPLETA', LETRERO)}<p>${aviso}</p><ol class="tpasos">${pasos.map(([dib, que, donde]) => `<li><i>${dib}</i><b>${que}</b><span>${donde}</span></li>`).join('')}</ol><div class="row"><button class="btn primary" id="fs-close" data-focus>Entendido</button></div></div>`;
  const antes = document.activeElement as HTMLElement | null; box.querySelector('#fs-close')!.addEventListener('click', () => { box.remove(); antes?.focus?.({ preventScroll: true }); });
  document.getElementById('ui')!.appendChild(box); box.querySelector<HTMLElement>('#fs-close')!.focus({ preventScroll: true });
}

/** Keeps a class on <body> so the buttons hide themselves when the page is already full screen. */
export function watchFullscreen(): void {
  const sync = () => document.body.classList.toggle('is-full', isFull());
  document.addEventListener('fullscreenchange', sync); document.addEventListener('webkitfullscreenchange', sync);
  sync();
}

/** Pinch zoom on iOS ignores touch-action, so it is stopped here. */
export function blockZoomGestures(): void {
  for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, (e) => e.preventDefault());
}
