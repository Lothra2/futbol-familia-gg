import type { Btn } from '../input/router';
import { SIGNOS, svgDe } from './botones';

/** The signs of the buttons for the pages of the guide, the same ones that the buttons of the screen have, in a box of 24 x 24. */
const caja = (d: (typeof SIGNOS)[Btn]): string => svgDe(d, 24);
export const ICONS: Record<Btn | 'kick', string> = { shoot: caja(SIGNOS.shoot), pass: caja(SIGNOS.pass), sprint: caja(SIGNOS.sprint), special: caja(SIGNOS.special), jump: caja(SIGNOS.jump), kick: caja(SIGNOS.kick) };
