import { mueveFoco, type Flecha } from './foco';

/** The windows that open over a match or a menu: the pause, the end, the credits, the guide, the tour of the first match and the help of the full screen. They have no keys of their
 *  own: the arrows of the keyboard and the stick of a pad walk their buttons, Enter (A) presses and Escape (B) goes back. With two open, the one on top is the last of the document. */
const TODAS = '#pause-menu, #result, #credits-screen, #guide-window, #coach, #fs-help';
/** What Escape and B press in each. (The end of a match and the tour have none: there is nothing to go back to.) */
const SALIDA = '#resume, #cclose, #gclose, #fs-close';

/** (while the presentation of the match covers the screen, what is under it does not listen) */
export const ventana = (): HTMLElement | null => (document.getElementById('vs') ? null : [...document.querySelectorAll<HTMLElement>(TODAS)].pop() ?? null);
/** Goes back from the window on top. */
export const cierraVentana = (): void => { ventana()?.querySelector<HTMLElement>(SALIDA)?.click(); };

/** A key for the window on top: false if there is none, or if the key means nothing to it. */
function tecla(k: string, repite: boolean): boolean {
  const v = ventana(); if (!v) return false;
  if (/^Arrow(Up|Down|Left|Right)$/.test(k)) { mueveFoco(v, k as Flecha); return true; }
  if (k === 'Escape' || k === 'Backspace') { if (!repite) cierraVentana(); return true; }
  if (k !== 'Enter' && k !== ' ') return false;
  const a = document.activeElement as HTMLElement | null; if (repite) return true;
  if (a && v.contains(a) && a.tagName === 'BUTTON') a.click(); else (v.querySelector<HTMLElement>('[data-focus]') ?? v.querySelector<HTMLElement>('button:not([disabled])'))?.focus({ preventScroll: true });
  return true;
}
/** Listens before anybody else: a key that a window takes reaches neither the match nor the menu behind it, and neither does letting it go. */
export function escuchaVentanas(): void {
  const suyas = new Set<string>(), calla = (e: KeyboardEvent): void => { e.preventDefault(); e.stopImmediatePropagation(); };
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    // (somebody who was running when the window opened still has the arrow down: it chooses nothing, and letting it go is news for the match)
    if (e.repeat && !suyas.has(e.code)) { if (ventana()) calla(e); return; }
    if (tecla(e.key, e.repeat)) { suyas.add(e.code); calla(e); }
  }, { capture: true });
  window.addEventListener('keyup', (e) => { if (suyas.delete(e.code)) calla(e); }, { capture: true });
}
