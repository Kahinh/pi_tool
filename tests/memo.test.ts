import { describe, expect, it } from 'vitest';
import piRules from '../resources/pi_rules.json';
import { aimCells, memoBranches, memoDirection, parsePiRules, totalQuarterTurns } from '../src/features/pi';
import { cellCenter } from '../src/features/grid';
import harebourg from '../resources/maps/harebourg.json';
import { parseArenaMap } from '../src/features/map';

const res = parsePiRules(piRules);
if (!res.ok) throw new Error(res.error);
const rules = res.rules;

describe('mémo PI (#38)', () => {
  it('regroupe les tranches comme le schéma de Kagu', () => {
    expect(memoBranches(rules)).toEqual([
      { direction: 'left', ranges: [{ min: 90, max: 100 }, { min: 0, max: 29 }] },
      { direction: 'right', ranges: [{ min: 75, max: 89 }, { min: 30, max: 44 }] },
      { direction: 'behind', ranges: [{ min: 45, max: 74 }] },
    ]);
  });

  it.each([
    [100, 'left'], [90, 'left'], [89, 'right'], [75, 'right'], [74, 'behind'], [45, 'behind'], [44, 'right'], [30, 'right'], [29, 'left'], [0, 'left'],
  ])('%i %% → %s', (hp, dir) => {
    expect(memoDirection(totalQuarterTurns(rules, hp, 0))).toBe(dir);
  });

  it('coups au CàC comptés ; déviation nulle ou règle inutilisable : aucune direction', () => {
    expect(memoDirection(totalQuarterTurns(rules, 100, 1))).toBe('behind');
    expect(memoDirection(totalQuarterTurns(rules, 80, 1))).toBeNull();
    expect(memoDirection(totalQuarterTurns(rules, 101, 0))).toBeNull();
    expect(memoDirection(-1)).toBe('right');
  });

  it('« gauche » / « droite » / « derrière » correspondent bien à l’écran (joueur face à l’ennemi)', () => {
    const m = parseArenaMap(harebourg);
    if (!m.ok) throw new Error(m.error);
    const tile = { w: 64, h: 32 };
    // Ennemi juste au-dessus du joueur à l'écran : (r − 1, c − 1).
    const player = { r: 20, c: 20 };
    const enemy = { r: 19, c: 19 };
    const screen = (hp: number) => {
      const q = totalQuarterTurns(rules, hp, 0)!;
      const a = aimCells(m.map, { player, allies: [], enemies: [enemy] }, q)[0]!;
      const p = cellCenter(player, tile);
      const t = cellCenter(a.aim, tile);
      return { dx: Math.sign(t.x - p.x), dy: Math.sign(t.y - p.y) };
    };
    expect(screen(100)).toEqual({ dx: -1, dy: 0 }); // gauche
    expect(screen(80)).toEqual({ dx: 1, dy: 0 }); // droite
    expect(screen(60)).toEqual({ dx: 0, dy: 1 }); // derrière
  });
});
