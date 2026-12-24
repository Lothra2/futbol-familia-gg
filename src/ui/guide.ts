import { ICONS } from './icons';
import type Phaser from 'phaser';
import { LETRERO, letrasHtml, mideUi } from './lienzo';
import { vive } from './vivos';
import { masAbajo, senas } from './foco';

/** The guide of controls: one screen with keyboard, touch and tips, and a short first-match tour. Pure HTML builders, so the menu, the pause menu and the tour show the same pictures. */
export type Tab = 'teclado' | 'tactil' | 'trucos';
export type Focus = 'move' | 'shoot' | 'pass' | 'special' | 'sprint' | 'jump' | null;

const COL = { move: '#7be3ff', shoot: '#ff7a7a', pass: '#7be36a', sprint: '#ffd447', special: '#c79bff', jump: '#ff9ad5', neutral: '#e6dcf5' } as const;

/** Phones and tablets with a touch screen start on the touch tab, everything else on the keyboard. */
export const defaultTab = (): Tab => (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches ? 'tactil' : 'teclado');

const cap = (label: string, kind: keyof typeof COL, what: string, focus: Focus, mine: Focus, wide = false): string =>
  `<div class="kc${wide ? ' wide' : ''}${focus && focus !== mine ? ' faded' : ''}"><div class="kcap" style="--kc:${COL[kind]}">${label}</div>${what ? `<small>${what}</small>` : ''}</div>`;

/** One keyboard: the move keys and the five action keys. `p2` draws the keys of the second player. */
function board(who: 'solo' | 'p1' | 'p2', focus: Focus): string {
  const mv = who === 'p2' ? ['↑', '←', '↓', '→'] : ['W', 'A', 'S', 'D'];
  const act = who === 'solo' ? [['J', 'Tiro', 'shoot'], ['K', 'Pase', 'pass'], ['U', 'Salto', 'jump'], ['L', 'Correr', 'sprint'], ['I', 'Especial', 'special']]
    : who === 'p1' ? [['F', 'Tiro', 'shoot'], ['G', 'Pase', 'pass'], ['R', 'Salto', 'jump'], ['H', 'Correr', 'sprint'], ['T', 'Especial', 'special']]
      : [[',', 'Tiro', 'shoot'], ['.', 'Pase', 'pass'], ['L', 'Salto', 'jump'], ['/', 'Correr', 'sprint'], [';', 'Especial', 'special']];
  const f = (k: Focus): string => (focus && focus !== k ? ' faded' : '');
  return `<div class="board">
    <div class="bm${f('move')}"><div class="pad">
      <i></i><div class="kcap" style="--kc:${COL.move}">${mv[0]}</div><i></i>
      <div class="kcap" style="--kc:${COL.move}">${mv[1]}</div><div class="kcap" style="--kc:${COL.move}">${mv[2]}</div><div class="kcap" style="--kc:${COL.move}">${mv[3]}</div>
    </div><small>Moverte</small>${who === 'solo' ? '<em>o las flechas</em>' : ''}</div>
    <div class="ba">${act.map(([k, t, ft]) => cap(k, ft as keyof typeof COL, t, focus, ft as Focus)).join('')}</div>
  </div>`;
}

export function keyboardHtml(two: boolean, focus: Focus = null): string {
  if (!two) {
    return `<div class="boards one">${board('solo', focus)}</div>
      <div class="extras"><span><b class="kcap sm" style="--kc:${COL.shoot}">Espacio</b> también es Tiro</span><span><b class="kcap sm" style="--kc:${COL.sprint}">Shift</b> también es Correr</span><span><b class="kcap sm" style="--kc:${COL.special}">Enter</b> también es Especial</span><span><b class="kcap sm" style="--kc:${COL.neutral}">Esc</b> o <b class="kcap sm" style="--kc:${COL.neutral}">P</b> pausa</span></div>`;
  }
  return `<div class="boards two"><div><h4>Jugador 1</h4>${board('p1', focus)}</div><div><h4>Jugador 2</h4>${board('p2', focus)}</div></div>
    <div class="extras"><span>Los dos juegan en el mismo teclado. <b class="kcap sm" style="--kc:${COL.neutral}">Esc</b> pausa.</span></div>`;
}

/** The touch screen as a phone held sideways: the stick on the left, the buttons on the right, each with a label. */
export function touchHtml(easy: boolean, focus: Focus = null): string {
  const fd = (k: Focus): string => (focus && focus !== k ? 'faded' : '');
  const btn = (cx: number, cy: number, r: number, color: string, icon: string, label: string, k: Focus, side: 'l' | 'r' | 't' | 'b'): string => {
    const lx = side === 'l' ? cx - r - 6 : side === 'r' ? cx + r + 6 : cx, ly = side === 't' ? cy - r - 6 : side === 'b' ? cy + r + 15 : cy + 4, anchor = side === 'l' ? 'end' : side === 'r' ? 'start' : 'middle';
    return `<g class="tb ${fd(k)}"><circle cx="${cx}" cy="${cy}" r="${r}" fill="#fff4de" stroke="#2a1b3d" stroke-width="3"/><svg x="${cx - r * 0.55}" y="${cy - r * 0.55}" width="${r * 1.1}" height="${r * 1.1}" viewBox="0 0 24 24">${icon}</svg>
      <text x="${lx}" y="${ly}" text-anchor="${anchor}" fill="${color}" class="lb">${label}</text></g>`;
  };
  const inner = (k: Btn): string => ICONS[k].replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
  // the grass in stripes, as on the pitch
  const cesped = Array.from({ length: 8 }, (_, i) => `<rect x="${20 + i * 47.5}" y="20" width="47.5" height="160" fill="${i % 2 ? '#3f9440' : '#57ad4a'}"/>`).join('');
  return `<svg class="phone" viewBox="0 0 420 200" role="img" aria-label="Pantalla táctil: joystick a la izquierda y botones a la derecha">
    <rect x="3" y="3" width="414" height="194" rx="22" fill="#1a1230"/><rect x="7" y="7" width="406" height="186" rx="18" fill="#ffffff"/><rect x="11" y="11" width="398" height="178" rx="14" fill="#1a1230"/><g clip-path="inset(0)">${cesped}</g>
    <path d="M210 20v160M20 62h44v76h-44M400 62h-44v76h44" fill="none" stroke="#ffffff88" stroke-width="2"/><circle cx="210" cy="100" r="26" fill="none" stroke="#ffffff88" stroke-width="2"/>
    <g class="tb ${fd('move')}"><circle cx="86" cy="118" r="38" fill="#2a1b3d66" stroke="#fff" stroke-width="3"/><circle cx="86" cy="118" r="17" fill="${COL.move}" stroke="#2a1b3d" stroke-width="3"/>
      <path d="M86 70l-7 9h14zM86 166l-7-9h14zM38 118l9-7v14zM134 118l-9-7v14z" fill="#fff"/><text x="86" y="60" text-anchor="middle" fill="${COL.move}" class="lb">Mueve</text></g>
    ${easy
      ? `${btn(346, 118, 31, COL.shoot, inner('kick'), '¡Patea!', 'shoot', 'b')}${btn(346, 52, 22, COL.special, inner('special'), 'Especial', 'special', 'l')}`
      : `${btn(354, 120, 28, COL.shoot, inner('shoot'), 'Tiro', 'shoot', 'b')}${btn(300, 136, 22, COL.pass, inner('pass'), 'Pase', 'pass', 'b')}${btn(252, 146, 18, COL.jump, inner('jump'), 'Salto', 'jump', 'l')}${btn(354, 50, 21, COL.special, inner('special'), 'Especial', 'special', 'l')}${btn(288, 84, 18, COL.sprint, inner('sprint'), 'Correr', 'sprint', 'l')}`}
  </svg>`;
}
type Btn = keyof typeof ICONS & ('shoot' | 'pass' | 'sprint' | 'special' | 'kick' | 'jump');

/** The picture of each tip: the button it is about, the stick, or a screen. */
const DIBUJO: Record<string, string> = { shoot: ICONS.shoot, pass: ICONS.pass, jump: ICONS.jump, special: ICONS.special, move: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M9 9h6v6H9zM11 1h2v2h2v2H9V3h2zM11 23h2v-2h2v-2H9v2h2zM1 11v2h2v2h2V9H3v2zM23 11v2h-2v2h-2V9h2v2z"/></svg>', otro: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M2 4h20v14H2zM4 6v10h16V6zM10 8h2v1h2v1h1v2h-1v1h-2v1h-2zM8 20h8v2H8z"/></svg>' };
const TIPS: [string, string, string][] = [
  ['El aviso: ¡Olé!', 'Cuando un rival te va a pegar le sale un <b>!</b> en la cabeza. <b>Cambia de lado</b> y pega al aire: <b>¡FINTA!</b>. O toca <b>Salto</b> y le pasas por encima: <b>¡OLÉ!</b>. Él se va de boca, tú sales corriendo y tu barra ★ sube.', 'jump'],
  ['¡Contra!', 'Si te están avisando y tú le pegas primero con <b>Tiro</b>, o si le pegas mientras tropieza, es <b>¡CONTRA!</b>: sale volando más lejos y se queda más rato en el suelo.', 'shoot'],
  ['Devuelve el poder', 'Cuando un rival suelta su poder hacia ti se cierra un <b>aro</b>. Toca <b>Tiro</b> justo cuando llegue: en el <b>dorado</b> se lo devuelves con tu propio poder, en el <b>verde</b> lo paras con el pecho. Si el aro está sobre <b>Thor</b>, el mismo toque hace el paradón.', 'shoot'],
  ['Córtale la carga', 'Si un rival empieza a brillar y sale <b>¡CÓRTALO!</b>, corre y pégale con <b>Tiro</b>: pierde su poder y tu barra ★ sube. Ellos también te pueden buscar a ti, pero mientras cargas nadie te tumba.', 'shoot'],
  ['¡Choque!', 'Dos botas al mismo balón se quedan empujando. <b>Machaca Tiro</b> para ganar: el otro sale volando y cerca del arco te sale tu poder.', 'shoot'],
  ['La chuza', 'Un rival que sale volando se lleva a los que encuentra, como los pines del boliche. Pégale mirando hacia sus compañeros y cae el montón.', 'shoot'],
  ['El toro', 'Si te burlas de un caído o lo tumbas mucho, se levanta echando humo y embiste. Corre derecho y casi no gira: <b>espéralo y quítate al final</b>, o sáltalo. Si te pones delante de los suyos, se los lleva.', 'move'],
  ['Poder doble', 'Jugando de a dos: cuando tu pareja cargue su poder ponte cerca y toca <b>Tiro</b> en lo verde de su barra. Salen <b>los dos poderes juntos</b>.', 'special'],
  ['La racha', 'Cada cosa buena seguida suma: <b>X2, X3, X4</b>. Mientras dure, tu barra ★ se llena más rápido. Se corta si te quitan el balón o si pasan seis segundos.', 'special'],
  ['Súper patada', 'Corre con el balón <b>sin parar</b> hacia el arco. Cuando tu jugador <b>brille</b> y salga <b>¡YA!</b>, toca <b>Tiro</b>: sale su poder y tumba a todos los que estén en el camino. Si esperas mucho, se apaga y hay que volver a correr.', 'shoot'],
  ['Salta', 'Toca <b>Salto</b> para brincar: pasas por encima de las barridas y de los golpes. Con el balón en el aire, <b>Tiro</b> es la <b>patada giratoria</b>, y cerca del arco es tu <b>remate de poder</b>: tócalo en lo más alto del salto y vale más. Tiro y Pase a la vez también saltan.', 'jump'],
  ['En el aire', 'Salta por un balón alto: <b>Tiro</b> lo cabecea o lo patea de bolea al arco y <b>Pase</b> se lo baja a un compañero. Un <b>cabezazo</b> o una <b>chilena</b> al arco desde cerca sale con <b>tu poder</b> y tumba al que se atraviese. Sin balón cerca, <b>Tiro</b> en el aire es la <b>patada voladora</b> y tumba al rival de enfrente.', 'jump'],
  ['La palomita', 'Corre hacia un balón que viene a <b>media altura</b> y toca <b>Tiro</b>: te lanzas en plancha y lo cabeceas raso y fuerte. Cerca del arco sale con <b>tu poder</b>.', 'shoot'],
  ['Remate combinado', 'Mándale un <b>pase alto</b> a un compañero cerca del arco. Si lo remata en el aire con <b>Tiro</b> (cabezazo, bolea o chilena), sale <b>su poder</b> con más chance de gol que si lo hace solo.', 'pass'],
  ['Las trampas', 'Cada cancha tiene la suya. <b>Arrecife:</b> no cruces los charcos corriendo a fondo. <b>Volcán:</b> si el géiser echa humo, quítate. <b>Bosque:</b> el barro te frena. <b>Nubes:</b> pisa una nube y rebotas altísimo. Se apagan en Ajustes.', 'move'],
  ['Si te tumban', '<b>Aprieta los botones</b> una y otra vez y te levantas antes. Y con un rival tumbado a tus pies, <b>Tiro</b> es una burla que carga tu barra ★.', 'shoot'],
  ['Sangre caliente', 'Si vas perdiendo por <b>dos goles</b>, tu equipo se enciende un rato: corre más, pega más duro y la súper patada sale antes. Los rivales también.', 'special'],
  ['A pelear', 'Quitarle el balón a un rival lo tira al suelo. Correr fuerte contra el que lleva el balón también. Y la barrida manda a volar.', 'shoot'],
  ['Pase alto', 'Toca <b>Pase</b> para un pase raso. <b>Mantenlo</b> un momento y suéltalo: el balón vuela por arriba y pasa a los rivales.', 'pass'],
  ['Más potencia', 'Mantén <b>Tiro</b> y suéltalo cuando la barra se llene. Si te pasas, dispara solo.', 'shoot'],
  ['Tu poder', 'Pases, robos y paredes llenan la barra <b>★</b>. Con la barra llena y cerca del arco, toca <b>Especial</b>. Sale una barrita sobre tu jugador: toca <b>Tiro</b> cuando la aguja esté en el <b>amarillo</b> y el tiro sale perfecto. El partido no se para y tú tampoco: sigues trotando con el stick mientras carga, y nadie te tumba.', 'special'],
  ['Quién eres', 'Controlas al que tiene el balón o al que mejor puede llegar. El anillo de color te dice quién eres y, si sales de la pantalla, una <b>flecha</b> con tu número apunta dónde estás. Sin balón, un toque rápido de <b>Pase</b> cambia de jugador: una <b>flechita hueca</b> marca a quién. Cuando el control cambia, una <b>flecha grande</b> cae sobre el jugador nuevo y suena un clic.', 'move'],
  ['Capitán', 'En el partido rápido elige <b>Manejas: Capitán</b> y serás siempre el mismo jugador, como en Nekketsu. Si un compañero tiene el balón, <b>Pase</b> es <b>¡Pásala!</b> y <b>Tiro</b> es <b>¡Tira!</b>. Lejos del rival que lo lleva, <b>Tiro</b> manda al compañero más cercano a quitársela.', 'pass'],
  ['Celebra el gol', 'Después de un gol tu jugador es tuyo: paséalo con el stick. <b>Tiro</b> salta con el puño, <b>Pase</b> saluda, <b>Salto</b> da la voltereta y <b>Especial</b> posa a la cámara. Mientras sigas, la fiesta sigue. <b>SEGUIR</b> vuelve al partido.', 'special'],
  ['Con control', 'Con un control de Xbox o PlayStation conectado al aparato por Bluetooth: el stick o la cruceta te mueven, <b>A</b> es Tiro, <b>X</b> es Pase, <b>B</b>, <b>RB</b> o <b>RT</b> corren, <b>Y</b> es Especial, <b>LB</b> o <b>LT</b> saltan y <b>Menú</b> pausa. En los menús el stick mueve, <b>A</b> entra y <b>B</b> vuelve. Los botones de la pantalla se quitan solos.', 'move'],
  ['Quitar el balón', 'Cerca del rival, <b>Tiro</b> le roba de frente. Lejos, te tiras en barrida. <b>Mantén Pase</b> para marcarlo: te pones entre él y tu arco.', 'shoot'],
  ['Penales', 'Si empatan, se define en penales. Mueve el stick a los lados para apuntar y <b>arriba o abajo</b> para la altura, y toca <b>Tiro</b>. Muy alto se va por encima del travesaño.', 'move'],
  ['Ataja tú', 'Cuando patea el rival <b>atajas tú</b>: aprieta el stick hacia un palo y tu portero se tira para allá. Mira bien su mira, que los rivales duros amagan y la cambian al final.', 'move'],
  ['Saltar escenas', 'Toca la pantalla o cualquier botón para saltar el gol del rival y la repetición. Tu propio festejo se salta con <b>SEGUIR</b>.', ''],
];

export function tipsHtml(): string {
  return `<div class="tips">${TIPS.map(([t, d, k]) => `<div class="tip"><span class="tdot" style="--kc:${COL[(k || 'neutral') as keyof typeof COL]}">${DIBUJO[k] ?? DIBUJO.otro}</span><div><b>${t}</b><p>${d}</p></div></div>`).join('')}</div>`;
}

/** The whole panel: tabs, the picture of the tab and its small switches. */
export function guideHtml(tab: Tab, opt: { two?: boolean; easy?: boolean } = {}): string {
  const tabs = ([['teclado', 'Teclado'], ['tactil', 'Pantalla'], ['trucos', 'Trucos']] as [Tab, string][]).map(([k, l]) => `<button class="chip-o${k === tab ? ' sel' : ''}" data-tab="${k}">${l}</button>`).join('');
  let body = '', sw = '';
  if (tab === 'teclado') {
    body = keyboardHtml(!!opt.two);
    sw = `<div class="chips" id="gk">${[['1 jugador', false], ['2 jugadores', true]].map(([l, v]) => `<button class="chip-o${!!v === !!opt.two ? ' sel' : ''}" data-two="${v ? 1 : 0}">${l}</button>`).join('')}</div>`;
  } else if (tab === 'tactil') {
    body = touchHtml(!!opt.easy);
    sw = `<div class="chips" id="gt">${[['Completos', false], ['Fáciles', true]].map(([l, v]) => `<button class="chip-o${!!v === !!opt.easy ? ' sel' : ''}" data-easy="${v ? 1 : 0}">${l}</button>`).join('')}</div>`
      + `<p class="gnote">${opt.easy ? 'Con los fáciles solo hay dos botones: <b>¡Patea!</b> decide solo entre tiro y pase, y <b>Especial</b>.' : 'En dos jugadores la pantalla se divide en dos mitades y cada una tiene sus botones.'}</p>`;
  } else body = tipsHtml();
  return `<div class="gtabs chips" id="gtabs">${tabs}</div>${sw}<div class="gbody">${body}</div>`;
}

/** Clicks on the tabs and switches of a rendered guide: calls `again` with the new state. */
export function bindGuide(root: HTMLElement, state: { tab: Tab; two: boolean; easy: boolean }, again: () => void): void {
  root.querySelectorAll<HTMLElement>('[data-tab]').forEach((b) => b.addEventListener('click', () => { state.tab = b.dataset.tab as Tab; again(); }));
  root.querySelectorAll<HTMLElement>('[data-two]').forEach((b) => b.addEventListener('click', () => { state.two = b.dataset.two === '1'; again(); }));
  root.querySelectorAll<HTMLElement>('[data-easy]').forEach((b) => b.addEventListener('click', () => { state.easy = b.dataset.easy === '1'; again(); }));
}

/** The guide as a window over anything (the pause menu, the title). Returns the element; `onClose` runs when it closes. */
export function showGuideWindow(onClose: () => void = () => undefined, start: Partial<{ tab: Tab; two: boolean; easy: boolean }> = {}): HTMLElement {
  const st = { tab: defaultTab(), two: false, easy: false, ...start }, antes = document.activeElement as HTMLElement | null;
  const box = document.createElement('div'); box.className = 'screen dim'; box.id = 'guide-window'; mideUi();
  const render = (): void => {
    const foco = senas(document.activeElement, box);
    box.innerHTML = `<div class="panel gpanel dentro${st.tab === 'trucos' ? ' solo' : ''}"><h2 class="oculto">Cómo se juega</h2>${letrasHtml('CÓMO SE JUEGA', LETRERO)}${guideHtml(st.tab, st)}<div class="row"><button class="btn primary" id="gclose" data-focus>Listo</button></div></div>`;
    bindGuide(box, st, render);
    box.querySelector('#gclose')!.addEventListener('click', () => { box.remove(); antes?.focus?.({ preventScroll: true }); onClose(); });
    if (foco) box.querySelector<HTMLElement>(foco)?.focus({ preventScroll: true });
    masAbajo(box.querySelector<HTMLElement>('.gbody')!);
  };
  render();
  document.getElementById('ui')!.appendChild(box);
  (box.querySelector('#gclose') as HTMLElement).focus({ preventScroll: true });
  return box;
}

/** `demo` is the living picture of the step (ui/vivos.ts, paso). */
interface Step { title: string; text: string; focus: Focus; demo: string }
/** The short tour of the first match (7 cards, or 5 with the easy controls). It runs over the paused match. */
export function runCoach(game: Phaser.Game, opt: { touch: boolean; easy: boolean }, onDone: () => void): HTMLElement {
  const steps: Step[] = [
    { title: 'Mueve a tu jugador', text: opt.touch ? 'Pon el pulgar izquierdo en la pantalla y arrástralo.' : 'Usa W A S D o las flechas.', focus: 'move', demo: 'move' },
    { title: opt.easy ? '¡Patea!' : 'Tiro', text: opt.easy ? 'Toca ¡Patea! con el balón: tira al arco o pasa solo, lo mejor en el momento.' : opt.touch ? 'Toca Tiro para patear. Mantenlo para más potencia.' : 'Toca J (o Espacio) para patear. Mantenlo para más potencia.', focus: 'shoot', demo: 'shoot' },
    ...(opt.easy ? [] : [{ title: 'Pase', text: opt.touch ? 'Toca Pase para un pase raso. Mantenlo y suéltalo para un pase alto.' : 'Toca K para un pase raso. Mantenlo y suéltalo para un pase alto.', focus: 'pass' as Focus, demo: 'pass' }]),
    ...(opt.easy ? [] : [{ title: 'Salto', text: (opt.touch ? 'Toca Salto para brincar por encima de barridas y golpes. En el aire con el balón, Tiro' : 'Toca U para brincar por encima de barridas y golpes. En el aire con el balón, J') + ' es la patada giratoria, y cerca del arco es tu remate de poder. Sin balón, cabeceas el que venga alto.', focus: 'jump' as Focus, demo: 'jump' }]),
    { title: 'Súper patada', text: 'Corre con el balón sin parar hacia el arco. Cuando tu jugador brille y salga ¡YA!, ' + (opt.touch ? (opt.easy ? 'toca ¡Patea!' : 'toca Tiro') : 'toca J') + ': ¡sale su poder!', focus: 'shoot', demo: 'super' },
    { title: 'Tu poder', text: 'Cuando se llene la barra ★ de arriba y estés cerca del arco, ' + (opt.touch ? 'toca Especial.' : 'toca I (o Enter).') + ' Sale una barrita sobre tu jugador: ' + (opt.touch ? 'toca Tiro' : 'toca J') + ' cuando la aguja esté en el amarillo.', focus: 'special', demo: 'special' },
    { title: '¡Ojo con el !', text: 'Si a un rival le sale <b>!</b> en la cabeza te va a pegar: cambia de lado o ' + (opt.easy ? (opt.touch ? 'toca ¡Patea!' : 'toca J') + ' y le saltas.' : (opt.touch ? 'toca Salto.' : 'toca U.')) + ' Y si se cierra un aro sobre ti, ' + (opt.touch ? (opt.easy ? 'toca ¡Patea!' : 'toca Tiro') : 'toca J') + ' justo cuando llegue el balón: ¡le devuelves su poder!', focus: opt.easy ? 'shoot' : 'jump', demo: 'lances' },
  ];
  let i = 0;
  const box = document.createElement('div'); box.className = 'screen dim coach'; box.id = 'coach';
  const render = (): void => {
    const s = steps[i], last = i === steps.length - 1;
    const pic = opt.touch ? touchHtml(opt.easy, s.focus) : keyboardHtml(false, s.focus);
    box.innerHTML = `<div class="panel cpanel"><div class="chead"><h2 class="oculto">${s.title}</h2>${letrasHtml(s.title.toUpperCase(), LETRERO)}<span class="cstep">${i + 1} de ${steps.length}</span></div>
      <div class="cdos"><div class="foto"><i class="vivo" data-v="paso:${s.demo}"></i></div><div class="cpic">${pic}</div></div><p class="ctext"><span>${s.text}</span></p>
      <div class="row"><button class="btn primary" id="cnext" data-focus>${last ? '¡A jugar!' : 'Siguiente'}</button><button class="btn" id="cskip">Saltar guía</button></div></div>`;
    box.querySelector('#cnext')!.addEventListener('click', () => { if (last) { box.remove(); onDone(); } else { i++; render(); } });
    box.querySelector('#cskip')!.addEventListener('click', () => { box.remove(); onDone(); });
    (box.querySelector('#cnext') as HTMLElement).focus({ preventScroll: true }); vivo?.busca();
  };
  let vivo: ReturnType<typeof vive> | null = null; mideUi(); render();
  document.getElementById('ui')!.appendChild(box); vivo = vive(game, box); (box.querySelector('#cnext') as HTMLElement).focus({ preventScroll: true });
  return box;
}
