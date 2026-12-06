import { useCallback, useEffect, useMemo, useState } from 'preact/hooks';
import { memo } from '../lib/memo';
import { Controls } from '../components/Controls';
import { MapView } from '../components/MapView';
import { Memo } from '../components/Memo';
import { Practice } from '../components/Practice';
import { TitleBar, type Mode } from '../components/TitleBar';
import type { Cell } from '../features/grid';
import { isFloor, tileKind, type ArenaMap } from '../features/map';
import { aimCells, deviationLabel, totalQuarterTurns } from '../features/pi';
import { EMPTY_PLACEMENT, leftClick, rightClick, type Placement } from '../features/placement';
import { MAP, RULES } from './data';
import { version } from '../../package.json';

const map = MAP.ok ? MAP.map : null;
const rules = RULES.ok && RULES.rules.validated ? RULES.rules : null;
const practiceAvailable = !!(map?.validated && rules);
/** Bornes basses des tranches (repères du slider), lues dans la règle, jamais en dur. */
const thresholds = rules ? rules.brackets.map((b) => b.min).filter((m) => m > 0) : [];

type HoverSink = (cell: Cell | null) => void;
/** Abonnés au survol (la légende) : le survol ne passe pas par l'état d'App. */
const hoverSinks = new Set<HoverSink>();
const emitHover: HoverSink = (cell) => hoverSinks.forEach((sink) => sink(cell));

/**
 * Coordonnées de la case survolée. État local : survoler la carte ne fait re-rendre que ce
 * texte (et le survol de MapView), jamais App ni les contrôles.
 */
const HoverLabel = memo(function HoverLabel({ map }: { map: ArenaMap }) {
  const [cell, setCell] = useState<Cell | null>(null);
  useEffect(() => {
    hoverSinks.add(setCell);
    return () => {
      hoverSinks.delete(setCell);
    };
  }, []);
  if (!cell) return null;
  return (
    <span className="legend__cell" data-testid="hover-cell">
      {cell.r},{cell.c}
      {tileKind(map, cell) === 'obstacle' ? ' obstacle' : ''}
    </span>
  );
});

export function App() {
  const [placement, setPlacement] = useState<Placement>(EMPTY_PLACEMENT);
  const [hp, setHp] = useState(100);
  const [melee, setMelee] = useState(0);
  const [mode, setMode] = useState<Mode>('helper');
  const [memoOpen, setMemoOpen] = useState(false);
  // Practice n'est monté qu'à sa première ouverture, puis reste monté (il garde son état).
  const [practiceMounted, setPracticeMounted] = useState(false);

  const quarterTurns = rules ? totalQuarterTurns(rules, hp, melee) : null;
  const aims = useMemo(
    () => (map && quarterTurns !== null ? aimCells(map, placement, quarterTurns) : []),
    [placement, quarterTurns],
  );
  const deviation = useMemo(() => (quarterTurns === null ? null : deviationLabel(quarterTurns)), [quarterTurns]);

  const onMode = useCallback((m: Mode) => {
    if (m === 'practice') {
      setPracticeMounted(true);
      setMemoOpen(false);
    }
    setMode(m);
  }, []);
  const onMemo = useCallback(() => setMemoOpen((o) => !o), []);
  const closeMemo = useCallback(() => setMemoOpen(false), []);
  const onReset = useCallback(() => {
    setPlacement(EMPTY_PLACEMENT);
    setMelee(0);
  }, []);
  const onLeftClick = useCallback((cell: Cell) => setPlacement((p) => leftClick(p, cell, !!map && isFloor(map, cell))), []);
  const onRightClick = useCallback((cell: Cell) => setPlacement((p) => rightClick(p, cell, !!map && isFloor(map, cell))), []);

  // Détection faite, joueur pas encore désigné : rien à calculer tant qu'il n'a pas cliqué.
  const choosePlayer = !placement.player && placement.allies.length > 0;
  const offMap = aims.filter((a) => a.status === 'off-map').map((a) => a.n);
  const notes: string[] = [];
  if (!RULES.ok) notes.push(RULES.error);
  else if (!RULES.rules.validated) notes.push('Règle PI non validée : aucune case à viser.');
  if (map && !map.validated) notes.push('Carte non validée.');
  if (choosePlayer) notes.push('Clique sur ton personnage.');
  if (offMap.length) notes.push(`Hors carte : ${offMap.join(', ')}`);
  if (aims.some((a) => a.status === 'same')) notes.push('Déviation nulle : viser l’ennemi.');
  // Rappel permanent seulement s'il n'y a pas d'alerte (sinon en infobulle).
  const reminder = 'Portée et ligne de vue non vérifiées.';
  if (!notes.length) notes.push(reminder);

  return (
    <div className="app">
      <TitleBar mode={mode} onMode={onMode} practiceAvailable={practiceAvailable} memoOpen={memoOpen} onMemo={onMemo} />
      {practiceMounted && map && rules && (
        <div className="mode" hidden={mode !== 'practice'}>
          <Practice map={map} rules={rules} active={mode === 'practice'} />
        </div>
      )}
      <div className="mode mode--helper" hidden={mode !== 'helper'}>
        {memoOpen && <Memo rules={rules} hp={hp} melee={melee} quarterTurns={quarterTurns} onClose={closeMemo} />}
        <Controls
          hp={hp}
          onHp={setHp}
          deviation={deviation}
          melee={melee}
          maxMelee={rules?.maxMeleeHits ?? 0}
          onMelee={setMelee}
          onReset={onReset}
          thresholds={thresholds}
        />
        <main className="app__body">
          {map ? (
            <MapView
              map={map}
              placement={placement}
              aims={aims}
              onLeftClick={onLeftClick}
              onRightClick={onRightClick}
              onHover={emitHover}
            />
          ) : (
            <p className="app__error">{!MAP.ok ? MAP.error : ''}</p>
          )}
        </main>
        <footer className="legend">
          <span className="legend__notes" data-testid="legend" title={reminder}>
            {notes.join(' · ')}
          </span>
          {map && <HoverLabel map={map} />}
          <span className="legend__version">Version {version}</span>
        </footer>
      </div>
    </div>
  );
}
