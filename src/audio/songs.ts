/** The tunes of the game. Original compositions written as data: sixteen steps per bar, degrees of the scale for the melody, roman numerals for the
 *  chords, and a groove for each part. `songBar` turns one bar into note events, so the live player, the tests and the tools share exactly the same
 *  music. Every kingdom has its own flavour: the forest is a cumbia, the reef a calypso, the clouds fly on a pulse of four, and the volcano is a
 *  battle of guitars; the menu is the anthem of the family. */

export type Percusion = 'kick' | 'snare' | 'clap' | 'hat' | 'ohat' | 'crash' | 'tom1' | 'tom2' | 'tom3' | 'conga1' | 'conga2' | 'bell' | 'guira' | 'shaker' | 'timbal';
export type Voice = 'lead' | 'harm' | 'arp' | 'bass' | 'stab' | 'pad' | 'gtr' | 'mute' | Percusion;
/** 0: always there. 1: the ornaments. 2: the fire that comes in when the match boils (orquesta.ts mixes them). */
export type Capa = 0 | 1 | 2;
export interface NoteEv { t: number; dur: number; voice: Voice; midi: number; vol: number; capa: Capa }

/** Sixteen steps for each instrument: `x` a hit, `X` a strong one, `o` a soft one, `.` nothing. */
type Golpes = Partial<Record<Percusion, string>>;
export interface Groove {
  /** The drums of each layer. */
  p0: Golpes; p1?: Golpes; p2?: Golpes;
  /** Bass: r root, 3, 5, 7, 8 (octave), a (the step under the next chord), `-` holds. */
  bajo: string;
  /** Arpeggio: the chord tone of each step (0 to 7, two octaves up), layer 1. */
  arp?: string;
  /** Chords, short (`x`) or held (`x---`), layer 1 or 2. */
  acordes?: string; capaAcordes?: Capa;
  /** A soft bed of the whole chord under the bar, layer 1. */
  colchon?: boolean;
  /** Electric guitar: `G` a power chord (`-` holds it), `m` a muted one, layer 2. */
  guitarra?: string;
}
interface Section { groove: string; chords: string[]; lead: string[] }
/** The instrument that sings the melody, and the one that plays the chords. */
export type Timbre = 'pulso' | 'acero' | 'acordeon' | 'sierra';
export interface Song {
  name: string; bpm: number; tonic: number; minor?: boolean; order: number[]; sections: Section[]; grooves: Record<string, Groove>;
  voz: Timbre; acordes: 'metal' | 'cuerda' | 'organo';
  /** How late the off steps come (0 to 0.33 of a step). */
  swing?: number; gain?: number;
}

const MAJOR = [0, 2, 4, 5, 7, 9, 11], MINOR = [0, 2, 3, 5, 7, 8, 10];

const degree = (tok: string, tonic: number, minor: boolean): number => {
  const m = /^([b#]?)(\d)([+-]*)$/.exec(tok);
  if (!m) throw new Error(`nota rara: ${tok}`);
  const sc = minor ? MINOR : MAJOR, d = Number(m[2]) - 1;
  const oct = (m[3].match(/\+/g)?.length ?? 0) - (m[3].match(/-/g)?.length ?? 0);
  return tonic + sc[d] + 12 * oct + (m[1] === 'b' ? -1 : m[1] === '#' ? 1 : 0);
};

/** A chord from its roman numeral, always counted on the major scale (bVI, bVII): semitones of the root over the tonic and of each tone over the root. */
export interface Acorde { root: number; tonos: number[] }
const ROMANO: Record<string, number> = { i: 0, ii: 2, iii: 4, iv: 5, v: 7, vi: 9, vii: 11 };
export function acorde(tok: string): Acorde {
  const m = /^([b#]?)([ivIV]+)(7|sus|maj7)?$/.exec(tok);
  if (!m) throw new Error(`acorde raro: ${tok}`);
  const root = (ROMANO[m[2].toLowerCase()] + (m[1] === 'b' ? -1 : m[1] === '#' ? 1 : 0) + 12) % 12, mayor = m[2] === m[2].toUpperCase();
  const tonos = m[3] === 'sus' ? [0, 5, 7] : [0, mayor ? 4 : 3, 7];
  if (m[3] === '7') tonos.push(10); if (m[3] === 'maj7') tonos.push(11);
  return { root, tonos };
}

export const SONGS: Record<string, Song> = {
  // ------------------------------------------------------------------ the anthem of the family
  menu: {
    name: '¡Vamos, familia!', bpm: 140, tonic: 60, voz: 'pulso', acordes: 'metal', order: [0, 0, 1, 2, 0, 1],
    grooves: {
      himno: {
        p0: { kick: 'X.....x.x.x.....', snare: '....X.......X..o', hat: 'x.o.x.o.x.o.x.o.' }, p1: { shaker: 'oxoxoxoxoxoxoxox', clap: '....x.......x...' }, p2: { kick: '..............xx', ohat: '..............x.' },
        bajo: 'r.rr..r.r.r.5.8.', arp: '0.2.1.3.2.4.3.5.', acordes: 'x..x..x.........', capaAcordes: 1, guitarra: 'G--mm.G--.mmG-mm',
      },
      vuela: {
        p0: { kick: 'X...x...X...x...', snare: '....X.......X...', ohat: '..x...x...x...x.' }, p1: { shaker: 'xoxoxoxoxoxoxoxo', clap: '....x.......x...' }, p2: { kick: '..........x...x.' },
        bajo: 'r.8.r.8.r.8.r.8a', arp: '0213243521324354', colchon: true, acordes: 'x-----x---------', capaAcordes: 2, guitarra: 'G-------G-------',
      },
      noche: {
        p0: { kick: 'X.........x.....', snare: '........X.......', hat: 'x...x...x...x...' }, p1: { shaker: 'o.o.x.o.o.o.x.o.' }, p2: { tom2: '............x.x.', tom1: '.............x.x' },
        bajo: 'r-----r-r-----5-', arp: '0.1.2.3.4.3.2.1.', colchon: true,
      },
    },
    sections: [
      { groove: 'himno', chords: ['I', 'V', 'vi', 'IV', 'I', 'V', 'IV V', 'I'], lead: [
        '5 . 5 1+ - . 2+ . 3+ - - . 2+ . 1+ .', '2+ - - 7 - . 5 . 7 - - . 2+ . 5+ .', '3+ - - 3+ - . 2+ . 1+ - - . 6 . 1+ .', '1+ - - 6 - . 4 . 6 - - - - . . .',
        '5 . 5 1+ - . 2+ . 3+ - - . 4+ . 5+ .', '5+ - - 2+ - . 7 . 2+ - - . 3+ . 4+ .', '4+ . 3+ . 1+ . 6 . 7 . 1+ . 2+ . 4+ .', '3+ - - 1+ - - - - . . 5 . 6 . 7 .'] },
      { groove: 'vuela', chords: ['IV', 'V', 'iii', 'vi', 'IV', 'V', 'I', 'V'], lead: [
        '6 - - - 1+ - 6 . 5 - 4 - 6 - - -', '7 - - - 2+ - 7 . 6 - 5 - 7 - - -', '5 - - - 7 - 3+ - - - 2+ - 1+ - 7 -', '1+ - - - - - 7 . 6 - - - . . 5 6',
        '1+ - - 1+ - . 1+ . 4+ - - - 3+ - 1+ -', '2+ - - 2+ - . 2+ . 5+ - - - 4+ - 2+ -', '3+ - - - - - 4+ . 5+ - - - 3+ - - -', '2+ - - - - - . . 5 . 5 . 6 . 7 .'] },
      { groove: 'noche', chords: ['vi', 'iii', 'IV', 'I', 'ii', 'vi', 'bVII', 'V'], lead: [
        '3+ - - - - - - - 1+ - - - 6 - - -', '7 - - - - - - - 5 - - - 3 - - -', '4 - - - 6 - - - 1+ - - - 6 - - -', '5 - - - - - - - . . . . 5 . 6 .',
        '4+ - - - - - - - 2+ - - - 6 - - -', '3+ - - - - - - - 1+ - - - 6 - - -', 'b7 - - - 2+ - - - 4+ - - - 2+ - - -', '5+ - - - 2+ - - - 7 . 7 . 2+ 2+ 2+ 2+'] },
    ],
  },
  // ------------------------------------------------------------------ the forest of the raccoons: a cumbia that plays tricks
  bosque: {
    name: 'Cumbia del mapache', bpm: 118, tonic: 62, minor: true, voz: 'acordeon', acordes: 'organo', order: [0, 0, 1, 2, 0, 1], swing: 0.1,
    grooves: {
      cumbia: {
        p0: { kick: 'X...x...X...x...', snare: '......o.......o.', guira: 'X.xxX.xxX.xxX.xx' }, p1: { conga1: '..x...xx..x...xx', conga2: 'x.......x.......', bell: 'x...x...x...x...' }, p2: { snare: '....X.......X...', ohat: '..x...x...x...x.' },
        bajo: 'r---3-5-r---3-5-', acordes: '..x...x...x...x.', capaAcordes: 0, guitarra: 'G---..m.G---..m.',
      },
      fiesta: {
        p0: { kick: 'X...x...X...x...', snare: '....x.......x...', guira: 'X.xxX.xxX.xxX.xx' }, p1: { conga1: '..xx..x...xx..x.', conga2: 'x.....x.x.....x.', bell: 'x.x.x.xxx.x.x.xx' }, p2: { clap: '....X.......X...', ohat: '..x...x...x...x.' },
        bajo: 'r-r-5-5-r-r-5-a-', arp: '4.2.3.4.4.2.3.4.', acordes: '..x...x...x...x.', capaAcordes: 0, guitarra: 'G-----G-G-----G-',
      },
      tambor: {
        p0: { kick: 'X..x..x.X..x..x.', conga1: 'x.xx.xx.x.xx.xx.', conga2: '...x..x....x..xx', guira: 'x.x.x.x.x.x.x.x.' }, p1: { timbal: 'x..x..x...x.x...', clap: 'x..x..x.........' }, p2: { tom1: 'x..x..x.........', tom3: '........x..x..x.' },
        bajo: 'r..r..r...5.3.5.',
      },
    },
    sections: [
      { groove: 'cumbia', chords: ['i', 'i', 'V7', 'V7', 'i', 'iv', 'V7', 'i'], lead: [
        '5 . 5 . 1+ - . 2+ . 3+ - . 2+ . 1+ .', '2+ . 1+ . 5 - - . 5 . 4 . 3 . 2 .', '2 . 2 . 4 - . 5 . 6 - . 5 . 4 .', '5 . 4 . 2 - - . 2 . 3 . 4 . 2 .',
        '5 . 5 . 1+ - . 2+ . 3+ - . 4+ . 3+ .', '4+ . 3+ . 1+ - - . 6 . 1+ . 3+ . 1+ .', '2+ . 1+ . #7 . 2+ . 4+ . 3+ . 2+ . #7 .', '1+ - . 1+ . . 1+ . . . . . . . . .'] },
      { groove: 'fiesta', chords: ['bIII', 'bVII', 'i', 'V7', 'bIII', 'bVII', 'V7', 'i'], lead: [
        '3+ - - 5+ - . 3+ . 7 - - . 1+ . 3+ .', '2+ - - 4+ - . 2+ . 7 - - . 5 . 7 .', '1+ - - 3+ - . 1+ . 5 - - . 4 . 5 .', '#7 - - 2+ - . #7 . 5 - - . 5 . #7 .',
        '3+ - - 5+ - . 3+ . 5+ - - . 6+ . 5+ .', '4+ - - 2+ - . 7 . 2+ - - . 3+ . 4+ .', '5+ . 4+ . 3+ . 2+ . #7 . 2+ . 4+ . 2+ .', '1+ - - - . . 5 . 1+ - - - . . . .'] },
      { groove: 'tambor', chords: ['i', 'i', 'iv', 'V7'], lead: [
        '1+ . . 1+ . . 1+ . . . 5 . 3 . 5 .', '1+ . . 1+ . . 1+ . . . 7 . 5 . 7 .', '4+ . . 4+ . . 4+ . . . 1+ . 6 . 1+ .', '2+ . . 2+ . . #7 . . . 5 . 6 . #7 .'] },
    ],
  },
  // ------------------------------------------------------------------ the reef of the sharks: calypso with steel drums
  arrecife: {
    name: 'Calipso del arrecife', bpm: 134, tonic: 67, voz: 'acero', acordes: 'organo', order: [0, 0, 1, 2, 0, 1],
    grooves: {
      calipso: {
        p0: { kick: 'X..x..x.X..x..x.', snare: '....x..o....x..o', hat: 'x.xxx.xxx.xxx.xx' }, p1: { bell: 'x.xx.x.xx.xx.x.x', conga1: '..x..x....x..x..', conga2: 'x.....x.x.....x.' }, p2: { clap: '....X.......X...', ohat: '..x...x...x...x.', timbal: '.............xxx' },
        bajo: 'r--5--8-r--5--8-', acordes: '..x..x....x..x..', capaAcordes: 0, guitarra: 'G--.m.G-G--.m.G-',
      },
      marea: {
        p0: { kick: 'X...x...X...x...', snare: '....X.......X...', hat: 'x.x.x.x.x.x.x.x.', ohat: '..x...x...x...x.' }, p1: { shaker: 'xoxoxoxoxoxoxoxo', conga1: '..x..x..x.x..x..', bell: 'x...x...x...x...' }, p2: { kick: '......x.......x.', clap: '....X.......X...' },
        bajo: 'r--r--5-r--r--a-', arp: '0243514602435146', acordes: 'x--x--x---------', capaAcordes: 1, guitarra: 'G-----G-G-------',
      },
      tambores: {
        p0: { kick: 'X..x..x.x..x..x.', conga1: 'x.xx.x.xx.xx.x.x', conga2: '..x..x....x..x..', timbal: 'x...x...x..x..x.' }, p1: { bell: 'x.xx.x.xx.xx.x.x', clap: 'x..x..x.........' }, p2: { tom1: 'x..x............', tom2: '......x.x.......', tom3: '...........x..x.' },
        bajo: 'r..r..r.5..5..5.',
      },
    },
    sections: [
      { groove: 'calipso', chords: ['I', 'I', 'IV', 'V', 'I', 'IV', 'V', 'I'], lead: [
        '1+ . 1+ . 1+ - . 7 . 6 - . 5 . 3 .', '5 - . 3 . . 5 - . . 5 . 6 . 7 .', '1+ . 1+ . 1+ - . 7 . 6 - . 4 . 6 .', '5 - . 2 . . 5 - . . 5 . 6 . 7 .',
        '1+ . 1+ . 3+ - . 2+ . 1+ - . 7 . 1+ .', '2+ - . 1+ . . 6 - . . 4 . 6 . 1+ .', '7 . 7 . 2+ - . 1+ . 7 - . 6 . 7 .', '1+ - . 1+ . . 1+ . . . . . . . . .'] },
      { groove: 'marea', chords: ['vi', 'IV', 'I', 'V', 'vi', 'IV', 'V', 'I'], lead: [
        '3+ - - . 3+ . 2+ . 1+ - - . 6 . 1+ .', '1+ - - . 6 . 4 . 6 - - - . . 6 .', '5 - - . 1+ . 3+ . 5+ - - . 3+ . 1+ .', '2+ - - - - - . . 2+ . 3+ . 4+ . 2+ .',
        '3+ - - . 3+ . 2+ . 1+ - - . 6 . 1+ .', '4+ - - . 3+ . 1+ . 6 - - . 1+ . 4+ .', '2+ . 7 . 5 . 7 . 2+ . 7 . 2+ . 5+ .', '1+ - - - . . 1+ . 1+ . . . . . . .'] },
      { groove: 'tambores', chords: ['I', 'I', 'IV', 'V'], lead: [
        '5 . . 5 . . 5 . 1+ - - - . . . .', '5 . . 5 . . 5 . 3+ - - - . . . .', '6 . . 6 . . 6 . 1+ - - - . . . .', '7 . . 7 . . 7 . 2+ . 2+ . 2+ . 2+ .'] },
    ],
  },
  // ------------------------------------------------------------------ the clouds of the owls: wide open sky over a pulse of four
  nubes: {
    name: 'Alas arriba', bpm: 128, tonic: 64, voz: 'sierra', acordes: 'cuerda', order: [0, 1, 0, 2, 1],
    grooves: {
      planeo: {
        p0: { kick: 'X...x...x...x...', clap: '....x.......x...', ohat: '..o...o...o...o.' }, p1: { hat: 'xoxoxoxoxoxoxoxo', shaker: '..x...x...x...x.' }, p2: { snare: '....X.......X...', kick: '..............x.' },
        bajo: '..r...r...r...r.', arp: '0123456543210123', colchon: true, acordes: 'x--x--x---x-----', capaAcordes: 2,
      },
      vuelo: {
        p0: { kick: 'X...x...x...x...', snare: '....X.......X...', ohat: '..x...x...x...x.' }, p1: { hat: 'xoxoxoxoxoxoxoxo', clap: '....x.......x...' }, p2: { kick: '..x.......x...x.', tom1: '.............x..', tom2: '..............x.', tom3: '...............x' },
        bajo: 'r.r8r.r8r.r8r.8a', arp: '0425364204253642', colchon: true, acordes: 'x..x..x...x..x..', capaAcordes: 1, guitarra: 'G-------G-------',
      },
      sueno: {
        p0: { hat: 'x...x...x...x...' }, p1: { shaker: 'o.o.o.o.o.o.o.o.' }, p2: { kick: 'X...x...x...x...', clap: '....x.......x...' },
        bajo: 'r---------------', arp: '0246531024653102', colchon: true,
      },
    },
    sections: [
      { groove: 'planeo', chords: ['IV', 'V', 'vi', 'I', 'IV', 'V', 'vi', 'V'], lead: [
        '1+ - - - - - 6 - 5 - - - 4 - 5 -', '5 - - - - - 7 - 2+ - - - 1+ - 7 -', '1+ - - - - - 3+ - - - - - 2+ - 1+ -', '5 - - - - - - - 3 - - - 5 - - -',
        '6 - - - - - 1+ - 3+ - - - 2+ - 1+ -', '2+ - - - - - 5+ - 4+ - - - 2+ - - -', '3+ - - - - - 5+ - 3+ - - - 1+ - - -', '2+ - - - 7 - - - 5 - - - 7 - - -'] },
      { groove: 'vuelo', chords: ['vi', 'IV', 'I', 'V', 'vi', 'IV', 'V', 'I'], lead: [
        '3+ . 3+ . 3+ - . 2+ . 1+ - . 6 . 1+ .', '1+ . 1+ . 1+ - . 6 . 4 - . 4 . 6 .', '5 . 5 . 5 - . 6 . 1+ - . 2+ . 3+ .', '2+ - - - - - . . 5 . 6 . 7 . 2+ .',
        '3+ . 3+ . 3+ - . 4+ . 5+ - . 3+ . 1+ .', '4+ . 4+ . 4+ - . 3+ . 1+ - . 6 . 1+ .', '2+ - - 2+ - . 3+ . 4+ - - 3+ - . 2+ .', '1+ - - - - - - - . . . . . . . .'] },
      { groove: 'sueno', chords: ['IV', 'V', 'vi', 'iii', 'IV', 'V', 'V', 'V'], lead: [
        '1+ - - - - - - - 6 - - - - - - -', '7 - - - - - - - 5 - - - - - - -', '1+ - - - - - - - 3+ - - - - - - -', '7 - - - - - - - 5 - - - - - - -',
        '6 - - - - - - - 1+ - - - 3+ - - -', '2+ - - - - - - - 5+ - - - - - - -', '5 . 5 . 6 . 6 . 7 . 7 . 1+ . 1+ .', '2+ . 2+ . 3+ . 3+ . 4+ . 4+ . 5+ 5+ 5+ 5+'] },
    ],
  },
  // ------------------------------------------------------------------ the volcano of the dragons: the last battle, guitars and a pentatonic riff
  volcan: {
    name: 'Corazón de dragón', bpm: 158, tonic: 57, minor: true, voz: 'pulso', acordes: 'metal', order: [0, 0, 1, 2, 0, 1],
    grooves: {
      batalla: {
        p0: { kick: 'X..x..x.X..x..x.', snare: '....X.......X...', hat: 'x.x.x.x.x.x.x.x.' }, p1: { shaker: 'xoxoxoxoxoxoxoxo', tom3: 'x.......x.......' }, p2: { kick: '..ox..ox..ox..ox', ohat: 'x...x...x...x...' },
        bajo: 'r.rrr.rrr.rrr.rr', arp: '0.4.2.4.0.4.3.4.', guitarra: 'G.mmm.mmG.mmm.mm',
      },
      heroe: {
        p0: { kick: 'X...x...X...x...', snare: '....X.......X...', ohat: 'x...x...x...x...' }, p1: { shaker: 'xoxoxoxoxoxoxoxo', clap: '....x.......x...' }, p2: { kick: '..x...x...x...xx', tom2: '..............x.', tom3: '...............x' },
        bajo: 'r.8.r.8.r.8.r.8a', arp: '0213021302130213', colchon: true, acordes: 'x-----x-x-------', capaAcordes: 1, guitarra: 'G-----G-G-------',
      },
      dragon: {
        p0: { kick: 'X.........x.....', snare: '........X.......', tom3: 'x.......x.x.....', tom2: '....x.x.....x.x.' }, p1: { hat: 'x...x...x...x...' }, p2: { kick: '..x...x...x...x.', crash: 'x...............' },
        bajo: 'r-----r-r-r-r---', colchon: true, guitarra: 'G-----m.G-m.G---',
      },
    },
    sections: [
      { groove: 'batalla', chords: ['i', 'i', 'bVI', 'bVII', 'i', 'i', 'bVI bVII', 'V'], lead: [
        '1+ . 1+ 1+ . 7 1+ . 3+ . 1+ . 7 . 5 .', '1+ . 1+ 1+ . 7 1+ . 4+ . 3+ . 1+ . 3+ .', '3+ - - 1+ - . 6 . 1+ - - 3+ - . 4+ .', '2+ - - 7 - . 4 . 7 - - - 2+ - - -',
        '1+ . 1+ 1+ . 7 1+ . 3+ . 1+ . 7 . 5 .', '1+ . 1+ 1+ . 7 1+ . 5+ . 4+ . 3+ . 1+ .', '3+ - 3+ . 1+ . 3+ . 4+ - 4+ . 2+ . 4+ .', '5+ - - - #7 - - - 2+ - - - 5 . 7 .'] },
      { groove: 'heroe', chords: ['bVI', 'bVII', 'i', 'i', 'bVI', 'bVII', 'bIII', 'V'], lead: [
        '3+ - - - - - 4+ . 3+ - 1+ - 6 - - -', '2+ - - - - - 3+ . 2+ - 7 - 4 - - -', '1+ - - - - - 2+ . 3+ - 5+ - 3+ - - -', '5+ - - - - - - - . . 5+ . 4+ . 3+ .',
        '6+ - - - - - 5+ . 4+ - 3+ - 1+ - - -', '4+ - - - - - 3+ . 2+ - 1+ - 7 - - -', '3+ - - - 5+ - - - 7+ - - - 5+ - - -', '5+ - - - #7 - - - 2+ - - - 5+ - - -'] },
      { groove: 'dragon', chords: ['i', 'i', 'bII', 'i', 'bVI', 'bVII', 'V7', 'V'], lead: [
        '1 - - - - - - - 5 - - - 4 - 3 -', '1 - - - - - - - - - - - . . . .', 'b2 - - - - - - - 4 - - - 6 - - -', '5 - - - - - - - . . . . 5 . 5 .',
        '6 - - - - - - - 1+ - - - 3+ - - -', '2+ - - - - - - - 7 - - - 4 - - -', '5 - - - #7 - - - 2+ - - - 4+ - - -', '5+ - - - - - - - 5 5 5 5 #7 #7 2+ 2+'] },
    ],
  },
  // ------------------------------------------------------------------ the penalties: a heart, a clock, and the strings that hold their breath
  penales: {
    name: 'Once pasos', bpm: 104, tonic: 64, minor: true, voz: 'sierra', acordes: 'cuerda', order: [0, 1], gain: 0.9,
    grooves: {
      latido: {
        p0: { kick: 'X.x.....X.x.....', hat: 'x...x...x...x...' }, p1: { shaker: '..o...o...o...o.' }, p2: { tom3: 'x.xxx.xxx.xxx.xx', snare: 'oooooooooooooooo' },
        bajo: 'r-------r-------', acordes: 'x.x.x.x.x.x.x.x.', capaAcordes: 1, colchon: true,
      },
    },
    sections: [
      { groove: 'latido', chords: ['i', 'i', 'bVI', 'V', 'i', 'iv', 'bVI', 'V7'], lead: [
        '5 . . . 5 . . . 6 - - - 5 - - -', '5 . . . 5 . . . #4 - - - 5 - - -', '1+ - - - - - - - 7 - - - 6 - - -', '5 - - - - - - - #7 - - - 2+ - - -',
        '3+ . . . 3+ . . . 4+ - - - 3+ - - -', '1+ . . . 1+ . . . 6 - - - 4 - - -', '3+ - - - - - - - 2+ - - - 1+ - - -', '#7 - - - - - - - 4 - - - 2 - - -'] },
      { groove: 'latido', chords: ['i', 'bVII', 'bVI', 'V', 'i', 'bVII', 'bVI', 'V'], lead: [
        '1 . 5 . 1+ . 5 . 1 . 5 . 1+ . 5 .', '7- . 4 . 7 . 4 . 7- . 4 . 7 . 4 .', '6- . 3 . 6 . 3 . 6- . 3 . 6 . 3 .', '5- . 2 . 5 . 2 . 5- . 2 . #7- . 2 .',
        '1 . 5 . 1+ . 5 . 3+ . 1+ . 5 . 3 .', '7- . 4 . 7 . 4 . 2+ . 7 . 4 . 2 .', '6- . 3 . 6 . 1+ . 3+ - - - 1+ - - -', '2+ - - - - - - - #7 - - - . . . .'] },
    ],
  },
};

export const SONG_NAMES = Object.keys(SONGS);
export const songBars = (s: Song): number => s.order.reduce((n, i) => n + s.sections[i].lead.length, 0);
export const stepSeconds = (s: Song): number => 60 / s.bpm / 4;

/** Which section a bar is in, how far into it, how many times that section has been heard before, and whether the loop starts there. */
export function lugar(s: Song, bar: number): { sec: Section; dentro: number; vez: number; ultimo: boolean } {
  const total = songBars(s); let b = ((bar % total) + total) % total;
  for (let k = 0; k < s.order.length; k++) {
    const sec = s.sections[s.order[k]];
    if (b < sec.lead.length) return { sec, dentro: b, vez: s.order.slice(0, k).filter((x) => x === s.order[k]).length, ultimo: b === sec.lead.length - 1 };
    b -= sec.lead.length;
  }
  throw new Error('compás fuera de la canción');
}
/** The first bar of section `k` of the order (the music comes back from a goal at the start of a part). */
export const barraDe = (s: Song, k: number): number => s.order.slice(0, k % s.order.length).reduce((n, i) => n + s.sections[i].lead.length, 0);

/** The tones of a chord around `centro`, each in the octave that leaves it nearest: the chords follow each other without jumping. */
export function voces(tonic: number, a: Acorde, centro: number): number[] {
  return a.tonos.map((t) => { let m = tonic + a.root + t; while (m >= centro + 6) m -= 12; while (m < centro - 6) m += 12; return m; }).sort((x, y) => x - y);
}
const FUERZA: Record<string, number> = { X: 1, x: 0.78, o: 0.42 };
const LARGO: Partial<Record<Percusion, number>> = { crash: 1.4, ohat: 0.2, tom1: 0.25, tom2: 0.28, tom3: 0.35 };
const VOL: Record<Percusion, number> = { kick: 0.62, snare: 0.4, clap: 0.26, hat: 0.13, ohat: 0.13, crash: 0.24, tom1: 0.36, tom2: 0.36, tom3: 0.4, conga1: 0.24, conga2: 0.28, bell: 0.09, guira: 0.13, shaker: 0.1, timbal: 0.22 };
/** The roll that closes a part: the drums of the last beat give way to it. */
const REDOBLE: [number, Percusion, number][] = [[12, 'snare', 0.8], [13, 'snare', 0.6], [13, 'tom1', 0.8], [14, 'tom2', 0.9], [15, 'tom3', 1]];

/** Note events of one bar (bar index counts from 0 and wraps around the loop). Times are seconds from the start of the bar. */
export function songBar(s: Song, bar: number): NoteEv[] {
  const { sec, dentro, vez, ultimo } = lugar(s, bar), G = s.grooves[sec.groove], minor = !!s.minor, st = stepSeconds(s);
  const T = (k: number): number => (k + (k % 2 ? s.swing ?? 0 : 0)) * st;
  const cs = sec.chords[dentro].split(' ').map(acorde), en = (k: number): Acorde => cs[Math.min(cs.length - 1, Math.floor((k / 16) * cs.length))];
  const next = lugar(s, bar + 1), sig = acorde(next.sec.chords[next.dentro].split(' ')[0]);
  const out: NoteEv[] = [];
  const nota = (k: number, len: number, voice: Voice, midi: number, vol: number, capa: Capa, art = 0.92): void => { out.push({ t: T(k), dur: Math.max(st * 0.5, len * st * art), voice, midi, vol, capa }); };

  // ---- the melody. A part heard for the second time is sung in two voices: the second one takes the tone of the chord that lies right below
  const toks = sec.lead[dentro].trim().split(/\s+/);
  for (let i = 0; i < 16; i++) {
    const tok = toks[i]; if (tok === '.' || tok === '-') continue;
    let len = 1; while (i + len < 16 && toks[i + len] === '-') len++;
    const m = degree(tok, s.tonic, minor), suelta = toks[i + len] === '.' ? 1.35 : 0.96;   // (a note with room after it rings a little longer)
    nota(i, len, 'lead', m, i % 4 === 0 || len > 2 ? 0.2 : 0.17, 0, suelta);
    if (vez > 0) {
      const a = en(i); let h = m - 3; while (h > m - 10 && !a.tonos.some((t) => (((h - s.tonic - a.root - t) % 12) + 12) % 12 === 0)) h--;
      nota(i, len, 'harm', h, 0.11, 0, suelta);
    }
  }
  // ---- the bass
  const B = G.bajo;
  for (let i = 0; i < 16; i++) {
    const ch = B[i]; if (ch === '.' || ch === '-') continue;
    let len = 1; while (i + len < 16 && B[i + len] === '-') len++;
    const a = en(i); let r = s.tonic + a.root; while (r > 46) r -= 12; while (r < 34) r += 12;
    let q = s.tonic + sig.root; while (q > r + 6) q -= 12; while (q < r - 6) q += 12;
    const m = ch === '3' ? r + a.tonos[1] : ch === '5' ? r + 7 : ch === '7' ? r + 10 : ch === '8' ? r + 12 : ch === 'a' ? (q === r ? r + 7 : q > r ? q - 1 : q + 1) : r;
    nota(i, len, 'bass', m, i % 4 === 0 ? 0.32 : 0.27, 0, 0.9);
  }
  // ---- ornaments
  if (G.arp) for (let i = 0; i < 16; i++) {
    const ch = G.arp[i]; if (ch === '.') continue;
    const a = en(i), k = Number(ch), n = a.tonos.length, v = voces(s.tonic, a, 66); nota(i, 1, 'arp', v[k % n] + 12 * Math.floor(k / n), i % 4 === 0 ? 0.075 : 0.06, 1, 0.8);
  }
  if (G.colchon) cs.forEach((a, i) => { for (const m of voces(s.tonic, a, 58)) nota((i * 16) / cs.length, 16 / cs.length, 'pad', m, 0.075, 1, 1.04); });
  if (G.acordes) for (let i = 0; i < 16; i++) {
    if (G.acordes[i] !== 'x') continue;
    let len = 1; while (i + len < 16 && G.acordes[i + len] === '-') len++;
    for (const m of voces(s.tonic, en(i), 62)) nota(i, len, 'stab', m, 0.1, G.capaAcordes ?? 1, len > 1 ? 0.95 : 0.8);
  }
  if (G.guitarra) for (let i = 0; i < 16; i++) {
    const ch = G.guitarra[i]; if (ch !== 'G' && ch !== 'm') continue;
    let len = 1; while (i + len < 16 && G.guitarra[i + len] === '-') len++;
    let r = s.tonic + en(i).root; while (r > 51) r -= 12; while (r < 40) r += 12;
    nota(i, len, ch === 'G' ? 'gtr' : 'mute', r, ch === 'G' ? 0.2 : 0.26, 2, 0.98);
  }
  // ---- the drums, a crash where a part begins and a roll where it ends
  const redoble = ultimo && !!G.p0.snare;
  ([G.p0, G.p1, G.p2] as (Golpes | undefined)[]).forEach((P, capa) => {
    for (const [v, pat] of Object.entries(P ?? {}) as [Percusion, string][]) for (let k = 0; k < 16; k++) {
      const f = FUERZA[pat[k]]; if (!f || (redoble && k >= 12 && v !== 'kick' && v !== 'guira' && v !== 'shaker')) continue;
      out.push({ t: T(k), dur: LARGO[v] ?? 0.12, voice: v, midi: 0, vol: VOL[v] * f, capa: capa as Capa });
    }
  });
  if (redoble) for (const [k, v, f] of REDOBLE) out.push({ t: T(k), dur: LARGO[v] ?? 0.12, voice: v, midi: 0, vol: VOL[v] * f, capa: 0 });
  if (dentro === 0 && s.voz !== 'sierra' || dentro === 0 && vez > 0) out.push({ t: 0, dur: 1.4, voice: 'crash', midi: 0, vol: VOL.crash, capa: 0 });
  return out;
}

// ------------------------------------------------------------------------------------------------ the short pieces
/** A piece of the moment (a goal, the end of a match), in the key of the tune that is playing: steps of a sixteenth, `[step, length, voice, degree over
 *  the tonic in semitones or a chord, volume]`. */
export interface Pieza { pasos: number; calor: number; /** Its own tempo and key, when it does not take those of the tune that is playing. */ bpm?: number; tonic?: number; ev: (tonic: number, st: number) => NoteEv[] }
type Fila = [paso: number, len: number, voz: Voice, semis: number, vol: number];
const pieza = (pasos: number, filas: Fila[]): Pieza => ({ pasos, calor: 1, ev: (tonic, st) => filas.map(([k, len, voice, semis, vol]) => ({ t: k * st, dur: Math.max(0.05, len * st * 0.95), voice, midi: tonic + semis, vol, capa: 0 as Capa })) });
const acordeEn = (k: number, len: number, voz: Voice, semis: number[], vol: number): Fila[] => semis.map((s) => [k, len, voz, s, vol] as Fila);

/** ¡Gol! of the family: the brass goes up the chord and the whole band lands on the tonic. */
export const FANFARRIA = pieza(32, [
  [0, 0, 'crash', 0, 0.34], [0, 0, 'kick', 0, 0.7], [0, 0, 'snare', 0, 0.45],
  [0, 2, 'lead', 7, 0.22], [2, 1, 'lead', 7, 0.2], [3, 1, 'lead', 7, 0.2], [4, 3, 'lead', 12, 0.24], [7, 1, 'lead', 11, 0.2], [8, 3, 'lead', 12, 0.22], [11, 1, 'lead', 14, 0.2], [12, 4, 'lead', 16, 0.25],
  [16, 3, 'lead', 17, 0.24], [19, 1, 'lead', 16, 0.2], [20, 3, 'lead', 14, 0.22], [23, 1, 'lead', 16, 0.2], [24, 8, 'lead', 19, 0.26],
  [4, 3, 'harm', 7, 0.14], [8, 3, 'harm', 4, 0.13], [12, 4, 'harm', 12, 0.15], [16, 3, 'harm', 12, 0.14], [20, 3, 'harm', 11, 0.14], [24, 8, 'harm', 12, 0.16],
  ...acordeEn(0, 4, 'stab', [0, 4, 7], 0.13), ...acordeEn(4, 4, 'stab', [0, 4, 7], 0.12), ...acordeEn(8, 4, 'stab', [0, 4, 9], 0.12), ...acordeEn(12, 4, 'stab', [0, 4, 7], 0.13), ...acordeEn(16, 4, 'stab', [0, 5, 9], 0.14), ...acordeEn(20, 4, 'stab', [-1, 2, 7], 0.14), ...acordeEn(24, 8, 'stab', [0, 4, 7], 0.15),
  [0, 4, 'bass', -24, 0.34], [4, 4, 'bass', -12, 0.3], [8, 4, 'bass', -15, 0.32], [12, 4, 'bass', -12, 0.3], [16, 4, 'bass', -19, 0.34], [20, 4, 'bass', -17, 0.34], [24, 8, 'bass', -24, 0.36],
  [0, 4, 'gtr', -12, 0.2], [16, 4, 'gtr', -7, 0.2], [20, 4, 'gtr', -5, 0.2], [24, 8, 'gtr', -12, 0.24],
  [4, 0, 'kick', 0, 0.6], [8, 0, 'kick', 0, 0.6], [12, 0, 'kick', 0, 0.6], [16, 0, 'kick', 0, 0.65], [20, 0, 'kick', 0, 0.6], [24, 0, 'kick', 0, 0.75], [4, 0, 'clap', 0, 0.3], [12, 0, 'clap', 0, 0.3], [20, 0, 'clap', 0, 0.3],
  [21, 0, 'snare', 0, 0.26], [22, 0, 'snare', 0, 0.32], [23, 0, 'snare', 0, 0.38], [24, 0, 'crash', 0, 0.36], [24, 0, 'snare', 0, 0.45], [28, 0, 'tom1', 0, 0.3], [29, 0, 'tom2', 0, 0.32], [30, 0, 'tom3', 0, 0.36],
]);
/** ¡Ay! A goal against: it falls by semitones, and a drum closes the door. */
export const LAMENTO = pieza(16, [
  [0, 0, 'tom3', 0, 0.42], [0, 2, 'lead', 12, 0.2], [2, 2, 'lead', 11, 0.19], [4, 2, 'lead', 10, 0.19], [6, 2, 'lead', 9, 0.18], [8, 7, 'lead', 8, 0.21], [8, 7, 'harm', 3, 0.13],
  ...acordeEn(0, 6, 'stab', [0, 3, 7], 0.11), ...acordeEn(8, 7, 'stab', [-4, 0, 3], 0.13), [0, 6, 'bass', -12, 0.3], [8, 7, 'bass', -16, 0.34], [8, 0, 'kick', 0, 0.6], [8, 0, 'crash', 0, 0.2], [14, 0, 'tom2', 0, 0.3], [15, 0, 'tom3', 0, 0.34],
]);

/** A few bars of the anthem of the family and a last chord: the matches end with it, whatever tune was playing. */
const frase = (compases: number[], calor: number, tonos: number[], canta: number): Pieza => ({
  pasos: compases.length * 16 + 16, calor,
  ev: (tonic, st) => {
    const s: Song = { ...SONGS.menu, tonic, bpm: 60 / st / 4 }, fin = compases.length * 16, out = compases.flatMap((b, k) => songBar(s, b).map((e) => ({ ...e, t: e.t + k * 16 * st })));
    const f: Fila[] = [[fin, 12, 'lead', canta, 0.24], [fin, 12, 'harm', canta - (tonos[1] === 3 ? 4 : 5), 0.15], ...acordeEn(fin, 12, 'stab', tonos, 0.15), ...acordeEn(fin, 14, 'pad', tonos.map((x) => x - 12), 0.09), [fin, 12, 'bass', tonos[0] - 24, 0.36], [fin, 0, 'kick', 0, calor > 0.5 ? 0.75 : 0.45], [fin, 0, 'crash', 0, calor > 0.5 ? 0.36 : 0.16]];
    if (calor > 0.5) f.push([fin, 10, 'gtr', tonos[0] - 12, 0.24], [fin, 0, 'snare', 0, 0.45], [fin + 4, 0, 'tom1', 0, 0.32], [fin + 6, 0, 'tom2', 0, 0.34], [fin + 8, 0, 'tom3', 0, 0.4], [fin + 8, 0, 'kick', 0, 0.7]);
    return [...out, ...pieza(16, f).ev(tonic, st)];
  },
});
/** The jingles of the end of a match, by the name the screens ask for. */
export const FINALES: Record<string, Pieza> = {
  win: frase([12, 13, 14], 1, [0, 4, 7], 12), champion: frase([20, 21, 22, 41, 42, 14], 1, [0, 4, 7], 24), draw: frase([26], 0.3, [0, 4, 7], 7), lose: frase([28], 0.1, [-3, 0, 4], 9),
};

// ------------------------------------------------------------------------------------------------ the pieces of the scenes
/** Both scenes are drawn on this pulse: a sixteenth is a tenth of a second, a beat 400 ms and a bar 1.6 s, so what is seen falls on what is heard. */
export const PULSO = 150;
/** The hits of a drum on several steps. */
const golpes = (v: Percusion, pasos: number[], vol: number, crece = 0): Fila[] => pasos.map((k, i) => [k, 0, v, 0, vol + crece * i] as Fila);
/** A bar and a half beat of rock under a chord: root on the bass and the guitar, the chord on the off beats, an arpeggio on top. */
const vamp = (k: number, raiz: number, tonos: number[], fuerte = false): Fila[] => [
  [k, 0, 'kick', 0, 0.7], [k + 3, 0, 'kick', 0, 0.42], [k + 4, 0, 'snare', 0, 0.42], [k + 6, 0, 'kick', 0, 0.5], [k, 0, 'crash', 0, fuerte ? 0.34 : 0.17],
  ...golpes('hat', [k, k + 2, k + 4, k + 6], 0.16), [k + 7, 0, 'ohat', 0, 0.12],
  [k, 3, 'gtr', raiz - 12, 0.22], [k + 3, 1, 'mute', raiz - 12, 0.2], [k + 4, 2, 'gtr', raiz - 12, 0.19], [k + 6, 1, 'mute', raiz - 12, 0.2], [k + 7, 1, 'mute', raiz - 12, 0.18],
  [k, 2, 'bass', raiz - 24, 0.34], [k + 2, 1, 'bass', raiz - 24, 0.26], [k + 3, 1, 'bass', raiz - 12, 0.24], [k + 4, 2, 'bass', raiz - 24, 0.32], [k + 6, 1, 'bass', raiz - 12, 0.25], [k + 7, 1, 'bass', raiz - 24, 0.26],
  ...acordeEn(k, 2, 'stab', tonos, 0.11), ...acordeEn(k + 3, 1, 'stab', tonos, 0.09), ...acordeEn(k + 6, 1, 'stab', tonos, 0.09),
  ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => [k + i, 1, 'arp', tonos[[0, 1, 2, 1, 2, 0, 1, 2][i]] + 12, 0.05] as Fila),
];
/** The opening of the game (ui/apertura.ts), nine bars: a ball that falls in the dark, the family one by one, the four rivals, the cup, a shot that
 *  breaks the screen and the name of the game on the oldest cadence of the heroes (bVI, bVII, I). */
export const APERTURA: Pieza = { ...pieza(144, [
  // the ball bounces: 4, 8, 11 and 13
  ...acordeEn(0, 15, 'pad', [-12, -5, 0], 0.09), [0, 14, 'bass', -24, 0.2], [4, 0, 'tom3', 0, 0.5], [4, 0, 'kick', 0, 0.5], [8, 0, 'tom3', 0, 0.36], [11, 0, 'tom2', 0, 0.3], [13, 0, 'tom2', 0, 0.26],
  [8, 5, 'harm', 7, 0.1], [11, 4, 'harm', 12, 0.09], ...golpes('snare', [12, 13, 14, 15], 0.12, 0.08),
  // six of the family, half a bar each
  ...vamp(16, 0, [0, 3, 7], true), ...vamp(24, -4, [-4, 0, 3]), ...vamp(32, -2, [-2, 2, 5], true), ...vamp(40, 3, [3, 7, 10]), ...vamp(48, 5, [5, 8, 12], true), ...vamp(56, -5, [-5, -1, 2]),
  [16, 3, 'lead', 12, 0.24], [19, 1, 'lead', 14, 0.2], [20, 4, 'lead', 15, 0.24], [24, 3, 'lead', 15, 0.23], [27, 1, 'lead', 14, 0.2], [28, 2, 'lead', 12, 0.22], [30, 2, 'lead', 8, 0.2],
  [32, 3, 'lead', 10, 0.23], [35, 1, 'lead', 12, 0.2], [36, 3, 'lead', 14, 0.24], [39, 1, 'lead', 17, 0.21], [40, 3, 'lead', 15, 0.23], [43, 1, 'lead', 14, 0.2], [44, 2, 'lead', 15, 0.22], [46, 2, 'lead', 19, 0.23],
  [48, 3, 'lead', 20, 0.25], [51, 1, 'lead', 19, 0.21], [52, 2, 'lead', 17, 0.23], [54, 2, 'lead', 20, 0.23], [56, 4, 'lead', 19, 0.25], [60, 1, 'lead', 11, 0.2], [61, 1, 'lead', 14, 0.21], [62, 2, 'lead', 19, 0.23],
  [16, 8, 'harm', 7, 0.11], [24, 8, 'harm', 0, 0.11], [32, 8, 'harm', 5, 0.11], [40, 8, 'harm', 10, 0.11], [48, 8, 'harm', 12, 0.12], [56, 6, 'harm', 14, 0.12],
  ...golpes('snare', [61, 62, 63], 0.24, 0.07),
  // the four rivals come down one by one, each a third higher
  ...[0, 3, 6, 9].flatMap((r, i): Fila[] => [[64 + i * 4, 0, 'kick', 0, 0.8], [64 + i * 4, 0, 'snare', 0, 0.4], [64 + i * 4, 0, 'tom3', 0, 0.42], [64 + i * 4, 0, 'crash', 0, 0.16 + i * 0.05], [64 + i * 4, 3, 'gtr', r - 12, 0.27], [64 + i * 4, 3, 'bass', r - 24, 0.38], ...acordeEn(64 + i * 4, 2, 'stab', [r, r + 3, r + 6], 0.13), [66 + i * 4, 0, 'tom2', 0, 0.26], [67 + i * 4, 0, 'tom3', 0, 0.3]]),
  // the cup shines
  ...acordeEn(80, 8, 'pad', [-4, 0, 3, 8], 0.1), [80, 8, 'bass', -28, 0.3], [80, 0, 'crash', 0, 0.26], ...[8, 12, 15, 20, 24, 27, 32, 27].map((m, i) => [80 + i, 2, 'arp', m, 0.12] as Fila), [80, 8, 'harm', 15, 0.12],
  // the run, the jump and the blow
  ...acordeEn(88, 8, 'pad', [-5, -1, 2, 5], 0.1), ...golpes('kick', [88, 90, 92, 94], 0.45, 0.07), ...golpes('snare', [88, 89, 90, 91, 92, 93, 94, 95], 0.1, 0.05), ...[11, 12, 14, 15, 17, 18, 19, 20].map((m, i) => [88 + i, 1, 'lead', m, 0.13 + i * 0.013] as Fila), [88, 8, 'bass', -17, 0.3],
  [96, 0, 'kick', 0, 0.95], [96, 0, 'crash', 0, 0.42], [96, 0, 'snare', 0, 0.5], [96, 8, 'gtr', -12, 0.28], [96, 8, 'bass', -24, 0.42], [96, 2, 'lead', 24, 0.24], ...acordeEn(96, 6, 'stab', [0, 3, 7], 0.12), ...[0, 3, 7, 12, 15, 19, 24, 27].map((m, i) => [96 + i, 1, 'arp', m, 0.06 + i * 0.012] as Fila),
  // it hits the glass, and the glass goes
  [104, 0, 'snare', 0, 0.42], [104, 0, 'bell', 0, 0.3], [104, 0, 'kick', 0, 0.6], [108, 0, 'crash', 0, 0.4], [108, 0, 'tom1', 0, 0.36], [109, 0, 'tom1', 0, 0.36], [110, 0, 'tom2', 0, 0.42], [111, 0, 'tom3', 0, 0.48], [110, 1, 'lead', 7, 0.18], [111, 1, 'lead', 12, 0.2],
  // the name of the game
  ...[[112, -4, 15, 12], [118, -2, 17, 14]].flatMap(([k, r, m, h]): Fila[] => [[k, 0, 'kick', 0, 0.9], [k, 0, 'crash', 0, 0.36], [k, 0, 'snare', 0, 0.44], [k, 5, 'gtr', r - 12, 0.27], [k, 5, 'bass', r - 24, 0.4], ...acordeEn(k, 5, 'stab', [r, r + 4, r + 7], 0.15), [k, 5, 'lead', m, 0.26], [k, 5, 'harm', h, 0.16]]),
  [115, 0, 'kick', 0, 0.5], [116, 0, 'snare', 0, 0.36], ...golpes('snare', [122, 123, 124, 125, 126, 127], 0.18, 0.06), [122, 0, 'kick', 0, 0.55], [124, 0, 'tom2', 0, 0.34], [126, 0, 'tom3', 0, 0.4], [124, 2, 'lead', 17, 0.2], [126, 2, 'lead', 19, 0.22],
  [128, 0, 'kick', 0, 1], [128, 0, 'crash', 0, 0.46], [128, 0, 'snare', 0, 0.5], [128, 13, 'gtr', -12, 0.28], [128, 14, 'bass', -24, 0.42], ...acordeEn(128, 13, 'stab', [0, 4, 7, 12], 0.15), ...acordeEn(128, 15, 'pad', [-12, -5, 0, 4], 0.1), [128, 13, 'lead', 24, 0.27], [128, 13, 'harm', 19, 0.18],
  [132, 0, 'tom1', 0, 0.36], [134, 0, 'tom2', 0, 0.38], [136, 0, 'tom3', 0, 0.44], [136, 0, 'kick', 0, 0.8], [136, 0, 'crash', 0, 0.24], ...[12, 16, 19, 24, 28, 31, 36].map((m, i) => [129 + i, 2, 'arp', m, 0.09] as Fila),
]), bpm: PULSO, tonic: 60 };
/** The presentation of a match (ui/vs.ts), four bars: the trip, the bang of the two sides, the family calls, the rivals answer, and the last blow. */
export const DUELO: Pieza = { ...pieza(64, [
  // the plane
  ...acordeEn(0, 8, 'pad', [-4, 0, 3, 7], 0.1), ...acordeEn(8, 8, 'pad', [-2, 2, 5, 9], 0.1), [0, 7, 'bass', -28, 0.28], [8, 7, 'bass', -26, 0.28], ...golpes('kick', [0, 4, 8, 12], 0.4), ...golpes('shaker', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], 0.1), ...golpes('clap', [4, 12], 0.2),
  [0, 3, 'lead', 7, 0.18], [3, 3, 'lead', 12, 0.19], [6, 2, 'lead', 15, 0.19], [8, 5, 'lead', 17, 0.21], ...[8, 12, 15, 19, 15, 12, 8, 12, 10, 14, 17, 21, 17, 14, 10, 14].map((m, i) => [i, 1, 'arp', m, 0.06] as Fila), ...golpes('snare', [12, 13, 14, 15], 0.18, 0.09),
  // the bang, and a riff that walks
  [16, 0, 'kick', 0, 1], [16, 0, 'crash', 0, 0.46], [16, 0, 'snare', 0, 0.5], [16, 0, 'tom3', 0, 0.45], ...vamp(16, 0, [0, 3, 7], true), [16, 7, 'harm', 12, 0.13], [16, 5, 'lead', 24, 0.2],
  // the family calls
  ...vamp(24, -4, [-4, 0, 3]), [24, 2, 'lead', 15, 0.25], [26, 1, 'lead', 15, 0.22], [27, 1, 'lead', 17, 0.22], [28, 4, 'lead', 19, 0.27], [24, 4, 'harm', 12, 0.15], [28, 4, 'harm', 15, 0.16],
  // the rivals answer, lower and darker
  ...vamp(32, 1, [1, 5, 8], true), [32, 2, 'lead', 3, 0.25], [34, 1, 'lead', 3, 0.22], [35, 1, 'lead', 5, 0.22], [36, 4, 'lead', 1, 0.27], [32, 4, 'gtr', -23, 0.24], [36, 4, 'harm', -4, 0.16], ...golpes('tom3', [37, 38, 39], 0.26, 0.07),
  // both at once
  ...vamp(40, -5, [-5, -1, 2]), ...golpes('snare', [40, 41, 42, 43, 44, 45, 46, 47], 0.12, 0.05), ...[11, 14, 17, 19, 20, 19, 17, 14].map((m, i) => [40 + i, 1, 'lead', m, 0.2] as Fila), [40, 8, 'harm', 7, 0.13],
  ...vamp(48, 0, [0, 3, 7], true), [48, 3, 'lead', 12, 0.25], [51, 1, 'lead', 14, 0.21], [52, 3, 'lead', 15, 0.25], [55, 1, 'lead', 19, 0.23], [48, 8, 'harm', 7, 0.14],
  [56, 0, 'kick', 0, 1], [56, 0, 'crash', 0, 0.44], [56, 0, 'snare', 0, 0.5], [56, 7, 'gtr', -12, 0.29], [56, 7, 'bass', -24, 0.42], ...acordeEn(56, 6, 'stab', [0, 3, 7], 0.15), [56, 7, 'lead', 24, 0.26], [56, 7, 'harm', 19, 0.16], [60, 0, 'tom2', 0, 0.34], [61, 0, 'tom3', 0, 0.4], [62, 0, 'kick', 0, 0.6],
]), bpm: PULSO, tonic: 60 };
/** Everything that is played once, by name. */
export const PIEZAS: Record<string, Pieza> = { ...FINALES, apertura: APERTURA, duelo: DUELO };
