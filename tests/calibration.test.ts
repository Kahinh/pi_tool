import { describe, expect, it } from 'vitest';
import harebourg from '../resources/maps/harebourg.json';
import { isDarkTile, parseArenaMap, tileKind } from '../src/features/map';
import {
  autoFit,
  cellToImage,
  imageToCell,
  imageToMap,
  refineOnTiles,
  scoreCalibration,
  stillFits,
  type Calibration,
  type RgbaImage,
} from '../src/features/calibration';

const mapResult = parseArenaMap(harebourg);
if (!mapResult.ok) throw new Error(mapResult.error);
const map = mapResult.map;

const CAL: Calibration = { x: 640, y: 120, w: 40, h: 20 };

describe('projection case ↔ image', () => {
  it('aller-retour sur toutes les cases de la carte', () => {
    for (const cell of map.cells) expect(imageToCell(CAL, cellToImage(CAL, cell))).toEqual(cell);
  });
  it('case (0, 0) au point (x, y) ; (0, 1) une demi-case à droite et en bas', () => {
    expect(cellToImage(CAL, { r: 0, c: 0 })).toEqual({ x: 640, y: 120 });
    expect(cellToImage(CAL, { r: 0, c: 1 })).toEqual({ x: 660, y: 130 });
    expect(imageToMap(CAL, { x: 660, y: 130 })).toEqual({ r: 0, c: 1 });
  });
});

/** Case hors carte à au plus deux cases (r, c) d'une case de la carte : bande claire. */
function nearArena(cell: { r: number; c: number }): boolean {
  for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) if (tileKind(map, { r: cell.r + dr, c: cell.c + dc })) return true;
  return false;
}

/** Générateur pseudo-aléatoire reproductible. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

/**
 * Image de synthèse : sol en damier bruité, obstacles, bande claire autour de l'arène et dans les
 * trous (comme la neige observée sur les captures de Dofus 3, docs/research/calage.md), décor bruité
 * par blocs au-delà. Couleurs arbitraires de test : le calage automatique n'en suppose aucune.
 */
/** Tests qui dessinent une image entière : plusieurs secondes sur la CI Windows. */
const SLOW = 30_000;

const rendered = new Map<string, RgbaImage>();

/** Rendus mis en cache : une image 1920 × 1080 coûte plusieurs secondes sur la CI Windows. */
function render(width: number, height: number, cal: Calibration | null, seed = 1, block = 12): RgbaImage {
  const key = JSON.stringify([width, height, cal, seed, block]);
  let img = rendered.get(key);
  if (!img) rendered.set(key, (img = draw(width, height, cal, seed, block)));
  return img;
}

function draw(width: number, height: number, cal: Calibration | null, seed: number, block: number): RgbaImage {
  const rand = rng(seed);
  const data = new Uint8ClampedArray(width * height * 4);
  const blocks = new Map<number, [number, number, number]>();
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const cell = cal ? imageToCell(cal, { x, y }) : null;
      const kind = cell ? tileKind(map, cell) : null;
      let col: [number, number, number];
      if (kind === 'floor') col = isDarkTile(cell!) ? [112, 98, 80] : [124, 110, 90];
      else if (kind === 'obstacle') col = [80, 80, 86];
      else if (cell && nearArena(cell)) col = [222, 226, 232];
      else {
        const b = Math.floor(x / block) * 10007 + Math.floor(y / block);
        if (!blocks.has(b)) blocks.set(b, [40 + rand() * 90, 60 + rand() * 80, 30 + rand() * 60]);
        col = blocks.get(b)!;
      }
      const i = (y * width + x) * 4;
      const n = (rand() - 0.5) * 30;
      data[i] = col[0] + n;
      data[i + 1] = col[1] + n;
      data[i + 2] = col[2] + n;
      data[i + 3] = 255;
    }
  }
  return { width, height, data };
}

describe('calage automatique (images de synthèse)', () => {
  const cases: [string, number, number, Calibration][] = [
    // Arène entière dans l'image : u de −4,5 à 8,5 cases, v de −10 à 3.
    ['1280×720', 1280, 720, { x: 560, y: 230, w: 36, h: 18 }],
    ['1920×1080, arène décentrée', 1920, 1080, { x: 900, y: 420, w: 58, h: 29 }],
    ['800×600', 800, 600, { x: 410, y: 160, w: 22, h: 11 }],
  ];
  it.each(cases)('%s : centre de chaque case retrouvé à un douzième de case près', (_, width, height, truth) => {
    const fit = autoFit(render(width, height, truth), map);
    expect(fit).not.toBeNull();
    const { cal } = fit!;
    expect(Math.abs(cal.w / truth.w - 1)).toBeLessThan(0.03);
    // Précisé sur le damier : bien mieux qu'un quart de case.
    for (const cell of map.cells) {
      const a = cellToImage(cal, cell);
      const b = cellToImage(truth, cell);
      expect(Math.abs(a.x - b.x)).toBeLessThan(truth.w / 12);
      expect(Math.abs(a.y - b.y)).toBeLessThan(truth.h / 6);
    }
  }, SLOW);
  it.each([
    ['décor fin', 12],
    ['décor en grands aplats', 40],
  ])('sans arène (%s) : aucun calage plutôt qu’un faux', (_, block) => {
    expect(autoFit(render(1280, 720, null, 3, block), map)).toBeNull();
  }, SLOW);
  it('image unie : aucun calage', () => {
    expect(autoFit({ width: 640, height: 360, data: new Uint8ClampedArray(640 * 360 * 4).fill(120) }, map)).toBeNull();
  });
  it('image trop petite : rien', () => {
    expect(autoFit({ width: 10, height: 10, data: new Uint8ClampedArray(400) }, map)).toBeNull();
  });
});

describe('affinage sur le damier du sol', () => {
  const truth: Calibration = { x: 560, y: 230, w: 36, h: 18 };
  const img = render(1280, 720, truth);
  const off = (c: Calibration, dx: number, dy: number, f = 1): Calibration => ({ x: c.x + dx, y: c.y + dy, w: c.w * f, h: c.h * f });

  it.each([
    ['décalé de 3 px à droite', off(truth, 3, 0)],
    ['décalé de 2 px vers le haut et 2 % trop grand', off(truth, 0, -2, 1.02)],
    ['décalé en diagonale', off(truth, -2.5, 1.5)],
  ])('%s : retrouve la grille au pixel près', (_, start) => {
    const cal = refineOnTiles(img, map, start);
    expect(Math.abs(cal.x - truth.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(cal.y - truth.y)).toBeLessThanOrEqual(1);
    expect(Math.abs(cal.w / truth.w - 1)).toBeLessThan(0.01);
  });
  it('reste dans une petite fenêtre : précise, ne recale pas', () => {
    const start = off(truth, 13, 7);
    const cal = refineOnTiles(img, map, start);
    expect(Math.abs(cal.x - start.x)).toBeLessThanOrEqual(start.w / 8);
    expect(Math.abs(cal.y - start.y)).toBeLessThanOrEqual(start.w / 8);
  });
  it('sol uni (aucun damier) : calage inchangé', () => {
    const flat = { width: 640, height: 360, data: new Uint8ClampedArray(640 * 360 * 4).fill(120) };
    const start = { x: 300, y: 200, w: 20, h: 10 };
    expect(refineOnTiles(flat, map, start)).toEqual(start);
  });
});

describe('calage de la session réutilisé', () => {
  const truth: Calibration = { x: 560, y: 230, w: 36, h: 18 };
  const img = render(1280, 720, truth);
  const score = scoreCalibration(img, map, truth);
  it('colle encore à une capture de la même scène', () => {
    expect(stillFits(render(1280, 720, truth, 7), map, truth, score)).toBe(true);
  });
  it('ne colle plus si la grille a bougé d’une demi-case', () => {
    expect(stillFits(img, map, { ...truth, x: truth.x + truth.w / 2 }, score)).toBe(false);
  });
  it('ne colle plus sans arène', () => {
    expect(stillFits(render(1280, 720, null, 3), map, truth, score)).toBe(false);
  });
});
