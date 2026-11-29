// Placement manuel (issue H3 #26) : un joueur, des ennemis numérotés par ordre de pose.
// Le numéro d'un ennemi = sa position dans la liste + 1 : en retirer un fait descendre ceux
// d'après, et un nouvel ennemi prend le dernier numéro + 1. Fonctions pures, sans mutation.
import { sameCell, type Cell } from '../grid';

export interface Placement {
  readonly player: Cell | null;
  readonly enemies: readonly Cell[];
}

export const EMPTY_PLACEMENT: Placement = { player: null, enemies: [] };

const isPlayer = (p: Placement, cell: Cell): boolean => p.player !== null && sameCell(p.player, cell);
const withoutEnemy = (p: Placement, cell: Cell): readonly Cell[] => p.enemies.filter((e) => !sameCell(e, cell));

/** Numéro (1, 2, 3…) de l'ennemi sur cette case, ou 0. */
export const enemyNumber = (p: Placement, cell: Cell): number => p.enemies.findIndex((e) => sameCell(e, cell)) + 1;

/**
 * Clic gauche : la case devient le joueur (l'ancienne case du joueur est libérée) ; clic sur le
 * joueur = le retirer. Clic gauche sur un ennemi : rien (un clic de travers ne doit pas effacer
 * un ennemi ni renuméroter les autres). `placeable` faux : rien ne change.
 */
export function leftClick(p: Placement, cell: Cell, placeable: boolean): Placement {
  if (!placeable || enemyNumber(p, cell) > 0) return p;
  if (isPlayer(p, cell)) return { ...p, player: null };
  return { ...p, player: cell };
}

/**
 * Clic droit : ajoute un ennemi (numéro suivant) ; clic sur un ennemi = le retirer. Clic droit
 * sur le joueur : rien (le joueur ne disparaît pas par erreur). `placeable` faux : rien.
 */
export function rightClick(p: Placement, cell: Cell, placeable: boolean): Placement {
  if (!placeable || isPlayer(p, cell)) return p;
  if (enemyNumber(p, cell) > 0) return { ...p, enemies: withoutEnemy(p, cell) };
  return { ...p, enemies: [...p.enemies, cell] };
}
