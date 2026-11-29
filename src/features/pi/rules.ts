// Règle de la confusion (PI), lue dans resources/pi_rules.json (issue H4 #27, skill pi-rules).
// Lecture stricte : tranches entières couvrant 0–100 sans trou ni chevauchement, sinon refus.
export interface Bracket {
  readonly min: number;
  readonly max: number;
  readonly quarterTurns: number;
  readonly label: string;
}

export interface PiRules {
  readonly validated: boolean;
  readonly source: string;
  readonly brackets: readonly Bracket[];
  readonly quarterTurnsPerMeleeHit: number;
  readonly maxMeleeHits: number;
}

export type RulesResult = { ok: true; rules: PiRules } | { ok: false; error: string };

const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v);

export function parsePiRules(data: unknown): RulesResult {
  if (typeof data !== 'object' || data === null) return { ok: false, error: 'Règle PI : objet JSON attendu.' };
  const d = data as Record<string, unknown>;
  if (d.schemaVersion !== 1) return { ok: false, error: `Règle PI : schemaVersion ${String(d.schemaVersion)} inconnue.` };
  if (typeof d.validated !== 'boolean') return { ok: false, error: 'Règle PI : champ « validated » manquant.' };
  if (!Array.isArray(d.brackets)) return { ok: false, error: 'Règle PI : champ « brackets » manquant.' };
  const brackets: Bracket[] = [];
  for (const b of d.brackets as unknown[]) {
    const o = (typeof b === 'object' && b !== null ? b : {}) as Record<string, unknown>;
    if (!isInt(o.min) || !isInt(o.max) || !isInt(o.quarterTurns) || o.min > o.max) {
      return { ok: false, error: `Règle PI : tranche invalide ${JSON.stringify(b)}.` };
    }
    brackets.push({ min: o.min, max: o.max, quarterTurns: o.quarterTurns, label: typeof o.label === 'string' ? o.label : '' });
  }
  const sorted = [...brackets].sort((a, b) => a.min - b.min);
  let next = 0;
  for (const b of sorted) {
    if (b.min !== next) return { ok: false, error: `Règle PI : les tranches ne couvrent pas ${next} % exactement.` };
    next = b.max + 1;
  }
  if (next !== 101) return { ok: false, error: 'Règle PI : les tranches doivent couvrir 0 à 100 %.' };
  const melee = (typeof d.melee === 'object' && d.melee !== null ? d.melee : {}) as Record<string, unknown>;
  if (!isInt(melee.quarterTurnsPerHit) || !isInt(melee.maxHits) || melee.maxHits < 0) {
    return { ok: false, error: 'Règle PI : champ « melee » invalide.' };
  }
  return {
    ok: true,
    rules: {
      validated: d.validated,
      source: typeof d.source === 'string' ? d.source : '',
      brackets,
      quarterTurnsPerMeleeHit: melee.quarterTurnsPerHit,
      maxMeleeHits: melee.maxHits,
    },
  };
}

/** Tranche d'un % de PV entier 0–100, sinon `null`. */
export function bracketFor(rules: PiRules, hpPercent: number): Bracket | null {
  if (!Number.isInteger(hpPercent) || hpPercent < 0 || hpPercent > 100) return null;
  return rules.brackets.find((b) => hpPercent >= b.min && hpPercent <= b.max) ?? null;
}

/** Quarts de tour totaux (0–3) pour un % de PV et un nombre de coups reçus au CàC, sinon `null`. */
export function totalQuarterTurns(rules: PiRules, hpPercent: number, meleeHits: number): number | null {
  const bracket = bracketFor(rules, hpPercent);
  if (!bracket || !Number.isInteger(meleeHits) || meleeHits < 0 || meleeHits > rules.maxMeleeHits) return null;
  return (((bracket.quarterTurns + meleeHits * rules.quarterTurnsPerMeleeHit) % 4) + 4) % 4;
}

/** % de PV saisi au clavier → entier 0–100 (arrondi, borné), ou `null` si ce n'est pas un nombre. */
export function parseHpPercent(text: string): number | null {
  const v = Number(text.trim().replace(',', '.'));
  if (text.trim() === '' || !Number.isFinite(v)) return null;
  return Math.min(Math.max(Math.round(v), 0), 100);
}

/** Libellé court d'une déviation totale (quarts de tour 0–3), convention Pifus (1 = horaire). */
export function deviationLabel(quarterTurns: number): { short: string; long: string } {
  switch ((((quarterTurns % 4) + 4) % 4) as 0 | 1 | 2 | 3) {
    case 0:
      return { short: '0°', long: 'Aucune déviation : viser la cible' };
    case 1:
      return { short: '90° ↻', long: '90° horaire' };
    case 2:
      return { short: '180°', long: '180° (miroir)' };
    case 3:
      return { short: '90° ↺', long: '90° contre-horaire' };
  }
}
