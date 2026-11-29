import { useMemo, useState } from 'react';
import { Controls } from '../components/Controls';
import { MapView } from '../components/MapView';
import { TitleBar } from '../components/TitleBar';
import type { Cell } from '../features/grid';
import { isFloor, tileKind } from '../features/map';
import { aimCells, bracketFor, totalQuarterTurns } from '../features/pi';
import { EMPTY_PLACEMENT, leftClick, rightClick, type Placement } from '../features/placement';
import { MAP, RULES } from './data';

export function App() {
  const [placement, setPlacement] = useState<Placement>(EMPTY_PLACEMENT);
  const [hp, setHp] = useState(100);
  const [melee, setMelee] = useState(0);
  const [hover, setHover] = useState<Cell | null>(null);

  const map = MAP.ok ? MAP.map : null;
  const rules = RULES.ok && RULES.rules.validated ? RULES.rules : null;
  const quarterTurns = rules ? totalQuarterTurns(rules, hp, melee) : null;
  const aims = useMemo(
    () => (map && quarterTurns !== null ? aimCells(map, placement, quarterTurns) : []),
    [map, placement, quarterTurns],
  );
  const bracket = rules ? bracketFor(rules, hp) : null;
  const piLabel = bracket ? (melee > 0 ? `${bracket.label} + ${melee} CàC` : bracket.label) : null;

  const offMap = aims.filter((a) => a.status === 'off-map').map((a) => a.n);
  const notes: string[] = [];
  if (!RULES.ok) notes.push(RULES.error);
  else if (!RULES.rules.validated) notes.push('Règle PI non validée : aucune case à viser.');
  if (map && !map.validated) notes.push('Carte non validée.');
  if (offMap.length) notes.push(`Hors carte : ${offMap.join(', ')}`);
  if (aims.some((a) => a.status === 'same')) notes.push('Déviation nulle : viser l’ennemi.');

  return (
    <div className="app">
      <TitleBar />
      <Controls
        hp={hp}
        onHp={setHp}
        piLabel={piLabel}
        melee={melee}
        maxMelee={rules?.maxMeleeHits ?? 0}
        onMelee={setMelee}
        onReset={() => {
          setPlacement(EMPTY_PLACEMENT);
          setMelee(0);
        }}
      />
      <main className="app__body">
        {map ? (
          <MapView
            map={map}
            placement={placement}
            aims={aims}
            onLeftClick={(cell) => setPlacement((p) => leftClick(p, cell, isFloor(map, cell)))}
            onRightClick={(cell) => setPlacement((p) => rightClick(p, cell, isFloor(map, cell)))}
            onHover={setHover}
          />
        ) : (
          <p className="app__error">{!MAP.ok ? MAP.error : ''}</p>
        )}
      </main>
      <footer className="legend">
        <span className="legend__notes" data-testid="legend">
          {[...notes, 'Portée et ligne de vue non vérifiées.'].join(' · ')}
        </span>
        {hover && map && (
          <span className="legend__cell" data-testid="hover-cell">
            {hover.r},{hover.c}
            {tileKind(map, hover) === 'obstacle' ? ' obstacle' : ''}
          </span>
        )}
      </footer>
    </div>
  );
}
