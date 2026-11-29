import { describe, expect, it } from 'vitest';
import { EMPTY_PLACEMENT, enemyNumber, leftClick, rightClick, type Placement } from '../src/features/placement';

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
  it('sur un ennemi : la case devient le joueur, l’ennemi est retiré', () => {
    let p = rightClick(EMPTY_PLACEMENT, A, true);
    p = rightClick(p, B, true);
    p = leftClick(p, A, true);
    expect(p.player).toEqual(A);
    expect(p.enemies).toEqual([B]);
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
  it('sur le joueur : la case devient un ennemi, le joueur est retiré', () => {
    let p = leftClick(EMPTY_PLACEMENT, A, true);
    p = rightClick(p, A, true);
    expect(p.player).toBeNull();
    expect(p.enemies).toEqual([A]);
  });
  it('case non jouable : rien ne change', () => {
    const start: Placement = { player: A, enemies: [B] };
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
    const start: Placement = Object.freeze({ player: A, enemies: Object.freeze([B]) as readonly { r: number; c: number }[] });
    expect(() => rightClick(start, C, true)).not.toThrow();
    expect(() => leftClick(start, B, true)).not.toThrow();
    expect(start.enemies).toEqual([B]);
  });
});
