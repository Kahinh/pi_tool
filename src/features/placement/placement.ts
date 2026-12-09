// Placement (issue H3 #26) : un joueur, des alliés (posés par la détection), des ennemis numérotés
// par ordre de pose. Le numéro d'un ennemi = sa position dans la liste + 1 : en retirer un fait
// descendre ceux d'après, et un nouvel ennemi prend le dernier numéro + 1. La détection ne sait pas
// quel allié est le joueur : s'il n'y en a qu'un, c'est lui ; sinon l'utilisateur le désigne
// (clic gauche sur un allié).
// Fonctions pures, sans mutation.
import { cellKey, sameCell, type Cell } from '../grid';

export interface Placement {
  readonly player: Cell | null;
  /** Autres personnages de mon équipe (détection) : ni joueur, ni cible. */
  readonly allies: readonly Cell[];
  readonly enemies: readonly Cell[];
}

export const EMPTY_PLACEMENT: Placement = { player: null, allies: [], enemies: [] };

const isAlly = (p: Placement, cell: Cell): boolean => p.allies.some((a) => sameCell(a, cell));

/** Ordre de lecture de l'écran : de haut en bas (c + r), puis de gauche à droite (c − r). */
const screenOrder = (a: Cell, b: Cell): number => a.c + a.r - (b.c + b.r) || a.c - a.r - (b.c - b.r);

function unique(cells: readonly Cell[], taken: Set<string>, placeable: (cell: Cell) => boolean): Cell[] {
  const out: Cell[] = [];
  for (const cell of cells) {
    const k = cellKey(cell);
    if (taken.has(k) || !placeable(cell)) continue;
    taken.add(k);
    out.push(cell);
  }
  return out;
}

/**
 * Placement issu d'une détection : tous les alliés, tous les ennemis (numérotés dans l'ordre de
 * lecture de l'écran). Un seul allié : il est le joueur ; plusieurs : aucun joueur tant que
 * l'utilisateur ne l'a pas désigné. Doublons retirés ;
 * une case vue dans les deux équipes reste ennemie ; une case où rien ne peut se tenir
 * (`placeable` faux : hors carte, trou, obstacle) est ignorée.
 */
export function fromDetection(
  allies: readonly Cell[],
  enemies: readonly Cell[],
  placeable: (cell: Cell) => boolean = () => true,
): Placement {
  const taken = new Set<string>();
  const e = unique([...enemies].sort(screenOrder), taken, placeable);
  const a = unique([...allies].sort(screenOrder), taken, placeable);
  // Un seul allié : c'est forcément le joueur. Plusieurs : l'utilisateur le désigne.
  if (a.length === 1) return { player: a[0]!, allies: [], enemies: e };
  return { player: null, allies: a, enemies: e };
}

const isPlayer = (p: Placement, cell: Cell): boolean => p.player !== null && sameCell(p.player, cell);
const withoutEnemy = (p: Placement, cell: Cell): readonly Cell[] => p.enemies.filter((e) => !sameCell(e, cell));

/** Numéro (1, 2, 3…) de l'ennemi sur cette case, ou 0. */
export const enemyNumber = (p: Placement, cell: Cell): number => p.enemies.findIndex((e) => sameCell(e, cell)) + 1;

/**
 * Clic gauche : la case devient le joueur (l'ancienne case du joueur est libérée) ; clic sur le
 * joueur = le retirer. Clic gauche sur un allié : il devient le joueur, l'ancien joueur redevient
 * allié (changer d'avis sans rien perdre). Clic gauche sur un ennemi : rien (un clic de travers ne
 * doit pas effacer un ennemi ni renuméroter les autres). `placeable` faux : rien ne change.
 */
export function leftClick(p: Placement, cell: Cell, placeable: boolean): Placement {
  if (!placeable || enemyNumber(p, cell) > 0) return p;
  if (isPlayer(p, cell)) return { ...p, player: null };
  if (isAlly(p, cell)) {
    const others = p.allies.filter((a) => !sameCell(a, cell));
    return { ...p, player: cell, allies: p.player ? [...others, p.player] : others };
  }
  return { ...p, player: cell };
}

/**
 * Clic droit : ajoute un ennemi (numéro suivant) ; clic sur un ennemi = le retirer. Clic droit
 * sur le joueur ou un allié : rien (le joueur ne disparaît pas par erreur). `placeable` faux : rien.
 */
export function rightClick(p: Placement, cell: Cell, placeable: boolean): Placement {
  if (!placeable || isPlayer(p, cell) || isAlly(p, cell)) return p;
  if (enemyNumber(p, cell) > 0) return { ...p, enemies: withoutEnemy(p, cell) };
  return { ...p, enemies: [...p.enemies, cell] };
}

/** Clé d'un placement (comparer deux détections successives sans tenir compte des objets). */
export const placementKey = (p: Placement): string =>
  [p.player ? cellKey(p.player) : '', p.allies.map(cellKey).join(';'), p.enemies.map(cellKey).join(';')].join('|');

/**
 * Identification continue (« Auto » activé) : nouvelle détection `next` appliquée sur le placement
 * `prev`. Le joueur désigné à la main parmi plusieurs alliés le reste : s'il est encore détecté sur
 * sa case, ou s'il est le seul allié à avoir bougé (tous les autres alliés à leur place, une seule
 * case alliée nouvelle). Sinon, aucun joueur : l'utilisateur le désigne à nouveau. La détection ne
 * choisit donc jamais elle-même entre plusieurs alliés (invariant 5).
 */
export function keepPlayer(prev: Placement, next: Placement): Placement {
  if (next.player || !prev.player) return next;
  const promote = (cell: Cell): Placement => ({ ...next, player: cell, allies: next.allies.filter((a) => !sameCell(a, cell)) });
  if (isAlly(next, prev.player)) return promote(prev.player);
  const others = prev.allies;
  if (!others.every((a) => isAlly(next, a))) return next;
  const moved = next.allies.filter((a) => !others.some((o) => sameCell(o, a)));
  return moved.length === 1 ? promote(moved[0]!) : next;
}
