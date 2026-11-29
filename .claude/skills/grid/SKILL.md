---
name: grid
description: Géométrie de la carte du Comte dans pi_tool — cases (r, c) au format Pifus, projection isométrique, picking, rotations par quarts de tour, vue (zoom à la molette). À utiliser pour tout code qui touche src/features/grid, le dessin de la carte ou le passage écran ↔ case.
---

# grid

Implémentation : `src/features/grid/` (pure, testée dans `tests/grid.test.ts`). Ne pas redériver : réutiliser.

## Conventions

- Une case = `{ r, c }` entiers, **coordonnées de Pifus** (pas d'identifiant Dofus 0–559, pas de pixels). Clé texte `"r,c"` (`cellKey`, `parseCellKey`) : le même format que `resources/maps/harebourg.json`.
- Projection : `x = (c − r)·W/2`, `y = (c + r)·H/2` (`cellCenter`, `cellDiamond` : haut, droite, bas, gauche). W = largeur d'un losange, H = W/2.
- Dans l'espace (r, c), une case est le carré unité centré sur ses coordonnées : `pointToCell` arrondit r et c séparément (inverse exact de `cellCenter`). Ne jamais tester « point dans le losange » à la main.
- `cellsBox` : rectangle englobant des losanges, pour ajuster la carte à la fenêtre.
- Rotation : `rotateDelta(dr, dc, q)` applique q fois `(dr, dc) → (−dc, dr)` (modulo 4, sans `-0`) ; `rotateAround(cell, center, q)`. C'est la convention de Pifus : q = 1 « Gauche / 90° horaire », 2 « Miroir », 3 « Droite / 90° contre-horaire ».

## Carte

`resources/maps/harebourg.json` : `tiles["r,c"]` = 1 (jouable) ou 4 (obstacle : non ciblable, bloque la ligne de vue). Case absente = hors arène **ou trou** à l'intérieur : on ne la dessine pas et on n'y place rien. Source citée (Pifus), `validated: true` (accord de l'utilisateur du 2026-11-29). Ne jamais ajouter ni retirer une case de mémoire.

## Vue

La transformation vue ↔ carte (zoom centré sur le curseur, bornes, recentrage au zoom minimal) est une fonction pure de `src/features/grid/` (issue H6 #33). Le picking passe toujours par l'inverse de la vue puis `pointToCell`.
