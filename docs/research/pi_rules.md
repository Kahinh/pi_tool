# Règles du PI — recherche (#27)

Statut : **non validé en jeu**. `data/pi_rules.json` reste `validated: false` tant que chaque tranche n'est pas confirmée par une observation dans `pi_observations.csv`.

## Source principale : Pifus (simulateur Harebourg d'Ioptimisation)
https://pifus.ioptimisation.fr/ — code lu le 2026-11-29 (`js/simulator.js?v=36`, `getDeflectedTarget`, `js/langue.js?v=9`).

Guide Pifus : « Vos personnages subissent une confusion (Pi) à chaque début de tour. Lorsque vous lancez un sort, il est redirigé (90°, 180° ou 270°). » « Les invocations contrôlées ne subissent pas la confusion. »

| PV % | Nom Pifus | Libellé Pifus | Case à viser (dr, dc) = cible − joueur → |
|---|---|---|---|
| 100–90 | Gauche | 90° horaire | (−dc, dr) |
| 89–75 | Droite | 90° contre-horaire | (dc, −dr) |
| 74–45 | Miroir | 180° | (−dr, −dc) |
| 44–30 | Droite | 90° contre-horaire | (dc, −dr) |
| 29–0 | Gauche | 90° horaire | (−dc, dr) |

- Coordonnées Pifus (r, c), écran : x = (c − r)·W/2, y = (c + r)·H/2. Le résultat est la **case à cliquer** pour toucher la cible (affichée par Pifus, « téléfrag dans un mur » si elle n'existe pas).
- **Corps à corps** : « Frapper une cible au corps à corps décale sa propre confusion de 90° dans le sens contre-horaire par ligne de dommage subie (max 10). » Code : chaque coup applique en plus (dr, dc) → (−dc, dr).
- Bornes entières (90 = tranche haute, 89 = suivante…). Arrondi du % affiché en jeu : non documenté.

## Questions ouvertes
- Confirmer chaque tranche et les valeurs pile sur les seuils (90/89, 75/74, 45/44, 30/29) dans Dofus Unity.
- Le compteur de corps à corps : remis à zéro quand ? (Pifus le remet à zéro quand on déplace joueur ou cible.)

## Protocole
Pour chaque test en combat : une ligne dans `pi_observations.csv` (cellule joueur, PV %, cellule cliquée, cellule d'impact).
