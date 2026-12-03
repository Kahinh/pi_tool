// Mémo de la mécanique des PI (#38) : tranches de PV regroupées par direction de frappe, au format
// du schéma de Kagu (« taper à gauche / à droite / derrière le perso »). Tout vient de la règle.
import type { PiRules } from './rules';

export type MemoDirection = 'left' | 'right' | 'behind';

/** Convention Pifus : 1 quart de tour = gauche, 2 = derrière, 3 = droite (0 : aucune déviation). */
const DIRECTION_OF: Record<number, MemoDirection | undefined> = { 1: 'left', 2: 'behind', 3: 'right' };

export interface MemoRange {
  readonly min: number;
  readonly max: number;
}

export interface MemoBranch {
  readonly direction: MemoDirection;
  /** Tranches de PV de cette direction, de la plus haute à la plus basse. */
  readonly ranges: readonly MemoRange[];
}

/** Les trois branches du mémo (toujours dans l'ordre gauche, droite, derrière). */
export function memoBranches(rules: PiRules): MemoBranch[] {
  const order: MemoDirection[] = ['left', 'right', 'behind'];
  return order.map((direction) => ({
    direction,
    ranges: rules.brackets
      .filter((b) => DIRECTION_OF[((b.quarterTurns % 4) + 4) % 4] === direction)
      .map((b) => ({ min: b.min, max: b.max }))
      .sort((a, b) => b.max - a.max),
  }));
}

/**
 * Direction à taper pour une déviation totale (quarts de tour PV + CàC, voir `totalQuarterTurns`),
 * `null` si aucune (déviation nulle ou règle inutilisable).
 */
export function memoDirection(quarterTurns: number | null): MemoDirection | null {
  return quarterTurns === null ? null : (DIRECTION_OF[((quarterTurns % 4) + 4) % 4] ?? null);
}
