// Calage automatique, sans intervention de l'utilisateur (première identification d'une session).
// Aucune couleur du jeu n'est supposée : on cherche la position et la taille de la grille pour
// lesquelles le sol de l'arène (cases jouables de la carte) se distingue le mieux de ses abords
// (cases hors carte voisines du bord : sur Dofus 3, la bande de neige autour de l'arène). Mesure : séparation de Fisher des couleurs
// échantillonnées, |μ_sol − μ_abords|² / (σ²_sol + σ²_abords).
// Recherche grossière sur une image réduite, puis affinage local sur une image plus fine.
// Refus (null) si le meilleur calage est trop peu net, ou à peine meilleur qu'un calage nettement
// différent : mieux vaut aucun calage qu'un faux, gardé toute la session. Seuils mesurés sur
// trois captures réelles de la salle du Comte (score ≈ 2,4, 2ᵉ calage ≈ 0,7) et une autre salle
// (refusée) : voir docs/research/calage.md ; à revoir sur d'autres résolutions.
import { cellKey, type Cell } from '../grid';
import { tileKind, type ArenaMap } from '../map';
import { ISO_RATIO, type Calibration } from './calibration';

/** Image RGBA (ImageData ou équivalent). */
export interface RgbaImage {
  readonly width: number;
  readonly height: number;
  readonly data: ArrayLike<number>;
}

export interface Fit {
  readonly cal: Calibration;
  /** Séparation sol / abords (sans unité) : plus c'est grand, plus la proposition est nette. */
  readonly score: number;
  /** Score du meilleur calage nettement différent (autre position ou autre taille). */
  readonly runnerUp: number;
}

/** Image réduite en trois plans (moyenne par blocs k × k). */
interface Planes {
  readonly width: number;
  readonly height: number;
  /** Pixels de l'image d'origine par pixel réduit. */
  readonly k: number;
  readonly r: Float32Array;
  readonly g: Float32Array;
  readonly b: Float32Array;
}

function reduce(img: RgbaImage, maxWidth: number): Planes {
  const k = Math.max(1, Math.ceil(img.width / maxWidth));
  const width = Math.floor(img.width / k);
  const height = Math.floor(img.height / k);
  const r = new Float32Array(width * height);
  const g = new Float32Array(width * height);
  const b = new Float32Array(width * height);
  const d = img.data;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let sr = 0;
      let sg = 0;
      let sb = 0;
      for (let j = 0; j < k; j++) {
        let i = ((y * k + j) * img.width + x * k) * 4;
        for (let n = 0; n < k; n++, i += 4) {
          sr += d[i]!;
          sg += d[i + 1]!;
          sb += d[i + 2]!;
        }
      }
      const o = y * width + x;
      const kk = k * k;
      r[o] = sr / kk;
      g[o] = sg / kk;
      b[o] = sb / kk;
    }
  }
  return { width, height, k, r, g, b };
}

/** Points d'échantillonnage en unités de case : image = (x + u·w, y + v·h). */
interface Samples {
  readonly floor: Float64Array; // u0, v0, u1, v1…
  readonly around: Float64Array;
}

function samplesFor(map: ArenaMap, offsets: readonly (readonly [number, number])[], near: number): Samples {
  const floor: number[] = [];
  const around: number[] = [];
  const seen = new Set<string>();
  const push = (out: number[], cell: Cell) => {
    for (const [dr, dc] of offsets) {
      const r = cell.r + dr;
      const c = cell.c + dc;
      out.push((c - r) / 2, (c + r) / 2);
    }
  };
  for (const cell of map.cells) {
    if (tileKind(map, cell) === 'floor') push(floor, cell);
    for (let dr = -near; dr <= near; dr++) {
      for (let dc = -near; dc <= near; dc++) {
        const n = { r: cell.r + dr, c: cell.c + dc };
        const k = cellKey(n);
        if (seen.has(k) || tileKind(map, n)) continue;
        seen.add(k);
        push(around, n);
      }
    }
  }
  return { floor: Float64Array.from(floor), around: Float64Array.from(around) };
}

const CENTER: readonly (readonly [number, number])[] = [[0, 0]];
const SPREAD: readonly (readonly [number, number])[] = [
  [0, 0],
  [0.25, 0],
  [-0.25, 0],
  [0, 0.25],
  [0, -0.25],
];

/** Au-delà, la grille sort trop de l'image : proposition refusée. */
const MAX_FLOOR_OUTSIDE = 0.1;
const EPS = 4;

/** Séparation sol / abords pour le calage `cal` exprimé en pixels de `p`. */
function separation(p: Planes, s: Samples, x: number, y: number, w: number, h: number): number {
  const stats = (pts: Float64Array) => {
    let n = 0;
    let missing = 0;
    let sr = 0, sg = 0, sb = 0, qq = 0;
    for (let i = 0; i < pts.length; i += 2) {
      const px = Math.round(x + pts[i]! * w);
      const py = Math.round(y + pts[i + 1]! * h);
      if (px < 0 || py < 0 || px >= p.width || py >= p.height) {
        missing++;
        continue;
      }
      const o = py * p.width + px;
      const r = p.r[o]!, g = p.g[o]!, b = p.b[o]!;
      n++;
      sr += r;
      sg += g;
      sb += b;
      qq += r * r + g * g + b * b;
    }
    if (n === 0) return null;
    const mr = sr / n, mg = sg / n, mb = sb / n;
    return { n, missing, mr, mg, mb, v: qq / n - (mr * mr + mg * mg + mb * mb) };
  };
  const f = stats(s.floor);
  const a = stats(s.around);
  if (!f || !a || a.n < 8 || f.missing > MAX_FLOOR_OUTSIDE * (f.n + f.missing)) return -Infinity;
  const d2 = (f.mr - a.mr) ** 2 + (f.mg - a.mg) ** 2 + (f.mb - a.mb) ** 2;
  return d2 / (Math.max(f.v, 0) + Math.max(a.v, 0) + EPS);
}

interface Candidate {
  x: number;
  y: number;
  w: number;
  score: number;
}

/** Garde les `n` meilleurs candidats bien distincts (positions ou tailles différentes). */
function keepBest(list: Candidate[], c: Candidate, n: number): void {
  const close = list.findIndex((o) => Math.abs(o.w / c.w - 1) < 0.08 && Math.abs(o.x - c.x) < o.w / 2 && Math.abs(o.y - c.y) < o.w / 4);
  if (close >= 0) {
    if (list[close]!.score >= c.score) return;
    list.splice(close, 1);
  }
  list.push(c);
  list.sort((a, b) => b.score - a.score);
  if (list.length > n) list.length = n;
}

/** Étendue de l'arène en unités de case (u en largeurs, v en hauteurs de losange). */
function arenaBox(map: ArenaMap) {
  let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
  for (const { r, c } of map.cells) {
    minU = Math.min(minU, (c - r) / 2 - 0.5);
    maxU = Math.max(maxU, (c - r) / 2 + 0.5);
    minV = Math.min(minV, (c + r) / 2 - 0.5);
    maxV = Math.max(maxV, (c + r) / 2 + 0.5);
  }
  return { minU, maxU, minV, maxV };
}

export interface AutoFitOptions {
  /** Largeur de l'image réduite pour la recherche grossière. */
  readonly coarseWidth?: number;
  /** Largeur de l'image pour l'affinage. */
  readonly fineWidth?: number;
  /** Largeur de l'arène, en fraction de la largeur de l'image : bornes de recherche. */
  readonly minArenaFraction?: number;
  readonly maxArenaFraction?: number;
  /** Abords : cases hors carte jusqu'à `near` cases (r, c) d'une case de la carte. */
  readonly near?: number;
}

/** Score minimal du calage retenu (séparation sol / abords). Provisoire, voir en tête. */
export const MIN_SCORE = 0.35;
/** Le calage retenu doit dépasser le meilleur calage nettement différent de ce facteur. */
export const MIN_MARGIN = 1.3;
/**
 * Un calage de la session est réutilisé sur une nouvelle capture s'il y garde au moins cette part
 * de son score d'origine (captures du Comte : 2,3–2,5 pour 2,4 ; autre salle : 0,53).
 */
export const REUSE_RATIO = 0.5;

/** Vrai si le calage trouvé avec le score `fitScore` colle encore à `img`. */
export const stillFits = (img: RgbaImage, map: ArenaMap, cal: Calibration, fitScore: number): boolean =>
  scoreCalibration(img, map, cal) >= REUSE_RATIO * fitScore;

/**
 * Calage de `map` dans `img`, ou null : image trop petite, arène introuvable, ou calage ambigu
 * (voir `MIN_SCORE`, `MIN_MARGIN`).
 */
export function autoFit(img: RgbaImage, map: ArenaMap, opts: AutoFitOptions = {}): Fit | null {
  const { coarseWidth = 240, fineWidth = 960, minArenaFraction = 0.3, maxArenaFraction = 1.05, near = 1 } = opts;
  if (map.cells.length === 0 || img.width < 32 || img.height < 32) return null;
  const box = arenaBox(map);
  const boxW = box.maxU - box.minU;
  const boxH = (box.maxV - box.minV) * ISO_RATIO; // en largeurs de case
  const cu = (box.minU + box.maxU) / 2;
  const cv = (box.minV + box.maxV) / 2;

  // 1. Recherche grossière.
  const coarse = reduce(img, coarseWidth);
  const centers = samplesFor(map, CENTER, near);
  const W = coarse.width;
  const H = coarse.height;
  const wMin = Math.max(2, (minArenaFraction * W) / boxW);
  const wMax = Math.min((maxArenaFraction * W) / boxW, (maxArenaFraction * H) / boxH);
  const best: Candidate[] = [];
  for (let w = wMin; w <= wMax; w *= 1.05) {
    const h = w * ISO_RATIO;
    const dx = Math.max(1, w / 4);
    const dy = Math.max(1, h / 3);
    for (let ay = 0.15 * H; ay <= 0.85 * H; ay += dy) {
      for (let ax = 0.15 * W; ax <= 0.85 * W; ax += dx) {
        const x = ax - cu * w;
        const y = ay - cv * h;
        const score = separation(coarse, centers, x, y, w, h);
        if (score > -Infinity) keepBest(best, { x, y, w, score }, 6);
      }
    }
  }
  if (best.length === 0) return null;

  // 2. Affinage local (recherche par motif) sur une image plus fine.
  const fine = reduce(img, fineWidth);
  const spread = samplesFor(map, SPREAD, near);
  const s = coarse.k / fine.k;
  // Centre d'un bloc grossier en pixels fins : x_fin = x_grossier · s + (s − 1) / 2.
  const o = (s - 1) / 2;
  const refined: Candidate[] = [];
  for (const c0 of best) {
    let c = { x: c0.x * s + o, y: c0.y * s + o, w: c0.w * s, score: 0 };
    const eval_ = (x: number, y: number, w: number) => separation(fine, spread, x, y, w, w * ISO_RATIO);
    c.score = eval_(c.x, c.y, c.w);
    let step = c.w / 4;
    let f = 1.03;
    while (step > 0.25) {
      let improved = false;
      const ax = c.x + cu * c.w;
      const ay = c.y + cv * c.w * ISO_RATIO;
      const tries: [number, number, number][] = [
        [c.x + step, c.y, c.w],
        [c.x - step, c.y, c.w],
        [c.x, c.y + step / 2, c.w],
        [c.x, c.y - step / 2, c.w],
        [ax - cu * c.w * f, ay - cv * c.w * f * ISO_RATIO, c.w * f],
        [ax - (cu * c.w) / f, ay - (cv * c.w * ISO_RATIO) / f, c.w / f],
      ];
      for (const [x, y, w] of tries) {
        const score = eval_(x, y, w);
        if (score > c.score) {
          c = { x, y, w, score };
          improved = true;
        }
      }
      if (!improved) {
        step /= 2;
        f = 1 + (f - 1) / 2;
      }
    }
    // Deux candidats affinés vers le même calage n'en font qu'un.
    keepBest(refined, c, best.length);
  }
  const winner = refined[0];
  if (!winner || winner.score < MIN_SCORE) return null;
  const runnerUp = refined[1]?.score ?? 0;
  if (winner.score < MIN_MARGIN * runnerUp) return null;
  const k = fine.k;
  // Coordonnées de l'image d'origine (centre du bloc réduit).
  return {
    runnerUp,
    score: winner.score,
    cal: { x: winner.x * k + (k - 1) / 2, y: winner.y * k + (k - 1) / 2, w: winner.w * k, h: winner.w * ISO_RATIO * k },
  };
}

/** Score (séparation sol / abords) d'un calage donné, mesuré comme l'affinage d'`autoFit`. */
export function scoreCalibration(img: RgbaImage, map: ArenaMap, cal: Calibration, fineWidth = 960, near = 1): number {
  const fine = reduce(img, fineWidth);
  const k = fine.k;
  const o = (k - 1) / 2;
  return separation(fine, samplesFor(map, SPREAD, near), (cal.x - o) / k, (cal.y - o) / k, cal.w / k, cal.h / k);
}
