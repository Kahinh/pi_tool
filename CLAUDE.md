# CLAUDE.md — pi_tool

Petite application Windows (Tauri 2 + Rust + TypeScript/Vite ; composants **Preact** natifs (hooks `preact/hooks`, `memo` local `src/lib/memo.ts`, pas de preact/compat)), **toujours au premier plan**, pour le combat du Comte Harebourg (Dofus) : l'utilisateur place à la main son personnage et les ennemis sur la carte isométrique, règle son % de PV, et l'outil affiche, pour chaque ennemi numéroté, la case où lancer le sort pour que la confusion (PI) le fasse tomber sur lui. Dépôt **public**. Aucune interaction avec le jeu.

Référence : les **invariants** ci-dessous, puis les skills (`.claude/skills/`), les issues GitHub (roadmap) et le [README](README.md) (comportement visible). En cas de doute, les invariants priment. L'ancienne version Python/Qt (overlay, vision, OCR) est abandonnée : elle reste dans l'historique (commit `1fb09ab`).

## Roadmap (issues GitHub)

- **V0** #29 : socle Tauri (#30), harness Claude (#31), CI Windows + `.exe` et mise à jour automatique (#32).
- **V1-lite** #23 : fenêtre épinglée + raccourci (#24), carte iso + survol (#25), zoom molette (#33), placement clic gauche / droit + Reset (#26), slider PV → déviation (#27), cases à viser numérotées (#28).
- Mode Practice (#34).
- Détection des entités par capture de la fenêtre Dofus (branche d'intégration `feature/detection`) : calage de la grille à la première détection, alliés et ennemis posés, joueur désigné au clic (automatique s'il est seul), raccourci de capture ; ensuite overlay sur le jeu.

## Commandes

`npm run help` affiche le menu complet. **Utiliser les cibles du menu** plutôt que de reconstruire une commande.

| Moment | Cible |
|---|---|
| Avant de commencer | `npm run context -- <mots>` |
| Pendant le travail | `npm run check` (typecheck + lint + tests) |
| Un seul test | `npm test -- tests/<fichier>.test.ts` |
| Avant de rendre la main | `npm run check:full` (ajoute le build de la page) |
| Rust | dans `src-tauri/` : `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test` |
| Après un push | `npm run ci:watch` |

Le Rust compile sous Linux après installation des bibliothèques GTK ([docs/CONTRIBUTING.md](docs/CONTRIBUTING.md)) ; version épinglée par `src-tauri/rust-toolchain.toml`. Le code `cfg(windows)` n'est vérifié que par la CI : le dire explicitement dans tout rapport.

## Architecture

```
src/features/grid/     # PUR : cases (r, c) au format Pifus, projection iso et inverse (picking), rotations par quarts de tour ; vue / zoom (H6)
src/features/map/      # PUR : lecture et validation de resources/maps/harebourg.json (H2)
src/features/placement/# PUR : joueur / alliés / ennemis numérotés, clic gauche / droit, Reset (H3), placement issu d'une détection
src/features/pi/       # PUR : tranches de PV, cases à viser (H4, H5)
src/features/calibration/ # PUR : calage de la grille sur une capture du jeu (projection case ↔ pixel, calage automatique)
src/features/practice/ # PUR : situations jouables au hasard (graine), ligne de vue façon Pifus, score / série (#34)
src/components/        # React : rendu et interactions uniquement (TitleBar + onglets, MapView, Controls, Practice)
src/app/               # App : état et composition
src/lib/tauri/         # pont système (fenêtre, capture de la fenêtre Dofus) avec repli navigateur ; env.ts (IS_TAURI)
src/styles/            # tokens.css (seule source des couleurs), app.css
src-tauri/src/         # Rust : lib.rs (plugins, raccourci global, cycle de vie), main_window.rs (afficher / masquer, WebView au repos une fois masquée, focus, commande hide_main), tray.rs (zone de notification), settings.rs (raccourci, focus, mise à jour auto mémorisés), updater.rs (mise à jour depuis les Releases), capture.rs (capture de la fenêtre Dofus pendant « Auto », commande capture_game)
src-tauri/capabilities/default.json  # permissions de la fenêtre, liste explicite
resources/maps/harebourg.json  # carte du Comte (source Pifus citée, validated)
resources/pi_rules.json        # règle PI (source Pifus citée, validated)
docs/research/         # sources et observations (règle PI)
scripts/               # help, context, version, make-latest-json, ci-watch, dev-stop, make-icon
tests/                 # Vitest (logique pure)
```

## Où commencer

| Tâche | Lire en premier | Skill |
|---|---|---|
| Une issue V0 / V1-lite | l'issue GitHub, puis les fichiers ci-dessous | `feature-delivery` |
| Cases, projection, picking, zoom | `src/features/grid/`, `tests/grid.test.ts` | `grid` |
| Règle PI, cases à viser | `resources/pi_rules.json`, `src/features/pi/`, `docs/research/pi_rules.md` | `pi-rules` |
| Visuel (carte, barre, slider, légende) | `src/styles/tokens.css`, `src/styles/app.css`, `src/components/` | `ui-da` |
| Fenêtre, raccourci, notification | `src-tauri/src/`, `src-tauri/tauri.conf.json` | agent `tauri-rust` |
| CI, version, installateur | `.github/workflows/windows.yml`, `scripts/version.mjs`, `docs/RELEASING.md` | `ci-release-windows` |
| Bug signalé | reproduire par un test avant de corriger | `bugfix-root-cause` |

## Ne pas toucher sans demander

- `identifier` dans `tauri.conf.json` (les installations et la position mémorisée en dépendent).
- Les données livrées `resources/` : seulement d'après une source citée ou une observation en jeu.
- Les secrets GitHub, la clé de signature de mise à jour (`plugins.updater.pubkey` ne change jamais : sinon les versions installées ne se mettent plus à jour).
- Un tag déjà publié, une Release publiée ; l'historique Git (réécriture, force-push).
- Dans le doute sur la portée d'un changement : s'arrêter et demander.

## Validation de l'interface

Les tests ne voient ni un chevauchement, ni un texte illisible. Tout changement visuel se contrôle dans le navigateur (`npm run dev`, puis `npm run dev:stop`) :

1. **Le texte d'abord** : état du DOM, `getComputedStyle`, `elementsFromPoint`, console sans erreur. Une capture ne vient qu'ensuite.
2. **Taille** : fixer `#root` à 400 × 340 (taille d'ouverture) et vérifier aussi 280 × 220 (minimum).
3. **Question précise** par capture (« le numéro 3 est-il lisible au zoom minimal ? »), jamais « est-ce joli ? ».
4. **Deux tentatives de correction au maximum** à partir de captures ; au-delà, s'arrêter et montrer le résultat.
5. Ce qui n'est visible que sur l'application installée (fenêtre devant Dofus, raccourci global, focus) est listé comme **non vérifié** et ajouté à [docs/recette.md](docs/recette.md).

## Invariants (ne jamais enfreindre)

1. **Aucune action sur le jeu** (CGU Ankama) : pas de lecture de mémoire, pas de sniffing, pas d'injection, aucun clic ni aucune touche envoyés, aucune automatisation. Le raccourci global est observé, jamais envoyé. **Seule lecture admise** (décision de l'utilisateur, décembre 2026, branche `feature/detection`) : une **capture de la fenêtre Dofus**, seulement pendant que l'utilisateur a **activé « Auto »** (interrupteur ; décision de l'utilisateur, décembre 2026) : une capture par passage, la suivante 1 s après la fin de la précédente (jamais deux en même temps), en pause quand la fenêtre pi_tool est masquée ou hors de l'onglet Combat, « Auto » se désactive seul après 5 passages ratés de suite ; copie des pixels de l'écran à l'emplacement de la fenêtre, aucun message envoyé au jeu, fenêtre pi_tool exclue des captures, analysée en local pour poser alliés et ennemis ; aucune image envoyée ni conservée au-delà de son analyse, aucune autre zone de l'écran lue ; « Auto » désactivé au lancement. La **première identification d'une session cale automatiquement** la grille de l'outil sur celle du jeu (aucune action demandée à l'utilisateur) ; le calage reste **en mémoire** pour cette taille de fenêtre Dofus, jamais sur disque, et se refait à la relance ou si la taille change ; sans calage, aucune entité n'est posée. **Mode debug** (à venir) : quadrillage de l'outil affiché par-dessus le jeu pour contrôler le calage, puis **overlay** d'informations sur ce calage : fenêtre d'affichage seulement, transparente, traversée par les clics, ne prend jamais le focus, exclue des captures. Sans détection, l'utilisateur place tout à la main.
2. **Aucune donnée inventée.** Carte et règle PI viennent d'une source citée (`source`) et portent `validated`. Si un fichier est illisible ou `validated: false`, l'interface le dit et n'affiche **aucune case à viser**.
3. Grille, vue, placement, calage et règle PI = **fonctions pures testées** dans `src/features/`, sans import de Tauri ni de React (règle ESLint).
4. Une case = `{ r, c }` au format Pifus ; clé `"r,c"`. Une case absente de la carte (hors arène ou trou) ou un obstacle (`4`) ne reçoit jamais de joueur, d'ennemi ni de case à viser affichée comme valide.
5. Placement : clic gauche = joueur (un seul), clic droit = ennemi ; recliquer retire ; un clic croisé (droit sur le joueur ou un allié, gauche sur un ennemi) ne fait rien ; numéro d'ennemi = position dans la liste (retirer le 3 fait du 4 le 3, le suivant ajouté prend le dernier numéro + 1). Les alliés viennent de la détection. **Un seul allié détecté = le joueur** ; plusieurs : la détection ne choisit **jamais**, aucune case à viser tant que l'utilisateur n'a pas cliqué (gauche) sur l'un d'eux ; recliquer un autre allié change de joueur, l'ancien redevient allié. « Auto » activé : le joueur désigné le reste tant qu'il est détecté sur sa case ou qu'il est le seul allié à avoir bougé ; sinon il faut le redésigner. Ennemis détectés numérotés dans l'ordre de lecture de l'écran. Reset vide les cases (alliés compris) sans toucher au slider ni au zoom.
6. Couleurs et tailles via `tokens.css` uniquement ; bleu joueur, rouge ennemi, jaune cible réservés à cet usage.
7. Fenêtre : toujours au premier plan, masquée jamais détruite (l'état reste en mémoire), fermer = quitter. Permissions Tauri minimales (`capabilities/default.json`), pas de plugin shell, http, opener.
8. **Réseau : seulement la mise à jour** (#32), côté Rust (`updater.rs`), depuis les Releases GitHub du dépôt (`latest.json` signé, clé publique dans `tauri.conf.json`). Pas de télémétrie, pas de compte, aucune requête depuis la page (CSP `connect-src` inchangée). Ne jamais activer `allowDowngrades`.
9. Dépôt public : aucun secret, aucun `.env`, aucune ressource du jeu (sprites, images) redistribuée.

## Workflow Claude

- **Proportionner l'effort.** Petite modification à faible risque : la faire, lire le diff, `npm run check`. Une issue : skill `feature-delivery`.
- **Fermer la boucle** : écrire, vérifier, lire la sortie, corriger. Trois tours au maximum sur un même échec, puis exposer le problème (skill `review-loop`).
- **Garder la trace des frictions** dans `docs/agent-notes.md` ; une erreur vue deux fois devient un test, un script ou une règle.
- Si une règle ne semble pas s'appliquer et que sa raison n'est pas claire : s'arrêter et demander.
- Recherche de code : `npm run context -- <mots>`, CodeGraph si l'index existe (`codegraph query <nom>`), puis lecture ciblée.
- Agents (`.claude/agents/`) : `architecte` → `implementation` → `reviewer` (tâche moyenne ou complexe). Spécialistes : `tauri-rust`, `ui-da`.
- Commits : `V0.x : …` / `V1-lite : … (#n)`, en français ; ne committer et ne pousser qu'à la demande (skill `commit-and-push-on-request`), sur la branche de travail.
- Langue : français pour la doc, l'interface et les commits.
