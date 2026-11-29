---
name: ui-da
description: Direction artistique et ergonomie compacte de pi_tool — petite fenêtre épinglée, carte iso lisible en petit, couleurs joueur / ennemi / cible, barre de titre, slider, légende. À utiliser pour tout changement visuel dans src/components, src/app ou src/styles.
---

# ui-da

Référence des valeurs : `src/styles/tokens.css`. Ce skill donne les règles d'usage.

## Cadre

- Fenêtre ~400 × 340 à l'ouverture, minimum 280 × 220 (`tauri.conf.json`). Elle se pose dans un coin de l'écran, à côté du combat : **la carte prend toute la place**, les contrôles tiennent sur une ligne au-dessus (slider, compteur CàC, Reset).
- Lisible à 100 % et 150 % de mise à l'échelle Windows. Rien sous 10 px.
- Fond sombre neutre (ne pas concurrencer le jeu), aucun dégradé décoratif.

## Couleurs de la carte (tokens `--pt-*`)

- Case jouable `--pt-tile` / `--pt-tile-alt` (damier léger, comme le jeu), arête `--pt-tile-edge`.
- Obstacle : `--pt-obstacle` avec un dessus `--pt-obstacle-top` légèrement surélevé (effet 3D).
- Survol : contour `--pt-hover` + léger voile, jamais une couleur pleine (ne pas masquer une case occupée).
- **Joueur** bleu `--pt-player`, **ennemi** rouge `--pt-enemy` + numéro blanc, **case à viser** jaune `--pt-target` + numéro foncé `--pt-number-on-target`. Ces trois couleurs ne servent à rien d'autre.
- **Ordre de dessin (profondeur)** : sol plat → cases colorées (cible, ennemis, joueur, survol) → obstacles en relief (ils cachent ce qui est derrière eux, comme en jeu) → numéros (liseré de la couleur de la case, toujours lisibles). Ne jamais dessiner une case colorée après les obstacles.
- Numéros : gras, taille liée à la taille d'une case mais jamais sous 10 px ; toujours lisibles au zoom minimal.

## Règles

- Ne jamais écrire une couleur en dur dans un composant ni dans `app.css` : token d'abord.
- Un token sans usage se supprime.
- Pas d'emoji, pas de texte décoratif ; libellés courts en français.
- Clic droit : jamais de menu contextuel du navigateur sur la carte.

## Contrôle

Selon « Validation de l'interface » de `CLAUDE.md` (navigateur, `#root` fixé à 400 × 340).
