# Calage automatique de la grille — mesures sur captures réelles

Captures de Dofus 3 (client 3.7.12.12), fournies par l'utilisateur le 2026-12-06 dans la session de
développement. Elles ne sont **pas** dans le dépôt (invariant 9) : seules les mesures sont notées ici.
Chaque capture fait 2556 × 1179 px : la fenêtre Dofus, bandes noires comprises.

## Orientation de la carte

Sur la salle du Comte (« Donjon du Comte - Grande aiguille », [-59, -89]), la carte de l'outil
(`resources/maps/harebourg.json`, format Pifus) se superpose **sans rotation ni miroir** à la grille du jeu.
Contrôle fait à la main avec trois blocs repères (centre, haut gauche, droite), puis confirmé par le
calage automatique : obstacles sous les blocs du jeu, trous exclus, bord de l'arène suivi case par case.

## Résultats de `autoFit` (abords = cases voisines du bord, `near = 1`)

| Capture | Salle | Calage trouvé (x, y, w) | Score | 2ᵉ calage distinct | Temps (navigateur) |
|---|---|---|---|---|---|
| 1 | Grande aiguille (Comte) | 1070, 730, 93,5 | 2,50 | 0,69 | 550 ms |
| 2 | Grande aiguille (Comte) | 1071, 730, 93,9 | 2,43 | 0,70 | 480 ms |
| 3 | Grande aiguille (Comte) | 1069, 729, 93,9 | 2,38 | 0,73 | 560 ms |
| 4 | Balcon de Klime (autre salle) | refusé (`null`) | — | — | 460 ms |

- Rapport h / w = 0,5 confirmé (losanges de 93,5 × 46,8 px environ).
- Les trois captures du Comte donnent le même calage à ±2 px près, alors que la scène change (entités,
  effets de sorts, chiffres de dégâts).
- Calage fait à la main pour la capture 1 : (1065, 731, 96) ; meilleur score local : (1071, 731, 94).

## Ce qui a été corrigé grâce à ces captures

Avec des abords allant jusqu'à **deux** cases du bord, ils mêlaient la neige, le rebord marron et le
ciel. Leur couleur variait trop : le vrai calage obtenait 0,62, contre 0,88 pour une grille deux fois
trop grande. Avec les **seules cases voisines du bord**, essentiellement la bande de neige claire qui
entoure l'arène (et ses trous), le vrai calage obtient environ 2,4. Le meilleur calage différent
reste sous 0,75.

## Seuils (`MIN_SCORE` = 0,35, `MIN_MARGIN` = 1,3)

Ils sont largement respectés sur les trois captures du Comte : score 2,4 et écart d'un facteur 3,4.
La salle de Klime est refusée. Ce sont 3 captures d'une même résolution, prises sur la même
installation de jeu : à revoir avec d'autres tailles de fenêtre, la mise à l'échelle Windows et
d'autres qualités graphiques.

## Affinage sur le damier (audit du 2026-12-06)

Le bord de l'arène place la grille à quelques pixels près (±2,5 px selon la capture), assez pour
faire basculer une détection de rond. Étape finale ajoutée (`src/features/calibration/tiles.ts`) : les
cases jouables alternent claire / sombre selon la parité de (r, c), dans le jeu comme dans la carte
Pifus ; on maximise la séparation des luminosités entre les deux familles, dans une fenêtre d'un
huitième de case et de 3 % en taille. Points lus : suite de Halton sur toute la case, différente
d'une case à l'autre (des points fixes au cœur des cases laissaient la mesure plate sur ±0,2 case).

| Capture | Avant (x, y, w) | Après (x, y, w) |
|---|---|---|
| 1 | 1070,3, 730,1, 93,5 | 1066,4, 731,6, 94,4 |
| 2 | 1071,0, 729,7, 93,9 | 1067,6, 731,8, 94,4 |
| 3 | 1068,6, 729,5, 93,9 | 1067,8, 731,5, 94,4 |

Contrôle visuel : la grille affinée suit les joints des dalles ; l'ancienne était décalée vers le
haut. Les trois captures donnent la même taille de case (94,4 px).

## Coût (navigateur, capture 2556 × 1179)

| Étape | Avant l'audit | Après |
|---|---|---|
| Calage (premier appui, dans un Worker) | 410 ms | 250 ms |
| Vérification du calage de session (appuis suivants) | 17 ms | 1–2 ms |
| Détection des ronds | 3 ms | 3–6 ms |

La recherche grossière précalcule, pour chaque taille de grille, les décalages entiers des points ;
la vérification ne calcule que les quelques milliers de blocs réduits que lisent ses points.

## Observations utiles pour la détection des ronds

- Sous chaque entité, un anneau au sol, centré sur la case : **bleu** pour l'équipe du joueur,
  **rouge orangé** pour les ennemis.
- Le jeu affiche aussi un numéro (ordre de la timeline) à côté de chaque entité. Il n'est pas lu.
- Certaines cases portent des glyphes ou des pièges (disques bleu clair) qui ne sont pas des entités.
