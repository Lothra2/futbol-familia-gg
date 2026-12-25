/** Moving through a screen without a mouse or a finger: the arrows of the keyboard and the stick of a pad. */
export type Flecha = 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight';
interface Caja { left: number; top: number; right: number; bottom: number }
/** Which of the boxes is the one next to `a` in a direction: the nearest that lies there, and among those the one most in line. -1 if there is none. Pure. */
export function vecino(a: Caja, todos: readonly Caja[], dir: Flecha): number {
  const vert = dir === 'ArrowUp' || dir === 'ArrowDown'; let el = -1, menos = Infinity;
  todos.forEach((b, i) => {
    if (b === a) return;
    const lejos = dir === 'ArrowDown' ? b.top - a.bottom : dir === 'ArrowUp' ? a.top - b.bottom : dir === 'ArrowRight' ? b.left - a.right : a.left - b.right;
    // (two boxes that touch or lie a little one over the other still follow each other)
    if (lejos < -Math.min(8, (vert ? b.bottom - b.top : b.right - b.left) * 0.4)) return;
    const lado = vert ? Math.max(0, b.left - a.right, a.left - b.right) : Math.max(0, b.top - a.bottom, a.top - b.bottom);
    if (!vert && lado > 0) return;   // to the sides only within the same row
    const eje = vert ? Math.abs(a.left + a.right - b.left - b.right) / 2 : Math.abs(a.top + a.bottom - b.top - b.bottom) / 2, d = Math.max(0, lejos) + lado * 2 + eje * 0.18;
    if (d < menos) { menos = d; el = i; }
  });
  return el;
}
/** What can have the focus inside a screen. */
export const botones = (raiz: ParentNode): HTMLElement[] => [...raiz.querySelectorAll<HTMLElement>('button:not([disabled]), input[type=range]')].filter((b) => b.offsetParent !== null);
/** A long text with nothing to press in it (the tips of the guide) is read with the arrows: before the focus jumps over it, to `b`, the text goes by. */
function lee(raiz: ParentNode, abajo: boolean, b: HTMLElement | null): boolean {
  const e = [...raiz.querySelectorAll<HTMLElement>('.gbody, .gwrap')].find((q) => q.scrollHeight - q.clientHeight > 14); if (!e || (b && e.contains(b))) return false;
  const queda = abajo ? e.scrollHeight - e.clientHeight - e.scrollTop : e.scrollTop; if (queda <= 14) return false;
  e.scrollBy({ top: (abajo ? 1 : -1) * e.clientHeight * 0.7, behavior: 'smooth' }); return true;
}
/** Moves the focus. Coming into a row of options from above or below it lands on the chosen one; at the end of the screen it goes round. */
export function mueveFoco(raiz: ParentNode, dir: Flecha): void {
  const items = botones(raiz); if (!items.length) return;
  const act = document.activeElement as HTMLElement | null, i = act ? items.indexOf(act) : -1;
  if (i < 0) { (raiz.querySelector<HTMLElement>('[data-focus]') ?? items[0]).focus(); return; }
  const cajas = items.map((b) => b.getBoundingClientRect()), vert = dir === 'ArrowUp' || dir === 'ArrowDown', j = vecino(cajas[i], cajas, dir);
  let b = j >= 0 ? items[j] : vert ? items[dir === 'ArrowDown' ? 0 : items.length - 1] : null; if ((vert && lee(raiz, dir === 'ArrowDown', b)) || !b) return;
  const fila = b.closest('.chips'); if (vert && fila && fila !== act!.closest('.chips')) b = fila.querySelector<HTMLElement>('.sel:not([disabled])') ?? b;
  b.focus({ preventScroll: true }); b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
/** The class `mas` on the parent of what scrolls while there is more to see below: an arrow, and its edge that fades (ui/menus.css).
 *  Boxes that are still coming up from below count as more to see, so it looks again as each one arrives. */
export function masAbajo(cu: HTMLElement): void {
  const mira = (): void => { cu.parentElement?.classList.toggle('mas', cu.scrollHeight - cu.clientHeight - cu.scrollTop > 14); };
  cu.addEventListener('scroll', mira, { passive: true }); cu.addEventListener('animationend', mira); mira(); requestAnimationFrame(mira); window.setTimeout(mira, 400);
}
/** How to find an element again when the screen has been made anew. */
export function senas(e: Element | null, raiz: Element): string {
  if (!(e instanceof HTMLElement) || !raiz.contains(e) || e === raiz) return '';
  if (e.id) return `#${e.id}`;
  const de = e.parentElement?.closest('[id]'), d = Object.entries(e.dataset).filter(([k, v]) => k !== 'focus' && v !== undefined).map(([k, v]) => `[data-${k}="${String(v).replace(/"/g, '\\"')}"]`).join('');
  return d ? `${de && de !== raiz ? `#${de.id} ` : ''}${d}` : '';
}
