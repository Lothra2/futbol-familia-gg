import type Phaser from 'phaser';
import type { Match, Player } from '../core/state';
import type { MatchConfig } from '../app/controller';
import type { MatchResult } from '../app/progress';
import type { CupOutcome } from '../app/cup';
import type { DailyResult } from '../app/daily';
import { xpToNext } from '../app/progress';
import { LEVEL_XP, levelForXp } from '../save/save';
import { T_ES } from '../data/text.es';
import { kingdomOf } from '../data/kingdoms';
import type { CharId } from '../core/types';
import { asset } from '../asset';
import { icon } from './menuicons';
import { services } from '../app/services';
import { Final, FIN_T, type Como } from './final';
import { LETRERO, Lienzo, letrasHtml, mideUi, type Actor } from './lienzo';
import { paseo } from './creditos';

const NAMES: Record<string, string> = { papa: 'Papá', mama: 'Mamá', sophie: 'Sophie', alana: 'Alana', juandi: 'Juandi', thor: 'Thor' };

export interface ResultDeps {
  avatar: (id: string, scale: number) => string;
  xpOf: (id: CharId) => number;
  onAgain: () => void; onMenu: () => void;
  /** Starts the next match of the Cup (or repeats the one that was lost). */
  onNext?: () => void;
  onCredits: () => void;
  /** Everybody who played, with the clothes they wore, and what to do when the picture covers the match. */
  gente?: { p: Player; a: Actor }[]; tapado?: () => void;
  suave?: boolean;
}

/** What the end of a match says: the word of the moment, the ribbon, who goes on the podium and what for. */
export interface Resumen { como: Como; grito: string; cinta?: string; star?: Player; nombre: string; hizo: string; gana: 0 | 1 | null; pens?: [number, number]; oro: boolean; trofeo?: string; campeon: boolean; titulo: string; mensaje: string }
export function resumen(m: Match, cfg: Pick<MatchConfig, 'rival' | 'versus'>, cup: CupOutcome | null): Resumen {
  const [a, b] = m.score, pw = m.penWinner, won = a > b || (a === b && pw === 0), draw = a === b && pw === null, rival = kingdomOf(cfg.rival as 'dragon'), campeon = cup?.kind === 'champion';
  const mejor = (team: 0 | 1): Player | undefined => m.players.filter((p) => p.team === team && p.role !== 'gk').sort((p, q) => q.stats2.goals * 3 + q.stats2.assists - (p.stats2.goals * 3 + p.stats2.assists))[0];
  const tiros = (s: 0 | 1): number => m.pen?.kicks[s].filter((k) => k === 1).length ?? 0;
  let titulo = T_ES.result.title, mensaje = won ? T_ES.result.win : draw ? T_ES.result.draw : T_ES.result.lose;
  if (cfg.versus) mensaje = won ? '¡Ganó la Familia GG!' : draw ? '¡Empate! Qué partidazo entre los dos' : `¡Ganaron los ${T_ES.teams[cfg.rival] ?? 'rivales'}!`;
  if (cup) {
    if (campeon) { titulo = '¡CAMPEONES DE LA COPA!'; mensaje = '¡Ganaron los cuatro reinos!'; }
    else if (cup.kind === 'advance') { titulo = `¡${rival.trophy}!`; mensaje = `¡Ganaron en ${rival.name}!`; }
    else { titulo = 'Casi...'; mensaje = 'No pasa nada, ¡a intentarlo otra vez!'; }
  }
  const trofeo = campeon ? 'copa' : cup?.kind === 'advance' ? cup.trophy ?? undefined : undefined, como: Como = trofeo ? 'copa' : draw ? 'empate' : won || cfg.versus ? 'gana' : 'pierde';
  // on the podium goes the one who did most, or the keeper if nobody scored and it was won all the same
  const lado = !won && !draw && cfg.versus ? 1 : 0, portero = m.players.find((p) => p.team === lado && p.role === 'gk'), fig = mejor(lado), star = fig && (fig.stats2.goals > 0 || !portero) ? fig : (portero ?? fig), g = star?.stats2.goals ?? 0, s = star?.stats2.saves ?? 0;
  return {
    como, grito: campeon ? '¡CAMPEONES!' : como === 'copa' ? `¡${rival.trophy.toUpperCase()}!` : como === 'gana' ? '¡GANARON!' : como === 'empate' ? '¡EMPATE!' : '¡CASI CASI!', cinta: como === 'pierde' ? 'LA REVANCHA ES TUYA' : como === 'empate' ? '¡QUÉ PARTIDAZO!' : undefined,
    star, nombre: star ? (star.charId && NAMES[star.charId]) || star.name : '', hizo: g > 0 ? (g === 1 ? '1 GOL' : `${g} GOLES`) : s > 0 ? (s === 1 ? '1 ATAJADA' : `${s} ATAJADAS`) : 'EL MURO',
    gana: won ? 0 : draw ? null : 1, pens: pw !== null && m.pen ? [tiros(0), tiros(1)] : undefined, oro: !!m.golden && a !== b, trofeo, campeon, titulo, mensaje,
  };
}

/** The screen after a match: the party (or the sad faces) of ui/final.ts, and over it what each of the family won, the records and the buttons. */
export function showResult(m: Match, cfg: MatchConfig, res: MatchResult | null, cup: CupOutcome | null, d: ResultDeps, daily: DailyResult | null = null): HTMLElement {
  const [a, b] = m.score, R = resumen(m, cfg, cup), champion = R.campeon, rival = kingdomOf(cfg.rival as 'dragon'), { star } = R, pens = R.pens ? `Penales ${R.pens[0]} - ${R.pens[1]}` : R.oro ? 'Gol de oro' : '';
  const deEquipo = (t: 0 | 1): Actor[] => (d.gente ?? []).filter((g) => g.p.team === t && g.p !== star).sort((x, y) => Number(x.p.role === 'gk') - Number(y.p.role === 'gk')).map((g) => g.a);
  const F = new Final({
    como: R.como, grito: R.grito, cinta: R.cinta, home: T_ES.teams.family, away: T_ES.teams[cfg.rival] ?? 'Rivales', score: [a, b], pens: R.pens, oro: R.oro, racha: [m.racha[0].max, m.racha[1].max], kingdom: rival.id, gana: R.gana,
    star: d.gente?.find((g) => g.p === star)?.a, nombre: R.trofeo ? rival.name : R.nombre, hizo: R.hizo, ours: deEquipo(0), theirs: deEquipo(1), trofeo: R.trofeo && asset(`assets/ui/trofeo_${R.trofeo}.png`), campeon: champion, suave: d.suave,
  });
  const tiles = res ? res.chars.map((c) => {
    const xpNow = d.xpOf(c.id), before = Math.max(0, xpNow - c.xp), lvBefore = levelForXp(before);
    const nx = xpToNext(xpNow), pct = nx ? Math.round((nx.into / nx.need) * 100) : 100, pctBefore = lvBefore === c.level ? (xpToNext(before) ? Math.round((xpToNext(before)!.into / xpToNext(before)!.need) * 100) : 100) : 0;
    const sube = c.levelUps.length > 0;
    return `<div class="xt${sube ? ' lvup' : ''}">${d.avatar(c.id, 2)}<div class="xi"><b>${NAMES[c.id]}</b><div class="xn">${sube ? `<span class="up">¡Nivel ${c.level}!</span>` : `<span class="lv">Nv${c.level}</span><em aria-label="${c.xp} puntos de experiencia">+${c.xp}</em>`}</div><div class="xl"><u>XP</u><div class="xp"><i data-to="${pct}" style="width:${pctBefore}%"></i></div></div>${sube ? `<small>${c.levelUps.map((u) => u.prize).join(', ')}</small>` : ''}</div></div>`;
  }).join('') : '';
  // (what the challenges of the day gave: on a phone only how many and how much)
  const nv = daily ? [...new Map(daily.levelUps.map((u) => [u.id + u.level, u])).values()] : [];
  const dl = daily && daily.xp > 0 ? `<div class="dbox">${icon('estrella')}<span class="largo">${daily.newlyDone.join(' · ')}</span><span class="corto">${daily.newlyDone.length === 1 ? 'Desafío cumplido' : `${daily.newlyDone.length} desafíos`}</span> <b>+${daily.xp} XP para todos</b>${daily.all ? ` <span>¡Los tres de hoy! Racha ${daily.streak}</span>` : ''}${nv.length ? ` <small>${nv.map((u) => `${NAMES[u.id]} Nv ${u.level}: ${u.prize}`).join(' · ')}</small>` : ''}</div>` : '';
  const recs = res && res.newRecords.length ? `<div class="rec">${res.newRecords.map((r) => `${icon('estrella')}${r}`).join(' · ')}</div>` : '';
  const next = cup?.kind === 'advance' && cup.next ? `Siguiente: ${cup.next.name}` : cup?.kind === 'rematch' ? 'Revancha' : '';
  const box = document.createElement('div');
  box.className = `screen fin${champion ? ' champion' : ''}`; box.id = 'result'; box.dataset.como = R.como;
  box.innerHTML = `<div class="oculto" role="status"><h2>${R.titulo}</h2><p class="big-score">${T_ES.teams.family} <b>${a} : ${b}</b> ${T_ES.teams[cfg.rival] ?? ''}</p>${pens ? `<p class="pens">${pens}</p>` : ''}<p class="msg">${R.mensaje}</p>${star && star.stats2.goals > 0 ? `<p class="mvp">${T_ES.result.mvp}: <b>${R.nombre}</b> · ${T_ES.result.goals(star.stats2.goals)}</p>` : ''}</div>
    <div class="finpie">${recs || dl ? `<div class="finx">${recs}${dl}</div>` : ''}
    ${tiles ? `<div class="xgrid">${tiles}</div>` : ''}
    <div class="row">${cup && !champion ? `<button class="btn big primary" id="next" data-focus>${next}</button>` : champion ? `<button class="btn big primary" id="credits" data-focus>Ver créditos</button>` : `<button class="btn big primary" id="again" data-focus>${T_ES.result.again}</button>`}<button class="btn big" id="tomenu">${T_ES.result.menu}</button></div></div>`;
  box.querySelector('#again')?.addEventListener('click', d.onAgain);
  box.querySelector('#next')?.addEventListener('click', () => (d.onNext ?? d.onAgain)());
  box.querySelector('#credits')?.addEventListener('click', d.onCredits);
  box.querySelector('#tomenu')!.addEventListener('click', d.onMenu);
  document.getElementById('ui')!.appendChild(box);
  corre(box, F, d);
  void LEVEL_XP;
  return box;
}

/** The picture behind, from the last second of the match on. The buttons wait until it has opened (whoever was hitting a button does not leave
 *  without seeing it), and the bars of the XP fill when everybody is there. */
function corre(box: HTMLElement, F: Final, d: ResultDeps): void {
  const li = new Lienzo('tcv'), pie = box.querySelector<HTMLElement>('.finpie')!; box.prepend(li.cv); let t = 0, last = performance.now(), tapado = false, listo = false, lleno = false, y = 0, midio = -1;
  const gana = F.v.como === 'gana' || F.v.como === 'copa', suena: [number, string, number?][] = [[0, 'whoosh'], [FIN_T.grito, 'slam'], [FIN_T.cuenta, 'pum'], [FIN_T.cuenta + 0.14, 'pum', 1.12], ...(gana ? [[FIN_T.llega, 'golpazo'], [FIN_T.llega + 0.12, 'starfull']] as [number, string][] : F.v.como === 'pierde' ? [[FIN_T.revancha, 'starfull']] as [number, string][] : [])];
  const cuadro = (now: number): void => {
    if (!box.isConnected) return; requestAnimationFrame(cuadro);
    t += Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now; li.ajusta(); while (suena.length && t >= suena[0][0]) { const s = suena.shift()!; services.audio?.play(s[1], s[2]); }
    if (!tapado && t > FIN_T.tapa) { tapado = true; d.tapado?.(); } if (!listo && t > 0.55) { listo = true; box.classList.add('listo'); } if (!lleno && t > 1.2) { lleno = true; box.querySelectorAll<HTMLElement>('.xp i').forEach((i) => { i.style.width = `${i.dataset.to}%`; }); }
    if (t - midio > 0.4) { midio = t; y = Math.round((pie.offsetTop - li.cv.offsetTop + li.cv.offsetHeight / 2) / li.px) - 1; }
    F.pinta(li.c, t, y);
  };
  requestAnimationFrame(cuadro);
}

export const CREDITS = [
  ['Fútbol Familia GG', ''],
  ['Idea y dirección', 'Rick (Ricardo Gutiérrez)'],
  ['Estrellas', 'Sophie, Alana, Juandi, Papá, Mamá y Thor'],
  ['Programación y diseño', 'Claude (Anthropic), con Rick'],
  ['Muñecos nuevos', 'Dibujados píxel a píxel en código para este juego'],
  ['Los de antes', 'Los atletas del Nekketsu Olympic GG, armados con PixelForja (Lothra2/pixel_forja) a partir de piezas del Universal LPC Spritesheet Character Generator (Liberated Pixel Cup)'],
  ['Arte LPC de', 'bluecarrot16, Benjamin K. Smith (BenCreating), Stephen Challener (Redshrike), JaidynReiman, ElizaWy, Nila122, Skorpio, Thane Brimhall (pennomi), laetissima, Matthew Krohn (makrohn), thecilekli, Radomir Dopieralski, Joe White, Manuel Riecke (MrBeast) y más'],
  ['Licencias LPC', 'CC-BY-SA 3.0, GPL 3.0, OGA-BY 3.0, CC-BY 3.0 y CC0. Detalle pieza por pieza en assets/nes/CREDITOS.txt'],
  ['Efectos de los poderes', 'pixelfx, de Patch y Hugo Duprez (github.com/patch-gg/pixelfx), licencia MIT. Aviso en assets/fx/CREDITOS.txt'],
  ['Iconos de los menús', 'Pixelarticons, de Gerrit Halfmann (github.com/halfmage/pixelarticons), licencia MIT'],
  ['Ilustraciones', 'Generadas con Higgsfield (xai/grok-imagine) y procesadas a 16 bits en código'],
  ['Motor', 'Phaser 4'],
  ['Letra', 'Pixelify Sans (licencia OFL), con once signos redibujados'],
  ['Música y sonidos', 'Sintetizados en el navegador, sin muestras externas'],
  ['Gracias por jugar', '¡Ahora la revancha!'],
] as const;

export function showCredits(game: Phaser.Game, onClose: () => void): HTMLElement {
  const box = document.createElement('div'), antes = document.activeElement as HTMLElement | null; mideUi();
  box.className = 'screen dim credits'; box.id = 'credits-screen';
  box.innerHTML = `<div class="roll"><div class="rin">${letrasHtml('FÚTBOL FAMILIA GG', LETRERO)}${CREDITS.map(([h, t]) => `<div class="cr"><b>${h}</b>${t ? `<span>${t}</span>` : ''}</div>`).join('')}</div></div><button class="btn" id="cclose" data-focus>Cerrar</button>`;
  box.querySelector('#cclose')!.addEventListener('click', () => { box.remove(); antes?.focus?.({ preventScroll: true }); onClose(); });
  document.getElementById('ui')!.appendChild(box); paseo(game, box); box.querySelector<HTMLElement>('#cclose')!.focus({ preventScroll: true });
  return box;
}
