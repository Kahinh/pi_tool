// Carte isométrique (SVG) : rendu des cases, survol, zoom à la molette, clics de placement.
// Aucune règle ici : le placement et les cases à viser arrivent tout calculés (src/features/).
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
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

/** Fond de carte : dépend seulement de la carte (mémoïsé, ~300 polygones). */
const Floor = memo(function Floor({ map }: { map: ArenaMap }) {
  return (
    <g>
      {map.cells.map((cell) => {
        const kind = tileKind(map, cell);
        const d = cellDiamond(cell, TILE);
        if (kind === 'floor') {
          return (
            <polygon key={cellKey(cell)} points={points(d)} className={isDarkTile(cell) ? 'tile tile--alt' : 'tile'} />
          );
        }
        // Obstacle : bloc surélevé (deux faces + dessus).
        const rise = TILE.h * OBSTACLE_RISE;
        const [top, right, bottom, left] = d;
        const up = (p: Point): Point => ({ x: p.x, y: p.y - rise });
        return (
          <g key={cellKey(cell)} className="obstacle">
            <polygon points={points([left, bottom, up(bottom), up(left)])} className="obstacle__side" />
            <polygon points={points([bottom, right, up(right), up(bottom)])} className="obstacle__side obstacle__side--dark" />
            <polygon points={points([up(top), up(right), up(bottom), up(left)])} className="obstacle__top" />
          </g>
        );
      })}
    </g>
  );
});

export function MapView({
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
  const [view, setView] = useState<View | null>(null);
  const [hover, setHover] = useState<Cell | null>(null);

  // Taille du composant : la vue suit les redimensionnements de la fenêtre.
  useLayoutEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    const measure = () => {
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

  const cellAt = useCallback(
    (clientX: number, clientY: number): Cell | null => {
      const el = hostRef.current;
      if (!el || !view) return null;
      const rect = el.getBoundingClientRect();
      const cell = screenToCell(view, { x: clientX - rect.left, y: clientY - rect.top }, TILE);
      return tileKind(map, cell) ? cell : null;
    },
    [map, view],
  );

  // Molette : listener natif non passif (le navigateur ne doit pas faire défiler la page).
  useEffect(() => {
    const el = hostRef.current;
    if (!el || !viewport) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const factor = wheelFactor(e.deltaY);
      if (factor === 1) return;
      const rect = el.getBoundingClientRect();
      const at = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      const limits = viewLimits(box, viewport, TILE);
      setView((v) => (v ? zoomAt(v, factor, at, box, viewport, limits) : v));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [box, viewport]);

  const onMouseDown = (e: React.MouseEvent) => {
    const cell = cellAt(e.clientX, e.clientY);
    if (!cell) return;
    if (e.button === 0) onLeftClick(cell);
    else if (e.button === 2) onRightClick(cell);
  };

  const changeHover = (cell: Cell | null) => {
    if ((hover && cell && sameCell(hover, cell)) || hover === cell) return;
    setHover(cell);
    onHover?.(cell);
  };
  const onMouseMove = (e: React.MouseEvent) => changeHover(cellAt(e.clientX, e.clientY));

  const labelSize = view ? Math.max(TILE.h * 0.62, MIN_LABEL_PX / view.scale) : TILE.h * 0.62;
  const diamond = (cell: Cell, className: string) => <polygon points={points(cellDiamond(cell, TILE))} className={className} />;
  /** Numéro centré sur la case (`dy` en hauteurs de case, `size` relatif à la taille courante). */
  const label = (cell: Cell, n: number, className: string, dy = 0, size = 1) => {
    const { x, y } = cellCenter(cell, TILE);
    return (
      <text
        x={x}
        y={y + dy * TILE.h}
        className={`cell-label ${className}`}
        fontSize={labelSize * size}
        dominantBaseline="central"
        textAnchor="middle"
      >
        {n}
      </text>
    );
  };

  return (
    <div
      ref={hostRef}
      className="mapview"
      data-testid="mapview"
      onMouseDown={onMouseDown}
      onMouseMove={onMouseMove}
      onMouseLeave={() => changeHover(null)}
      onContextMenu={(e) => e.preventDefault()}
    >
      {view && viewport && (
        <svg width={viewport.width} height={viewport.height} className="mapview__svg">
          <g transform={`matrix(${view.scale} 0 0 ${view.scale} ${view.offsetX} ${view.offsetY})`}>
            <Floor map={map} />
            {hover && diamond(hover, 'cell-hover-wash')}
            {aims.map(
              (a) =>
                a.status === 'ok' && (
                  <g key={`aim-${a.n}`} data-aim={a.n}>
                    {diamond(a.aim, 'cell-target')}
                    {numbered && label(a.aim, a.n, 'cell-label--target')}
                  </g>
                ),
            )}
            {placement.enemies.map((cell, i) => (
              <g key={`enemy-${cellKey(cell)}`} data-enemy={i + 1}>
                {diamond(cell, 'cell-enemy')}
                {numbered && label(cell, i + 1, '')}
              </g>
            ))}
            {placement.player && <g data-player>{diamond(placement.player, 'cell-player')}</g>}
            {/* Case à viser occupée (ou déviation nulle) : contour pointillé + petit numéro en haut. */}
            {aims.map(
              (a) =>
                (a.status === 'occupied' || a.status === 'same') && (
                  <g key={`aim-ring-${a.n}`} data-aim-ring={a.n}>
                    {diamond(a.aim, 'cell-target-ring')}
                    {label(a.aim, a.n, 'cell-label--ring', -0.62, 0.8)}
                  </g>
                ),
            )}
            {feedback && <g data-feedback={feedback.ok ? 'ok' : 'ko'}>{diamond(feedback.cell, feedback.ok ? 'cell-good' : 'cell-bad')}</g>}
            {/* Contour seul, au-dessus de tout : ne masque jamais une case occupée ni son numéro. */}
            {hover && <g data-hover>{diamond(hover, 'cell-hover')}</g>}
          </g>
        </svg>
      )}
    </div>
  );
}
