// Vue de la carte : passage monde (pixels iso de `cellCenter`) ↔ écran (pixels du composant),
// zoom à la molette centré sur le curseur (issue H6 #33), déplacement au clic gauche maintenu. Pure et testée.
//   écran = monde · scale + (offsetX, offsetY)
import { pointToCell, type Box, type Point, type Tile } from './iso';
import type { Cell } from './cell';

export interface View {
  readonly scale: number;
  readonly offsetX: number;
  readonly offsetY: number;
}

export interface Viewport {
  readonly width: number;
  readonly height: number;
}

export interface ViewLimits {
  /** Échelle où toute la carte tient dans la vue (zoom minimal, carte centrée). */
  readonly minScale: number;
  /** Échelle où la vue fait `MIN_CELLS_ACROSS` cases de large. */
  readonly maxScale: number;
}

/** Zoom maximal : environ six cases sur la largeur de la vue. */
export const MIN_CELLS_ACROSS = 6;
/** Facteur appliqué par cran de molette. */
export const WHEEL_ZOOM_STEP = 1.2;

export const toScreen = (view: View, p: Point): Point => ({
  x: p.x * view.scale + view.offsetX,
  y: p.y * view.scale + view.offsetY,
});

export const toWorld = (view: View, p: Point): Point => ({
  x: (p.x - view.offsetX) / view.scale,
  y: (p.y - view.offsetY) / view.scale,
});

/** Case sous un point de l'écran. */
export const screenToCell = (view: View, p: Point, tile: Tile): Cell => pointToCell(toWorld(view, p), tile);

/** Vue où `box` tient entièrement dans le viewport (marge `padding` en pixels), centrée. */
export function fitView(box: Box, viewport: Viewport, padding = 8): View {
  const w = Math.max(box.maxX - box.minX, 1);
  const h = Math.max(box.maxY - box.minY, 1);
  const scale = Math.max(Math.min((viewport.width - 2 * padding) / w, (viewport.height - 2 * padding) / h), 1e-3);
  return {
    scale,
    offsetX: viewport.width / 2 - ((box.minX + box.maxX) / 2) * scale,
    offsetY: viewport.height / 2 - ((box.minY + box.maxY) / 2) * scale,
  };
}

export function viewLimits(box: Box, viewport: Viewport, tile: Tile, padding = 8): ViewLimits {
  const minScale = fitView(box, viewport, padding).scale;
  const maxScale = Math.max(minScale, viewport.width / (MIN_CELLS_ACROSS * tile.w));
  return { minScale, maxScale };
}

/**
 * Zoom d'un facteur `factor` en gardant fixe le point `at` de l'écran, borné par `limits`.
 * Au zoom minimal la carte est recentrée (vue « carte entière ») ; sinon le centre de la vue
 * reste au-dessus de la carte (on ne peut pas la perdre de vue).
 */
export function zoomAt(view: View, factor: number, at: Point, box: Box, viewport: Viewport, limits: ViewLimits): View {
  const scale = Math.min(Math.max(view.scale * factor, limits.minScale), limits.maxScale);
  if (scale <= limits.minScale * (1 + 1e-9)) return fitView(box, viewport);
  const anchor = toWorld(view, at);
  const zoomed: View = { scale, offsetX: at.x - anchor.x * scale, offsetY: at.y - anchor.y * scale };
  return keepCenterOverBox(zoomed, box, viewport);
}

/** Décale la vue pour que le centre du viewport tombe dans `box` (coordonnées monde). */
function keepCenterOverBox(view: View, box: Box, viewport: Viewport): View {
  const center = toWorld(view, { x: viewport.width / 2, y: viewport.height / 2 });
  const cx = Math.min(Math.max(center.x, box.minX), box.maxX);
  const cy = Math.min(Math.max(center.y, box.minY), box.maxY);
  if (cx === center.x && cy === center.y) return view;
  return { ...view, offsetX: view.offsetX - (cx - center.x) * view.scale, offsetY: view.offsetY - (cy - center.y) * view.scale };
}

/** Distance (px écran) au-delà de laquelle un clic gauche maintenu devient un déplacement de la carte. */
export const DRAG_THRESHOLD_PX = 4;

/** Vrai si le pointeur s'est assez éloigné de son point d'appui pour être un glisser (pas un clic). */
export const isDrag = (dx: number, dy: number): boolean => dx * dx + dy * dy > DRAG_THRESHOLD_PX * DRAG_THRESHOLD_PX;

/**
 * Déplace la vue de (dx, dy) pixels écran (la carte suit le pointeur). Au zoom minimal la carte
 * entière est déjà visible : rien ne bouge. Sinon le centre de la vue reste au-dessus de la carte.
 */
export function panBy(view: View, dx: number, dy: number, box: Box, viewport: Viewport, limits: ViewLimits): View {
  if (view.scale <= limits.minScale * (1 + 1e-9)) return view;
  return keepCenterOverBox({ ...view, offsetX: view.offsetX + dx, offsetY: view.offsetY + dy }, box, viewport);
}

/** Facteur de zoom pour un événement molette : vers l'avant (deltaY < 0) = zoom avant. */
export const wheelFactor = (deltaY: number): number => (deltaY < 0 ? WHEEL_ZOOM_STEP : deltaY > 0 ? 1 / WHEEL_ZOOM_STEP : 1);

/** Adapte une vue à un nouveau viewport : carte entière si l'on était au zoom minimal, sinon même centre. */
export function resizeView(view: View, before: Viewport, after: Viewport, box: Box, tile: Tile): View {
  const was = viewLimits(box, before, tile);
  if (view.scale <= was.minScale * (1 + 1e-9)) return fitView(box, after);
  const now = viewLimits(box, after, tile);
  const center = toWorld(view, { x: before.width / 2, y: before.height / 2 });
  const scale = Math.min(Math.max(view.scale, now.minScale), now.maxScale);
  if (scale <= now.minScale * (1 + 1e-9)) return fitView(box, after);
  return { scale, offsetX: after.width / 2 - center.x * scale, offsetY: after.height / 2 - center.y * scale };
}
