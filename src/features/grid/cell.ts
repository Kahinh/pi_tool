// Case de la carte, en coordonnées « Pifus » (r, c) : entiers, ni identifiant Dofus ni pixel.
// Clé texte « r,c » : même format que les fichiers de carte (`resources/maps/*.json`).

export interface Cell {
  readonly r: number;
  readonly c: number;
}

export type CellKey = `${number},${number}`;

export const cellKey = (cell: Cell): CellKey => `${cell.r},${cell.c}`;

/** Clé « r,c » → case, ou `null` si la clé n'est pas exactement deux entiers. */
export function parseCellKey(key: string): Cell | null {
  const m = /^(-?\d+),(-?\d+)$/.exec(key);
  if (!m) return null;
  return { r: Number(m[1]), c: Number(m[2]) };
}

export const sameCell = (a: Cell, b: Cell): boolean => a.r === b.r && a.c === b.c;
