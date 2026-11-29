---
name: pi-rules
description: Règle de la confusion (PI) du Comte Harebourg dans pi_tool — tranches de PV, quarts de tour, coups au corps à corps, calcul de la case à viser, statut validated. À utiliser pour resources/pi_rules.json, src/features/pi, ou toute question « où viser ».
---

# pi-rules

## Source et statut

- Données : `resources/pi_rules.json` (`validated: true`, source Pifus citée, validée par l'utilisateur le 2026-11-29). Recherche et citations : `docs/research/pi_rules.md`.
- Si `validated` passe à `false` ou si le fichier est illisible : **aucune case à viser** n'est affichée, message « règle PI non validée ». Jamais de valeur devinée ni de repli « par défaut ».
- Ne jamais modifier une tranche de mémoire ou d'après un forum : seulement d'après une source citée ou une observation en jeu (issue décrivant la position, la cible, le % de PV et la case d'impact), avec l'accord de l'utilisateur.

## Règle

- Tranches de PV en % entiers, bornes incluses : 100–90 → q = 1 ; 89–75 → q = 3 ; 74–45 → q = 2 ; 44–30 → q = 3 ; 29–0 → q = 1.
- Coups reçus au corps à corps (0 à 10) : + 1 quart de tour chacun (`melee.quarterTurnsPerHit`).
- **Case à viser** pour toucher l'ennemi E depuis le joueur P : `rotateAround(E, P, q + coups)` (skill `grid`). C'est la formule de Pifus (`getDeflectedTarget`), qui renvoie directement la case à cliquer.
- Cas à signaler sans case trompeuse : cible hors arène, dans un trou ou sur un obstacle (« hors carte ») ; cible sur une case occupée (contour pointillé) ; ennemi sur la case du joueur impossible (le placement l'empêche).
- **Ni portée ni ligne de vue** ne sont évaluées : le dire dans la légende.

## Tests

Chaque tranche et ses deux bornes (90/89, 75/74, 45/44, 30/29, 0, 100), une valeur hors 0–100 refusée, les coups au CàC (modulo 4), et un exemple numérique recopié de Pifus.
