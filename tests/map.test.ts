import { describe, expect, it } from 'vitest';
import harebourg from '../resources/maps/harebourg.json';
import { isDarkTile, isFloor, parseArenaMap, tileKind } from '../src/features/map';

describe('carte du Comte (resources/maps/harebourg.json)', () => {
  const result = parseArenaMap(harebourg);
  if (!result.ok) throw new Error(result.error);
  const map = result.map;

  it('est lue, validée, sourcée', () => {
    expect(map.validated).toBe(true);
    expect(map.source).toContain('pifus');
  });

  it('285 cases : 265 jouables, 20 obstacles (relevé Pifus)', () => {
    expect(map.cells).toHaveLength(285);
    expect([...map.kinds.values()].filter((k) => k === 'floor')).toHaveLength(265);
    expect([...map.kinds.values()].filter((k) => k === 'obstacle')).toHaveLength(20);
  });

  it('types de cases : jouable, obstacle, trou, hors arène', () => {
    expect(tileKind(map, { r: -15, c: -3 })).toBe('floor');
    expect(tileKind(map, { r: -11, c: 0 })).toBe('obstacle');
    expect(tileKind(map, { r: -12, c: 0 })).toBeNull(); // trou à l'intérieur de l'arène
    expect(tileKind(map, { r: 40, c: 40 })).toBeNull();
    expect(isFloor(map, { r: -11, c: 0 })).toBe(false);
  });

  it('ordre d’affichage : profondeur r + c croissante', () => {
    const depths = map.cells.map((c) => c.r + c.c);
    expect(depths).toEqual([...depths].sort((a, b) => a - b));
  });
});

describe('lecture stricte', () => {
  const base = { schemaVersion: 1, validated: true, tiles: { '0,0': 1 } };
  it('accepte le minimum', () => expect(parseArenaMap(base).ok).toBe(true));
  it.each([
    ['pas un objet', null],
    ['version inconnue', { ...base, schemaVersion: 2 }],
    ['validated manquant', { schemaVersion: 1, tiles: base.tiles }],
    ['tiles manquant', { schemaVersion: 1, validated: true }],
    ['aucune case', { ...base, tiles: {} }],
    ['clé invalide', { ...base, tiles: { 'a,b': 1 } }],
    ['code inconnu', { ...base, tiles: { '0,0': 2 } }],
  ])('refuse : %s', (_, data) => expect(parseArenaMap(data).ok).toBe(false));
});

it('damier : même règle que Pifus', () => {
  expect(isDarkTile({ r: 0, c: 0 })).toBe(false);
  expect(isDarkTile({ r: 0, c: 1 })).toBe(true);
  expect(isDarkTile({ r: -1, c: 0 })).toBe(true);
  expect(isDarkTile({ r: -1, c: -3 })).toBe(false);
});
