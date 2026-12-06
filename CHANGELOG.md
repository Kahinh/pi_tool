# Journal des versions

Les numéros entre parenthèses renvoient aux issues du dépôt.

## Non publié

- Mémo : la branche en jaune (gauche, droite, derrière) suit le survol de la souris, sur le schéma ou dans la liste, au lieu des PV.
- Détection (en cours, branche `feature/detection`) : placement à trois listes (joueur, alliés, ennemis) ; un clic gauche sur un allié en fait le joueur ; une case à viser sur un allié est signalée occupée ; invite « Clique sur ton personnage » tant que le joueur n'est pas désigné ; un seul allié détecté est directement le joueur.
- Identification automatique (en cours, `feature/detection`) : bouton « Auto » en bas ; capture ponctuelle de la fenêtre Dofus (Windows) ; le premier appui de la session cale seul la grille de l'outil sur celle du jeu, les suivants la réutilisent. Calage vérifié sur des captures réelles de la salle du Comte (docs/research/calage.md). Détection des ronds bleus (alliés) et rouges (ennemis) sur la grille calée, qui remplace le placement en cours (docs/research/detection.md) ; le calage de session n'est réutilisé que s'il colle encore à la capture.
- Identification automatique, audit : calage précisé sur le damier du sol (grille sur les joints des dalles), premier appui deux fois plus rapide, appuis suivants dix fois plus rapides à l'analyse ; couleurs des ronds resserrées (plus de faux ennemi sur le sol dans l'ombre ni de faux allié sur le disque bleu à croix) ; deux entités voisines de la même équipe toutes deux gardées ; capture Windows sans seconde copie de l'image.
- Bascule sur Tauri 2 + React/TypeScript (#30) : fenêtre toujours au premier plan, raccourci Ctrl+Alt+H, zone de notification. L'ancienne version Python (overlay, vision, OCR) est abandonnée.
- Carte du Comte et règle PI reprises de Pifus, validées (#20, #27).
- Carte isométrique du Comte avec survol (#25), zoom à la molette centré sur le curseur (#33).
- Placement : clic gauche = moi, clic droit = ennemis numérotés, Reset (#26).
- Slider de PV, déviation affichée, compteur de coups au corps à corps (#27).
- Cases à viser numérotées, « hors carte » et cases occupées signalés (#28).
- Raccourci modifiable et option « Ne pas prendre le focus du jeu », mémorisés (#24).
- Coordonnées de la case survolée (#25), saisie directe des PV et déviation totale compacte (#27).
- Mode Practice : situations jouables au hasard, chronomètre, score, série et record (#34).
- Interface servie par Preact : page 10 fois plus légère.
- Mise à jour automatique au lancement depuis les Releases GitHub (signée), désactivable ; « Rechercher une mise à jour » dans le menu de notification (#32).
- Bouton « Mémo » : rappel de la mécanique des PI (gauche / droite / derrière selon les PV), direction du moment surlignée (#38).
- Clic gauche maintenu : déplacer la carte une fois zoomé (#40). Couches de la carte mémoïsées : le survol et le déplacement ne redessinent plus les cases placées ni les numéros.
