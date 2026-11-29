// Mode Practice (#34) : une situation au hasard (moi en bleu, une cible en rouge, un % de PV),
// je clique la case où lancer le sort. Juste → case verte, situation suivante ; faux → mon clic
// cerclé d'orange et la bonne case en jaune un instant, puis situation suivante.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { sameCell, type Cell } from '../features/grid';
import type { ArenaMap } from '../features/map';
import type { Aim, PiRules } from '../features/pi';
import {
  EMPTY_STATS,
  averageSeconds,
  difficultyFor,
  generateSituation,
  recordAnswer,
  situationKey,
  type PracticeStats,
  type Situation,
} from '../features/practice';
import { MapView } from './MapView';

const OK_DELAY_MS = 450;
const WRONG_DELAY_MS = 1600;
const BEST_KEY = 'pi_tool:practice:bestStreak';

const readBest = (): number => {
  try {
    return Number(localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
};
const writeBest = (n: number) => {
  try {
    localStorage.setItem(BEST_KEY, String(n));
  } catch {
    // Stockage indisponible : le record n'est simplement pas gardé.
  }
};

const seconds = (ms: number) => (ms / 1000).toFixed(1).replace('.', ',');
/** Au-delà, le chronomètre s'arrête (« > 60 s ») : pas de minuteur qui tourne indéfiniment. */
const CHRONO_CAP_MS = 60_000;

/**
 * Chronomètre de la situation : écrit directement dans le texte du span (aucun rendu React),
 * 10 fois par seconde, seulement si `running`, page visible et moins de 60 s.
 */
function Chrono({ startedAt, running }: { startedAt: { current: number }; running: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!running) {
      el.textContent = '';
      return;
    }
    let id = 0;
    const tick = () => {
      const ms = performance.now() - startedAt.current;
      el.textContent = ms >= CHRONO_CAP_MS ? '> 60 s' : `${seconds(Math.max(0, ms))} s`;
      if (ms >= CHRONO_CAP_MS) stop();
    };
    const start = () => {
      if (!id && !document.hidden) id = window.setInterval(tick, 100);
      tick();
    };
    const stop = () => {
      window.clearInterval(id);
      id = 0;
    };
    const onVisibility = () => (document.hidden ? stop() : start());
    start();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      stop();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [running, startedAt]);
  return <span ref={ref} className="practice-bar__time" title="Temps de cette situation" />;
}

interface Props {
  map: ArenaMap;
  rules: PiRules;
  /** Faux quand l'onglet est caché : le chronomètre s'arrête. */
  active: boolean;
}

export function Practice({ map, rules, active }: Props) {
  const [stats, setStats] = useState<PracticeStats>(EMPTY_STATS);
  const [best, setBest] = useState(readBest);
  const next = useCallback(
    (streak: number, previous: Situation | null): Situation | null => {
      for (let i = 0; i < 5; i++) {
        const s = generateSituation(map, rules, Math.random, difficultyFor(streak));
        if (!s || !previous || situationKey(s) !== situationKey(previous)) return s;
      }
      return null;
    },
    [map, rules],
  );
  const [situation, setSituation] = useState<Situation | null>(() => next(0, null));
  const [feedback, setFeedback] = useState<{ cell: Cell; ok: boolean } | null>(null);
  // Début de la situation courante (ms) : écrit dans les effets, lu dans les gestionnaires.
  const startedAtRef = useRef(0);
  useEffect(() => {
    startedAtRef.current = performance.now();
  }, [situation]);
  // Dernières valeurs, lues par des gestionnaires stables (MapView mémoïsée ne se re-rend pas).
  const latestRef = useRef({ situation, feedback, stats, best });
  useLayoutEffect(() => {
    latestRef.current = { situation, feedback, stats, best };
  });

  // Après un retour : situation suivante.
  useEffect(() => {
    if (!feedback) return;
    const id = window.setTimeout(
      () => {
        setSituation((s) => next(latestRef.current.stats.streak, s));
        setFeedback(null);
      },
      feedback.ok ? OK_DELAY_MS : WRONG_DELAY_MS,
    );
    return () => window.clearTimeout(id);
  }, [feedback, next]);

  const answer = useCallback((cell: Cell) => {
    const { situation, feedback, stats, best } = latestRef.current;
    if (!situation || feedback) return;
    const ok = sameCell(cell, situation.answer);
    const updated = recordAnswer(stats, ok, performance.now() - startedAtRef.current);
    setStats(updated);
    if (updated.bestStreak > best) {
      setBest(updated.bestStreak);
      writeBest(updated.bestStreak);
    }
    setFeedback({ cell: ok ? situation.answer : cell, ok });
  }, []);

  const restart = useCallback(() => {
    setStats(EMPTY_STATS);
    setFeedback(null);
    setSituation(next(0, null));
  }, [next]);

  const placement = useMemo(
    () => ({ player: situation?.player ?? null, enemies: situation ? [situation.target] : [] }),
    [situation],
  );
  // Mauvaise réponse : la bonne case est révélée en jaune.
  const reveal = useMemo<Aim[]>(
    () => (situation && feedback && !feedback.ok ? [{ n: 1, enemy: situation.target, aim: situation.answer, status: 'ok' }] : []),
    [situation, feedback],
  );
  const avg = averageSeconds(stats);

  return (
    <>
      <div className="controls practice-bar">
        <span className="practice-bar__hp" data-testid="practice-hp">
          {situation ? `${situation.hp} %` : '—'}
        </span>
        <Chrono startedAt={startedAtRef} running={active && !feedback && !!situation} />
        <span
          className="practice-bar__score"
          data-testid="practice-score"
          title="Justes · fausses · série en cours (record) · temps moyen d'une bonne réponse"
        >
          <span className="practice-bar__good">✓{stats.correct}</span> <span className="practice-bar__bad">✗{stats.wrong}</span> ·{' '}
          {stats.streak} ({best}){avg === null ? '' : ` · ${seconds(avg * 1000)} s`}
        </span>
        <button type="button" className="btn btn--icon" onClick={restart} title="Recommencer la série" aria-label="Recommencer la série">
          ↺
        </button>
      </div>
      <main className="app__body">
        {situation ? (
          <MapView
            map={map}
            placement={placement}
            aims={reveal}
            onLeftClick={answer}
            onRightClick={answer}
            feedback={feedback}
            numbered={false}
          />
        ) : (
          <p className="app__error">Aucune situation jouable trouvée.</p>
        )}
      </main>
      <footer className="legend">
        <span className="legend__notes">Clique où lancer le sort pour toucher le rouge.</span>
      </footer>
    </>
  );
}
