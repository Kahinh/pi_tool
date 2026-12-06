// Détection des anneaux d'équipe au sol, sur une capture calée (features/calibration) : bleu =
// équipe du joueur (alliés), rouge orangé = ennemis. Pour chaque case jouable, on échantillonne
// l'anneau attendu (cercle de la case dans le plan du sol, vu en iso) sur plusieurs rayons et
// angles ; une case est retenue si une part suffisante des angles a la couleur d'une équipe.
// Couleurs MESURÉES sur des captures réelles de Dofus 3 (docs/research/detection.md) :
//   - anneau allié : teinte 195–235°, saturation ≥ 0,45 ;
//   - anneau ennemi : teinte 8–30° (comme le sol !) mais saturation ≥ 0,8, contre 0,60–0,70 pour
//     le sol vide : c'est la saturation qui les distingue.
// Fonctions pures, testées.
import { cellKey, type Cell } from '../grid';
import { isFloor, type ArenaMap } from '../map';
import { cellToImage, type Calibration, type RgbaImage } from '../calibration';

export type Team = 'ally' | 'enemy';

export interface Detection {
  readonly cell: Cell;
  readonly team: Team;
  /** Part des angles de l'anneau qui ont la couleur de l'équipe (0 à 1). */
  readonly coverage: number;
}

export interface RingParams {
  /** Rayons échantillonnés, en fraction de case (la case est un carré unité dans le plan du sol). */
  readonly radii: readonly number[];
  readonly angles: number;
  /** Part minimale des angles. */
  readonly minCoverage: number;
  /** Une case voisine plus faible que `neighbourRatio` × la plus forte est un débordement. */
  readonly neighbourRatio: number;
}

export const RING_PARAMS: RingParams = { radii: [0.3, 0.38, 0.46], angles: 32, minCoverage: 0.3, neighbourRatio: 0.6 };

/** Teinte (0–360), saturation et valeur (0–1). */
function hsv(r: number, g: number, b: number): [number, number, number] {
  const mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b);
  const d = mx - mn;
  let h = 0;
  if (d > 0) {
    if (mx === r) h = ((g - b) / d) % 6;
    else if (mx === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return [h, mx === 0 ? 0 : d / mx, mx / 255];
}

/** Couleur d'anneau d'un pixel, ou null. Seuils mesurés (voir en tête). */
export function ringColor(r: number, g: number, b: number): Team | null {
  const [h, s, v] = hsv(r, g, b);
  if (h >= 195 && h <= 235 && s >= 0.45 && v >= 0.3 && v <= 0.9) return 'ally';
  if (h >= 8 && h <= 30 && s >= 0.8 && v >= 0.5) return 'enemy';
  return null;
}

/** Part des angles où l'anneau de la case a la couleur de chaque équipe. */
export function ringCoverage(img: RgbaImage, cal: Calibration, cell: Cell, p: RingParams = RING_PARAMS): Record<Team, number> {
  let ally = 0;
  let enemy = 0;
  for (let a = 0; a < p.angles; a++) {
    const t = (a / p.angles) * 2 * Math.PI;
    let hitAlly = false;
    let hitEnemy = false;
    for (const rad of p.radii) {
      const q = cellToImage(cal, { r: cell.r + rad * Math.cos(t), c: cell.c + rad * Math.sin(t) });
      const x = Math.round(q.x);
      const y = Math.round(q.y);
      if (x < 0 || y < 0 || x >= img.width || y >= img.height) continue;
      const i = (y * img.width + x) * 4;
      const team = ringColor(img.data[i]!, img.data[i + 1]!, img.data[i + 2]!);
      if (team === 'ally') hitAlly = true;
      else if (team === 'enemy') hitEnemy = true;
    }
    if (hitAlly) ally++;
    if (hitEnemy) enemy++;
  }
  return { ally: ally / p.angles, enemy: enemy / p.angles };
}

/** Entités détectées sur les cases jouables de la carte, la plus nette d'abord. */
export function detectRings(img: RgbaImage, cal: Calibration, map: ArenaMap, p: RingParams = RING_PARAMS): Detection[] {
  const found: Detection[] = [];
  for (const cell of map.cells) {
    if (!isFloor(map, cell)) continue;
    const cov = ringCoverage(img, cal, cell, p);
    const team: Team = cov.ally >= cov.enemy ? 'ally' : 'enemy';
    const coverage = cov[team];
    if (coverage >= p.minCoverage) found.push({ cell, team, coverage });
  }
  found.sort((a, b) => b.coverage - a.coverage);
  // Débordement d'un anneau sur une case voisine : gardé seulement s'il est presque aussi net.
  const kept: Detection[] = [];
  const taken = new Map<string, Detection>();
  for (const d of found) {
    let bleed = false;
    for (let dr = -1; dr <= 1 && !bleed; dr++) {
      for (let dc = -1; dc <= 1 && !bleed; dc++) {
        const n = taken.get(cellKey({ r: d.cell.r + dr, c: d.cell.c + dc }));
        if (n && n.team === d.team && d.coverage < p.neighbourRatio * n.coverage) bleed = true;
      }
    }
    if (bleed) continue;
    kept.push(d);
    taken.set(cellKey(d.cell), d);
  }
  return kept;
}
