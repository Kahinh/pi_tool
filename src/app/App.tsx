import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { memo } from '../lib/memo';
import { Controls } from '../components/Controls';
import { MapView } from '../components/MapView';
import { Memo } from '../components/Memo';
import { Practice } from '../components/Practice';
import { TitleBar, type Mode } from '../components/TitleBar';
import { sameSize, stillFits, type Calibration, type Size } from '../features/calibration';
import { detectRings } from '../features/detection';
import type { Cell } from '../features/grid';
import { isFloor, tileKind, type ArenaMap } from '../features/map';
import { aimCells, deviationLabel, totalQuarterTurns } from '../features/pi';
import { EMPTY_PLACEMENT, fromDetection, leftClick, rightClick, type Placement } from '../features/placement';
import { captureGame } from '../lib/tauri/capture';
import { calibrate } from './calibrate';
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
  // Identification automatique. La première d'une session cale la grille du jeu (calage gardé en
  // mémoire, oublié en quittant) ; les suivantes le réutilisent tant qu'il colle à la capture.
  const sessionRef = useRef<{ size: Size; cal: Calibration; score: number } | null>(null);
  const [identifying, setIdentifying] = useState(false);
  const [identifyNote, setIdentifyNote] = useState<string | null>(null);
  const onIdentify = useCallback(async () => {
    if (!map) return;
    setIdentifying(true);
    setIdentifyNote(null);
    try {
      const img = await captureGame();
      const size = { width: img.width, height: img.height };
      // Calage de la session : réutilisé s'il colle encore à cette capture (même taille, même salle,
      // même zoom de caméra), sinon refait.
      let session = sessionRef.current;
      if (!session || !sameSize(session.size, size) || !stillFits(img, map, session.cal, session.score)) {
        setIdentifyNote('Calage de la grille…');
        const fit = await calibrate(img, map);
        if (!fit) {
          sessionRef.current = null;
          setIdentifyNote('Arène introuvable sur la capture (combat contre le Comte affiché ?).');
          return;
        }
        session = sessionRef.current = { size, cal: fit.cal, score: fit.score };
      }
      // Ronds d'équipe : bleu = alliés, rouge orangé = ennemis. Remplace le placement en cours.
      const dets = detectRings(img, session.cal, map);
      const allies = dets.filter((d) => d.team === 'ally').map((d) => d.cell);
      const enemies = dets.filter((d) => d.team === 'enemy').map((d) => d.cell);
      setPlacement(fromDetection(allies, enemies, (cell) => isFloor(map, cell)));
      setIdentifyNote(
        dets.length ? `${allies.length} allié(s), ${enemies.length} ennemi(s) détectés.` : 'Aucun rond d’équipe détecté.',
      );
    } catch (e) {
      setIdentifyNote(e instanceof Error ? e.message : String(e));
    } finally {
      setIdentifying(false);
    }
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
  if (identifyNote) notes.push(identifyNote);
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
          {map && (
            <button
              type="button"
              className="btn legend__auto"
              onClick={() => void onIdentify()}
              disabled={identifying}
              aria-busy={identifying}
              aria-label="Identification automatique"
              title="Identification automatique : alliés (ronds bleus) et ennemis (ronds rouges) lus sur la fenêtre Dofus"
            >
              <svg className="legend__auto-icon" width="10" height="10" viewBox="0 0 12 12" aria-hidden="true">
                <circle cx="6" cy="6" r="4" />
                <path d="M6 0v3M6 9v3M0 6h3M9 6h3" />
              </svg>
              <span className="legend__auto-label">Auto</span>
            </button>
          )}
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
