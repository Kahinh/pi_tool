// Carte isométrique (SVG) : rendu des cases, survol, zoom à la molette, clics de placement.
// Aucune règle ici : le placement et les cases à viser arrivent tout calculés (src/features/).
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { memo } from '../lib/memo';
import {
  cellCenter,
  cellDiamond,
  cellKey,
  cellsBox,
  fitView,
  resizeView,
  sameCell,
  screenToCell,
  viewLimits,
  wheelFactor,
  zoomAt,
  type Cell,
  type Point,
  type Tile,
  type View,
  type Viewport,
} from '../features/grid';
import { isDarkTile, tileKind, type ArenaMap } from '../features/map';
import type { Aim } from '../features/pi';
import type { Placement } from '../features/placement';

/** Taille d'une case dans l'espace « monde » (pixels avant zoom). */
const TILE: Tile = { w: 64, h: 32 };
/** Hauteur visible d'un obstacle (effet 3D), en fraction de la hauteur d'une case. */
const OBSTACLE_RISE = 0.55;
/** Taille minimale des numéros à l'écran (px). */
const MIN_LABEL_PX = 10;

const points = (pts: readonly Point[]): string => pts.map((p) => `${p.x},${p.y}`).join(' ');

interface Props {
  map: ArenaMap;
  placement: Placement;
  aims: readonly Aim[];
  onLeftClick: (cell: Cell) => void;
  onRightClick: (cell: Cell) => void;
  /** Case survolée (null en dehors de l'arène) : coordonnées affichées dans la légende. */
  onHover?: (cell: Cell | null) => void;
  /** Retour d'un clic (mode Practice) : case verte (juste) ou rouge (faux). */
  feedback?: { cell: Cell; ok: boolean } | null;
  /** Numéros sur les ennemis et les cases à viser (faux en Practice : une seule cible). */
  numbered?: boolean;
}

const subpath = (pts: readonly Point[]): string =>
  `M${pts.map((p) => `${p.x} ${p.y}`).join('L')}Z`;

/**
 * Fond de carte en cinq tracés SVG (cases claires, foncées, deux faces et dessus des obstacles) au
 * lieu d'environ 300 polygones : DOM minuscule, rendu et rastérisation plus rapides. Calculé une
 * fois par carte. Les dessus d'obstacles viennent après toutes les faces : un bloc devant recouvre
 * les faces de celui de derrière.
 */
const floorPaths = new WeakMap<ArenaMap, Record<'tile' | 'alt' | 'side' | 'sideDark' | 'top', string>>();
function floorOf(map: ArenaMap) {
  let paths = floorPaths.get(map);
  if (paths) return paths;
  const out = { tile: '', alt: '', side: '', sideDark: '', top: '' };
  const rise = TILE.h * OBSTACLE_RISE;
  const up = (p: Point): Point => ({ x: p.x, y: p.y - rise });
  for (const cell of map.cells) {
    const d = cellDiamond(cell, TILE);
    if (tileKind(map, cell) === 'floor') {
      if (isDarkTile(cell)) out.alt += subpath(d);
      else out.tile += subpath(d);
      continue;
    }
    const [top, right, bottom, left] = d;
    out.side += subpath([left, bottom, up(bottom), up(left)]);
    out.sideDark += subpath([bottom, right, up(right), up(bottom)]);
    out.top += subpath([up(top), up(right), up(bottom), up(left)]);
  }
  floorPaths.set(map, (paths = out));
  return paths;
}

/** Sol plat : dessiné sous les cases colorées. */
const Floor = memo(function Floor({ map }: { map: ArenaMap }) {
  const f = floorOf(map);
  return (
    <g data-floor>
      <path d={f.tile} className="tile" />
      <path d={f.alt} className="tile tile--alt" />
    </g>
  );
});

/**
 * Obstacles en relief : dessinés AU-DESSUS des cases colorées, comme dans le jeu, un bloc cache
 * ce qui est derrière lui (une case marquée juste derrière le rocher ne passe plus devant). Un
 * bloc ne déborde jamais vers l'avant : les cases devant restent entières. Les numéros sont
 * dessinés après, toujours lisibles.
 */
const Blocks = memo(function Blocks({ map }: { map: ArenaMap }) {
  const f = floorOf(map);
  return (
    <g data-blocks>
      <path d={f.side} className="obstacle__side" />
      <path d={f.sideDark} className="obstacle__side obstacle__side--dark" />
      <path d={f.top} className="obstacle__top" />
    </g>
  );
});

/** Petit losange de taille `k` (fraction d'une case) centré sur la case. */
function innerDiamond(cell: Cell, k: number): string {
  const { x, y } = cellCenter(cell, TILE);
  const hw = (TILE.w * k) / 2;
  const hh = (TILE.h * k) / 2;
  return points([
    { x, y: y - hh },
    { x: x + hw, y },
    { x, y: y + hh },
    { x: x - hw, y },
  ]);
}

/** Points SVG des losanges de la carte, calculés une fois par carte. */
const diamondCache = new WeakMap<ArenaMap, Map<string, string>>();
function diamondPoints(map: ArenaMap, cell: Cell): string {
  let cache = diamondCache.get(map);
  if (!cache) {
    cache = new Map(map.cells.map((c) => [cellKey(c), points(cellDiamond(c, TILE))]));
    diamondCache.set(map, cache);
  }
  // Une case à viser peut être hors carte : calcul direct dans ce cas.
  return cache.get(cellKey(cell)) ?? points(cellDiamond(cell, TILE));
}

export const MapView = memo(function MapView({
  map,
  placement,
  aims,
  onLeftClick,
  onRightClick,
  onHover,
  feedback = null,
  numbered = true,
}: Props) {
  const box = useMemo(() => cellsBox(map.cells, TILE)!, [map]);
  const hostRef = useRef<HTMLDivElement>(null);
  const [viewport, setViewport] = useState<Viewport | null>(null);
  const viewportRef = useRef<Viewport | null>(null);
  /** Position du composant à l'écran : relue au redimensionnement et à l'entrée de la souris (pas à chaque mouvement). */
  const rectRef = useRef<DOMRect | null>(null);
  const [view, setView] = useState<View | null>(null);
  const [hover, setHover] = useState<Cell | null>(null);
  const hoverRef = useRef<Cell | null>(null);

  // Taille du composant : la vue suit les redimensionnements de la fenêtre.
  useLayoutEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    const measure = () => {
      rectRef.current = el.getBoundingClientRect();
      const next = { width: el.clientWidth, height: el.clientHeight };
      const prev = viewportRef.current;
      if (next.width < 1 || next.height < 1) return;
      if (prev && prev.width === next.width && prev.height === next.height) return;
      viewportRef.current = next;
      setViewport(next);
      // Updater pur (React peut le rejouer) : la taille précédente est capturée ici.
      setView((v) => (v && prev ? resizeView(v, prev, next, box, TILE) : fitView(box, next)));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [box]);

  const local = (clientX: number, clientY: number): Point => {
    const rect = rectRef.current ?? hostRef.current!.getBoundingClientRect();
    return { x: clientX - rect.left, y: clientY - rect.top };
  };
  const cellAt = (clientX: number, clientY: number): Cell | null => {
    if (!view) return null;
    const cell = screenToCell(view, local(clientX, clientY), TILE);
    return tileKind(map, cell) ? cell : null;
  };

  const changeHover = useCallback(
    (cell: Cell | null) => {
      const prev = hoverRef.current;
      if ((prev && cell && sameCell(prev, cell)) || prev === cell) return;
      hoverRef.current = cell;
      setHover(cell);
      onHover?.(cell);
    },
    [onHover],
  );

  // Molette : listener natif non passif ; les crans d'un même frame (pavés tactiles) sont
  // cumulés et appliqués une seule fois par image.
  useEffect(() => {
    const el = hostRef.current;
    if (!el || !viewport) return;
    let factor = 1;
    let at: Point = { x: 0, y: 0 };
    let frame = 0;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const f = wheelFactor(e.deltaY);
      if (f === 1) return;
      factor *= f;
      at = local(e.clientX, e.clientY);
      if (frame) return;
      frame = requestAnimationFrame(() => {
        const limits = viewLimits(box, viewport, TILE);
        const total = factor;
        setView((v) => (v ? zoomAt(v, total, at, box, viewport, limits) : v));
        factor = 1;
        frame = 0;
      });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', onWheel);
      cancelAnimationFrame(frame);
    };
  }, [box, viewport]);

  // Fenêtre masquée ou clic dans le jeu : plus de survol périmé au retour.
  useEffect(() => {
    const clear = () => changeHover(null);
    window.addEventListener('blur', clear);
    return () => window.removeEventListener('blur', clear);
  }, [changeHover]);

  const onMouseDown = (e: MouseEvent) => {
    const cell = cellAt(e.clientX, e.clientY);
    if (!cell || tileKind(map, cell) !== 'floor') return;
    if (e.button === 0) onLeftClick(cell);
    else if (e.button === 2) onRightClick(cell);
  };

  // Survol d'un ennemi ou de sa case jaune : la paire est mise en évidence.
  const pair = hover ? aims.find((a) => sameCell(a.enemy, hover) || sameCell(a.aim, hover)) : undefined;
  const hoverIsObstacle = !!hover && tileKind(map, hover) === 'obstacle';
  const offMapEnemies = new Set(aims.filter((a) => a.status === 'off-map').map((a) => a.n));

  const labelSize = view ? Math.max(TILE.h * 0.62, MIN_LABEL_PX / view.scale) : TILE.h * 0.62;
  const diamond = (cell: Cell, className: string) => <polygon points={diamondPoints(map, cell)} className={className} />;
  /** Numéro centré sur la case (`dy` en hauteurs de case, `size` relatif à la taille courante). */
  const label = (cell: Cell, n: number, className: string, dy = 0, size = 1) => {
    const { x, y } = cellCenter(cell, TILE);
    return (
      <text
        x={x}
        y={y + dy * TILE.h}
        className={`cell-label ${className}`}
        font-size={labelSize * size}
        dominant-baseline="central"
        text-anchor="middle"
      >
        {n}
      </text>
    );
  };

  return (
    <div
      ref={hostRef}
      className={hoverIsObstacle ? 'mapview mapview--blocked' : 'mapview'}
      data-testid="mapview"
      onMouseDown={onMouseDown}
      onMouseMove={(e) => changeHover(cellAt(e.clientX, e.clientY))}
      onMouseEnter={() => (rectRef.current = hostRef.current?.getBoundingClientRect() ?? null)}
      onMouseLeave={() => changeHover(null)}
      onContextMenu={(e) => e.preventDefault()}
    >
      {view && viewport && (
        <svg width={viewport.width} height={viewport.height} className="mapview__svg">
          <g transform={`matrix(${view.scale} 0 0 ${view.scale} ${view.offsetX} ${view.offsetY})`}>
            <Floor map={map} />
            {hover && !hoverIsObstacle && diamond(hover, 'cell-hover-wash')}
            {/* 1. Cases colorées (sous les obstacles). */}
            {aims.map((a) => a.status === 'ok' && <g key={`aim-${a.n}`} data-aim={a.n}>{diamond(a.aim, 'cell-target')}</g>)}
            {placement.enemies.map((cell, i) => (
              <g key={`enemy-${cellKey(cell)}`} data-enemy={i + 1}>
                {diamond(cell, offMapEnemies.has(i + 1) ? 'cell-enemy cell-enemy--no-aim' : 'cell-enemy')}
              </g>
            ))}
            {placement.player && (
              <g data-player>
                {diamond(placement.player, 'cell-player')}
                {/* Repère en plus de la couleur (daltonisme) : petit losange blanc au centre. */}
                <polygon points={innerDiamond(placement.player, 0.32)} className="cell-player-mark" />
              </g>
            )}
            {/* Case à viser occupée (ou déviation nulle) : contour pointillé. */}
            {aims.map(
              (a) =>
                (a.status === 'occupied' || a.status === 'same') && (
                  <g key={`aim-ring-${a.n}`} data-aim-ring={a.n}>
                    {diamond(a.aim, 'cell-target-ring')}
                  </g>
                ),
            )}
            {feedback && <g data-feedback={feedback.ok ? 'ok' : 'ko'}>{diamond(feedback.cell, feedback.ok ? 'cell-good' : 'cell-bad')}</g>}
            {pair && pair.status !== 'off-map' && (
              <g data-pair={pair.n}>
                {diamond(pair.enemy, 'cell-pair')}
                {diamond(pair.aim, 'cell-pair')}
              </g>
            )}
            {hover && !hoverIsObstacle && <g data-hover>{diamond(hover, 'cell-hover')}</g>}
            {/* 2. Obstacles en relief : cachent ce qui est derrière eux. */}
            <Blocks map={map} />
            {/* 3. Numéros, toujours visibles (liseré pour rester lisibles sur un bloc). */}
            {numbered && (
              <g data-labels>
                {aims.map((a) => a.status === 'ok' && <g key={a.n} data-aim-label={a.n}>{label(a.aim, a.n, 'cell-label--target')}</g>)}
                {placement.enemies.map((cell, i) => (
                  <g key={cellKey(cell)} data-enemy-label={i + 1}>
                    {label(cell, i + 1, '')}
                  </g>
                ))}
              </g>
            )}
            {aims.map(
              (a) =>
                (a.status === 'occupied' || a.status === 'same') && (
                  <g key={`ring-label-${a.n}`}>{label(a.aim, a.n, 'cell-label--ring', -0.62, 0.8)}</g>
                ),
            )}
          </g>
        </svg>
      )}
    </div>
  );
});
