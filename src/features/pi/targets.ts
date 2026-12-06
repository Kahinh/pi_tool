// Cases à viser (issue H5 #28) : pour chaque ennemi n, la case à cliquer pour que le sort
// dévié tombe sur lui. Formule de Pifus : rotation de l'ennemi autour du joueur.
import { rotateAround, sameCell, type Cell } from '../grid';
import { isFloor, type ArenaMap } from '../map';
import type { Placement } from '../placement';

export type AimStatus =
  /** Case jouable et libre : à viser. */
  | 'ok'
  /** Case hors de l'arène, dans un trou ou sur un obstacle : impossible. */
  | 'off-map'
  /** Case jouable mais occupée par le joueur, un allié ou un autre ennemi. */
  | 'occupied'
  /** Déviation nulle (tour complet) : viser l'ennemi lui-même. */
  | 'same';

export interface Aim {
  /** Numéro de l'ennemi (1, 2, 3…). */
  readonly n: number;
  readonly enemy: Cell;
  readonly aim: Cell;
  readonly status: AimStatus;
}

export function aimCells(map: ArenaMap, placement: Placement, quarterTurns: number): Aim[] {
  const { player, allies, enemies } = placement;
  if (!player) return [];
  return enemies.map((enemy, i) => {
    const aim = rotateAround(enemy, player, quarterTurns);
    let status: AimStatus = 'ok';
    if (sameCell(aim, enemy)) status = 'same';
    else if (!isFloor(map, aim)) status = 'off-map';
    else if (sameCell(aim, player) || enemies.some((e) => sameCell(e, aim)) || allies.some((a) => sameCell(a, aim)))
      status = 'occupied';
    return { n: i + 1, enemy, aim, status };
  });
}
