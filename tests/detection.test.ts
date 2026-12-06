import { describe, expect, it } from 'vitest';
import harebourg from '../resources/maps/harebourg.json';
import { cellToImage, type Calibration, type RgbaImage } from '../src/features/calibration';
import { detectRings, ringColor } from '../src/features/detection';
import { parseArenaMap } from '../src/features/map';

const mapResult = parseArenaMap(harebourg);
if (!mapResult.ok) throw new Error(mapResult.error);
const map = mapResult.map;

/** HSV (teinte en degrés, saturation et valeur 0–1) → RGB 0–255. */
function rgb(h: number, s: number, v: number): [number, number, number] {
  const f = (n: number) => {
    const k = (n + h / 60) % 6;
    return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))));
  };
  return [f(5), f(3), f(1)];
}

describe('couleur d’anneau (valeurs relevées sur des captures réelles, docs/research/detection.md)', () => {
  it.each([
    ['anneau allié', 207, 0.86, 0.57, 'ally'],
    ['anneau allié sombre', 211, 0.62, 0.58, 'ally'],
    ['anneau ennemi', 19, 0.9, 0.71, 'enemy'],
    ['sol vide', 19, 0.63, 0.69, null],
    ['sol dans l’ombre, bas de l’arène', 22, 0.86, 0.56, null],
    ['sol saturé, peu sombre', 22, 0.82, 0.64, null],
    ['bord du disque bleu à croix', 211, 0.5, 0.8, null],
    ['disque bleu pâle à croix', 211, 0.39, 0.98, null],
    ['glyphe turquoise', 180, 0.5, 0.9, null],
    ['corps sombre d’une entité', 240, 0.05, 0.3, null],
  ] as const)('%s → %s', (_, h, s, v, team) => {
    expect(ringColor(...rgb(h, s, v))).toBe(team);
  });
});

const CAL: Calibration = { x: 640, y: 300, w: 60, h: 30 };

/** Scène de synthèse : sol orangé uni, anneaux dessinés sur certaines cases. */
function scene(rings: { r: number; c: number; color: [number, number, number]; radius?: number }[], disc?: { r: number; c: number }): RgbaImage {
  const width = 1280;
  const height = 720;
  const data = new Uint8ClampedArray(width * height * 4);
  const floor = rgb(19, 0.63, 0.69);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = floor[0];
    data[i + 1] = floor[1];
    data[i + 2] = floor[2];
    data[i + 3] = 255;
  }
  const paint = (r: number, c: number, color: [number, number, number], from: number, to: number) => {
    for (let k = 0; k < 720; k++) {
      const t = (k / 720) * 2 * Math.PI;
      for (let rad = from; rad <= to; rad += 0.01) {
        const p = cellToImage(CAL, { r: r + rad * Math.cos(t), c: c + rad * Math.sin(t) });
        const i = (Math.round(p.y) * width + Math.round(p.x)) * 4;
        data[i] = color[0];
        data[i + 1] = color[1];
        data[i + 2] = color[2];
      }
    }
  };
  for (const ring of rings) paint(ring.r, ring.c, ring.color, (ring.radius ?? 0.38) - 0.06, (ring.radius ?? 0.38) + 0.06);
  if (disc) paint(disc.r, disc.c, rgb(211, 0.39, 0.98), 0, 0.5);
  return { width, height, data };
}

describe('détection des anneaux', () => {
  const ALLY = rgb(207, 0.86, 0.6);
  const ENEMY = rgb(19, 0.9, 0.75);

  it('un allié et deux ennemis, sur leur case, avec leur équipe', () => {
    const dets = detectRings(scene([
      { r: -4, c: 0, color: ALLY },
      { r: -10, c: 3, color: ENEMY },
      { r: 1, c: -6, color: ENEMY },
    ]), CAL, map);
    expect(dets.map((d) => [d.team, d.cell]).sort()).toEqual(
      [['ally', { r: -4, c: 0 }], ['enemy', { r: -10, c: 3 }], ['enemy', { r: 1, c: -6 }]].sort(),
    );
  });

  it('deux entités sur des cases voisines : toutes deux gardées', () => {
    const dets = detectRings(scene([
      { r: -12, c: -7, color: ALLY },
      { r: -11, c: -8, color: ALLY },
    ]), CAL, map);
    expect(dets.map((d) => d.cell)).toEqual(expect.arrayContaining([{ r: -12, c: -7 }, { r: -11, c: -8 }]));
    expect(dets).toHaveLength(2);
  });

  it('anneau large qui déborde sur la case voisine : une seule entité', () => {
    // Anneau de 0,32 à 0,76 case : il atteint les points de lecture des cases voisines.
    const wide = [0.38, 0.5, 0.62, 0.7].map((radius) => ({ r: -4, c: 0, color: ENEMY, radius }));
    const dets = detectRings(scene(wide), CAL, map);
    expect(dets.map((d) => d.cell)).toEqual([{ r: -4, c: 0 }]);
  });

  it('entité à moitié cachée (anneau visible d’un seul côté) mais seule : gardée', () => {
    const img = scene([{ r: -4, c: 0, color: ALLY }]);
    // Moitié avant de l'anneau recouverte de sol (comme derrière un bloc).
    const floor = rgb(19, 0.63, 0.69);
    const base = cellToImage(CAL, { r: -4, c: 0 });
    for (let y = Math.ceil(base.y); y < base.y + CAL.h; y++) {
      for (let x = Math.floor(base.x - CAL.w); x < base.x + CAL.w; x++) {
        const i = (y * img.width + x) * 4;
        (img.data as Uint8ClampedArray).set(floor, i);
      }
    }
    expect(detectRings(img, CAL, map).map((d) => [d.team, d.cell])).toEqual([['ally', { r: -4, c: 0 }]]);
  });

  it('sol vide et disque bleu pâle : rien', () => {
    expect(detectRings(scene([], { r: -1, c: 5 }), CAL, map)).toEqual([]);
  });

  it('anneau sur une case qui n’est pas du sol (obstacle) : ignoré', () => {
    expect(detectRings(scene([{ r: -6, c: -2, color: ENEMY }]), CAL, map)).toEqual([]);
  });
});
