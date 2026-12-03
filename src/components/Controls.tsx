// Barre de contrôles au-dessus de la carte : % de PV (slider + saisie), coups au CàC, Reset.
import { useState } from 'preact/hooks';
import { memo } from '../lib/memo';
import { parseHpPercent } from '../features/pi';

interface Props {
  hp: number;
  onHp: (hp: number) => void;
  /** Déviation totale (PV + CàC), null si la règle n'est pas utilisable. */
  deviation: { short: string; long: string } | null;
  melee: number;
  maxMelee: number;
  onMelee: (n: number) => void;
  onReset: () => void;
  /** Bornes basses des tranches de PV (sauf 0) : repères sur le slider. */
  thresholds: readonly number[];
}

const step = (hp: number, deltaY: number) => Math.min(Math.max(hp + (deltaY < 0 ? 1 : -1), 0), 100);

export const Controls = memo(function Controls({ hp, onHp, deviation, melee, maxMelee, onMelee, onReset, thresholds }: Props) {
  // Texte libre seulement pendant la frappe (null sinon : le champ affiche la valeur courante).
  const [text, setText] = useState<string | null>(null);
  const commit = () => {
    const v = text === null ? null : parseHpPercent(text);
    if (v !== null) onHp(v);
    setText(null);
  };

  return (
    <div className="controls">
      <div className="controls__hp" title="Mes points de vie, en % (molette : ±1)">
        <label className="controls__hp-value">
          <input
            className="controls__hp-input"
            inputMode="numeric"
            aria-label="Points de vie en % (saisie)"
            value={text ?? String(hp)}
            onInput={(e) => {
              setText(e.currentTarget.value);
              const v = parseHpPercent(e.currentTarget.value);
              if (v !== null) onHp(v);
            }}
            onFocus={(e) => e.currentTarget.select()}
            onBlur={commit}
            onKeyDown={(e) => e.key === 'Enter' && commit()}
            onWheel={(e) => onHp(step(hp, e.deltaY))}
          />
          %
        </label>
        <div className="hp-slider" style={{ '--hp': `${hp}%` }}>
          {thresholds.map((t) => (
            <span key={t} className="hp-slider__tick" style={{ '--at': String(t / 100) }} aria-hidden="true" />
          ))}
          <input
            type="range"
            list="hp-thresholds"
            min={0}
            max={100}
            step={1}
            value={hp}
            aria-label="Points de vie en %"
            onInput={(e) => onHp(Number(e.currentTarget.value))}
            onWheel={(e) => onHp(step(hp, e.deltaY))}
          />
        </div>
        <datalist id="hp-thresholds">
          {thresholds.map((t) => (
            <option key={t} value={t} />
          ))}
        </datalist>
      </div>
      <span className="controls__pi" data-testid="pi-label" title={deviation?.long ?? 'Règle PI non disponible'}>
        {deviation?.short ?? '—'}
      </span>
      <div className="controls__melee" title="Coups reçus au corps à corps ce tour (+90° contre-horaire chacun)">
        <span className="controls__melee-name">CàC</span>
        <button type="button" className="btn btn--icon" aria-label="Retirer un coup" disabled={melee <= 0} onClick={() => onMelee(melee - 1)}>
          −
        </button>
        <span className="controls__melee-value" data-testid="melee">
          {melee}
        </span>
        <button
          type="button"
          className="btn btn--icon"
          aria-label="Ajouter un coup"
          disabled={melee >= maxMelee}
          onClick={() => onMelee(melee + 1)}
        >
          +
        </button>
      </div>
      <button type="button" className="btn btn--gold" onClick={onReset} title="Vider la carte (garde les PV et le zoom)">
        Reset
      </button>
    </div>
  );
});
