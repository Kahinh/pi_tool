import type { Cell } from './cell';

/**
 * Rotation d'un quart de tour, répétée `quarterTurns` fois (négatif accepté, modulo 4) :
 * (dr, dc) → (−dc, dr). C'est la convention de Pifus (« Gauche », 90° horaire à l'écran) ;
 * deux quarts = miroir (−dr, −dc), trois quarts = (dc, −dr).
 */
export function rotateDelta(dr: number, dc: number, quarterTurns: number): { dr: number; dc: number } {
  let q = ((quarterTurns % 4) + 4) % 4;
  let r = dr;
  let c = dc;
  while (q-- > 0) [r, c] = [-c, r];
  // Évite -0 (comparaisons d'objets dans les tests, clés « r,c »).
  return { dr: r + 0, dc: c + 0 };
}

/** Rotation de `cell` autour de `center`, par quarts de tour (voir `rotateDelta`). */
export function rotateAround(cell: Cell, center: Cell, quarterTurns: number): Cell {
  const { dr, dc } = rotateDelta(cell.r - center.r, cell.c - center.c, quarterTurns);
  return { r: center.r + dr, c: center.c + dc };
}
