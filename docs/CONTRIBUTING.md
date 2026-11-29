# Contribuer à pi_tool

## Prérequis

- **Node 22** et npm : `npm ci`.
- **Rust** : la version de `src-tauri/rust-toolchain.toml` (installée automatiquement par rustup).
- **Windows** (application complète) : WebView2 (présent sur Windows 10/11), outils de build MSVC.
- **Linux** (pour `cargo clippy` et `cargo test` seulement ; l'application cible Windows) :

  ```bash
  sudo apt-get install -y libwebkit2gtk-4.1-dev libgtk-3-dev libayatana-appindicator3-dev librsvg2-dev libsoup-3.0-dev libjavascriptcoregtk-4.1-dev
  ```

L'interface et les tests Vitest fonctionnent sans Rust : `npm run dev` ouvre la page dans le navigateur (http://localhost:1420), sans raccourci global ni fenêtre épinglée.

## Boucle de travail

`npm run help` liste les cibles. Pendant le travail `npm run check`, avant de rendre la main `npm run check:full`, et dans `src-tauri/` : `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test`.

## Claude Code

Le dossier `.claude/` paramètre Claude Code pour ce dépôt ; [AGENTS.md](../AGENTS.md) est le point d'entrée de tout agent.

- **Skills** (`.claude/skills/`) : `feature-delivery` (une issue de bout en bout), `grid` (géométrie), `pi-rules` (règle PI), `ui-da` (visuel) et `unslop` (finition), `ci-release-windows`, `bugfix-root-cause`, `review-loop`, `commit-and-push-on-request`, `codegraph-sync`.
- **Agents** (`.claude/agents/`) : `architecte` (cadrage, lecture seule) → `implementation` → `reviewer` (lecture seule) ; spécialistes `tauri-rust` et `ui-da`.
- **Hooks** (`.claude/hooks/`, CommonJS : `.claude/package.json`) : blocage de l'édition des fichiers générés ou sensibles, typecheck après l'édition d'un fichier TypeScript, synchronisation CodeGraph au démarrage.
- **CodeGraph** (facultatif) : `npm i -g @colbymchenry/codegraph`, `codegraph telemetry off`, puis `codegraph init -i` à la racine. La base `.codegraph/` n'est pas commitée.
- **Frictions passées** : [agent-notes.md](agent-notes.md) ; contrôles manuels sous Windows : [recette.md](recette.md).
