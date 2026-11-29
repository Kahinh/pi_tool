# pi_tool

Petite fenêtre Windows **toujours au premier plan** pour le combat du **Comte Harebourg** (Dofus) : on place son personnage et les ennemis sur la carte, on indique son % de PV, et l'outil montre pour chaque ennemi la case sur laquelle lancer le sort pour que la confusion (PI) le fasse tomber sur lui.

> Outil non officiel, non affilié à Ankama. Il ne touche jamais au jeu : il ne lit ni l'écran ni la mémoire, et n'envoie ni clic ni touche. Tout se place à la main.

## Utilisation (V1-lite, en cours)

- **Ctrl+Alt+H** : afficher / masquer la fenêtre (elle garde sa position, sa taille et son contenu). Icône dans la zone de notification : clic = afficher / masquer ; menu Afficher, « Ne pas prendre le focus du jeu (expérimental) », Quitter.
- Glisser la barre de titre pour la poser dans un coin, à côté du combat.
- *À venir* : carte isométrique, zoom à la molette, clic gauche = moi (bleu), clic droit = ennemi (rouge, numéroté), slider de PV, cases à viser numérotées (jaune), Reset.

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

## Développement

Voir [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md) ; règles du projet : [CLAUDE.md](CLAUDE.md) ; publication : [docs/RELEASING.md](docs/RELEASING.md).
