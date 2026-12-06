// Affinage final du calage sur le damier du sol : dans le jeu comme dans la carte Pifus, les cases
// jouables alternent clair / sombre selon la parité de (r, c) (`isDarkTile`). La séparation des
// luminosités entre les deux familles de cases est maximale quand la grille tombe pile sur les
// cases : signal bien plus net que le bord de l'arène (docs/research/calage.md, « Affinage sur le
// damier »). La parité réelle (claire ou sombre) n'importe pas : la mesure est symétrique.
// L'affinage reste dans une petite fenêtre autour du calage reçu : il précise, il ne recale pas.
import { isDarkTile, isFloor, type ArenaMap } from '../map';
import type { Cell } from '../grid';
import { cellToImage, type Calibration } from './calibration';
import type { RgbaImage } from './autofit';

/**
 * Points lus dans chaque case, en unités de case autour du centre : suite de Halton (bases 2 et 3)
 * sur toute la case, différente d'une case à l'autre. Des points fixes à l'intérieur de la case
 * rendraient la mesure plate pour les petits décalages ; ici, chaque petit décalage fait passer
 * quelques points dans la case voisine : le maximum est net, au pixel près.
 */
const PER_CELL = 16;
const SPAN = 0.48;

function halton(i: number, base: number): number {
  let f = 1;
  let r = 0;
  for (let n = i; n > 0; n = Math.floor(n / base)) {
    f /= base;
    r += f * (n % base);
  }
  return r;
}

const EPS = 1;

/** Séparation des luminosités entre cases claires et sombres pour le calage `cal`. */
export function tileContrast(img: RgbaImage, floor: readonly Cell[], cal: Calibration): number {
  const n = [0, 0];
  const s = [0, 0];
  const q = [0, 0];
  const d = img.data;
  floor.forEach((cell, j) => {
    const k = isDarkTile(cell) ? 1 : 0;
    for (let m = 1; m <= PER_CELL; m++) {
      const i0 = j * PER_CELL + m;
      const dr = (halton(i0, 2) * 2 - 1) * SPAN;
      const dc = (halton(i0, 3) * 2 - 1) * SPAN;
      const p = cellToImage(cal, { r: cell.r + dr, c: cell.c + dc });
      const x = Math.round(p.x);
      const y = Math.round(p.y);
      if (x < 0 || y < 0 || x >= img.width || y >= img.height) continue;
      const i = (y * img.width + x) * 4;
      const v = d[i]! + d[i + 1]! + d[i + 2]!;
      n[k]!++;
      s[k]! += v;
      q[k]! += v * v;
    }
  });
  if (!n[0] || !n[1]) return 0;
  const m0 = s[0]! / n[0], m1 = s[1]! / n[1];
  const v0 = q[0]! / n[0] - m0 * m0, v1 = q[1]! / n[1] - m1 * m1;
  return (m0 - m1) ** 2 / (Math.max(v0, 0) + Math.max(v1, 0) + EPS);
}

/** Écart maximal accepté : un huitième de case en position, 3 % en taille. */
const MAX_SHIFT = 1 / 8;
const MAX_SCALE = 0.03;

/** Calage précisé sur le damier (recherche par motif bornée), ou `cal` tel quel si rien ne l'améliore. */
export function refineOnTiles(img: RgbaImage, map: ArenaMap, cal: Calibration): Calibration {
  const floor = map.cells.filter((c) => isFloor(map, c));
  const ok = (c: Calibration) =>
    Math.abs(c.x - cal.x) <= MAX_SHIFT * cal.w && Math.abs(c.y - cal.y) <= MAX_SHIFT * cal.w && Math.abs(c.w / cal.w - 1) <= MAX_SCALE;
  let best = cal;
  let score = tileContrast(img, floor, cal);
  let step = 2;
  let f = 1.01;
  while (step > 0.1) {
    let improved = false;
    for (const [dx, dy, ff] of [[step, 0, 1], [-step, 0, 1], [0, step, 1], [0, -step, 1], [0, 0, f], [0, 0, 1 / f]] as const) {
      const c = { x: best.x + dx, y: best.y + dy, w: best.w * ff, h: best.h * ff };
      if (!ok(c)) continue;
      const s = tileContrast(img, floor, c);
      if (s > score) {
        score = s;
        best = c;
        improved = true;
      }
    }
    if (!improved) {
      step /= 2;
      f = 1 + (f - 1) / 2;
    }
  }
  return best;
}
