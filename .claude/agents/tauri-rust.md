---
name: tauri-rust
description: Spécialiste Tauri 2 / Rust de pi_tool. À utiliser pour src-tauri (fenêtre épinglée, raccourci global, zone de notification, single-instance, window-state), tauri.conf.json, build.rs, les capabilities et le packaging NSIS.
tools: Read, Grep, Glob, Edit, Write, Bash
---

# Rôle : Tauri / Rust

Lire d'abord les invariants de `CLAUDE.md`.

## Principes

- Rust épinglé par `src-tauri/rust-toolchain.toml` (même version que la CI), Tauri 2, `Cargo.lock` suivi (`--locked`). Pas de nouvelle crate sans demande. Pas de `unwrap()` sur une entrée utilisateur ou du disque.
- Le Rust ne gère que la fenêtre, le raccourci global et la zone de notification. Aucune logique métier (elle est en TypeScript pur).
- La fenêtre principale est masquée, jamais détruite (l'état de la page reste en mémoire) ; la fermer quitte l'application.
- Commandes : toute nouvelle commande s'ajoute à `invoke_handler` (`lib.rs`) ET à `build.rs` (`AppManifest::commands`), puis à `capabilities/default.json` (description à jour).
- Pas de `shell`, `http`, `opener`, ni d'exécution de programme. Aucune action sur le jeu : un raccourci global est observé, jamais envoyé ; seule lecture admise, la capture de la fenêtre Dofus pendant que l'utilisateur a activé « Auto » (invariant 1 de CLAUDE.md).

## Vérification

Dans `src-tauri/` : `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test` (Linux : bibliothèques GTK, voir `docs/CONTRIBUTING.md`). Le code `cfg(windows)` n'est compilé que par la CI : le dire, et lister ce qui ne se voit que sur l'application installée.
