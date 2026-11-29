// Projection isométrique des cases (r, c), même convention que Pifus et que le jeu :
//   x = (c − r) · W/2,  y = (c + r) · H/2   (W = largeur d'un losange, H = sa hauteur).
// Une case occupe le carré unité centré sur (r, c) dans l'espace de la carte : le losange à
// l'écran. L'inverse arrondit donc r et c séparément.
import type { Cell } from './cell';

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface Tile {
  /** Largeur d'un losange en pixels. */
  readonly w: number;
  /** Hauteur d'un losange en pixels (w / 2 dans Dofus). */
  readonly h: number;
}

/** Centre de la case à l'écran (origine = centre de la case (0, 0)). */
export function cellCenter(cell: Cell, tile: Tile): Point {
  return { x: ((cell.c - cell.r) * tile.w) / 2, y: ((cell.c + cell.r) * tile.h) / 2 };
}

/** Les quatre sommets du losange : haut, droite, bas, gauche. */
export function cellDiamond(cell: Cell, tile: Tile): [Point, Point, Point, Point] {
  const { x, y } = cellCenter(cell, tile);
  const hw = tile.w / 2;
  const hh = tile.h / 2;
  return [
    { x, y: y - hh },
    { x: x + hw, y },
    { x, y: y + hh },
    { x: x - hw, y },
  ];
}

/** Coordonnées continues (r, c) d'un point de l'écran (inverse exact de `cellCenter`). */
export function pointToMap(p: Point, tile: Tile): { r: number; c: number } {
  const u = (2 * p.x) / tile.w; // c − r
  const v = (2 * p.y) / tile.h; // c + r
  return { r: (v - u) / 2, c: (u + v) / 2 };
}

/** Case qui contient le point de l'écran (bords : la case de plus grand r / c). */
export function pointToCell(p: Point, tile: Tile): Cell {
  const { r, c } = pointToMap(p, tile);
  return { r: Math.round(r) + 0, c: Math.round(c) + 0 };
}

export interface Box {
  readonly minX: number;
  readonly minY: number;
  readonly maxX: number;
  readonly maxY: number;
}

/** Rectangle englobant les losanges de `cells` (null si la liste est vide). */
export function cellsBox(cells: readonly Cell[], tile: Tile): Box | null {
  if (cells.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const cell of cells) {
    const { x, y } = cellCenter(cell, tile);
    minX = Math.min(minX, x - tile.w / 2);
    maxX = Math.max(maxX, x + tile.w / 2);
    minY = Math.min(minY, y - tile.h / 2);
    maxY = Math.max(maxY, y + tile.h / 2);
  }
  return { minX, minY, maxX, maxY };
}
