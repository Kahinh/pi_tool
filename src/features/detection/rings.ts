// Détection des anneaux d'équipe au sol, sur une capture calée (features/calibration) : bleu =
// équipe du joueur (alliés), rouge orangé = ennemis. Pour chaque case jouable, on échantillonne
// l'anneau attendu (cercle de la case dans le plan du sol, vu en iso) sur plusieurs rayons et
// angles ; une case est retenue si une part suffisante des angles a la couleur d'une équipe.
// Couleurs MESURÉES sur des captures réelles de Dofus 3 (docs/research/detection.md) :
//   - anneau allié : teinte 195–235°, saturation ≥ 0,6 (le bord du disque bleu à croix, plus pâle,
//     est écarté) ;
//   - anneau ennemi : teinte 8–30° (comme le sol !) mais saturation ≥ 0,85 et valeur ≥ 0,6 : le sol,
//     même dans l'ombre du bas de l'arène, reste sous 0,88 de saturation et 0,65 de valeur.
// Un anneau déborde sur les cases voisines, mais seulement du côté tourné vers lui : une case n'est
// gardée à côté d'une case plus nette de la même équipe que si l'anneau se voit aussi de l'autre côté.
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
  /** Part minimale des angles (aussi sur le côté opposé à une case voisine plus nette). */
  readonly minCoverage: number;
}

/**
 * Seuil 0,2 : sur les captures mesurées, vrais anneaux ≥ 0,34 (hors entité dont c'est le tour),
 * sol et décor ≤ 0,06.
 */
export const RING_PARAMS: RingParams = { radii: [0.3, 0.38, 0.46], angles: 32, minCoverage: 0.2 };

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
  if (h >= 195 && h <= 235 && s >= 0.6 && v >= 0.3 && v <= 0.9) return 'ally';
  if (h >= 8 && h <= 30 && s >= 0.85 && v >= 0.6) return 'enemy';
  return null;
}

/** Angles de l'anneau de la case qui ont la couleur de chaque équipe. */
function ringHits(img: RgbaImage, cal: Calibration, cell: Cell, p: RingParams): Record<Team, boolean[]> {
  const ally: boolean[] = [];
  const enemy: boolean[] = [];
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
    ally.push(hitAlly);
    enemy.push(hitEnemy);
  }
  return { ally, enemy };
}

const share = (hits: readonly boolean[]): number => hits.filter(Boolean).length / hits.length;

/** Part des angles où l'anneau de la case a la couleur de chaque équipe. */
export function ringCoverage(img: RgbaImage, cal: Calibration, cell: Cell, p: RingParams = RING_PARAMS): Record<Team, number> {
  const h = ringHits(img, cal, cell, p);
  return { ally: share(h.ally), enemy: share(h.enemy) };
}

/** Part des angles touchés sur la moitié de l'anneau opposée à la direction (dr, dc). */
function farSide(hits: readonly boolean[], dr: number, dc: number): number {
  let n = 0;
  let hit = 0;
  hits.forEach((h, a) => {
    const t = (a / hits.length) * 2 * Math.PI;
    if (Math.cos(t) * dr + Math.sin(t) * dc >= 0) return;
    n++;
    if (h) hit++;
  });
  return n ? hit / n : 0;
}

/** Entités détectées sur les cases jouables de la carte, la plus nette d'abord. */
export function detectRings(img: RgbaImage, cal: Calibration, map: ArenaMap, p: RingParams = RING_PARAMS): Detection[] {
  const found: (Detection & { hits: boolean[] })[] = [];
  for (const cell of map.cells) {
    if (!isFloor(map, cell)) continue;
    const h = ringHits(img, cal, cell, p);
    const cov = { ally: share(h.ally), enemy: share(h.enemy) };
    const team: Team = cov.ally >= cov.enemy ? 'ally' : 'enemy';
    if (cov[team] >= p.minCoverage) found.push({ cell, team, coverage: cov[team], hits: h[team] });
  }
  found.sort((a, b) => b.coverage - a.coverage);
  // Débordement d'un anneau voisin plus net de la même équipe : rien de l'autre côté.
  const kept: Detection[] = [];
  const taken = new Map<string, Team>();
  for (const d of found) {
    let bleed = false;
    for (let dr = -1; dr <= 1 && !bleed; dr++) {
      for (let dc = -1; dc <= 1 && !bleed; dc++) {
        if (taken.get(cellKey({ r: d.cell.r + dr, c: d.cell.c + dc })) !== d.team) continue;
        if (farSide(d.hits, dr, dc) < p.minCoverage) bleed = true;
      }
    }
    if (bleed) continue;
    kept.push({ cell: d.cell, team: d.team, coverage: d.coverage });
    taken.set(cellKey(d.cell), d.team);
  }
  return kept;
}
