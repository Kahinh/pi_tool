# Recette sous Windows

Contrôles manuels sur l'application **installée** (Windows réel, Dofus ouvert). Les tests et la CI prouvent que le code compile et que la logique est juste, pas ce que voit l'utilisateur. Un échec devient une issue.

## Fenêtre (H1 #24)

- [ ] Installation sans droits administrateur ; avertissement SmartScreen noté.
- [ ] La fenêtre reste au-dessus de Dofus en fenêtré et en plein écran fenêtré.
- [ ] Glisser la barre de titre la déplace ; après relance, elle revient au même endroit et à la même taille.
- [ ] Ctrl+Alt+H l'affiche et la masque, y compris quand Dofus a le focus ; le contenu est conservé.
- [ ] Icône de notification : clic gauche affiche / masque ; menu Afficher, Quitter.
- [ ] Second lancement : la fenêtre existante revient au premier plan, pas de deuxième instance.
- [ ] Cliquer dans la fenêtre : Dofus perd-il le focus clavier ? (noter le résultat)
- [ ] Menu Raccourci : choisir F9, le raccourci change tout de suite et reste après relance ; un raccourci déjà pris par une autre application reste décoché, l'ancien continue de marcher.
- [ ] Menu de notification « Ne pas prendre le focus du jeu » coché (mémorisé) : un clic gauche, un clic droit et la molette dans la fenêtre agissent sur la carte, Dofus garde le focus clavier, la barre de titre déplace toujours la fenêtre. Si tout fonctionne, en faire le comportement par défaut (#24).

## Carte et cases à viser (H2–H6 #25 #26 #27 #28 #33)

- [ ] La forme de la carte et son orientation correspondent au jeu (rocher central, piliers, trous, bords).
- [ ] Clic gauche / clic droit dans la fenêtre installée : aucun menu contextuel, placement sur la bonne case.
- [ ] En combat, pour 3 ou 4 positions et chaque tranche de PV (dont 90/89, 75/74, 45/44, 30/29), le sort lancé sur la case jaune touche l'ennemi du même numéro.
- [ ] Avec un coup reçu au corps à corps (CàC + 1), même vérification.
- [ ] Molette : zoom fluide, case sous la souris fixe, numéros lisibles ; à 150 % de mise à l'échelle Windows aussi.

## Practice (#34)

- [ ] Onglet Practice : une situation s'affiche, le chronomètre tourne ; une bonne réponse passe à la suivante, une mauvaise révèle la bonne case.
- [ ] Le record de série reste après relance de l'application.
- [ ] Revenir sur Combat : les cases placées et le zoom sont toujours là.

## Repos et focus (revue d'optimisation)

- [ ] Gestionnaire des tâches, processus `msedgewebview2` : CPU ~0 fenêtre affichée sans y toucher ; masquée (raccourci et bouton Masquer), CPU et rendu ~0, y compris pendant une question Practice.
- [ ] Quitter depuis la zone de notification fenêtre masquée, relancer : la fenêtre apparaît, à sa place, sans saut.
- [ ] « Ne pas prendre le focus » coché, relancer pendant que Dofus a le focus : le jeu garde le clavier.
- [ ] Double-clic sur l'icône de notification : la fenêtre reste affichée.
- [ ] Ctrl+Alt+H pris par une autre application, lancer pi_tool : l'infobulle indique « raccourci indisponible ».
- [ ] Masquer pendant une question Practice, attendre, réafficher : le chronomètre est cohérent.

## Mise à jour automatique (#32)

- [ ] Installer `v0.2.0` (première version avec updater) à la main par-dessus `v0.1.0` : réglages et position conservés.
- [ ] Publier `v0.2.1` : au lancement, la `v0.2.0` affiche une barre de progression, s'installe et redémarre en `v0.2.1`, à la même place ; le menu dit « À jour (v0.2.1) » après « Rechercher une mise à jour ».
- [ ] Hors ligne (Wi-Fi coupé) : démarrage normal, sans message ni attente ; « Rechercher une mise à jour » affiche « Recherche impossible ».
- [ ] « Mise à jour automatique au lancement » décoché (mémorisé) : aucune recherche au lancement ; la recherche manuelle installe.
- [ ] Réseau coupé pendant le téléchargement au lancement : l'entrée « Rechercher une mise à jour » et l'infobulle reviennent à la normale.
- [ ] Une mise à jour trouvée au lancement s'installe sans confirmation : noter si cela gêne (pions déjà placés perdus).
- [ ] Pendant l'installation, l'infobulle de l'icône indique « Mise à jour vers vX.Y.Z… ».

## Mémo (#38) et déplacement de la carte (#40)

- [ ] Fenêtre devant Dofus, « Ne pas prendre le focus » coché : « Mémo » s'ouvre au clic, × le ferme (Échap n'agit que si la fenêtre a le clavier).
- [ ] Zoomé, clic gauche maintenu + glisser : la carte suit la souris sans saccade ; relâcher hors de la fenêtre ne place rien et ne bloque pas le glisser suivant.
- [ ] Clic gauche simple (souris réelle, petit tremblement) : la position est bien posée.

## Habillage façon menus Dofus

- [ ] Application installée, hors ligne : la police Nunito s'affiche (titre « pi_tool » arrondi et cerné, boutons en majuscules), pas de repli sur Segoe UI.
- [ ] Fenêtre devant Dofus, à 100 % et 150 % de mise à l'échelle Windows : texte du bouton doré « Reset » lisible ; repères des tranches alignés sur le curseur du slider de PV.
- [ ] Mémo ouvert à la taille minimale (280 × 220) : le menu défile à la molette jusqu'au pied (« Délock du boss »).

## Identification automatique (branche `feature/detection`)

Code de capture `cfg(windows)` : jamais exécuté avant cette recette (vérifié seulement par compilation pour la cible Windows). La capture copie les pixels de l'écran là où se trouve la fenêtre Dofus (aucun message envoyé au jeu) ; la fenêtre pi_tool est exclue des captures.

- [ ] Dofus ouvert en fenêtré, combat contre le Comte : bouton « Auto » (barre du bas) → « Grille calée (L×H) ». Noter le temps du premier appui (calage) et des suivants (quasi instantanés attendus). pi_tool reste réactive pendant le calage.
- [ ] pi_tool posée par-dessus le jeu : n'empêche pas le calage (exclusion des captures, Windows 10 2004+). Une capture Win+Maj+S ne montre pas pi_tool (effet de bord attendu, à noter).
- [ ] Une autre fenêtre (navigateur, Discord) devant une partie de Dofus : calage raté ou refusé (attendu, la capture lit l'écran).
- [ ] Plein écran fenêtré : même résultat. Dofus réduit : « Fenêtre Dofus introuvable ». Capture noire : message « Capture noire ».
- [ ] « Auto » en ville ou hors combat : « Arène introuvable », jamais « Grille calée ».
- [ ] Deux comptes Dofus ouverts : c'est la fenêtre de jeu utilisée en dernier qui est capturée. Lanceur Ankama ouvert : ignoré.
- [ ] Dofus lancé en administrateur : noter le comportement.
- [ ] Redimensionner la fenêtre Dofus puis « Auto » : nouveau calage (taille différente dans le message).
- [ ] Quitter puis relancer pi_tool : le premier « Auto » refait le calage (rien n'est gardé sur disque).
- [ ] Mise à l'échelle Windows 125 % / 150 % : calage toujours trouvé.
- [ ] Ronds détectés : chaque rond bleu devient un allié, chaque rond rouge un ennemi numéroté ; noter les manqués (entité active, sélectionnée, derrière un bloc). Un seul allié : cases à viser affichées tout de suite.
- [ ] Plusieurs alliés : « Clique sur ton personnage », aucune case à viser avant le clic gauche sur l'un d'eux.
- [ ] Changer de salle sans relancer pi_tool, puis « Auto » : nouveau calage (ou « Arène introuvable »), jamais l'ancien.
- [ ] Interrupteur « Auto » : « Auto désactivé » au lancement ; un clic → « Auto activé », la carte suit les déplacements en combat (environ une mise à jour par seconde). Un clic → désactivé, plus aucune capture.
- [ ] « Auto » activé pendant 10 minutes : mémoire de pi_tool (Gestionnaire des tâches) stable, sans hausse continue ; processeur bas. Noter les chiffres.
- [ ] « Auto » activé, pi_tool masqué (raccourci) : plus de capture (processeur au repos) ; réaffiché : reprise immédiate. Onglet Practice : pause, retour sur Combat : reprise.
- [ ] « Auto » activé hors combat ou Dofus fermé : désactivé seul après environ 5 s, message « … Auto désactivé. ».
- [ ] Plusieurs alliés, joueur désigné au clic : il le reste quand seul lui se déplace ; si deux alliés bougent en même temps, « Clique sur ton personnage » revient.
- [ ] Ennemi ajouté à la main (clic droit) avec « Auto » activé : gardé tant que la détection ne change pas, remplacé ensuite (noter si gênant).
- [ ] Calage juste : à vérifier avec le mode debug (quadrillage superposé au jeu), à venir.
