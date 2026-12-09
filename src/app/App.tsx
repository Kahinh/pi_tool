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
import {
  EMPTY_PLACEMENT,
  fromDetection,
  keepPlayer,
  leftClick,
  placementKey,
  rightClick,
  type Placement,
} from '../features/placement';
import { captureGame } from '../lib/tauri/capture';
import { IS_TAURI } from '../lib/tauri/env';
import { calibrate } from './calibrate';
import { MAP, RULES } from './data';
import { version } from '../../package.json';

const map = MAP.ok ? MAP.map : null;
const rules = RULES.ok && RULES.rules.validated ? RULES.rules : null;
const practiceAvailable = !!(map?.validated && rules);
/** Bornes basses des tranches (repères du slider), lues dans la règle, jamais en dur. */
/** « Auto » activé : pause entre la fin d'un passage et la capture suivante (tour par tour : 1 s suffit). */
const AUTO_INTERVAL_MS = 1000;
/** Passages ratés de suite (Dofus introuvable, hors combat) avant de désactiver « Auto ». */
const AUTO_MAX_FAILURES = 5;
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
  /** Dernière détection appliquée : une détection identique ne touche pas au placement. */
  const lastDetectionRef = useRef<string | null>(null);
  const onReset = useCallback(() => {
    setPlacement(EMPTY_PLACEMENT);
    // « Auto » activé : le passage suivant repose ce qu'il voit.
    lastDetectionRef.current = null;
    setMelee(0);
  }, []);
  // Identification automatique, continue tant que « Auto » est activé : une capture par passage,
  // la suivante AUTO_INTERVAL_MS après la fin de la précédente (jamais deux en même temps : une
  // seule image en mémoire). La première d'une session cale la grille du jeu (calage gardé en
  // mémoire, oublié en quittant) ; les suivantes le réutilisent tant qu'il colle à la capture.
  const sessionRef = useRef<{ size: Size; cal: Calibration; score: number } | null>(null);
  const [auto, setAuto] = useState(false);
  const [identifyNote, setIdentifyNote] = useState<string | null>(null);
  /** Un passage : vrai si l'arène a été lue (même sans rond détecté). */
  const identify = useCallback(async (first: boolean): Promise<boolean> => {
    if (!map) return false;
    const img = await captureGame(first);
    const size = { width: img.width, height: img.height };
    // Calage de la session : réutilisé s'il colle encore à cette capture (même taille, même salle,
    // même zoom de caméra), sinon refait.
    let session = sessionRef.current;
    if (!session || !sameSize(session.size, size) || !stillFits(img, map, session.cal, session.score)) {
      setIdentifyNote('Calage de la grille…');
      const fit = await calibrate(img, map);
      if (!fit) {
        sessionRef.current = null;
        lastDetectionRef.current = null;
        setIdentifyNote('Arène introuvable sur la capture (combat contre le Comte affiché ?).');
        return false;
      }
      session = sessionRef.current = { size, cal: fit.cal, score: fit.score };
    }
    // Ronds d'équipe : bleu = alliés, rouge orangé = ennemis. Remplace le placement si la détection
    // a changé, en gardant le joueur désigné à la main (keepPlayer).
    const dets = detectRings(img, session.cal, map);
    const allies = dets.filter((d) => d.team === 'ally').map((d) => d.cell);
    const enemies = dets.filter((d) => d.team === 'enemy').map((d) => d.cell);
    const next = fromDetection(allies, enemies, (cell) => isFloor(map, cell));
    const key = placementKey(next);
    if (key !== lastDetectionRef.current) {
      lastDetectionRef.current = key;
      setPlacement((p) => keepPlayer(p, next));
    }
    setIdentifyNote(
      dets.length ? `${allies.length} allié(s), ${enemies.length} ennemi(s) détectés.` : 'Aucun rond d’équipe détecté.',
    );
    return true;
  }, []);
  // Boucle « Auto » : en pause quand la page est cachée (fenêtre masquée, WebView au repos) ou hors
  // de l'onglet Aide ; s'arrête seule après AUTO_MAX_FAILURES passages ratés de suite.
  const helperShown = mode === 'helper';
  useEffect(() => {
    if (!auto || !helperShown) return;
    let stopped = false;
    let busy = false;
    let first = true;
    let failures = 0;
    let timer: number | undefined;
    const schedule = () => {
      timer = window.setTimeout(() => void tick(), AUTO_INTERVAL_MS);
    };
    const tick = async () => {
      timer = undefined;
      if (stopped || busy || document.visibilityState === 'hidden') return;
      busy = true;
      let ok = false;
      try {
        ok = await identify(first);
      } catch (e) {
        setIdentifyNote(e instanceof Error ? e.message : String(e));
        // Navigateur : pas d'image choisie, inutile de redemander chaque seconde.
        if (!IS_TAURI) failures = AUTO_MAX_FAILURES;
      } finally {
        busy = false;
      }
      if (stopped) return;
      first = false;
      failures = ok ? 0 : failures + 1;
      if (failures >= AUTO_MAX_FAILURES) {
        setAuto(false);
        setIdentifyNote((n) => `${n ? `${n} ` : ''}Auto désactivé.`);
        return;
      }
      schedule();
    };
    // Retour de la page (fenêtre réaffichée) : reprise immédiate si la boucle était en pause.
    const onVisible = () => {
      if (document.visibilityState === 'visible' && timer === undefined && !busy) void tick();
    };
    document.addEventListener('visibilitychange', onVisible);
    void tick();
    return () => {
      stopped = true;
      if (timer !== undefined) window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [auto, helperShown, identify]);
  const onAuto = useCallback(() => {
    lastDetectionRef.current = null;
    if (auto) setIdentifyNote(null);
    setAuto(!auto);
  }, [auto]);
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
              onClick={onAuto}
              aria-pressed={auto}
              aria-label={auto ? 'Identification automatique activée' : 'Identification automatique désactivée'}
              title={`Identification automatique ${auto ? 'activée' : 'désactivée'} : alliés (ronds bleus) et ennemis (ronds rouges) lus sur la fenêtre Dofus toutes les ${AUTO_INTERVAL_MS / 1000} s. Cliquer pour ${auto ? 'désactiver' : 'activer'}.`}
            >
              <svg className="legend__auto-icon" width="10" height="10" viewBox="0 0 12 12" aria-hidden="true">
                <circle cx="6" cy="6" r="4" />
                <path d="M6 0v3M6 9v3M0 6h3M9 6h3" />
              </svg>
              <span className="legend__auto-label">{auto ? 'Auto activé' : 'Auto désactivé'}</span>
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
