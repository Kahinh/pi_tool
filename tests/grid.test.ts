import { describe, expect, it } from 'vitest';
import {
  cellCenter,
  cellDiamond,
  cellKey,
  cellsBox,
  parseCellKey,
  pointToCell,
  rotateAround,
  rotateDelta,
  type Cell,
  type Tile,
} from '../src/features/grid';

const TILE: Tile = { w: 40, h: 20 };
const square = (n: number): Cell[] => {
  const out: Cell[] = [];
  for (let r = -n; r <= n; r++) for (let c = -n; c <= n; c++) out.push({ r, c });
  return out;
};

describe('clé « r,c »', () => {
  it('aller-retour', () => {
    for (const cell of square(15)) expect(parseCellKey(cellKey(cell))).toEqual(cell);
  });
  it('refuse ce qui n’est pas deux entiers', () => {
    for (const k of ['', '1', '1,', 'a,b', '1.5,2', '1,2,3', ' 1,2']) expect(parseCellKey(k)).toBeNull();
  });
});

describe('projection isométrique (convention Pifus)', () => {
  it('x = (c − r)·W/2, y = (c + r)·H/2', () => {
    expect(cellCenter({ r: 0, c: 0 }, TILE)).toEqual({ x: 0, y: 0 });
    expect(cellCenter({ r: 0, c: 1 }, TILE)).toEqual({ x: 20, y: 10 });
    expect(cellCenter({ r: 1, c: 0 }, TILE)).toEqual({ x: -20, y: 10 });
    expect(cellCenter({ r: -3, c: 2 }, TILE)).toEqual({ x: 100, y: -10 });
  });

  it('centre et intérieur du losange → la case, sur une grande zone', () => {
    for (const cell of square(15)) {
      const center = cellCenter(cell, TILE);
      expect(pointToCell(center, TILE)).toEqual(cell);
      // Points à 45 % du centre vers chaque sommet : toujours dans le losange.
      for (const v of cellDiamond(cell, TILE)) {
        const p = { x: center.x + 0.45 * (v.x - center.x), y: center.y + 0.45 * (v.y - center.y) };
        expect(pointToCell(p, TILE)).toEqual(cell);
      }
    }
  });

  it('juste au-delà d’un sommet → la case voisine', () => {
    const [top, right, bottom, left] = cellDiamond({ r: 0, c: 0 }, TILE);
    expect(pointToCell({ x: top.x, y: top.y - 1 }, TILE)).toEqual({ r: -1, c: -1 });
    expect(pointToCell({ x: right.x + 1, y: right.y }, TILE)).toEqual({ r: -1, c: 1 });
    expect(pointToCell({ x: bottom.x, y: bottom.y + 1 }, TILE)).toEqual({ r: 1, c: 1 });
    expect(pointToCell({ x: left.x - 1, y: left.y }, TILE)).toEqual({ r: 1, c: -1 });
  });

  it('rectangle englobant', () => {
    expect(cellsBox([], TILE)).toBeNull();
    expect(cellsBox([{ r: 0, c: 0 }], TILE)).toEqual({ minX: -20, minY: -10, maxX: 20, maxY: 10 });
    expect(cellsBox([{ r: 0, c: 0 }, { r: 0, c: 2 }], TILE)).toEqual({ minX: -20, minY: -10, maxX: 60, maxY: 30 });
  });
});

describe('rotation par quarts de tour', () => {
  it('(dr, dc) → (−dc, dr), puis miroir, puis (dc, −dr)', () => {
    expect(rotateDelta(2, 1, 0)).toEqual({ dr: 2, dc: 1 });
    expect(rotateDelta(2, 1, 1)).toEqual({ dr: -1, dc: 2 });
    expect(rotateDelta(2, 1, 2)).toEqual({ dr: -2, dc: -1 });
    expect(rotateDelta(2, 1, 3)).toEqual({ dr: 1, dc: -2 });
  });
  it('modulo 4, négatifs compris, sans -0', () => {
    expect(rotateDelta(2, 1, 4)).toEqual(rotateDelta(2, 1, 0));
    expect(rotateDelta(2, 1, -1)).toEqual(rotateDelta(2, 1, 3));
    expect(rotateDelta(0, 3, 2)).toEqual({ dr: 0, dc: -3 });
    expect(Object.is(rotateDelta(0, 3, 2).dr, -0)).toBe(false);
  });
  it('autour d’un centre ; q puis −q = identité', () => {
    const center = { r: -4, c: 3 };
    for (const cell of square(6)) {
      for (let q = -5; q <= 5; q++) expect(rotateAround(rotateAround(cell, center, q), center, -q)).toEqual(cell);
    }
    expect(rotateAround({ r: -4, c: 5 }, center, 1)).toEqual({ r: -6, c: 3 });
  });
});
