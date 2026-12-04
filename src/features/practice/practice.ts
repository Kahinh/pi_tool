// Mode Practice (issue #34) : situations tirées au hasard, jouables ou impossibles, et suivi
// d'une série. Pur : le hasard vient d'un générateur passé en paramètre (graine pour les tests).
import { cellKey, rotateAround, sameCell, type Cell } from "../grid";
import { isFloor, tileKind, type ArenaMap } from "../map";
import { totalQuarterTurns, type PiRules } from "../pi";

export type Rng = () => number;

/** Générateur pseudo-aléatoire reproductible (mulberry32). */
export function seededRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = <T>(rng: Rng, items: readonly T[]): T =>
  items[Math.floor(rng() * items.length)]!;
const int = (rng: Rng, min: number, max: number) =>
  min + Math.floor(rng() * (max - min + 1));

/** Distance en cases (déplacement orthogonal, comme la portée dans Pifus). */
export const distance = (a: Cell, b: Cell): number =>
  Math.abs(a.r - b.r) + Math.abs(a.c - b.c);

/** Même ligne, même colonne ou même diagonale de la grille. */
export const isAligned = (a: Cell, b: Cell): boolean => {
  const dr = Math.abs(a.r - b.r);
  const dc = Math.abs(a.c - b.c);
  return dr === 0 || dc === 0 || dr === dc;
};

/**
 * Ligne de vue approchée, même tracé que Pifus (Bresenham sur les cases) : bloquée si une case
 * intermédiaire est un obstacle. Sert seulement à écarter les situations injouables.
 */
export function hasLineOfSight(map: ArenaMap, from: Cell, to: Cell): boolean {
  let { r, c } = from;
  const dr = Math.abs(to.r - r);
  const dc = Math.abs(to.c - c);
  const sr = r < to.r ? 1 : -1;
  const sc = c < to.c ? 1 : -1;
  let err = dr - dc;
  while (r !== to.r || c !== to.c) {
    const e2 = 2 * err;
    if (e2 > -dc) {
      err -= dc;
      r += sr;
    }
    if (e2 < dr) {
      err += dr;
      c += sc;
    }
    if ((r !== to.r || c !== to.c) && tileKind(map, { r, c }) === "obstacle")
      return false;
  }
  return true;
}

export type Difficulty = "short" | "long" | "advanced";

/** Difficulté progressive selon la série en cours (comme l'entraînement de Pifus). */
export const difficultyFor = (streak: number): Difficulty =>
  streak < 3 ? "short" : streak < 6 ? "long" : "advanced";

const DISTANCE: Record<Difficulty, [number, number]> = {
  short: [2, 4],
  long: [5, 10],
  advanced: [2, 14],
};

export interface Situation {
  readonly player: Cell;
  readonly target: Cell;
  readonly hp: number;
  /**
   * Case à cliquer pour toucher la cible. Dans une situation impossible, case théorique
   * (hors carte, trou, obstacle ou sans ligne de vue depuis le joueur) : la bonne réponse est
   * alors le bouton « Impossible ».
   */
  readonly answer: Cell;
  readonly impossible: boolean;
}

/** Part des situations impossibles proposées en Practice. */
export const IMPOSSIBLE_RATE = 0.25;

/** % de PV tiré dans une tranche au hasard ; une fois sur trois, pile sur une borne de tranche. */
function drawHp(rules: PiRules, rng: Rng): number {
  const b = pick(rng, rules.brackets);
  return rng() < 1 / 3 ? pick(rng, [b.min, b.max]) : int(rng, b.min, b.max);
}

const floorCache = new WeakMap<ArenaMap, Cell[]>();
const floorCells = (map: ArenaMap): Cell[] => {
  let floor = floorCache.get(map);
  if (!floor)
    floorCache.set(map, (floor = map.cells.filter((c) => isFloor(map, c))));
  return floor;
};

/**
 * Situation tirée au hasard. Joueur et cible sur des cases jouables distinctes, ligne de vue
 * joueur → cible dégagée, distance selon la difficulté (cible alignée sauf en « advanced »).
 * - jouable (`impossible` faux) : réponse sur une case jouable, lignes de vue dégagées
 *   joueur → réponse et cible → réponse ;
 * - impossible (`impossible` vrai) : la case à viser n'est pas jouable (hors carte, trou,
 *   obstacle) ou n'est pas visible depuis le joueur.
 * Si aucune situation impossible n'est trouvée, repli sur une jouable. `null` si rien n'est
 * trouvé (carte vide…).
 */
export function generateSituation(
  map: ArenaMap,
  rules: PiRules,
  rng: Rng,
  difficulty: Difficulty,
  impossible = false,
): Situation | null {
  if (impossible) {
    const s = draw(map, rules, rng, difficulty, true);
    if (s) return s;
  }
  return draw(map, rules, rng, difficulty, false);
}

/** Case à viser impossible : pas une case jouable, ou pas de ligne de vue depuis le joueur. */
export const isUnreachable = (
  map: ArenaMap,
  player: Cell,
  answer: Cell,
): boolean => !isFloor(map, answer) || !hasLineOfSight(map, player, answer);

function draw(
  map: ArenaMap,
  rules: PiRules,
  rng: Rng,
  difficulty: Difficulty,
  impossible: boolean,
): Situation | null {
  const floor = floorCells(map);
  if (floor.length < 2) return null;
  const [minD, maxD] = DISTANCE[difficulty];
  for (let attempt = 0; attempt < 5000; attempt++) {
    const player = pick(rng, floor);
    const target = pick(rng, floor);
    const d = distance(player, target);
    if (d < minD || d > maxD || sameCell(player, target)) continue;
    if (difficulty !== "advanced" && !isAligned(player, target)) continue;
    const hp = drawHp(rules, rng);
    const q = totalQuarterTurns(rules, hp, 0);
    if (q === null) continue;
    const answer = rotateAround(target, player, q);
    if (sameCell(answer, target) || !hasLineOfSight(map, player, target))
      continue;
    if (impossible) {
      if (isUnreachable(map, player, answer))
        return { player, target, hp, answer, impossible };
      continue;
    }
    if (
      isUnreachable(map, player, answer) ||
      !hasLineOfSight(map, target, answer)
    )
      continue;
    return { player, target, hp, answer, impossible };
  }
  return null;
}

export interface PracticeStats {
  readonly correct: number;
  readonly wrong: number;
  readonly streak: number;
  readonly bestStreak: number;
  /** Temps total des bonnes réponses (ms), pour la moyenne. */
  readonly correctMs: number;
}

export const EMPTY_STATS: PracticeStats = {
  correct: 0,
  wrong: 0,
  streak: 0,
  bestStreak: 0,
  correctMs: 0,
};

export function recordAnswer(
  stats: PracticeStats,
  ok: boolean,
  ms: number,
): PracticeStats {
  if (!ok) return { ...stats, wrong: stats.wrong + 1, streak: 0 };
  const streak = stats.streak + 1;
  return {
    correct: stats.correct + 1,
    wrong: stats.wrong,
    streak,
    bestStreak: Math.max(stats.bestStreak, streak),
    correctMs: stats.correctMs + Math.max(0, ms),
  };
}

/** Temps moyen d'une bonne réponse, en secondes (null avant la première). */
export const averageSeconds = (s: PracticeStats): number | null =>
  s.correct ? s.correctMs / s.correct / 1000 : null;

/** Clé stable d'une situation (évite de reproposer deux fois de suite la même). */
export const situationKey = (s: Situation): string =>
  `${cellKey(s.player)}>${cellKey(s.target)}@${s.hp}`;
