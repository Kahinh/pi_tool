// Barre de contrôles au-dessus de la carte : % de PV (slider), coups au CàC, Reset.

interface Props {
  hp: number;
  onHp: (hp: number) => void;
  piLabel: string | null;
  melee: number;
  maxMelee: number;
  onMelee: (n: number) => void;
  onReset: () => void;
}

const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), max);

export function Controls({ hp, onHp, piLabel, melee, maxMelee, onMelee, onReset }: Props) {
  return (
    <div className="controls">
      <label className="controls__hp" title="Mes points de vie, en % (molette : ±1)">
        <span className="controls__hp-value">{hp} %</span>
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={hp}
          aria-label="Points de vie en %"
          onChange={(e) => onHp(Number(e.target.value))}
          onWheel={(e) => onHp(clamp(hp + (e.deltaY < 0 ? 1 : -1), 0, 100))}
        />
      </label>
      <span className="controls__pi" data-testid="pi-label">
        {piLabel ?? '—'}
      </span>
      <div className="controls__melee" title="Coups reçus au corps à corps ce tour (+90° contre-horaire chacun)">
        <span>CàC</span>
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
      <button type="button" className="btn" onClick={onReset} title="Vider la carte (garde les PV et le zoom)">
        Reset
      </button>
    </div>
  );
}
