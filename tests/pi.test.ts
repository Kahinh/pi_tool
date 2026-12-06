import { describe, expect, it } from 'vitest';
import harebourg from '../resources/maps/harebourg.json';
import piRules from '../resources/pi_rules.json';
import { rotateAround } from '../src/features/grid';
import { parseArenaMap } from '../src/features/map';
import { aimCells, bracketFor, deviationLabel, parseHpPercent, parsePiRules, totalQuarterTurns } from '../src/features/pi';
import { EMPTY_PLACEMENT, fromDetection, rightClick, leftClick } from '../src/features/placement';

const rulesResult = parsePiRules(piRules);
if (!rulesResult.ok) throw new Error(rulesResult.error);
const rules = rulesResult.rules;
const mapResult = parseArenaMap(harebourg);
if (!mapResult.ok) throw new Error(mapResult.error);
const map = mapResult.map;

describe('règle PI (resources/pi_rules.json)', () => {
  it('validée et sourcée', () => {
    expect(rules.validated).toBe(true);
    expect(rules.source).toContain('pifus');
  });

  it.each([
    [100, 1], [90, 1], [89, 3], [75, 3], [74, 2], [45, 2], [44, 3], [30, 3], [29, 1], [0, 1], [50, 2],
  ])('%i %% → %i quart(s) de tour', (hp, q) => {
    expect(totalQuarterTurns(rules, hp, 0)).toBe(q);
  });

  it('hors 0–100 ou non entier : refusé', () => {
    for (const hp of [-1, 101, 50.5, Number.NaN]) {
      expect(bracketFor(rules, hp)).toBeNull();
      expect(totalQuarterTurns(rules, hp, 0)).toBeNull();
    }
  });

  it('coups au corps à corps : +1 quart chacun, modulo 4, 0 à 10', () => {
    expect(totalQuarterTurns(rules, 100, 1)).toBe(2);
    expect(totalQuarterTurns(rules, 100, 3)).toBe(0);
    expect(totalQuarterTurns(rules, 80, 1)).toBe(0);
    expect(totalQuarterTurns(rules, 100, 10)).toBe(3);
    expect(totalQuarterTurns(rules, 100, 11)).toBeNull();
    expect(totalQuarterTurns(rules, 100, -1)).toBeNull();
  });

  it('exemples recopiés de Pifus (getDeflectedTarget) : joueur (0,0), cible (2,1)', () => {
    const P = { r: 0, c: 0 };
    const T = { r: 2, c: 1 };
    const aim = (hp: number, melee = 0) => rotateAround(T, P, totalQuarterTurns(rules, hp, melee)!);
    expect(aim(95)).toEqual({ r: -1, c: 2 }); // 100-90 : (−dc, dr)
    expect(aim(80)).toEqual({ r: 1, c: -2 }); // 89-75 : (dc, −dr)
    expect(aim(60)).toEqual({ r: -2, c: -1 }); // 74-45 : (−dr, −dc)
    expect(aim(35)).toEqual({ r: 1, c: -2 }); // 44-30
    expect(aim(10)).toEqual({ r: -1, c: 2 }); // 29-0
    expect(aim(95, 1)).toEqual({ r: -2, c: -1 }); // + un coup au CàC
  });
});

describe('lecture stricte de la règle', () => {
  const ok = piRules as unknown as Record<string, unknown>;
  it.each([
    ['trou dans les tranches', { ...ok, brackets: [{ min: 0, max: 40, quarterTurns: 1 }, { min: 42, max: 100, quarterTurns: 2 }] }],
    ['chevauchement', { ...ok, brackets: [{ min: 0, max: 50, quarterTurns: 1 }, { min: 50, max: 100, quarterTurns: 2 }] }],
    ['ne va pas jusqu’à 100', { ...ok, brackets: [{ min: 0, max: 99, quarterTurns: 1 }] }],
    ['validated manquant', { ...ok, validated: undefined }],
    ['melee manquant', { ...ok, melee: undefined }],
  ])('refuse : %s', (_, data) => expect(parsePiRules(data).ok).toBe(false));
});

describe('cases à viser', () => {
  const P = { r: 0, c: 0 };
  it('aucun joueur ou aucun ennemi : rien', () => {
    expect(aimCells(map, EMPTY_PLACEMENT, 1)).toEqual([]);
    expect(aimCells(map, rightClick(EMPTY_PLACEMENT, { r: 1, c: 1 }, true), 1)).toEqual([]);
    expect(aimCells(map, leftClick(EMPTY_PLACEMENT, P, true), 1)).toEqual([]);
  });

  it('numéro = ordre des ennemis, statut ok sur une case libre', () => {
    let p = leftClick(EMPTY_PLACEMENT, P, true);
    p = rightClick(p, { r: 2, c: 1 }, true);
    p = rightClick(p, { r: 0, c: 2 }, true);
    const aims = aimCells(map, p, 2);
    expect(aims.map((a) => [a.n, a.aim, a.status])).toEqual([
      [1, { r: -2, c: -1 }, 'ok'],
      [2, { r: 0, c: -2 }, 'ok'],
    ]);
  });

  it('hors carte, trou, obstacle → off-map', () => {
    // Joueur (−12, 1), ennemi (−12, 2) : en miroir, la case à viser (−12, 0) est un trou.
    let p = leftClick(EMPTY_PLACEMENT, { r: -12, c: 1 }, true);
    p = rightClick(p, { r: -12, c: 2 }, true);
    expect(aimCells(map, p, 2)[0]).toMatchObject({ aim: { r: -12, c: 0 }, status: 'off-map' });
    // Obstacle (−11, 0) : joueur (−11, 2), ennemi (−11, 4), miroir.
    p = leftClick(EMPTY_PLACEMENT, { r: -11, c: 2 }, true);
    p = rightClick(p, { r: -11, c: 4 }, true);
    expect(aimCells(map, p, 2)[0]).toMatchObject({ aim: { r: -11, c: 0 }, status: 'off-map' });
    // Hors arène : joueur près du bord.
    p = leftClick(EMPTY_PLACEMENT, { r: -15, c: -3 }, true);
    p = rightClick(p, { r: -13, c: -3 }, true);
    expect(aimCells(map, p, 2)[0]).toMatchObject({ aim: { r: -17, c: -3 }, status: 'off-map' });
  });

  it('case occupée par un autre ennemi → occupied ; tour complet → same', () => {
    let p = leftClick(EMPTY_PLACEMENT, P, true);
    p = rightClick(p, { r: 2, c: 0 }, true);
    p = rightClick(p, { r: -2, c: 0 }, true);
    expect(aimCells(map, p, 2).map((a) => a.status)).toEqual(['occupied', 'occupied']);
    expect(aimCells(map, p, 0).map((a) => a.status)).toEqual(['same', 'same']);
  });

  it('case occupée par un allié → occupied', () => {
    let p = fromDetection([P, { r: -2, c: -1 }], [{ r: 2, c: 1 }]);
    p = leftClick(p, P, true);
    expect(aimCells(map, p, 2)[0]).toMatchObject({ aim: { r: -2, c: -1 }, status: 'occupied' });
  });

  it('plusieurs alliés détectés, joueur pas encore choisi : aucune case à viser', () => {
    expect(aimCells(map, fromDetection([P, { r: -3, c: 2 }], [{ r: 2, c: 1 }]), 2)).toEqual([]);
  });

  it('un seul allié détecté : il est le joueur, cases à viser aussitôt', () => {
    expect(aimCells(map, fromDetection([P], [{ r: 2, c: 1 }]), 2)).toHaveLength(1);
  });
});

describe('saisie du % de PV', () => {
  it.each([
    ['50', 50], [' 7 ', 7], ['0', 0], ['100', 100], ['150', 100], ['-3', 0], ['44,6', 45], ['89.4', 89],
  ])('« %s » → %i', (text, hp) => expect(parseHpPercent(text)).toBe(hp));
  it.each(['', '  ', 'abc', '5%'])('« %s » → refusé', (text) => expect(parseHpPercent(text)).toBeNull());
});

it('libellé de la déviation totale', () => {
  expect([0, 1, 2, 3, 4, -1].map((q) => deviationLabel(q).short)).toEqual(['0°', '90° ↻', '180°', '90° ↺', '0°', '90° ↺']);
});
