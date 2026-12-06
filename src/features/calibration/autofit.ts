// Calage automatique, sans intervention de l'utilisateur (première identification d'une session).
// Aucune couleur du jeu n'est supposée : on cherche la position et la taille de la grille pour
// lesquelles le sol de l'arène (cases jouables de la carte) se distingue le mieux de ses abords
// (cases hors carte voisines du bord : sur Dofus 3, la bande de neige autour de l'arène). Mesure : séparation de Fisher des couleurs
// échantillonnées, |μ_sol − μ_abords|² / (σ²_sol + σ²_abords).
// Recherche grossière sur une image réduite, puis affinage local sur une image plus fine, enfin
// précision au pixel sur le damier du sol (tiles.ts).
// Refus (null) si le meilleur calage est trop peu net, ou à peine meilleur qu'un calage nettement
// différent : mieux vaut aucun calage qu'un faux, gardé toute la session. Seuils mesurés sur
// trois captures réelles de la salle du Comte (score ≈ 2,4, 2ᵉ calage ≈ 0,7) et une autre salle
// (refusée) : voir docs/research/calage.md ; à revoir sur d'autres résolutions.
import { cellKey, type Cell } from '../grid';
import { tileKind, type ArenaMap } from '../map';
import { ISO_RATIO, type Calibration } from './calibration';
import { refineOnTiles } from './tiles';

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

/** Facteur de réduction pour ramener `img` à `maxWidth` pixels de large au plus. */
const factor = (img: RgbaImage, maxWidth: number): number => Math.max(1, Math.ceil(img.width / maxWidth));

/** Moyenne du bloc k × k de `img` en (x, y) réduits, écrite dans les plans à l'indice `o`. */
function block(img: RgbaImage, k: number, x: number, y: number, out: Planes, o: number): void {
  const d = img.data;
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
  const kk = k * k;
  out.r[o] = sr / kk;
  out.g[o] = sg / kk;
  out.b[o] = sb / kk;
}

function emptyPlanes(img: RgbaImage, k: number): Planes {
  const width = Math.floor(img.width / k);
  const height = Math.floor(img.height / k);
  const n = width * height;
  return { width, height, k, r: new Float32Array(n), g: new Float32Array(n), b: new Float32Array(n) };
}

function reduce(img: RgbaImage, maxWidth: number): Planes {
  const p = emptyPlanes(img, factor(img, maxWidth));
  for (let y = 0; y < p.height; y++) for (let x = 0; x < p.width; x++) block(img, p.k, x, y, p, y * p.width + x);
  return p;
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

/** Somme, somme des carrés et nombre de points lus ; `missing` : points hors de l'image. */
interface Acc {
  n: number;
  missing: number;
  sr: number;
  sg: number;
  sb: number;
  qq: number;
}
const acc = (): Acc => ({ n: 0, missing: 0, sr: 0, sg: 0, sb: 0, qq: 0 });

function add(p: Planes, o: number, a: Acc): void {
  const r = p.r[o]!;
  const g = p.g[o]!;
  const b = p.b[o]!;
  a.n++;
  a.sr += r;
  a.sg += g;
  a.sb += b;
  a.qq += r * r + g * g + b * b;
}

/** Séparation de Fisher à partir des sommes (voir en tête), ou -Infinity si la proposition est hors jeu. */
function fisher(f: Acc, a: Acc): number {
  if (f.n === 0 || a.n < 8 || f.missing > MAX_FLOOR_OUTSIDE * (f.n + f.missing)) return -Infinity;
  const fr = f.sr / f.n, fg = f.sg / f.n, fb = f.sb / f.n;
  const ar = a.sr / a.n, ag = a.sg / a.n, ab = a.sb / a.n;
  const fv = f.qq / f.n - (fr * fr + fg * fg + fb * fb);
  const av = a.qq / a.n - (ar * ar + ag * ag + ab * ab);
  const d2 = (fr - ar) ** 2 + (fg - ag) ** 2 + (fb - ab) ** 2;
  return d2 / (Math.max(fv, 0) + Math.max(av, 0) + EPS);
}

/** Pixel réduit d'un point (u, v) pour le calage (x, y, w, h), ou -1 hors de l'image. */
function pixelAt(p: Planes, x: number, y: number, w: number, h: number, u: number, v: number): number {
  const px = Math.round(x + u * w);
  const py = Math.round(y + v * h);
  return px < 0 || py < 0 || px >= p.width || py >= p.height ? -1 : py * p.width + px;
}

function gather(p: Planes, pts: Float64Array, x: number, y: number, w: number, h: number): Acc {
  const a = acc();
  for (let i = 0; i < pts.length; i += 2) {
    const o = pixelAt(p, x, y, w, h, pts[i]!, pts[i + 1]!);
    if (o < 0) a.missing++;
    else add(p, o, a);
  }
  return a;
}

/** Séparation sol / abords pour le calage (x, y, w, h) exprimé en pixels de `p`. */
function separation(p: Planes, s: Samples, x: number, y: number, w: number, h: number): number {
  return fisher(gather(p, s.floor, x, y, w, h), gather(p, s.around, x, y, w, h));
}

/**
 * Points d'une taille de grille donnée, en décalages entiers depuis l'origine arrondie : la
 * recherche grossière ne fait plus que des additions. (Arrondi des décalages, et non de la somme :
 * écart d'un pixel réduit au plus, sans effet sur la recherche grossière, affinée ensuite.)
 */
interface Offsets {
  readonly dx: Int32Array;
  readonly dy: Int32Array;
  readonly lin: Int32Array;
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
}

function offsets(p: Planes, pts: Float64Array, w: number, h: number): Offsets {
  const n = pts.length / 2;
  const dx = new Int32Array(n);
  const dy = new Int32Array(n);
  const lin = new Int32Array(n);
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (let i = 0; i < n; i++) {
    dx[i] = Math.round(pts[2 * i]! * w);
    dy[i] = Math.round(pts[2 * i + 1]! * h);
    lin[i] = dy[i]! * p.width + dx[i]!;
    minX = Math.min(minX, dx[i]!);
    maxX = Math.max(maxX, dx[i]!);
    minY = Math.min(minY, dy[i]!);
    maxY = Math.max(maxY, dy[i]!);
  }
  return { dx, dy, lin, minX, maxX, minY, maxY };
}

function gatherFast(p: Planes, q: Offsets, bx: number, by: number): Acc {
  const a = acc();
  const inside = bx + q.minX >= 0 && bx + q.maxX < p.width && by + q.minY >= 0 && by + q.maxY < p.height;
  if (inside) {
    const base = by * p.width + bx;
    for (let i = 0; i < q.lin.length; i++) add(p, base + q.lin[i]!, a);
    return a;
  }
  for (let i = 0; i < q.lin.length; i++) {
    const px = bx + q.dx[i]!;
    const py = by + q.dy[i]!;
    if (px < 0 || py < 0 || px >= p.width || py >= p.height) a.missing++;
    else add(p, py * p.width + px, a);
  }
  return a;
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
    const floor = offsets(coarse, centers.floor, w, h);
    const around = offsets(coarse, centers.around, w, h);
    for (let ay = 0.15 * H; ay <= 0.85 * H; ay += dy) {
      for (let ax = 0.15 * W; ax <= 0.85 * W; ax += dx) {
        const x = ax - cu * w;
        const y = ay - cv * h;
        const bx = Math.round(x);
        const by = Math.round(y);
        const score = fisher(gatherFast(coarse, floor, bx, by), gatherFast(coarse, around, bx, by));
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
  // Coordonnées de l'image d'origine (centre du bloc réduit), puis précision sur le damier.
  const found = { x: winner.x * k + (k - 1) / 2, y: winner.y * k + (k - 1) / 2, w: winner.w * k, h: winner.w * ISO_RATIO * k };
  return { runnerUp, score: winner.score, cal: refineOnTiles(img, map, found) };
}

/**
 * Score (séparation sol / abords) d'un calage donné, mesuré comme l'affinage d'`autoFit` : mêmes
 * pixels réduits, mais seuls ceux que lisent les points sont calculés (quelques milliers de blocs
 * au lieu de toute l'image) : c'est la vérification faite à chaque identification.
 */
export function scoreCalibration(img: RgbaImage, map: ArenaMap, cal: Calibration, fineWidth = 960, near = 1): number {
  const k = factor(img, fineWidth);
  const fine = emptyPlanes(img, k);
  const o = (k - 1) / 2;
  const [x, y, w, h] = [(cal.x - o) / k, (cal.y - o) / k, cal.w / k, cal.h / k];
  const s = samplesFor(map, SPREAD, near);
  for (const pts of [s.floor, s.around]) {
    for (let i = 0; i < pts.length; i += 2) {
      const at = pixelAt(fine, x, y, w, h, pts[i]!, pts[i + 1]!);
      if (at >= 0) block(img, k, at % fine.width, Math.floor(at / fine.width), fine, at);
    }
  }
  return separation(fine, s, x, y, w, h);
}
