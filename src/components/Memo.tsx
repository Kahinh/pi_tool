// Mémo de la mécanique des PI (#38), au format du schéma de Kagu : où taper selon ses PV.
// Tranches lues dans la règle (memoBranches). La branche survolée à la souris (schéma ou liste)
// passe en jaune ; sans survol, aucune.
import { useEffect, useState } from 'preact/hooks';
import { memo } from '../lib/memo';
import { memoBranches, memoDirection, type MemoDirection, type PiRules } from '../features/pi';

interface Props {
  /** Règle validée, sinon null : message, aucune branche. */
  rules: PiRules | null;
  hp: number;
  melee: number;
  /** Déviation totale (PV + CàC) en quarts de tour, null si inutilisable. */
  quarterTurns: number | null;
  onClose: () => void;
}

/** Géométrie du schéma (viewBox 300 × 175) : joueur au centre, boss au-dessus. */
const P = { x: 150, y: 90 };
const ARMS: Record<
  MemoDirection,
  { x1: number; y1: number; x2: number; y2: number; cross: { x: number; y: number }; caption: string; label: string }
> = {
  left: { x1: P.x - 12, y1: P.y, x2: 40, y2: P.y, cross: { x: 34, y: P.y }, caption: 'à gauche', label: 'À gauche' },
  right: { x1: P.x + 12, y1: P.y, x2: 260, y2: P.y, cross: { x: 266, y: P.y }, caption: 'à droite', label: 'À droite' },
  behind: { x1: P.x, y1: P.y + 12, x2: P.x, y2: 140, cross: { x: P.x, y: 148 }, caption: 'derrière toi', label: 'Derrière toi' },
};
/** Zones de survol de chaque branche (unités du viewBox), sans chevauchement. */
const ZONES: Record<MemoDirection, { x: number; y: number; width: number; height: number }> = {
  left: { x: 0, y: 34, width: P.x - 14, height: 72 },
  right: { x: P.x + 14, y: 34, width: 300 - P.x - 14, height: 72 },
  behind: { x: P.x - 60, y: P.y + 16, width: 180, height: 175 - P.y - 16 },
};
const LINE = 14;

const Cross = ({ x, y, on }: { x: number; y: number; on: boolean }) => (
  <g className={on ? 'memo__x memo__x--on' : 'memo__x'}>
    <line x1={x - 6} y1={y - 6} x2={x + 6} y2={y + 6} />
    <line x1={x + 6} y1={y - 6} x2={x - 6} y2={y + 6} />
  </g>
);

export const Memo = memo(function Memo({ rules, hp, melee, quarterTurns, onClose }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const [hovered, setHovered] = useState<MemoDirection | null>(null);
  const active = hovered;
  const branches = rules ? memoBranches(rules) : [];
  const state = `${hp} % PV${melee ? ` + ${melee} CàC` : ''}`;

  return (
    <section className="memo" data-testid="memo" aria-label="Mémo de la mécanique des PI">
      <div className="memo__head">
        <span className="memo__title">
          Où taper <small data-testid="memo-state">· {state}</small>
        </span>
        <button type="button" className="memo__close" title="Fermer le mémo (Échap)" onClick={onClose}>
          ×
        </button>
      </div>
      {rules && (
        <ul className="memo__list">
          {branches.map(({ direction, ranges }) => (
            <li
              key={direction}
              className={direction === active ? 'memo__row memo__row--on' : 'memo__row'}
              data-memo-row={direction}
              onPointerEnter={() => setHovered(direction)}
              onPointerLeave={() => setHovered(null)}
            >
              <span className="memo__row-label">{ARMS[direction].label}</span>
              <span className="memo__row-ranges">{ranges.map((r) => `${r.min}–${r.max} %`).join(' · ')}</span>
            </li>
          ))}
        </ul>
      )}
      {rules ? (
        <svg className="memo__svg" viewBox="0 0 300 175" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Schéma : où taper selon ses PV">
          <circle cx={P.x} cy={18} r={9} className="memo__boss" />
          <text x={P.x + 14} y={22} className="memo__cap">
            Boss / mob
          </text>
          <line x1={P.x} y1={28} x2={P.x} y2={P.y - 12} className="memo__link" />
          {branches.map(({ direction, ranges }) => {
            const a = ARMS[direction];
            const on = direction === active;
            const side = direction !== 'behind';
            // Gauche / droite : tranches au-dessus de la branche, légende dessous ; derrière : à droite du trait.
            const tx = side ? (a.x1 + a.x2) / 2 : P.x + 16;
            const ty = side ? P.y - 12 - (ranges.length - 1) * LINE : 128;
            return (
              <g
                key={direction}
                data-memo-branch={direction}
                data-active={on || undefined}
                onPointerEnter={() => setHovered(direction)}
                onPointerLeave={() => setHovered(null)}
              >
                <rect {...ZONES[direction]} className="memo__zone" />
                <line x1={a.x1} y1={a.y1} x2={a.x2} y2={a.y2} className={on ? 'memo__arm memo__arm--on' : 'memo__arm'} />
                <Cross x={a.cross.x} y={a.cross.y} on={on} />
                {ranges.map((r, i) => (
                  <text
                    key={r.min}
                    x={tx}
                    y={ty + i * LINE}
                    text-anchor={side ? 'middle' : 'start'}
                    className={on ? 'memo__range memo__range--on' : 'memo__range'}
                  >
                    {r.max} – {r.min} %
                  </text>
                ))}
                <text
                  x={tx}
                  y={side ? P.y + 18 : ty + ranges.length * LINE}
                  text-anchor={side ? 'middle' : 'start'}
                  className={on ? 'memo__cap memo__cap--on' : 'memo__cap'}
                >
                  {a.caption}
                </text>
              </g>
            );
          })}
          <circle cx={P.x} cy={P.y} r={10} className="memo__player" />
          <text x={P.x - 12} y={P.y + 32} text-anchor="end" className="memo__cap">
            Toi
          </text>
        </svg>
      ) : (
        <p className="memo__error">Règle PI indisponible ou non validée : mémo désactivé.</p>
      )}
      {rules && memoDirection(quarterTurns) === null && <p className="memo__note">Déviation nulle : viser l’ennemi.</p>}
      <div className="memo__foot" title="D'après le schéma « Mécanique des PI » de Kagu">
        <span>
          <b>Délock du boss</b> : T2, T4, T6…
        </span>
        <span className="memo__tip">Barre de vie en % conseillée</span>
      </div>
    </section>
  );
});
