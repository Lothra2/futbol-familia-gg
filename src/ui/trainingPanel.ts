import type Phaser from 'phaser';
import type { TrainingView } from '../app/training';
import { LETRERO, letrasHtml } from './lienzo';
import { vive } from './vivos';

/** The card of the practice: which challenge is on, how far along, and the hint. */
export class TrainingPanel {
  private el: HTMLElement;
  private last = '';
  constructor() {
    this.el = document.createElement('div'); this.el.id = 'training';
    this.el.innerHTML = `<div class="tt" id="tn"></div><b id="tq"></b><div class="tfila"><div class="tbar"><i id="tb"></i></div><span id="tc"></span></div><div class="th" id="th"></div>`;
    document.getElementById('ui')!.appendChild(this.el);
  }
  update(v: TrainingView): void {
    const key = `${v.index}|${v.have}|${v.allDone}`;
    if (key === this.last) return; this.last = key;
    (this.el.querySelector('#tn') as HTMLElement).textContent = v.total > 1 ? `Reto ${v.index + 1} de ${v.total}` : 'Reto';
    (this.el.querySelector('#tq') as HTMLElement).textContent = v.title;
    (this.el.querySelector('#tc') as HTMLElement).textContent = v.allDone ? '★' : `${v.have}/${v.need}`;
    (this.el.querySelector('#tb') as HTMLElement).style.width = `${Math.round((v.have / v.need) * 100)}%`;
    (this.el.querySelector('#th') as HTMLElement).textContent = v.hint;
    this.el.classList.toggle('done', v.allDone);
  }
  destroy(): void { this.el.remove(); }
}

/** The end of the practice. */
export function showTrainingDone(game: Phaser.Game, onKeep: () => void, onMenu: () => void): HTMLElement {
  const box = document.createElement('div'); box.className = 'screen dim'; box.id = 'result';
  box.innerHTML = `<div class="panel logrado"><div class="foto"><i class="vivo" data-v="fiesta"></i><h2 class="oculto">¡Entrenamiento completo!</h2>${letrasHtml('¡COMPLETO!', { ...LETRERO, k: 3, tinta: 3 })}</div><p class="msg">Thor está orgulloso de ustedes.</p><p>Ya saben pasar, tirar, usar su poder, dejar pasar un golpe y devolver el poder del otro.</p><div class="row"><button class="btn primary" id="keep" data-focus>Seguir practicando</button><button class="btn" id="tomenu">Menú</button></div></div>`;
  box.querySelector('#keep')!.addEventListener('click', () => { box.remove(); onKeep(); });
  box.querySelector('#tomenu')!.addEventListener('click', onMenu);
  document.getElementById('ui')!.appendChild(box); vive(game, box); box.querySelector<HTMLElement>('#keep')!.focus({ preventScroll: true });
  return box;
}
