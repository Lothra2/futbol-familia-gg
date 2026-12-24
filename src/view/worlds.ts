/** The four kingdoms as Nintendo World Cup pitches: every one has its own ground, its own patches and little things on the grass,
 *  its stands and its boards. Pure data, so the menu, the pitch and the tests read the same thing. */
export type WorldId = 'volcan' | 'bosque' | 'arrecife' | 'nubes';

/** What lies around the field. `tonos` go from what touches the grass to the farthest; `viva`: the light of it breathes (lava) or comes and goes (the sea). */
export interface Orilla { tipo: 'pista' | 'mar' | 'cielo' | 'lava'; desde: number; tonos: [string, string, string, string, string, string]; viva?: 'brilla' | 'olas' }
export interface World {
  name: string;
  /** The ground: three keys (dark, plain, light) for the field, for its worn parts and for the strip outside the lines. `siega` is how much the
   *  passes of the mower show and `manto` how much the tone wanders. */
  suelo: { tipo: 'hierba' | 'arena' | 'ceniza'; tonos: [string, string, string]; gasto: [string, string, string]; fuera: [string, string, string]; siega: number; manto: number; orilla: Orilla };
  /** Two tones of the ground for what the boots kick up. */
  stripe: [string, string];
  /** Past everything, the line colour, and the line of shade under it. */
  out: string; line: string; lineShade: string;
  /** The stands above the far touchline: wall, two seat tones. */
  wall: string; seats: [string, string];
  /** The lit boards: the letters of each message. */
  boards: string[]; boardText: string[];
  /** The hour that suits the kingdom. */
  time: 'day' | 'sunset' | 'night';
}

export const WORLDS: Record<WorldId, World> = {
  // the final: cold ash that has seen many battles, black rock and a river of lava around it
  volcan: {
    name: 'Volcán Dragón', stripe: ['#9c7f86', '#7d646e'], out: '#1c1220', line: '#fff1dc', lineShade: '#5d4653',
    suelo: { tipo: 'ceniza', tonos: ['#6d5562', '#8c717b', '#b2979b'], gasto: ['#66494e', '#826364', '#a08078'], fuera: ['#4e3a48', '#67505d', '#80687a'], siega: 0.9, manto: 1.5,
      orilla: { tipo: 'lava', desde: 13, viva: 'brilla', tonos: ['#1e1322', '#33222f', '#4d3542', '#d8401c', '#ff8a2a', '#ffd95a'] } },
    wall: '#2a1a30', seats: ['#4a3248', '#3b273b'], boards: ['#ff8a2a', '#ffd447', '#ff5e3a'], boardText: ['VOLCÁN DRAGÓN', 'FAMILIA GG', '¡FUEGO!'], time: 'day',
  },
  // the forest: a lawn cut that very morning, with the running track around it
  bosque: {
    name: 'Bosque Arcoíris', stripe: ['#6cc552', '#3f9440'], out: '#2c6a3a', line: '#ffffff', lineShade: '#3a8a3c',
    suelo: { tipo: 'hierba', tonos: ['#38903c', '#51ae48', '#83cf5c'], gasto: ['#7d8f45', '#97a653', '#b5bf6c'], fuera: ['#2c7a38', '#3f9440', '#5cae4c'], siega: 1.15, manto: 1.5,
      orilla: { tipo: 'pista', desde: 15, tonos: ['#94452f', '#ad5638', '#c26b48', '#2f7a3c', '#f4dcc4', '#276a35'] } },
    wall: '#22503a', seats: ['#3f7a58', '#33684a'], boards: ['#5ddb43', '#ffd447', '#ffffff'], boardText: ['BOSQUE ARCOÍRIS', 'FAMILIA GG', 'JUGO DE MANGO'], time: 'day',
  },
  // the reef: warm sand raked in the morning, and the sea at both ends
  arrecife: {
    name: 'Arrecife Coral', stripe: ['#f7e0a6', '#d8b670'], out: '#1f8fb8', line: '#ffffff', lineShade: '#c79d58',
    suelo: { tipo: 'arena', tonos: ['#cfa963', '#e8c983', '#fae6b0'], gasto: ['#bb945a', '#d4b074', '#e6c88e'], fuera: ['#c29c5a', '#d9b873', '#ecd298'], siega: 1, manto: 1.5,
      orilla: { tipo: 'mar', desde: 13, viva: 'olas', tonos: ['#d9b873', '#b08f5e', '#7fe3e0', '#3cc4d8', '#1f9cc4', '#f4ffff'] } },
    wall: '#1f5a8a', seats: ['#3d86ba', '#3174a6'], boards: ['#7be3ff', '#ffd447', '#ff8ac4'], boardText: ['ARRECIFE CORAL', 'FAMILIA GG', 'HELADOS OLA'], time: 'day',
  },
  // the clouds: a sky blue lawn that ends where the clouds do
  nubes: {
    name: 'Nube Alta', stripe: ['#a4e3f4', '#66b4dc'], out: '#4a9ad8', line: '#ffffff', lineShade: '#5a9fce',
    suelo: { tipo: 'hierba', tonos: ['#62aede', '#80c8ec', '#b0e6f8'], gasto: ['#90cde8', '#a9ddf0', '#c8eef8'], fuera: ['#58a2d4', '#72bbe4', '#92d2f0'], siega: 1, manto: 1.4,
      orilla: { tipo: 'cielo', desde: 11, tonos: ['#ffffff', '#e2ecfb', '#b9caee', '#8fa9dc', '#6fb8ea', '#4a9ad8'] } },
    wall: '#51468a', seats: ['#7a6eb4', '#695da2'], boards: ['#ffd447', '#ffffff', '#c8a8ff'], boardText: ['NUBE ALTA', 'FAMILIA GG', 'PANADERÍA LA NUBE'], time: 'day',
  },
};

/** A small deterministic noise for the patches: the same pitch every time for the same kingdom. */
export function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
