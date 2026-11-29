// Carte d'une arène (resources/maps/*.json) : cases jouables et obstacles, statut de validation.
// Lecture stricte : un fichier mal formé est refusé (erreur lisible), jamais complété.
import { cellKey, parseCellKey, type Cell, type CellKey } from '../grid';

export type TileKind = 'floor' | 'obstacle';

export interface ArenaMap {
  readonly name: string;
  readonly validated: boolean;
  readonly source: string;
  /** Cases de l'arène, triées par profondeur d'affichage (r + c croissant, puis c). */
  readonly cells: readonly Cell[];
  readonly kinds: ReadonlyMap<CellKey, TileKind>;
}

const KIND_OF_CODE: Record<number, TileKind> = { 1: 'floor', 4: 'obstacle' };

export type MapResult = { ok: true; map: ArenaMap } | { ok: false; error: string };

export function parseArenaMap(data: unknown): MapResult {
  if (typeof data !== 'object' || data === null) return { ok: false, error: 'Carte : objet JSON attendu.' };
  const d = data as Record<string, unknown>;
  if (d.schemaVersion !== 1) return { ok: false, error: `Carte : schemaVersion ${String(d.schemaVersion)} inconnue.` };
  if (typeof d.validated !== 'boolean') return { ok: false, error: 'Carte : champ « validated » manquant.' };
  if (typeof d.tiles !== 'object' || d.tiles === null) return { ok: false, error: 'Carte : champ « tiles » manquant.' };
  const kinds = new Map<CellKey, TileKind>();
  const cells: Cell[] = [];
  for (const [key, code] of Object.entries(d.tiles as Record<string, unknown>)) {
    const cell = parseCellKey(key);
    const kind = typeof code === 'number' ? KIND_OF_CODE[code] : undefined;
    if (!cell || !kind) return { ok: false, error: `Carte : case « ${key} » invalide (${String(code)}).` };
    kinds.set(cellKey(cell), kind);
    cells.push(cell);
  }
  if (cells.length === 0) return { ok: false, error: 'Carte : aucune case.' };
  cells.sort((a, b) => a.r + a.c - (b.r + b.c) || a.c - b.c);
  return {
    ok: true,
    map: {
      name: typeof d.name === 'string' ? d.name : '',
      validated: d.validated,
      source: typeof d.source === 'string' ? d.source : '',
      cells,
      kinds,
    },
  };
}

/** Type de la case, ou `null` si elle n'est pas dans l'arène (hors carte ou trou). */
export const tileKind = (map: ArenaMap, cell: Cell): TileKind | null => map.kinds.get(cellKey(cell)) ?? null;

/** Vrai si un personnage peut s'y trouver et si un sort peut la viser. */
export const isFloor = (map: ArenaMap, cell: Cell): boolean => tileKind(map, cell) === 'floor';

/** Damier du jeu (même règle que Pifus). */
export const isDarkTile = (cell: Cell): boolean => Math.abs(cell.r % 2) !== Math.abs(cell.c % 2);
