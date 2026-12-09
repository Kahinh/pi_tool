import { describe, expect, it } from 'vitest';
import { sameCell } from '../src/features/grid';
import { EMPTY_PLACEMENT, enemyNumber, fromDetection, keepPlayer, leftClick, placementKey, rightClick, type Placement } from '../src/features/placement';

const A = { r: 0, c: 0 };
const B = { r: 1, c: 2 };
const C = { r: -3, c: 4 };
const D = { r: 5, c: -1 };
const E = { r: 2, c: 2 };

describe('clic gauche : le joueur', () => {
  it('pose, déplace, retire', () => {
    let p = leftClick(EMPTY_PLACEMENT, A, true);
    expect(p.player).toEqual(A);
    p = leftClick(p, B, true);
    expect(p.player).toEqual(B);
    p = leftClick(p, B, true);
    expect(p.player).toBeNull();
  });
  it('sur un ennemi : rien (clic de travers sans effet)', () => {
    let p = rightClick(EMPTY_PLACEMENT, A, true);
    p = rightClick(p, B, true);
    expect(leftClick(p, A, true)).toBe(p);
  });
  it('case non jouable : rien ne change', () => {
    const p = leftClick(EMPTY_PLACEMENT, A, false);
    expect(p).toBe(EMPTY_PLACEMENT);
  });
});

describe('clic droit : les ennemis', () => {
  it('ajoute, retire', () => {
    let p = rightClick(EMPTY_PLACEMENT, A, true);
    expect(p.enemies).toEqual([A]);
    p = rightClick(p, A, true);
    expect(p.enemies).toEqual([]);
  });
  it('sur le joueur : rien (clic de travers sans effet)', () => {
    const p = leftClick(EMPTY_PLACEMENT, A, true);
    expect(rightClick(p, A, true)).toBe(p);
  });
  it('case non jouable : rien ne change', () => {
    const start: Placement = { player: A, allies: [], enemies: [B] };
    expect(rightClick(start, C, false)).toBe(start);
  });
  it('numérotation confirmée : 1 2 3 4, retirer le 3 → l’ancien 4 devient 3, le suivant prend 4', () => {
    let p = EMPTY_PLACEMENT;
    for (const cell of [A, B, C, D]) p = rightClick(p, cell, true);
    expect([A, B, C, D].map((c) => enemyNumber(p, c))).toEqual([1, 2, 3, 4]);
    p = rightClick(p, C, true);
    expect([A, B, D].map((c) => enemyNumber(p, c))).toEqual([1, 2, 3]);
    expect(enemyNumber(p, C)).toBe(0);
    p = rightClick(p, E, true);
    expect(enemyNumber(p, E)).toBe(4);
  });
  it('aucune mutation', () => {
    const start: Placement = Object.freeze({ player: A, allies: Object.freeze([]) as readonly { r: number; c: number }[], enemies: Object.freeze([B]) as readonly { r: number; c: number }[] });
    expect(() => rightClick(start, C, true)).not.toThrow();
    expect(() => leftClick(start, B, true)).not.toThrow();
    expect(start.enemies).toEqual([B]);
  });
});

describe('alliés (détection) : choisir son personnage', () => {
  const detected = fromDetection([A, B], [C, D]);
  it('la détection pose alliés et ennemis, sans joueur', () => {
    expect(detected.player).toBeNull();
    expect(detected.allies).toEqual([A, B]);
    expect(detected.enemies).toHaveLength(2);
  });
  it('un seul allié détecté : c’est le joueur, aucun clic nécessaire', () => {
    const p = fromDetection([A], [C, D]);
    expect(p.player).toEqual(A);
    expect(p.allies).toEqual([]);
  });
  it('un seul allié restant après filtrage (doublon, case non jouable) : c’est le joueur', () => {
    expect(fromDetection([A, A], [C]).player).toEqual(A);
    expect(fromDetection([A, B], [C], (cell) => !sameCell(cell, B)).player).toEqual(A);
  });
  it('aucun allié : pas de joueur', () => {
    expect(fromDetection([], [C]).player).toBeNull();
  });
  it('clic gauche sur un allié : il devient le joueur', () => {
    const p = leftClick(detected, B, true);
    expect(p.player).toEqual(B);
    expect(p.allies).toEqual([A]);
  });
  it('clic gauche sur un autre allié : changement de joueur, l’ancien redevient allié', () => {
    const p = leftClick(leftClick(detected, B, true), A, true);
    expect(p.player).toEqual(A);
    expect(p.allies).toEqual([B]);
  });
  it('clic droit sur un allié : rien (clic de travers sans effet)', () => {
    expect(rightClick(detected, A, true)).toBe(detected);
  });
  it('ennemis numérotés dans l’ordre de lecture de l’écran (haut → bas, gauche → droite)', () => {
    // y écran = c + r, x écran = c − r.
    const p = fromDetection([], [{ r: 3, c: 3 }, { r: 0, c: 1 }, { r: 1, c: 0 }, { r: 0, c: 0 }]);
    expect(p.enemies).toEqual([{ r: 0, c: 0 }, { r: 1, c: 0 }, { r: 0, c: 1 }, { r: 3, c: 3 }]);
  });
  it('doublons et case à la fois alliée et ennemie : gardée une fois, ennemi prioritaire', () => {
    const p = fromDetection([A, A, B, E], [B, C, C]);
    expect(p.allies).toEqual([A, E]);
    expect(p.enemies).toEqual([C, B]); // C (y = 1) avant B (y = 3)
  });
  it('case où rien ne peut se tenir (hors carte, trou, obstacle) : ignorée', () => {
    const p = fromDetection([A, B, E], [C, D], (cell) => !sameCell(cell, B) && !sameCell(cell, D));
    expect(p.allies).toEqual([A, E]);
    expect(p.enemies).toEqual([C]);
  });
});

describe('Auto activé : détections successives', () => {
  const chosen = leftClick(fromDetection([A, B], [C]), B, true);
  it('le joueur désigné reste le joueur sur sa case', () => {
    const p = keepPlayer(chosen, fromDetection([A, B], [D]));
    expect(p.player).toEqual(B);
    expect(p.allies).toEqual([A]);
    expect(p.enemies).toEqual([D]);
  });
  it('seul allié à avoir bougé : il reste le joueur', () => {
    const p = keepPlayer(chosen, fromDetection([A, E], [C]));
    expect(p.player).toEqual(E);
    expect(p.allies).toEqual([A]);
  });
  it('mouvement ambigu (deux alliés bougent) : plus de joueur, l’utilisateur le redésigne', () => {
    const p = keepPlayer(chosen, fromDetection([D, E], [C]));
    expect(p.player).toBeNull();
    expect(p.allies).toHaveLength(2);
  });
  it('joueur disparu, autres alliés immobiles, aucun nouvel allié : plus de joueur', () => {
    expect(keepPlayer(chosen, fromDetection([A, E, D], [C])).player).toBeNull();
    expect(keepPlayer({ ...chosen, allies: [A, E] }, fromDetection([A, E], [C])).player).toBeNull();
  });
  it('un seul allié détecté : il est le joueur, quoi qu’il arrive', () => {
    expect(keepPlayer(chosen, fromDetection([E], [C])).player).toEqual(E);
  });
  it('aucun joueur désigné avant : la détection telle quelle', () => {
    const next = fromDetection([A, B], [C]);
    expect(keepPlayer(fromDetection([A, B], [C]), next)).toBe(next);
  });
  it('clé : égale pour deux détections identiques, différente sinon', () => {
    expect(placementKey(fromDetection([A, B], [C]))).toBe(placementKey(fromDetection([B, A], [C])));
    expect(placementKey(fromDetection([A, B], [C]))).not.toBe(placementKey(fromDetection([A, B], [D])));
  });
});
