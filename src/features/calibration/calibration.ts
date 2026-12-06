// Calage de la grille de l'outil sur celle du jeu, dans une capture de la fenêtre Dofus.
// Un calage = position, dans l'image, du centre de la case (0, 0) et taille d'une case en pixels de
// l'image. Même projection que la carte de l'outil (`cellCenter`) :
//   image = (x, y) + ((c − r) · w/2, (c + r) · h/2)
// Calculé automatiquement à la première identification d'une session (`autoFit`), gardé en
// mémoire pour la taille de capture où il a été trouvé ; jamais enregistré sur disque.
// Fonctions pures, testées.
import { cellCenter, pointToCell, pointToMap, type Cell, type Point, type Tile } from '../grid';

export interface Calibration {
  /** Centre de la case (0, 0) dans l'image, en pixels. */
  readonly x: number;
  readonly y: number;
  /** Largeur et hauteur d'un losange, en pixels de l'image. */
  readonly w: number;
  readonly h: number;
}

export interface Size {
  readonly width: number;
  readonly height: number;
}

/** Hauteur / largeur d'un losange dans Dofus (voir `grid/iso.ts`). */
export const ISO_RATIO = 0.5;

export const tileOf = (cal: Calibration): Tile => ({ w: cal.w, h: cal.h });

/** Centre de la case dans l'image. */
export function cellToImage(cal: Calibration, cell: Cell): Point {
  const p = cellCenter(cell, tileOf(cal));
  return { x: cal.x + p.x, y: cal.y + p.y };
}

/** Coordonnées continues (r, c) d'un point de l'image. */
export const imageToMap = (cal: Calibration, p: Point): { r: number; c: number } =>
  pointToMap({ x: p.x - cal.x, y: p.y - cal.y }, tileOf(cal));

/** Case qui contient le point de l'image. */
export const imageToCell = (cal: Calibration, p: Point): Cell => pointToCell({ x: p.x - cal.x, y: p.y - cal.y }, tileOf(cal));

export const sameSize = (a: Size, b: Size): boolean => a.width === b.width && a.height === b.height;
