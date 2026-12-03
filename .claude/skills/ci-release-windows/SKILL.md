---
name: ci-release-windows
description: Workflow GitHub Actions Windows de pi_tool — contrôles, build Tauri, installateur NSIS .exe, versionnement, tags et Releases. À utiliser pour toute modification de .github/workflows, de la version, de tauri.conf.json (bundle) ou pour diagnostiquer un build CI en échec.
---

# ci-release-windows

Procédure détaillée : [docs/RELEASING.md](../../../docs/RELEASING.md). Ce skill en garde les règles.

## Workflow `.github/workflows/windows.yml`

- `windows-latest`, un job, déclenché sur `push`/`pull_request` vers `main`, `workflow_dispatch` et tags `v*`. `permissions: contents: read` au niveau du workflow, `contents: write` au seul job (il publie sur tag).
- Étapes : Node 22 + cache npm → Rust (même version que `src-tauri/rust-toolchain.toml` : les changer ensemble) + `rust-cache` → sur tag, `scripts/version.mjs --check` → `npm ci` → `npm run check` → `cargo fmt --check` → `cargo clippy --all-targets --locked -- -D warnings` → `cargo test --locked` → `npx tauri build --bundles nsis -- --locked`.
- Artefact : `src-tauri/target/release/bundle/nsis/*.exe` (ex. `PiTool_0.1.0_x64-setup.exe`).
- Tag `v*`, ou `workflow_dispatch` avec `release: true` sur `main` : Release GitHub `v<version de package.json>` publiée avec l'installateur (le tag est créé par l'action si besoin ; utile quand le conteneur cloud refuse les pushs de tags).
- **Mise à jour automatique** (#32) : sur une Release seulement, l'étape « Build Tauri signé » reçoit `TAURI_SIGNING_PRIVATE_KEY` / `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` (secrets GitHub, jamais ailleurs) et `--config src-tauri/tauri.release.conf.json` (`createUpdaterArtifacts`, produit le `.sig`). Les autres builds (push, PR, Dependabot) n'ont aucun secret ni signature.
- Avant publication : `node scripts/make-latest-json.mjs <dossier nsis> vX.Y.Z` écrit et contrôle `latest.json`. La Release publie `.exe` + `latest.json`. Après : `--verify-published vX.Y.Z` relit `releases/latest/download/latest.json` (ce que lisent les applications installées).
- `plugins.updater.pubkey` (`tauri.conf.json`) ne change jamais ; jamais `allowDowngrades`.

## Versionnement

La version vit dans `package.json`, `package-lock.json`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml` et `src-tauri/Cargo.lock` (paquet `pi-tool`). Ne jamais les éditer à la main : `npm run version:set -- X.Y.Z` ; `node scripts/version.mjs --check X.Y.Z` contrôle qu'ils concordent.

## Publier

Un push sur `main` ne publie pas de `.exe` : seul un tag `vX.Y.Z` crée la Release.

1. Numéro : correctif (`0.1.0` → `0.1.1`), mineur (`0.1.1` → `0.2.0`) pour une fonctionnalité. Plusieurs issues livrées ensemble = une version.
2. Sur `main` à jour, après un build vert : `npm run version:set -- X.Y.Z`, commit `Version X.Y.Z`.
3. `git tag vX.Y.Z` puis `git push origin main vX.Y.Z` (avec l'accord de l'utilisateur).
4. Vérifier le build du tag et la Release (`PiTool_X.Y.Z_x64-setup.exe`).

Changement sans effet sur l'application (doc, `.claude/`, CI seule) : pas de version. Ne jamais déplacer ni réutiliser un tag publié : publier le numéro suivant.

## Diagnostic

`npm run ci:watch` (ou `gh run list --limit 5` puis `gh run view <id> --log-failed`). Reproduire en local si possible (`npm run check`, `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test` sous Linux) ; le code `cfg(windows)` n'est compilé que par la CI.

## Interdits

Pas de signature factice, pas de contournement SmartScreen, pas de secret en clair dans le workflow ni dans le dépôt (dépôt public). Ne jamais déplacer un tag publié.
