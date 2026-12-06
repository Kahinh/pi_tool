# Détection des ronds d'équipe — mesures sur captures réelles

Mêmes captures que pour le calage ([calage.md](calage.md)) : Dofus 3, 2556 × 1179 px, fournies par
l'utilisateur le 2026-12-06, **hors du dépôt** (invariant 9). Règle donnée par l'utilisateur : rond
**bleu = allié**, rond **rouge orangé = ennemi**.

## Méthode (`src/features/detection/rings.ts`)

Pour chaque case de sol, une fois la grille calée : échantillonnage de l'anneau peint au sol autour de
l'entité (rayons 0,30 / 0,38 / 0,46 de la largeur de case, 32 angles), classement HSV de chaque pixel,
part de l'anneau couverte par chaque équipe. Seuil : 30 % de l'anneau. Un rond déborde sur les cases
voisines : une case voisine de même équipe dont la part est inférieure à 0,6 × la plus forte est un
débordement, écarté.

## Couleurs retenues

| Élément | Observation | Classement |
|---|---|---|
| Rond allié | bleu saturé | allié : h 195–235, s ≥ 0,45, 0,3 ≤ v ≤ 0,9 |
| Rond ennemi | rouge orangé très saturé | ennemi : h 8–30, s ≥ 0,8, v ≥ 0,5 |
| Sol de l'arène | h ≈ 19, s 0,60–0,70 | rien (saturation trop faible) |
| Disque bleu à croix (glyphe) | bleu très clair | rien (v > 0,9) |

Le sol a la **même teinte** que les ronds ennemis : seule la saturation les sépare.

## Résultats

| Capture | Alliés trouvés | Ennemis trouvés | Manqués |
|---|---|---|---|
| 1 | 7 / 11 | 7 / 8 | alliés 10, 12, 14, 16 (derrière le bloc central) ; ennemi 5 (son tour) |
| 2 | les visibles | les visibles | alliés cachés derrière le bloc central |
| 3 | 8 | 1 | l'allié sous la case de sélection |

Avec un rapport de voisinage de 0,75, l'allié 1 de la capture 3 était pris pour un débordement : 0,6
le garde, sans faux doublon sur les autres captures.

Capture 1, vérité donnée par l'utilisateur (numéros de la frise) : alliés 1, 2, 3, 4, 6, 8, 10, 12, 14,
16, 18 ; ennemis 5, 7, 9, 11, 13, 15, 17, 19. Les 14 entités détectées sont toutes dans la bonne équipe,
aucune fausse détection.

### Essai écarté : compenser l'occultation par les blocs

Ne compter que la partie de l'anneau que le bloc devant la case ne cache pas (bloc central modélisé
avec une hauteur de w/4, mesurée à l'œil sur la capture 1). Parts obtenues pour les quatre alliés
cachés de la capture 1 : 39 %, 27 %, 20 % en bleu, et **27 % en rouge orangé** pour l'allié 14 (un
renard orange : son propre corps couvre la partie visible). Un seuil assez bas pour les retrouver
créerait un faux ennemi, donc une fausse case à viser : essai non retenu. Hauteur des autres blocs
inconnue.

## Calage de session réutilisé

Le calage de la session est réutilisé s'il garde au moins la moitié de son score d'origine
(`REUSE_RATIO`) : captures du Comte 2,32–2,50 pour un calage à 2,5 ; salle de Klime 0,53 → nouveau
calage, refusé (« Arène introuvable »).

## Limites connues

- Entité dont c'est le tour, ou sous la case survolée / sélectionnée : parfois manquée.
- Entité cachée derrière un bloc du décor : invisible sur la capture, donc non posée.
- Mesures faites sur une seule installation et une seule résolution : à revoir en recette.
