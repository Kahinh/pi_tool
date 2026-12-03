import { describe, expect, it } from 'vitest';
import {
  MIN_CELLS_ACROSS,
  cellCenter,
  fitView,
  resizeView,
  screenToCell,
  toScreen,
  toWorld,
  viewLimits,
  wheelFactor,
  zoomAt,
  isDrag,
  panBy,
  type Box,
  type Tile,
} from '../src/features/grid';

const TILE: Tile = { w: 64, h: 32 };
const BOX: Box = { minX: -640, minY: -320, maxX: 640, maxY: 320 };
const VP = { width: 400, height: 300 };
const LIMITS = viewLimits(BOX, VP, TILE);
const close = (a: number, b: number) => expect(a).toBeCloseTo(b, 6);

describe('vue de la carte', () => {
  it('carte entière : tient dans la vue et centrée', () => {
    const v = fitView(BOX, VP);
    const tl = toScreen(v, { x: BOX.minX, y: BOX.minY });
    const br = toScreen(v, { x: BOX.maxX, y: BOX.maxY });
    expect(tl.x).toBeGreaterThanOrEqual(7.99);
    expect(br.x).toBeLessThanOrEqual(392.01);
    close((tl.y + br.y) / 2, 150);
    close((tl.x + br.x) / 2, 200);
  });

  it('écran ↔ monde : aller-retour', () => {
    const v = { scale: 1.7, offsetX: 12, offsetY: -30 };
    const p = { x: 123.4, y: -56.7 };
    const back = toScreen(v, toWorld(v, p));
    close(back.x, p.x);
    close(back.y, p.y);
  });

  it('zoom maximal = environ six cases de large', () => {
    expect(LIMITS.maxScale * TILE.w * MIN_CELLS_ACROSS).toBeCloseTo(VP.width, 6);
    expect(LIMITS.maxScale).toBeGreaterThan(LIMITS.minScale);
  });

  it('molette : avant = zoom avant, arrière = zoom arrière', () => {
    expect(wheelFactor(-100)).toBeGreaterThan(1);
    expect(wheelFactor(100)).toBeLessThan(1);
    expect(wheelFactor(0)).toBe(1);
  });

  it('le point sous le curseur reste sous le curseur', () => {
    let v = fitView(BOX, VP);
    const at = { x: 260, y: 120 };
    const before = toWorld(v, at);
    v = zoomAt(v, 1.2, at, BOX, VP, LIMITS);
    const after = toWorld(v, at);
    close(after.x, before.x);
    close(after.y, before.y);
  });

  it('bornes : jamais au-delà du zoom maximal ni en deçà de la carte entière', () => {
    let v = fitView(BOX, VP);
    for (let i = 0; i < 50; i++) v = zoomAt(v, 1.2, { x: 200, y: 150 }, BOX, VP, LIMITS);
    close(v.scale, LIMITS.maxScale);
    for (let i = 0; i < 50; i++) v = zoomAt(v, 1 / 1.2, { x: 10, y: 10 }, BOX, VP, LIMITS);
    expect(v).toEqual(fitView(BOX, VP));
  });

  it('zoomer près du bord ne fait pas perdre la carte : le centre de la vue reste dessus', () => {
    let v = fitView(BOX, VP);
    for (let i = 0; i < 20; i++) v = zoomAt(v, 1.2, { x: 0, y: 0 }, BOX, VP, LIMITS);
    const c = toWorld(v, { x: VP.width / 2, y: VP.height / 2 });
    expect(c.x).toBeGreaterThanOrEqual(BOX.minX - 1e-6);
    expect(c.y).toBeGreaterThanOrEqual(BOX.minY - 1e-6);
  });

  it('picking juste après zoom', () => {
    let v = fitView(BOX, VP);
    v = zoomAt(v, 1.2 ** 4, { x: 300, y: 100 }, BOX, VP, LIMITS);
    for (const cell of [{ r: 0, c: 0 }, { r: -3, c: 2 }, { r: 4, c: -1 }]) {
      expect(screenToCell(v, toScreen(v, cellCenter(cell, TILE)), TILE)).toEqual(cell);
    }
  });

  it('redimensionnement : carte entière reste carte entière ; zoomée garde son centre', () => {
    const big = { width: 600, height: 500 };
    expect(resizeView(fitView(BOX, VP), VP, big, BOX, TILE)).toEqual(fitView(BOX, big));
    const zoomed = zoomAt(fitView(BOX, VP), 3, { x: 200, y: 150 }, BOX, VP, LIMITS);
    const c0 = toWorld(zoomed, { x: 200, y: 150 });
    const after = resizeView(zoomed, VP, big, BOX, TILE);
    const c1 = toWorld(after, { x: 300, y: 250 });
    close(c1.x, c0.x);
    close(c1.y, c0.y);
  });

  it('glisser : la carte suit le pointeur quand on a zoomé', () => {
    const zoomed = zoomAt(fitView(BOX, VP), 3, { x: 200, y: 150 }, BOX, VP, LIMITS);
    const moved = panBy(zoomed, 30, -20, BOX, VP, LIMITS);
    close(moved.offsetX, zoomed.offsetX + 30);
    close(moved.offsetY, zoomed.offsetY - 20);
    expect(moved.scale).toBe(zoomed.scale);
  });

  it('glisser au zoom minimal : rien ne bouge', () => {
    const fit = fitView(BOX, VP);
    expect(panBy(fit, 50, 50, BOX, VP, LIMITS)).toBe(fit);
  });

  it('glisser très loin : le centre de la vue reste au-dessus de la carte', () => {
    const zoomed = zoomAt(fitView(BOX, VP), 3, { x: 200, y: 150 }, BOX, VP, LIMITS);
    const far = panBy(zoomed, 1e5, -1e5, BOX, VP, LIMITS);
    const c = toWorld(far, { x: 200, y: 150 });
    close(c.x, BOX.minX);
    close(c.y, BOX.maxY);
  });

  it('clic ou glisser : seuil de quelques pixels', () => {
    expect(isDrag(0, 0)).toBe(false);
    expect(isDrag(3, 2)).toBe(false);
    expect(isDrag(4, 4)).toBe(true);
  });
});
