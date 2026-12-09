# pi_tool

Petite fenêtre Windows **toujours au premier plan** pour le combat du **Comte Harebourg** (Dofus) : on place son personnage et les ennemis sur la carte, on indique son % de PV, et l'outil montre pour chaque ennemi la case sur laquelle lancer le sort pour que la confusion (PI) le fasse tomber sur lui.

> Outil non officiel, non affilié à Ankama. Il n'agit jamais sur le jeu : il ne lit pas la mémoire et n'envoie ni clic ni touche. Seule exception de lecture, l'interrupteur « Auto » : tant qu'il est activé, une capture de la fenêtre Dofus par seconde, analysée sur la machine et jamais enregistrée. Sinon, tout se place à la main.

## Utilisation

- **Clic gauche** sur une case : ma position (bleu), posée au relâchement du bouton. Recliquer l'enlève ; cliquer ailleurs la déplace.
- **Clic droit** : un ennemi (rouge, numéroté 1, 2, 3…). Recliquer l'enlève ; les numéros suivants descendent d'un cran. Un clic droit sur moi ou un clic gauche sur un ennemi ne font rien (pas d'effacement par erreur).
- Survoler un ennemi ou sa case jaune entoure la paire. Un ennemi dont la case à viser n'existe pas est atténué, en pointillé.
- **% de PV** : slider ou saisie directe du nombre (molette : ±1). La déviation totale s'affiche à côté : « 90° ↻ » (horaire), « 90° ↺ » (contre-horaire), « 180° ».
- **CàC − / +** : coups reçus au corps à corps ce tour (chacun ajoute 90° contre-horaire).
- Pour chaque ennemi n, la case **jaune n** est celle où lancer le sort. « Hors carte : n » en bas si elle n'existe pas (bord, trou, obstacle) ; contour jaune pointillé si elle est occupée.
- Survol : la case survolée s’éclaire et ses coordonnées s’affichent en bas à droite (pour comparer avec Pifus).
- **Molette** sur la carte : zoom avant / arrière centré sur le curseur ; dézoomer à fond revient à la carte entière.
- **Clic gauche maintenu + glisser** : déplace la carte une fois zoomé (un clic simple place toujours ma position, au relâchement).
- **Auto activé / Auto désactivé** (en bas à gauche, en cours de développement) : interrupteur, désactivé au lancement. Activé, il capture la fenêtre Dofus une fois par seconde (une seule image en mémoire à la fois, jamais enregistrée) et met la carte à jour quand ce qu'il voit change ; en pause quand pi_tool est masqué ou sur Practice ; il se désactive seul après 5 échecs de suite (Dofus introuvable, hors combat). La première capture de la session cale tout seul la grille de l'outil sur celle du jeu (quelques secondes) ; les suivantes sont immédiates. Le joueur désigné reste le même tant qu'il est vu sur sa case ou qu'il est le seul allié à bouger. Les ronds bleus (alliés) et rouges (ennemis) sont posés sur la carte, ennemis numérotés dans l'ordre de lecture de l'écran ; un seul allié = moi, plusieurs = clic gauche sur le mien. Une entité cachée par un bloc ou par l'indicateur de tour peut manquer : la poser à la main. Dans le navigateur (développement), « Auto » demande une image à l'activation et la relit à chaque passage.
- **Reset** : vide la carte (garde les PV et le zoom).
- **Mémo** (barre de titre, onglet Combat) : rappel de la mécanique des PI d'après le schéma de Kagu — taper à gauche, à droite ou derrière soi selon ses PV, la direction survolée à la souris en jaune (schéma ou liste), et le délock du boss (T2, T4…). Fermer : ×, Échap ou « Mémo ».
- **Ctrl+Alt+H** (modifiable) : afficher / masquer la fenêtre ; elle garde sa position, sa taille et son contenu. Icône de la zone de notification : clic = afficher / masquer ; menu Afficher, Raccourci (Ctrl+Alt+H, Ctrl+Shift+H, Alt+H, F8, F9, F10), « Ne pas prendre le focus du jeu », « Mise à jour automatique au lancement », « Rechercher une mise à jour », Quitter. Ces choix sont mémorisés.
- Glisser la barre de titre pour la poser dans un coin, à côté du combat.
- **Mise à jour** : au lancement, l'outil cherche une nouvelle version sur les Releases GitHub du dépôt ; s'il en trouve une, une petite barre de progression s'affiche, puis il redémarre à jour. Sans réseau, il démarre normalement. Décocher « Mise à jour automatique au lancement » pour ne chercher qu'à la demande (menu « Rechercher une mise à jour »). C'est la seule connexion de l'outil : ni télémétrie, ni compte.

## Mode Practice

Onglet **Practice** dans la barre de titre : une situation tirée au hasard (moi en bleu, une cible en rouge, un % de PV) ; cliquer la case où lancer le sort, ou **Impossible** quand aucune case ne convient (case à viser hors carte, trou, obstacle, ou sans ligne de vue depuis moi ; environ une situation sur quatre). Juste : case verte et situation suivante. Faux : mon clic cerclé d'orange, la bonne case en jaune un instant (ou la raison de l'impossibilité). Chronomètre par situation, score, série et record (gardé sur la machine), temps moyen ; ↺ recommence la série. Les situations jouables le sont vraiment (cases existantes, lignes de vue dégagées) et s'allongent avec la série ; les PV tombent souvent pile sur les seuils. Les deux onglets gardent leur état.

## Données

- Carte et règle PI : reprises du simulateur **Pifus** d'Ioptimisation (https://pifus.ioptimisation.fr/), sources citées dans `resources/` et `docs/research/pi_rules.md`.

| PV % | Déviation |
|---|---|
| 100–90 | 90° horaire |
| 89–75 | 90° contre-horaire |
| 74–45 | 180° |
| 44–30 | 90° contre-horaire |
| 29–0 | 90° horaire |

Chaque coup reçu au corps à corps ajoute un quart de tour (contre-horaire). Ni la portée ni la ligne de vue ne sont évaluées.

## Licence

MIT ([LICENSE](LICENSE)). La carte et la règle PI viennent de Pifus (Ioptimisation), source citée dans `resources/`.

## Développement

Voir [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md) ; règles du projet : [CLAUDE.md](CLAUDE.md) ; publication : [docs/RELEASING.md](docs/RELEASING.md).
