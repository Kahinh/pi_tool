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
