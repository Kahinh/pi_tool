# Publier une version de pi_tool

Règles résumées pour les agents : skill `ci-release-windows`.

## Quand publier

1. Le changement est relu et **fusionné dans `main`**.
2. Le build de `main` est **vert** (`npm run ci:watch` ou l'onglet Actions). Le code `cfg(windows)` n'est compilé que là : ne jamais taguer avant.

## Comment

```bash
npm run version:set -- X.Y.Z   # écrit la version partout
git commit -am "Version X.Y.Z"
git tag vX.Y.Z
git push origin main vX.Y.Z
```

Sans pousser de tag (par exemple depuis un environnement qui refuse les tags) : sur `main` à jour avec la version écrite, lancer le workflow **Windows build** à la main (onglet Actions, « Run workflow », case `release` cochée) : il crée le tag `vX.Y.Z` et la Release.

Le build du tag publie une Release GitHub avec `PiTool_X.Y.Z_x64-setup.exe` (installateur NSIS, installation pour l'utilisateur courant, sans droits administrateur) et `latest.json`, le manifeste de mise à jour.

## Mise à jour automatique (#32)

- Les applications installées lisent `https://github.com/Kahinh/pi_tool/releases/latest/download/latest.json` au lancement. Une version plus récente est téléchargée, sa signature vérifiée avec la clé publique (`plugins.updater.pubkey` dans `tauri.conf.json`), puis installée en mode `passive` (barre de progression, sans question) ; l'application redémarre.
- Signature : clé dédiée à pi_tool, générée par le mainteneur (`npm run tauri signer generate -- -w <chemin>`). La clé privée et son mot de passe sont **uniquement** dans les secrets GitHub `TAURI_SIGNING_PRIVATE_KEY` et `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`, exposés à la seule étape « Build Tauri signé » d'une Release. Jamais dans le dépôt, un journal ou un chat. Garder une copie de la clé privée hors de GitHub : la perdre, c'est ne plus pouvoir mettre à jour les versions installées.
- La clé publique ne change jamais. Ne jamais activer `allowDowngrades`.
- Pendant le build signé, la clé est dans l'environnement de tout `tauri build` (Vite, `build.rs` des crates) : dépendances figées par `npm ci` et `--locked`, et Dependabot relu avant fusion.
- Contrôles du workflow : `scripts/make-latest-json.mjs` vérifie avant publication que l'installateur et sa signature existent et que version et adresse concordent ; après publication, il relit le `latest.json` servi et l'installateur.
- `v0.1.0` n'a pas d'updater : l'installer une fois à la main par-dessus vers la première version qui en a un (`v0.2.0`), les suivantes arrivent seules.

## Limites actuelles

- L'installateur **n'est pas signé** pour Windows (Authenticode ; la signature de mise à jour est autre chose) : Windows SmartScreen affiche un avertissement au premier lancement (« Informations complémentaires » → « Exécuter quand même »).
- Ne jamais déplacer ni réutiliser un tag publié : en cas d'erreur, publier le numéro suivant.
