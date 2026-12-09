---
name: feature-delivery
description: Livrer une issue de pi_tool (V0.x, H1–H6, plus tard Practice) de l'issue au code testé — logique pure, UI React, Rust/Tauri, données. Ne pas utiliser pour un bug isolé (→ bugfix-root-cause).
---

# feature-delivery

## Procédure

0. Proportionner : une petite modification sans risque ne passe pas par cette procédure (la faire, lire le diff, `npm run check`). Lancer `npm run context -- <mots>` pour savoir quoi lire.
1. Annoncer ce skill. Relire l'issue GitHub (cahier des charges + cases « Validation »), les invariants de `CLAUDE.md` concernés et la section du README qui décrit le comportement visible.
2. Cadrer avec l'agent `architecte` si la tâche touche plus d'une couche (pure / UI / Rust / données).
3. Choisir les skills secondaires :
   - cases, projection iso, zoom, picking → `grid`
   - règle PI, cases à viser, tranches de PV → `pi-rules`
   - visuel → `ui-da` (puis `unslop` pour une passe de finition)
   - CI / installateur / version → `ci-release-windows`
4. Ordre d'implémentation : **tests des fonctions pures → fonctions pures → pont Tauri → UI**.
5. `npm run check` pendant le travail, `npm run check:full` avant de rendre la main ; si du Rust a changé, `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings` et `cargo test` dans `src-tauri/`. Changement visuel : contrôle dans le navigateur selon « Validation de l'interface » de `CLAUDE.md`.
6. Mettre à jour README / `docs/` si le comportement visible change, et une ligne de `CHANGELOG.md` (section « Non publié »).
7. Agent `reviewer` pour toute tâche moyenne ou complexe ; s'il faut corriger après revue, suivre `review-loop` (trois tours au maximum).
8. Signaler ce qui n'a pas pu être vérifié (code `cfg(windows)`, rendu Windows réel, essai en combat) et l'ajouter à `docs/recette.md` s'il faut le contrôler à la main.
9. Noter dans `docs/agent-notes.md` les frictions réelles (corrections demandées, erreurs trouvées en revue, outil trompeur).
10. Commit `V1-lite : <quoi> (#n)` (ou `V0.x : …`), puis cocher les cases de l'issue qui sont réellement vérifiées ; fermer l'issue seulement quand toutes le sont ou que l'utilisateur l'accepte.

## Hors périmètre (refuser ou demander)

Lecture d'écran autre que la capture de la fenêtre Dofus pendant « Auto » activé par l'utilisateur (invariant 1), capture hors de « Auto » ou plus rapide que la cadence prévue, OCR, overlay qui capte les clics ou le focus, lecture mémoire, sniffing, envoi de clics ou de touches au jeu, télémétrie, compte, backend.
