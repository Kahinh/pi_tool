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

Le build du tag publie une Release GitHub avec `PiTool_X.Y.Z_x64-setup.exe` (installateur NSIS, installation pour l'utilisateur courant, sans droits administrateur).

## Limites actuelles

- L'installateur **n'est pas signé** : Windows SmartScreen affiche un avertissement au premier lancement (« Informations complémentaires » → « Exécuter quand même »).
- **Pas encore de mise à jour automatique** (#32) : installer la nouvelle version par-dessus l'ancienne. Quand #32 reprendra : clé de signature dédiée (clé publique dans `tauri.conf.json`, clé privée et mot de passe dans les secrets GitHub `TAURI_SIGNING_PRIVATE_KEY` et `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`, jamais dans le dépôt), sur le modèle de Map Traveller.
- Ne jamais déplacer ni réutiliser un tag publié : en cas d'erreur, publier le numéro suivant.
